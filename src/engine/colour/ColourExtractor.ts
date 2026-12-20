import type { ExtractedVideoColours } from '@/types/phase3';
import { relativeLuminance, rgbToHex } from './ColourUtils';

/**
 * Foreground-aware local colour extractor.
 * Quantizes downsampled background pixels (where foreground mask < 128)
 * so the speaker's skin tones or clothing do not dominate the background palette.
 */
export function extractBackgroundColours(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  maskData?: Uint8ClampedArray,
  maskWidth = 0,
  maskHeight = 0
): ExtractedVideoColours {
  const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();
  let totalLuma = 0;
  let sampleCount = 0;
  let darkestLuma = 2;
  let darkestHex = '#0A0A0A';
  let brightestLuma = -1;
  let brightestHex = '#F5F5F5';

  const hasMask = Boolean(maskData && maskWidth > 0 && maskHeight > 0);
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 36));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      if (hasMask && maskData) {
        const mx = Math.min(maskWidth - 1, Math.floor((x / width) * maskWidth));
        const my = Math.min(maskHeight - 1, Math.floor((y / height) * maskHeight));
        if (maskData[my * maskWidth + mx] >= 128) {
          continue; // Skip foreground speaker
        }
      }

      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const hex = rgbToHex({ r, g, b });
      const luma = relativeLuminance(hex);
      totalLuma += luma;
      sampleCount++;

      if (luma < darkestLuma) {
        darkestLuma = luma;
        darkestHex = hex;
      }
      if (luma > brightestLuma) {
        brightestLuma = luma;
        brightestHex = hex;
      }

      // 4-bit-per-channel histogram bucket (4096 bins)
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const entry = buckets.get(key);
      if (entry) {
        entry.count++;
        entry.rSum += r;
        entry.gSum += g;
        entry.bSum += b;
      } else {
        buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
      }
    }
  }

  if (sampleCount === 0) {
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

  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
  const topHexes = sorted.slice(0, 6).map((b) =>
    rgbToHex({
      r: b.rSum / b.count,
      g: b.gSum / b.count,
      b: b.bSum / b.count,
    })
  );

  return {
    dominantBackground: topHexes[0] ?? darkestHex,
    secondaryBackground: topHexes[1] ?? topHexes[0] ?? darkestHex,
    highlight: brightestHex,
    shadow: darkestHex,
    averageLuminance: Math.round((totalLuma / sampleCount) * 1000) / 1000,
    palette: topHexes,
    sampleCount,
  };
}
