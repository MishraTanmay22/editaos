import type { SubjectBounds } from '@/types/billboard';

export type ShotFraming = 'close-up' | 'mid-shot' | 'full-body' | 'no-subject';

export interface AutoSizingResult {
  framing: ShotFraming;
  fontSize: number;
  positionY: number;
  wrappedText: string;
  reasoning: string;
}

export function classifyShotFraming(bounds: SubjectBounds): ShotFraming {
  if (bounds.isEmpty || bounds.coverage < 0.02) {
    return 'no-subject';
  }
  if (bounds.height >= 0.78 || bounds.coverage >= 0.35) {
    return 'close-up';
  }
  if (bounds.height >= 0.5 && bounds.coverage >= 0.14) {
    return 'mid-shot';
  }
  return 'full-body';
}

function measureWithTracking(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  const base = ctx.measureText(text).width;
  if (Math.abs(letterSpacingPx) < 0.01) return base;
  const chars = Array.from(text);
  return base + letterSpacingPx * Math.max(0, chars.length - 1);
}

function wrapTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number,
  letterSpacingPx: number
): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (measureWithTracking(ctx, candidate, letterSpacingPx) <= maxWidthPx) {
        current = candidate;
      } else {
        out.push(current);
        current = words[i];
      }
    }
    out.push(current);
  }
  return out;
}

/**
 * Font-aware subject-relative typography sizing.
 * Uses real Canvas TextMetrics when available, respecting fontFamily, fontWeight,
 * letterSpacing, safe area margins, and automatic multiline wrapping.
 */
export function calculateAutoTextSize(options: {
  text: string;
  bounds: SubjectBounds;
  frameWidth: number;
  frameHeight: number;
  fontFamily?: string;
  fontWeight?: number;
  letterSpacing?: number;
  strategy?: 'fit-width' | 'oversized-editorial' | 'subject-relative';
}): AutoSizingResult {
  const framing = classifyShotFraming(options.bounds);
  const safeMaxWidthPx = options.frameWidth * (options.strategy === 'fit-width' ? 0.86 : 0.92);
  const fontFamily = options.fontFamily ?? 'Anton';
  const fontWeight = options.fontWeight ?? 400;
  const letterSpacing = options.letterSpacing ?? 0.02;

  let baseSize = 0.16;
  let positionY = 0.28;
  let reasoning = 'Default balanced framing';

  if (framing === 'close-up') {
    baseSize = 0.2;
    positionY = Math.max(0.18, options.bounds.minY + 0.08);
    reasoning = 'Close-up framing: larger editorial headline behind upper head';
  } else if (framing === 'mid-shot') {
    baseSize = 0.17;
    positionY = Math.max(0.2, options.bounds.minY + options.bounds.height * 0.16);
    reasoning = 'Mid-shot framing: balanced headline spanning behind shoulders';
  } else if (framing === 'full-body') {
    baseSize = 0.15;
    positionY = Math.max(0.18, options.bounds.minY + options.bounds.height * 0.12);
    reasoning = 'Full-body framing: compact headline anchored in upper background';
  } else {
    baseSize = 0.16;
    positionY = 0.35;
    reasoning = 'No subject detected: centered headline composition';
  }

  let fontSize = Math.max(0.06, Math.min(0.32, baseSize * 1.25));
  let wrappedText = options.text;

  let measuredWithCanvas = false;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      measuredWithCanvas = true;
      let bestSize = 0.06;
      let bestWrapped = [options.text];
      for (let candidate = 0.32; candidate >= 0.06; candidate -= 0.01) {
        const fontSizePx = candidate * options.frameHeight;
        const trackingPx = letterSpacing * fontSizePx;
        ctx.font = `${fontWeight} ${fontSizePx}px "${fontFamily}", sans-serif`;
        const lines = wrapTextToWidth(ctx, options.text, safeMaxWidthPx, trackingPx);
        const widest = Math.max(
          ...lines.map((l) => measureWithTracking(ctx, l, trackingPx)),
          0
        );
        const totalHeightPx = lines.length * fontSizePx * 0.98;
        if (
          widest <= safeMaxWidthPx &&
          totalHeightPx <= options.frameHeight * 0.45 &&
          candidate <= baseSize * 1.4
        ) {
          bestSize = Math.round(candidate * 100) / 100;
          bestWrapped = lines;
          break;
        }
      }
      fontSize = bestSize;
      wrappedText = bestWrapped.join('\n');
    }
  }
  if (!measuredWithCanvas) {
    // Non-Canvas fallback (e.g. jsdom / SSR)
    const aspect = options.frameHeight > 0 ? options.frameWidth / options.frameHeight : 1;
    const longestLine = Math.max(1, ...options.text.split('\n').map((l) => l.trim().length));
    const widthConstrained = (0.9 * aspect) / Math.max(1, longestLine * 0.55);
    fontSize = Math.max(0.06, Math.min(0.32, Math.round(Math.min(baseSize * 1.35, widthConstrained) * 100) / 100));
  }

  return {
    framing,
    fontSize,
    positionY: Math.round(positionY * 100) / 100,
    wrappedText,
    reasoning,
  };
}
