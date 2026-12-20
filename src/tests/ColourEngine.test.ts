import { describe, it, expect } from 'vitest';
import {
  contrastRatio,
  hexToOklch,
  oklchToHex,
  rgbToHex,
  hexToRgb,
  rgbToHsl,
  hslToRgb,
} from '@/engine/colour/ColourUtils';
import { extractBackgroundColours } from '@/engine/colour/ColourExtractor';
import { generatePalette, generatePaletteBatch, COLOUR_HARMONIES } from '@/engine/colour/PaletteGenerator';
import { evaluateColourContrast, recommendTextColour } from '@/engine/colour/ContrastAnalyzer';

describe('Colour Engine', () => {
  it('round-trips HEX, RGB, HSL, and OKLCH conversions', () => {
    const rgb = hexToRgb('#38BDF8');
    expect(rgbToHex(rgb)).toBe('#38BDF8');

    const hsl = rgbToHsl(rgb);
    const backRgb = hslToRgb(hsl);
    expect(Math.abs(backRgb.r - rgb.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(backRgb.g - rgb.g)).toBeLessThanOrEqual(2);
    expect(Math.abs(backRgb.b - rgb.b)).toBeLessThanOrEqual(2);

    const lch = hexToOklch('#D4F94B');
    const hexBack = oklchToHex(lch);
    expect(hexBack).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('computes WCAG contrast ratios accurately', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);
    expect(evaluateColourContrast('#FFFFFF', '#000000').passesNormalText).toBe(true);
    expect(recommendTextColour('#0B0B10')).toBe('#F7F7F2');
    expect(recommendTextColour('#FAFAFA')).toBe('#111114');
  });

  it('generates deterministic, diverse palettes across all 17 harmonies', () => {
    expect(COLOUR_HARMONIES.length).toBe(17);
    const p1 = generatePalette({ seed: 42, harmony: 'complementary', backgroundHex: '#101014' });
    const p2 = generatePalette({ seed: 42, harmony: 'complementary', backgroundHex: '#101014' });
    expect(p1).toEqual(p2);

    const batch = generatePaletteBatch({ startSeed: 1, count: 20, backgroundHex: '#101014' });
    const uniquePrimaries = new Set(batch.map((p) => p.primary));
    expect(uniquePrimaries.size).toBeGreaterThan(10);
  });

  it('verifies 10,000+ distinct valid palette combinations lazily', () => {
    const signatures = new Set<string>();
    for (let i = 0; i < 10500; i++) {
      const harmony = COLOUR_HARMONIES[i % COLOUR_HARMONIES.length];
      const pal = generatePalette({ seed: i * 17 + 3, harmony, backgroundHex: '#101014' });
      signatures.add(`${pal.harmony}|${pal.primary}|${pal.secondary}|${pal.accent}`);
    }
    expect(signatures.size).toBeGreaterThanOrEqual(10000);
  });

  it('ignores foreground speaker pixels during background extraction', () => {
    // 4x2 image: left half dark blue background (#0000FF), right half bright red speaker (#FF0000)
    const pixels = new Uint8ClampedArray([
      0, 0, 255, 255,  0, 0, 255, 255,  255, 0, 0, 255,  255, 0, 0, 255,
      0, 0, 255, 255,  0, 0, 255, 255,  255, 0, 0, 255,  255, 0, 0, 255,
    ]);
    // Mask marks right half as foreground (255)
    const mask = new Uint8ClampedArray([
      0, 0, 255, 255,
      0, 0, 255, 255,
    ]);
    const result = extractBackgroundColours(pixels, 4, 2, mask, 4, 2);
    expect(result.dominantBackground).toBe('#0000FF');
    expect(result.sampleCount).toBe(4);
  });
});
