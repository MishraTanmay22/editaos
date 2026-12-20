import type { ExtractedVideoColours } from '@/types/phase3';
import { extractBackgroundColours } from './ColourExtractor';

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
 * Multi-frame representative video colour analyzer.
 * Samples frames across the timeline, rejects black fade-ins and flat title cards,
 * and aggregates representative background colours locally via a temporary video element.
 */
export async function analyzeVideoRepresentativeColours(
  objectUrl: string,
  sampleFractions: readonly number[] = [0.1, 0.25, 0.4, 0.6, 0.75]
): Promise<ExtractedVideoColours | null> {
  if (typeof document === 'undefined') return null;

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
      probe.onloadedmetadata = () => resolve();
      probe.onerror = () => reject(new Error('Failed to load video for colour analysis'));
    });

    const duration = probe.duration;
    if (!Number.isFinite(duration) || duration <= 0) return null;

    const validPixels: Uint8ClampedArray[] = [];
    for (const frac of sampleFractions) {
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
      if (!seekOk) continue;
      ctx.drawImage(probe, 0, 0, sampleW, sampleH);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
      if (!isFlatOrBlackFrame(data)) {
        validPixels.push(new Uint8ClampedArray(data));
      }
    }

    if (validPixels.length === 0) {
      return null;
    }

    // Concatenate valid representative frames vertically for joint background quantization
    const combined = new Uint8ClampedArray(validPixels.length * sampleW * sampleH * 4);
    validPixels.forEach((frame, idx) => {
      combined.set(frame, idx * sampleW * sampleH * 4);
    });

    return extractBackgroundColours(combined, sampleW, sampleH * validPixels.length);
  } finally {
    probe.removeAttribute('src');
    probe.load();
  }
}
