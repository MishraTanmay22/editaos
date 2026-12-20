export class ForegroundExtractor {
  private workCanvas: HTMLCanvasElement | null = null;
  private workCtx: CanvasRenderingContext2D | null = null;
  private maskImageData: ImageData | null = null;

  public renderMaskPreview(
    targetCanvas: HTMLCanvasElement,
    mask: Uint8ClampedArray,
    width: number,
    height: number
  ): void {
    if (targetCanvas.width !== width || targetCanvas.height !== height) {
      targetCanvas.width = width;
      targetCanvas.height = height;
    }

    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const imgData = this.ensureMaskImageData(ctx, width, height);
    const data = imgData.data;
    const len = width * height;

    for (let i = 0; i < len; i++) {
      const v = mask[i];
      const offset = i * 4;
      data[offset] = v;
      data[offset + 1] = v;
      data[offset + 2] = v;
      data[offset + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
  }

  public renderIsolatedForeground(
    targetCanvas: HTMLCanvasElement,
    sourceFrame: ImageBitmap | HTMLVideoElement,
    mask: Uint8ClampedArray,
    width: number,
    height: number
  ): void {
    if (targetCanvas.width !== width || targetCanvas.height !== height) {
      targetCanvas.width = width;
      targetCanvas.height = height;
    }

    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(sourceFrame, 0, 0, width, height);

    const frameData = ctx.getImageData(0, 0, width, height);
    const pixels = frameData.data;
    const len = width * height;

    for (let i = 0; i < len; i++) {
      pixels[i * 4 + 3] = mask[i];
    }

    ctx.putImageData(frameData, 0, 0);
  }

  public dispose(): void {
    this.workCanvas = null;
    this.workCtx = null;
    this.maskImageData = null;
  }

  private ensureMaskImageData(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ): ImageData {
    if (
      !this.maskImageData ||
      this.maskImageData.width !== width ||
      this.maskImageData.height !== height
    ) {
      this.maskImageData = ctx.createImageData(width, height);
    }
    return this.maskImageData;
  }
}
