import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TEXT_LAYER_ID,
  createDefaultBillboardConfig,
  createTextLayer,
  removeTextLayer,
  setLayerVisibility,
  setTextColour,
  setTextLayerOrder,
  setTextPosition,
  setTextRotation,
  setTextScale,
} from '@/engine/billboard/BillboardConfig';
import {
  deserializeBillboardConfiguration,
  serializeBillboardConfiguration,
  validateBillboardConfiguration,
} from '@/engine/billboard/BillboardSchema';

describe('BillboardSchema & BillboardConfig', () => {
  it('validates and round-trips default config', () => {
    const cfg = createDefaultBillboardConfig();
    const json = serializeBillboardConfiguration(cfg);
    const parsed = deserializeBillboardConfiguration(json);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.skill).toBe('billboard');
    expect(parsed.data?.layers.length).toBe(3);
  });

  it('rejects malformed hex colors and unsupported versions', () => {
    const cfg = createDefaultBillboardConfig();
    const badColor = setTextColour(cfg, DEFAULT_TEXT_LAYER_ID, 'not-a-hex');
    expect(validateBillboardConfiguration(badColor).success).toBe(false);
    expect(validateBillboardConfiguration({ ...cfg, version: 2 }).success).toBe(false);
  });

  it('supports pure layer operations for MCP compatibility', () => {
    let cfg = createDefaultBillboardConfig();
    cfg = setTextPosition(cfg, DEFAULT_TEXT_LAYER_ID, { x: 0.4, y: 0.25 });
    cfg = setTextScale(cfg, DEFAULT_TEXT_LAYER_ID, 1.5);
    cfg = setTextRotation(cfg, DEFAULT_TEXT_LAYER_ID, -10);
    cfg = setLayerVisibility(cfg, DEFAULT_TEXT_LAYER_ID, false);
    cfg = setTextLayerOrder(cfg, DEFAULT_TEXT_LAYER_ID, true);

    const textLayer = cfg.layers.find((l) => l.id === DEFAULT_TEXT_LAYER_ID);
    expect(textLayer?.type).toBe('text');
    if (textLayer?.type === 'text') {
      expect(textLayer.position).toEqual({ x: 0.4, y: 0.25 });
      expect(textLayer.scale).toBe(1.5);
      expect(textLayer.rotation).toBe(-10);
      expect(textLayer.visible).toBe(false);
      expect(textLayer.zIndex).toBe(3);
    }

    cfg = createTextLayer(cfg, { id: 'extra-text', content: 'TEST' });
    expect(cfg.layers.length).toBe(4);
    cfg = removeTextLayer(cfg, 'extra-text');
    expect(cfg.layers.length).toBe(3);
  });
});
