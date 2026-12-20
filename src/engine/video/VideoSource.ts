import type { VideoMetadata } from '@/types/billboard';

const SUPPORTED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv'];

export function isSupportedVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return SUPPORTED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function computeOrientation(
  width: number,
  height: number
): 'vertical' | 'horizontal' | 'square' {
  if (width === height) return 'square';
  return height > width ? 'vertical' : 'horizontal';
}

export class VideoSource {
  private currentMetadata: VideoMetadata | null = null;

  public async loadFile(file: File): Promise<VideoMetadata> {
    if (!isSupportedVideoFile(file)) {
      throw new Error(
        `Unsupported file format: "${file.name}". Please select an MP4, WebM, or browser-compatible video file.`
      );
    }

    this.dispose();

    const objectUrl = URL.createObjectURL(file);

    try {
      const { durationSec, width, height } = await this.probeVideoMetadata(objectUrl);
      const aspectRatio = height > 0 ? width / height : 1;

      const metadata: VideoMetadata = {
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || 'video/mp4',
        durationSec,
        width,
        height,
        aspectRatio,
        orientation: computeOrientation(width, height),
        objectUrl,
      };

      this.currentMetadata = metadata;
      return metadata;
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  public getMetadata(): VideoMetadata | null {
    return this.currentMetadata;
  }

  public dispose(): void {
    if (this.currentMetadata?.objectUrl) {
      URL.revokeObjectURL(this.currentMetadata.objectUrl);
      this.currentMetadata = null;
    }
  }

  private probeVideoMetadata(
    objectUrl: string
  ): Promise<{ durationSec: number; width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;
      probe.playsInline = true;

      const cleanup = () => {
        probe.removeAttribute('src');
        probe.load();
      };

      probe.onloadedmetadata = () => {
        const durationSec = Number.isFinite(probe.duration) ? probe.duration : 0;
        const width = probe.videoWidth;
        const height = probe.videoHeight;
        cleanup();

        if (width === 0 || height === 0) {
          reject(new Error('Could not read video dimensions from the selected file.'));
          return;
        }
        resolve({ durationSec, width, height });
      };

      probe.onerror = () => {
        cleanup();
        reject(new Error('Failed to decode video metadata. The file may be corrupted or unsupported.'));
      };

      probe.src = objectUrl;
    });
  }
}
