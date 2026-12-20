import type {
  BillboardConfig,
  NormalizedPoint,
  TextLayerConfig,
} from '@/types/billboard';

export const DEFAULT_TEXT_LAYER_ID = 'billboard-text';

export function createDefaultBillboardConfig(): BillboardConfig {
  return {
    version: 1,
    skill: 'billboard',
    canvas: {
      aspectRatio: '9:16',
      resolutionMode: 'source',
    },
    layers: [
      {
        id: 'source-video',
        type: 'video',
        visible: true,
        opacity: 1,
        zIndex: 0,
      },
      {
        id: DEFAULT_TEXT_LAYER_ID,
        type: 'text',
        content: 'BILLBOARD',
        fontFamily: 'Anton',
        fontSize: 0.16,
        fontSizeUnit: 'relative-to-frame-height',
        fontWeight: 400,
        color: '#D4F94B',
        opacity: 1,
        letterSpacing: 0.02,
        lineHeight: 0.95,
        alignment: 'center',
        textCase: 'uppercase',
        position: { x: 0.5, y: 0.3 },
        scale: 1.05,
        rotation: 0,
        visible: true,
        zIndex: 1,
      },
      {
        id: 'foreground-person',
        type: 'foreground',
        visible: true,
        opacity: 1,
        zIndex: 2,
      },
    ],
  };
}

export function createTextLayer(
  config: BillboardConfig,
  layer: Partial<TextLayerConfig> & { id: string; content: string }
): BillboardConfig {
  const newLayer: TextLayerConfig = {
    type: 'text',
    fontFamily: 'Anton',
    fontSize: 0.16,
    fontSizeUnit: 'relative-to-frame-height',
    fontWeight: 400,
    color: '#FFFFFF',
    opacity: 1,
    letterSpacing: 0,
    lineHeight: 1.0,
    alignment: 'center',
    textCase: 'none',
    position: { x: 0.5, y: 0.3 },
    scale: 1,
    rotation: 0,
    visible: true,
    zIndex: 1,
    ...layer,
  };
  return {
    ...config,
    layers: [...config.layers, newLayer],
  };
}

export function updateTextLayer(
  config: BillboardConfig,
  layerId: string,
  updates: Partial<Omit<TextLayerConfig, 'id' | 'type'>>
): BillboardConfig {
  return {
    ...config,
    layers: config.layers.map((layer) =>
      layer.id === layerId && layer.type === 'text' ? { ...layer, ...updates } : layer
    ),
  };
}

export function removeTextLayer(config: BillboardConfig, layerId: string): BillboardConfig {
  return {
    ...config,
    layers: config.layers.filter((layer) => !(layer.id === layerId && layer.type === 'text')),
  };
}

export function setTextPosition(
  config: BillboardConfig,
  layerId: string,
  position: NormalizedPoint
): BillboardConfig {
  return updateTextLayer(config, layerId, { position });
}

export function setTextColour(
  config: BillboardConfig,
  layerId: string,
  color: string
): BillboardConfig {
  return updateTextLayer(config, layerId, { color });
}

export function setTextScale(
  config: BillboardConfig,
  layerId: string,
  scale: number
): BillboardConfig {
  return updateTextLayer(config, layerId, { scale });
}

export function setTextRotation(
  config: BillboardConfig,
  layerId: string,
  rotation: number
): BillboardConfig {
  return updateTextLayer(config, layerId, { rotation });
}

export function setLayerVisibility(
  config: BillboardConfig,
  layerId: string,
  visible: boolean
): BillboardConfig {
  return {
    ...config,
    layers: config.layers.map((layer) =>
      layer.id === layerId ? { ...layer, visible } : layer
    ),
  };
}

export function setTextLayerOrder(
  config: BillboardConfig,
  layerId: string,
  inFrontOfForeground: boolean
): BillboardConfig {
  const fgLayer = config.layers.find((l) => l.type === 'foreground');
  const targetZ = fgLayer ? (inFrontOfForeground ? fgLayer.zIndex + 1 : fgLayer.zIndex - 1) : 1;
  return {
    ...config,
    layers: config.layers.map((layer) =>
      layer.id === layerId ? { ...layer, zIndex: targetZ } : layer
    ),
  };
}
