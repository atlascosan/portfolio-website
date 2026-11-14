import { describe, expect, it } from 'vitest';
import { convertPixels, doomKey, DOOM_KEYS, mixFor } from '../src/lib/doom';

describe('Doom keys', () => {
  it('maps arrows and WASD to movement, and the classic action keys', () => {
    expect(doomKey('ArrowUp', 'ArrowUp')).toBe(DOOM_KEYS.up);
    expect(doomKey('KeyW', 'w')).toBe(DOOM_KEYS.up);
    expect(doomKey('KeyA', 'a')).toBe(DOOM_KEYS.strafeLeft);
    expect(doomKey('ControlLeft', 'Control')).toBe(DOOM_KEYS.fire);
    expect(doomKey('Space', ' ')).toBe(DOOM_KEYS.use);
    expect(doomKey('Escape', 'Escape')).toBe(27);
    expect(doomKey('F1', 'F1')).toBe(0x80 + 0x3b);
  });

  it('passes digits and other letters through for weapons, menus and save names', () => {
    expect(doomKey('Digit3', '3')).toBe('3'.charCodeAt(0));
    expect(doomKey('KeyY', 'y')).toBe('y'.charCodeAt(0));
    expect(doomKey('KeyN', 'N')).toBe('n'.charCodeAt(0));
  });

  it('ignores keys the game has no use for', () => {
    expect(doomKey('MetaLeft', 'Meta')).toBeNull();
    expect(doomKey('Unidentified', 'Dead')).toBeNull();
  });
});

describe('Doom output', () => {
  it('turns 0x00RRGGBB pixels into opaque canvas RGBA', () => {
    const target = new Uint32Array(2);
    convertPixels(new Uint32Array([0x00112233, 0x00ff0000]), target);
    const bytes = new Uint8Array(target.buffer);
    expect([...bytes.slice(0, 4)]).toEqual([0x11, 0x22, 0x33, 0xff]);
    expect([...bytes.slice(4, 8)]).toEqual([0xff, 0x00, 0x00, 0xff]);
  });

  it('turns Doom volume and stereo separation into gain and pan', () => {
    expect(mixFor(127, 127)).toEqual({ gain: 0.6, pan: 0 });
    expect(mixFor(0, 0).gain).toBe(0);
    expect(mixFor(64, 0).pan).toBe(-1);
    expect(mixFor(64, 254).pan).toBe(1);
    expect(mixFor(500, 999)).toEqual({ gain: 0.6, pan: 1 });
  });
});
