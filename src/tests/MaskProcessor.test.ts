import { describe, it, expect } from 'vitest';
import { MaskProcessor } from '@/engine/segmentation/MaskProcessor';
import { DEFAULT_MASK_REFINEMENT } from '@/types/billboard';

describe('MaskProcessor', () => {
  it('applies confidence threshold and soft alpha', () => {
    const processor = new MaskProcessor();
    const confidence = new Float32Array([0.1, 0.5, 0.9, 0.95]);
    const mask = processor.process(confidence, 2, 2, {
      ...DEFAULT_MASK_REFINEMENT,
      confidenceThreshold: 0.5,
      softness: 0.2,
      featherRadius: 0,
      temporalSmoothing: 0,
      morphologyRadius: 0,
    });

    expect(mask[0]).toBe(0);
    expect(mask[1]).toBeGreaterThan(100);
    expect(mask[1]).toBeLessThan(155);
    expect(mask[2]).toBe(255);
    expect(mask[3]).toBe(255);
  });

  it('applies temporal smoothing and resets cleanly', () => {
    const processor = new MaskProcessor();
    const config = {
      ...DEFAULT_MASK_REFINEMENT,
      confidenceThreshold: 0.5,
      softness: 0.01,
      featherRadius: 0,
      temporalSmoothing: 0.5,
      morphologyRadius: 0,
    };

    const frame1 = processor.process(new Float32Array([1, 1, 1, 1]), 2, 2, config);
    expect(frame1[0]).toBe(255);

    const frame2 = processor.process(new Float32Array([0, 0, 0, 0]), 2, 2, config);
    // 0.5 * 255 + 0.5 * 0 = 128
    expect(frame2[0]).toBeGreaterThan(120);
    expect(frame2[0]).toBeLessThan(135);

    processor.reset();
    const frame3 = processor.process(new Float32Array([0, 0, 0, 0]), 2, 2, config);
    expect(frame3[0]).toBe(0);

    // Disabling temporal smoothing must clear history so re-enabling starts fresh
    processor.reset();
    const frame4 = processor.process(new Float32Array([1, 1, 1, 1]), 2, 2, config);
    expect(frame4[0]).toBe(255);
    processor.process(new Float32Array([1, 1, 1, 1]), 2, 2, { ...config, temporalSmoothing: 0 });
    const frameAfterReenable = processor.process(new Float32Array([0, 0, 0, 0]), 2, 2, config);
    expect(frameAfterReenable[0]).toBe(0);
  });

  it('resizes masks to target dimensions using bilinear interpolation', () => {
    const processor = new MaskProcessor();
    const src = new Uint8ClampedArray([0, 255, 0, 255]);
    const resized = processor.resizeMask(src, 2, 2, 3, 3);
    expect(resized.length).toBe(9);
    // Left column = 0, middle column = interpolated (~128), right column = 255
    expect(resized[0]).toBe(0);
    expect(resized[1]).toBe(128);
    expect(resized[2]).toBe(255);
    expect(resized[4]).toBe(128);
  });
});
