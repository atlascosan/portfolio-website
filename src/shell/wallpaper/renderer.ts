import { mixPalettes, type SkyPalette } from '../../lib/sky';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './bliss.glsl';

type GL = WebGLRenderingContext | WebGL2RenderingContext;

/** Never shade more than this many pixels per frame, however large the display. */
const MAX_PIXELS = 1_700_000;
const MIN_QUALITY = 0.45;
/** Clouds drift slowly, so idle frames are capped; pointer movement lifts the cap. */
const IDLE_FRAME_MS = 1000 / 30;
const SLOW_FRAME_MS = 24;

const UNIFORMS = [
  'uResolution', 'uTime', 'uPointer', 'uSkyTop', 'uSkyMid', 'uSkyHorizon', 'uCloudLit', 'uCloudShade',
  'uHillLit', 'uHillMid', 'uHillShade', 'uHaze', 'uGlow', 'uOrb', 'uGlowStrength', 'uStars',
] as const;
type UniformName = (typeof UNIFORMS)[number];

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Shader allocation failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${log}`);
  }
  return shader;
}

/**
 * Owns the WebGL context for the wallpaper: compiles the scene once, then
 * draws it on demand. It adapts its own resolution to hold a smooth frame
 * rate, eases between palettes, survives context loss and stops completely
 * while paused or while the tab is hidden.
 */
export class BlissRenderer {
  private gl: GL | null = null;
  private program: WebGLProgram | null = null;
  private locations = {} as Record<UniformName, WebGLUniformLocation | null>;
  private frame = 0;
  private running = false;
  private disposed = false;
  private animated = true;
  private quality = 1;
  private lastDraw = 0;
  private clock = 37; // Start mid-drift so the first frame is already composed.
  private slowFrames = 0;
  private sampledFrames = 0;
  private pointer = { x: 0, y: 0 };
  private pointerTarget = { x: 0, y: 0 };
  private palette: SkyPalette;
  private target: SkyPalette;
  private firstFrame = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    palette: SkyPalette,
    private readonly callbacks: { onFirstFrame: () => void; onFailure: () => void },
  ) {
    this.palette = palette;
    this.target = palette;
    canvas.addEventListener('webglcontextlost', this.handleLost);
    canvas.addEventListener('webglcontextrestored', this.handleRestored);
    document.addEventListener('visibilitychange', this.handleVisibility);
    try {
      this.setup();
    } catch {
      this.fail();
    }
  }

  /** Ease toward a new palette, or jump to it when `immediate` is set. */
  setPalette(palette: SkyPalette, immediate = false) {
    this.target = palette;
    if (immediate || !this.animated) this.palette = palette;
    this.requestFrame();
  }

  /** Normalised pointer position, −1 to 1 on both axes. */
  setPointer(x: number, y: number) {
    this.pointerTarget = { x, y };
    this.requestFrame();
  }

  /** With animation off the scene is still drawn, but only when something changes. */
  setAnimated(animated: boolean) {
    this.animated = animated;
    if (!animated) {
      this.palette = this.target;
      this.pointer = { x: 0, y: 0 };
      this.pointerTarget = { x: 0, y: 0 };
    }
    this.requestFrame();
  }

  setRunning(running: boolean) {
    this.running = running;
    if (running) this.requestFrame();
    else cancelAnimationFrame(this.frame);
  }

  resize() {
    if (!this.gl) return;
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const budget = Math.min(1, Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight * density * density)));
    const scale = density * budget * this.quality;
    const width = Math.max(2, Math.round(clientWidth * scale));
    const height = Math.max(2, Math.round(clientHeight * scale));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.gl.viewport(0, 0, width, height);
    }
    this.lastDraw = 0;
    this.requestFrame();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener('webglcontextlost', this.handleLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleRestored);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.gl && this.program) this.gl.deleteProgram(this.program);
    this.gl = null;
    this.program = null;
  }

  private setup() {
    const options: WebGLContextAttributes = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    const gl = (this.canvas.getContext('webgl2', options) ?? this.canvas.getContext('webgl', options)) as GL | null;
    if (!gl) throw new Error('WebGL is unavailable');
    const program = gl.createProgram();
    if (!program) throw new Error('Program allocation failed');
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Program link failed: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);

    // One oversized triangle covers the viewport without a diagonal seam.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    for (const name of UNIFORMS) this.locations[name] = gl.getUniformLocation(program, name);
    this.gl = gl;
    this.program = program;
    this.resize();
    // Paint the first frame now rather than waiting for an animation frame,
    // which a background tab may not grant for a long time.
    cancelAnimationFrame(this.frame);
    this.draw(performance.now());
  }

  private fail() {
    this.dispose();
    this.callbacks.onFailure();
  }

  private handleLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(this.frame);
    this.gl = null;
    this.program = null;
  };

  private handleRestored = () => {
    if (this.disposed) return;
    try {
      this.setup();
    } catch {
      this.fail();
    }
  };

  private handleVisibility = () => {
    if (!document.hidden) {
      this.lastDraw = 0;
      this.requestFrame();
    }
  };

  private requestFrame() {
    if (this.disposed || !this.gl) return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.draw);
  }

  private draw = (now: number) => {
    const gl = this.gl;
    if (!gl || this.disposed) return;
    // `lastDraw` is zeroed whenever the next frame must be drawn unconditionally.
    const forced = this.lastDraw === 0 || this.firstFrame;
    const elapsed = forced ? 16 : now - this.lastDraw;

    const settling = Math.abs(this.pointerTarget.x - this.pointer.x) + Math.abs(this.pointerTarget.y - this.pointer.y) > 0.002;
    const blending = this.palette !== this.target;
    const keepGoing = this.animated && this.running && !document.hidden;

    // Skip this refresh if nothing urgent changed since the last idle frame.
    if (keepGoing && !forced && !settling && !blending && elapsed < IDLE_FRAME_MS - 2) {
      this.frame = requestAnimationFrame(this.draw);
      return;
    }

    const delta = Math.min(elapsed, 100) / 1000;
    this.lastDraw = now;
    if (this.animated) {
      this.clock += delta;
      const ease = 1 - Math.exp(-delta * 5);
      this.pointer.x += (this.pointerTarget.x - this.pointer.x) * ease;
      this.pointer.y += (this.pointerTarget.y - this.pointer.y) * ease;
      if (blending) {
        this.palette = mixPalettes(this.palette, this.target, 1 - Math.exp(-delta * 2.4));
        if (Math.abs(this.palette.skyTop[2] - this.target.skyTop[2]) + Math.abs(this.palette.hillLit[1] - this.target.hillLit[1]) + Math.abs(this.palette.stars - this.target.stars) < 0.004) {
          this.palette = this.target;
        }
      }
    }

    const p = this.palette;
    const u = this.locations;
    gl.uniform2f(u.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, this.clock);
    gl.uniform2f(u.uPointer, this.pointer.x, this.pointer.y);
    gl.uniform3fv(u.uSkyTop, p.skyTop);
    gl.uniform3fv(u.uSkyMid, p.skyMid);
    gl.uniform3fv(u.uSkyHorizon, p.skyHorizon);
    gl.uniform3fv(u.uCloudLit, p.cloudLit);
    gl.uniform3fv(u.uCloudShade, p.cloudShade);
    gl.uniform3fv(u.uHillLit, p.hillLit);
    gl.uniform3fv(u.uHillMid, p.hillMid);
    gl.uniform3fv(u.uHillShade, p.hillShade);
    gl.uniform3fv(u.uHaze, p.haze);
    gl.uniform3fv(u.uGlow, p.glow);
    gl.uniform3f(u.uOrb, p.orbX, p.orbY, p.orbRadius);
    gl.uniform1f(u.uGlowStrength, p.glowStrength);
    gl.uniform1f(u.uStars, p.stars);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this.firstFrame) {
      this.firstFrame = false;
      this.callbacks.onFirstFrame();
    } else if (keepGoing) {
      this.measure(elapsed);
    }

    if (keepGoing || this.palette !== this.target) this.frame = requestAnimationFrame(this.draw);
  };

  /** Drop resolution one notch if the GPU keeps missing its frame budget. */
  private measure(elapsed: number) {
    this.sampledFrames += 1;
    // Idle frames are paced at ~33 ms on purpose; only count frames slower than that.
    if (elapsed > IDLE_FRAME_MS + SLOW_FRAME_MS) this.slowFrames += 1;
    if (this.sampledFrames < 45) return;
    if (this.slowFrames > 20 && this.quality > MIN_QUALITY) {
      this.quality = Math.max(MIN_QUALITY, this.quality * 0.8);
      this.resize();
    }
    this.sampledFrames = 0;
    this.slowFrames = 0;
  }
}
