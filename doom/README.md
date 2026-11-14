# Freedoom on the Atlas xp desktop

The **Freedoom** window runs the original Doom engine, compiled to WebAssembly from
[doomgeneric](https://github.com/ozkl/doomgeneric) (GPL-2.0), with the game data from
[Freedoom](https://freedoom.github.io/) Phase 1 (BSD-3-Clause), a free, open-source game made for the
Doom engine. No commercial Doom data is used.

## What is here

- `platform/doomgeneric_web.c` — the browser platform layer. The page drives the loop
  (`doom_start`, then `doom_tick` whenever `doom_time` advances), receives frames through
  `Module.onFrame`, and pushes key events with `doom_key`. Nothing in it touches the DOM, so the
  game only hears the keyboard while its window has focus.
- `platform/i_websound.c` — sound effects through the Web Audio API (`src/lib/doom.ts` plays them).
  Music is not played: Freedoom's tracks are MIDI and would need a synthesiser.
- `build.sh` — fetches doomgeneric at a pinned commit and compiles it with Emscripten into
  `public/games/doom/doom.mjs` and `doom.wasm`.

The browser half lives in `src/apps/Doom.tsx` (the window, input, pausing, touch controls) and
`src/lib/doom.ts` (key mapping, pixel conversion, audio).

## Rebuilding

Install the [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html), activate it
so `emcc` is on `PATH`, then from the repository root:

```sh
./doom/build.sh
```

The build was last made with Emscripten 7.0.0.

## Game data

`public/games/doom/freedoom1.wad.gz` is `freedoom1.wad` from the
[Freedoom 0.13.0 release](https://github.com/freedoom/freedoom/releases/tag/v0.13.0), gzipped
(28.8 MB → 10.3 MB). The page downloads it when the player presses Play and decompresses it in the
browser. Licences for both projects sit beside the build in `public/games/doom/`.
