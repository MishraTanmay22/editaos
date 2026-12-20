import type { MaskRefinementConfig } from '@/types/billboard';

/**
 * Optimized CPU mask processor:
 * - Reuses typed-array scratch buffers across frames to avoid GC stalls
 * - Uses O(N) sliding-window running sums for separable feathering blur
 * - Skips disabled refinement stages completely
 */
export class MaskProcessor {
  private previousAlpha: Float32Array | null = null;
  private previousWidth = 0;
  private previousHeight = 0;

  private alphaBuf: Float32Array | null = null;
  private tempBuf: Float32Array | null = null;
  private dstBuf: Float32Array | null = null;
  private outBuf: Uint8ClampedArray | null = null;
  private allocatedLen = 0;

  public reset(): void {
    this.previousAlpha = null;
    this.previousWidth = 0;
    this.previousHeight = 0;
  }

  public process(
    confidence: Float32Array,
    width: number,
    height: number,
    config: MaskRefinementConfig
  ): Uint8ClampedArray {
    const length = width * height;
    this.ensureBuffers(length);

    let alpha = this.alphaBuf!;
    const temp = this.tempBuf!;
    const dst = this.dstBuf!;

    // 1. Confidence threshold & soft alpha (smoothstep)
    const threshold = Math.max(0, Math.min(1, config.confidenceThreshold));
    const softness = Math.max(0.001, Math.min(0.5, config.softness));
    const low = Math.max(0, threshold - softness * 0.5);
    const high = Math.min(1, threshold + softness * 0.5);
    const invRange = 1 / Math.max(1e-5, high - low);

    for (let i = 0; i < length; i++) {
      const c = confidence[i];
      if (c <= low) {
        alpha[i] = 0;
      } else if (c >= high) {
        alpha[i] = 1;
      } else {
        const t = (c - low) * invRange;
        alpha[i] = t * t * (3 - 2 * t);
      }
    }

    // 2. Erosion / Dilation (skipped when radius == 0)
    const morphRadius = Math.round(config.morphologyRadius);
    if (morphRadius !== 0) {
      this.applyMorphology(alpha, temp, dst, width, height, morphRadius);
      // Swap active buffer
      alpha = dst;
    }

    // 3. Edge feathering — O(N) sliding-window separable box blur
    const featherRadius = Math.round(config.featherRadius);
    if (featherRadius > 0) {
      const blurTarget = alpha === this.alphaBuf ? dst : this.alphaBuf!;
      this.applySlidingBoxBlur(alpha, temp, blurTarget, width, height, featherRadius);
      alpha = blurTarget;
    }

    // 4. Temporal smoothing (skipped when smoothing == 0)
    const smoothing = Math.max(0, Math.min(0.95, config.temporalSmoothing));
    if (
      smoothing > 0 &&
      this.previousAlpha &&
      this.previousWidth === width &&
      this.previousHeight === height
    ) {
      const keepPrev = smoothing;
      const keepCurr = 1 - smoothing;
      const prev = this.previousAlpha;
      for (let i = 0; i < length; i++) {
        alpha[i] = prev[i] * keepPrev + alpha[i] * keepCurr;
      }
    }

    if (smoothing > 0) {
      if (!this.previousAlpha || this.previousWidth !== width || this.previousHeight !== height) {
        this.previousAlpha = new Float32Array(length);
        this.previousWidth = width;
        this.previousHeight = height;
      }
      this.previousAlpha.set(alpha);
    } else if (this.previousAlpha !== null) {
      // Clear stale history when temporal smoothing is disabled so re-enabling starts fresh
      this.reset();
    }

    // 5. Convert to Uint8ClampedArray [0..255]
    // Return a fresh copy only when worker transfer might detach it, or reuse safely on main thread
    const out = this.outBuf!;
    for (let i = 0; i < length; i++) {
      out[i] = (alpha[i] * 255 + 0.5) | 0;
    }

    return new Uint8ClampedArray(out);
  }

  public resizeMask(
    mask: Uint8ClampedArray,
    srcWidth: number,
    srcHeight: number,
    dstWidth: number,
    dstHeight: number
  ): Uint8ClampedArray {
    if (srcWidth === dstWidth && srcHeight === dstHeight) {
      return mask;
    }

    const output = new Uint8ClampedArray(dstWidth * dstHeight);
    if (srcWidth <= 0 || srcHeight <= 0 || dstWidth <= 0 || dstHeight <= 0) {
      return output;
    }

    const xScale = srcWidth > 1 && dstWidth > 1 ? (srcWidth - 1) / (dstWidth - 1) : 0;
    const yScale = srcHeight > 1 && dstHeight > 1 ? (srcHeight - 1) / (dstHeight - 1) : 0;

    for (let y = 0; y < dstHeight; y++) {
      const sy = y * yScale;
      const y0 = sy | 0;
      const y1 = y0 + 1 < srcHeight ? y0 + 1 : srcHeight - 1;
      const fy = sy - y0;
      const invFy = 1 - fy;

      const row0 = y0 * srcWidth;
      const row1 = y1 * srcWidth;
      const dstRow = y * dstWidth;

      for (let x = 0; x < dstWidth; x++) {
        const sx = x * xScale;
        const x0 = sx | 0;
        const x1 = x0 + 1 < srcWidth ? x0 + 1 : srcWidth - 1;
        const fx = sx - x0;
        const invFx = 1 - fx;

        const top = mask[row0 + x0] * invFx + mask[row0 + x1] * fx;
        const bottom = mask[row1 + x0] * invFx + mask[row1 + x1] * fx;
        output[dstRow + x] = (top * invFy + bottom * fy + 0.5) | 0;
      }
    }

    return output;
  }

  private ensureBuffers(length: number): void {
    if (this.allocatedLen !== length || !this.alphaBuf || !this.tempBuf || !this.dstBuf || !this.outBuf) {
      this.alphaBuf = new Float32Array(length);
      this.tempBuf = new Float32Array(length);
      this.dstBuf = new Float32Array(length);
      this.outBuf = new Uint8ClampedArray(length);
      this.allocatedLen = length;
    }
  }

  private applyMorphology(
    src: Float32Array,
    temp: Float32Array,
    dst: Float32Array,
    width: number,
    height: number,
    radius: number
  ): void {
    const isDilate = radius > 0;
    const r = Math.min(4, Math.abs(radius));

    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let extreme = isDilate ? 0 : 1;
        const xStart = x - r > 0 ? x - r : 0;
        const xEnd = x + r < width ? x + r : width - 1;
        for (let kx = xStart; kx <= xEnd; kx++) {
          const val = src[row + kx];
          if (isDilate ? val > extreme : val < extreme) {
            extreme = val;
          }
        }
        temp[row + x] = extreme;
      }
    }

    // Vertical pass
    for (let y = 0; y < height; y++) {
      const yStart = y - r > 0 ? y - r : 0;
      const yEnd = y + r < height ? y + r : height - 1;
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let extreme = isDilate ? 0 : 1;
        for (let ky = yStart; ky <= yEnd; ky++) {
          const val = temp[ky * width + x];
          if (isDilate ? val > extreme : val < extreme) {
            extreme = val;
          }
        }
        dst[row + x] = extreme;
      }
    }
  }

  /**
   * O(N) sliding-window separable box blur (independent of radius).
   */
  private applySlidingBoxBlur(
    src: Float32Array,
    temp: Float32Array,
    dst: Float32Array,
    width: number,
    height: number,
    radius: number
  ): void {
    const r = Math.min(12, Math.max(1, radius));

    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      let count = 0;
      const initEnd = Math.min(width - 1, r);
      for (let x = 0; x <= initEnd; x++) {
        sum += src[row + x];
        count++;
      }
      temp[row] = sum / count;

      for (let x = 1; x < width; x++) {
        const addIdx = x + r;
        const subIdx = x - r - 1;
        if (addIdx < width) {
          sum += src[row + addIdx];
          count++;
        }
        if (subIdx >= 0) {
          sum -= src[row + subIdx];
          count--;
        }
        temp[row + x] = sum / count;
      }
    }

    // Vertical pass
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      const initEnd = Math.min(height - 1, r);
      for (let y = 0; y <= initEnd; y++) {
        sum += temp[y * width + x];
        count++;
      }
      dst[x] = sum / count;

      for (let y = 1; y < height; y++) {
        const addY = y + r;
        const subY = y - r - 1;
        if (addY < height) {
          sum += temp[addY * width + x];
          count++;
        }
        if (subY >= 0) {
          sum -= temp[subY * width + x];
          count--;
        }
        dst[y * width + x] = sum / count;
      }
    }
  }
}
