/* =====================================================================
   WATER: a reusable, real-physics water surface for WebGL 2.

   What it does
   - Waves: the surface is split into waves of every size and direction
     (a Fourier transform). Each moves at exactly the speed real water
     gives it (gravity, surface tension, finite depth), and viscosity
     calms the smallest ones.
   - Current: the water flows in any direction. The average current
     carries every wave exactly; on top of that the current speeds up
     over shallow ground, slows in deep pools, wanders and curls into
     eddies that drift downstream.
   - Touch: anything can press on the surface (fingers, hands, feet,
     rocks...). A push has a position, size and pressure; held still in
     a current it leaves a wake, moved it ploughs through the water.
   - Tracers carried by the current: foam/bubbles, and silt (mud clouds).

   What it gives you (to draw however you like)
   - slope:   r,g = surface slope (dh/dx, dh/dy), b = how much the waves
              focus light onto the bed (caustics, 1 = normal)
   - flow:    r,g = current velocity (m/s), b = chop, a = stone close under the surface
   - tracers: r = foam, g = silt
   All three cover a grid a bit bigger than your water area; `view` is
   the part of those textures that matches your area (0..1 uv rect).

   Coordinates: metres, from the bottom-left corner of your water area,
   x to the right and y up.

   See README.md in this folder for how to use it.
   ===================================================================== */

// Real water (SI units). Change these and it stops behaving like water.
export const WATER = {
  gravity: 9.81,          // m/s²
  tension: 0.0728 / 1000, // surface tension ÷ density, m³/s²
  viscosity: 1.0e-6,      // m²/s
  density: 1000,          // kg/m³
  bend: 1 - 1 / 1.333,    // how far light drifts sideways per metre of depth, per unit of slope
};

export const MAX_PUSHES = 48;

// Live settings: change any of these at any time.
export function defaultWaterSettings() {
  return {
    depth: 0.3,           // average depth, metres
    flowSpeed: 0.3,       // average current, m/s
    flowDir: [1, 0],      // which way the current runs
    swirl: 1,             // how much the current wanders and eddies (0 = smooth)
    eddySize: 0.16,       // metres
    rough: 1,             // chop over shallow ground, humps over stones
    fade: 0.35,           // extra calming of waves, per second
    breeze: 0.6,          // gentle wind waves (0 = none)
    breezeWavelength: 0.16, // metres
    caustics: 2.5,        // lens strength for light focusing (1 = real for the depth)
    foamRate: 1,          // foam made where the water tumbles
    foamLife: 2.5,        // seconds before bubbles pop
    siltLife: 7,          // seconds before silt settles out of the water
    soak: 25,             // how hard the hidden border soaks up waves
  };
}

function chooseGrid(width, height, maxCell) {
  // The grid sides must be powers of two. The area covers at most 75% of
  // each side; the rest is a hidden border that soaks up departing waves.
  const side = (m) => Math.min(1024, Math.max(64, 2 ** Math.ceil(Math.log2(m / maxCell / 0.75))));
  const nx = side(width), ny = side(height);
  const dx = Math.max(width / (0.75 * nx), height / (0.75 * ny)); // metres per cell
  const w = width / dx, h = height / dx;                            // the area, in cells
  return { nx, ny, dx, w, h, x0: (nx - w) / 2, y0: (ny - h) / 2, width, height };
}

const glslFloat = (x) => x.toExponential(6);

const HEADER = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec2 vUv;
  out vec4 outColor;
  vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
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
  float vnoise3(vec3 x) {
    float z = floor(x.z), t = fract(x.z);
    t = t * t * (3.0 - 2.0 * t);
    return mix(vnoise(x.xy, uint(int(z) + 100000)), vnoise(x.xy, uint(int(z) + 100001)), t);
  }
`;

const VERT = `#version 300 es
  in vec2 aPos;
  out vec2 vUv;
  void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// One stage of a fast Fourier transform, along x or y.
const FFT = HEADER + `
  uniform sampler2D uIn;
  uniform sampler2D uTwiddle;
  uniform int uN;
  uniform int uHalf;
  uniform int uStride;
  uniform bool uVertical;
  uniform bool uInverse;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int i = uVertical ? p.y : p.x;
    int m = uHalf * 2;
    int e = (i / m) * uHalf + (i % uHalf);
    int o = e + uN / 2;
    vec2 a = texelFetch(uIn, uVertical ? ivec2(p.x, e) : ivec2(e, p.y), 0).rg;
    vec2 b = texelFetch(uIn, uVertical ? ivec2(p.x, o) : ivec2(o, p.y), 0).rg;
    vec2 t = texelFetch(uTwiddle, ivec2((i % m) * uStride, 0), 0).rg;
    if (uInverse) t.y = -t.y;
    outColor = vec4(a + cmul(t, b), 0.0, 1.0);
  }`;

// The current at each spot. Out: velocity (m/s), chop, stone-under-surface.
const FLOW = HEADER + `
  uniform sampler2D uBed;      // a = depth, 0 (shallow) .. 1 (deep), over the water area
  uniform bool uHasBed;
  uniform vec4 uRect;
  uniform float uDx;
  uniform float uTime;
  uniform float uFlow;
  uniform vec2 uDir;
  uniform float uSwirl;
  uniform float uEddy;
  uniform vec2 uDepthRange;
  uniform float uMeanDepth;
  void main() {
    vec2 c = gl_FragCoord.xy;
    vec2 uv = clamp((c - uRect.xy) / (uRect.zw - uRect.xy), 0.0, 1.0);
    float near = uHasBed ? textureLod(uBed, uv, 3.0).a : 0.5;
    float wide = uHasBed ? textureLod(uBed, uv, 6.0).a : 0.5;
    float depth = uHasBed ? mix(uDepthRange.x, uDepthRange.y, wide) : uMeanDepth;

    // the same water squeezes faster through shallow parts and slows in deep pools
    float speed = uFlow * clamp(pow(uMeanDepth / max(depth, 0.02), 0.7), 0.45, 2.2);

    // wandering and eddies from a smooth random stream function (never piles water up)
    vec2 m = c * uDx - uDir * (uFlow * uTime * 0.85);
    vec3 q = vec3(m / uEddy, uTime * 0.12);
    float e = 0.05;
    float gx = vnoise3(q + vec3(e, 0.0, 0.0)) - vnoise3(q - vec3(e, 0.0, 0.0));
    float gy = vnoise3(q + vec3(0.0, e, 0.0)) - vnoise3(q - vec3(0.0, e, 0.0));
    vec2 swirl = vec2(gy, -gx) / (2.0 * e);

    vec2 u = uDir * speed + swirl * (0.4 * uFlow * uSwirl);
    float rock = uHasBed ? clamp((wide - near) * 4.0, 0.0, 1.0) : 0.0;
    float chop = clamp(speed / max(uFlow, 1e-3) - 0.9, 0.0, 1.2) + rock;
    outColor = vec4(u, chop, rock);
  }`;

// Moves every wave forward at its real speed; pushes, breeze, and the average current.
const EVOLVE = HEADER + `
  uniform sampler2D uSpec;
  uniform ivec2 uN;
  uniform vec2 uDk;
  uniform float uDt;
  uniform float uDepth;
  uniform float uFade;
  uniform float uKMax;
  uniform vec2 uDrift;
  uniform vec4 uPush[${MAX_PUSHES}];      // x, y (cells), seconds before the end of the step, pressure x time x area
  uniform float uPushSize[${MAX_PUSHES}]; // radius², m²
  uniform int uPushCount;
  uniform float uBreeze;
  uniform float uBreezeK;
  uniform vec2 uWind;
  uniform uint uSeed;
  const float G = ${WATER.gravity.toFixed(4)};
  const float TENSION = ${glslFloat(WATER.tension)};
  const float VISCOSITY = ${glslFloat(WATER.viscosity)};
  const float DENSITY = ${WATER.density.toFixed(1)};
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 q = (uN - p) % uN;
    vec2 z = texelFetch(uSpec, p, 0).rg;
    vec2 zq = texelFetch(uSpec, q, 0).rg;
    zq.y = -zq.y;
    vec2 H = 0.5 * (z + zq);
    vec2 D = 0.5 * (z - zq);
    vec2 V = vec2(D.y, -D.x);

    ivec2 idx = p - uN * ivec2(greaterThanEqual(p, uN / 2));
    vec2 kv = vec2(idx) * uDk;
    float k = length(kv);
    float th = tanh(min(k * uDepth, 9.0)); // (tanh overflows on some GPUs for big inputs)
    float w = sqrt((G * k + TENSION * k * k * k) * th);

    float c = cos(w * uDt), s = sin(w * uDt);
    vec2 H2 = H * c + V * (w > 1e-4 ? s / w : uDt);
    vec2 V2 = V * c - H * (w * s);

    float gain = k * th / DENSITY;
    if (gain > 0.0) {
      for (int i = 0; i < ${MAX_PUSHES}; i++) {
        if (i >= uPushCount) break;
        vec4 f = uPush[i];
        float turns = fract(float(idx.x) * f.x / float(uN.x) + float(idx.y) * f.y / float(uN.y));
        float ph = -6.283185307179586 * turns;
        vec2 J = -gain * exp(-0.5 * k * k * uPushSize[i]) * f.w * vec2(cos(ph), sin(ph));
        float tc = cos(w * f.z), ts = sin(w * f.z);
        H2 += J * (w > 1e-4 ? ts / w : f.z);
        V2 += J * tc;
      }
    }

    if (uBreeze > 0.0 && k > 0.0) {
      bool mine = p.y < q.y || (p.y == q.y && p.x <= q.x);
      vec2 kc = mine ? kv : -kv;
      vec2 rnd = rand2(uvec2(mine ? p : q) + uvec2(uSeed, uSeed * 7919u)) - 0.5;
      float lk = log(k / uBreezeK);
      float along = dot(kc / k, uWind);
      vec2 dH = rnd * (uBreeze * exp(-4.0 * lk * lk) * along * along * sqrt(max(uDt, 0.0)));
      float sw = along > 0.0 ? w : -w;
      vec2 dV = vec2(sw * dH.y, -sw * dH.x);
      if (p == q) { dH.y = 0.0; dV = vec2(0.0); }
      else if (!mine) { dH.y = -dH.y; dV.y = -dV.y; }
      H2 += dH;
      V2 += dV;
    }

    float dph = -dot(kv, uDrift);
    vec2 carry = vec2(cos(dph), sin(dph));
    H2 = cmul(H2, carry);
    V2 = cmul(V2, carry);

    float r = k / uKMax;
    float keep = exp(-(2.0 * VISCOSITY * k * k + uFade + 60.0 * r * r * r * r * r * r) * uDt);
    outColor = vec4(H2 * keep + vec2(-V2.y, V2.x) * keep, 0.0, 1.0);
  }`;

// Back on the water itself: the uneven part of the current, chop, stones, and the soaking border.
const SPATIAL = HEADER + `
  uniform sampler2D uIn;
  uniform sampler2D uFlow;
  uniform ivec2 uN;
  uniform vec4 uRect;
  uniform float uScale;
  uniform float uSoak;
  uniform float uDt;
  uniform float uDx;
  uniform vec2 uMean;
  uniform float uChop;
  uniform float uRock;
  uniform uint uSeed;
  vec2 at(ivec2 p) { return texelFetch(uIn, (p + uN) % uN, 0).rg; }
  vec2 smoothAt(vec2 pos) {
    pos -= 0.5;
    vec2 i = floor(pos), t = pos - i;
    vec2 w0 = t * (-0.5 + t * (1.0 - 0.5 * t));
    vec2 w1 = 1.0 + t * t * (-2.5 + 1.5 * t);
    vec2 w2 = t * (0.5 + t * (2.0 - 1.5 * t));
    vec2 w3 = t * t * (-0.5 + 0.5 * t);
    float wx[4] = float[4](w0.x, w1.x, w2.x, w3.x);
    float wy[4] = float[4](w0.y, w1.y, w2.y, w3.y);
    ivec2 b = ivec2(i) - 1;
    vec2 sum = vec2(0.0);
    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) sum += at(b + ivec2(x, y)) * (wx[x] * wy[y]);
    return sum;
  }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec2 c = vec2(p) + 0.5;
    vec2 outside = max(max(uRect.xy - c, c - uRect.zw), 0.0) / max(uRect.xy, vec2(1.0));
    float t = clamp(max(outside.x, outside.y), 0.0, 1.0);
    float on = 1.0 - smoothstep(0.0, 0.1, t);
    vec4 f = texelFetch(uFlow, p, 0);
    vec2 move = (f.xy - uMean) * on * uDt / uDx;
    vec2 z = dot(move, move) > 1e-6 ? smoothAt(c - move) : at(p);
    z *= uScale;
    z.y += uChop * f.z * (vnoise(c / 3.0, uSeed) - 0.5) * sqrt(max(uDt, 0.0)) * on;
    z.y += uRock * f.w * dot(f.xy, f.xy) * uDt * on;
    outColor = vec4(z * exp(-uSoak * t * t), 0.0, 1.0);
  }`;

// Slopes and caustic focus.
const SLOPE = HEADER + `
  uniform sampler2D uIn;
  uniform ivec2 uN;
  uniform float uDx;
  uniform float uBendDepth;
  uniform float uLens;
  float h(ivec2 p) { return texelFetch(uIn, (p + uN) % uN, 0).r; }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    float c = h(p);
    float l = h(p - ivec2(1, 0)), r = h(p + ivec2(1, 0));
    float d = h(p - ivec2(0, 1)), u = h(p + ivec2(0, 1));
    vec2 slope = vec2(r - l, u - d) / (2.0 * uDx);
    float a = uBendDepth * uLens / (uDx * uDx);
    float hxx = (r - 2.0 * c + l) * a;
    float hyy = (u - 2.0 * c + d) * a;
    float hxy = (h(p + ivec2(1, 1)) - h(p + ivec2(1, -1)) - h(p + ivec2(-1, 1)) + h(p + ivec2(-1, -1))) * 0.25 * a;
    float squeeze = (1.0 + hxx) * (1.0 + hyy) - hxy * hxy;
    outColor = vec4(slope, min(1.0 / max(abs(squeeze), 0.15), 6.0), 1.0);
  }`;

// Foam and silt carried by the current.
const TRACERS = HEADER + `
  uniform sampler2D uTracers;
  uniform sampler2D uFlow;
  uniform ivec2 uN;
  uniform vec4 uRect;
  uniform float uDt;
  uniform float uDx;
  uniform float uFoamRate;
  uniform float uFoamLife;
  uniform float uSiltLife;
  uniform uint uSeed;
  uniform vec4 uSrc[${MAX_PUSHES}];   // x, y, radius (cells), bubbles per second
  uniform float uSrcSilt[${MAX_PUSHES}]; // silt per second
  uniform int uSrcCount;
  void main() {
    vec2 c = gl_FragCoord.xy;
    vec4 f = texelFetch(uFlow, ivec2(c), 0);
    vec2 tr = texture(uTracers, (c - f.xy * uDt / uDx) / vec2(uN)).rg;
    float foam = tr.r * exp(-uDt / uFoamLife);
    float silt = tr.g * exp(-uDt / uSiltLife);
    bool onScreen = all(greaterThan(c, uRect.xy)) && all(lessThan(c, uRect.zw));
    float chance = onScreen ? (0.6 * f.w * f.w + 0.03 * max(f.z - 0.8, 0.0)) * uFoamRate * uDt : 0.0;
    if (hash1(c, uSeed) < chance) foam += 0.7;
    for (int i = 0; i < ${MAX_PUSHES}; i++) {
      if (i >= uSrcCount) break;
      vec4 s = uSrc[i];
      float d = length(c - s.xy) / max(s.z, 0.5);
      if (d < 1.3 && hash1(c + 0.37, uSeed + 7u) < s.w * uDt) foam += 0.5;
      silt += uSrcSilt[i] * uDt * exp(-1.5 * d * d);
    }
    outColor = vec4(min(foam, 1.5), min(silt, 4.0), 0.0, 1.0);
  }`;

/**
 * Create a water surface. `gl` must be a WebGL 2 context with EXT_color_buffer_float.
 * Returns null if this device can't run it.
 */
export function createWater(gl, { width = 1, height = 1, maxCell = 0.005 } = {}) {
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const settings = defaultWaterSettings();

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, VERT);
  function makeProgram(fragSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragSrc));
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
    prog = {
      fft: makeProgram(FFT), flow: makeProgram(FLOW), evolve: makeProgram(EVOLVE),
      spatial: makeProgram(SPATIAL), slope: makeProgram(SLOPE), tracers: makeProgram(TRACERS),
    };
  } catch (e) {
    console.warn('water: shader problem', e);
    return null;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function makeTexture(w, h, internal, format, type, filter, data) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  function makeTarget(w, h, internal, format, type, filter) {
    const tex = makeTexture(w, h, internal, format, type, filter);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h, ok };
  }
  function freeTarget(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } }

  let grid = null;
  let pair = [], spec = null, slopes = null, flow = null, tracers = [], twiddle = null;
  let bed = null, bedRange = [0.03, 0.6];
  let seed = 1, time = 0;

  function run(program, target, setUniforms) {
    gl.useProgram(program.p);
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    gl.viewport(0, 0, target.w, target.h);
    setUniforms(program.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function bind(u, name, tex, unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u[name], unit);
  }
  const other = (t) => (t === pair[0] ? pair[1] : pair[0]);
  const nextSeed = () => (seed = (seed * 1103515245 + 12345) >>> 0);
  const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  function transform(src, inverse) {
    let cur = src;
    const nMax = Math.max(grid.nx, grid.ny);
    for (const vertical of [false, true]) {
      const n = vertical ? grid.ny : grid.nx;
      for (let half = 1; half < n; half *= 2) {
        const dst = other(cur);
        run(prog.fft, dst, (u) => {
          bind(u, 'uIn', cur.tex, 0);
          bind(u, 'uTwiddle', twiddle, 1);
          gl.uniform1i(u.uN, n);
          gl.uniform1i(u.uHalf, half);
          gl.uniform1i(u.uStride, nMax / (half * 2));
          gl.uniform1i(u.uVertical, vertical ? 1 : 0);
          gl.uniform1i(u.uInverse, inverse ? 1 : 0);
        });
        cur = dst;
      }
    }
    return cur;
  }

  const pushData = new Float32Array(MAX_PUSHES * 4);
  const pushSize = new Float32Array(MAX_PUSHES);
  const srcData = new Float32Array(MAX_PUSHES * 4);
  const srcSilt = new Float32Array(MAX_PUSHES);

  const water = {
    settings,
    get grid() { return grid; },
    get time() { return time; },
    /** Where your water area sits inside the textures (uv 0..1): [x0, y0, x1, y1]. */
    get view() { return [grid.x0 / grid.nx, grid.y0 / grid.ny, (grid.x0 + grid.w) / grid.nx, (grid.y0 + grid.h) / grid.ny]; },
    get textures() { return { slope: slopes.tex, flow: flow.tex, tracers: tracers[0].tex }; },

    /** Set the size of the water area in metres (rebuilds the grid and calms the water). */
    resize(w, h) {
      grid = chooseGrid(w, h, maxCell);
      [...pair, slopes, flow, ...tracers].forEach(freeTarget);
      if (twiddle) gl.deleteTexture(twiddle);
      const { nx, ny } = grid;
      pair = [0, 1].map(() => makeTarget(nx, ny, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST));
      slopes = makeTarget(nx, ny, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
      flow = makeTarget(nx, ny, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
      tracers = [0, 1].map(() => makeTarget(nx, ny, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR));
      spec = pair[0];
      const nMax = Math.max(nx, ny);
      const table = new Float32Array(nMax * 2);
      for (let j = 0; j < nMax; j++) {
        table[j * 2] = Math.cos(2 * Math.PI * j / nMax);
        table[j * 2 + 1] = -Math.sin(2 * Math.PI * j / nMax);
      }
      twiddle = makeTexture(nMax, 1, gl.RG32F, gl.RG, gl.FLOAT, gl.NEAREST, table);
      water.clear();
      return [...pair, slopes, flow, ...tracers].every((t) => t.ok);
    },

    /**
     * Tell the water about the ground under it: a mipmapped texture over the water
     * area whose alpha is depth, 0 = `shallowest` metres .. 1 = `deepest` metres.
     * Pass null for a flat bottom at settings.depth.
     */
    setBed(texture, shallowest, deepest) {
      bed = texture;
      if (shallowest !== undefined) bedRange = [shallowest, deepest];
    },

    /**
     * Move the water forward dt seconds.
     * pushes: [{ x, y, radius, pressure, duration, before, bubbles, silt }]
     *   x, y, radius in metres; pressure in pascals (positive pushes down) acting for
     *   `duration` seconds, ending `before` seconds before the end of this step;
     *   bubbles = foam made per second; silt = silt stirred up per second.
     */
    step(dt, pushes = []) {
      const g = grid, s = settings;
      const dir = unit(s.flowDir);
      const U = s.flowSpeed;
      const rect = [g.x0, g.y0, g.x0 + g.w, g.y0 + g.h];
      time += dt;

      run(prog.flow, flow, (u) => {
        if (bed) bind(u, 'uBed', bed, 0);
        gl.uniform1i(u.uHasBed, bed ? 1 : 0);
        gl.uniform4f(u.uRect, ...rect);
        gl.uniform1f(u.uDx, g.dx);
        gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uFlow, Math.max(U, 0.001));
        gl.uniform2f(u.uDir, dir[0], dir[1]);
        gl.uniform1f(u.uSwirl, s.swirl);
        gl.uniform1f(u.uEddy, s.eddySize);
        gl.uniform2f(u.uDepthRange, bedRange[0], bedRange[1]);
        gl.uniform1f(u.uMeanDepth, s.depth);
      });

      const n = Math.min(pushes.length, MAX_PUSHES);
      for (let i = 0; i < n; i++) {
        const p = pushes[i];
        const r = Math.max(p.radius / g.dx, 0.5);           // cells
        const before = p.before || 0;
        // where the push sits once the current has carried it to the end of the step
        const cx = g.x0 + p.x / g.dx + dir[0] * U * before / g.dx;
        const cy = g.y0 + p.y / g.dx + dir[1] * U * before / g.dx;
        pushData.set([cx, cy, before, (p.pressure || 0) * (p.duration ?? dt) * 2 * Math.PI * r * r], i * 4);
        pushSize[i] = (r * g.dx) ** 2;
        srcData.set([cx, cy, r, p.bubbles || 0], i * 4);
        srcSilt[i] = p.silt || 0;
      }

      const evolved = other(spec);
      run(prog.evolve, evolved, (u) => {
        bind(u, 'uSpec', spec.tex, 0);
        gl.uniform2i(u.uN, g.nx, g.ny);
        gl.uniform2f(u.uDk, 2 * Math.PI / (g.nx * g.dx), 2 * Math.PI / (g.ny * g.dx));
        gl.uniform1f(u.uDt, dt);
        gl.uniform1f(u.uDepth, s.depth);
        gl.uniform1f(u.uFade, s.fade);
        gl.uniform1f(u.uKMax, 0.75 * Math.PI / g.dx);
        gl.uniform2f(u.uDrift, dir[0] * U * dt, dir[1] * U * dt);
        gl.uniform4fv(u['uPush[0]'], pushData);
        gl.uniform1fv(u['uPushSize[0]'], pushSize);
        gl.uniform1i(u.uPushCount, n);
        const gust = 0.55 + 0.45 * Math.sin(time * 0.37) * Math.sin(time * 0.23 + 1);
        gl.uniform1f(u.uBreeze, s.breeze * gust * 6e-5 * g.nx * g.ny);
        gl.uniform1f(u.uBreezeK, 2 * Math.PI / s.breezeWavelength);
        gl.uniform2f(u.uWind, dir[0], dir[1]);
        gl.uniform1ui(u.uSeed, nextSeed());
      });

      const surface = transform(evolved, true);
      const moved = other(surface);
      run(prog.spatial, moved, (u) => {
        bind(u, 'uIn', surface.tex, 0);
        bind(u, 'uFlow', flow.tex, 1);
        gl.uniform2i(u.uN, g.nx, g.ny);
        gl.uniform4f(u.uRect, ...rect);
        gl.uniform1f(u.uScale, 1 / (g.nx * g.ny));
        gl.uniform1f(u.uSoak, s.soak * dt);
        gl.uniform1f(u.uDt, dt);
        gl.uniform1f(u.uDx, g.dx);
        gl.uniform2f(u.uMean, dir[0] * U, dir[1] * U);
        gl.uniform1f(u.uChop, s.rough * 0.004);
        gl.uniform1f(u.uRock, s.rough * 2);
        gl.uniform1ui(u.uSeed, nextSeed());
      });
      run(prog.slope, slopes, (u) => {
        bind(u, 'uIn', moved.tex, 0);
        gl.uniform2i(u.uN, g.nx, g.ny);
        gl.uniform1f(u.uDx, g.dx);
        gl.uniform1f(u.uBendDepth, s.depth * WATER.bend);
        gl.uniform1f(u.uLens, s.caustics);
      });

      const [trIn, trOut] = tracers;
      run(prog.tracers, trOut, (u) => {
        bind(u, 'uTracers', trIn.tex, 0);
        bind(u, 'uFlow', flow.tex, 1);
        gl.uniform2i(u.uN, g.nx, g.ny);
        gl.uniform4f(u.uRect, ...rect);
        gl.uniform1f(u.uDt, dt);
        gl.uniform1f(u.uDx, g.dx);
        gl.uniform1f(u.uFoamRate, s.foamRate);
        gl.uniform1f(u.uFoamLife, s.foamLife);
        gl.uniform1f(u.uSiltLife, s.siltLife);
        gl.uniform1ui(u.uSeed, nextSeed());
        gl.uniform4fv(u['uSrc[0]'], srcData);
        gl.uniform1fv(u['uSrcSilt[0]'], srcSilt);
        gl.uniform1i(u.uSrcCount, n);
      });
      tracers = [trOut, trIn];

      spec = transform(moved, false);
    },

    /** Calm, clear water. */
    clear() {
      for (const t of [...pair, slopes, ...tracers]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        if (t === slopes) gl.clearColor(0, 0, 1, 1);
        else gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    },

    dispose() {
      [...pair, slopes, flow, ...tracers].forEach(freeTarget);
      if (twiddle) gl.deleteTexture(twiddle);
      Object.values(prog).forEach((p) => gl.deleteProgram(p.p));
      gl.deleteVertexArray(vao);
    },
  };

  if (!water.resize(width, height)) return null;
  return water;
}
