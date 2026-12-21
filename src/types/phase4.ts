export type EasingType =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'overshoot'
  | 'elastic'
  | 'bounce'
  | 'spring'
  | 'cubic-bezier';

export type AnimationScope = 'block' | 'line' | 'word' | 'char';

export type AnimationDirection = 'up' | 'down' | 'left' | 'right' | 'center';

export type AnimationPresetId =
  | 'smooth-fade'
  | 'scale-reveal'
  | 'overshoot-pop'
  | 'elastic-pop'
  | 'vertical-slide'
  | 'horizontal-slide'
  | 'blur-reveal'
  | 'word-cascade'
  | 'char-cascade'
  | 'typewriter'
  | 'fluid-expansion'
  | 'tracking-expansion'
  | 'masked-reveal'
  | 'vertical-wipe'
  | 'horizontal-wipe'
  | 'diagonal-wipe'
  | 'rotational-entrance'
  | 'perspective-flip'
  | 'bounce-emphasis'
  | 'pulse-emphasis'
  | 'sweep-highlight'
  | 'gradient-movement'
  | 'outline-reveal'
  | 'shadow-expansion'
  | 'split-line-reveal'
  | 'floating-motion'
  | 'wave-motion'
  | 'compression-reveal'
  | 'cinematic-slow-reveal'
  | 'dynamic-word-emphasis';

export interface AnimationConfig {
  enabled: boolean;
  presetId: AnimationPresetId;
  startTimeSec: number;
  durationSec: number;
  exitDurationSec: number;
  /** Optional explicit end time (if omitted, stays visible until end of video) */
  endTimeSec?: number;
  delaySec: number;
  intensity: number;
  direction: AnimationDirection;
  easing: EasingType;
  cubicBezier?: [number, number, number, number];
  scope: AnimationScope;
  staggerSec: number;
}

export interface AnimationPresetDefinition {
  id: AnimationPresetId;
  name: string;
  category: 'entrance' | 'reveal' | 'emphasis' | 'continuous' | 'kinetic';
  defaultDurationSec: number;
  defaultEasing: EasingType;
  defaultScope: AnimationScope;
  defaultDirection: AnimationDirection;
  defaultStaggerSec: number;
  description: string;
}

export interface AnimationTransformState {
  phase: 'before' | 'enter' | 'hold' | 'exit' | 'after';
  progress: number;
  offsetXRatio: number;
  offsetYRatio: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  skewXDeg: number;
  opacity: number;
  blurPx: number;
  letterSpacingDelta: number;
  clipProgress: number;
  clipMode: 'none' | 'vertical' | 'horizontal' | 'diagonal' | 'center';
  gradientShift: number;
  outlineProgress: number;
  shadowScale: number;
  visibleRatio: number;
  highlightProgress: number;
}

export type MotionGraphicType =
  | 'line'
  | 'arrow'
  | 'underline'
  | 'highlight-box'
  | 'info-card'
  | 'glass-panel'
  | 'counter'
  | 'progress-bar'
  | 'bar-chart'
  | 'particles'
  | 'gradient-bg'
  | 'grain';

export interface MotionGraphicLayer {
  id: string;
  type: MotionGraphicType;
  visible: boolean;
  opacity: number;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  secondaryColor?: string;
  label?: string;
  value?: number;
  maxValue?: number;
  values?: number[];
  startTimeSec: number;
  endTimeSec?: number;
  durationSec: number;
}

export interface Keyframe {
  timeSec: number;
  value: number;
  easing: EasingType;
}

export interface AnimationTrack {
  id: string;
  layerId: string;
  property: 'x' | 'y' | 'scale' | 'rotation' | 'opacity';
  keyframes: Keyframe[];
}

export interface BrowserCapabilityReport {
  webgl2: boolean;
  webcodecs: boolean;
  offscreenCanvas: boolean;
  sharedArrayBuffer: boolean;
  requestVideoFrameCallback: boolean;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
}
