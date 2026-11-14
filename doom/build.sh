#!/usr/bin/env bash
# Build Doom (doomgeneric + Freedoom) for the Atlas xp desktop.
#
# Requires the Emscripten SDK on PATH (https://emscripten.org/docs/getting_started/downloads.html).
# Output: public/games/doom/doom.mjs and doom.wasm. The game data,
# public/games/doom/freedoom1.wad.gz, is committed separately; see doom/README.md.
#
#   ./doom/build.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$ROOT/public/games/doom"
WORK="${DOOM_BUILD_DIR:-$HERE/.build}"
# doomgeneric is pinned so the build is reproducible.
REPO="https://github.com/ozkl/doomgeneric.git"
COMMIT="e257a09527062bfb986b6e5e0780839b6cbd5b71"

if [ ! -d "$WORK/doomgeneric" ]; then
  git clone --quiet "$REPO" "$WORK/doomgeneric"
fi
git -C "$WORK/doomgeneric" checkout --quiet "$COMMIT"
SRC="$WORK/doomgeneric/doomgeneric"

# i_sound.c includes SDL_mixer.h when FEATURE_SOUND is set but calls none of
# it; an empty header satisfies the include.
mkdir -p "$WORK/include"
: > "$WORK/include/SDL_mixer.h"

# The engine sources, as listed in doomgeneric's Makefile.emscripten, minus the
# SDL platform, sound and music files that platform/ replaces.
FILES="dummy am_map doomdef doomstat dstrings d_event d_items d_iwad d_loop d_main d_mode d_net
f_finale f_wipe g_game hu_lib hu_stuff info i_cdmus i_endoom i_joystick i_scale i_sound i_system
i_timer memio m_argv m_bbox m_cheat m_config m_controls m_fixed m_menu m_misc m_random p_ceilng
p_doors p_enemy p_floor p_inter p_lights p_map p_maputl p_mobj p_plats p_pspr p_saveg p_setup
p_sight p_spec p_switch p_telept p_tick p_user r_bsp r_data r_draw r_main r_plane r_segs r_sky
r_things sha1 sounds statdump st_lib st_stuff s_sound tables v_video wi_stuff w_checksum w_file
w_main w_wad z_zone w_file_stdc i_input i_video doomgeneric"
SOURCES=""
for name in $FILES; do SOURCES="$SOURCES $SRC/$name.c"; done

mkdir -p "$OUT"
emcc -O3 -flto -w \
  -DFEATURE_SOUND \
  -I"$SRC" -I"$WORK/include" \
  $SOURCES "$HERE/platform/doomgeneric_web.c" "$HERE/platform/i_websound.c" \
  --no-entry \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createDoom -sENVIRONMENT=web \
  -sINVOKE_RUN=0 -sEXIT_RUNTIME=0 -sFORCE_FILESYSTEM=1 \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sSTACK_SIZE=4MB \
  -sEXPORTED_FUNCTIONS=_doom_start,_doom_tick,_doom_time,_doom_key \
  -sEXPORTED_RUNTIME_METHODS=FS,HEAPU8,HEAPU32 \
  -o "$OUT/doom.mjs"

ls -la "$OUT"
