import { describe, expect, it } from 'vitest';
import { parseSettings, type Settings } from '../src/lib/settings';

const fallback: Settings = { reducedMotion: false, sound: false, wallpaper: 'auto', crt: true };

describe('stored desktop preferences', () => {
  it('falls back when nothing usable is stored', () => {
    expect(parseSettings(null, fallback)).toEqual(fallback);
    expect(parseSettings('not json', fallback)).toEqual(fallback);
    expect(parseSettings('[]', fallback)).toEqual(fallback);
    expect(parseSettings('null', fallback)).toEqual(fallback);
  });

  it('keeps valid values and replaces invalid ones field by field', () => {
    expect(parseSettings('{"sound":true,"wallpaper":"night","reducedMotion":"yes"}', fallback))
      .toEqual({ reducedMotion: false, sound: true, wallpaper: 'night', crt: true });
    expect(parseSettings('{"wallpaper":"<script>"}', fallback).wallpaper).toBe('auto');
  });

  it('reads the CRT preference', () => {
    expect(parseSettings('{"crt":false}', fallback).crt).toBe(false);
    expect(parseSettings('{"crt":"off"}', fallback).crt).toBe(true);
  });

  it('ignores unknown keys and reads the older single-setting format', () => {
    expect(parseSettings('{"reducedMotion":true,"theme":"royale"}', fallback))
      .toEqual({ reducedMotion: true, sound: false, wallpaper: 'auto', crt: true });
  });
});
