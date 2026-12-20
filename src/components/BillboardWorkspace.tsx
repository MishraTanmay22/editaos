'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BillboardPipeline } from '@/engine/BillboardPipeline';
import {
  DEFAULT_TEXT_LAYER_ID,
  createDefaultBillboardConfig,
  setLayerVisibility,
  setTextLayerOrder,
  updateTextLayer,
} from '@/engine/billboard/BillboardConfig';
import {
  DEFAULT_MASK_REFINEMENT,
  SUPPORTED_FONTS,
  SUPPORTED_FONT_WEIGHTS,
  type BillboardConfig,
  type InferenceBackend,
  type MaskRefinementConfig,
  type PlacementSuggestion,
  type PlaybackState,
  type PreviewQuality,
  type SegmentationMetrics,
  type TextAlignment,
  type TextCase,
  type TextLayerConfig,
  type VideoMetadata,
  type WorkerLifecycleState,
} from '@/types/billboard';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BillboardWorkspace() {
  const pipelineRef = useRef<BillboardPipeline | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const foregroundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [backend, setBackend] = useState<InferenceBackend>('UNINITIALIZED');
  const [workerState, setWorkerState] = useState<WorkerLifecycleState>('initializing');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showDebugPreviews, setShowDebugPreviews] = useState(false);
  const [textInFront, setTextInFront] = useState(false);
  const [suggestions, setSuggestions] = useState<PlacementSuggestion[]>([]);

  const [maskConfig, setMaskConfig] = useState<MaskRefinementConfig>(DEFAULT_MASK_REFINEMENT);
  const [billboardConfig, setBillboardConfig] = useState<BillboardConfig>(() =>
    createDefaultBillboardConfig()
  );

  const [playback, setPlayback] = useState<PlaybackState>({
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    playbackRate: 1,
    isSeeking: false,
    ended: false,
  });
  const [metrics, setMetrics] = useState<SegmentationMetrics>({
    backend: 'UNINITIALIZED',
    renderingBackend: 'UNINITIALIZED',
    workerState: 'initializing',
    inferenceLatencyMs: 0,
    maskRefinementLatencyMs: 0,
    compositingLatencyMs: 0,
    processingFps: 0,
    droppedFrames: 0,
    processedFrames: 0,
    lastFrameTimestampMs: 0,
  });
  const [hexDraft, setHexDraft] = useState('#D4F94B');
  const isDraggingTextRef = useRef(false);

  const textLayer = useMemo<TextLayerConfig | undefined>(() => {
    return billboardConfig.layers.find(
      (l): l is TextLayerConfig => l.type === 'text' && l.id === DEFAULT_TEXT_LAYER_ID
    );
  }, [billboardConfig]);

  useEffect(() => {
    const pipeline = new BillboardPipeline({
      onBackendReady: (b) => setBackend(b),
      onWorkerState: (s) => setWorkerState(s),
      onMetrics: (m) => setMetrics(m),
      onPlaybackState: (s) => setPlayback(s),
      onSubjectUpdate: (_bounds, suggs) => setSuggestions(suggs),
      onError: (msg) => setErrorMsg(msg),
    });

    pipelineRef.current = pipeline;
    void pipeline.init();

    return () => {
      pipeline.dispose();
      pipelineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pipeline = pipelineRef.current;
    const video = videoRef.current;
    const compositeCanvas = compositeCanvasRef.current;

    if (pipeline && video && compositeCanvas && videoMeta) {
      pipeline.attachElements(
        video,
        compositeCanvas,
        maskCanvasRef.current,
        foregroundCanvasRef.current
      );
      return () => {
        pipeline.detachElements();
      };
    }
  }, [videoMeta]);

  useEffect(() => {
    pipelineRef.current?.setDebugCanvases(
      showDebugPreviews ? maskCanvasRef.current : null,
      showDebugPreviews ? foregroundCanvasRef.current : null
    );
  }, [showDebugPreviews]);

  const applyBillboardConfig = useCallback((next: BillboardConfig) => {
    setBillboardConfig(next);
    pipelineRef.current?.updateBillboardConfig(next);
  }, []);

  const updateText = useCallback(
    (updates: Partial<Omit<TextLayerConfig, 'id' | 'type'>>) => {
      setBillboardConfig((prev) => {
        const next = updateTextLayer(prev, DEFAULT_TEXT_LAYER_ID, updates);
        pipelineRef.current?.updateBillboardConfig(next);
        return next;
      });
    },
    []
  );

  const handleFile = useCallback(async (file: File) => {
    const pipeline = pipelineRef.current;
    if (!pipeline) return;
    setErrorMsg(null);
    try {
      const meta = await pipeline.loadVideoFile(file);
      setVideoMeta(meta);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void handleFile(file);
      }
    },
    [handleFile]
  );

  const updateMaskField = <K extends keyof MaskRefinementConfig>(
    key: K,
    value: MaskRefinementConfig[K]
  ) => {
    setMaskConfig((prev) => {
      const next = { ...prev, [key]: value };
      pipelineRef.current?.updateConfig(next);
      if (!playback.isPlaying) {
        void pipelineRef.current?.processCurrentFrame();
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-3 flex flex-wrap items-center justify-between gap-4 bg-zinc-900/60">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tracking-wide uppercase text-zinc-100">
            Billboard — Phase 2
          </span>
          <span className="text-xs text-zinc-400">Local Compositing Engine</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            data-testid="worker-state-badge"
            className={`px-2 py-1 rounded border ${
              workerState === 'failed'
                ? 'border-red-700 bg-red-950/60 text-red-300'
                : workerState === 'recovering'
                  ? 'border-amber-700 bg-amber-950/60 text-amber-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300'
            }`}
          >
            Worker: {workerState}
          </span>
          {workerState === 'failed' && (
            <button
              type="button"
              onClick={() => pipelineRef.current?.retryWorker()}
              className="px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white"
            >
              Retry Worker
            </button>
          )}
          <span
            data-testid="backend-badge"
            className={`px-2 py-1 rounded border ${
              backend === 'GPU'
                ? 'border-emerald-700 bg-emerald-950/60 text-emerald-300'
                : backend === 'CPU'
                  ? 'border-amber-700 bg-amber-950/60 text-amber-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
            }`}
          >
            Seg: {backend}
          </span>
          <span className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
            Render: {metrics.renderingBackend}
          </span>
          <span data-testid="fps-badge" className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800">
            {metrics.processingFps} FPS
          </span>
          <span data-testid="latency-badge" className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800">
            Seg {metrics.inferenceLatencyMs.toFixed(1)}ms / Mask {metrics.maskRefinementLatencyMs.toFixed(1)}ms / Comp {metrics.compositingLatencyMs.toFixed(1)}ms
          </span>
        </div>
      </header>

      {/* Error Banner */}
      {errorMsg && (
        <div className="mx-6 mt-4 px-4 py-2.5 rounded border border-red-800 bg-red-950/50 text-red-200 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-300 hover:text-white ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 p-6 flex flex-col gap-5">
        {/* Importer */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border border-dashed rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors ${
            isDragging
              ? 'border-sky-500 bg-sky-950/20'
              : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-700'
          }`}
        >
          <div className="flex flex-col gap-0.5">
            <div className="text-sm font-medium text-zinc-200">
              {videoMeta ? videoMeta.name : 'Import local talking-head video'}
            </div>
            <div className="text-xs text-zinc-400">
              {videoMeta
                ? `${videoMeta.width}×${videoMeta.height} (${videoMeta.orientation}) • ${formatTime(
                    videoMeta.durationSec
                  )} • ${formatBytes(videoMeta.sizeBytes)} • Local Object URL`
                : 'Drag & drop MP4, WebM, or MOV. 100% local processing — zero uploads.'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Preview quality"
              value={billboardConfig.canvas.resolutionMode}
              onChange={(e) =>
                applyBillboardConfig({
                  ...billboardConfig,
                  canvas: {
                    ...billboardConfig.canvas,
                    resolutionMode: e.target.value as PreviewQuality,
                  },
                })
              }
              className="px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-200"
            >
              <option value="performance">Preview: Performance (50%)</option>
              <option value="balanced">Preview: Balanced (75%)</option>
              <option value="high">Preview: High (90%)</option>
              <option value="source">Preview: Source (100%)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowDebugPreviews((v) => !v)}
              className={`px-2.5 py-1.5 rounded border text-xs ${
                showDebugPreviews
                  ? 'border-sky-600 bg-sky-950/40 text-sky-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300'
              }`}
            >
              {showDebugPreviews ? 'Hide Debug Views' : 'Show Mask / FG Debug'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              data-testid="video-file-input"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded bg-zinc-100 text-zinc-950 text-xs font-medium hover:bg-white transition-colors"
            >
              {videoMeta ? 'Replace Video' : 'Select Video'}
            </button>
          </div>
        </div>

        {/* Primary Previews */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <div className="px-3 py-2 border-b border-zinc-800 text-xs font-medium text-zinc-300 flex justify-between">
              <span>1. Original Video</span>
              <span className="text-zinc-500 font-mono">
                {videoMeta ? `${videoMeta.width}×${videoMeta.height}` : '—'}
              </span>
            </div>
            <div className="flex-1 min-h-[300px] flex items-center justify-center bg-black p-2">
              {videoMeta ? (
                <video
                  ref={videoRef}
                  src={videoMeta.objectUrl}
                  playsInline
                  onLoadedData={(e) => {
                    const video = e.currentTarget;
                    // If the video starts on a pure-black fade-in frame (0,0,0), jump slightly forward for the preview
                    if (video.currentTime === 0 && video.duration > 1.5 && video.videoWidth > 0) {
                      const probe = document.createElement('canvas');
                      probe.width = 32;
                      probe.height = 18;
                      const pctx = probe.getContext('2d');
                      if (pctx) {
                        pctx.drawImage(video, 0, 0, 32, 18);
                        const pixels = pctx.getImageData(0, 0, 32, 18).data;
                        let maxLuma = 0;
                        for (let i = 0; i < pixels.length; i += 4) {
                          const l = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
                          if (l > maxLuma) {
                            maxLuma = l;
                            break;
                          }
                        }
                        if (maxLuma === 0) {
                          video.currentTime = Math.min(1.0, video.duration * 0.05);
                          return;
                        }
                      }
                    }
                    void pipelineRef.current?.processCurrentFrame();
                  }}
                  onSeeked={() => {
                    void pipelineRef.current?.processCurrentFrame();
                  }}
                  className="max-h-[460px] max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-600">No video loaded</span>
              )}
            </div>
          </div>

          <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <div className="px-3 py-2 border-b border-zinc-800 text-xs font-medium text-zinc-300 flex justify-between">
              <span>2. Billboard Composite</span>
              <span className="text-zinc-500 font-mono">
                {textInFront ? 'Debug: Text in Front' : 'Text Behind Speaker'}
              </span>
            </div>
            <div className="flex-1 min-h-[300px] flex items-center justify-center bg-black p-2">
              <canvas
                ref={compositeCanvasRef}
                data-testid="composite-canvas"
                className="max-h-[460px] max-w-full object-contain cursor-move touch-none"
                onPointerDown={(e) => {
                  isDraggingTextRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                  updateText({ position: { x, y } });
                }}
                onPointerMove={(e) => {
                  if (!isDraggingTextRef.current) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                  updateText({ position: { x, y } });
                }}
                onPointerUp={() => {
                  isDraggingTextRef.current = false;
                }}
              />
            </div>
          </div>
        </div>

        {/* Optional Debug Previews */}
        {showDebugPreviews && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
              <div className="px-3 py-1.5 border-b border-zinc-800 text-xs text-zinc-400">
                Debug: Person Mask
              </div>
              <div className="min-h-[200px] flex items-center justify-center bg-black p-2">
                <canvas ref={maskCanvasRef} className="max-h-[280px] max-w-full object-contain" />
              </div>
            </div>
            <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
              <div className="px-3 py-1.5 border-b border-zinc-800 text-xs text-zinc-400">
                Debug: Isolated Foreground
              </div>
              <div
                className="min-h-[200px] flex items-center justify-center p-2"
                style={{
                  backgroundColor: '#18181b',
                  backgroundImage:
                    'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
                  backgroundSize: '18px 18px',
                  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                }}
              >
                <canvas
                  ref={foregroundCanvasRef}
                  className="max-h-[280px] max-w-full object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {/* Controls Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Typography Controls */}
          {textLayer && (
            <div className="lg:col-span-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-200">Billboard Typography</span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const nextFront = !textInFront;
                      setTextInFront(nextFront);
                      applyBillboardConfig(
                        setTextLayerOrder(billboardConfig, DEFAULT_TEXT_LAYER_ID, nextFront)
                      );
                    }}
                    className="px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                  >
                    {textInFront ? 'Send Behind Speaker' : 'Bring In Front (Debug)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBillboardConfig(createDefaultBillboardConfig())}
                    className="px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs">
                  <span className="text-zinc-400">Text Content (Multiline)</span>
                  <textarea
                    rows={2}
                    value={textLayer.content}
                    onChange={(e) => updateText({ content: e.target.value })}
                    className="px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100 resize-none"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-zinc-400">Font Family</span>
                  <select
                    data-testid="font-select"
                    value={textLayer.fontFamily}
                    onChange={(e) => {
                      const fontFamily = e.target.value;
                      const weights = SUPPORTED_FONT_WEIGHTS[fontFamily] ?? [400];
                      const nextWeight = weights.includes(textLayer.fontWeight)
                        ? textLayer.fontWeight
                        : weights[0];
                      updateText({ fontFamily, fontWeight: nextWeight });
                    }}
                    className="px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    {SUPPORTED_FONTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-zinc-400">Weight</span>
                  <select
                    value={textLayer.fontWeight}
                    onChange={(e) => updateText({ fontWeight: parseInt(e.target.value, 10) })}
                    className="px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    {(SUPPORTED_FONT_WEIGHTS[textLayer.fontFamily] ?? [400]).map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="flex flex-col gap-1">
                  <span className="text-zinc-400">Colour</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={textLayer.color}
                      onChange={(e) => {
                        setHexDraft(e.target.value);
                        updateText({ color: e.target.value });
                      }}
                      className="h-8 w-10 rounded bg-zinc-950 border border-zinc-700"
                    />
                    <input
                      type="text"
                      aria-label="Custom HEX colour"
                      value={hexDraft}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHexDraft(val);
                        if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
                          updateText({ color: val });
                        }
                      }}
                      className="w-full px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 font-mono text-zinc-100"
                    />
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">
                    Size ({Math.round(textLayer.fontSize * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.45}
                    step={0.01}
                    value={textLayer.fontSize}
                    onChange={(e) => updateText({ fontSize: parseFloat(e.target.value) })}
                    className="accent-zinc-200 mt-2"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">X ({textLayer.position.x.toFixed(2)})</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={textLayer.position.x}
                    onChange={(e) =>
                      updateText({
                        position: { ...textLayer.position, x: parseFloat(e.target.value) },
                      })
                    }
                    className="accent-zinc-200 mt-2"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Y ({textLayer.position.y.toFixed(2)})</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={textLayer.position.y}
                    onChange={(e) =>
                      updateText({
                        position: { ...textLayer.position, y: parseFloat(e.target.value) },
                      })
                    }
                    className="accent-zinc-200 mt-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Scale ({textLayer.scale.toFixed(2)}×)</span>
                  <input
                    type="range"
                    min={0.3}
                    max={2.5}
                    step={0.05}
                    value={textLayer.scale}
                    onChange={(e) => updateText({ scale: parseFloat(e.target.value) })}
                    className="accent-zinc-200"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Rotation ({textLayer.rotation}°)</span>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={textLayer.rotation}
                    onChange={(e) => updateText({ rotation: parseInt(e.target.value, 10) })}
                    className="accent-zinc-200"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Opacity ({Math.round(textLayer.opacity * 100)}%)</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={textLayer.opacity}
                    onChange={(e) => updateText({ opacity: parseFloat(e.target.value) })}
                    className="accent-zinc-200"
                  />
                </label>

                <div className="flex items-end gap-1.5">
                  {billboardConfig.layers.map((layer) => (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() =>
                        applyBillboardConfig(
                          setLayerVisibility(billboardConfig, layer.id, !layer.visible)
                        )
                      }
                      className={`px-2 py-1 rounded border text-[11px] capitalize ${
                        layer.visible
                          ? 'border-zinc-600 bg-zinc-800 text-zinc-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                      }`}
                    >
                      {layer.type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Tracking ({textLayer.letterSpacing.toFixed(2)})</span>
                  <input
                    type="range"
                    min={-0.1}
                    max={0.4}
                    step={0.01}
                    value={textLayer.letterSpacing}
                    onChange={(e) => updateText({ letterSpacing: parseFloat(e.target.value) })}
                    className="accent-zinc-200"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Line H ({textLayer.lineHeight.toFixed(2)})</span>
                  <input
                    type="range"
                    min={0.7}
                    max={2.0}
                    step={0.05}
                    value={textLayer.lineHeight}
                    onChange={(e) => updateText({ lineHeight: parseFloat(e.target.value) })}
                    className="accent-zinc-200"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Align</span>
                  <select
                    value={textLayer.alignment}
                    onChange={(e) => updateText({ alignment: e.target.value as TextAlignment })}
                    className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-zinc-400">Case</span>
                  <select
                    value={textLayer.textCase}
                    onChange={(e) => updateText({ textCase: e.target.value as TextCase })}
                    className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    <option value="none">As Typed</option>
                    <option value="uppercase">UPPERCASE</option>
                    <option value="lowercase">lowercase</option>
                  </select>
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => updateText({ scale: 1, rotation: 0, position: { x: 0.5, y: 0.3 }, fontSize: 0.14 })}
                    className="w-full px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                  >
                    Fit to Frame
                  </button>
                </div>
              </div>

              {suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800">
                  <span className="text-[11px] text-zinc-500 mr-1">Placement:</span>
                  {suggestions.map((s) => (
                    <button
                      key={s.preset}
                      type="button"
                      onClick={() => updateText({ position: s.position, fontSize: s.fontSize })}
                      className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-300"
                    >
                      {s.label} ({Math.round(s.estimatedVisibility * 100)}%)
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Playback + Mask Refinement */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 flex flex-col gap-3">
            <div className="text-xs font-medium text-zinc-200">Playback &amp; Mask</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!videoMeta}
                onClick={() => void pipelineRef.current?.playback.togglePlay()}
                className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs"
              >
                {playback.isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                disabled={!videoMeta}
                onClick={() => {
                  pipelineRef.current?.resetProcessing();
                  void pipelineRef.current?.playback.restart(true);
                }}
                className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs"
              >
                Restart
              </button>
              <span className="text-xs font-mono text-zinc-400 ml-auto">
                {formatTime(playback.currentTimeSec)} / {formatTime(playback.durationSec)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={playback.durationSec || 0}
              step={0.05}
              value={playback.currentTimeSec}
              disabled={!videoMeta}
              onChange={(e) => {
                pipelineRef.current?.resetProcessing();
                pipelineRef.current?.playback.seek(parseFloat(e.target.value));
              }}
              className="w-full accent-zinc-200"
            />
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Threshold</span>
                <span className="font-mono">{maskConfig.confidenceThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={maskConfig.confidenceThreshold}
                onChange={(e) => updateMaskField('confidenceThreshold', parseFloat(e.target.value))}
                className="accent-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Feathering</span>
                <span className="font-mono">{maskConfig.featherRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={maskConfig.featherRadius}
                onChange={(e) => updateMaskField('featherRadius', parseInt(e.target.value, 10))}
                className="accent-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Smoothing</span>
                <span className="font-mono">{maskConfig.temporalSmoothing.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.05}
                value={maskConfig.temporalSmoothing}
                onChange={(e) => updateMaskField('temporalSmoothing', parseFloat(e.target.value))}
                className="accent-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Morphology (Erode/Dilate)</span>
                <span className="font-mono">{maskConfig.morphologyRadius}px</span>
              </div>
              <input
                type="range"
                min={-4}
                max={4}
                step={1}
                value={maskConfig.morphologyRadius}
                onChange={(e) => updateMaskField('morphologyRadius', parseInt(e.target.value, 10))}
                className="accent-zinc-200"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Softness</span>
                <span className="font-mono">{maskConfig.softness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.5}
                step={0.01}
                value={maskConfig.softness}
                onChange={(e) => updateMaskField('softness', parseFloat(e.target.value))}
                className="accent-zinc-200"
              />
            </label>
          </div>
        </div>
      </main>
    </div>
  );
}
