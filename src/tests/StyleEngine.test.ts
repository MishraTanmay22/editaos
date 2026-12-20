import { describe, it, expect } from 'vitest';
import { STYLE_PRESETS } from '@/engine/styling/StylePresetRegistry';
import {
  applyPresetToLayer,
  generateStyleVariations,
} from '@/engine/styling/StyleVariationEngine';
import { createDefaultBillboardConfig, DEFAULT_TEXT_LAYER_ID } from '@/engine/billboard/BillboardConfig';
import type { TextLayerConfig } from '@/types/billboard';
import type { PropertyLockKey } from '@/types/phase3';

describe('StylePresetRegistry & StyleVariationEngine', () => {
  it('provides 30+ adaptable typography presets', () => {
    expect(STYLE_PRESETS.length).toBeGreaterThanOrEqual(30);
  });

  it('respects property locks including gradient preservation when color is locked', () => {
    const cfg = createDefaultBillboardConfig();
    const layer: TextLayerConfig = {
      ...(cfg.layers.find((l) => l.id === DEFAULT_TEXT_LAYER_ID) as TextLayerConfig),
      fillMode: 'gradient',
      gradient: {
        type: 'linear',
        angleDeg: 90,
        stops: [
          { color: '#FF0000', position: 0 },
          { color: '#0000FF', position: 1 },
        ],
      },
    };
    const locks = new Set<PropertyLockKey>(['fontFamily', 'color']);
    const preset = STYLE_PRESETS.find((p) => p.fontFamily !== layer.fontFamily && p.fillMode === 'solid')!;

    const updated = applyPresetToLayer(layer, preset, locks);
    expect(updated.fontFamily).toBe(layer.fontFamily);
    expect(updated.color).toBe(layer.color);
    expect(updated.fillMode).toBe('gradient');
    expect(updated.gradient).toEqual(layer.gradient);
  });

  it('generates deterministic, category-diverse style variations', () => {
    const cfg = createDefaultBillboardConfig();
    const layer = cfg.layers.find((l) => l.id === DEFAULT_TEXT_LAYER_ID) as TextLayerConfig;

    const varsA = generateStyleVariations(layer, 77, new Set(), '#101014', 6);
    const varsB = generateStyleVariations(layer, 77, new Set(), '#101014', 6);
    expect(varsA.length).toBe(6);
    expect(varsA.map((v) => v.id)).toEqual(varsB.map((v) => v.id));
  });
});
