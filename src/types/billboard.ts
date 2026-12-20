import type {
  TextExtrusionConfig,
  TextGradientConfig,
  TextOutlineConfig,
  TextShadowConfig,
  TypographyRole,
} from './phase3';
import type { AnimationConfig } from './phase4';

export type InferenceBackend = 'GPU' | 'CPU' | 'UNINITIALIZED';
export type RenderingBackend = 'WEBGL2' | 'CANVAS2D' | 'UNINITIALIZED';

export type WorkerLifecycleState =
  | 'initializing'
  | 'ready'
  | 'processing'
  | 'recovering'
  | 'failed'
  | 'disposed';

export type PreviewQuality = 'performance' | 'balanced' | 'high' | 'source';

export const PREVIEW_QUALITY_SCALE: Record<PreviewQuality, number> = {
  performance: 0.5,
  balanced: 0.75,
  high: 0.9,
  source: 1.0,
};

export interface VideoMetadata {
  name: string;
  sizeBytes: number;
  mimeType: string;
  durationSec: number;
  width: number;
  height: number;
  aspectRatio: number;
  orientation: 'vertical' | 'horizontal' | 'square';
  objectUrl: string;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: number;
  isSeeking: boolean;
  ended: boolean;
}

export interface MaskRefinementConfig {
  /** Confidence threshold [0, 1] below which pixels are treated as background */
  confidenceThreshold: number;
  /** Soft alpha transition width around threshold [0, 0.5] */
  softness: number;
  /** Edge feathering radius in pixels [0, 12] */
  featherRadius: number;
  /** Temporal smoothing factor [0, 0.95] (0 = disabled, higher = smoother) */
  temporalSmoothing: number;
  /** Morphological radius in pixels [-4, 4] (negative = erode, positive = dilate) */
  morphologyRadius: number;
}

export interface SegmentationMetrics {
  backend: InferenceBackend;
  renderingBackend: RenderingBackend;
  workerState: WorkerLifecycleState;
  inferenceLatencyMs: number;
  maskRefinementLatencyMs: number;
  compositingLatencyMs: number;
  processingFps: number;
  droppedFrames: number;
  processedFrames: number;
  lastFrameTimestampMs: number;
}

export interface FramePacket {
  frameId: number;
  generationId: number;
  timestampMs: number;
  width: number;
  height: number;
  bitmap: ImageBitmap;
}

export interface ProcessedFrameResult {
  frameId: number;
  generationId: number;
  timestampMs: number;
  width: number;
  height: number;
  /** Raw or refined single-channel alpha mask [0..255] */
  maskData: Uint8ClampedArray;
  inferenceLatencyMs: number;
  backend: InferenceBackend;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface SubjectBounds {
  /** Normalized bounding box [0..1] */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  /** Approximate fraction of frame occupied by foreground [0..1] */
  coverage: number;
  isEmpty: boolean;
}

export type PlacementPreset =
  | 'behind-head'
  | 'behind-upper-body'
  | 'upper-background'
  | 'center-background'
  | 'full-width-billboard'
  | 'lower-background';

export interface PlacementSuggestion {
  preset: PlacementPreset;
  label: string;
  position: NormalizedPoint;
  fontSize: number;
  estimatedVisibility: number;
}

export type TextAlignment = 'left' | 'center' | 'right';
export type TextCase = 'none' | 'uppercase' | 'lowercase';

export interface BaseLayerConfig {
  id: string;
  visible: boolean;
  opacity: number;
  zIndex: number;
}

export interface VideoLayerConfig extends BaseLayerConfig {
  type: 'video';
}

export interface ForegroundLayerConfig extends BaseLayerConfig {
  type: 'foreground';
}

export interface TextLayerConfig extends BaseLayerConfig {
  type: 'text';
  content: string;
  fontFamily: string;
  /** Relative to frame height (e.g. 0.16 = 16% of frame height) */
  fontSize: number;
  fontSizeUnit: 'relative-to-frame-height';
  fontWeight: number;
  color: string;
  letterSpacing: number;
  lineHeight: number;
  alignment: TextAlignment;
  textCase: TextCase;
  position: NormalizedPoint;
  scale: number;
  rotation: number;
  // Phase 3 optional extensions (backward compatible with Phase 2 configs)
  role?: TypographyRole;
  locked?: boolean;
  fillMode?: 'solid' | 'gradient';
  gradient?: TextGradientConfig;
  outline?: TextOutlineConfig;
  shadow?: TextShadowConfig;
  extrusion?: TextExtrusionConfig;
  // Phase 4 optional timestamp-driven animation
  animation?: AnimationConfig;
}

export type BillboardLayer = VideoLayerConfig | TextLayerConfig | ForegroundLayerConfig;

export interface BillboardConfig {
  version: 1;
  skill: 'billboard';
  canvas: {
    aspectRatio: string;
    resolutionMode: PreviewQuality;
  };
  layers: BillboardLayer[];
}

export const SUPPORTED_FONTS = [
  'Anton',
  'Bebas Neue',
  'Oswald',
  'Inter',
  'Montserrat',
  'Archivo Black',
  'Barlow Condensed',
] as const;

export const SUPPORTED_FONT_WEIGHTS: Record<string, readonly number[]> = {
  Anton: [400],
  'Bebas Neue': [400],
  'Archivo Black': [400],
  Oswald: [400, 500, 600, 700],
  Inter: [400, 600, 700, 800, 900],
  Montserrat: [400, 600, 700, 800, 900],
  'Barlow Condensed': [400, 600, 700, 800, 900],
  Teko: [400, 700],
  'League Spartan': [400, 700],
  'Big Shoulders Display': [400, 700],
  'Space Grotesk': [400, 700],
  Sora: [400, 700],
  Outfit: [400, 700],
  Poppins: [400, 700],
  'DM Sans': [400, 700],
  'Playfair Display': [400, 700],
  'Bodoni Moda': [400, 700],
  'Instrument Serif': [400],
  'JetBrains Mono': [400, 700],
  Staatliches: [400],
};

export const DEFAULT_MASK_REFINEMENT: MaskRefinementConfig = {
  confidenceThreshold: 0.56,
  softness: 0.1,
  featherRadius: 1,
  temporalSmoothing: 0.25,
  morphologyRadius: 1,
};
