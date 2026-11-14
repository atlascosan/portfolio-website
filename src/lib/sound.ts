/**
 * Interface sounds, synthesised in the browser.
 *
 * Nothing here is a recording: every cue is a handful of oscillators and
 * envelopes written for this desktop, so the site ships no audio files and
 * borrows no one else's sound design. The audio graph is created lazily, on
 * the first cue after the visitor switches sound on.
 */

export type Cue =
  | 'startup' | 'shutdown' | 'logon' | 'open' | 'close' | 'minimize' | 'restore' | 'maximize'
  | 'click' | 'menu' | 'balloon' | 'error' | 'send' | 'nudge' | 'win' | 'boom' | 'reveal' | 'flag' | 'key'
  | 'card' | 'deal' | 'move' | 'capture' | 'check' | 'message' | 'online';

type Voice = {
  /** Frequency in Hz; a pair glides from the first value to the second. */
  frequency: number | [number, number];
  /** Seconds after the cue starts. */
  at?: number;
  duration: number;
  gain?: number;
  wave?: OscillatorType;
  attack?: number;
};

type Noise = { at?: number; duration: number; gain?: number; filter: number; sweepTo?: number; q?: number };

type Recipe = { voices?: Voice[]; noise?: Noise[]; echo?: number };

// Equal-tempered pitches used below.
const D4 = 293.66, A4 = 440, B4 = 493.88, D5 = 587.33, E5 = 659.25, Fs5 = 739.99, A5 = 880, B5 = 987.77, D6 = 1174.66, E6 = 1318.51;

const RECIPES: Record<Cue, Recipe> = {
  // A rising D-major-nine arpeggio that settles into a soft chord.
  startup: {
    echo: 0.34,
    voices: [
      { frequency: D4, at: 0, duration: 2.6, gain: 0.16, wave: 'sine', attack: 0.5 },
      { frequency: A4, at: 0.1, duration: 2.5, gain: 0.12, wave: 'sine', attack: 0.5 },
      { frequency: D5, at: 0.05, duration: 0.9, gain: 0.22, wave: 'triangle' },
      { frequency: Fs5, at: 0.27, duration: 0.9, gain: 0.2, wave: 'triangle' },
      { frequency: A5, at: 0.49, duration: 1.0, gain: 0.2, wave: 'triangle' },
      { frequency: E6, at: 0.74, duration: 1.7, gain: 0.17, wave: 'sine' },
      { frequency: D6, at: 1.12, duration: 2.0, gain: 0.15, wave: 'sine', attack: 0.05 },
      { frequency: Fs5, at: 1.12, duration: 1.9, gain: 0.1, wave: 'sine', attack: 0.2 },
    ],
  },
  shutdown: {
    echo: 0.3,
    voices: [
      { frequency: A5, at: 0, duration: 0.7, gain: 0.2, wave: 'triangle' },
      { frequency: Fs5, at: 0.2, duration: 0.7, gain: 0.2, wave: 'triangle' },
      { frequency: D5, at: 0.4, duration: 0.9, gain: 0.2, wave: 'triangle' },
      { frequency: A4, at: 0.62, duration: 1.6, gain: 0.18, wave: 'sine', attack: 0.05 },
      { frequency: D4, at: 0.62, duration: 1.8, gain: 0.16, wave: 'sine', attack: 0.2 },
    ],
  },
  logon: {
    echo: 0.25,
    voices: [
      { frequency: A4, at: 0, duration: 0.5, gain: 0.18, wave: 'triangle' },
      { frequency: E5, at: 0.12, duration: 0.6, gain: 0.18, wave: 'triangle' },
      { frequency: A5, at: 0.26, duration: 1.1, gain: 0.16, wave: 'sine' },
    ],
  },
  open: { voices: [{ frequency: [520, 780], duration: 0.11, gain: 0.12, wave: 'sine' }] },
  close: { voices: [{ frequency: [700, 420], duration: 0.11, gain: 0.11, wave: 'sine' }] },
  minimize: { voices: [{ frequency: [640, 300], duration: 0.16, gain: 0.1, wave: 'sine' }] },
  restore: { voices: [{ frequency: [300, 640], duration: 0.16, gain: 0.1, wave: 'sine' }] },
  maximize: { voices: [{ frequency: [440, 660], duration: 0.09, gain: 0.1, wave: 'triangle' }] },
  click: { noise: [{ duration: 0.03, gain: 0.2, filter: 2600, q: 1.4 }] },
  menu: { noise: [{ duration: 0.045, gain: 0.16, filter: 1700, q: 1 }], voices: [{ frequency: 420, duration: 0.05, gain: 0.05, wave: 'sine' }] },
  key: { noise: [{ duration: 0.022, gain: 0.1, filter: 3400, q: 2 }] },
  balloon: {
    echo: 0.18,
    voices: [
      { frequency: B5, at: 0, duration: 0.22, gain: 0.13, wave: 'sine' },
      { frequency: E6, at: 0.09, duration: 0.5, gain: 0.12, wave: 'sine' },
    ],
  },
  error: {
    voices: [
      { frequency: 196, at: 0, duration: 0.3, gain: 0.2, wave: 'triangle' },
      { frequency: 185, at: 0, duration: 0.3, gain: 0.14, wave: 'sine' },
    ],
  },
  send: {
    echo: 0.2,
    voices: [
      { frequency: E5, at: 0, duration: 0.14, gain: 0.15, wave: 'triangle' },
      { frequency: A5, at: 0.09, duration: 0.14, gain: 0.15, wave: 'triangle' },
      { frequency: E6, at: 0.18, duration: 0.5, gain: 0.13, wave: 'sine' },
    ],
  },
  nudge: {
    voices: [
      { frequency: [150, 95], at: 0, duration: 0.09, gain: 0.3, wave: 'square' },
      { frequency: [150, 95], at: 0.12, duration: 0.09, gain: 0.3, wave: 'square' },
      { frequency: [150, 90], at: 0.24, duration: 0.14, gain: 0.3, wave: 'square' },
    ],
  },
  win: {
    echo: 0.28,
    voices: [
      { frequency: D5, at: 0, duration: 0.18, gain: 0.17, wave: 'triangle' },
      { frequency: Fs5, at: 0.12, duration: 0.18, gain: 0.17, wave: 'triangle' },
      { frequency: A5, at: 0.24, duration: 0.18, gain: 0.17, wave: 'triangle' },
      { frequency: D6, at: 0.36, duration: 0.9, gain: 0.17, wave: 'sine' },
      { frequency: B4, at: 0.36, duration: 0.9, gain: 0.08, wave: 'sine' },
    ],
  },
  boom: {
    noise: [{ duration: 0.7, gain: 0.5, filter: 900, sweepTo: 70, q: 0.6 }],
    voices: [{ frequency: [110, 38], duration: 0.5, gain: 0.35, wave: 'sine' }],
  },
  reveal: { noise: [{ duration: 0.025, gain: 0.12, filter: 1900, q: 1.2 }] },
  flag: { voices: [{ frequency: [880, 990], duration: 0.06, gain: 0.08, wave: 'square' }] },
  // A card landing on felt: a soft, papery tap.
  card: { noise: [{ duration: 0.05, gain: 0.22, filter: 1300, sweepTo: 600, q: 0.8 }] },
  deal: { noise: [{ duration: 0.03, gain: 0.16, filter: 2400, q: 0.9 }, { at: 0.04, duration: 0.05, gain: 0.14, filter: 1500, sweepTo: 700, q: 0.8 }] },
  // Wood on wood for chess, and a heavier knock for a capture.
  move: { noise: [{ duration: 0.06, gain: 0.32, filter: 900, sweepTo: 420, q: 2.2 }], voices: [{ frequency: [240, 180], duration: 0.05, gain: 0.08, wave: 'sine' }] },
  capture: { noise: [{ duration: 0.09, gain: 0.42, filter: 700, sweepTo: 260, q: 2 }, { at: 0.05, duration: 0.06, gain: 0.2, filter: 1100, q: 2 }] },
  check: { voices: [{ frequency: B5, duration: 0.12, gain: 0.1, wave: 'triangle' }, { frequency: E6, at: 0.1, duration: 0.18, gain: 0.08, wave: 'triangle' }] },
  // Messenger: an incoming message, and a contact signing in.
  message: {
    echo: 0.2,
    voices: [
      { frequency: A5, duration: 0.12, gain: 0.13, wave: 'sine' },
      { frequency: E6, at: 0.11, duration: 0.3, gain: 0.12, wave: 'sine' },
    ],
  },
  online: {
    echo: 0.25,
    voices: [
      { frequency: E5, duration: 0.18, gain: 0.12, wave: 'triangle' },
      { frequency: A5, at: 0.14, duration: 0.18, gain: 0.12, wave: 'triangle' },
      { frequency: B5, at: 0.28, duration: 0.45, gain: 0.11, wave: 'sine' },
    ],
  },
};

class SoundEngine {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) void this.context?.suspend().catch(() => {});
  }

  /** Play a cue. Safe to call at any time; it is a no-op while sound is off. */
  play(cue: Cue) {
    if (!this.enabled) return;
    const context = this.ensureContext();
    if (!context) return;
    if (context.state === 'running') {
      this.schedule(cue);
      return;
    }
    // Browsers keep audio suspended until a gesture. A cue fired by that
    // gesture resumes within milliseconds; one requested long before it is
    // dropped rather than left to blare out later.
    const requested = performance.now();
    void context.resume().then(() => {
      if (performance.now() - requested < 300) this.schedule(cue);
    }).catch(() => {});
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Constructor) return null;
    try {
      const context = new Constructor();
      const output = context.createGain();
      output.gain.value = 0.55;
      // A gentle compressor keeps overlapping cues from clipping.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 6;
      output.connect(limiter).connect(context.destination);

      // One shared feedback delay gives the longer cues a little room.
      const send = context.createGain();
      const delay = context.createDelay(1);
      const feedback = context.createGain();
      const damping = context.createBiquadFilter();
      delay.delayTime.value = 0.19;
      feedback.gain.value = 0.34;
      damping.type = 'lowpass';
      damping.frequency.value = 2400;
      send.connect(delay).connect(damping).connect(feedback).connect(delay);
      damping.connect(output);

      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;

      this.context = context;
      this.output = output;
      this.echoSend = send;
      this.noiseBuffer = buffer;
      return context;
    } catch {
      return null;
    }
  }

  private schedule(cue: Cue) {
    const context = this.context;
    const output = this.output;
    if (!context || !output || !this.enabled) return;
    const recipe = RECIPES[cue];
    const start = context.currentTime + 0.01;

    const bus = context.createGain();
    bus.connect(output);
    if (recipe.echo && this.echoSend) {
      const wet = context.createGain();
      wet.gain.value = recipe.echo;
      bus.connect(wet).connect(this.echoSend);
    }

    for (const voice of recipe.voices ?? []) {
      const begin = start + (voice.at ?? 0);
      const end = begin + voice.duration;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = voice.wave ?? 'sine';
      if (Array.isArray(voice.frequency)) {
        oscillator.frequency.setValueAtTime(voice.frequency[0], begin);
        oscillator.frequency.exponentialRampToValueAtTime(voice.frequency[1], end);
      } else {
        oscillator.frequency.setValueAtTime(voice.frequency, begin);
      }
      const peak = voice.gain ?? 0.15;
      envelope.gain.setValueAtTime(0.0001, begin);
      envelope.gain.exponentialRampToValueAtTime(peak, begin + (voice.attack ?? 0.008));
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(envelope).connect(bus);
      oscillator.start(begin);
      oscillator.stop(end + 0.02);
    }

    for (const burst of recipe.noise ?? []) {
      if (!this.noiseBuffer) break;
      const begin = start + (burst.at ?? 0);
      const end = begin + burst.duration;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      source.buffer = this.noiseBuffer;
      filter.type = 'bandpass';
      filter.Q.value = burst.q ?? 1;
      filter.frequency.setValueAtTime(burst.filter, begin);
      if (burst.sweepTo) filter.frequency.exponentialRampToValueAtTime(burst.sweepTo, end);
      envelope.gain.setValueAtTime(burst.gain ?? 0.2, begin);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      source.connect(filter).connect(envelope).connect(bus);
      source.start(begin, Math.random() * 0.5);
      source.stop(end + 0.02);
    }
  }
}

/** The one engine shared by the whole desktop. */
export const sound = new SoundEngine();
