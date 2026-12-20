export type InferenceBackend = 'GPU' | 'CPU' | 'UNINITIALIZED';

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
  inferenceLatencyMs: number;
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

export const DEFAULT_MASK_REFINEMENT: MaskRefinementConfig = {
  confidenceThreshold: 0.5,
  softness: 0.15,
  featherRadius: 2,
  temporalSmoothing: 0.45,
  morphologyRadius: 0,
};
