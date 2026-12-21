import { z } from 'zod';
import { billboardConfigSchema } from '@/engine/billboard/BillboardSchema';

export const animationConfigSchema = z.object({
  enabled: z.boolean(),
  presetId: z.string().min(1).max(64),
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
});

export const keyframeSchema = z.object({
  timeSec: z.number().finite().min(0),
  value: z.number().finite(),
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
});

export const animationTrackSchema = z.object({
  id: z.string().min(1),
  layerId: z.string().min(1),
  property: z.enum(['x', 'y', 'scale', 'rotation', 'opacity']),
  keyframes: z.array(keyframeSchema),
});

export const motionGraphicLayerSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    'line',
    'arrow',
    'underline',
    'highlight-box',
    'info-card',
    'glass-panel',
    'counter',
    'progress-bar',
    'bar-chart',
    'particles',
    'gradient-bg',
    'grain',
  ]),
  visible: z.boolean(),
  opacity: z.number().finite().min(0).max(1),
  zIndex: z.number().int().min(-1000).max(1000),
  x: z.number().finite().min(-1).max(2),
  y: z.number().finite().min(-1).max(2),
  width: z.number().finite().min(0).max(3),
  height: z.number().finite().min(0).max(3),
  color: z.string().min(1),
  secondaryColor: z.string().optional(),
  label: z.string().optional(),
  value: z.number().finite().optional(),
  maxValue: z.number().finite().optional(),
  values: z.array(z.number().finite()).optional(),
  startTimeSec: z.number().finite().min(0),
  endTimeSec: z.number().finite().min(0).optional(),
  durationSec: z.number().finite().min(0.05),
});

export const reelicProjectSchema = z.object({
  schemaVersion: z.literal(1),
  projectId: z.string().min(1),
  activeSkill: z.literal('billboard'),
  revision: z.number().int().min(0),
  mediaAssets: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      durationSec: z.number().finite().min(0),
      mimeType: z.string().min(1),
    })
  ),
  billboard: billboardConfigSchema,
  animationTracks: z.array(animationTrackSchema).default([]),
  graphicLayers: z.array(motionGraphicLayerSchema).default([]),
});

export type ReelicProject = z.infer<typeof reelicProjectSchema>;
