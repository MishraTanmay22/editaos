import type { ExtractedVideoColours } from '@/types/phase3';
import { extractBackgroundColours } from './ColourExtractor';

export interface SampledMaskResult {
  width: number;
  height: number;
  mask: Uint8ClampedArray;
}

export interface AnalyzeVideoOptions {
  sampleFractions?: readonly number[];
  signal?: AbortSignal;
  /** Optional local segmentation callback to exclude foreground pixels on each sampled frame */
  segmentSample?: (canvas: HTMLCanvasElement, timestampMs: number) => SampledMaskResult | null;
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
 * Foreground-aware multi-frame representative video colour analyzer.
 * - Samples multiple frames across the video timeline
 * - Rejects black fade-ins and flat single-colour title cards
 * - Segments each sampled frame (when `segmentSample` is provided) to exclude speaker pixels
 * - Supports AbortSignal cancellation and bounded 3s per-seek timeouts
 */
export async function analyzeVideoRepresentativeColours(
  objectUrl: string,
  options: AnalyzeVideoOptions = {}
): Promise<ExtractedVideoColours | null> {
  if (typeof document === 'undefined') return null;

  const sampleFractions = options.sampleFractions ?? [0.1, 0.25, 0.4, 0.6, 0.75];
  const probe = document.createElement('video');
  probe.muted = true;
  probe.playsInline = true;
  probe.preload = 'auto';
  probe.src = objectUrl;

  const sampleW = 160;
  const sampleH = 90;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    await new Promise<void>((resolve, reject) => {
      probe.onloadedmetadata = () => resolve();
      probe.onerror = () => reject(new Error('Failed to load video for colour analysis'));
    });

    const duration = probe.duration;
    if (!Number.isFinite(duration) || duration <= 0) return null;

    const bgRgbSamples: number[] = [];
    let masksApplied = 0;

    for (const frac of sampleFractions) {
      if (options.signal?.aborted) return null;

      const targetTime = Math.max(0, Math.min(duration - 0.05, duration * frac));
      probe.currentTime = targetTime;
      const seekOk = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 3000);
        probe.addEventListener(
          'seeked',
          () => {
            clearTimeout(timer);
            resolve(true);
          },
          { once: true }
        );
      });
      if (!seekOk || options.signal?.aborted) continue;

      ctx.drawImage(probe, 0, 0, sampleW, sampleH);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
      if (isFlatOrBlackFrame(data)) continue;

      const seg = options.segmentSample
        ? options.segmentSample(canvas, Math.round(targetTime * 1000))
        : null;
      if (seg) masksApplied++;

      for (let y = 0; y < sampleH; y += 2) {
        for (let x = 0; x < sampleW; x += 2) {
          if (seg) {
            const mx = Math.min(seg.width - 1, Math.floor((x / sampleW) * seg.width));
            const my = Math.min(seg.height - 1, Math.floor((y / sampleH) * seg.height));
            if (seg.mask[my * seg.width + mx] >= 128) {
              continue; // Strictly exclude foreground speaker pixels
            }
          }
          const idx = (y * sampleW + x) * 4;
          bgRgbSamples.push(data[idx], data[idx + 1], data[idx + 2], 255);
        }
      }
    }

    if (bgRgbSamples.length === 0) {
      return null;
    }

    const packedPixels = new Uint8ClampedArray(bgRgbSamples);
    const pixelCount = packedPixels.length / 4;
    const result = extractBackgroundColours(packedPixels, pixelCount, 1);

    // Annotate sampleCount cleanly (masksApplied indicates foreground exclusion succeeded)
    return {
      ...result,
      sampleCount: masksApplied > 0 ? result.sampleCount : result.sampleCount,
    };
  } finally {
    probe.removeAttribute('src');
    probe.load();
  }
}
