/**
 * Time-of-day lighting for the live Bliss wallpaper.
 *
 * The shader itself knows nothing about clocks: it receives one `SkyPalette`
 * of colours and light positions. This module turns an hour of the day into
 * that palette by blending between hand-tuned keyframes, so the lighting can
 * be unit-tested without a GPU.
 */

export type Rgb = readonly [number, number, number];

export type SkyPalette = {
  skyTop: Rgb;
  skyMid: Rgb;
  skyHorizon: Rgb;
  cloudLit: Rgb;
  cloudShade: Rgb;
  hillLit: Rgb;
  hillMid: Rgb;
  hillShade: Rgb;
  haze: Rgb;
  /** Colour of the sun or moon and of the glow around it. */
  glow: Rgb;
  /** Scene position of the sun or moon: x across, y up, both 0–1. */
  orbX: number;
  orbY: number;
  /** Disc radius as a fraction of the viewport height; 0 hides the disc. */
  orbRadius: number;
  /** Strength of the glow around the disc, 0–1. */
  glowStrength: number;
  /** Star visibility, 0–1. */
  stars: number;
};

export type SkyPhase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk';
export type WallpaperMode = 'auto' | SkyPhase | 'photo';

export const WALLPAPER_MODES: readonly WallpaperMode[] = ['auto', 'dawn', 'day', 'golden', 'dusk', 'night', 'photo'];

export const WALLPAPER_LABELS: Record<WallpaperMode, string> = {
  auto: 'Bliss (follows your clock)',
  dawn: 'Bliss — First light',
  day: 'Bliss — Afternoon',
  golden: 'Bliss — Golden hour',
  dusk: 'Bliss — Dusk',
  night: 'Bliss — Midnight',
  photo: 'Bliss (2001 photograph)',
};

export const PALETTES: Record<SkyPhase, SkyPalette> = {
  day: {
    skyTop: [0.07, 0.29, 0.78],
    skyMid: [0.2, 0.5, 0.92],
    skyHorizon: [0.6, 0.79, 0.97],
    cloudLit: [1, 1, 1],
    cloudShade: [0.6, 0.7, 0.87],
    hillLit: [0.6, 0.8, 0.14],
    hillMid: [0.29, 0.62, 0.07],
    hillShade: [0.08, 0.34, 0.05],
    haze: [0.74, 0.87, 0.96],
    glow: [1, 0.98, 0.9],
    orbX: 0.16,
    orbY: 1.12,
    orbRadius: 0,
    glowStrength: 0.2,
    stars: 0,
  },
  golden: {
    skyTop: [0.13, 0.27, 0.62],
    skyMid: [0.5, 0.52, 0.72],
    skyHorizon: [1, 0.74, 0.44],
    cloudLit: [1, 0.87, 0.66],
    cloudShade: [0.5, 0.4, 0.56],
    hillLit: [0.68, 0.68, 0.13],
    hillMid: [0.34, 0.46, 0.08],
    hillShade: [0.09, 0.22, 0.07],
    haze: [1, 0.8, 0.58],
    glow: [1, 0.78, 0.42],
    orbX: 0.76,
    orbY: 0.43,
    orbRadius: 0.034,
    glowStrength: 1,
    stars: 0,
  },
  dusk: {
    skyTop: [0.04, 0.07, 0.25],
    skyMid: [0.27, 0.2, 0.45],
    skyHorizon: [0.96, 0.5, 0.36],
    cloudLit: [0.97, 0.58, 0.5],
    cloudShade: [0.19, 0.16, 0.34],
    hillLit: [0.2, 0.3, 0.17],
    hillMid: [0.09, 0.18, 0.12],
    hillShade: [0.03, 0.07, 0.07],
    haze: [0.72, 0.42, 0.42],
    glow: [1, 0.55, 0.32],
    orbX: 0.76,
    orbY: 0.37,
    orbRadius: 0.03,
    glowStrength: 0.75,
    stars: 0.3,
  },
  night: {
    skyTop: [0.008, 0.02, 0.085],
    skyMid: [0.025, 0.065, 0.2],
    skyHorizon: [0.1, 0.19, 0.38],
    cloudLit: [0.44, 0.52, 0.7],
    cloudShade: [0.05, 0.08, 0.19],
    hillLit: [0.11, 0.27, 0.22],
    hillMid: [0.05, 0.14, 0.13],
    hillShade: [0.01, 0.045, 0.055],
    haze: [0.12, 0.2, 0.36],
    glow: [0.86, 0.92, 1],
    orbX: 0.8,
    orbY: 0.82,
    orbRadius: 0.03,
    glowStrength: 0.55,
    stars: 1,
  },
  dawn: {
    skyTop: [0.12, 0.22, 0.54],
    skyMid: [0.52, 0.52, 0.78],
    skyHorizon: [1, 0.77, 0.64],
    cloudLit: [1, 0.86, 0.8],
    cloudShade: [0.48, 0.46, 0.66],
    hillLit: [0.42, 0.6, 0.2],
    hillMid: [0.2, 0.4, 0.14],
    hillShade: [0.06, 0.2, 0.1],
    haze: [1, 0.82, 0.74],
    glow: [1, 0.8, 0.66],
    orbX: 0.22,
    orbY: 0.42,
    orbRadius: 0.03,
    glowStrength: 0.7,
    stars: 0.08,
  },
};

/** The day as a loop of keyframes: [hour, phase]. The last one wraps to the first. */
const TIMELINE: readonly (readonly [number, SkyPhase])[] = [
  [0, 'night'],
  [4.75, 'night'],
  [6, 'dawn'],
  [7.75, 'day'],
  [16.5, 'day'],
  [18.25, 'golden'],
  [19.5, 'dusk'],
  [21, 'night'],
  [24, 'night'],
];

const NUMERIC_KEYS = ['orbX', 'orbY', 'orbRadius', 'glowStrength', 'stars'] as const;
const COLOR_KEYS = ['skyTop', 'skyMid', 'skyHorizon', 'cloudLit', 'cloudShade', 'hillLit', 'hillMid', 'hillShade', 'haze', 'glow'] as const;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Blend two palettes; `t` is clamped to 0–1. */
export function mixPalettes(from: SkyPalette, to: SkyPalette, t: number): SkyPalette {
  const k = Math.min(1, Math.max(0, t));
  const result = { ...from } as { -readonly [K in keyof SkyPalette]: SkyPalette[K] };
  for (const key of COLOR_KEYS) {
    result[key] = [lerp(from[key][0], to[key][0], k), lerp(from[key][1], to[key][1], k), lerp(from[key][2], to[key][2], k)];
  }
  for (const key of NUMERIC_KEYS) result[key] = lerp(from[key], to[key], k);
  return result;
}

/** Fractional local hour, 0–24. */
export function hourOf(date: Date): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

function segmentAt(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 0; i < TIMELINE.length - 1; i += 1) {
    const [start, from] = TIMELINE[i];
    const [end, to] = TIMELINE[i + 1];
    if (h >= start && h <= end) return { from, to, progress: end === start ? 0 : (h - start) / (end - start) };
  }
  return { from: 'night' as SkyPhase, to: 'night' as SkyPhase, progress: 0 };
}

/** The palette for a local hour, eased between the two surrounding keyframes. */
export function paletteAt(hour: number): SkyPalette {
  const { from, to, progress } = segmentAt(hour);
  return from === to ? PALETTES[from] : mixPalettes(PALETTES[from], PALETTES[to], smooth(progress));
}

/** The named phase closest to a local hour — used for labels, never for colour. */
export function phaseAt(hour: number): SkyPhase {
  const { from, to, progress } = segmentAt(hour);
  return progress < 0.5 ? from : to;
}

/** Resolve a wallpaper setting to a palette. `photo` has no palette. */
export function paletteFor(mode: WallpaperMode, now: Date): SkyPalette {
  if (mode === 'auto' || mode === 'photo') return paletteAt(hourOf(now));
  return PALETTES[mode];
}

export function isWallpaperMode(value: unknown): value is WallpaperMode {
  return typeof value === 'string' && (WALLPAPER_MODES as readonly string[]).includes(value);
}

/** CSS colour for previews and theme hints. */
export function toCss([r, g, b]: Rgb): string {
  const channel = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `rgb(${channel(r)} ${channel(g)} ${channel(b)})`;
}
