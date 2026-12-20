'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BillboardPipeline } from '@/engine/BillboardPipeline';
import {
  DEFAULT_MASK_REFINEMENT,
  type InferenceBackend,
  type MaskRefinementConfig,
  type PlaybackState,
  type SegmentationMetrics,
  type VideoMetadata,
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
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const foregroundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [backend, setBackend] = useState<InferenceBackend>('UNINITIALIZED');
  const [labels, setLabels] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [config, setConfig] = useState<MaskRefinementConfig>(DEFAULT_MASK_REFINEMENT);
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
    inferenceLatencyMs: 0,
    processingFps: 0,
    droppedFrames: 0,
    processedFrames: 0,
    lastFrameTimestampMs: 0,
  });

  useEffect(() => {
    const pipeline = new BillboardPipeline({
      onBackendReady: (b, lbls) => {
        setBackend(b);
        setLabels(lbls);
      },
      onMetrics: (m) => setMetrics(m),
      onPlaybackState: (s) => setPlayback(s),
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
    const maskCanvas = maskCanvasRef.current;
    const fgCanvas = foregroundCanvasRef.current;

    if (pipeline && video && maskCanvas && fgCanvas && videoMeta) {
      pipeline.attachElements(video, maskCanvas, fgCanvas);
      return () => {
        pipeline.detachElements();
      };
    }
  }, [videoMeta]);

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

  const updateConfigField = <K extends keyof MaskRefinementConfig>(
    key: K,
    value: MaskRefinementConfig[K]
  ) => {
    setConfig((prev) => {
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
            Billboard — Phase 1
          </span>
          <span className="text-xs text-zinc-400">Local Video &amp; Person Segmentation</span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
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
            Backend: {backend}
          </span>
          <span data-testid="fps-badge" className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800">
            {metrics.processingFps} FPS
          </span>
          <span data-testid="latency-badge" className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800">
            {metrics.inferenceLatencyMs.toFixed(1)} ms
          </span>
          <span className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
            Dropped: {metrics.droppedFrames}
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

      {/* Main Content */}
      <main className="flex-1 p-6 flex flex-col gap-6">
        {/* Importer */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border border-dashed rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
            isDragging
              ? 'border-sky-500 bg-sky-950/20'
              : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-700'
          }`}
        >
          <div className="flex flex-col gap-1">
            <div className="text-sm font-medium text-zinc-200">
              {videoMeta ? videoMeta.name : 'Import local talking-head video'}
            </div>
            <div className="text-xs text-zinc-400">
              {videoMeta
                ? `${videoMeta.width}×${videoMeta.height} (${videoMeta.orientation}) • ${formatTime(
                    videoMeta.durationSec
                  )} • ${formatBytes(videoMeta.sizeBytes)} • Local Object URL`
                : 'Drag & drop MP4, WebM, or MOV here, or select a file. 100% local processing.'}
            </div>
          </div>

          <div className="flex items-center gap-2">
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

        {/* 3 Previews */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
          {/* 1. Original Video */}
          <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <div className="px-3 py-2 border-b border-zinc-800 text-xs font-medium text-zinc-300 flex justify-between">
              <span>1. Original Video</span>
              <span className="text-zinc-500 font-mono">
                {videoMeta ? `${videoMeta.width}×${videoMeta.height}` : '—'}
              </span>
            </div>
            <div className="flex-1 min-h-[280px] flex items-center justify-center bg-black p-2">
              {videoMeta ? (
                <video
                  ref={videoRef}
                  src={videoMeta.objectUrl}
                  playsInline
                  muted
                  onLoadedData={() => {
                    void pipelineRef.current?.processCurrentFrame();
                  }}
                  className="max-h-[460px] max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-600">No video loaded</span>
              )}
            </div>
          </div>

          {/* 2. Segmentation Mask */}
          <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <div className="px-3 py-2 border-b border-zinc-800 text-xs font-medium text-zinc-300 flex justify-between">
              <span>2. Person Mask</span>
              <span className="text-zinc-500 font-mono">
                {labels.length > 0 ? labels.join(', ') : 'alpha'}
              </span>
            </div>
            <div className="flex-1 min-h-[280px] flex items-center justify-center bg-black p-2">
              <canvas
                ref={maskCanvasRef}
                data-testid="mask-canvas"
                className="max-h-[460px] max-w-full object-contain"
              />
            </div>
          </div>

          {/* 3. Isolated Foreground Person */}
          <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <div className="px-3 py-2 border-b border-zinc-800 text-xs font-medium text-zinc-300 flex justify-between">
              <span>3. Isolated Foreground</span>
              <span className="text-zinc-500 font-mono">RGBA</span>
            </div>
            <div
              className="flex-1 min-h-[280px] flex items-center justify-center p-2"
              style={{
                backgroundColor: '#18181b',
                backgroundImage:
                  'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <canvas
                ref={foregroundCanvasRef}
                data-testid="foreground-canvas"
                className="max-h-[460px] max-w-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Playback + Refinement Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Playback Controls */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 flex flex-col gap-3">
            <div className="text-xs font-medium text-zinc-300">Playback</div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!videoMeta}
                onClick={() => void pipelineRef.current?.playback.togglePlay()}
                className="px-3 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-medium"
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
                className="px-3 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-medium"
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
                const t = parseFloat(e.target.value);
                pipelineRef.current?.resetProcessing();
                pipelineRef.current?.playback.seek(t);
              }}
              className="w-full accent-zinc-200"
            />
          </div>

          {/* Mask Refinement Controls */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Confidence Threshold</span>
                <span className="font-mono text-zinc-400">
                  {config.confidenceThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={config.confidenceThreshold}
                onChange={(e) =>
                  updateConfigField('confidenceThreshold', parseFloat(e.target.value))
                }
                className="accent-zinc-200"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Edge Feathering</span>
                <span className="font-mono text-zinc-400">{config.featherRadius} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={config.featherRadius}
                onChange={(e) => updateConfigField('featherRadius', parseInt(e.target.value, 10))}
                className="accent-zinc-200"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Temporal Smoothing</span>
                <span className="font-mono text-zinc-400">
                  {config.temporalSmoothing.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.05}
                value={config.temporalSmoothing}
                onChange={(e) =>
                  updateConfigField('temporalSmoothing', parseFloat(e.target.value))
                }
                className="accent-zinc-200"
              />
            </label>
          </div>
        </div>
      </main>
    </div>
  );
}
