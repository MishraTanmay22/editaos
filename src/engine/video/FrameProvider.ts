import type { FramePacket } from '@/types/billboard';
import type { PlaybackController } from './PlaybackController';

export type FrameCallback = (packet: FramePacket) => void;

interface VideoFrameCallbackMetadata {
  presentationTime: number;
  expectedDisplayTime: number;
  width: number;
  height: number;
  mediaTime: number;
  presentedFrames: number;
  processingDuration?: number;
}

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    callback: (now: number, metadata: VideoFrameCallbackMetadata) => void
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export class FrameProvider {
  private video: VideoWithRVFC | null = null;
  private controller: PlaybackController;
  private onFrame: FrameCallback;
  private running = false;
  private rvfcHandle: number | null = null;
  private rafHandle: number | null = null;
  private frameCounter = 0;
  private lastCapturedMediaTime = -1;

  constructor(controller: PlaybackController, onFrame: FrameCallback) {
    this.controller = controller;
    this.onFrame = onFrame;
  }

  public start(video: HTMLVideoElement): void {
    this.stop();
    this.video = video as VideoWithRVFC;
    this.running = true;
    this.lastCapturedMediaTime = -1;
    this.scheduleNext();
  }

  public stop(): void {
    this.running = false;
    if (this.video && this.rvfcHandle !== null && this.video.cancelVideoFrameCallback) {
      this.video.cancelVideoFrameCallback(this.rvfcHandle);
    }
    if (this.rafHandle !== null) {
      cancelAnimationFrame(this.rafHandle);
    }
    this.rvfcHandle = null;
    this.rafHandle = null;
    this.video = null;
  }

  public reset(): void {
    this.lastCapturedMediaTime = -1;
  }

  public async captureSingleFrame(video: HTMLVideoElement): Promise<FramePacket | null> {
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }
    const timestampMs = Math.round((video.currentTime || 0) * 1000);
    const generationId = this.controller.getGenerationId();
    const frameId = ++this.frameCounter;
    const width = video.videoWidth;
    const height = video.videoHeight;
    const bitmap = await createImageBitmap(video);

    if (this.controller.getGenerationId() !== generationId) {
      bitmap.close();
      return null;
    }

    return {
      frameId,
      generationId,
      timestampMs,
      width,
      height,
      bitmap,
    };
  }

  private scheduleNext(): void {
    if (!this.running || !this.video) return;

    if (typeof this.video.requestVideoFrameCallback === 'function') {
      this.rvfcHandle = this.video.requestVideoFrameCallback((_now, metadata) => {
        void this.handleFrame(metadata.mediaTime);
      });
    } else {
      this.rafHandle = requestAnimationFrame(() => {
        if (!this.video) return;
        const currentTime = this.video.currentTime || 0;
        if (currentTime !== this.lastCapturedMediaTime) {
          void this.handleFrame(currentTime);
        } else {
          this.scheduleNext();
        }
      });
    }
  }

  private async handleFrame(mediaTimeSec: number): Promise<void> {
    if (!this.running || !this.video) return;

    this.lastCapturedMediaTime = mediaTimeSec;

    if (this.video.readyState >= 2 && this.video.videoWidth > 0 && this.video.videoHeight > 0) {
      try {
        const generationId = this.controller.getGenerationId();
        const frameId = ++this.frameCounter;
        const timestampMs = Math.round(mediaTimeSec * 1000);
        const width = this.video.videoWidth;
        const height = this.video.videoHeight;
        const bitmap = await createImageBitmap(this.video);

        if (!this.running || this.controller.getGenerationId() !== generationId) {
          bitmap.close();
          if (this.running) {
            this.scheduleNext();
          }
          return;
        }

        this.onFrame({
          frameId,
          generationId,
          timestampMs,
          width,
          height,
          bitmap,
        });
      } catch {
        // Ignore transient frame capture errors during seek/unload
      }
    }

    this.scheduleNext();
  }
}
