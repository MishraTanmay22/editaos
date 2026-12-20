import { describe, it, expect } from 'vitest';
import { compositeAlphaPixels } from '@/engine/compositing/CanvasRenderer';

describe('Alpha Compositing Mathematics', () => {
  it('preserves opaque foreground, reveals background/text when transparent, and blends partial alpha', () => {
    // 3 pixels:
    // pixel 0: video=(100,150,200), base=(255,0,0), alpha=255 (opaque foreground -> video wins)
    // pixel 1: video=(100,150,200), base=(255,0,0), alpha=0   (transparent -> base/text wins)
    // pixel 2: video=(100,100,100), base=(200,0,0), alpha=128 (~50% blend)
    const video = new Uint8ClampedArray([
      100, 150, 200, 255,
      100, 150, 200, 255,
      100, 100, 100, 255,
    ]);
    const base = new Uint8ClampedArray([
      255, 0, 0, 255,
      255, 0, 0, 255,
      200, 0, 0, 255,
    ]);
    const mask = new Uint8ClampedArray([255, 0, 128]);

    const out = compositeAlphaPixels(video, base, mask, 1);

    // Pixel 0: exact video color
    expect(out[0]).toBe(100);
    expect(out[1]).toBe(150);
    expect(out[2]).toBe(200);
    expect(out[3]).toBe(255);

    // Pixel 1: exact base (text) color
    expect(out[4]).toBe(255);
    expect(out[5]).toBe(0);
    expect(out[6]).toBe(0);

    // Pixel 2: blended ~ (150, 50, 50)
    expect(out[8]).toBeGreaterThanOrEqual(148);
    expect(out[8]).toBeLessThanOrEqual(152);
    expect(out[9]).toBeGreaterThanOrEqual(48);
    expect(out[9]).toBeLessThanOrEqual(52);
  });

  it('preserves original frame when no typography is drawn (base === video)', () => {
    const video = new Uint8ClampedArray([40, 80, 120, 255, 200, 10, 5, 255]);
    const mask = new Uint8ClampedArray([0, 255]);
    const out = compositeAlphaPixels(video, video, mask, 1);
    expect(Array.from(out)).toEqual(Array.from(video));
  });
});
