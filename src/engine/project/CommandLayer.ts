import { z } from 'zod';
import {
  setLayerVisibility,
  updateTextLayer,
} from '@/engine/billboard/BillboardConfig';
import { ANIMATION_PRESETS, createDefaultAnimationConfig } from '@/engine/animation/AnimationPresets';
import type { AnimationPresetId } from '@/types/phase4';
import { reelicProjectSchema, type ReelicProject } from './ProjectSchema';

const presetIdValues = ANIMATION_PRESETS.map((p) => p.id) as [
  AnimationPresetId,
  ...AnimationPresetId[],
];

export const projectCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('inspect_project') }),
  z.object({
    type: z.literal('set_typography'),
    layerId: z.string().min(1),
    content: z.string().max(500).optional(),
    fontFamily: z.string().min(1).max(100).optional(),
    fontSize: z.number().finite().min(0.01).max(1.5).optional(),
    color: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/).optional(),
  }),
  z.object({
    type: z.literal('apply_animation'),
    layerId: z.string().min(1),
    presetId: z.enum(presetIdValues),
    enabled: z.boolean().default(true),
    durationSec: z.number().finite().min(0.05).max(30).optional(),
    startTimeSec: z.number().finite().min(0).optional(),
    endTimeSec: z.number().finite().min(0).optional(),
  }),
  z.object({
    type: z.literal('set_layer_visibility'),
    layerId: z.string().min(1),
    visible: z.boolean(),
  }),
  z.object({ type: z.literal('audit_composition') }),
]);

export type ProjectCommand = z.infer<typeof projectCommandSchema>;

export interface CommandExecutionResult {
  ok: boolean;
  command: string;
  project: ReelicProject;
  payload?: unknown;
  error?: string;
}

/**
 * Provider-independent, Zod-validated typed command executor for future MCP clients.
 * - Rejects unknown animation preset IDs
 * - Rejects nonexistent layer IDs (never silently succeeds as a no-op)
 * - Enforces layer.locked protection
 * - Zero shell or arbitrary filesystem access
 */
export function executeProjectCommand(
  project: ReelicProject,
  rawCommand: unknown
): CommandExecutionResult {
  const parsed = projectCommandSchema.safeParse(rawCommand);
  if (!parsed.success) {
    return {
      ok: false,
      command: 'invalid',
      project,
      error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }

  const cmd = parsed.data;

  switch (cmd.type) {
    case 'inspect_project':
      return {
        ok: true,
        command: cmd.type,
        project,
        payload: {
          projectId: project.projectId,
          activeSkill: project.activeSkill,
          revision: project.revision,
          layerCount: project.billboard.layers.length,
          graphicLayerCount: project.graphicLayers.length,
          animationPresetsAvailable: ANIMATION_PRESETS.length,
        },
      };

    case 'set_typography': {
      const target = project.billboard.layers.find((l) => l.id === cmd.layerId);
      if (!target || target.type !== 'text') {
        return {
          ok: false,
          command: cmd.type,
          project,
          error: `Text layer "${cmd.layerId}" not found.`,
        };
      }
      if (target.locked) {
        return {
          ok: false,
          command: cmd.type,
          project,
          error: `Text layer "${cmd.layerId}" is locked.`,
        };
      }
      const updatedBillboard = updateTextLayer(project.billboard, cmd.layerId, {
        ...(cmd.content !== undefined ? { content: cmd.content } : {}),
        ...(cmd.fontFamily !== undefined ? { fontFamily: cmd.fontFamily } : {}),
        ...(cmd.fontSize !== undefined ? { fontSize: cmd.fontSize } : {}),
        ...(cmd.color !== undefined ? { color: cmd.color } : {}),
      });
      const next: ReelicProject = {
        ...project,
        revision: project.revision + 1,
        billboard: updatedBillboard,
      };
      return { ok: true, command: cmd.type, project: reelicProjectSchema.parse(next) };
    }

    case 'apply_animation': {
      const target = project.billboard.layers.find((l) => l.id === cmd.layerId);
      if (!target || target.type !== 'text') {
        return {
          ok: false,
          command: cmd.type,
          project,
          error: `Text layer "${cmd.layerId}" not found.`,
        };
      }
      if (target.locked) {
        return {
          ok: false,
          command: cmd.type,
          project,
          error: `Text layer "${cmd.layerId}" is locked.`,
        };
      }
      const anim = createDefaultAnimationConfig(cmd.presetId, cmd.startTimeSec ?? 0);
      anim.enabled = cmd.enabled;
      if (cmd.durationSec !== undefined) anim.durationSec = cmd.durationSec;
      if (cmd.endTimeSec !== undefined) anim.endTimeSec = cmd.endTimeSec;

      const next: ReelicProject = {
        ...project,
        revision: project.revision + 1,
        billboard: {
          ...project.billboard,
          layers: project.billboard.layers.map((l) =>
            l.id === cmd.layerId && l.type === 'text' ? { ...l, animation: anim } : l
          ),
        },
      };
      return { ok: true, command: cmd.type, project: reelicProjectSchema.parse(next) };
    }

    case 'set_layer_visibility': {
      const exists = project.billboard.layers.some((l) => l.id === cmd.layerId);
      if (!exists) {
        return {
          ok: false,
          command: cmd.type,
          project,
          error: `Layer "${cmd.layerId}" not found.`,
        };
      }
      const next: ReelicProject = {
        ...project,
        revision: project.revision + 1,
        billboard: setLayerVisibility(project.billboard, cmd.layerId, cmd.visible),
      };
      return { ok: true, command: cmd.type, project: reelicProjectSchema.parse(next) };
    }

    case 'audit_composition': {
      const textLayers = project.billboard.layers.filter((l) => l.type === 'text');
      const hasVisibleVideo = project.billboard.layers.some(
        (l) => l.type === 'video' && l.visible
      );
      const hasVisibleFg = project.billboard.layers.some(
        (l) => l.type === 'foreground' && l.visible
      );
      return {
        ok: true,
        command: cmd.type,
        project,
        payload: {
          hasVisibleVideo,
          hasVisibleForeground: hasVisibleFg,
          textLayerCount: textLayers.length,
          graphicLayerCount: project.graphicLayers.length,
          issues: [
            ...(hasVisibleVideo ? [] : ['Source video layer is hidden']),
            ...(hasVisibleFg ? [] : ['Foreground person layer is hidden']),
            ...(textLayers.length > 0 ? [] : ['No typography layers present']),
          ],
        },
      };
    }
  }
}
