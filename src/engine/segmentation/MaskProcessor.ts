import type { MaskRefinementConfig } from '@/types/billboard';

export class MaskProcessor {
  private previousAlpha: Float32Array | null = null;
  private previousWidth = 0;
  private previousHeight = 0;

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
    let alpha: Float32Array<ArrayBufferLike> = new Float32Array(length);

    // 1. Confidence threshold & soft alpha
    const threshold = Math.max(0, Math.min(1, config.confidenceThreshold));
    const softness = Math.max(0.001, Math.min(0.5, config.softness));
    const low = Math.max(0, threshold - softness * 0.5);
    const high = Math.min(1, threshold + softness * 0.5);
    const range = Math.max(1e-5, high - low);

    for (let i = 0; i < length; i++) {
      const c = confidence[i];
      if (c <= low) {
        alpha[i] = 0;
      } else if (c >= high) {
        alpha[i] = 1;
      } else {
        const t = (c - low) / range;
        // Smoothstep for natural edge transition
        alpha[i] = t * t * (3 - 2 * t);
      }
    }

    // 2. Erosion / Dilation
    const morphRadius = Math.round(config.morphologyRadius);
    if (morphRadius !== 0) {
      alpha = this.applyMorphology(alpha, width, height, morphRadius);
    }

    // 3. Edge feathering (separable box blur)
    const featherRadius = Math.round(config.featherRadius);
    if (featherRadius > 0) {
      alpha = this.applyBoxBlur(alpha, width, height, featherRadius);
    }

    // 4. Temporal smoothing
    const smoothing = Math.max(0, Math.min(0.95, config.temporalSmoothing));
    if (
      smoothing > 0 &&
      this.previousAlpha &&
      this.previousWidth === width &&
      this.previousHeight === height
    ) {
      const keepPrev = smoothing;
      const keepCurr = 1 - smoothing;
      for (let i = 0; i < length; i++) {
        alpha[i] = this.previousAlpha[i] * keepPrev + alpha[i] * keepCurr;
      }
    }

    if (!this.previousAlpha || this.previousWidth !== width || this.previousHeight !== height) {
      this.previousAlpha = new Float32Array(length);
      this.previousWidth = width;
      this.previousHeight = height;
    }
    this.previousAlpha.set(alpha);

    // 5. Convert to Uint8ClampedArray [0..255]
    const output = new Uint8ClampedArray(length);
    for (let i = 0; i < length; i++) {
      output[i] = Math.round(alpha[i] * 255);
    }

    return output;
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
      const y0 = Math.floor(sy);
      const y1 = Math.min(srcHeight - 1, y0 + 1);
      const fy = sy - y0;
      const invFy = 1 - fy;

      const row0 = y0 * srcWidth;
      const row1 = y1 * srcWidth;
      const dstRow = y * dstWidth;

      for (let x = 0; x < dstWidth; x++) {
        const sx = x * xScale;
        const x0 = Math.floor(sx);
        const x1 = Math.min(srcWidth - 1, x0 + 1);
        const fx = sx - x0;
        const invFx = 1 - fx;

        const top = mask[row0 + x0] * invFx + mask[row0 + x1] * fx;
        const bottom = mask[row1 + x0] * invFx + mask[row1 + x1] * fx;
        output[dstRow + x] = Math.round(top * invFy + bottom * fy);
      }
    }

    return output;
  }

  private applyMorphology(
    src: Float32Array,
    width: number,
    height: number,
    radius: number
  ): Float32Array {
    const isDilate = radius > 0;
    const r = Math.min(4, Math.abs(radius));
    const temp = new Float32Array(src.length);
    const dst = new Float32Array(src.length);

    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let extreme = isDilate ? 0 : 1;
        const xStart = Math.max(0, x - r);
        const xEnd = Math.min(width - 1, x + r);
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
      const yStart = Math.max(0, y - r);
      const yEnd = Math.min(height - 1, y + r);
      for (let x = 0; x < width; x++) {
        let extreme = isDilate ? 0 : 1;
        for (let ky = yStart; ky <= yEnd; ky++) {
          const val = temp[ky * width + x];
          if (isDilate ? val > extreme : val < extreme) {
            extreme = val;
          }
        }
        dst[y * width + x] = extreme;
      }
    }

    return dst;
  }

  private applyBoxBlur(
    src: Float32Array,
    width: number,
    height: number,
    radius: number
  ): Float32Array {
    const r = Math.min(12, Math.max(1, radius));
    const temp = new Float32Array(src.length);
    const dst = new Float32Array(src.length);

    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        const xStart = Math.max(0, x - r);
        const xEnd = Math.min(width - 1, x + r);
        for (let kx = xStart; kx <= xEnd; kx++) {
          sum += src[row + kx];
          count++;
        }
        temp[row + x] = sum / count;
      }
    }

    // Vertical pass
    for (let y = 0; y < height; y++) {
      const yStart = Math.max(0, y - r);
      const yEnd = Math.min(height - 1, y + r);
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        for (let ky = yStart; ky <= yEnd; ky++) {
          sum += temp[ky * width + x];
          count++;
        }
        dst[y * width + x] = sum / count;
      }
    }

    return dst;
  }
}
