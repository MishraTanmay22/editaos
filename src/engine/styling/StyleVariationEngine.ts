import type { TextLayerConfig } from '@/types/billboard';
import type { PropertyLockKey, StylePreset } from '@/types/phase3';
import { generatePalette } from '@/engine/colour/PaletteGenerator';
import { STYLE_PRESETS } from './StylePresetRegistry';

export interface StyleVariation {
  id: string;
  label: string;
  presetId: string;
  seed: number;
  previewColor: string;
  layerUpdates: Partial<Omit<TextLayerConfig, 'id' | 'type'>>;
}

export function applyPresetToLayer(
  current: TextLayerConfig,
  preset: StylePreset,
  locks: Set<PropertyLockKey> = new Set(),
  paletteSeed?: number,
  backgroundHex?: string
): TextLayerConfig {
  const palette = paletteSeed !== undefined
    ? generatePalette({ seed: paletteSeed, harmony: preset.harmony, backgroundHex })
    : null;

  const primaryColor = palette?.primary ?? preset.defaultColor ?? current.color;
  const gradStops = palette
    ? palette.gradientStops
    : preset.defaultGradient
      ? [
          { color: preset.defaultGradient[0], position: 0 },
          { color: preset.defaultGradient[1], position: 1 },
        ]
      : [
          { color: primaryColor, position: 0 },
          { color: '#FFFFFF', position: 1 },
        ];

  return {
    ...current,
    fontFamily: locks.has('fontFamily') ? current.fontFamily : preset.fontFamily,
    fontWeight: locks.has('fontWeight') ? current.fontWeight : preset.fontWeight,
    fontSize: locks.has('fontSize') ? current.fontSize : preset.fontSize,
    letterSpacing: locks.has('styling') ? current.letterSpacing : preset.letterSpacing,
    lineHeight: locks.has('styling') ? current.lineHeight : preset.lineHeight,
    textCase: locks.has('styling') ? current.textCase : preset.textCase,
    alignment: locks.has('styling') ? current.alignment : preset.alignment,
    color: locks.has('color') ? current.color : primaryColor,
    position: locks.has('position')
      ? current.position
      : { x: current.position.x, y: preset.positionY },
    scale: locks.has('fontSize') ? current.scale : preset.scale,
    rotation: locks.has('rotation') ? current.rotation : preset.rotation,
    fillMode:
      locks.has('color') || locks.has('styling') ? current.fillMode : preset.fillMode,
    gradient:
      locks.has('color') || locks.has('styling')
        ? current.gradient
        : preset.fillMode === 'gradient'
          ? { type: 'linear', angleDeg: 135, stops: gradStops }
          : current.gradient,
    outline: locks.has('styling')
      ? current.outline
      : preset.outlineEnabled
        ? {
            enabled: true,
            color: preset.outlineOnly ? primaryColor : (palette?.outline ?? '#09090B'),
            widthRatio: preset.outlineOnly ? 0.03 : 0.035,
            opacity: 1,
            outlineOnly: Boolean(preset.outlineOnly),
          }
        : { enabled: false, color: '#09090B', widthRatio: 0.03, opacity: 1, outlineOnly: false },
    shadow: locks.has('styling')
      ? current.shadow
      : preset.shadowEnabled
        ? {
            enabled: true,
            color: 'rgba(0,0,0,0.65)',
            blurRatio: 0.14,
            offsetXRatio: 0,
            offsetYRatio: 0.05,
            opacity: 0.85,
          }
        : { enabled: false, color: 'rgba(0,0,0,0.65)', blurRatio: 0.12, offsetXRatio: 0, offsetYRatio: 0.04, opacity: 0.8 },
    extrusion: locks.has('styling')
      ? current.extrusion
      : preset.extrusionEnabled
        ? {
            enabled: true,
            color: palette?.darkNeutral ?? '#18181B',
            depthSteps: 6,
            stepOffsetXRatio: 0.008,
            stepOffsetYRatio: 0.008,
          }
        : { enabled: false, color: '#18181B', depthSteps: 5, stepOffsetXRatio: 0.008, stepOffsetYRatio: 0.008 },
  };
}

/**
 * Generates 6 deterministic, visually distinct style variations respecting property locks.
 */
export function generateStyleVariations(
  current: TextLayerConfig,
  seed: number,
  locks: Set<PropertyLockKey> = new Set(),
  backgroundHex?: string,
  count = 6
): StyleVariation[] {
  const chosenCategories = new Set<string>();
  const picked: StylePreset[] = [];
  const total = STYLE_PRESETS.length;

  for (let i = 0; i < total && picked.length < count; i++) {
    const idx = Math.abs((seed * 13 + i * 7) % total);
    const preset = STYLE_PRESETS[idx];
    if (!chosenCategories.has(preset.category)) {
      chosenCategories.add(preset.category);
      picked.push(preset);
    }
  }

  return picked.map((preset, i) => {
    const varSeed = seed + (i + 1) * 3571;
    const updated = applyPresetToLayer(current, preset, locks, varSeed, backgroundHex);
    return {
      id: `var-${preset.id}-${varSeed}`,
      label: preset.name,
      presetId: preset.id,
      seed: varSeed,
      previewColor: updated.color,
      layerUpdates: updated,
    };
  });
}
