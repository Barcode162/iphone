/* =====================================================================
   SCENE: draws the creek you're kneeling at.

   You look straight down into a creek that flows left to right. Your
   arms reach in from the bottom of the screen. Under the water: the
   stream bed (with the pits you've dug), the finds you've uncovered,
   your forearms and hands. On top: ripples, foam, reflections, and
   your sleeves above the water.

   Scene coordinates: screen points, origin bottom-left, y up.
   The water physics comes from ../water/water.js.
   ===================================================================== */
import { createWater, WATER } from '../water/water.js';

export const CREEK = {
  width: 1.2,          // metres of creek across the screen
  shallowest: 0.03,    // metres of water over the tallest stones
  deepest: 0.55,       // the deepest part
  meanDepth: 0.25,
  digMax: 0.16,        // the deepest you can dig, metres
  digCell: 4,          // dig map resolution, points per cell
};

const LIGHT = {
  sky: [0.20, 0.22, 0.22],
  sun: [0.85, 0.79, 0.66],
  sunDir: [-0.45, 0.55, 0.70],
  absorb: [1.0, 0.38, 0.6],
  body: [0.006, 0.013, 0.012],
  silt: [0.34, 0.25, 0.15],
};

const MAX_SPARKS = 12;
const norm3 = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const vec = (v) => `vec${v.length}(${v.map((x) => x.toFixed(6)).join(', ')})`;
const SUN = norm3(LIGHT.sunDir);
const SUN_HALF = norm3([SUN[0], SUN[1], SUN[2] + 1]);

const VERT = `#version 300 es
  in vec2 aPos;
  out vec2 vUv;
  void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const COMMON = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec2 vUv;
  out vec4 outColor;
  uvec2 pcg2d(uvec2 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v = v ^ (v >> 16u);
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v = v ^ (v >> 16u);
    return v;
  }
  vec2 rand2(uvec2 v) { return vec2(pcg2d(v) >> 8u) / 16777216.0; }
  float hash1(vec2 cell, uint salt) {
    uvec2 v = uvec2(ivec2(floor(cell)) + 65536) ^ uvec2(salt * 2654435761u, salt * 2246822519u + 1u);
    return rand2(v).x;
  }
  float vnoise(vec2 x, uint salt) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash1(i, salt), b = hash1(i + vec2(1, 0), salt);
    float c = hash1(i + vec2(0, 1), salt), d = hash1(i + vec2(1, 1), salt);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 x, uint salt) {
    return 0.5 * vnoise(x, salt) + 0.3 * vnoise(x * 2.03 + 7.1, salt) + 0.2 * vnoise(x * 4.01 + 3.7, salt);
  }
  const vec3 SUN = ${vec(SUN)};
`;

// The stream bed for one dig spot. rgb = colour (stored brightened), a = depth 0 (shallow) .. 1 (deep).
const BED = COMMON + `
  uniform float uPx;      // points per pixel
  uniform vec2 uSize;     // screen size, points
  uniform float uStone;   // cobble size, points
  uniform uint uSeed;     // which spot

  // Shallow at your knees (bottom of the screen), shelving away into the
  // creek, with pools and riffles along the flow.
  float channel(vec2 p) {
    vec2 q = p / uSize.y + vec2(float(uSeed % 997u) * 1.37, 0.0);
    float wobble = 0.15 * sin(q.x * 1.7 + 0.5) + 0.2 * (fbm(vec2(q.x * 0.9, 3.1), 1u) - 0.5);
    float out_ = p.y / uSize.y;
    float bank = smoothstep(0.0, 0.75, out_ + wobble * 0.5);
    float pools = 0.5 + 0.5 * sin(q.x * 2.4 + 1.3 + 2.0 * fbm(q * 1.2, 2u));
    return clamp(0.05 + 0.8 * bank * (0.5 + 0.5 * pools) + 0.22 * (fbm(q * 3.0, 3u) - 0.5), 0.0, 1.0);
  }

  vec3 rockColor(float a, float b) {
    vec3 c;
    if (a < 0.30) c = vec3(0.50, 0.49, 0.46);
    else if (a < 0.50) c = vec3(0.47, 0.39, 0.30);
    else if (a < 0.64) c = vec3(0.19, 0.19, 0.19);
    else if (a < 0.76) c = vec3(0.48, 0.33, 0.26);
    else if (a < 0.93) c = vec3(0.32, 0.36, 0.33);
    else c = vec3(0.72, 0.70, 0.66);
    return c * (0.75 + 0.5 * b);
  }

  float stones(vec2 x, uint salt, float fill, out float height, out vec2 tilt, out vec3 color, out float near) {
    vec2 n = floor(x), f = fract(x);
    float best = 9.0;
    vec2 bestR = vec2(0.0), bestId = vec2(0.0), bestQ = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(i, j), id = n + g;
      if (hash1(id, salt + 1u) > fill) continue;
      vec2 r = g + 0.2 + 0.6 * vec2(hash1(id, salt + 2u), hash1(id, salt + 3u)) - f;
      float ang = hash1(id, salt + 4u) * 6.2831853;
      vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * r;
      q.y /= 0.6 + 0.4 * hash1(id, salt + 5u);
      float d = length(q) / (0.26 + 0.2 * hash1(id, salt + 6u));
      if (d < best) { best = d; bestR = r; bestId = id; bestQ = q; }
    }
    near = best;
    best += 0.14 * (vnoise(bestQ * 4.0 + bestId * 3.1, salt) - 0.5);
    float d = clamp(best, 0.0, 0.999);
    height = pow(1.0 - d * d, 0.6);
    tilt = (-bestR / max(length(bestR), 1e-4)) * (0.6 * d / max(sqrt(1.0 - d * d), 0.25));
    color = rockColor(hash1(bestId, salt + 7u), hash1(bestId, salt + 8u));
    return 1.0 - smoothstep(0.9, 1.0, best);
  }

  void addStones(vec2 p, float size, uint salt, float fill, float tall, float coarse,
                 inout vec3 col, inout float shade, inout float raised) {
    float h, near, sh, sn; vec2 tilt, st; vec3 c, sc;
    float m = stones(p / size, salt, fill, h, tilt, c, near);
    float caster = stones((p + vec2(-0.45, 0.55) * size * tall * 0.6) / size, salt, fill, sh, st, sc, sn);
    col *= 1.0 - 0.45 * caster * (1.0 - m);
    col *= 0.7 + 0.3 * smoothstep(0.95, 1.35, near);
    float algae = smoothstep(0.45, 0.75, vnoise(p / 14.0, salt + 9u)) * coarse * h;
    c = mix(c, vec3(0.20, 0.25, 0.09), algae * 0.6);
    c *= 0.85 + 0.3 * vnoise(p * 0.5, salt + 11u);
    float lit = 0.5 + 0.5 * max(dot(normalize(vec3(tilt, 1.0)), SUN), 0.0);
    col = mix(col, c, m);
    shade = mix(shade, lit, m);
    raised = max(raised, m * h * tall);
  }

  float leaf(vec2 x, uint salt, float fill, out vec3 color) {
    vec2 n = floor(x), f = fract(x);
    float cover = 0.0;
    color = vec3(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(i, j), id = n + g;
      if (hash1(id, salt) > fill) continue;
      vec2 r = f - g - 0.25 - 0.5 * vec2(hash1(id, salt + 1u), hash1(id, salt + 2u));
      float ang = hash1(id, salt + 3u) * 6.2831853;
      vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * r / (0.14 + 0.12 * hash1(id, salt + 4u));
      q.y += 0.12 * q.x * q.x;
      float halfWidth = 0.42 * pow(max(1.0 - q.x * q.x, 0.0), 0.75);
      float inside = (1.0 - smoothstep(halfWidth - 0.06, halfWidth, abs(q.y))) * step(abs(q.x), 1.0);
      float vein = smoothstep(0.04, 0.0, abs(q.y)) * 0.35;
      float k = hash1(id, salt + 5u);
      vec3 c = k < 0.3 ? vec3(0.36, 0.22, 0.09) : k < 0.55 ? vec3(0.46, 0.27, 0.08)
             : k < 0.8 ? vec3(0.20, 0.13, 0.07) : vec3(0.44, 0.38, 0.14);
      if (inside > cover) { cover = inside; color = c * (1.0 - vein); }
    }
    return cover;
  }

  float twig(vec2 x, uint salt, float fill) {
    vec2 n = floor(x), f = fract(x);
    float cover = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(i, j), id = n + g;
      if (hash1(id, salt) > fill) continue;
      vec2 a = g + vec2(hash1(id, salt + 1u), hash1(id, salt + 2u));
      float ang = hash1(id, salt + 3u) * 3.14159265;
      vec2 dir = vec2(cos(ang), sin(ang));
      float len = 0.2 + 0.3 * hash1(id, salt + 4u);
      vec2 pa = f - a;
      float t = clamp(dot(pa, dir), -len, len);
      float width = (0.008 + 0.008 * hash1(id, salt + 5u)) * (1.0 - 0.4 * abs(t) / len);
      cover = max(cover, 1.0 - smoothstep(width * 0.6, width, length(pa - dir * t)));
    }
    return cover;
  }

  void main() {
    vec2 p = gl_FragCoord.xy * uPx + vec2(float(uSeed % 4096u) * 97.0, float(uSeed / 4096u % 512u) * 53.0);
    vec2 sp = gl_FragCoord.xy * uPx;
    float base = channel(sp);
    float coarse = smoothstep(0.75, 0.2, base);
    float calm = smoothstep(0.35, 0.85, base);

    // sand with ripple marks running across the current (the current runs along x)
    float ph = (p.x / 11.0 + 3.0 * fbm(p / 60.0, 31u)) * 6.2831853;
    vec3 col = mix(vec3(0.56, 0.48, 0.36), vec3(0.30, 0.26, 0.20), 0.35 + 0.4 * fbm(p / 25.0, 32u));
    col *= (0.9 + 0.2 * vnoise(p * 0.7, 33u)) * (1.0 - 0.12 * calm * (0.5 + 0.5 * sin(ph)));
    float shade = 0.55 + 0.45 * max(dot(normalize(vec3(0.35 * calm * cos(ph), 0.0, 1.0)), SUN), 0.0);
    float raised = 0.0;

    float gh, gn; vec2 gt; vec3 gc;
    float gm = stones(p / (uStone * 0.16), 41u, 0.55 + 0.4 * coarse, gh, gt, gc, gn) * smoothstep(0.95, 0.35, base);
    col = mix(col * (0.75 + 0.25 * smoothstep(0.9, 1.3, gn)), gc * 0.85, gm);
    shade = mix(shade, 0.6 + 0.4 * max(dot(normalize(vec3(gt, 1.0)), SUN), 0.0), gm);

    vec3 lc;
    float lm = leaf(p / 90.0, 51u, 0.3 * calm, lc);
    col = mix(col, lc, lm * 0.9);
    col = mix(col, vec3(0.20, 0.16, 0.12), twig(p / 170.0, 61u, 0.3 * calm) * 0.9);

    addStones(p, uStone * 0.42, 71u, 0.25 + 0.45 * coarse, 0.06, coarse, col, shade, raised);
    addStones(p, uStone, 81u, 0.10 + 0.5 * coarse, 0.18, coarse, col, shade, raised);
    addStones(p, uStone * 2.6, 91u, 0.05 + 0.25 * coarse, 0.5, coarse, col, shade, raised);

    outColor = vec4(sqrt(col * shade * 0.85), clamp(base - raised, 0.0, 1.0));
  }`;

const RENDER = COMMON + `
  uniform sampler2D uSlope, uTracers, uBed, uDig, uItems;
  uniform vec4 uView;
  uniform vec2 uSize;          // points
  uniform float uMpp;          // metres per point
  uniform vec2 uDepthRange;
  uniform float uMeanDepth;
  uniform float uDigMax;
  uniform vec2 uDigTexel;
  uniform float uTime;
  uniform float uSun;
  uniform float uMurk;         // how much silt clouds the view (goggles lower it)
  uniform vec4 uHandA[2];      // wrist.xy, hand direction.xy
  uniform vec4 uHandB[2];      // elbow.xy, shoulder.xy
  uniform vec4 uHandC[2];      // grip (0 open .. 1 closed), side (+1 left, -1 right), visible, wet
  uniform vec3 uGlove[2];
  uniform vec3 uSleeve;
  uniform vec4 uSpark[${MAX_SPARKS}];       // x, y (points), size, strength
  uniform vec3 uSparkColor[${MAX_SPARKS}];
  uniform int uSparkCount;
  const vec3 SKY = ${vec(LIGHT.sky)};
  const vec3 SUNLIGHT = ${vec(LIGHT.sun)};
  const vec3 ABSORB = ${vec(LIGHT.absorb)};
  const vec3 BODY = ${vec(LIGHT.body)};
  const vec3 SILT = ${vec(LIGHT.silt)};
  const vec3 SUN_HALF = ${vec(SUN_HALF)};

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
  }
  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Forearm and hand, in points. Negative inside.
  float handShape(vec2 p, int i) {
    vec4 A = uHandA[i], B = uHandB[i], C = uHandC[i];
    vec2 w = A.xy, d = A.zw, n = vec2(-d.y, d.x) * C.y;
    vec2 rel = p - w;
    vec2 l = vec2(dot(rel, d), dot(rel, n));          // x along the hand, y toward the thumb
    if (dot(rel, rel) > 190.0 * 190.0 && capsule(p, B.xy, w, 28.0, 22.0) > 40.0) return 1e4;
    float grip = C.x;
    float s = capsule(p, B.xy, w, 27.0, 21.0);       // forearm
    s = smin(s, roundBox(l - vec2(34.0, 0.0), vec2(33.0, 27.0 - 4.0 * grip), 15.0), 6.0); // palm
    for (int f = 0; f < 4; f++) {
      float ff = float(f);
      float len = (f == 0 ? 50.0 : f == 1 ? 56.0 : f == 2 ? 52.0 : 41.0) * (1.0 - 0.6 * grip);
      float ang = (0.12 - 0.08 * ff) * (1.0 - grip);
      vec2 base = vec2(64.0, (19.0 - 12.6 * ff) * (1.0 - 0.15 * grip));
      float r = f == 3 ? 7.0 : 8.5;
      s = smin(s, capsule(l, base, base + vec2(cos(ang), sin(ang)) * len, r, r * 0.85), 3.0);
    }
    float ta = mix(0.95, 0.25, grip);
    vec2 tb = vec2(14.0, 22.0);
    s = smin(s, capsule(l, tb, tb + vec2(cos(ta), sin(ta)) * mix(44.0, 32.0, grip), 10.5, 8.5), 5.0);
    return s;
  }
  float sleeveShape(vec2 p, int i) {
    return capsule(p, uHandB[i].zw, uHandB[i].xy, 36.0, 31.0);
  }

  // what's under the water at point p (points), and how deep it is (metres)
  vec3 underAt(vec2 p, out float depth, out float isHand) {
    vec2 uv = p / uSize;
    vec4 bed = texture(uBed, uv, 0.0);
    float dug = texture(uDig, uv).r * uDigMax;
    depth = mix(uDepthRange.x, uDepthRange.y, bed.a) + dug;
    vec3 col = bed.rgb * bed.rgb;

    // the pit: darker, wetter layers the deeper you dig, with sediment piled at the rim
    float dl = texture(uDig, uv - vec2(uDigTexel.x, 0.0)).r, dr = texture(uDig, uv + vec2(uDigTexel.x, 0.0)).r;
    float dd = texture(uDig, uv - vec2(0.0, uDigTexel.y)).r, du = texture(uDig, uv + vec2(0.0, uDigTexel.y)).r;
    vec2 g = vec2(dr - dl, du - dd) * 14.0;
    float pit = smoothstep(0.002, 0.018, dug);
    float grain = vnoise(p * 0.45, 7u);
    // wet sand, then gravel, then blue-grey clay the deeper you go
    vec3 layer = dug < 0.04 ? mix(vec3(0.17, 0.13, 0.09), vec3(0.14, 0.12, 0.10), dug / 0.04)
               : dug < 0.09 ? mix(vec3(0.14, 0.12, 0.10), vec3(0.17, 0.17, 0.16), (dug - 0.04) / 0.05)
               : vec3(0.15, 0.19, 0.21);
    layer *= 0.75 + 0.5 * grain;
    float lit = clamp(0.65 + dot(-g, SUN.xy) * 2.0, 0.2, 1.6);  // walls facing the sun are brighter
    col = mix(col, layer * lit * (1.0 - 0.4 * smoothstep(0.0, 0.08, dug)), pit); // and deeper is in shadow
    // freshly turned sediment heaped around the edge of the pit
    float around = (texture(uDig, uv, 1.5).r - texture(uDig, uv).r) * uDigMax;
    float rim = clamp(around * 60.0, 0.0, 1.0) * (1.0 - pit);
    col = mix(col, vec3(0.44, 0.37, 0.27) * (0.8 + 0.4 * grain), rim * 0.8);

    // finds you've uncovered
    vec4 it = texture(uItems, uv);
    col = mix(col, it.rgb * it.rgb, it.a);

    // your hands and forearms, and their shadows on the bed
    isHand = 0.0;
    for (int i = 0; i < 2; i++) {
      if (uHandC[i].z < 0.5) continue;
      float s = handShape(p, i);
      float sh = handShape(p + SUN.xy * 26.0, i);
      col *= 1.0 - 0.35 * (1.0 - smoothstep(-6.0, 10.0, sh)) * step(0.0, s);
      if (s < 1.0) {
        float e = 1.5;
        vec2 grad = vec2(handShape(p + vec2(e, 0.0), i) - s, handShape(p + vec2(0.0, e), i) - s) / e;
        float edge = 1.0 - clamp(-s / 11.0, 0.0, 1.0);
        vec3 nrm = normalize(vec3(grad * edge * 1.4, 1.0));
        float light = 0.45 + 0.55 * max(dot(nrm, SUN), 0.0);
        vec3 skin = uGlove[i] * light * (0.92 + 0.08 * vnoise(p * 0.3, 21u));
        float a = 1.0 - smoothstep(-0.8, 0.8, s);
        col = mix(col, skin, a);
        depth = mix(depth, max(uDepthRange.x, depth * 0.45), a);
        isHand = max(isHand, a);
      }
    }
    return col;
  }

  void main() {
    vec2 p = vUv * uSize;
    vec2 g = mix(uView.xy, uView.zw, vUv);
    vec4 s = texture(uSlope, g);
    vec4 tr = texture(uTracers, g);
    vec2 slope = s.rg;

    // look through the moving surface: deeper things are bent further
    float d0 = mix(uDepthRange.x, uDepthRange.y, texture(uBed, vUv, 2.0).a);
    vec2 look = p + slope * (d0 * ${WATER.bend.toFixed(4)}) / uMpp;
    float depth, isHand;
    vec3 albedo = underAt(look, depth, isHand);

    // dappled sunlight through the leaves above, swaying slowly
    vec2 m = p * uMpp + 0.03 * vec2(sin(uTime * 0.31), cos(uTime * 0.23));
    float sun = smoothstep(0.40, 0.62, fbm(m / 0.3, 3u)) * uSun;
    float focus = max(1.0 + (s.b - 1.0) * (depth / uMeanDepth), 0.0);
    vec3 light = SKY + SUNLIGHT * (sun * focus);

    // sparkles from finds that catch the light
    vec3 sparkle = vec3(0.0);
    for (int i = 0; i < ${MAX_SPARKS}; i++) {
      if (i >= uSparkCount) break;
      vec4 sp = uSpark[i];
      vec2 q = (look - sp.xy) / sp.z;
      float tw = 0.6 + 0.4 * sin(uTime * 5.0 + float(i) * 1.7);
      float star = exp(-dot(q, q) * 3.0) * 0.5 + exp(-abs(q.x) * 9.0 - q.y * q.y * 1.5) * 0.4 + exp(-abs(q.y) * 9.0 - q.x * q.x * 1.5) * 0.4;
      sparkle += uSparkColor[i] * star * sp.w * tw;
    }

    vec3 keep = exp(-ABSORB * 2.0 * depth);
    vec3 under = (albedo * light + sparkle) * keep + BODY * (1.0 + 2.5 * sun) * (1.0 - keep);
    // mud clouds: billowy, drifting with the current
    float billow = 0.6 + 0.8 * vnoise((p * uMpp - vec2(0.25 * uTime, 0.0)) / 0.045, 13u);
    float murk = 1.0 - exp(-tr.g * 2.4 * uMurk * billow);
    under = mix(under, SILT * (SKY + SUNLIGHT * sun * 0.6), murk);

    vec3 n = normalize(vec3(-slope, 1.0));
    float fresnel = 0.02 + 0.98 * pow(1.0 - n.z, 5.0);
    float gap = smoothstep(0.40, 0.62, fbm((p * uMpp + slope * 0.05) / 0.3, 3u));
    vec3 sky = mix(vec3(0.05, 0.07, 0.05), vec3(0.80, 0.88, 0.95), gap);
    vec3 glint = vec3(pow(max(dot(n, SUN_HALF), 0.0), 500.0) * sun * 8.0);
    float foam = smoothstep(0.08, 0.7, tr.r);
    vec3 col = under + sky * fresnel + glint;
    col = mix(col, vec3(0.75, 0.80, 0.78) * (0.3 + 0.7 * sun + 0.15), foam * 0.6);

    // your sleeves, above the water
    for (int i = 0; i < 2; i++) {
      if (uHandC[i].z < 0.5) continue;
      float sl = sleeveShape(p, i);
      if (sl < 1.0) {
        float e = 1.5;
        vec2 grad = vec2(sleeveShape(p + vec2(e, 0.0), i) - sl, sleeveShape(p + vec2(0.0, e), i) - sl) / e;
        vec3 nrm = normalize(vec3(grad * (1.0 - clamp(-sl / 16.0, 0.0, 1.0)) * 1.3, 1.0));
        float folds = 0.9 + 0.1 * sin(dot(p, vec2(0.21, 0.13)) + vnoise(p * 0.05, 5u) * 6.0);
        vec3 cloth = uSleeve * (0.4 + 0.6 * max(dot(nrm, SUN), 0.0)) * folds * (0.5 + 0.5 * (SKY.g * 2.0 + sun * 0.5));
        col = mix(col, cloth, 1.0 - smoothstep(-0.8, 0.8, sl));
      }
    }

    col = col / (1.0 + 0.3 * col);
    vec2 v = vUv - 0.5;
    col *= 1.0 - 0.3 * dot(v, v);
    outColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
  }`;

/**
 * Copy one dig map into another of a different size. sx, sy: how much the
 * screen grew (new points / old points), so pits stay where the finds are.
 * Each map is { w, h, data } in cells of CREEK.digCell points.
 */
export function resampleDig(src, dst, sx = dst.w / src.w, sy = dst.h / src.h) {
  if (src.w === dst.w && src.h === dst.h && sx === 1 && sy === 1) { dst.data.set(src.data); return; }
  const at = (i, j) => src.data[j * src.w + i];
  for (let j = 0; j < dst.h; j++) {
    const y = Math.min(src.h - 1, Math.max(0, (j + 0.5) / sy - 0.5));
    const j0 = Math.floor(y), j1 = Math.min(src.h - 1, j0 + 1), fy = y - j0;
    for (let i = 0; i < dst.w; i++) {
      const x = Math.min(src.w - 1, Math.max(0, (i + 0.5) / sx - 0.5));
      const i0 = Math.floor(x), i1 = Math.min(src.w - 1, i0 + 1), fx = x - i0;
      dst.data[j * dst.w + i] = (at(i0, j0) * (1 - fx) + at(i1, j0) * fx) * (1 - fy) + (at(i0, j1) * (1 - fx) + at(i1, j1) * fx) * fy;
    }
  }
}

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: false, preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const water = createWater(gl, { width: CREEK.width, height: 0.55 });
  if (!water) return null;
  water.settings.flowDir = [1, 0];
  water.settings.depth = CREEK.meanDepth;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, VERT);
  function makeProgram(src) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  let prog;
  try {
    prog = { bed: makeProgram(BED), render: makeProgram(RENDER) };
  } catch (e) {
    console.warn('scene: shader problem', e);
    return null;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function texture(filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  let size = { w: 1, h: 1, dpr: 1 };
  let bed = null;            // { tex, fb, w, h }
  let bedDepth = null;       // Uint8Array of depths, for gameplay
  const digTex = texture(gl.LINEAR_MIPMAP_LINEAR);
  const itemsTex = texture(gl.LINEAR);
  let dig = null;            // { w, h, data: Float32Array (metres), bytes: Uint8Array }
  let itemsDirty = true;
  const itemsCanvas = document.createElement('canvas');

  const hands = [0, 1].map((i) => ({
    visible: false, wrist: [0, 0], dir: [0, 1], elbow: [0, -100], shoulder: [0, -200],
    grip: 0, side: i === 0 ? 1 : -1, glove: [0.88, 0.66, 0.55],
  }));
  const sparks = [];         // { x, y, size, strength, color: [r,g,b] }
  const sparkData = new Float32Array(MAX_SPARKS * 4);
  const sparkColor = new Float32Array(MAX_SPARKS * 3);

  const scene = {
    gl, water, hands, sparks, itemsCanvas,
    sun: 1,
    murk: 1,
    sleeve: [0.16, 0.24, 0.36],
    get size() { return size; },
    get mpp() { return CREEK.width / size.w; },
    get dig() { return dig; },

    /** Change the screen size. The pits you've dug are kept, stretched to fit (as the finds are). */
    resize(w, h, dpr) {
      const old = dig, oldSize = size;
      size = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      water.resize(CREEK.width, CREEK.width * h / w);
      const dw = Math.ceil(w / CREEK.digCell), dh = Math.ceil(h / CREEK.digCell);
      dig = { w: dw, h: dh, data: new Float32Array(dw * dh), bytes: new Uint8Array(dw * dh), dirty: true, version: (old?.version ?? 0) + 1 };
      if (old) resampleDig(old, dig, w / oldSize.w, h / oldSize.h);
      itemsCanvas.width = Math.round(w * Math.min(dpr, 2));
      itemsCanvas.height = Math.round(h * Math.min(dpr, 2));
      itemsDirty = true;
    },

    /** Build the stream bed for a dig spot. */
    makeBed(seed, stoneSize = 40) {
      const scale = Math.min(size.dpr, 1.25);
      const bw = Math.round(size.w * scale), bh = Math.round(size.h * scale);
      if (bed) { gl.deleteTexture(bed.tex); gl.deleteFramebuffer(bed.fb); }
      const tex = texture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(prog.bed.p);
      gl.bindVertexArray(vao);
      const u = prog.bed.u;
      gl.uniform1f(u.uPx, 1 / scale);
      gl.uniform2f(u.uSize, size.w, size.h);
      gl.uniform1f(u.uStone, stoneSize);
      gl.uniform1ui(u.uSeed, seed >>> 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // read the depths back once, so the game knows how deep it is everywhere
      const px = new Uint8Array(bw * bh * 4);
      gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
      bedDepth = { w: bw, h: bh, a: new Uint8Array(bw * bh) };
      for (let i = 0; i < bw * bh; i++) bedDepth.a[i] = px[i * 4 + 3];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      bed = { tex, fb, w: bw, h: bh };
      water.setBed(tex, CREEK.shallowest, CREEK.deepest);
      water.clear();
    },

    /** Fill in every pit (for a fresh spot). */
    clearDig() {
      dig.data.fill(0);
      dig.dirty = true;
      dig.version += 1;
      dig.dirtySettle = false;
    },

    /** Water depth (metres) over the natural bed at a point (points, y up). */
    bedDepthAt(x, y) {
      if (!bedDepth) return CREEK.meanDepth;
      const i = Math.min(bedDepth.w - 1, Math.max(0, Math.floor(x / size.w * bedDepth.w)));
      const j = Math.min(bedDepth.h - 1, Math.max(0, Math.floor(y / size.h * bedDepth.h)));
      return CREEK.shallowest + (CREEK.deepest - CREEK.shallowest) * bedDepth.a[j * bedDepth.w + i] / 255;
    },

    markItems() { itemsDirty = true; },

    render(time) {
      const w = size.w, h = size.h;
      if (dig.dirty) {
        for (let i = 0; i < dig.data.length; i++) dig.bytes[i] = Math.min(255, Math.round(dig.data[i] / CREEK.digMax * 255));
        gl.bindTexture(gl.TEXTURE_2D, digTex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, dig.w, dig.h, 0, gl.RED, gl.UNSIGNED_BYTE, dig.bytes);
        gl.generateMipmap(gl.TEXTURE_2D);   // blurred copies, for the heaped rim around pits
        dig.dirty = false;
      }
      if (itemsDirty) {
        gl.bindTexture(gl.TEXTURE_2D, itemsTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, itemsCanvas);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        itemsDirty = false;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog.render.p);
      gl.bindVertexArray(vao);
      const u = prog.render.u;
      const bindT = (name, tex, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u[name], unit); };
      const t = water.textures;
      bindT('uSlope', t.slope, 0);
      bindT('uTracers', t.tracers, 1);
      bindT('uBed', bed.tex, 2);
      bindT('uDig', digTex, 3);
      bindT('uItems', itemsTex, 4);
      gl.uniform4f(u.uView, ...water.view);
      gl.uniform2f(u.uSize, w, h);
      gl.uniform1f(u.uMpp, CREEK.width / w);
      gl.uniform2f(u.uDepthRange, CREEK.shallowest, CREEK.deepest);
      gl.uniform1f(u.uMeanDepth, CREEK.meanDepth);
      gl.uniform1f(u.uDigMax, CREEK.digMax);
      gl.uniform2f(u.uDigTexel, 1 / dig.w, 1 / dig.h);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uSun, scene.sun);
      gl.uniform1f(u.uMurk, scene.murk);
      const A = new Float32Array(8), B = new Float32Array(8), Cc = new Float32Array(8), G = new Float32Array(6);
      hands.forEach((hd, i) => {
        A.set([hd.wrist[0], hd.wrist[1], hd.dir[0], hd.dir[1]], i * 4);
        B.set([hd.elbow[0], hd.elbow[1], hd.shoulder[0], hd.shoulder[1]], i * 4);
        Cc.set([hd.grip, hd.side, hd.visible ? 1 : 0, 0], i * 4);
        G.set(hd.glove, i * 3);
      });
      gl.uniform4fv(u['uHandA[0]'], A);
      gl.uniform4fv(u['uHandB[0]'], B);
      gl.uniform4fv(u['uHandC[0]'], Cc);
      gl.uniform3fv(u['uGlove[0]'], G);
      gl.uniform3fv(u.uSleeve, scene.sleeve);
      const n = Math.min(sparks.length, MAX_SPARKS);
      for (let i = 0; i < n; i++) {
        const s = sparks[i];
        sparkData.set([s.x, s.y, s.size, s.strength], i * 4);
        sparkColor.set(s.color, i * 3);
      }
      gl.uniform4fv(u['uSpark[0]'], sparkData);
      gl.uniform3fv(u['uSparkColor[0]'], sparkColor);
      gl.uniform1i(u.uSparkCount, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return scene;
}
