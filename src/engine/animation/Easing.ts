import type { EasingType } from '@/types/phase4';

function clamp01(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function cubicBezier(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const u = clamp01(t);
  // Fast Newton-Raphson solver for cubic bezier x(s) = u
  let s = u;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - s;
    const x = 3 * inv * inv * s * x1 + 3 * inv * s * s * x2 + s * s * s;
    const dx =
      3 * inv * inv * x1 + 6 * inv * s * (x2 - x1) + 3 * s * s * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    s = clamp01(s - (x - u) / dx);
  }
  const inv = 1 - s;
  return 3 * inv * inv * s * y1 + 3 * inv * s * s * y2 + s * s * s;
}

export function applyEasing(
  t: number,
  easing: EasingType,
  bezierParams?: [number, number, number, number]
): number {
  const x = clamp01(t);

  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'overshoot': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'elastic': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) {
        const u = x - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (x < 2.5 / d1) {
        const u = x - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = x - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    case 'spring':
      return 1 - Math.exp(-6.5 * x) * Math.cos(12 * x);
    case 'cubic-bezier': {
      const [x1, y1, x2, y2] = bezierParams ?? [0.22, 1, 0.36, 1];
      return cubicBezier(x, x1, y1, x2, y2);
    }
  }
}
