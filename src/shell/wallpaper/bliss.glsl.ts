/**
 * "Bliss", rendered live.
 *
 * A single full-screen fragment shader paints the sky, two cloud decks, a
 * distant ridge and the hill. It is written against GLSL ES 1.00 so the same
 * source runs on WebGL 1 and WebGL 2. All lighting comes in through uniforms
 * (see `lib/sky.ts`), which is what lets the scene follow the visitor's clock.
 */

export const VERTEX_SHADER = /* glsl */ `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;

uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uHillLit;
uniform vec3 uHillMid;
uniform vec3 uHillShade;
uniform vec3 uHaze;
uniform vec3 uGlow;
uniform vec3 uOrb;          // xy: scene position, z: disc radius
uniform float uGlowStrength;
uniform float uStars;

const float HORIZON = 0.36;
const mat2 OCTAVE = mat2(1.6, -1.2, 1.2, 1.6);

// Sine-free hashes (Dave Hoskins) stay stable across GPU vendors.
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm5(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * noise(p);
    p = OCTAVE * p;
    amplitude *= 0.5;
  }
  return sum;
}

float fbm3(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += amplitude * noise(p);
    p = OCTAVE * p;
    amplitude *= 0.5;
  }
  return sum;
}

// The crest sits left of centre and falls away to the right, as in the photo.
float hillLine(float x) {
  float d = x - 0.42;
  float fall = d > 0.0 ? 0.40 : 0.10;
  return 0.47 - fall * d * d + 0.0025 * sin(x * 9.0 + 1.3);
}

// Distant ridge: a mountain range on the right, a low rise at the far left.
float ridgeLine(float x) {
  float left = 0.452 + 0.02 * smoothstep(0.24, 0.0, x) + 0.007 * noise(vec2(x * 15.0, 7.7));
  float right = 0.338 + smoothstep(0.58, 0.96, x) * (0.018 + 0.062 * fbm3(vec2(x * 8.5, 3.1)));
  return mix(left, right, smoothstep(0.26, 0.5, x));
}

// Cumulus density on a gently tilted sky plane, so clouds gather toward the horizon.
float cumulus(vec2 plane) {
  vec2 drift = vec2(uTime * 0.006, 0.0);
  float mass = fbm5(plane * 0.62 + drift);
  float billow = fbm5(plane * 2.3 + drift * 2.4 + 7.3);
  return mass + (billow - 0.47) * 0.42;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / uResolution.y;

  // Narrow screens look at the middle of the scene rather than squeezing it.
  float span = clamp(aspect / 1.6, 0.46, 1.2);
  float sx = (uv.x - 0.5) * span + 0.5;
  float sy = uv.y;

  // Parallax: the hill answers the pointer more than the sky does.
  vec2 hillPoint = vec2(sx + uPointer.x * 0.010, sy + uPointer.y * 0.006);
  vec2 skyPoint = vec2(sx + uPointer.x * 0.004, sy + uPointer.y * 0.002);

  // ---- Sky ----------------------------------------------------------------
  float altitude = clamp((skyPoint.y - HORIZON) / (1.0 - HORIZON), 0.0, 1.0);
  vec3 color = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.42, altitude));
  color = mix(color, uSkyTop, smoothstep(0.28, 1.0, altitude));

  vec2 orbDelta = vec2((skyPoint.x - uOrb.x) * aspect * span / 1.0, skyPoint.y - uOrb.y);
  float orbDistance = length(orbDelta);
  color += uGlow * uGlowStrength * (0.55 * exp(-orbDistance * 3.2) + 0.35 * exp(-orbDistance * 14.0));

  // Stars hide behind cloud and fade toward the horizon.
  float starMask = 0.0;
  if (uStars > 0.01) {
    vec2 cell = vec2(skyPoint.x * aspect * span, skyPoint.y) * 190.0;
    vec2 id = floor(cell);
    vec2 offset = fract(cell) - 0.5 - (hash22(id) - 0.5) * 0.7;
    float seed = hash12(id + 17.0);
    float twinkle = 0.62 + 0.38 * sin(uTime * (0.8 + seed * 2.4) + seed * 40.0);
    starMask = step(0.972, seed) * smoothstep(0.16 + seed * 0.1, 0.0, length(offset)) * twinkle;
    starMask *= smoothstep(0.02, 0.4, altitude) * uStars;
  }

  // ---- Clouds -------------------------------------------------------------
  float height = max(skyPoint.y - HORIZON, 0.0) + 0.5;
  vec2 plane = vec2((skyPoint.x - 0.5) * aspect * span, 1.0) / height;
  plane *= vec2(3.1, 4.3);

  // Coverage thins toward the top-left, where the desktop icons live.
  float coverage = 0.6 - 0.08 * smoothstep(0.2, 0.95, skyPoint.x) + 0.05 * smoothstep(0.45, 1.0, altitude);
  float field = cumulus(plane);
  float density = smoothstep(coverage, coverage + 0.1, field);

  // One extra sample toward the light gives the puffs lit tops and soft undersides.
  float towardLight = cumulus(plane + vec2(-0.1, -0.16));
  float lighting = clamp(0.52 + (field - towardLight) * 6.5, 0.0, 1.0);
  lighting *= 1.0 - 0.34 * smoothstep(coverage + 0.08, coverage + 0.3, field);
  vec3 cloudColor = mix(uCloudShade, uCloudLit, lighting);
  cloudColor += uGlow * uGlowStrength * 0.35 * exp(-orbDistance * 4.5);

  // High cirrus streaks, stretched along the wind.
  float cirrus = fbm5(vec2(plane.x * 0.22 + uTime * 0.01, plane.y * 1.5 + 9.0));
  float wisps = smoothstep(0.55, 0.9, cirrus) * smoothstep(0.3, 0.85, altitude) * 0.42;

  color += vec3(starMask) * (1.0 - density) * (1.0 - wisps);
  color = mix(color, mix(uCloudLit, uSkyMid, 0.18), wisps * (1.0 - density));
  color = mix(color, cloudColor, density * 0.96);

  // The sun or moon itself; thick cloud dims it.
  if (uOrb.z > 0.0) {
    float disc = smoothstep(uOrb.z, uOrb.z * 0.82, orbDistance);
    color = mix(color, uGlow * 1.08, disc * (1.0 - density * 0.85));
  }

  // Low haze where the sky meets the land.
  color = mix(color, uHaze, exp(-altitude * 9.0) * 0.55);

  // ---- Distant ridge ------------------------------------------------------
  float pixel = 1.5 / uResolution.y;
  float ridge = ridgeLine(hillPoint.x * 0.6 + sx * 0.4);
  float ridgeMask = smoothstep(-pixel, pixel, ridge - sy);
  vec3 ridgeColor = mix(mix(uHillShade, uSkyMid, 0.5), uHaze, 0.42);
  ridgeColor = mix(ridgeColor, uHaze, smoothstep(0.0, 0.07, ridge - sy) * 0.5);
  color = mix(color, ridgeColor, ridgeMask);

  // ---- The hill -----------------------------------------------------------
  float crest = hillLine(hillPoint.x);
  float hillMask = smoothstep(-pixel, pixel, crest - hillPoint.y);
  if (hillMask > 0.0) {
    float depth = clamp((crest - hillPoint.y) / crest, 0.0, 1.0);
    float z = 1.0 / (depth + 0.28);
    vec2 ground = vec2((hillPoint.x - 0.46) * z * 1.5, z);

    // Broad tonal patches and cloud shadows sliding across the grass.
    float patches = fbm5(ground * vec2(2.6, 1.5) + 4.2);
    float shadow = smoothstep(0.5, 0.74, fbm5(ground * vec2(0.9, 0.62) + vec2(uTime * 0.011, 1.7)));

    // Tone: 0 is deep shade, 0.5 the body of the grass, 1 full sun.
    float tone = 0.56;
    tone += 0.36 * exp(-pow((depth - 0.2) / 0.24, 2.0));               // sunlit band under the crest
    tone -= 0.34 * smoothstep(0.5, 1.0, depth);                        // foreground falls into shade
    tone -= 0.26 * smoothstep(0.55, 1.0, hillPoint.x) * smoothstep(0.08, 0.6, depth);
    tone += 0.34 * (patches - 0.5);
    tone -= 0.3 * shadow;
    tone = clamp(tone, 0.0, 1.0);

    vec3 hill = tone < 0.5
      ? mix(uHillShade, uHillMid, tone * 2.0)
      : mix(uHillMid, uHillLit, tone * 2.0 - 1.0);

    // Grass: fine grain everywhere, visible blades up close.
    float grain = noise(vec2(hillPoint.x * 520.0 * span, depth * 150.0 / (depth + 0.25)));
    float blades = noise(vec2(hillPoint.x * 330.0 * span, hillPoint.y * 70.0)) * smoothstep(0.55, 1.0, depth);
    hill *= 0.93 + 0.1 * grain + 0.1 * blades;

    // Light skimming the crest, and air softening the far slope.
    hill += uHillLit * 0.12 * exp(-depth * 34.0);
    hill = mix(hill, uHaze, exp(-depth * 11.0) * 0.14);
    hill += uGlow * uGlowStrength * 0.1 * exp(-orbDistance * 3.0) * (1.0 - depth);

    color = mix(color, hill, hillMask);
  }

  // ---- Finish -------------------------------------------------------------
  vec2 centered = uv - 0.5;
  color *= 1.0 - 0.16 * pow(dot(centered, centered) * 1.9, 1.4);
  // Half a code value of noise is enough to break up banding in the sky.
  color += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;
