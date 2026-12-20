import { VideoSource } from './video/VideoSource';
import { PlaybackController } from './video/PlaybackController';
import { FrameProvider } from './video/FrameProvider';
import { ForegroundExtractor } from './compositing/ForegroundExtractor';
import { PerformanceMonitor } from './performance/PerformanceMonitor';
import type { WorkerRequest, WorkerResponse } from '@/workers/segmentation.worker';
import {
  DEFAULT_MASK_REFINEMENT,
  type FramePacket,
  type InferenceBackend,
  type MaskRefinementConfig,
  type PlaybackState,
  type SegmentationMetrics,
  type VideoMetadata,
} from '@/types/billboard';

export interface PipelineCallbacks {
  onBackendReady?: (backend: InferenceBackend, labels: string[]) => void;
  onMetrics?: (metrics: SegmentationMetrics) => void;
  onPlaybackState?: (state: PlaybackState) => void;
  onError?: (message: string) => void;
}

export class BillboardPipeline {
  public readonly videoSource = new VideoSource();
  public readonly playback = new PlaybackController();
  public readonly performance = new PerformanceMonitor();
  private readonly extractor = new ForegroundExtractor();
  private frameProvider: FrameProvider;

  private worker: Worker | null = null;
  private workerReady = false;
  private isWorkerBusy = false;
  private pendingPacket: FramePacket | null = null;
  private inFlightBitmaps = new Map<number, ImageBitmap>();

  private videoEl: HTMLVideoElement | null = null;
  private maskCanvas: HTMLCanvasElement | null = null;
  private foregroundCanvas: HTMLCanvasElement | null = null;

  private config: MaskRefinementConfig = { ...DEFAULT_MASK_REFINEMENT };
  private callbacks: PipelineCallbacks;
  private unsubPlayback: (() => void) | null = null;

  constructor(callbacks: PipelineCallbacks = {}) {
    this.callbacks = callbacks;
    this.frameProvider = new FrameProvider(this.playback, (packet) => {
      this.enqueueFrame(packet);
    });
  }

  public async init(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (this.worker) return;

    this.worker = new Worker(new URL('../workers/segmentation.worker.ts', import.meta.url));
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      this.handleWorkerMessage(event.data);
    };
    this.worker.onerror = (err) => {
      this.isWorkerBusy = false;
      for (const bmp of this.inFlightBitmaps.values()) {
        bmp.close();
      }
      this.inFlightBitmaps.clear();
      this.callbacks.onError?.(err.message || 'Segmentation worker error');
      this.flushPending();
    };

    const initMsg: WorkerRequest = {
      type: 'init',
      wasmBasePath: '/mediapipe/wasm',
      modelAssetPath: '/models/selfie_segmenter.tflite',
    };
    this.worker.postMessage(initMsg);
  }

  public attachElements(
    video: HTMLVideoElement,
    maskCanvas: HTMLCanvasElement,
    foregroundCanvas: HTMLCanvasElement
  ): void {
    this.detachElements();
    this.videoEl = video;
    this.maskCanvas = maskCanvas;
    this.foregroundCanvas = foregroundCanvas;

    const detachPlayback = this.playback.attach(video);
    const unsubState = this.playback.subscribe((state) => {
      this.callbacks.onPlaybackState?.(state);
    });

    this.unsubPlayback = () => {
      detachPlayback();
      unsubState();
    };

    this.frameProvider.start(video);
  }

  public detachElements(): void {
    this.frameProvider.stop();
    this.unsubPlayback?.();
    this.unsubPlayback = null;
    this.videoEl = null;
    this.maskCanvas = null;
    this.foregroundCanvas = null;
  }

  public async loadVideoFile(file: File): Promise<VideoMetadata> {
    const metadata = await this.videoSource.loadFile(file);
    this.resetProcessing();
    return metadata;
  }

  public updateConfig(next: Partial<MaskRefinementConfig>): void {
    this.config = { ...this.config, ...next };
  }

  public getConfig(): MaskRefinementConfig {
    return { ...this.config };
  }

  public resetProcessing(): void {
    const genId = this.playback.bumpGeneration();
    this.frameProvider.reset();
    this.performance.reset();

    if (this.pendingPacket) {
      this.pendingPacket.bitmap.close();
      this.pendingPacket = null;
    }

    for (const bmp of this.inFlightBitmaps.values()) {
      bmp.close();
    }
    this.inFlightBitmaps.clear();

    if (this.worker && this.workerReady) {
      const msg: WorkerRequest = { type: 'reset', generationId: genId };
      this.worker.postMessage(msg);
    }
  }

  public async processCurrentFrame(): Promise<void> {
    if (!this.videoEl) return;
    const packet = await this.frameProvider.captureSingleFrame(this.videoEl);
    if (packet) {
      this.enqueueFrame(packet);
    }
  }

  public dispose(): void {
    this.detachElements();
    this.resetProcessing();
    this.videoSource.dispose();
    this.extractor.dispose();

    if (this.worker) {
      const msg: WorkerRequest = { type: 'dispose' };
      this.worker.postMessage(msg);
      this.worker.terminate();
      this.worker = null;
      this.workerReady = false;
    }
  }

  private enqueueFrame(packet: FramePacket): void {
    if (!this.worker || !this.workerReady) {
      packet.bitmap.close();
      return;
    }

    if (this.isWorkerBusy) {
      if (this.pendingPacket) {
        this.pendingPacket.bitmap.close();
        this.performance.recordDroppedFrame();
      }
      this.pendingPacket = packet;
      return;
    }

    void this.dispatchToWorker(packet);
  }

  private async dispatchToWorker(packet: FramePacket): Promise<void> {
    if (!this.worker || !this.workerReady) {
      packet.bitmap.close();
      return;
    }

    if (packet.generationId < this.playback.getGenerationId()) {
      packet.bitmap.close();
      this.flushPending();
      return;
    }

    this.isWorkerBusy = true;
    let workerBitmap: ImageBitmap | null = null;

    try {
      // Clone bitmap: one for worker transfer, one kept for foreground compositing
      workerBitmap = await createImageBitmap(packet.bitmap);

      // Re-check generation after async clone in case seek/replace/reset happened
      if (
        !this.worker ||
        !this.workerReady ||
        packet.generationId < this.playback.getGenerationId()
      ) {
        workerBitmap.close();
        packet.bitmap.close();
        this.isWorkerBusy = false;
        this.flushPending();
        return;
      }

      this.inFlightBitmaps.set(packet.frameId, packet.bitmap);

      const msg: WorkerRequest = {
        type: 'processFrame',
        frameId: packet.frameId,
        generationId: packet.generationId,
        timestampMs: packet.timestampMs,
        bitmap: workerBitmap,
        config: this.config,
      };

      const toTransfer = workerBitmap;
      workerBitmap = null; // Ownership transferred to worker
      this.worker.postMessage(msg, [toTransfer]);
    } catch {
      workerBitmap?.close();
      const kept = this.inFlightBitmaps.get(packet.frameId);
      if (kept) {
        kept.close();
        this.inFlightBitmaps.delete(packet.frameId);
      } else {
        packet.bitmap.close();
      }
      this.isWorkerBusy = false;
      this.flushPending();
    }
  }

  private handleWorkerMessage(msg: WorkerResponse): void {
    if (msg.type === 'ready') {
      this.workerReady = true;
      this.performance.setBackend(msg.backend);
      this.callbacks.onBackendReady?.(msg.backend, msg.labels);
      this.callbacks.onMetrics?.(this.performance.getMetrics());
      return;
    }

    if (msg.type === 'error') {
      if (msg.frameId !== undefined) {
        const bmp = this.inFlightBitmaps.get(msg.frameId);
        if (bmp) {
          bmp.close();
          this.inFlightBitmaps.delete(msg.frameId);
        }
      } else {
        for (const bmp of this.inFlightBitmaps.values()) {
          bmp.close();
        }
        this.inFlightBitmaps.clear();
      }
      this.isWorkerBusy = false;
      this.callbacks.onError?.(msg.message);
      this.flushPending();
      return;
    }

    if (msg.type === 'stale') {
      const bmp = this.inFlightBitmaps.get(msg.frameId);
      if (bmp) {
        bmp.close();
        this.inFlightBitmaps.delete(msg.frameId);
      }
      this.isWorkerBusy = false;
      this.flushPending();
      return;
    }

    if (msg.type === 'result') {
      this.isWorkerBusy = false;
      const sourceBitmap = this.inFlightBitmaps.get(msg.frameId);
      this.inFlightBitmaps.delete(msg.frameId);

      const currentGen = this.playback.getGenerationId();
      if (msg.generationId < currentGen) {
        sourceBitmap?.close();
        this.flushPending();
        return;
      }

      if (this.maskCanvas) {
        this.extractor.renderMaskPreview(this.maskCanvas, msg.maskData, msg.width, msg.height);
      }

      if (this.foregroundCanvas && sourceBitmap) {
        this.extractor.renderIsolatedForeground(
          this.foregroundCanvas,
          sourceBitmap,
          msg.maskData,
          msg.width,
          msg.height
        );
      }

      sourceBitmap?.close();

      this.performance.setBackend(msg.backend);
      this.performance.recordProcessedFrame(msg.inferenceLatencyMs, msg.timestampMs);
      this.callbacks.onMetrics?.(this.performance.getMetrics());

      this.flushPending();
    }
  }

  private flushPending(): void {
    if (this.pendingPacket && !this.isWorkerBusy) {
      const next = this.pendingPacket;
      this.pendingPacket = null;
      void this.dispatchToWorker(next);
    }
  }
}
