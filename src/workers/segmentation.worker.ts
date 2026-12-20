/// <reference lib="webworker" />

import { MediaPipeSegmenter } from '@/engine/segmentation/MediaPipeSegmenter';
import { MaskProcessor } from '@/engine/segmentation/MaskProcessor';
import type { InferenceBackend, MaskRefinementConfig } from '@/types/billboard';

export type WorkerRequest =
  | { type: 'init'; wasmBasePath?: string; modelAssetPath?: string }
  | {
      type: 'processFrame';
      frameId: number;
      generationId: number;
      timestampMs: number;
      bitmap: ImageBitmap;
      config: MaskRefinementConfig;
    }
  | { type: 'reset'; generationId: number }
  | { type: 'dispose' };

export type WorkerResponse =
  | { type: 'ready'; backend: InferenceBackend; labels: string[] }
  | {
      type: 'result';
      frameId: number;
      generationId: number;
      timestampMs: number;
      width: number;
      height: number;
      maskData: Uint8ClampedArray;
      inferenceLatencyMs: number;
      backend: InferenceBackend;
    }
  | { type: 'stale'; frameId: number; generationId: number }
  | { type: 'error'; message: string; frameId?: number; generationId?: number };

let segmenter: MediaPipeSegmenter | null = null;
const maskProcessor = new MaskProcessor();
let activeGenerationId = 0;

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      segmenter?.dispose();
      segmenter = new MediaPipeSegmenter({
        wasmBasePath: msg.wasmBasePath ?? '/mediapipe/wasm',
        modelAssetPath: msg.modelAssetPath ?? '/models/selfie_segmenter.tflite',
        preferredDelegate: 'CPU',
      });
      const backend = await segmenter.init();
      const response: WorkerResponse = {
        type: 'ready',
        backend,
        labels: segmenter.getLabels(),
      };
      self.postMessage(response);
    } catch (err) {
      const response: WorkerResponse = {
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      };
      self.postMessage(response);
    }
    return;
  }

  if (msg.type === 'reset') {
    if (msg.generationId >= activeGenerationId) {
      activeGenerationId = msg.generationId;
    }
    maskProcessor.reset();
    return;
  }

  if (msg.type === 'dispose') {
    segmenter?.dispose();
    segmenter = null;
    maskProcessor.reset();
    return;
  }

  if (msg.type === 'processFrame') {
    const { frameId, generationId, timestampMs, bitmap, config } = msg;

    if (generationId < activeGenerationId || !segmenter) {
      bitmap.close();
      const response: WorkerResponse = { type: 'stale', frameId, generationId };
      self.postMessage(response);
      return;
    }

    if (generationId > activeGenerationId) {
      activeGenerationId = generationId;
      maskProcessor.reset();
    }

    try {
      const raw = segmenter.segmentFrame(bitmap, timestampMs);

      if (!raw) {
        const response: WorkerResponse = {
          type: 'stale',
          frameId,
          generationId,
        };
        self.postMessage(response);
        return;
      }

      if (generationId < activeGenerationId) {
        const response: WorkerResponse = { type: 'stale', frameId, generationId };
        self.postMessage(response);
        return;
      }

      const refined = maskProcessor.process(raw.confidence, raw.width, raw.height, config);
      const response: WorkerResponse = {
        type: 'result',
        frameId,
        generationId,
        timestampMs,
        width: raw.width,
        height: raw.height,
        maskData: refined,
        inferenceLatencyMs: raw.inferenceLatencyMs,
        backend: raw.backend,
      };
      self.postMessage(response, [refined.buffer]);
    } catch (err) {
      const response: WorkerResponse = {
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
        frameId,
        generationId,
      };
      self.postMessage(response);
    } finally {
      bitmap.close();
    }
  }
};
