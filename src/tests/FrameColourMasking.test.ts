import { describe, it, expect } from 'vitest';
import {
  alignMaskToSample,
  extractColoursFromAlignedFrames,
} from '@/engine/colour/FrameColourAnalyzer';

function solidFrame(w: number, h: number, r: number, g: number, b: number): Uint8ClampedArray {
  const arr = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    arr[i * 4] = r;
    arr[i * 4 + 1] = g;
    arr[i * 4 + 2] = b;
    arr[i * 4 + 3] = 255;
  }
  return arr;
}

describe('FrameColourAnalyzer missing-mask regression', () => {
  it('excludes unmasked frames when mixed with valid masks (no foreground contamination)', () => {
    const w = 4;
    const h = 2;
    // Frame 0: blue background (left half) + bright red speaker (right half) WITH valid mask
    const frame0 = solidFrame(w, h, 0, 0, 255);
    const mask0 = new Uint8ClampedArray([
      0, 0, 255, 255,
      0, 0, 255, 255,
    ]);
    // Set right half of frame0 to bright red foreground
    for (const idx of [2, 3, 6, 7]) {
      frame0[idx * 4] = 255;
      frame0[idx * 4 + 1] = 0;
      frame0[idx * 4 + 2] = 0;
    }

    // Frame 1: ALL bright red with MISSING mask (null) — must be strictly excluded!
    const frame1 = solidFrame(w, h, 255, 0, 0);

    const res = extractColoursFromAlignedFrames([frame0, frame1], [mask0, null], w, h);
    expect(res.dominantBackground).toBe('#0000FF');
    expect(res.palette.some((p) => p === '#FF0000')).toBe(false);
    expect(res.sampleCount).toBe(4);
  });

  it('rejects frames with mismatched mask dimensions', () => {
    const w = 4;
    const h = 2;
    const f0 = solidFrame(w, h, 0, 255, 0);
    const f1 = solidFrame(w, h, 255, 0, 0);
    const validMask = new Uint8ClampedArray(w * h).fill(0);
    const badMask = new Uint8ClampedArray(3).fill(0);

    const res = extractColoursFromAlignedFrames([f0, f1], [validMask, badMask], w, h);
    expect(res.dominantBackground).toBe('#00FF00');
  });

  it('handles insufficient background coverage accurately via alignMaskToSample', () => {
    const allFg = new Float32Array(16).fill(0.95);
    const { backgroundCoverage } = alignMaskToSample(
      { confidence: allFg, width: 4, height: 4 },
      4,
      4
    );
    expect(backgroundCoverage).toBe(0);
  });

  it('returns clean empty fallback when all frames have mismatched sizes', () => {
    const res = extractColoursFromAlignedFrames(
      [new Uint8ClampedArray(4)],
      [null],
      4,
      2
    );
    expect(res.sampleCount).toBe(0);
  });
});
