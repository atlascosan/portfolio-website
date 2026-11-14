// Atlas xp — Doom sound effects through the Web Audio API.
//
// Implements doomgeneric's sound_module_t. Each effect is an 8-bit DMX lump;
// its raw samples are handed to the page (Module.doomAudio), which turns them
// into an AudioBuffer once and plays it on the requested channel with the
// engine's volume and stereo separation. Music is not played: Freedoom's
// tracks are MIDI and would need a synthesiser.
//
// Licensed GPL-2.0-or-later, like the doomgeneric sources it links with.

#include <stdint.h>
#include <emscripten.h>

#include "deh_str.h"
#include "doomtype.h"
#include "i_sound.h"
#include "m_misc.h"
#include "w_wad.h"
#include "z_zone.h"

static boolean use_sfx_prefix;

// Config variables m_config.c binds when FEATURE_SOUND is set. The browser
// resamples for us, so they are accepted and ignored.
int use_libsamplerate = 0;
float libsamplerate_scale = 0.65f;

EM_JS(void, web_sound_start, (int channel, const uint8_t *samples, int length, int rate, int vol, int sep, int lump), {
  if (Module.doomAudio) Module.doomAudio.start(channel, HEAPU8.subarray(samples, samples + length), rate, vol, sep, lump);
});

EM_JS(void, web_sound_stop, (int channel), {
  if (Module.doomAudio) Module.doomAudio.stop(channel);
});

EM_JS(int, web_sound_playing, (int channel), {
  return Module.doomAudio && Module.doomAudio.playing(channel) ? 1 : 0;
});

EM_JS(void, web_sound_update, (int channel, int vol, int sep), {
  if (Module.doomAudio) Module.doomAudio.update(channel, vol, sep);
});

static void LumpName(sfxinfo_t *sfx, char *buf, size_t len)
{
    if (sfx->link != NULL) sfx = sfx->link;
    if (use_sfx_prefix) M_snprintf(buf, len, "ds%s", DEH_String(sfx->name));
    else M_StringCopy(buf, DEH_String(sfx->name), len);
}

static boolean Web_Init(boolean prefix)
{
    use_sfx_prefix = prefix;
    return true;
}

static void Web_Shutdown(void)
{
}

static int Web_GetSfxLumpNum(sfxinfo_t *sfx)
{
    char name[9];
    LumpName(sfx, name, sizeof(name));
    return W_GetNumForName(name);
}

static void Web_Update(void)
{
}

static void Web_UpdateSoundParams(int channel, int vol, int sep)
{
    web_sound_update(channel, vol, sep);
}

static int Web_StartSound(sfxinfo_t *sfx, int channel, int vol, int sep)
{
    int lump = sfx->lumpnum;
    if (lump < 0) return -1;

    byte *data = W_CacheLumpNum(lump, PU_STATIC);
    unsigned int lumplen = W_LumpLength(lump);

    // DMX header: format 3, 16-bit sample rate, 32-bit sample count.
    if (lumplen < 8 || data[0] != 0x03 || data[1] != 0x00)
    {
        W_ReleaseLumpNum(lump);
        return -1;
    }
    int rate = (data[3] << 8) | data[2];
    unsigned int length = (data[7] << 24) | (data[6] << 16) | (data[5] << 8) | data[4];
    if (length > lumplen - 8 || length <= 48)
    {
        W_ReleaseLumpNum(lump);
        return -1;
    }

    // DMX skips 16 bytes of padding at each end of the samples.
    web_sound_start(channel, data + 8 + 16, (int) length - 32, rate, vol, sep, lump);
    W_ReleaseLumpNum(lump);
    return channel;
}

static void Web_StopSound(int channel)
{
    web_sound_stop(channel);
}

static boolean Web_SoundIsPlaying(int channel)
{
    return web_sound_playing(channel) != 0;
}

static void Web_CacheSounds(sfxinfo_t *sounds, int num_sounds)
{
    (void) sounds;
    (void) num_sounds;
}

static snddevice_t sound_devices[] = {
    SNDDEVICE_SB, SNDDEVICE_PAS, SNDDEVICE_GUS, SNDDEVICE_WAVEBLASTER,
    SNDDEVICE_SOUNDCANVAS, SNDDEVICE_AWE32,
};

sound_module_t DG_sound_module = {
    sound_devices,
    sizeof(sound_devices) / sizeof(*sound_devices),
    Web_Init,
    Web_Shutdown,
    Web_GetSfxLumpNum,
    Web_Update,
    Web_UpdateSoundParams,
    Web_StartSound,
    Web_StopSound,
    Web_SoundIsPlaying,
    Web_CacheSounds,
};

// ---- Music: present but silent ---------------------------------------------------

static boolean Music_Init(void) { return true; }
static void Music_Nothing(void) { }
static void Music_SetVolume(int volume) { (void) volume; }
static void *Music_Register(void *data, int len) { (void) data; (void) len; return NULL; }
static void Music_Unregister(void *handle) { (void) handle; }
static void Music_Play(void *handle, boolean looping) { (void) handle; (void) looping; }
static boolean Music_IsPlaying(void) { return false; }

static snddevice_t music_devices[] = { SNDDEVICE_NONE };

music_module_t DG_music_module = {
    music_devices,
    1,
    Music_Init,
    Music_Nothing,
    Music_SetVolume,
    Music_Nothing,
    Music_Nothing,
    Music_Register,
    Music_Unregister,
    Music_Play,
    Music_Nothing,
    Music_IsPlaying,
    Music_Nothing,
};

void I_InitTimidityConfig(void)
{
}
