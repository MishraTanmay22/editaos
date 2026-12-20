import { TextRenderer } from '@/engine/typography/TextRenderer';
import { MaskProcessor } from '@/engine/segmentation/MaskProcessor';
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

export interface CompositeFrameInput {
  targetCanvas: HTMLCanvasElement;
  sourceFrame: ImageBitmap | HTMLVideoElement;
  sourceWidth: number;
  sourceHeight: number;
  maskData: Uint8ClampedArray | null;
  maskWidth: number;
  maskHeight: number;
  config: BillboardConfig;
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
  private backend: RenderingBackend = 'CANVAS2D';
  private glInitialized = false;

  public getBackend(): RenderingBackend {
    return this.backend;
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
   * Renders the full Billboard stack:
   * Default order: video (0) -> text (1) -> foreground (2)
   * Respects layer visibility, opacity, and zIndex (supports debug text-in-front).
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

    // 2. Draw text layers positioned BEHIND foreground (using cached typography canvas)
    const behindTexts = sortedLayers.filter(
      (l): l is TextLayerConfig => l.type === 'text' && l.zIndex <= fgZ && l.visible
    );
    for (const textLayer of behindTexts) {
      const cached = this.textRenderer.getCachedLayerCanvas(textLayer, width, height);
      baseCtx.drawImage(cached, 0, 0);
    }

    // 3. Composite foreground person above base (video + behind texts)
    const shouldCompositeFg =
      Boolean(fgLayer?.visible) &&
      (fgLayer?.opacity ?? 0) > 0 &&
      input.maskData !== null &&
      input.maskWidth > 0 &&
      input.maskHeight > 0;

    const frontTexts = sortedLayers.filter(
      (l): l is TextLayerConfig => l.type === 'text' && l.zIndex > fgZ && l.visible
    );

    const usedWebGL =
      frontTexts.length === 0 &&
      this.tryRenderWebGL2(
        input.targetCanvas,
        input.sourceFrame,
        baseCanvas,
        shouldCompositeFg ? input.maskData : null,
        input.maskWidth,
        input.maskHeight,
        fgLayer?.opacity ?? 1
      );

    if (!usedWebGL) {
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
        frontTexts
      );
    }

    return performance.now() - start;
  }

  public dispose(): void {
    this.textRenderer.dispose();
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
    this.baseCanvas = null;
    this.fgCanvas = null;
    this.glCanvas = null;
    this.glInitialized = false;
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
    frontTexts: TextLayerConfig[]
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

    // Debug: draw any text layers placed IN FRONT of foreground (cached)
    for (const textLayer of frontTexts) {
      const cached = this.textRenderer.getCachedLayerCanvas(textLayer, width, height);
      ctx.drawImage(cached, 0, 0);
    }
  }

  private tryRenderWebGL2(
    targetCanvas: HTMLCanvasElement,
    sourceFrame: ImageBitmap | HTMLVideoElement,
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
    if (!gl || !program || gl.isContextLost()) {
      return false;
    }

    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) {
      return false;
    }

    this.backend = 'WEBGL2';
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.useProgram(program);

    // Upload video texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceFrame);
    gl.uniform1i(gl.getUniformLocation(program, 'u_videoTex'), 0);

    // Upload base (video + behind text) texture
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.baseTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, baseCanvas);
    gl.uniform1i(gl.getUniformLocation(program, 'u_baseTex'), 1);

    // Upload mask texture (linear GPU interpolation for smooth upscaling!)
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    if (maskData && maskWidth > 0 && maskHeight > 0) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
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
      gl.uniform1i(gl.getUniformLocation(program, 'u_hasForeground'), 1);
    } else {
      gl.uniform1i(gl.getUniformLocation(program, 'u_hasForeground'), 0);
    }
    gl.uniform1i(gl.getUniformLocation(program, 'u_maskTex'), 2);
    gl.uniform1f(gl.getUniformLocation(program, 'u_foregroundOpacity'), fgOpacity);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Present WebGL2 output onto targetCanvas (which stays strictly 2D)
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

      const vs = this.compileShader(gl, gl.VERTEX_SHADER, BILLBOARD_VERTEX_SHADER);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, BILLBOARD_FRAGMENT_SHADER);
      if (!vs || !fs) return;

      const program = gl.createProgram();
      if (!program) return;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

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
