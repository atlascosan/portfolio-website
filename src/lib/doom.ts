/**
 * The page side of the Doom port: keyboard mapping, sound playback and
 * pixel conversion. The engine itself (doom/platform/*.c) calls into these
 * through the Emscripten module.
 */

// Key codes from doomgeneric's doomkeys.h.
export const DOOM_KEYS = {
  right: 0xae, left: 0xac, up: 0xad, down: 0xaf,
  strafeLeft: 0xa0, strafeRight: 0xa1, use: 0xa2, fire: 0xa3,
  escape: 27, enter: 13, tab: 9, backspace: 0x7f, pause: 0xff,
  equals: 0x3d, minus: 0x2d, shift: 0x80 + 0x36, alt: 0x80 + 0x38,
} as const;

const F_KEYS: Record<string, number> = {
  F1: 0x80 + 0x3b, F2: 0x80 + 0x3c, F3: 0x80 + 0x3d, F4: 0x80 + 0x3e, F5: 0x80 + 0x3f, F6: 0x80 + 0x40,
  F7: 0x80 + 0x41, F8: 0x80 + 0x42, F9: 0x80 + 0x43, F10: 0x80 + 0x44, F11: 0x80 + 0x57, F12: 0x80 + 0x58,
};

/** Physical keys, so WASD works on any keyboard layout. */
const BY_CODE: Record<string, number> = {
  ArrowUp: DOOM_KEYS.up, KeyW: DOOM_KEYS.up,
  ArrowDown: DOOM_KEYS.down, KeyS: DOOM_KEYS.down,
  ArrowLeft: DOOM_KEYS.left, ArrowRight: DOOM_KEYS.right,
  KeyA: DOOM_KEYS.strafeLeft, KeyD: DOOM_KEYS.strafeRight,
  ControlLeft: DOOM_KEYS.fire, ControlRight: DOOM_KEYS.fire, KeyF: DOOM_KEYS.fire,
  Space: DOOM_KEYS.use, KeyE: DOOM_KEYS.use,
  ShiftLeft: DOOM_KEYS.shift, ShiftRight: DOOM_KEYS.shift,
  AltLeft: DOOM_KEYS.alt, AltRight: DOOM_KEYS.alt,
  Escape: DOOM_KEYS.escape, Enter: DOOM_KEYS.enter, NumpadEnter: DOOM_KEYS.enter,
  Tab: DOOM_KEYS.tab, Backspace: DOOM_KEYS.backspace, Pause: DOOM_KEYS.pause,
  Minus: DOOM_KEYS.minus, Equal: DOOM_KEYS.equals, NumpadSubtract: DOOM_KEYS.minus, NumpadAdd: DOOM_KEYS.equals,
  ...F_KEYS,
};

/** The Doom key for a browser key event, or null if the game has no use for it. */
export function doomKey(code: string, key: string): number | null {
  if (code in BY_CODE) return BY_CODE[code];
  if (/^Digit[0-9]$/.test(code)) return code.charCodeAt(5);
  // Other letters reach the game as themselves: menus ask "y/n", and save slots take names.
  if (/^Key[A-Z]$/.test(code)) return code.toLowerCase().charCodeAt(3);
  if (key.length === 1 && key.charCodeAt(0) < 128) return key.toLowerCase().charCodeAt(0);
  return null;
}

/**
 * Convert the engine's 0x00RRGGBB pixels into canvas RGBA (little-endian
 * 0xAABBGGRR words), opaque.
 */
export function convertPixels(source: Uint32Array, target: Uint32Array) {
  for (let i = 0; i < source.length; i += 1) {
    const p = source[i];
    target[i] = 0xff000000 | ((p & 0xff) << 16) | (p & 0xff00) | ((p >>> 16) & 0xff);
  }
}

/** Doom's 0–127 volume and 0–254 stereo separation, as Web Audio gain and pan. */
export function mixFor(volume: number, separation: number): { gain: number; pan: number } {
  const gain = Math.max(0, Math.min(127, volume)) / 127 * 0.6;
  const pan = Math.max(-1, Math.min(1, (separation - 127) / 127));
  return { gain, pan };
}

type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode };

/**
 * Sound effects for the engine. Each 8-bit sample lump becomes an AudioBuffer
 * the first time it plays; channels map one-to-one onto Doom's own.
 */
export class DoomAudio {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private readonly buffers = new Map<number, AudioBuffer>();
  private readonly voices = new Map<number, Voice>();
  private muted = false;

  /** Must run inside a click or key press, or browsers keep audio suspended. */
  resume() {
    if (!this.context) {
      const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) return;
      this.context = new Constructor();
      this.output = this.context.createGain();
      this.output.gain.value = this.muted ? 0 : 1;
      this.output.connect(this.context.destination);
    }
    void this.context.resume().catch(() => {});
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.output) this.output.gain.value = muted ? 0 : 1;
  }

  start(channel: number, samples: Uint8Array, rate: number, volume: number, separation: number, lump: number) {
    const context = this.context;
    if (!context || !this.output || !samples.length) return;
    let buffer = this.buffers.get(lump);
    if (!buffer) {
      buffer = context.createBuffer(1, samples.length, Math.max(3000, rate));
      const data = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) data[i] = (samples[i] - 128) / 128;
      this.buffers.set(lump, buffer);
    }
    this.stop(channel);
    const source = context.createBufferSource();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    const mix = mixFor(volume, separation);
    source.buffer = buffer;
    gain.gain.value = mix.gain;
    pan.pan.value = mix.pan;
    source.connect(gain).connect(pan).connect(this.output);
    const voice = { source, gain, pan };
    source.onended = () => {
      if (this.voices.get(channel) === voice) this.voices.delete(channel);
    };
    this.voices.set(channel, voice);
    source.start();
  }

  stop(channel: number) {
    const voice = this.voices.get(channel);
    if (!voice) return;
    this.voices.delete(channel);
    try {
      voice.source.stop();
    } catch {
      // Already finished.
    }
  }

  playing(channel: number): boolean {
    return this.voices.has(channel);
  }

  update(channel: number, volume: number, separation: number) {
    const voice = this.voices.get(channel);
    if (!voice) return;
    const mix = mixFor(volume, separation);
    voice.gain.gain.value = mix.gain;
    voice.pan.pan.value = mix.pan;
  }

  dispose() {
    for (const channel of [...this.voices.keys()]) this.stop(channel);
    void this.context?.close().catch(() => {});
    this.context = null;
  }
}

/** Read a response body with progress, then gunzip it if it is still compressed. */
export async function download(url: string, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status})`);
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (total) onProgress(Math.min(1, received / total));
  }
  let bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  // Some servers decompress .gz for us; only gunzip if the gzip magic is still there.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  onProgress(1);
  return bytes;
}
