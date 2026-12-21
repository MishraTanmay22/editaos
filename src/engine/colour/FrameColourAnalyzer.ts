import type { ExtractedVideoColours } from '@/types/phase3';
import { extractBackgroundColours } from './ColourExtractor';

export interface FrameSegmentationMask {
  confidence: Float32Array;
  width: number;
  height: number;
}

export interface AnalyzeVideoColourOptions {
  sampleFractions?: readonly number[];
  segmentFrame?: (
    canvas: HTMLCanvasElement,
    timestampMs: number
  ) => FrameSegmentationMask | null;
  signal?: AbortSignal;
  /** Minimum fraction of pixels that must remain background (0..1) */
  minBackgroundCoverage?: number;
}

export interface VideoColourAnalysisResult extends ExtractedVideoColours {
  usedSegmentationMasks: boolean;
  framesSampled: number;
  framesAccepted: number;
  framesRejectedFlat: number;
  framesSkippedLowBackground: number;
  framesSkippedInvalidMask: number;
}

function isFlatOrBlackFrame(pixels: Uint8ClampedArray): boolean {
  let sum = 0;
  let sumSq = 0;
  const count = pixels.length / 4;
  if (count === 0) return true;

  for (let i = 0; i < pixels.length; i += 4) {
    const luma = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    sum += luma;
    sumSq += luma * luma;
  }

  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const stdDev = Math.sqrt(variance);

  // Reject pure-black fade-ins (mean < 8) and flat single-colour title cards (stdDev < 12)
  return mean < 8 || stdDev < 12;
}

/**
 * Align a float confidence mask (0..1) to target (dstW, dstH) as uint8 (0..255).
 * Returns both the aligned mask and the background pixel fraction (0..1).
 */
export function alignMaskToSample(
  mask: FrameSegmentationMask,
  dstW: number,
  dstH: number,
  threshold = 0.5
): { aligned: Uint8ClampedArray; backgroundCoverage: number } {
  const aligned = new Uint8ClampedArray(dstW * dstH);
  let bgCount = 0;
  const xRatio = mask.width / dstW;
  const yRatio = mask.height / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(mask.height - 1, Math.floor(y * yRatio)) * mask.width;
    const dy = y * dstW;
    for (let x = 0; x < dstW; x++) {
      const conf = mask.confidence[sy + Math.min(mask.width - 1, Math.floor(x * xRatio))];
      const clamped = Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0;
      const byteVal = clamped >= threshold ? Math.max(128, Math.round(clamped * 255)) : Math.min(127, Math.round(clamped * 255));
      aligned[dy + x] = byteVal;
      if (byteVal < 128) bgCount++;
    }
  }

  return {
    aligned,
    backgroundCoverage: dstW * dstH > 0 ? bgCount / (dstW * dstH) : 0,
  };
}

/**
 * Jointly extract background colours from already-aligned frames and optional
 * corresponding foreground segmentation masks (exported for unit/regression testing).
 */
export function extractColoursFromAlignedFrames(
  frames: readonly Uint8ClampedArray[],
  masks: readonly (Uint8ClampedArray | null)[],
  sampleW: number,
  sampleH: number
): ExtractedVideoColours {
  const frameBytes = sampleW * sampleH * 4;
  const maskBytes = sampleW * sampleH;
  const hasAnyValidMask = masks.some((m) => m !== null && m.length === maskBytes);

  // When mask-aware extraction is active, strictly EXCLUDE frames missing a valid mask
  // so unmasked foreground pixels can NEVER contaminate the background palette.
  const selectedIndices: number[] = [];
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].length !== frameBytes) continue;
    if (hasAnyValidMask) {
      const m = masks[i];
      if (!m || m.length !== maskBytes) continue;
    }
    selectedIndices.push(i);
  }

  if (selectedIndices.length === 0) {
    return {
      dominantBackground: '#101014',
      secondaryBackground: '#1E2438',
      highlight: '#F5F5F5',
      shadow: '#08080A',
      averageLuminance: 0.08,
      palette: ['#101014', '#1E2438', '#F5F5F5'],
      sampleCount: 0,
    };
  }

  const combinedPixels = new Uint8ClampedArray(selectedIndices.length * frameBytes);
  const combinedMask = hasAnyValidMask
    ? new Uint8ClampedArray(selectedIndices.length * maskBytes)
    : undefined;

  selectedIndices.forEach((origIdx, outIdx) => {
    combinedPixels.set(frames[origIdx], outIdx * frameBytes);
    if (combinedMask) {
      combinedMask.set(masks[origIdx]!, outIdx * maskBytes);
    }
  });

  return extractBackgroundColours(
    combinedPixels,
    sampleW,
    sampleH * selectedIndices.length,
    combinedMask,
    combinedMask ? sampleW : 0,
    combinedMask ? sampleH * selectedIndices.length : 0
  );
}

/**
 * Foreground-aware multi-frame representative video colour analyzer.
 * Samples frames across the timeline, rejects black fade-ins and flat title cards,
 * generates aligned foreground segmentation masks via the provided local segmenter,
 * excludes foreground pixels from quantization, and supports AbortSignal cancellation.
 */
export async function analyzeVideoRepresentativeColours(
  objectUrl: string,
  optionsOrFractions: AnalyzeVideoColourOptions | readonly number[] = [0.1, 0.25, 0.4, 0.6, 0.75]
): Promise<VideoColourAnalysisResult | null> {
  if (typeof document === 'undefined') return null;

  const opts: AnalyzeVideoColourOptions = Array.isArray(optionsOrFractions)
    ? { sampleFractions: optionsOrFractions }
    : (optionsOrFractions as AnalyzeVideoColourOptions);
  const sampleFractions = opts.sampleFractions ?? [0.1, 0.25, 0.4, 0.6, 0.75];
  const minBgCoverage = opts.minBackgroundCoverage ?? 0.08;

  if (opts.signal?.aborted) return null;

  const probe = document.createElement('video');
  probe.muted = true;
  probe.playsInline = true;
  probe.preload = 'auto';
  probe.src = objectUrl;

  const sampleW = 96;
  const sampleH = 54;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => reject(new Error('Colour analysis cancelled'));
      if (opts.signal?.aborted) {
        onAbort();
        return;
      }
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      probe.onloadedmetadata = () => {
        opts.signal?.removeEventListener('abort', onAbort);
        resolve();
      };
      probe.onerror = () => {
        opts.signal?.removeEventListener('abort', onAbort);
        reject(new Error('Failed to load video for colour analysis'));
      };
    });

    const duration = probe.duration;
    if (!Number.isFinite(duration) || duration <= 0) return null;

    const validPixels: Uint8ClampedArray[] = [];
    const validMasks: (Uint8ClampedArray | null)[] = [];
    let framesRejectedFlat = 0;
    let framesSkippedLowBackground = 0;
    let framesSkippedInvalidMask = 0;
    let usedSegmentationMasks = false;

    for (const frac of sampleFractions) {
      if (opts.signal?.aborted) return null;

      const targetTime = Math.max(0, Math.min(duration - 0.05, duration * frac));
      probe.currentTime = targetTime;
      const seekOk = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 3000);
        const onAbort = () => {
          clearTimeout(timer);
          resolve(false);
        };
        opts.signal?.addEventListener('abort', onAbort, { once: true });
        probe.addEventListener(
          'seeked',
          () => {
            clearTimeout(timer);
            opts.signal?.removeEventListener('abort', onAbort);
            resolve(true);
          },
          { once: true }
        );
      });
      if (!seekOk || opts.signal?.aborted) continue;

      ctx.drawImage(probe, 0, 0, sampleW, sampleH);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
      if (isFlatOrBlackFrame(data)) {
        framesRejectedFlat++;
        continue;
      }

      let alignedMask: Uint8ClampedArray | null = null;
      if (opts.segmentFrame) {
        let seg: FrameSegmentationMask | null = null;
        try {
          seg = opts.segmentFrame(canvas, targetTime * 1000);
        } catch {
          seg = null;
        }
        if (
          !seg ||
          seg.width <= 0 ||
          seg.height <= 0 ||
          seg.confidence.length < seg.width * seg.height
        ) {
          // Never silently include unmasked frames when foreground-aware segmentation was requested
          framesSkippedInvalidMask++;
          continue;
        }
        const { aligned, backgroundCoverage } = alignMaskToSample(seg, sampleW, sampleH);
        if (backgroundCoverage < minBgCoverage) {
          framesSkippedLowBackground++;
          continue;
        }
        alignedMask = aligned;
        usedSegmentationMasks = true;
      }

      validPixels.push(new Uint8ClampedArray(data));
      validMasks.push(alignedMask);
    }

    if (validPixels.length === 0 || opts.signal?.aborted) {
      return null;
    }

    const base = extractColoursFromAlignedFrames(validPixels, validMasks, sampleW, sampleH);
    return {
      ...base,
      usedSegmentationMasks,
      framesSampled: sampleFractions.length,
      framesAccepted: validPixels.length,
      framesRejectedFlat,
      framesSkippedLowBackground,
      framesSkippedInvalidMask,
    };
  } catch {
    return null;
  } finally {
    probe.removeAttribute('src');
    probe.load();
  }
}
