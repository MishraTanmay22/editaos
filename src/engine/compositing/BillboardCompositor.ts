import { TextRenderer } from '@/engine/typography/TextRenderer';
import { MaskProcessor } from '@/engine/segmentation/MaskProcessor';
import { renderMotionGraphic } from '@/engine/motion/MotionPrimitives';
import {
  BILLBOARD_FRAGMENT_SHADER,
  BILLBOARD_VERTEX_SHADER,
} from './CompositingShader';
import {
  PREVIEW_QUALITY_SCALE,
  type BillboardConfig,
  type RenderingBackend,
  type TextLayerConfig,
} from '@/types/billboard';
import type { MotionGraphicLayer } from '@/types/phase4';
import type { PropertyLockKey } from '@/types/phase3';
import type { AnimationTrack } from '@/types/phase4';
import { evaluateKeyframeTracks } from '@/engine/animation/KeyframeEvaluator';

export interface CompositeFrameInput {
  targetCanvas: HTMLCanvasElement;
  sourceFrame: ImageBitmap | HTMLVideoElement;
  sourceWidth: number;
  sourceHeight: number;
  maskData: Uint8ClampedArray | null;
  maskWidth: number;
  maskHeight: number;
  config: BillboardConfig;
  graphicLayers?: MotionGraphicLayer[];
  animationTracks?: AnimationTrack[];
  propertyLocks?: Record<string, PropertyLockKey[]>;
  timestampSec?: number;
  onFontLoaded?: () => void;
}

interface TextureSize {
  width: number;
  height: number;
}

export class BillboardCompositor {
  private textRenderer = new TextRenderer();
  private maskProcessor = new MaskProcessor();
  private baseCanvas: HTMLCanvasElement | null = null;
  private fgCanvas: HTMLCanvasElement | null = null;
  private glCanvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private glProgram: WebGLProgram | null = null;
  private videoTex: WebGLTexture | null = null;
  private baseTex: WebGLTexture | null = null;
  private maskTex: WebGLTexture | null = null;
  private videoTexSize: TextureSize = { width: 0, height: 0 };
  private baseTexSize: TextureSize = { width: 0, height: 0 };
  private maskTexSize: TextureSize = { width: 0, height: 0 };
  private uniforms: {
    videoTex: WebGLUniformLocation | null;
    baseTex: WebGLUniformLocation | null;
    maskTex: WebGLUniformLocation | null;
    hasForeground: WebGLUniformLocation | null;
    foregroundOpacity: WebGLUniformLocation | null;
  } | null = null;
  private backend: RenderingBackend = 'CANVAS2D';
  private glInitialized = false;
  private contextLostHandler: ((e: Event) => void) | null = null;
  private contextRestoredHandler: (() => void) | null = null;

  public getBackend(): RenderingBackend {
    return this.backend;
  }

  public getTextCacheSize(): number {
    return this.textRenderer.getCacheSize();
  }

  public computeRenderDimensions(
    sourceWidth: number,
    sourceHeight: number,
    resolutionMode: BillboardConfig['canvas']['resolutionMode']
  ): { width: number; height: number } {
    const scale = PREVIEW_QUALITY_SCALE[resolutionMode] ?? 1.0;
    return {
      width: Math.max(1, Math.round(sourceWidth * scale)),
      height: Math.max(1, Math.round(sourceHeight * scale)),
    };
  }

  /**
   * Renders the full Billboard stack onto targetCanvas (strictly 2D presentation surface).
   * WebGL2 runs on an internal offscreen glCanvas and presents via drawImage, ensuring
   * seamless switching between WEBGL2 and CANVAS2D without context-type conflicts.
   */
  public render(input: CompositeFrameInput): number {
    const start = performance.now();
    const { width, height } = this.computeRenderDimensions(
      input.sourceWidth,
      input.sourceHeight,
      input.config.canvas.resolutionMode
    );

    if (input.targetCanvas.width !== width || input.targetCanvas.height !== height) {
      input.targetCanvas.width = width;
      input.targetCanvas.height = height;
    }

    const baseCanvas = this.ensureCanvas('base', width, height);
    const baseCtx = baseCanvas.getContext('2d');
    if (!baseCtx) return 0;

    baseCtx.clearRect(0, 0, width, height);

    const sortedLayers = [...input.config.layers].sort((a, b) => a.zIndex - b.zIndex);
    const videoLayer = sortedLayers.find((l) => l.type === 'video');
    const fgLayer = sortedLayers.find((l) => l.type === 'foreground');
    const fgZ = fgLayer ? fgLayer.zIndex : 2;

    // 1. Draw background video
    if (videoLayer && videoLayer.visible && videoLayer.opacity > 0) {
      baseCtx.save();
      baseCtx.globalAlpha = videoLayer.opacity;
      baseCtx.drawImage(input.sourceFrame, 0, 0, width, height);
      baseCtx.restore();
    }

    const ts = input.timestampSec ?? 0;
    const allTracks = input.animationTracks ?? [];
    const resolveLayerWithKeyframes = (layer: TextLayerConfig): TextLayerConfig => {
      if (allTracks.length === 0) return layer;
      const overrides = evaluateKeyframeTracks(allTracks, layer.id, ts);
      if (
        overrides.x === undefined &&
        overrides.y === undefined &&
        overrides.scale === undefined &&
        overrides.rotation === undefined &&
        overrides.opacity === undefined
      ) {
        return layer;
      }
      const locked = new Set(input.propertyLocks?.[layer.id] ?? []);
      const posLocked = locked.has('position');
      return {
        ...layer,
        position: {
          x: !posLocked && overrides.x !== undefined ? overrides.x : layer.position.x,
          y: !posLocked && overrides.y !== undefined ? overrides.y : layer.position.y,
        },
        scale: overrides.scale !== undefined ? overrides.scale : layer.scale,
        rotation: !locked.has('rotation') && overrides.rotation !== undefined ? overrides.rotation : layer.rotation,
        opacity: overrides.opacity !== undefined ? Math.max(0, Math.min(1, overrides.opacity)) : layer.opacity,
      };
    };

    const allGraphics = input.graphicLayers ?? [];
    const behindItems: Array<{ z: number; kind: 'gfx' | 'txt'; gfx?: MotionGraphicLayer; txt?: TextLayerConfig }> = [
      ...allGraphics.filter((g) => g.visible && g.zIndex <= fgZ).map((gfx) => ({ z: gfx.zIndex, kind: 'gfx' as const, gfx })),
      ...sortedLayers
        .filter((l): l is TextLayerConfig => l.type === 'text' && l.zIndex <= fgZ && l.visible)
        .map((txt) => ({ z: txt.zIndex, kind: 'txt' as const, txt })),
    ].sort((a, b) => a.z - b.z);

    // 1.5 & 2. Draw behind graphics and text layers in unified zIndex order
    for (const item of behindItems) {
      if (item.kind === 'gfx' && item.gfx) {
        renderMotionGraphic(baseCtx, item.gfx, width, height, ts);
      } else if (item.kind === 'txt' && item.txt) {
        const cached = this.textRenderer.getCachedLayerCanvas(
          resolveLayerWithKeyframes(item.txt),
          width,
          height,
          input.onFontLoaded,
          ts
        );
        baseCtx.drawImage(cached, 0, 0);
      }
    }

    // 3. Composite foreground person above base (video + behind texts/graphics)
    const shouldCompositeFg =
      Boolean(fgLayer?.visible) &&
      (fgLayer?.opacity ?? 0) > 0 &&
      input.maskData !== null &&
      input.maskWidth > 0 &&
      input.maskHeight > 0;

    const frontTexts = sortedLayers
      .filter((l): l is TextLayerConfig => l.type === 'text' && l.zIndex > fgZ && l.visible)
      .map(resolveLayerWithKeyframes);

    const frontGraphics = allGraphics.filter((g) => g.visible && g.zIndex > fgZ);

    const usedWebGL = this.tryRenderWebGL2(
      input.targetCanvas,
      input.sourceFrame,
      input.sourceWidth,
      input.sourceHeight,
      baseCanvas,
      shouldCompositeFg ? input.maskData : null,
      input.maskWidth,
      input.maskHeight,
      fgLayer?.opacity ?? 1
    );

    if (usedWebGL) {
      // Composite any front-of-subject graphics and text in unified zIndex order
      const frontItems = [
        ...frontGraphics.map((gfx) => ({ z: gfx.zIndex, kind: 'gfx' as const, gfx })),
        ...frontTexts.map((txt) => ({ z: txt.zIndex, kind: 'txt' as const, txt })),
      ].sort((a, b) => a.z - b.z);
      if (frontItems.length > 0) {
        const ctx = input.targetCanvas.getContext('2d');
        if (ctx) {
          for (const item of frontItems) {
            if (item.kind === 'gfx') {
              renderMotionGraphic(ctx, item.gfx, width, height, ts);
            } else {
              const cached = this.textRenderer.getCachedLayerCanvas(
                item.txt,
                width,
                height,
                input.onFontLoaded,
                ts
              );
              ctx.drawImage(cached, 0, 0);
            }
          }
        }
      }
    } else {
      this.backend = 'CANVAS2D';
      this.renderCanvas2D(
        input.targetCanvas,
        input.sourceFrame,
        baseCanvas,
        shouldCompositeFg ? input.maskData : null,
        input.maskWidth,
        input.maskHeight,
        width,
        height,
        fgLayer?.opacity ?? 1,
        frontTexts,
        input.onFontLoaded,
        ts,
        frontGraphics
      );
    }

    return performance.now() - start;
  }

  public dispose(): void {
    this.textRenderer.dispose();
    if (this.glCanvas) {
      if (this.contextLostHandler) {
        this.glCanvas.removeEventListener('webglcontextlost', this.contextLostHandler);
      }
      if (this.contextRestoredHandler) {
        this.glCanvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
      }
    }
    this.disposeGlResources();
    this.baseCanvas = null;
    this.fgCanvas = null;
    this.glCanvas = null;
    this.glInitialized = false;
  }

  private disposeGlResources(): void {
    if (this.gl) {
      if (this.videoTex) this.gl.deleteTexture(this.videoTex);
      if (this.baseTex) this.gl.deleteTexture(this.baseTex);
      if (this.maskTex) this.gl.deleteTexture(this.maskTex);
      if (this.glProgram) this.gl.deleteProgram(this.glProgram);
    }
    this.gl = null;
    this.glProgram = null;
    this.videoTex = null;
    this.baseTex = null;
    this.maskTex = null;
    this.uniforms = null;
    this.videoTexSize = { width: 0, height: 0 };
    this.baseTexSize = { width: 0, height: 0 };
    this.maskTexSize = { width: 0, height: 0 };
  }

  private ensureCanvas(kind: 'base' | 'fg' | 'gl', width: number, height: number): HTMLCanvasElement {
    let canvas =
      kind === 'base' ? this.baseCanvas : kind === 'fg' ? this.fgCanvas : this.glCanvas;
    if (!canvas) {
      canvas = document.createElement('canvas');
      if (kind === 'base') this.baseCanvas = canvas;
      else if (kind === 'fg') this.fgCanvas = canvas;
      else this.glCanvas = canvas;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return canvas;
  }

  private renderCanvas2D(
    targetCanvas: HTMLCanvasElement,
    sourceFrame: ImageBitmap | HTMLVideoElement,
    baseCanvas: HTMLCanvasElement,
    maskData: Uint8ClampedArray | null,
    maskWidth: number,
    maskHeight: number,
    width: number,
    height: number,
    fgOpacity: number,
    frontTexts: TextLayerConfig[],
    onFontLoaded?: () => void,
    timestampSec = 0,
    frontGraphics: MotionGraphicLayer[] = []
  ): void {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(baseCanvas, 0, 0, width, height);

    if (maskData && maskWidth > 0 && maskHeight > 0 && fgOpacity > 0) {
      const fgCanvas = this.ensureCanvas('fg', width, height);
      const fgCtx = fgCanvas.getContext('2d', { willReadFrequently: true });
      if (fgCtx) {
        fgCtx.clearRect(0, 0, width, height);
        fgCtx.drawImage(sourceFrame, 0, 0, width, height);

        const resizedMask = this.maskProcessor.resizeMask(
          maskData,
          maskWidth,
          maskHeight,
          width,
          height
        );

        const frameData = fgCtx.getImageData(0, 0, width, height);
        const pixels = frameData.data;
        const len = width * height;
        for (let i = 0; i < len; i++) {
          pixels[i * 4 + 3] = Math.round(resizedMask[i] * fgOpacity);
        }
        fgCtx.putImageData(frameData, 0, 0);
        ctx.drawImage(fgCanvas, 0, 0, width, height);
      }
    }

    for (const g of frontGraphics) {
      renderMotionGraphic(ctx, g, width, height, timestampSec);
    }

    for (const textLayer of frontTexts) {
      const cached = this.textRenderer.getCachedLayerCanvas(
        textLayer,
        width,
        height,
        onFontLoaded,
        timestampSec
      );
      ctx.drawImage(cached, 0, 0);
    }
  }

  private tryRenderWebGL2(
    targetCanvas: HTMLCanvasElement,
    sourceFrame: ImageBitmap | HTMLVideoElement,
    sourceWidth: number,
    sourceHeight: number,
    baseCanvas: HTMLCanvasElement,
    maskData: Uint8ClampedArray | null,
    maskWidth: number,
    maskHeight: number,
    fgOpacity: number
  ): boolean {
    const glCanvas = this.ensureCanvas('gl', targetCanvas.width, targetCanvas.height);
    if (!this.glInitialized) {
      this.initWebGL2(glCanvas);
    }

    const gl = this.gl;
    const program = this.glProgram;
    const uniforms = this.uniforms;
    if (!gl || !program || !uniforms || gl.isContextLost()) {
      return false;
    }

    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) {
      return false;
    }

    this.backend = 'WEBGL2';
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.useProgram(program);

    // Upload video texture (use texSubImage2D when dimensions match)
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    if (this.videoTexSize.width === sourceWidth && this.videoTexSize.height === sourceHeight) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sourceFrame);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceFrame);
      this.videoTexSize = { width: sourceWidth, height: sourceHeight };
    }
    gl.uniform1i(uniforms.videoTex, 0);

    // Upload base (video + behind text) texture
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.baseTex);
    if (this.baseTexSize.width === baseCanvas.width && this.baseTexSize.height === baseCanvas.height) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, baseCanvas);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, baseCanvas);
      this.baseTexSize = { width: baseCanvas.width, height: baseCanvas.height };
    }
    gl.uniform1i(uniforms.baseTex, 1);

    // Upload mask texture with GPU linear interpolation
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    if (maskData && maskWidth > 0 && maskHeight > 0) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (this.maskTexSize.width === maskWidth && this.maskTexSize.height === maskHeight) {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          maskWidth,
          maskHeight,
          gl.RED,
          gl.UNSIGNED_BYTE,
          maskData
        );
      } else {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          maskWidth,
          maskHeight,
          0,
          gl.RED,
          gl.UNSIGNED_BYTE,
          maskData
        );
        this.maskTexSize = { width: maskWidth, height: maskHeight };
      }
      gl.uniform1i(uniforms.hasForeground, 1);
    } else {
      gl.uniform1i(uniforms.hasForeground, 0);
    }
    gl.uniform1i(uniforms.maskTex, 2);
    gl.uniform1f(uniforms.foregroundOpacity, fgOpacity);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Present WebGL2 output onto strictly-2D targetCanvas
    targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    targetCtx.drawImage(glCanvas, 0, 0);
    return true;
  }

  private initWebGL2(canvas: HTMLCanvasElement): void {
    this.glInitialized = true;
    try {
      const gl = canvas.getContext('webgl2', { premultipliedAlpha: false, alpha: true });
      if (!gl) {
        this.gl = null;
        return;
      }

      this.contextLostHandler = (e: Event) => {
        e.preventDefault();
        this.disposeGlResources();
      };
      this.contextRestoredHandler = () => {
        this.glInitialized = false;
      };
      canvas.addEventListener('webglcontextlost', this.contextLostHandler);
      canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);

      const vs = this.compileShader(gl, gl.VERTEX_SHADER, BILLBOARD_VERTEX_SHADER);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, BILLBOARD_FRAGMENT_SHADER);
      if (!vs || !fs) return;

      const program = gl.createProgram();
      if (!program) return;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return;
      }

      const quad = new Float32Array([
        -1, -1, 0, 1,
         1, -1, 1, 1,
        -1,  1, 0, 0,
         1,  1, 1, 0,
      ]);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(program, 'a_position');
      const uvLoc = gl.getAttribLocation(program, 'a_texCoord');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(uvLoc);
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);

      this.videoTex = this.createTexture(gl);
      this.baseTex = this.createTexture(gl);
      this.maskTex = this.createTexture(gl);
      this.uniforms = {
        videoTex: gl.getUniformLocation(program, 'u_videoTex'),
        baseTex: gl.getUniformLocation(program, 'u_baseTex'),
        maskTex: gl.getUniformLocation(program, 'u_maskTex'),
        hasForeground: gl.getUniformLocation(program, 'u_hasForeground'),
        foregroundOpacity: gl.getUniformLocation(program, 'u_foregroundOpacity'),
      };
      this.gl = gl;
      this.glProgram = program;
    } catch {
      this.gl = null;
    }
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private createTexture(gl: WebGL2RenderingContext): WebGLTexture | null {
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }
}
