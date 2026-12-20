import { describe, it, expect } from 'vitest';
import { calculateAutoTextSize, classifyShotFraming } from '@/engine/typography/TextSizingEngine';

describe('TextSizingEngine', () => {
  it('classifies close-up, mid-shot, full-body, and no-subject framing', () => {
    expect(
      classifyShotFraming({ minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0, centerX: 0.5, centerY: 0.5, coverage: 0, isEmpty: true })
    ).toBe('no-subject');
    expect(
      classifyShotFraming({ minX: 0.1, minY: 0.05, maxX: 0.9, maxY: 0.95, width: 0.8, height: 0.9, centerX: 0.5, centerY: 0.5, coverage: 0.45, isEmpty: false })
    ).toBe('close-up');
    expect(
      classifyShotFraming({ minX: 0.25, minY: 0.15, maxX: 0.75, maxY: 0.85, width: 0.5, height: 0.7, centerX: 0.5, centerY: 0.5, coverage: 0.22, isEmpty: false })
    ).toBe('mid-shot');
    expect(
      classifyShotFraming({ minX: 0.4, minY: 0.25, maxX: 0.6, maxY: 0.9, width: 0.2, height: 0.65, centerX: 0.5, centerY: 0.58, coverage: 0.08, isEmpty: false })
    ).toBe('full-body');
  });

  it('computes safe bounded sizes across aspect ratios and text lengths', () => {
    const midBounds = {
      minX: 0.25, minY: 0.15, maxX: 0.75, maxY: 0.85,
      width: 0.5, height: 0.7, centerX: 0.5, centerY: 0.5, coverage: 0.22, isEmpty: false,
    };
    const shortRes = calculateAutoTextSize({
      text: 'HI',
      bounds: midBounds,
      frameWidth: 1280,
      frameHeight: 720,
    });
    const longRes = calculateAutoTextSize({
      text: 'THIS IS A VERY LONG EDITORIAL HEADLINE',
      bounds: midBounds,
      frameWidth: 1080,
      frameHeight: 1920,
    });
    expect(shortRes.fontSize).toBeGreaterThan(longRes.fontSize);
    expect(longRes.fontSize).toBeGreaterThanOrEqual(0.06);
    expect(shortRes.fontSize).toBeLessThanOrEqual(0.32);
  });
});
