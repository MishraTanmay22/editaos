import { describe, it, expect } from 'vitest';
import { evaluateKeyframes, evaluateKeyframeTracks } from '@/engine/animation/KeyframeEvaluator';
import type { AnimationTrack } from '@/types/phase4';

describe('KeyframeEvaluator', () => {
  it('interpolates deterministically and clamps outside keyframe bounds', () => {
    const kfs = [
      { timeSec: 1, value: 0, easing: 'linear' as const },
      { timeSec: 3, value: 100, easing: 'linear' as const },
    ];
    expect(evaluateKeyframes(kfs, 0)).toBe(0);
    expect(evaluateKeyframes(kfs, 2)).toBeCloseTo(50, 3);
    expect(evaluateKeyframes(kfs, 5)).toBe(100);
  });

  it('evaluates unsorted multi-property tracks for a specific layer', () => {
    const tracks: AnimationTrack[] = [
      {
        id: 't1',
        layerId: 'layer-a',
        property: 'opacity',
        keyframes: [
          { timeSec: 2, value: 1, easing: 'linear' },
          { timeSec: 0, value: 0, easing: 'linear' },
        ],
      },
      {
        id: 't2',
        layerId: 'layer-b',
        property: 'x',
        keyframes: [{ timeSec: 0, value: 0.9, easing: 'linear' }],
      },
    ];
    const res = evaluateKeyframeTracks(tracks, 'layer-a', 1);
    expect(res.opacity).toBeCloseTo(0.5, 3);
    expect(res.x).toBeUndefined();
  });
});
