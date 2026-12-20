import { describe, it, expect } from 'vitest';
import { ANIMATION_PRESETS, createDefaultAnimationConfig } from '@/engine/animation/AnimationPresets';
import { evaluateAnimationState } from '@/engine/animation/AnimationEngine';
import { applyEasing, cubicBezier } from '@/engine/animation/Easing';

describe('AnimationEngine & Easing', () => {
  it('exposes exactly 30 distinct animation presets', () => {
    expect(ANIMATION_PRESETS.length).toBe(30);
    const ids = new Set(ANIMATION_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(30);
  });

  it('produces strictly deterministic outputs independent of seek order', () => {
    const cfg = createDefaultAnimationConfig('overshoot-pop', 1.0);
    cfg.enabled = true;

    const atStart = evaluateAnimationState(cfg, 1.0);
    const atMidForward = evaluateAnimationState(cfg, 1.25);
    const atEnd = evaluateAnimationState(cfg, 2.0);
    // Reverse seek back to 1.25s must match byte-for-byte
    const atMidReverse = evaluateAnimationState(cfg, 1.25);

    expect(atStart.phase).toBe('enter');
    expect(atEnd.phase).toBe('hold');
    expect(atMidReverse).toEqual(atMidForward);
  });

  it('evaluates all 30 presets cleanly without NaN values', () => {
    for (const preset of ANIMATION_PRESETS) {
      const cfg = createDefaultAnimationConfig(preset.id, 0);
      cfg.enabled = true;
      for (const t of [0, 0.2, 0.5, 1.2]) {
        const state = evaluateAnimationState(cfg, t);
        expect(Number.isFinite(state.opacity)).toBe(true);
        expect(Number.isFinite(state.scaleX)).toBe(true);
        expect(Number.isFinite(state.offsetYRatio)).toBe(true);
      }
    }
  });

  it('computes easing curves accurately at endpoints', () => {
    expect(applyEasing(0, 'ease-out')).toBe(0);
    expect(applyEasing(1, 'ease-out')).toBe(1);
    expect(applyEasing(0, 'elastic')).toBe(0);
    expect(applyEasing(1, 'elastic')).toBe(1);
    expect(cubicBezier(0, 0.22, 1, 0.36, 1)).toBeCloseTo(0, 3);
    expect(cubicBezier(1, 0.22, 1, 0.36, 1)).toBeCloseTo(1, 3);
  });
});
