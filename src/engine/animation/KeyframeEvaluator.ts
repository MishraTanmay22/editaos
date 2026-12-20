import type { AnimationTrack, Keyframe } from '@/types/phase4';
import { applyEasing } from './Easing';

export interface EvaluatedTrackOverrides {
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
  opacity?: number;
}

export function evaluateKeyframes(keyframes: readonly Keyframe[], currentTimeSec: number): number | undefined {
  if (keyframes.length === 0) return undefined;
  const sorted = [...keyframes].sort((a, b) => a.timeSec - b.timeSec);

  if (currentTimeSec <= sorted[0].timeSec) {
    return sorted[0].value;
  }
  const last = sorted[sorted.length - 1];
  if (currentTimeSec >= last.timeSec) {
    return last.value;
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (currentTimeSec >= a.timeSec && currentTimeSec <= b.timeSec) {
      const span = Math.max(1e-6, b.timeSec - a.timeSec);
      const rawT = (currentTimeSec - a.timeSec) / span;
      const eased = applyEasing(rawT, b.easing);
      return a.value + (b.value - a.value) * eased;
    }
  }

  return last.value;
}

export function evaluateKeyframeTracks(
  tracks: readonly AnimationTrack[],
  layerId: string,
  currentTimeSec: number
): EvaluatedTrackOverrides {
  const result: EvaluatedTrackOverrides = {};
  for (const track of tracks) {
    if (track.layerId !== layerId) continue;
    const val = evaluateKeyframes(track.keyframes, currentTimeSec);
    if (val !== undefined) {
      result[track.property] = val;
    }
  }
  return result;
}
