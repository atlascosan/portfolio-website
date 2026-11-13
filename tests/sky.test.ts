import { describe, expect, it } from 'vitest';
import { isWallpaperMode, mixPalettes, PALETTES, paletteAt, paletteFor, phaseAt, toCss } from '../src/lib/sky';

describe('time-of-day lighting', () => {
  it('uses the keyframe palettes in the middle of the day and of the night', () => {
    expect(paletteAt(12)).toBe(PALETTES.day);
    expect(paletteAt(2)).toBe(PALETTES.night);
    expect(paletteAt(23.5)).toBe(PALETTES.night);
  });

  it('blends smoothly between keyframes with no jump at either end', () => {
    const justBefore = paletteAt(16.49);
    const justAfter = paletteAt(16.51);
    expect(justAfter.skyTop[2]).toBeCloseTo(justBefore.skyTop[2], 2);
    const midway = paletteAt((16.5 + 18.25) / 2);
    expect(midway.skyHorizon[1]).toBeGreaterThan(Math.min(PALETTES.day.skyHorizon[1], PALETTES.golden.skyHorizon[1]));
    expect(midway.skyHorizon[1]).toBeLessThan(Math.max(PALETTES.day.skyHorizon[1], PALETTES.golden.skyHorizon[1]));
  });

  it('shows stars only when it is dark', () => {
    expect(paletteAt(13).stars).toBe(0);
    expect(paletteAt(0).stars).toBe(1);
    expect(paletteAt(20).stars).toBeGreaterThan(0);
  });

  it('wraps hours outside 0–24', () => {
    expect(paletteAt(36)).toBe(paletteAt(12));
    expect(paletteAt(-22)).toBe(paletteAt(2));
  });

  it('names the nearest phase', () => {
    expect(phaseAt(3)).toBe('night');
    expect(phaseAt(6.2)).toBe('dawn');
    expect(phaseAt(11)).toBe('day');
    expect(phaseAt(18.4)).toBe('golden');
    expect(phaseAt(22)).toBe('night');
  });

  it('clamps palette mixing and keeps every channel in range', () => {
    expect(mixPalettes(PALETTES.day, PALETTES.night, -1).skyTop).toEqual([...PALETTES.day.skyTop]);
    expect(mixPalettes(PALETTES.day, PALETTES.night, 2).stars).toBe(1);
    for (let hour = 0; hour < 24; hour += 0.25) {
      const palette = paletteAt(hour);
      for (const value of [...palette.skyTop, ...palette.hillLit, ...palette.cloudLit, palette.stars, palette.glowStrength]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('resolves fixed modes regardless of the clock and validates mode names', () => {
    const midnight = new Date(2026, 10, 14, 0, 0, 0);
    expect(paletteFor('day', midnight)).toBe(PALETTES.day);
    expect(paletteFor('auto', midnight)).toBe(PALETTES.night);
    expect(isWallpaperMode('golden')).toBe(true);
    expect(isWallpaperMode('noon')).toBe(false);
    expect(isWallpaperMode(3)).toBe(false);
    expect(toCss([1, 0.5, -1])).toBe('rgb(255 128 0)');
  });
});
