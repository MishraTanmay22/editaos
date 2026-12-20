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

  it('hides continuous animations strictly outside [startTimeSec, endTimeSec]', () => {
    const cfg = createDefaultAnimationConfig('pulse-emphasis', 2.0);
    cfg.enabled = true;
    cfg.endTimeSec = 5.0;

    expect(evaluateAnimationState(cfg, 1.0).opacity).toBe(0);
    expect(evaluateAnimationState(cfg, 3.0).opacity).toBe(1);
    expect(evaluateAnimationState(cfg, 5.5).opacity).toBe(0);
  });

  it('handles overlapping entry and exit durations safely', () => {
    const cfg = createDefaultAnimationConfig('smooth-fade', 1.0);
    cfg.enabled = true;
    cfg.durationSec = 2.0;
    cfg.exitDurationSec = 2.0;
    cfg.endTimeSec = 2.0; // Total window = 1.0s < 4.0s

    const mid = evaluateAnimationState(cfg, 1.5);
    expect(Number.isFinite(mid.opacity)).toBe(true);
    expect(mid.opacity).toBeGreaterThanOrEqual(0);
    expect(mid.opacity).toBeLessThanOrEqual(1);
  });

  it('animates gradientShift, outlineProgress, shadowScale, and highlightProgress', () => {
    const gCfg = { ...createDefaultAnimationConfig('gradient-movement', 0), enabled: true };
    expect(evaluateAnimationState(gCfg, 1.0).gradientShift).not.toBe(
      evaluateAnimationState(gCfg, 0.0).gradientShift
    );

    const oCfg = { ...createDefaultAnimationConfig('outline-reveal', 0), enabled: true };
    expect(evaluateAnimationState(oCfg, 0.35).outlineProgress).toBeGreaterThan(0);

    const sCfg = { ...createDefaultAnimationConfig('shadow-expansion', 0), enabled: true };
    expect(evaluateAnimationState(sCfg, 0.7).shadowScale).toBeGreaterThan(0.5);

    const hCfg = { ...createDefaultAnimationConfig('sweep-highlight', 0), enabled: true };
    expect(evaluateAnimationState(hCfg, 0.4).highlightProgress).toBeGreaterThan(0);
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
