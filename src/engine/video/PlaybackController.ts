import type { PlaybackState } from '@/types/billboard';

export type PlaybackListener = (state: PlaybackState) => void;

export class PlaybackController {
  private video: HTMLVideoElement | null = null;
  private listeners = new Set<PlaybackListener>();
  private generationId = 0;
  private isSeekingState = false;

  public attach(video: HTMLVideoElement): () => void {
    this.detach();
    this.video = video;
    this.generationId += 1;

    const handlePlay = () => this.emit();
    const handlePause = () => this.emit();
    const handleTimeUpdate = () => this.emit();
    const handleSeeking = () => {
      this.isSeekingState = true;
      this.generationId += 1;
      this.emit();
    };
    const handleSeeked = () => {
      this.isSeekingState = false;
      this.emit();
    };
    const handleEnded = () => this.emit();
    const handleLoadedMetadata = () => this.emit();

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('seeking', handleSeeking);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);

    this.emit();

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('seeking', handleSeeking);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      if (this.video === video) {
        this.video = null;
      }
    };
  }

  public detach(): void {
    this.video = null;
    this.isSeekingState = false;
  }

  public getGenerationId(): number {
    return this.generationId;
  }

  public bumpGeneration(): number {
    this.generationId += 1;
    return this.generationId;
  }

  public async play(): Promise<void> {
    if (!this.video) return;
    await this.video.play();
  }

  public pause(): void {
    if (!this.video) return;
    this.video.pause();
  }

  public async togglePlay(): Promise<void> {
    if (!this.video) return;
    if (this.video.paused || this.video.ended) {
      await this.play();
    } else {
      this.pause();
    }
  }

  public seek(timeSec: number): void {
    if (!this.video) return;
    const duration = Number.isFinite(this.video.duration) ? this.video.duration : 0;
    const clamped = Math.max(0, Math.min(timeSec, duration));
    this.generationId += 1;
    this.video.currentTime = clamped;
    this.emit();
  }

  public async restart(autoPlay = true): Promise<void> {
    if (!this.video) return;
    this.seek(0);
    if (autoPlay) {
      await this.play();
    }
  }

  public getState(): PlaybackState {
    if (!this.video) {
      return {
        isPlaying: false,
        currentTimeSec: 0,
        durationSec: 0,
        playbackRate: 1,
        isSeeking: false,
        ended: false,
      };
    }

    return {
      isPlaying: !this.video.paused && !this.video.ended,
      currentTimeSec: this.video.currentTime || 0,
      durationSec: Number.isFinite(this.video.duration) ? this.video.duration : 0,
      playbackRate: this.video.playbackRate || 1,
      isSeeking: this.isSeekingState,
      ended: this.video.ended,
    };
  }

  public subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const state = this.getState();
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}
