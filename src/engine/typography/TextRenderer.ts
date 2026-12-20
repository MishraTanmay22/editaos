import type { TextLayerConfig } from '@/types/billboard';
import { hexToRgb } from '@/engine/colour/ColourUtils';
import { evaluateAnimationState } from '@/engine/animation/AnimationEngine';
import { applyEasing } from '@/engine/animation/Easing';

function segmentGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

function applyColorOpacity(color: string, opacity: number): string {
  const alpha = Math.max(0, Math.min(1, opacity));
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const { r, g, b } = hexToRgb(trimmed);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgbaMatch = trimmed.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgbaMatch) {
    const existingAlpha = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
    return `rgba(${rgbaMatch[1]}, ${rgbaMatch[2]}, ${rgbaMatch[3]}, ${existingAlpha * alpha})`;
  }
  return trimmed;
}

export function formatTextContent(content: string, textCase: TextLayerConfig['textCase']): string {
  if (textCase === 'uppercase') return content.toUpperCase();
  if (textCase === 'lowercase') return content.toLowerCase();
  return content;
}

interface CacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

const MAX_CACHE_ENTRIES = 12;

/**
 * Reusable typography renderer with:
 * - Bounded multi-layer canvas cache
 * - Local font-loading invalidation
 * - Solid & gradient fills, outline (filled+outline / outline-only), shadow, and static extrusion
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
    frameHeight: number,
    currentTimeSec = 0
  ): void {
    if (!layer.visible || !layer.content || layer.opacity <= 0) {
      return;
    }

    const anim = evaluateAnimationState(layer.animation, currentTimeSec);
    const effectiveOpacity = Math.max(0, Math.min(1, layer.opacity * anim.opacity));
    if (effectiveOpacity <= 0.001) {
      return;
    }

    const useStaggered =
      Boolean(layer.animation?.enabled) &&
      layer.animation!.scope !== 'block' &&
      layer.animation!.staggerSec > 0 &&
      layer.animation!.presetId !== 'typewriter';

    let formatted = formatTextContent(layer.content, layer.textCase);
    if (!useStaggered && anim.visibleRatio < 0.999) {
      const units = segmentGraphemes(formatted);
      const count = Math.ceil(units.length * anim.visibleRatio);
      formatted = units.slice(0, count).join('');
      if (!formatted) return;
    }
    const lines = formatted.split('\n');
    const fontSizePx = Math.max(8, layer.fontSize * frameHeight);
    const lineHeightPx = fontSizePx * layer.lineHeight;
    const letterSpacingPx = (layer.letterSpacing + anim.letterSpacingDelta) * fontSizePx;

    const x = (layer.position.x + anim.offsetXRatio) * frameWidth;
    const y = (layer.position.y + anim.offsetYRatio) * frameHeight;

    ctx.save();
    if (anim.clipMode !== 'none' && anim.clipProgress < 0.999) {
      const cp = Math.max(0, Math.min(1, anim.clipProgress));
      ctx.beginPath();
      if (anim.clipMode === 'horizontal') {
        ctx.rect(0, 0, frameWidth * cp, frameHeight);
      } else if (anim.clipMode === 'vertical') {
        ctx.rect(0, frameHeight * (1 - cp), frameWidth, frameHeight * cp);
      } else if (anim.clipMode === 'center') {
        const hw = frameWidth * cp * 0.5;
        ctx.rect(frameWidth * 0.5 - hw, 0, hw * 2, frameHeight);
      } else {
        ctx.moveTo(0, 0);
        ctx.lineTo(frameWidth * cp * 1.4, 0);
        ctx.lineTo(frameWidth * cp * 0.6, frameHeight);
        ctx.lineTo(0, frameHeight);
        ctx.closePath();
      }
      ctx.clip();
    }

    if (anim.blurPx > 0.1 && 'filter' in ctx) {
      ctx.filter = `blur(${anim.blurPx.toFixed(1)}px)`;
    }

    ctx.globalAlpha = effectiveOpacity;
    ctx.translate(x, y);
    ctx.rotate(((layer.rotation + anim.rotationDeg) * Math.PI) / 180);
    if (Math.abs(anim.skewXDeg) > 0.1) {
      ctx.transform(1, 0, Math.tan((anim.skewXDeg * Math.PI) / 180), 1, 0, 0);
    }
    ctx.scale(layer.scale * anim.scaleX, layer.scale * anim.scaleY);

    ctx.font = `${layer.fontWeight} ${fontSizePx}px "${layer.fontFamily}", sans-serif`;
    ctx.textAlign = layer.alignment;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const totalHeight = (lines.length - 1) * lineHeightPx;
    const startY = -totalHeight * 0.5;

    // 1. Optional static dimensional extrusion (drawn behind main fill/outline)
    if (layer.extrusion?.enabled && layer.extrusion.depthSteps > 0) {
      const steps = Math.min(12, Math.max(1, Math.round(layer.extrusion.depthSteps)));
      const dx = layer.extrusion.stepOffsetXRatio * fontSizePx;
      const dy = layer.extrusion.stepOffsetYRatio * fontSizePx;
      ctx.fillStyle = layer.extrusion.color;
      for (let s = steps; s >= 1; s--) {
        for (let i = 0; i < lines.length; i++) {
          this.drawLine(
            ctx,
            lines[i],
            dx * s,
            startY + i * lineHeightPx + dy * s,
            letterSpacingPx,
            layer.alignment,
            'fill'
          );
        }
      }
    }

    // 2. Optional drop shadow (independently honors shadow.opacity + animated shadowScale)
    if (layer.shadow?.enabled) {
      const ss = anim.shadowScale;
      ctx.shadowColor = applyColorOpacity(layer.shadow.color, layer.shadow.opacity);
      ctx.shadowBlur = Math.max(0, layer.shadow.blurRatio * fontSizePx * ss);
      ctx.shadowOffsetX = layer.shadow.offsetXRatio * fontSizePx * ss;
      ctx.shadowOffsetY = layer.shadow.offsetYRatio * fontSizePx * ss;
    }

    // 3. Build fill style (solid or animated gradient)
    const fillStyle = this.resolveFillStyle(
      ctx,
      layer,
      lines,
      fontSizePx,
      lineHeightPx,
      anim.gradientShift
    );
    const outlineOnly = Boolean(layer.outline?.enabled && layer.outline.outlineOnly);

    if (!outlineOnly) {
      ctx.fillStyle = fillStyle;
      if (useStaggered && layer.animation) {
        const animCfg = layer.animation;
        const elapsed = Math.max(0, currentTimeSec - (animCfg.startTimeSec + animCfg.delaySec));
        const unitDur = Math.max(0.12, animCfg.durationSec * 0.55);
        let globalIdx = 0;

        for (let li = 0; li < lines.length; li++) {
          const lineY = startY + li * lineHeightPx;
          if (animCfg.scope === 'line') {
            const rawT = Math.max(0, Math.min(1, (elapsed - li * animCfg.staggerSec) / unitDur));
            const ep = applyEasing(rawT, animCfg.easing, animCfg.cubicBezier);
            ctx.save();
            ctx.globalAlpha = effectiveOpacity * Math.max(0, Math.min(1, rawT * 1.6));
            ctx.translate(0, lineY + (1 - ep) * fontSizePx * 0.5);
            this.drawLine(ctx, lines[li], 0, 0, letterSpacingPx, layer.alignment, 'fill');
            ctx.restore();
            continue;
          }

          const tokens =
            animCfg.scope === 'word'
              ? lines[li].split(/(\s+)/)
              : segmentGraphemes(lines[li]);

          const widths = tokens.map((tok) => ctx.measureText(tok).width);
          const totalW =
            widths.reduce((a, b) => a + b, 0) +
            letterSpacingPx * Math.max(0, tokens.length - 1);
          let cursorX =
            layer.alignment === 'center'
              ? -totalW * 0.5
              : layer.alignment === 'right'
                ? -totalW
                : 0;

          const prevAlign: CanvasTextAlign = ctx.textAlign;
          ctx.textAlign = 'left';
          for (let ti = 0; ti < tokens.length; ti++) {
            const tok = tokens[ti];
            const tw = widths[ti];
            if (tok.trim().length > 0) {
              const rawT = Math.max(
                0,
                Math.min(1, (elapsed - globalIdx * animCfg.staggerSec) / unitDur)
              );
              const ep = applyEasing(rawT, animCfg.easing, animCfg.cubicBezier);
              globalIdx++;
              if (rawT > 0.001) {
                ctx.save();
                ctx.globalAlpha = effectiveOpacity * Math.max(0, Math.min(1, rawT * 1.8));
                const s = 0.65 + 0.35 * ep;
                ctx.translate(cursorX + tw * 0.5, lineY + (1 - ep) * fontSizePx * 0.45);
                ctx.scale(s, s);
                ctx.fillText(tok, -tw * 0.5, 0);
                ctx.restore();
              }
            }
            cursorX += tw + letterSpacingPx;
          }
          ctx.textAlign = prevAlign;
        }
      } else {
        for (let i = 0; i < lines.length; i++) {
          this.drawLine(ctx, lines[i], 0, startY + i * lineHeightPx, letterSpacingPx, layer.alignment, 'fill');
        }
      }
    }

    // Clear shadow before outline / sweep highlight so strokes stay crisp
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // 4. Optional outline stroke (supports animated outlineProgress reveal)
    if (layer.outline?.enabled && layer.outline.widthRatio > 0 && anim.outlineProgress > 0.01) {
      ctx.save();
      ctx.globalAlpha *= Math.max(0, Math.min(1, layer.outline.opacity * anim.outlineProgress));
      ctx.strokeStyle = layer.outline.color;
      ctx.lineWidth = Math.max(1, layer.outline.widthRatio * fontSizePx);
      if (anim.outlineProgress < 0.999) {
        ctx.setLineDash([fontSizePx * 4 * anim.outlineProgress, fontSizePx * 8]);
      }
      for (let i = 0; i < lines.length; i++) {
        this.drawLine(ctx, lines[i], 0, startY + i * lineHeightPx, letterSpacingPx, layer.alignment, 'stroke');
      }
      ctx.restore();
    }

    // 5. Optional sweep highlight bar across text
    if (anim.highlightProgress > 0.01 && anim.highlightProgress < 0.999) {
      const maxLineW = Math.max(fontSizePx, ...lines.map((l) => ctx.measureText(l).width));
      const totalH = Math.max(fontSizePx, lines.length * lineHeightPx);
      const barW = Math.max(16, maxLineW * 0.2);
      const hx = -maxLineW * 0.6 + (maxLineW * 1.2 + barW) * anim.highlightProgress;
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(hx - barW * 0.5, -totalH * 0.6, barW, totalH * 1.2);
      ctx.restore();
    }

    ctx.restore();
  }

  public getCachedLayerCanvas(
    layer: TextLayerConfig,
    frameWidth: number,
    frameHeight: number,
    onFontLoaded?: () => void,
    currentTimeSec = 0
  ): HTMLCanvasElement {
    this.ensureFontLoaded(layer.fontFamily, layer.fontWeight, onFontLoaded);

    const animTimeKey = layer.animation?.enabled ? Math.round(currentTimeSec * 60) : -1;

    const key = JSON.stringify({
      fv: this.fontVersion,
      at: animTimeKey,
      anim: layer.animation?.enabled ? layer.animation : null,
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
      fillMode: layer.fillMode ?? 'solid',
      gradient: layer.gradient ?? null,
      outline: layer.outline ?? null,
      shadow: layer.shadow ?? null,
      extrusion: layer.extrusion ?? null,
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
      this.renderToContext(ctx, layer, frameWidth, frameHeight, currentTimeSec);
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

  private resolveFillStyle(
    ctx: CanvasRenderingContext2D,
    layer: TextLayerConfig,
    lines: string[],
    fontSizePx: number,
    lineHeightPx: number,
    gradientShift = 0
  ): string | CanvasGradient {
    if (layer.fillMode !== 'gradient' || !layer.gradient || layer.gradient.stops.length < 2) {
      return layer.color;
    }

    const maxLineW = Math.max(
      fontSizePx,
      ...lines.map((l) => ctx.measureText(l).width)
    );
    const totalH = Math.max(fontSizePx, lines.length * lineHeightPx);

    if (layer.gradient.type === 'radial') {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(maxLineW, totalH) * 0.6);
      for (const stop of layer.gradient.stops) {
        const stopColor =
          stop.opacity !== undefined ? applyColorOpacity(stop.color, stop.opacity) : stop.color;
        const shiftedPos = (stop.position + gradientShift) % 1;
        grad.addColorStop(Math.max(0, Math.min(1, shiftedPos)), stopColor);
      }
      return grad;
    }

    const angleRad = ((layer.gradient.angleDeg - 90 + gradientShift * 360) * Math.PI) / 180;
    const halfDiag = Math.max(maxLineW, totalH) * 0.5;
    const dx = Math.cos(angleRad) * halfDiag;
    const dy = Math.sin(angleRad) * halfDiag;
    const grad = ctx.createLinearGradient(-dx, -dy, dx, dy);
    for (const stop of layer.gradient.stops) {
      const stopColor =
        stop.opacity !== undefined ? applyColorOpacity(stop.color, stop.opacity) : stop.color;
      grad.addColorStop(Math.max(0, Math.min(1, stop.position)), stopColor);
    }
    return grad;
  }

  private drawLine(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    letterSpacingPx: number,
    alignment: TextLayerConfig['alignment'],
    mode: 'fill' | 'stroke'
  ): void {
    if (Math.abs(letterSpacingPx) < 0.01) {
      if (mode === 'fill') ctx.fillText(text, x, y);
      else ctx.strokeText(text, x, y);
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
      if (mode === 'fill') ctx.fillText(chars[i], cursorX, y);
      else ctx.strokeText(chars[i], cursorX, y);
      cursorX += widths[i] + letterSpacingPx;
    }
    ctx.textAlign = prevAlign;
  }
}
