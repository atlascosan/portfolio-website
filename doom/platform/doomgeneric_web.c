// Atlas xp — doomgeneric platform layer for the browser.
//
// The page owns the main loop: it calls doom_start() once, then doom_tick()
// whenever doom_time() says a new 1/35 s tic is due. Frames go to the page
// through Module.onFrame, and the page pushes key events with doom_key().
// Nothing here touches the DOM directly, so input only reaches the game while
// its window has focus.
//
// Licensed GPL-2.0-or-later, like the doomgeneric sources it links with.

#include <stdint.h>
#include <emscripten.h>

#include "doomgeneric.h"
#include "doomkeys.h"
#include "i_timer.h"

#define KEY_QUEUE_SIZE 64

static unsigned short key_queue[KEY_QUEUE_SIZE];
static unsigned int key_write = 0;
static unsigned int key_read = 0;

EM_JS(void, web_draw_frame, (const uint32_t *pixels, int width, int height), {
  if (Module.onFrame) Module.onFrame(pixels, width, height);
});

// ---- Exports for the page ---------------------------------------------------

EMSCRIPTEN_KEEPALIVE void doom_start(void)
{
    static char *argv[] = { "doom", "-iwad", "/freedoom1.wad", NULL };
    doomgeneric_Create(3, argv);
}

EMSCRIPTEN_KEEPALIVE void doom_tick(void)
{
    doomgeneric_Tick();
}

// The engine's own clock, in tics. Ticking only when this has advanced keeps
// the engine from busy-waiting for the next tic on the page's thread.
EMSCRIPTEN_KEEPALIVE int doom_time(void)
{
    return I_GetTime();
}

EMSCRIPTEN_KEEPALIVE void doom_key(int pressed, int key)
{
    unsigned int next = (key_write + 1) % KEY_QUEUE_SIZE;
    if (next == key_read) return; // Queue full: drop rather than overwrite.
    key_queue[key_write] = (unsigned short) (((pressed ? 1 : 0) << 8) | (key & 0xff));
    key_write = next;
}

// ---- doomgeneric callbacks ----------------------------------------------------

void DG_Init(void)
{
}

void DG_DrawFrame(void)
{
    web_draw_frame(DG_ScreenBuffer, DOOMGENERIC_RESX, DOOMGENERIC_RESY);
}

// The browser cannot block; the engine's few waits poll the clock instead.
void DG_SleepMs(uint32_t ms)
{
    (void) ms;
}

uint32_t DG_GetTicksMs(void)
{
    return (uint32_t) emscripten_get_now();
}

int DG_GetKey(int *pressed, unsigned char *key)
{
    if (key_read == key_write) return 0;
    unsigned short data = key_queue[key_read];
    key_read = (key_read + 1) % KEY_QUEUE_SIZE;
    *pressed = data >> 8;
    *key = data & 0xff;
    return 1;
}

void DG_SetWindowTitle(const char *title)
{
    (void) title;
}
