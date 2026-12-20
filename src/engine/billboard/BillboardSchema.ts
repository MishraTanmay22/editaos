import { z } from 'zod';
import type { BillboardConfig } from '@/types/billboard';

const hexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Must be a valid HEX colour');

const normalizedPointSchema = z.object({
  x: z.number().finite().min(-2).max(3),
  y: z.number().finite().min(-2).max(3),
});

const baseLayerSchema = z.object({
  id: z.string().min(1).max(128),
  visible: z.boolean(),
  opacity: z.number().finite().min(0).max(1),
  zIndex: z.number().int().min(-1000).max(1000),
});

export const videoLayerSchema = baseLayerSchema.extend({
  type: z.literal('video'),
});

export const foregroundLayerSchema = baseLayerSchema.extend({
  type: z.literal('foreground'),
});

export const textLayerSchema = baseLayerSchema.extend({
  type: z.literal('text'),
  content: z.string().max(500),
  fontFamily: z.string().min(1).max(100),
  fontSize: z.number().finite().min(0.01).max(1.5),
  fontSizeUnit: z.literal('relative-to-frame-height'),
  fontWeight: z.number().int().min(100).max(900),
  color: hexColorSchema,
  letterSpacing: z.number().finite().min(-0.5).max(1.0),
  lineHeight: z.number().finite().min(0.5).max(3.0),
  alignment: z.enum(['left', 'center', 'right']),
  textCase: z.enum(['none', 'uppercase', 'lowercase']),
  position: normalizedPointSchema,
  scale: z.number().finite().min(0.1).max(5.0),
  rotation: z.number().finite().min(-360).max(360),
  // Phase 3 optional extensions (backward compatible)
  role: z.enum(['primary-headline', 'secondary-headline', 'supporting', 'label', 'accent', 'caption']).optional(),
  locked: z.boolean().optional(),
  fillMode: z.enum(['solid', 'gradient']).optional(),
  gradient: z
    .object({
      type: z.enum(['linear', 'radial']),
      angleDeg: z.number().finite().min(0).max(360),
      stops: z.array(
        z.object({
          color: hexColorSchema,
          position: z.number().finite().min(0).max(1),
          opacity: z.number().finite().min(0).max(1).optional(),
        })
      ).min(2),
    })
    .optional(),
  outline: z
    .object({
      enabled: z.boolean(),
      color: hexColorSchema,
      widthRatio: z.number().finite().min(0).max(0.3),
      opacity: z.number().finite().min(0).max(1),
      outlineOnly: z.boolean(),
    })
    .optional(),
  shadow: z
    .object({
      enabled: z.boolean(),
      color: z.string().min(1).max(64),
      blurRatio: z.number().finite().min(0).max(1),
      offsetXRatio: z.number().finite().min(-1).max(1),
      offsetYRatio: z.number().finite().min(-1).max(1),
      opacity: z.number().finite().min(0).max(1),
    })
    .optional(),
  extrusion: z
    .object({
      enabled: z.boolean(),
      color: hexColorSchema,
      depthSteps: z.number().int().min(1).max(16),
      stepOffsetXRatio: z.number().finite().min(-0.1).max(0.1),
      stepOffsetYRatio: z.number().finite().min(-0.1).max(0.1),
    })
    .optional(),
  animation: z
    .object({
      enabled: z.boolean(),
      presetId: z.enum([
        'smooth-fade',
        'scale-reveal',
        'overshoot-pop',
        'elastic-pop',
        'vertical-slide',
        'horizontal-slide',
        'blur-reveal',
        'word-cascade',
        'char-cascade',
        'typewriter',
        'fluid-expansion',
        'tracking-expansion',
        'masked-reveal',
        'vertical-wipe',
        'horizontal-wipe',
        'diagonal-wipe',
        'rotational-entrance',
        'perspective-flip',
        'bounce-emphasis',
        'pulse-emphasis',
        'sweep-highlight',
        'gradient-movement',
        'outline-reveal',
        'shadow-expansion',
        'split-line-reveal',
        'floating-motion',
        'wave-motion',
        'compression-reveal',
        'cinematic-slow-reveal',
        'dynamic-word-emphasis',
      ]),
      startTimeSec: z.number().finite().min(0),
      durationSec: z.number().finite().min(0.05).max(30),
      exitDurationSec: z.number().finite().min(0).max(15),
      endTimeSec: z.number().finite().min(0).optional(),
      delaySec: z.number().finite().min(0).max(30),
      intensity: z.number().finite().min(0.1).max(2.5),
      direction: z.enum(['up', 'down', 'left', 'right', 'center']),
      easing: z.enum([
        'linear',
        'ease-in',
        'ease-out',
        'ease-in-out',
        'overshoot',
        'elastic',
        'bounce',
        'spring',
        'cubic-bezier',
      ]),
      cubicBezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
      scope: z.enum(['block', 'line', 'word', 'char']),
      staggerSec: z.number().finite().min(0).max(2),
    })
    .optional(),
});

export const billboardLayerSchema = z.discriminatedUnion('type', [
  videoLayerSchema,
  textLayerSchema,
  foregroundLayerSchema,
]);

export const billboardConfigSchema = z.object({
  version: z.literal(1),
  skill: z.literal('billboard'),
  canvas: z.object({
    aspectRatio: z.string().min(1).max(20),
    resolutionMode: z.enum(['performance', 'balanced', 'high', 'source']),
  }),
  layers: z.array(billboardLayerSchema).min(1),
});

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: string[];
}

export function validateBillboardConfiguration(
  input: unknown
): ValidationResult<BillboardConfig> {
  const result = billboardConfigSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    errors: result.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
  };
}

export function serializeBillboardConfiguration(config: BillboardConfig): string {
  const validated = billboardConfigSchema.parse(config);
  return JSON.stringify(validated, null, 2);
}

export function deserializeBillboardConfiguration(
  json: string
): ValidationResult<BillboardConfig> {
  try {
    const parsed: unknown = JSON.parse(json);
    return validateBillboardConfiguration(parsed);
  } catch (err) {
    return {
      success: false,
      errors: [err instanceof Error ? err.message : 'Invalid JSON'],
    };
  }
}
