import type { TextLayerConfig } from '@/types/billboard';

export function formatTextContent(content: string, textCase: TextLayerConfig['textCase']): string {
  if (textCase === 'uppercase') return content.toUpperCase();
  if (textCase === 'lowercase') return content.toLowerCase();
  return content;
}

interface CacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

const MAX_CACHE_ENTRIES = 8;

/**
 * Reusable typography renderer with bounded multi-layer canvas caching
 * and font-loading invalidation.
 */
export class TextRenderer {
  private cache = new Map<string, CacheEntry>();
  private loadedFonts = new Set<string>();
  private loadingFonts = new Set<string>();
  private fontVersion = 0;

  public getFontVersion(): number {
    return this.fontVersion;
  }

  public ensureFontLoaded(
    fontFamily: string,
    fontWeight: number,
    onLoaded?: () => void
  ): void {
    if (typeof document === 'undefined' || !('fonts' in document)) {
      return;
    }
    const fontKey = `${fontWeight} "${fontFamily}"`;
    if (this.loadedFonts.has(fontKey) || this.loadingFonts.has(fontKey)) {
      return;
    }

    this.loadingFonts.add(fontKey);
    void document.fonts
      .load(`${fontWeight} 64px "${fontFamily}"`)
      .then((faces) => {
        this.loadingFonts.delete(fontKey);
        if (faces.length > 0) {
          this.loadedFonts.add(fontKey);
          this.fontVersion += 1;
          this.cache.clear();
          onLoaded?.();
        }
      })
      .catch(() => {
        this.loadingFonts.delete(fontKey);
      });
  }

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
    frameHeight: number,
    onFontLoaded?: () => void
  ): HTMLCanvasElement {
    this.ensureFontLoaded(layer.fontFamily, layer.fontWeight, onFontLoaded);

    const key = JSON.stringify({
      fv: this.fontVersion,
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

    const existing = this.cache.get(layer.id);
    if (existing && existing.key === key) {
      return existing.canvas;
    }

    let canvas = existing?.canvas;
    if (!canvas) {
      if (this.cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey !== undefined) {
          this.cache.delete(oldestKey);
        }
      }
      canvas = document.createElement('canvas');
    }

    if (canvas.width !== frameWidth || canvas.height !== frameHeight) {
      canvas.width = frameWidth;
      canvas.height = frameHeight;
    }

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, frameWidth, frameHeight);
      this.renderToContext(ctx, layer, frameWidth, frameHeight);
    }

    this.cache.set(layer.id, { key, canvas });
    return canvas;
  }

  public getCacheSize(): number {
    return this.cache.size;
  }

  public dispose(): void {
    this.cache.clear();
    this.loadedFonts.clear();
    this.loadingFonts.clear();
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
