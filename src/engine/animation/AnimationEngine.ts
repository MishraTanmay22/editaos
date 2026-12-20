import type { AnimationConfig, AnimationTransformState } from '@/types/phase4';
import { applyEasing } from './Easing';

export const IDENTITY_TRANSFORM: AnimationTransformState = {
  phase: 'hold',
  progress: 1,
  offsetXRatio: 0,
  offsetYRatio: 0,
  scaleX: 1,
  scaleY: 1,
  rotationDeg: 0,
  skewXDeg: 0,
  opacity: 1,
  blurPx: 0,
  letterSpacingDelta: 0,
  clipProgress: 1,
  clipMode: 'none',
  gradientShift: 0,
  outlineProgress: 1,
  shadowScale: 1,
  visibleRatio: 1,
  highlightProgress: 0,
};

/**
 * Pure, deterministic, timestamp-driven animation evaluator.
 * Produces identical output for any given (config, currentTimeSec) regardless of seek order.
 */
export function evaluateAnimationState(
  config: AnimationConfig | undefined,
  currentTimeSec: number
): AnimationTransformState {
  if (!config || !config.enabled) {
    return IDENTITY_TRANSFORM;
  }

  const start = config.startTimeSec + config.delaySec;
  let dur = Math.max(0.05, config.durationSec);
  let exitDur = Math.max(0, config.exitDurationSec);
  const end = config.endTimeSec;
  const intensity = Math.max(0.1, Math.min(2.5, config.intensity));

  // Prevent overlapping entry and exit durations when explicit endTimeSec is short
  if (end !== undefined && end > start && dur + exitDur > end - start) {
    const ratio = (end - start) / (dur + exitDur);
    dur = Math.max(0.01, dur * ratio);
    exitDur = Math.max(0, exitDur * ratio);
  }

  let phase: AnimationTransformState['phase'] = 'hold';
  let rawT = 1;

  if (currentTimeSec < start) {
    phase = 'before';
    rawT = 0;
  } else if (end !== undefined && currentTimeSec >= end) {
    phase = 'after';
    rawT = 0;
  } else if (currentTimeSec < start + dur) {
    phase = 'enter';
    rawT = (currentTimeSec - start) / dur;
  } else if (end !== undefined && exitDur > 0 && currentTimeSec >= end - exitDur) {
    phase = 'exit';
    rawT = Math.max(0, Math.min(1, (end - currentTimeSec) / exitDur));
  } else {
    phase = 'hold';
    rawT = 1;
  }

  // Strictly hide all animated layers (including continuous presets) outside [start, end]
  if (phase === 'before' || phase === 'after') {
    return {
      ...IDENTITY_TRANSFORM,
      phase,
      progress: 0,
      opacity: 0,
      visibleRatio: 0,
      clipProgress: 0,
      outlineProgress: 0,
    };
  }

  const p = applyEasing(rawT, config.easing, config.cubicBezier);
  const inv = 1 - p;
  const elapsed = Math.max(0, currentTimeSec - start);

  const dirSignX = config.direction === 'left' ? 1 : config.direction === 'right' ? -1 : 0;
  const dirSignY = config.direction === 'up' ? 1 : config.direction === 'down' ? -1 : 0;

  const state: AnimationTransformState = {
    ...IDENTITY_TRANSFORM,
    phase,
    progress: p,
  };

  switch (config.presetId) {
    case 'smooth-fade':
      state.opacity = Math.max(0, Math.min(1, p));
      break;
    case 'scale-reveal':
      state.scaleX = state.scaleY = 1 - inv * 0.4 * intensity;
      state.opacity = Math.max(0, Math.min(1, rawT * 1.4));
      break;
    case 'overshoot-pop':
      state.scaleX = state.scaleY = Math.max(0.01, 0.2 + 0.8 * p);
      state.opacity = Math.max(0, Math.min(1, rawT * 2.5));
      break;
    case 'elastic-pop':
      state.scaleX = state.scaleY = Math.max(0.01, 0.35 + 0.65 * p);
      state.opacity = Math.max(0, Math.min(1, rawT * 3));
      break;
    case 'vertical-slide':
      state.offsetYRatio = inv * 0.16 * intensity * (dirSignY || 1);
      state.opacity = Math.max(0, Math.min(1, rawT * 1.6));
      break;
    case 'horizontal-slide':
      state.offsetXRatio = inv * 0.2 * intensity * (dirSignX || 1);
      state.opacity = Math.max(0, Math.min(1, rawT * 1.6));
      break;
    case 'blur-reveal':
      state.blurPx = inv * 18 * intensity;
      state.opacity = Math.max(0, Math.min(1, p));
      state.scaleX = state.scaleY = 1 + inv * 0.08;
      break;
    case 'word-cascade':
      state.offsetYRatio = inv * 0.1 * intensity;
      state.visibleRatio = Math.max(0, Math.min(1, rawT));
      state.opacity = Math.max(0, Math.min(1, rawT * 1.8));
      break;
    case 'char-cascade':
      state.offsetYRatio = inv * 0.08 * intensity;
      state.visibleRatio = Math.max(0, Math.min(1, rawT));
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
    case 'typewriter':
      state.visibleRatio = Math.max(0, Math.min(1, rawT));
      state.opacity = rawT > 0 ? 1 : 0;
      break;
    case 'fluid-expansion':
      state.scaleX = 0.4 + 0.6 * p;
      state.scaleY = 1.25 - 0.25 * p;
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
    case 'tracking-expansion':
      state.letterSpacingDelta = -0.14 * inv * intensity;
      state.opacity = Math.max(0, Math.min(1, p));
      break;
    case 'masked-reveal':
      state.clipMode = 'center';
      state.clipProgress = Math.max(0, Math.min(1, p));
      break;
    case 'vertical-wipe':
      state.clipMode = 'vertical';
      state.clipProgress = Math.max(0, Math.min(1, p));
      break;
    case 'horizontal-wipe':
      state.clipMode = 'horizontal';
      state.clipProgress = Math.max(0, Math.min(1, p));
      break;
    case 'diagonal-wipe':
      state.clipMode = 'diagonal';
      state.clipProgress = Math.max(0, Math.min(1, p));
      break;
    case 'rotational-entrance':
      state.rotationDeg = inv * -14 * intensity;
      state.scaleX = state.scaleY = 0.6 + 0.4 * p;
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
    case 'perspective-flip':
      state.scaleY = Math.max(0.05, Math.abs(p));
      state.skewXDeg = inv * 24 * intensity;
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
    case 'bounce-emphasis':
      state.offsetYRatio = -inv * 0.22 * intensity;
      state.opacity = rawT > 0 ? 1 : 0;
      break;
    case 'pulse-emphasis':
      state.scaleX = state.scaleY = 1 + Math.sin(elapsed * 4.2) * 0.06 * intensity;
      break;
    case 'sweep-highlight':
      state.highlightProgress = phase === 'enter' ? rawT : phase === 'hold' ? 1 : 0;
      state.opacity = Math.max(0, Math.min(1, rawT * 2.2));
      break;
    case 'gradient-movement':
      state.gradientShift = (elapsed * 0.45 * intensity) % 1;
      break;
    case 'outline-reveal':
      state.outlineProgress = Math.max(0, Math.min(1, p));
      state.opacity = Math.max(0, Math.min(1, rawT * 2.5));
      break;
    case 'shadow-expansion':
      state.shadowScale = 0.2 + p * 1.4 * intensity;
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
    case 'split-line-reveal':
      state.offsetYRatio = inv * 0.14 * intensity;
      state.clipMode = 'vertical';
      state.clipProgress = Math.max(0, Math.min(1, p));
      break;
    case 'floating-motion':
      state.offsetYRatio = Math.sin(elapsed * 2.4) * 0.025 * intensity;
      break;
    case 'wave-motion':
      state.offsetYRatio = Math.sin(elapsed * 3.6) * 0.02 * intensity;
      state.rotationDeg = Math.cos(elapsed * 2.8) * 2.5 * intensity;
      break;
    case 'compression-reveal':
      state.letterSpacingDelta = inv * 0.22 * intensity;
      state.scaleX = 1 + inv * 0.2 * intensity;
      state.opacity = Math.max(0, Math.min(1, p));
      break;
    case 'cinematic-slow-reveal':
      state.opacity = Math.max(0, Math.min(1, p));
      state.letterSpacingDelta = inv * 0.08 * intensity;
      state.blurPx = inv * 8 * intensity;
      state.scaleX = state.scaleY = 1.08 - 0.08 * p;
      break;
    case 'dynamic-word-emphasis':
      state.scaleX = state.scaleY = 0.75 + 0.25 * p + (phase === 'hold' ? Math.sin(elapsed * 3) * 0.02 * intensity : 0);
      state.visibleRatio = Math.max(0, Math.min(1, rawT));
      state.opacity = Math.max(0, Math.min(1, rawT * 2));
      break;
  }

  return state;
}
