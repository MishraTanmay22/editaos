import type { TextLayerConfig } from '@/types/billboard';

export function formatTextContent(content: string, textCase: TextLayerConfig['textCase']): string {
  if (textCase === 'uppercase') return content.toUpperCase();
  if (textCase === 'lowercase') return content.toLowerCase();
  return content;
}

/**
 * Reusable typography renderer with texture caching.
 * Renders a TextLayerConfig into an HTMLCanvasElement or directly onto a 2D context.
 */
export class TextRenderer {
  private cacheKey = '';
  private cacheCanvas: HTMLCanvasElement | null = null;

  public renderToContext(
    ctx: CanvasRenderingContext2D,
    layer: TextLayerConfig,
    frameWidth: number,
    frameHeight: number
  ): void {
    if (!layer.visible || !layer.content || layer.opacity <= 0) {
      return;
    }

    const formatted = formatTextContent(layer.content, layer.textCase);
    const lines = formatted.split('\n');
    const fontSizePx = Math.max(8, layer.fontSize * frameHeight);
    const lineHeightPx = fontSizePx * layer.lineHeight;
    const letterSpacingPx = layer.letterSpacing * fontSizePx;

    const x = layer.position.x * frameWidth;
    const y = layer.position.y * frameHeight;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.translate(x, y);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.scale(layer.scale, layer.scale);

    ctx.font = `${layer.fontWeight} ${fontSizePx}px "${layer.fontFamily}", sans-serif`;
    ctx.fillStyle = layer.color;
    ctx.textAlign = layer.alignment;
    ctx.textBaseline = 'middle';

    const totalHeight = (lines.length - 1) * lineHeightPx;
    const startY = -totalHeight * 0.5;

    for (let i = 0; i < lines.length; i++) {
      const lineY = startY + i * lineHeightPx;
      this.drawLineWithLetterSpacing(ctx, lines[i], 0, lineY, letterSpacingPx, layer.alignment);
    }

    ctx.restore();
  }

  public getCachedLayerCanvas(
    layer: TextLayerConfig,
    frameWidth: number,
    frameHeight: number
  ): HTMLCanvasElement {
    const key = JSON.stringify({
      w: frameWidth,
      h: frameHeight,
      content: layer.content,
      fontFamily: layer.fontFamily,
      fontSize: layer.fontSize,
      fontWeight: layer.fontWeight,
      color: layer.color,
      opacity: layer.opacity,
      letterSpacing: layer.letterSpacing,
      lineHeight: layer.lineHeight,
      alignment: layer.alignment,
      textCase: layer.textCase,
      x: layer.position.x,
      y: layer.position.y,
      scale: layer.scale,
      rotation: layer.rotation,
      visible: layer.visible,
    });

    if (this.cacheCanvas && this.cacheKey === key) {
      return this.cacheCanvas;
    }

    if (!this.cacheCanvas) {
      this.cacheCanvas = document.createElement('canvas');
    }
    this.cacheCanvas.width = frameWidth;
    this.cacheCanvas.height = frameHeight;

    const ctx = this.cacheCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, frameWidth, frameHeight);
      this.renderToContext(ctx, layer, frameWidth, frameHeight);
    }

    this.cacheKey = key;
    return this.cacheCanvas;
  }

  public dispose(): void {
    this.cacheCanvas = null;
    this.cacheKey = '';
  }

  private drawLineWithLetterSpacing(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    letterSpacingPx: number,
    alignment: TextLayerConfig['alignment']
  ): void {
    if (Math.abs(letterSpacingPx) < 0.01) {
      ctx.fillText(text, x, y);
      return;
    }

    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalWidth =
      widths.reduce((sum, w) => sum + w, 0) + letterSpacingPx * Math.max(0, chars.length - 1);

    let cursorX = x;
    if (alignment === 'center') {
      cursorX = x - totalWidth * 0.5;
    } else if (alignment === 'right') {
      cursorX = x - totalWidth;
    }

    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursorX, y);
      cursorX += widths[i] + letterSpacingPx;
    }
    ctx.textAlign = prevAlign;
  }
}
