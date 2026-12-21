import { VideoSource } from './video/VideoSource';
import { PlaybackController } from './video/PlaybackController';
import { FrameProvider } from './video/FrameProvider';
import { ForegroundExtractor } from './compositing/ForegroundExtractor';
import { BillboardCompositor } from './compositing/BillboardCompositor';
import { PerformanceMonitor } from './performance/PerformanceMonitor';
import { MediaPipeSegmenter } from './segmentation/MediaPipeSegmenter';
import { MaskProcessor } from './segmentation/MaskProcessor';
import { createDefaultBillboardConfig } from './billboard/BillboardConfig';
import { inspectSubjectBounds } from './geometry/SubjectBounds';
import { getPlacementSuggestions } from './geometry/PlacementEngine';
import { extractBackgroundColours } from './colour/ColourExtractor';
import { analyzeVideoRepresentativeColours } from './colour/FrameColourAnalyzer';
import type { ExtractedVideoColours } from '@/types/phase3';
import type { AnimationTrack, MotionGraphicLayer } from '@/types/phase4';
import type { WorkerRequest, WorkerResponse } from '@/workers/segmentation.worker';
import {
  DEFAULT_MASK_REFINEMENT,
  type BillboardConfig,
  type FramePacket,
  type InferenceBackend,
  type MaskRefinementConfig,
  type PlacementSuggestion,
  type PlaybackState,
  type SegmentationMetrics,
  type SubjectBounds,
  type VideoMetadata,
  type WorkerLifecycleState,
} from '@/types/billboard';

export interface PipelineCallbacks {
  onBackendReady?: (backend: InferenceBackend, labels: string[]) => void;
  onWorkerState?: (state: WorkerLifecycleState) => void;
  onMetrics?: (metrics: SegmentationMetrics) => void;
  onPlaybackState?: (state: PlaybackState) => void;
  onSubjectUpdate?: (bounds: SubjectBounds, suggestions: PlacementSuggestion[]) => void;
  onError?: (message: string) => void;
}

interface CachedCompositePair {
  frameId: number;
  generationId: number;
  timestampMs: number;
  sourceBitmap: ImageBitmap;
  sourceWidth: number;
  sourceHeight: number;
  maskData: Uint8ClampedArray;
  maskWidth: number;
  maskHeight: number;
}

const MAX_WORKER_RECOVERY_ATTEMPTS = 2;

export class BillboardPipeline {
  public readonly videoSource = new VideoSource();
  public readonly playback = new PlaybackController();
  public readonly performance = new PerformanceMonitor();
  private readonly extractor = new ForegroundExtractor();
  private readonly compositor = new BillboardCompositor();
  private segmenter: MediaPipeSegmenter | null = null;
  private readonly maskProcessor = new MaskProcessor();
  private frameProvider: FrameProvider;

  private worker: Worker | null = null;
  private workerInstanceId = 0;
  private workerState: WorkerLifecycleState = 'initializing';
  private recoveryAttempts = 0;
  private isWorkerBusy = false;
  private lastProcessedGenerationId = -1;
  private lastMetricsEmitMs = 0;
  private lastSubjectEmitMs = 0;
  private pendingPacket: FramePacket | null = null;
  private inFlightBitmaps = new Map<number, ImageBitmap>();
  private lastPair: CachedCompositePair | null = null;

  private videoEl: HTMLVideoElement | null = null;
  private compositeCanvas: HTMLCanvasElement | null = null;
  private maskCanvas: HTMLCanvasElement | null = null;
  private foregroundCanvas: HTMLCanvasElement | null = null;

  private maskConfig: MaskRefinementConfig = { ...DEFAULT_MASK_REFINEMENT };
  private billboardConfig: BillboardConfig = createDefaultBillboardConfig();
  private graphicLayers: MotionGraphicLayer[] = [];
  private animationTracks: AnimationTrack[] = [];
  private callbacks: PipelineCallbacks;
  private unsubPlayback: (() => void) | null = null;
  private disposed = false;

  constructor(callbacks: PipelineCallbacks = {}) {
    this.callbacks = callbacks;
    this.frameProvider = new FrameProvider(this.playback, (packet) => {
      this.enqueueFrame(packet);
    });
  }

  public async init(): Promise<void> {
    if (typeof window === 'undefined' || this.disposed) return;
    if (this.segmenter) return;
    await this.initMainThreadSegmenter();
  }

  public retryWorker(): void {
    if (this.disposed) return;
    this.recoveryAttempts = 0;
    this.terminateWorker();
    void this.initMainThreadSegmenter();
  }

  private async initMainThreadSegmenter(): Promise<void> {
    this.setWorkerState(this.recoveryAttempts > 0 ? 'recovering' : 'initializing');
    try {
      this.segmenter?.dispose();
      const seg = new MediaPipeSegmenter({
        wasmBasePath: '/mediapipe/wasm',
        modelAssetPath: '/models/selfie_segmenter.tflite',
        preferredDelegate: 'GPU',
      });
      const backend = await seg.init();
      if (this.disposed) {
        seg.dispose();
        return;
      }
      this.segmenter = seg;
      this.recoveryAttempts = 0;
      this.performance.setBackend(backend);
      this.setWorkerState('ready');
      this.callbacks.onBackendReady?.(backend, seg.getLabels());
      this.callbacks.onMetrics?.(this.performance.getMetrics());
      void this.processCurrentFrame();
    } catch (err) {
      this.handleFatalWorkerFailure(
        err instanceof Error ? err.message : 'Failed to initialize MediaPipe segmenter'
      );
    }
  }

  public attachElements(
    video: HTMLVideoElement,
    compositeCanvas: HTMLCanvasElement,
    maskCanvas: HTMLCanvasElement | null = null,
    foregroundCanvas: HTMLCanvasElement | null = null
  ): void {
    this.detachElements();
    this.videoEl = video;
    this.compositeCanvas = compositeCanvas;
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

  public setDebugCanvases(
    maskCanvas: HTMLCanvasElement | null,
    foregroundCanvas: HTMLCanvasElement | null
  ): void {
    this.maskCanvas = maskCanvas;
    this.foregroundCanvas = foregroundCanvas;
    if (this.lastPair) {
      if (this.maskCanvas) {
        this.extractor.renderMaskPreview(
          this.maskCanvas,
          this.lastPair.maskData,
          this.lastPair.maskWidth,
          this.lastPair.maskHeight
        );
      }
      if (this.foregroundCanvas) {
        this.extractor.renderIsolatedForeground(
          this.foregroundCanvas,
          this.lastPair.sourceBitmap,
          this.lastPair.maskData,
          this.lastPair.maskWidth,
          this.lastPair.maskHeight
        );
      }
    }
  }

  public detachElements(): void {
    this.frameProvider.stop();
    this.unsubPlayback?.();
    this.unsubPlayback = null;
    this.videoEl = null;
    this.compositeCanvas = null;
    this.maskCanvas = null;
    this.foregroundCanvas = null;
  }

  public async loadVideoFile(file: File): Promise<VideoMetadata> {
    const metadata = await this.videoSource.loadFile(file);
    this.resetProcessing();
    return metadata;
  }

  public updateConfig(next: Partial<MaskRefinementConfig>): void {
    this.maskConfig = { ...this.maskConfig, ...next };
  }

  public getConfig(): MaskRefinementConfig {
    return { ...this.maskConfig };
  }

  public updateBillboardConfig(next: BillboardConfig): void {
    this.billboardConfig = next;
    // Immediately re-composite cached frame+mask pair without re-running segmentation!
    this.rerenderLastPair();
  }

  public getBillboardConfig(): BillboardConfig {
    return this.billboardConfig;
  }

  public setGraphicLayers(layers: MotionGraphicLayer[]): void {
    this.graphicLayers = layers;
    this.rerenderLastPair();
  }

  public getGraphicLayers(): MotionGraphicLayer[] {
    return this.graphicLayers;
  }

  public setAnimationTracks(tracks: AnimationTrack[]): void {
    this.animationTracks = tracks;
    this.rerenderLastPair();
  }

  public getAnimationTracks(): AnimationTrack[] {
    return this.animationTracks;
  }

  public extractCurrentFrameColours(): ExtractedVideoColours | null {
    if (!this.lastPair) return null;
    const sampleW = 128;
    const sampleH = 72;
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(this.lastPair.sourceBitmap, 0, 0, sampleW, sampleH);
    const img = ctx.getImageData(0, 0, sampleW, sampleH);
    return extractBackgroundColours(
      img.data,
      sampleW,
      sampleH,
      this.lastPair.maskData,
      this.lastPair.maskWidth,
      this.lastPair.maskHeight
    );
  }

  public async analyzeRepresentativeVideoColours(
    signal?: AbortSignal
  ): Promise<ExtractedVideoColours | null> {
    const meta = this.videoSource.getMetadata();
    if (!meta?.objectUrl) {
      return this.extractCurrentFrameColours();
    }
    const seg = this.segmenter;
    let syntheticTs = Math.floor(performance.now()) + 1000000;
    const multi = await analyzeVideoRepresentativeColours(meta.objectUrl, {
      signal,
      segmentSample: seg
        ? (canvas) => {
            try {
              const raw = seg.segmentFrame(
                canvas as unknown as ImageBitmap,
                syntheticTs++
              );
              if (!raw) return null;
              const mask = new Uint8ClampedArray(raw.width * raw.height);
              for (let i = 0; i < mask.length; i++) {
                mask[i] = raw.confidence[i] >= 0.5 ? 255 : 0;
              }
              return { width: raw.width, height: raw.height, mask };
            } catch {
              return null;
            }
          }
        : undefined,
    });
    return multi ?? this.extractCurrentFrameColours();
  }

  public rerenderLastPair(): void {
    if (!this.lastPair || !this.compositeCanvas) return;
    const latency = this.compositor.render({
      targetCanvas: this.compositeCanvas,
      sourceFrame: this.lastPair.sourceBitmap,
      sourceWidth: this.lastPair.sourceWidth,
      sourceHeight: this.lastPair.sourceHeight,
      maskData: this.lastPair.maskData,
      maskWidth: this.lastPair.maskWidth,
      maskHeight: this.lastPair.maskHeight,
      config: this.billboardConfig,
      graphicLayers: this.graphicLayers,
      animationTracks: this.animationTracks,
      timestampSec: this.lastPair.timestampMs / 1000,
      onFontLoaded: () => {
        this.rerenderLastPair();
      },
    });
    this.performance.setRenderingBackend(this.compositor.getBackend());
    this.performance.recordCompositingLatency(latency);
    this.emitMetricsThrottled();
  }

  private emitMetricsThrottled(force = false): void {
    const now = performance.now();
    if (force || now - this.lastMetricsEmitMs >= 150) {
      this.lastMetricsEmitMs = now;
      this.callbacks.onMetrics?.(this.performance.getMetrics());
    }
  }

  public resetProcessing(): void {
    const genId = this.playback.bumpGeneration();
    this.frameProvider.reset();
    this.performance.reset();
    this.maskProcessor.reset();
    this.clearCachedPair();

    if (this.pendingPacket) {
      this.pendingPacket.bitmap.close();
      this.pendingPacket = null;
    }

    for (const bmp of this.inFlightBitmaps.values()) {
      bmp.close();
    }
    this.inFlightBitmaps.clear();

    if (this.worker && this.workerState === 'ready') {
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
    this.disposed = true;
    this.detachElements();
    this.resetProcessing();
    this.videoSource.dispose();
    this.extractor.dispose();
    this.compositor.dispose();
    this.segmenter?.dispose();
    this.segmenter = null;
    this.terminateWorker();
    this.setWorkerState('disposed');
  }

  private setWorkerState(next: WorkerLifecycleState): void {
    this.workerState = next;
    this.performance.setWorkerState(next);
    this.callbacks.onWorkerState?.(next);
    this.callbacks.onMetrics?.(this.performance.getMetrics());
  }

  private clearCachedPair(): void {
    if (this.lastPair) {
      this.lastPair.sourceBitmap.close();
      this.lastPair = null;
    }
  }

  private spawnWorker(): void {
    const instanceId = ++this.workerInstanceId;
    this.setWorkerState(this.recoveryAttempts > 0 ? 'recovering' : 'initializing');
    this.isWorkerBusy = false;

    const worker = new Worker(new URL('../workers/segmentation.worker.ts', import.meta.url));
    this.worker = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (instanceId !== this.workerInstanceId || this.disposed) return;
      this.handleWorkerMessage(event.data);
    };

    worker.onerror = (err) => {
      if (instanceId !== this.workerInstanceId || this.disposed) return;
      this.handleFatalWorkerFailure(err.message || 'Segmentation worker crashed');
    };

    const initMsg: WorkerRequest = {
      type: 'init',
      wasmBasePath: '/mediapipe/wasm',
      modelAssetPath: '/models/selfie_segmenter.tflite',
    };
    worker.postMessage(initMsg);
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.workerInstanceId += 1;
      try {
        const msg: WorkerRequest = { type: 'dispose' };
        this.worker.postMessage(msg);
      } catch {
        // Ignore postMessage errors during termination
      }
      this.worker.terminate();
      this.worker = null;
    }
    this.isWorkerBusy = false;
    for (const bmp of this.inFlightBitmaps.values()) {
      bmp.close();
    }
    this.inFlightBitmaps.clear();
  }

  private handleFatalWorkerFailure(reason: string): void {
    this.terminateWorker();
    this.segmenter?.dispose();
    this.segmenter = null;
    this.callbacks.onError?.(reason);

    if (this.recoveryAttempts < MAX_WORKER_RECOVERY_ATTEMPTS && !this.disposed) {
      this.recoveryAttempts += 1;
      void this.initMainThreadSegmenter();
    } else {
      this.setWorkerState('failed');
    }
  }

  private enqueueFrame(packet: FramePacket): void {
    if (this.segmenter && this.workerState === 'ready') {
      void this.processPacketOnMainThread(packet);
      return;
    }

    if (!this.worker || (this.workerState !== 'ready' && this.workerState !== 'processing')) {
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

  private processPacketOnMainThread(packet: FramePacket): void {
    const seg = this.segmenter;
    if (!seg || this.isWorkerBusy) {
      packet.bitmap.close();
      return;
    }
    if (packet.generationId < this.playback.getGenerationId()) {
      packet.bitmap.close();
      return;
    }

    this.isWorkerBusy = true;
    try {
      // Reset temporal mask history whenever generation advances (seek / restart / video replace)
      if (packet.generationId > this.lastProcessedGenerationId) {
        this.lastProcessedGenerationId = packet.generationId;
        this.maskProcessor.reset();
      }
      const raw = seg.segmentFrame(packet.bitmap, packet.timestampMs);
      if (!raw) {
        packet.bitmap.close();
        return;
      }

      const maskStart = performance.now();
      // Refine at <=320px max edge (16x fewer pixels than 1280x720) — WebGL2 LINEAR texture filtering
      // upscales the refined mask smoothly to full source resolution with zero visible quality loss.
      const maxMaskEdge = 320;
      let segW = raw.width;
      let segH = raw.height;
      let segConf = raw.confidence;
      if (Math.max(raw.width, raw.height) > maxMaskEdge) {
        const scale = maxMaskEdge / Math.max(raw.width, raw.height);
        segW = Math.max(1, Math.round(raw.width * scale));
        segH = Math.max(1, Math.round(raw.height * scale));
        const downsampled = new Float32Array(segW * segH);
        const xRatio = raw.width / segW;
        const yRatio = raw.height / segH;
        for (let y = 0; y < segH; y++) {
          const sy = Math.min(raw.height - 1, Math.floor(y * yRatio)) * raw.width;
          const dy = y * segW;
          for (let x = 0; x < segW; x++) {
            downsampled[dy + x] = raw.confidence[sy + Math.min(raw.width - 1, Math.floor(x * xRatio))];
          }
        }
        segConf = downsampled;
      }
      const refined = this.maskProcessor.process(segConf, segW, segH, this.maskConfig);
      const maskRefinementLatencyMs = performance.now() - maskStart;

      this.clearCachedPair();
      this.lastPair = {
        frameId: packet.frameId,
        generationId: packet.generationId,
        timestampMs: packet.timestampMs,
        sourceBitmap: packet.bitmap,
        sourceWidth: packet.bitmap.width,
        sourceHeight: packet.bitmap.height,
        maskData: refined,
        maskWidth: segW,
        maskHeight: segH,
      };

      this.rerenderLastPair();

      if (this.maskCanvas) {
        this.extractor.renderMaskPreview(this.maskCanvas, refined, segW, segH);
      }
      if (this.foregroundCanvas) {
        this.extractor.renderIsolatedForeground(
          this.foregroundCanvas,
          packet.bitmap,
          refined,
          segW,
          segH
        );
      }

      const now = performance.now();
      if (now - this.lastSubjectEmitMs >= 200 || !this.playback.getState().isPlaying) {
        this.lastSubjectEmitMs = now;
        const bounds = inspectSubjectBounds(refined, segW, segH);
        const suggestions = getPlacementSuggestions(bounds, refined, segW, segH);
        this.callbacks.onSubjectUpdate?.(bounds, suggestions);
      }

      this.performance.setBackend(raw.backend);
      this.performance.recordProcessedFrame(
        raw.inferenceLatencyMs,
        packet.timestampMs,
        maskRefinementLatencyMs
      );
      this.emitMetricsThrottled(!this.playback.getState().isPlaying);
    } catch (err) {
      packet.bitmap.close();
      this.callbacks.onError?.(err instanceof Error ? err.message : String(err));
    } finally {
      this.isWorkerBusy = false;
    }
  }

  private async dispatchToWorker(packet: FramePacket): Promise<void> {
    if (!this.worker || (this.workerState !== 'ready' && this.workerState !== 'processing')) {
      packet.bitmap.close();
      return;
    }

    if (packet.generationId < this.playback.getGenerationId()) {
      packet.bitmap.close();
      this.flushPending();
      return;
    }

    this.isWorkerBusy = true;
    this.setWorkerState('processing');
    let workerBitmap: ImageBitmap | null = null;
    const expectedInstance = this.workerInstanceId;

    try {
      workerBitmap = await createImageBitmap(packet.bitmap);

      if (
        !this.worker ||
        expectedInstance !== this.workerInstanceId ||
        packet.generationId < this.playback.getGenerationId()
      ) {
        workerBitmap.close();
        packet.bitmap.close();
        this.isWorkerBusy = false;
        if (this.workerState === 'processing') this.setWorkerState('ready');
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
        config: this.maskConfig,
      };

      this.worker.postMessage(msg, [workerBitmap]);
      workerBitmap = null; // Mark transferred ONLY after postMessage succeeds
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
      if (this.workerState === 'processing') this.setWorkerState('ready');
      this.flushPending();
    }
  }

  private handleWorkerMessage(msg: WorkerResponse): void {
    if (msg.type === 'ready') {
      this.recoveryAttempts = 0;
      this.setWorkerState('ready');
      this.performance.setBackend(msg.backend);
      this.callbacks.onBackendReady?.(msg.backend, msg.labels);
      this.callbacks.onMetrics?.(this.performance.getMetrics());
      this.flushPending();
      return;
    }

    if (msg.type === 'error') {
      if (this.workerState === 'initializing' || this.workerState === 'recovering') {
        this.handleFatalWorkerFailure(msg.message);
        return;
      }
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
      this.setWorkerState('ready');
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
      this.setWorkerState('ready');
      this.flushPending();
      return;
    }

    if (msg.type === 'result') {
      this.isWorkerBusy = false;
      this.setWorkerState('ready');
      const sourceBitmap = this.inFlightBitmaps.get(msg.frameId);
      this.inFlightBitmaps.delete(msg.frameId);

      const currentGen = this.playback.getGenerationId();
      if (msg.generationId < currentGen || !sourceBitmap) {
        sourceBitmap?.close();
        this.flushPending();
        return;
      }

      // Replace cached pair for paused typography rerendering
      this.clearCachedPair();
      this.lastPair = {
        frameId: msg.frameId,
        generationId: msg.generationId,
        timestampMs: msg.timestampMs,
        sourceBitmap,
        sourceWidth: sourceBitmap.width,
        sourceHeight: sourceBitmap.height,
        maskData: msg.maskData,
        maskWidth: msg.width,
        maskHeight: msg.height,
      };

      // Render Billboard composite at preserved source/preview resolution
      this.rerenderLastPair();

      // Update debug canvases if currently visible
      if (this.maskCanvas) {
        this.extractor.renderMaskPreview(this.maskCanvas, msg.maskData, msg.width, msg.height);
      }
      if (this.foregroundCanvas) {
        this.extractor.renderIsolatedForeground(
          this.foregroundCanvas,
          sourceBitmap,
          msg.maskData,
          msg.width,
          msg.height
        );
      }

      // Update subject bounds and placement suggestions
      const bounds = inspectSubjectBounds(msg.maskData, msg.width, msg.height);
      const suggestions = getPlacementSuggestions(bounds, msg.maskData, msg.width, msg.height);
      this.callbacks.onSubjectUpdate?.(bounds, suggestions);

      this.performance.setBackend(msg.backend);
      this.performance.recordProcessedFrame(msg.inferenceLatencyMs, msg.timestampMs);
      this.callbacks.onMetrics?.(this.performance.getMetrics());

      this.flushPending();
    }
  }

  private flushPending(): void {
    if (this.pendingPacket && !this.isWorkerBusy && this.workerState === 'ready') {
      const next = this.pendingPacket;
      this.pendingPacket = null;
      void this.dispatchToWorker(next);
    }
  }
}
