import type { MotionGraphicLayer } from '@/types/phase4';
import { applyEasing } from '../animation/Easing';

/**
 * Reusable timestamp-driven motion graphic primitive renderers.
 * Deterministic for any timestampSec; shared foundation for all future Reelic skills.
 */
export function renderMotionGraphic(
  ctx: CanvasRenderingContext2D,
  layer: MotionGraphicLayer,
  frameWidth: number,
  frameHeight: number,
  currentTimeSec: number
): void {
  if (!layer.visible || layer.opacity <= 0) return;
  if (currentTimeSec < layer.startTimeSec) return;
  if (layer.endTimeSec !== undefined && currentTimeSec > layer.endTimeSec) return;
  const dur = Math.max(0.1, layer.durationSec);
  const rawT = Math.max(0, Math.min(1, (currentTimeSec - layer.startTimeSec) / dur));
  const p = applyEasing(rawT, 'ease-out');

  const x = layer.x * frameWidth;
  const y = layer.y * frameHeight;
  const w = layer.width * frameWidth;
  const h = layer.height * frameHeight;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));

  switch (layer.type) {
    case 'line':
    case 'underline':
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = Math.max(2, h * 0.15);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x - w * 0.5 + w * p, y);
      ctx.stroke();
      break;
    case 'arrow': {
      const endX = x - w * 0.5 + w * p;
      ctx.strokeStyle = layer.color;
      ctx.fillStyle = layer.color;
      ctx.lineWidth = Math.max(2, h * 0.15);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(endX, y);
      ctx.stroke();
      if (p > 0.2) {
        const hs = Math.max(8, h * 0.5);
        ctx.beginPath();
        ctx.moveTo(endX, y);
        ctx.lineTo(endX - hs, y - hs * 0.6);
        ctx.lineTo(endX - hs, y + hs * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'highlight-box':
      ctx.fillStyle = layer.color;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w * p, h);
      break;
    case 'glass-panel':
    case 'info-card':
      ctx.fillStyle = layer.type === 'glass-panel' ? 'rgba(255,255,255,0.12)' : 'rgba(18,18,22,0.82)';
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 14);
      ctx.fill();
      ctx.stroke();
      if (layer.label) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 ${Math.max(12, Math.round(h * 0.28))}px "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.label, x, y);
      }
      break;
    case 'progress-bar': {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = layer.color;
      const fillFrac = ((layer.value ?? 100) / Math.max(1, layer.maxValue ?? 100)) * p;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w * fillFrac, h);
      break;
    }
    case 'counter': {
      const targetVal = Math.round((layer.value ?? 100) * p);
      ctx.fillStyle = layer.color;
      ctx.font = `700 ${Math.max(18, Math.round(h * 0.8))}px "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${targetVal}${layer.label ?? ''}`, x, y);
      break;
    }
    case 'bar-chart': {
      const vals = layer.values ?? [0.4, 0.7, 0.55, 0.9];
      const barGap = w * 0.04;
      const barW = (w - barGap * (vals.length - 1)) / Math.max(1, vals.length);
      ctx.fillStyle = layer.color;
      vals.forEach((v, i) => {
        const bh = Math.max(2, h * v * p);
        const bx = x - w * 0.5 + i * (barW + barGap);
        ctx.fillRect(bx, y + h * 0.5 - bh, barW, bh);
      });
      break;
    }
    case 'particles': {
      ctx.fillStyle = layer.color;
      for (let i = 0; i < 16; i++) {
        const seed = (i * 9301 + 49297) % 233280;
        const rx = seed / 233280;
        const ry = ((i * 4231 + 17) % 1000) / 1000;
        const px = x - w * 0.5 + rx * w;
        const py = y - h * 0.5 + ((ry + currentTimeSec * 0.08 * (0.5 + (i % 3) * 0.3)) % 1) * h;
        ctx.beginPath();
        ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gradient-bg': {
      const g = ctx.createLinearGradient(x - w * 0.5, y - h * 0.5, x + w * 0.5, y + h * 0.5);
      g.addColorStop(0, layer.color);
      g.addColorStop(1, layer.secondaryColor ?? '#09090B');
      ctx.fillStyle = g;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      break;
    }
    case 'grain': {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      const tick = Math.floor(currentTimeSec * 12);
      for (let i = 0; i < 120; i++) {
        const gx = ((i * 7919 + tick * 104729) % 1000) / 1000;
        const gy = ((i * 3571 + tick * 521) % 1000) / 1000;
        ctx.fillRect(gx * frameWidth, gy * frameHeight, 2, 2);
      }
      break;
    }
  }

  ctx.restore();
}
