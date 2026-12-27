// Every shader in the game. Forked from Lampblack, so the two games share one hand: the same cuts,
// the same ink. What is new here is a sun, a sea that comes and goes, and what it is like under it.
//
// Keep loops free of indexed constants: no uniform array read with a loop counter, no i == 0 ? a : b
// tables. This game hung an AMD Radeon Pro 5600M twice (Chromium 156, Metal) with a constant read at
// base + 0x3f800000, the bits of 1.0f, which points at such a loop being compiled wrongly.
//
// The look: ink is the default state of the world. Light does not brighten a
// picture, it cuts one out. Tone moves in a few flat steps and the borders
// between steps are engraved lines that swell and taper with the light.
import { T, K } from './defs.64c81e04d1.js';

export const RW = 56, RH = 40;       // tile window around the camera
export const LT = 12;                // light map pixels per tile
const C = `
#define T ${T.toFixed(1)}
#define K ${K.toFixed(3)}
#define RW ${RW.toFixed(1)}
#define RH ${RH.toFixed(1)}
#define YMIN -1.0
#define YSPAN 9.0
`;

// uMap, filtered: r how high the sea bed lies, g how tall what stands there is (over 4), b roofed over, a the tallest thing between there and the sun.
const MAP = `
uniform sampler2D uMap;
vec4 mapAt(vec2 w, vec2 region){ return texture(uMap, (w - region) / vec2(RW, RH)); }
`;
const NOISE = `
uniform sampler2D uNoise;   // r: white, g: smooth, b: blotch, a: engraving threshold (nearest)
uniform sampler2D uNoiseL;  // the same, filtered
float h21(vec2 p){ return texture(uNoise, (p + 0.5) / 256.0).r; }
float sm(vec2 p){ return texture(uNoiseL, p / 256.0).g; }
float bl(vec2 p){ return texture(uNoiseL, p / 256.0).b; }
`;

export const FULL_VS = `out vec2 vUv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// ---- occlusion: walls in r, things that throw shadows in g ----------------
export const OCC_FS = `${C}
in vec2 vUv; out vec4 o; uniform sampler2D uTiles;
float w(vec2 t){ return step(0.5 / 255.0, texture(uTiles, (t + 0.5) / vec2(RW, RH)).g); }
void main(){
  vec2 p = vUv * vec2(RW, RH) - 0.5; vec2 i = floor(p), f = fract(p);
  float a = mix(mix(w(i), w(i + vec2(1, 0)), f.x), mix(w(i + vec2(0, 1)), w(i + vec2(1, 1)), f.x), f.y);
  o = vec4(smoothstep(0.5, 0.82, a), 0.0, 0.0, 1.0);
}`;
export const BLOB_VS = `${C}
layout(location=0) in vec4 aBlob; out vec2 vP; out float vA; uniform vec2 uRegion;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; vP = c; vA = aBlob.w;
  vec2 p = (aBlob.xy - uRegion + c * aBlob.z) / vec2(RW, RH); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
export const BLOB_FS = `in vec2 vP; in float vA; out vec4 o; void main(){ float d = dot(vP, vP); if (d > 1.0) discard; o = vec4(0.0, smoothstep(1.0, 0.45, d) * vA, 0.0, 1.0); }`;

// ---- lights: one quad each, marching the occlusion map back to the source --
export const LIGHT_VS = `${C}
layout(location=0) in vec4 aL; layout(location=1) in vec4 aC; out vec2 vW; flat out vec4 vL; flat out vec4 vC; uniform vec2 uRegion;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; vW = aL.xy + c * aL.z; vL = aL; vC = aC;
  vec2 p = (vW - uRegion) / vec2(RW, RH); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const RAY = `${C}
uniform sampler2D uOcc; uniform vec2 uRegion; uniform int uSteps; flat in vec4 vL;
vec2 trace(vec2 vW, vec2 d, float L){
  float dens = 0.0, ent = 0.0; int N = uSteps; float st = L / float(N); vec2 s = d / float(N);
  vec2 p = vW + s * 0.5;
  for (int i = 0; i < N; i++) {
    vec2 oc = texture(uOcc, (p - uRegion) / vec2(RW, RH)).rg;
    dens += oc.r * st; float left = L - (float(i) + 0.5) * st;
    if (oc.g > 0.0) ent = max(ent, oc.g * smoothstep(vL.w, vL.w + 0.25, left) * smoothstep(0.0, 0.18, L - left)); p += s;
  }
  return vec2(exp(-dens * 3.4), ent);
}`;
export const RAY_VS = `layout(location=0) in vec4 aL; layout(location=1) in vec4 aBox; layout(location=2) in vec4 aClip; flat out vec4 vL; flat out vec2 vOff;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); vL = aL; vOff = aBox.xy;
  gl_Position = vec4((aBox.zw + mix(aClip.xy, aClip.zw, c)) / 512.0 - 1.0, 0.0, 1.0); }`;
export const RAY_FS = `${RAY}
flat in vec2 vOff; out vec4 o;
void main(){ vec2 w = uRegion + (gl_FragCoord.xy - vOff) / ${LT}.0, d = vL.xy - w; float L = length(d); if (L > vL.z + 0.01) discard;
  vec2 a = floor(trace(w, d, L) * 65535.0 + 0.5); o = vec4(floor(a / 256.0), mod(a, 256.0)) / 255.0;
}`;
export const LIGHT_FS = `${RAY}
in vec2 vW; flat in vec4 vC; uniform sampler2D uRays;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oD;
void main(){
  vec2 d = vL.xy - vW; float L = length(d), q = L / vL.z; if (q >= 1.0) discard;
  float fall = 1.0 - q * q; fall = fall * fall * (0.8 / (1.0 + L * L * 0.12) + 0.95 / (1.0 + L * L * 0.75));
  vec2 a;
#ifdef DIRECT
  if (vC.w < 0.0) a = trace(vW, d, L);
  else
#endif
  { int k = int(vC.w); ivec2 off = ivec2(k & 2047, k >> 11) - 1024; vec4 r = texelFetch(uRays, ivec2(gl_FragCoord.xy) + off, 0); a = (r.xy * 256.0 + r.zw) / 257.0; }
  float wallT = a.x, ent = a.y;
  vec3 c = vC.rgb * fall * wallT;
  oA = vec4(c, 1.0); oB = vec4(c * (1.0 - ent * 0.82), 1.0);
  float l = dot(c, vec3(0.4, 0.45, 0.15)); oD = vec4(d / max(L, 0.25) * l, l, 1.0);
}`;

// ---- ground ----------------------------------------------------------------
// Printed three ways, and they agree to the pixel. MODE 0 can draw anything. MODE 1 is for a tile with nothing but its own
// kind all round it, up where no tide reaches: it need not go looking for a ragged edge. MODE 2 is the same, down on the sand.
export const TILE_VS = `${C}
layout(location=0) in vec4 aT; uniform vec2 uCam, uRes, uRegion, uKeep; flat out vec3 vPx;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  if (uKeep.x > 0.0) { vPx = vec3((aT.xy + uRegion - aT.zw) * T, 1.0); gl_Position = vec4((aT.zw + c) / uKeep * 2.0 - 1.0, 0.0, 1.0); return; } // a tile printed once, to be kept: where it is, and which pigeonhole
  vPx = vec3(floor(uCam * T + 0.5) - floor(uRes * 0.5) + vec2(0.0, uRes.y - 1.0), -1.0); vec2 s = (mix(aT.xy, aT.zw, c) + uRegion) * T - floor(uCam * T + 0.5) + floor(uRes * 0.5); gl_Position = vec4(s.x / uRes.x * 2.0 - 1.0, 1.0 - s.y / uRes.y * 2.0, ${(1 - 2 * (1 / 9)).toFixed(6)}, 1.0); }`;
const FLOOR = `${C}${NOISE}${MAP}
 flat in vec3 vPx; uniform vec2 uRegion; uniform sampler2D uTiles, uPal; uniform float uTime, uTide, uUnder, uWet, uEve, uHour; uniform vec4 uStep[8], uDial; uniform float uSplash;
float bedAt(vec2 px){ return mapAt(px / T, uRegion).r + (sm(px * 1.5 + 5.0) - 0.5) * 0.05 + (sm(px * 5.0) - 0.5) * 0.014; }
float seaAt(vec2 px){ return uTide + 0.009 * sin(uTime * 0.8 + px.x * 0.02 + sm(px * vec2(0.25, 0.1)) * 9.0) + 0.004 * sin(uTime * 1.9 + px.x * 0.05); }
bool dived(vec2 px){ return uUnder > 0.999 || (uUnder > 0.0 && h21(floor(px / 3.0)) < uUnder); }
bool tidal(vec2 px){ float raw = mapAt(px / T, uRegion).r; if (raw > 0.93 || dived(px)) return false; return bedAt(px) < seaAt(px); }
float ring(vec2 w, vec4 q){ return smoothstep(0.09, 0.0, abs(length((w - q.xy) * vec2(1.0, 1.25)) - q.z)) * q.w; }
float rings(vec2 w){ return uSplash < 0.5 ? 0.0 : max(max(max(ring(w, uStep[0]), ring(w, uStep[1])), max(ring(w, uStep[2]), ring(w, uStep[3]))), max(max(ring(w, uStep[4]), ring(w, uStep[5])), max(ring(w, uStep[6]), ring(w, uStep[7])))); } // mostly there are none
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec4 tile(vec2 p){ return texture(uTiles, (floor(p) - uRegion + 0.5) / vec2(RW, RH)); }
int typ(vec2 p){ return int(tile(p).r * 255.0 + 0.5); }
vec3 pal(int t, int k){ return texelFetch(uPal, ivec2(k, t), 0).rgb; }
bool built(int t){ return t == 7 || t == 8 || (t >= 14 && t <= 20) || (t >= 23 && t <= 27) || (t >= 29 && t <= 34); }
bool wetT(int t){ return t == 11 || t == 12 || t == 13; }
#if MODE > 0
int gT;   // what this tile is, and every tile that touches it
int ground(vec2 px){ return gT; }
#else
int ground(vec2 px){
  vec2 w = px / T; int raw = typ(w); if (built(raw) && raw != 7) return raw;
  if (raw == 28 || raw == 7) { vec2 cell = floor(px / 12.0), e = (cell + 0.5) * 12.0 / T; float h = h21(cell * 7.0 + 3.0); vec2 f = fract(e) - 0.5; int nx = typ(e + vec2(sign(f.x), 0.0)), nz = typ(e + vec2(0.0, sign(f.y))); if (h < 0.5 && nx != raw) return built(nx) || wetT(nx) ? raw : nx; if (h > 0.5 && nz != raw) return built(nz) || wetT(nz) ? raw : nz; return raw; }
  vec2 o = vec2(sm(px * 2.1) - 0.5, sm(px * 2.1 + 91.0) - 0.5) * 0.95 + vec2(sm(px * 6.0 + 31.0) - 0.5, sm(px * 6.0 + 7.0) - 0.5) * 0.3;
  int t = typ(w + o); return built(t) || t == 28 ? raw : t;
}
#endif
#if MODE == 1
int look(vec2 px){ return gT; }
#elif MODE == 2
float gBed, gSea; // how high the sand is here, and the water: wanted three times over, worked out once
int look(vec2 px){ gBed = bedAt(px); gSea = seaAt(px); return mapAt(px / T, uRegion).r <= 0.93 && !dived(px) && gBed < gSea ? 11 : gT; }
#else
int look(vec2 px){ int raw = typ(px / T); if (!built(raw) && tidal(px)) return 11; int g = ground(px); if (wetT(g) && dived(px)) return 22; return g; }
#endif
#ifdef LOOKS
// The same, with what lies here, and a ragged step away, and just below, and just above, already written down (PEEK_FS). Only the tide has still to be asked.
uniform sampler2D uLooks; uniform vec2 uWrap, uSize; ivec4 gL; float gGap;
int told(int g, bool in_, vec2 p){ if (g < 64 && in_) return 11; g &= 63; return wetT(g) && dived(p) ? 22 : g; }
bool besides(vec2 p){ return gGap > 0.13 ? false : gGap < -0.13 ? mapAt(p / T, uRegion).r <= 0.93 && !dived(p) : tidal(p); } // one step from px, and neither the bed nor the sea can move further than that in one step
bool tideHere(vec2 p){ gGap = 0.0; if (mapAt(p / T, uRegion).r > 0.93 || dived(p)) return false; gGap = bedAt(p) - seaAt(p); return gGap < 0.0; }
#define LOOK_HERE told(gL.x, tideHere(px), px)
#define LOOK_NEAR(o) told(gL.y, gL.y < 64 && tidal(px + o), px + o)
#define LOOK_DOWN told(gL.z, gL.z < 64 && besides(px + vec2(0, 1)), px + vec2(0, 1))
#define LOOK_UP told(gL.w, gL.w < 64 && besides(px - vec2(0, 1)), px - vec2(0, 1))
#define GROUND_HERE (gL.x & 63)
#else
#define LOOK_HERE look(px)
#define LOOK_NEAR(o) look(px + o)
#define LOOK_DOWN look(px + vec2(0, 1))
#define LOOK_UP look(px - vec2(0, 1))
#define GROUND_HERE ground(px)
#endif
vec2 ragged(vec2 px){ return (vec2(sm(px * 2.6 + 11.0), sm(px * 2.6 + 67.0)) - 0.5) * 11.0; }
void main(){
  vec2 px = floor(gl_FragCoord.xy) * vec2(1.0, vPx.z) + vPx.xy;        // absolute world pixel
  vec2 w = (px + 0.5) / T;
#if MODE > 0
  gT = typ(w);
#endif
#ifdef LOOKS
  { vec2 q = px - uWrap; q -= uSize * step(uSize, q); gL = ivec4(texelFetch(uLooks, ivec2(q), 0) * 255.0 + 0.5); }
#endif
  int t = LOOK_HERE;
#if MODE == 0
  if (t == 1) { // and a few tiles have worked loose into the dirt beside it
    vec2 cell = floor(px / 12.0), e = (cell + 0.5) * 12.0 / T, f = sign(fract(e) - 0.5); float h = h21(cell * 7.0 + 41.0); if (h < 0.42 && typ(e) == 1) { int nx = typ(e + vec2(f.x, 0.0)), nz = typ(e + vec2(0.0, f.y)); if (nx == 7 || nz == 7) t = 7; }
  }
  if (!wetT(t) && (t == 7 || t == 28 || !built(t))) { // the edge of old paving is broken stone, not a staircase
    vec2 o = ragged(px); int t2 = LOOK_NEAR(o); bool p1 = t == 7 || t == 28, p2 = t2 == 7 || t2 == 28; if (p1 != p2 && !wetT(t) && !wetT(t2) && (p2 || !built(t2))) t = t2;
  }
#endif
  vec3 c0 = pal(t, 0), c1 = pal(t, 1), c2 = pal(t, 2), c3 = pal(t, 3); float stone = 0.5;
  int finish = int(tile(w).a * 255.0 + 0.5);
  if (finish == 1 && t == 3) { c0 = vec3(0.23, 0.42, 0.28); c1 = vec3(0.34, 0.53, 0.29); c2 = vec3(0.46, 0.62, 0.33); c3 = vec3(1.0, 0.92, 0.62); }
  if (finish >= 2 && (t == 28 || t == 18)) {
    c1 = finish == 2 ? vec3(0.65, 0.56, 0.52) : vec3(0.81, 0.73, 0.64);
    c0 = c1 * vec3(0.61, 0.64, 0.73); c2 = c1 + vec3(0.10, 0.12, 0.14);
  }
  vec3 c = c1; vec3 n = vec3(0, 1, 0); float glow = 0.0, shade = 1.0, id = 0.0, wetness = 0.0;
  float a = sm(px * 0.95 + 13.0), b = sm(px * 2.6 + 57.0), white = h21(px);
  vec2 inT = floor(mod(px, T));
  if (t == 1 || t == 2 || t == 5 || t == 4) {                   // soils
    float k = a + (b - 0.5) * 0.35; c = k > 0.62 ? mix(c1, c2, 0.55) : k < 0.4 ? mix(c1, c0, 0.6) : c1;
    vec2 cell = floor(px / 9.0); float h = h21(cell * 3.0 + float(t)); vec2 q = px - cell * 9.0 - vec2(2.0 + 5.0 * h21(cell + 40.0), 2.0 + 5.0 * h21(cell + 80.0));
    if (h > 0.7) { float r = 1.2 + 1.5 * fract(h * 37.0); float d = length(q * vec2(0.85, 1.25)); if (d < r) { c = q.y < -0.2 ? c2 : mix(c1, c2, 0.4); n = normalize(vec3(q.x * 0.3, 1.0, q.y * 0.5)); } else if (length((q - vec2(0.0, 1.4)) * vec2(0.85, 1.25)) < r) c = c0; }
    else if (h < 0.22 && abs(q.y) < 0.6 && abs(q.x) < 2.6) c = c0;           // gouge marks
    if (t == 2) { vec2 g = floor(px / 5.0); float s = h21(g * 5.0); vec2 e = px - g * 5.0; if (s > 0.72 && e.x > 0.5 && e.x < 3.5 && e.y > 0.5 && e.y < 2.5 && h21(px) > 0.35) c = mix(c2, c3, h21(px + 9.0)); }
    if (t == 5 && white > 0.95) c = c3;
  } else if (t == 22) {                                                    // sand: the sea combs it, and the light picks out each ridge
    float k = a + (b - 0.5) * 0.3, r = sin(px.y * 0.72 + px.x * 0.05 + sm(px * vec2(0.7, 0.5)) * 17.0 + sm(px * 1.9) * 3.0); c = k > 0.6 ? mix(c1, c2, 0.5) : k < 0.4 ? mix(c1, c0, 0.45) : c1; float drift = sm(px * vec2(0.16, 0.3) + 300.0); if (drift > 0.62) c = mix(c, c2, 0.4); else if (drift < 0.3) c = mix(c, c0, 0.28);
    float comb = smoothstep(0.38, 0.62, sm(px * 0.55 + 140.0)); if (r > 0.74) c = mix(c, c2, 0.35 + 0.45 * comb); else if (r < -0.8) c = mix(c, c0, 0.3 + 0.45 * comb); n = normalize(vec3(0.0, 1.0, r * 0.32 * comb));
    vec2 g = floor(px / 6.0); float s = h21(g * 5.0 + 3.0); vec2 e = px - g * 6.0; if (s > 0.93 && e.x > 1.0 && e.x < 4.0 && e.y > 1.0 && e.y < 3.0) c = s > 0.975 ? c3 : c0;
  } else if (t == 3) {                                                     // moss
    float k = a + (b - 0.5) * 0.45; c = k > 0.6 ? c2 : k < 0.42 ? c0 : c1;
    vec2 g = floor(px / vec2(7.0, 6.0)); float s = h21(g * 3.0 + 11.0); vec2 e = px - g * vec2(7.0, 6.0) - vec2(floor(h21(g + 70.0) * 5.0), floor(h21(g + 140.0) * 3.0));
    if (s > 0.62 && ((e.x == 0.0 && e.y < 2.0) || (e.x == 1.0 && e.y > 0.0 && e.y < 3.0))) c = mix(c, k > 0.5 ? c3 : c2, 0.6);
  } else if (t == 35) {                                                    // cinder: black clinker, still lit underneath in places
    float k = a + (b - 0.5) * 0.4; c = k > 0.64 ? mix(c1, c2, 0.7) : k < 0.42 ? c0 : c1; vec2 cell = floor(px / 7.0); float h = h21(cell * 3.0 + 5.0); vec2 q = px - cell * 7.0 - vec2(1.0 + 4.0 * h21(cell + 40.0), 1.0 + 4.0 * h21(cell + 80.0));
    if (h > 0.62) { float r = 1.0 + 1.7 * fract(h * 37.0), d = length(q); if (d < r) { c = q.y < -0.3 ? c2 : mix(c1, c2, 0.3); n = normalize(vec3(q.x * 0.4, 1.0, q.y * 0.6)); } else if (length(q - vec2(0.0, 1.3)) < r) c = c0 * 0.7; }
    float vein = abs(sm(px * 0.62 + 210.0) - 0.5), hot = sm(px * 0.22 + 90.0); if (hot > 0.56 && vein < 0.022) { float pu = 0.55 + 0.45 * sin(uTime * 1.3 + px.x * 0.05 + px.y * 0.08); c = mix(c3 * 0.7, vec3(1.0, 0.78, 0.36), step(vein, 0.008) * pu); glow = (0.35 + 0.45 * pu) * smoothstep(0.56, 0.66, hot); } else if (hot > 0.56 && vein < 0.05) c = c0 * 0.6;
  } else if (t == 36) {                                                    // rock that ten thousand birds have an opinion about
    float k = a + (b - 0.5) * 0.4; c = k > 0.6 ? c2 : k < 0.4 ? mix(c1, c0, 0.55) : c1; float cr = abs(sm(px * 0.5 + 77.0) - 0.5); if (cr < 0.018) c = c0; else if (cr < 0.034) c = mix(c, c3, 0.6);
    vec2 cell = floor(px / 13.0); float h = h21(cell * 5.0 + 9.0); vec2 q = px - cell * 13.0 - vec2(3.0 + 7.0 * h21(cell + 21.0), 3.0 + 6.0 * h21(cell + 63.0)); if (h > 0.6) { float r = 1.4 + 2.4 * fract(h * 41.0); if (length(q * vec2(1.0, 1.3)) < r + (b - 0.5) * 2.0 || (abs(q.x) < 0.8 && q.y > 0.0 && q.y < r * 2.3)) c = c3; }
  } else if (t == 37) {                                                    // needles, a hundred years deep
    float k = a + (b - 0.5) * 0.45; c = k > 0.62 ? mix(c1, c2, 0.5) : k < 0.42 ? c0 : c1;
    for (float i = 0.0; i < 2.0; i++) { vec2 g = floor((px + i * 3.0) / 6.0), e = px + i * 3.0 - g * 6.0 - 3.0; float h = h21(g * 3.0 + i * 17.0), an = h21(g + 50.0 + i) * 3.14159; vec2 dr = vec2(cos(an), sin(an)); if (h > 0.4 && abs(dot(e, vec2(-dr.y, dr.x))) < 0.6 && abs(dot(e, dr)) < 2.6) c = h > 0.86 ? c3 : mix(c, c2, 0.75); }
  } else if (t == 6) {                                                     // basalt: the tops of columns
    vec2 q = px * vec2(1.0, 1.12), r = vec2(15.0, 25.98), hh = r * 0.5, u = mod(q, r) - hh, v = mod(q - hh, r) - hh; bool ub = dot(u, u) < dot(v, v); vec2 gv = ub ? u : v, cell = floor((q - gv) / hh + 0.5); float h = h21(cell * 3.0 + 17.0); vec2 ag = abs(gv); float ed = 7.5 - max(dot(ag, vec2(0.5, 0.866)), ag.x);
    c = h > 0.6 ? mix(c1, c2, 0.75) : h < 0.35 ? mix(c1, c0, 0.7) : c1; if (ed < 1.0) { c = c0 * 0.7; if (sm(px * 0.6 + 200.0) > 0.8) { c = c3; glow = 0.5; } } else if (ed < 2.1 && gv.y < 0.0) c = mix(c, c2, 0.8); n = normalize(vec3((h - 0.5) * 0.4, 1.0, (fract(h * 9.0) - 0.5) * 0.4));
#if MODE != 2
  } else if (t == 28) {                                                    // flags: coursed by hand, no two the same width, with weed in the joints
    float row = floor(px.y / 12.0), xx = px.x + floor(h21(vec2(row, 5.0)) * 48.0), cell = floor(xx / 48.0), f = mod(xx, 48.0), sp = 15.0 + floor(h21(vec2(cell, row)) * 18.0), k = step(sp, f); vec2 e = vec2(k > 0.5 ? f - sp : f, mod(px.y, 12.0)); float wd = k > 0.5 ? 48.0 - sp : sp, h = h21(vec2(cell * 2.0 + k, row * 3.0)); stone = h;
    c = h > 0.76 ? mix(c1, c2, 0.62) : h < 0.22 ? mix(c1, c0, 0.42) : h > 0.5 ? mix(c1, c2, 0.16) : c1; if (b > 0.7 && e.y > 2.0) c = mix(c, c2, 0.22); n = normalize(vec3((h - 0.5) * 0.12, 1.0, (fract(h * 7.0) - 0.5) * 0.14)); bool joint = e.x < 1.0 || e.y < 1.0; if (joint) c = mix(c0, c1, 0.12); else if (e.y < 2.0 || e.x < 2.0) c = mix(c, c2, 0.5); else if (e.y > 10.0) c = mix(c, c0, 0.22);
    if (finish == 0 && h > 0.9 && abs(e.x - wd * 0.5 - (e.y - 6.0) * (fract(h * 31.0) - 0.5) * 2.0 + (b - 0.5) * 7.0) < 0.7) c = c0; float mo = finish > 0 ? 0.0 : sm(px * 0.8 + 420.0); if (joint && mo > 0.66) c = mix(pal(3, 1), pal(3, 2), step(0.8, mo)); else if (mo > 0.86 && (e.y < 3.0 || e.x < 3.0) && white > 0.5) c = pal(3, 1);
    vec2 dv = px + 0.5 - uDial.xy; float r = length(dv);
    if (r < 176.0) { // the tide clock: one stone wedge for each hour, brass for now, sea-glass for the hours the sea is out
      float an = atan(dv.x, -dv.y) / 6.2831853; an = an < 0.0 ? an + 1.0 : an; float rag = (sm(px * 2.0 + 77.0) - 0.5) * 12.0; vec3 brass = vec3(0.86, 0.6, 0.26), slate = vec3(0.24, 0.26, 0.38), pale = vec3(0.78, 0.74, 0.74);
      if (finish == 3) { slate = vec3(0.07, 0.32, 0.39); brass = vec3(1.0, 0.68, 0.19); pale = vec3(1.0, 0.94, 0.73); }
      if (r < 172.0 + rag) {
        float cr = floor(r / 12.0), cn = floor(6.2831853 * (cr + 0.5) * 12.0 / 21.0), cu = fract(an * cn + 0.5 * mod(cr, 2.0)), ch = h21(vec2(cr * 5.0, floor(an * cn + 0.5 * mod(cr, 2.0)))), cw = 6.2831853 * r / cn; stone = ch; c = ch > 0.72 ? mix(c1, c2, 0.6) : ch < 0.28 ? mix(c1, c0, 0.45) : c1; float ey = mod(r, 12.0); if (ey < 1.0 || cu * cw < 1.0) c = mo > 0.68 ? pal(3, 1) : c0; else if (ey > 10.5) c = mix(c, c2, 0.4);
        if (r > 108.0 && r < 144.0) {
          float hr = an * 24.0, hi = floor(hr), hf = fract(hr), aw = 6.2831853 * r / 24.0, sea = 0.0; float d0 = hr - uDial.z, d1 = uDial.w; sea = step(0.0, d0) * step(d0, d1); bool rim = r < 110.0 || r > 142.0, tick = min(hf, 1.0 - hf) * aw < 1.0; float big = step(mod(hi + 0.5, 6.0), 1.0); stone = 0.5;
          c = mix(slate, slate * 1.25, step(0.5, h21(vec2(floor(an * 72.0), 3.0)))); if (sea > 0.5) { c = mix(vec3(0.13, 0.42, 0.44), vec3(0.3, 0.72, 0.66), step(0.55, sm(px * 1.6 + uTime * 1.5))); glow = 0.14 + 0.3 * uEve; } if (hi == floor(uHour)) { c = mix(brass, vec3(1.0, 0.86, 0.5), step(hf, fract(uHour)) * 0.7); glow = 0.2 + 0.4 * uEve; } if (rim || tick) { c = brass; glow = 0.05 + 0.1 * uEve; }
          float m = abs(hf - 0.5) * aw, q = r - 126.0; if (!rim && !tick && m + abs(q) < 5.0) c = mix(pale, c, 0.15);
        } else if (r > 146.0 && r < 149.0) c = slate;
        else if (r < 104.0 && r > 26.0) { // a compass with sixteen points
          float s8 = abs(fract(an * 4.0 + 0.5) - 0.5) * 2.0, s16 = abs(fract(an * 4.0) - 0.5) * 2.0, side = fract(an * 4.0 + 0.5) > 0.5 ? 1.0 : 0.0, l8 = (1.0 - s8 * 3.4) * 104.0 + 0.0, l16 = (1.0 - s16 * 4.2) * 78.0; vec3 dk = finish == 3 ? vec3(0.83, 0.21, 0.12) : vec3(0.42, 0.17, 0.2);
          if (r < l8 + 10.0 && s8 < 0.3) { c = side > 0.5 ? pale : dk; stone = 0.5 + side * 0.3; if (s8 * r * 0.785 < 0.8 || r > l8 + 8.0) c = c0; } else if (r < l16 + 12.0 && s16 < 0.24) { c = fract(an * 4.0) > 0.5 ? slate * 1.3 : slate; stone = 0.4; }
        } else if (r <= 26.0 && r > 22.0) c = brass; n = vec3(0.0, 1.0, 0.0);
        if (finish == 3 && r > 149.0) { float d = abs(r - 159.0), p = abs(fract(an * 48.0) - 0.5) * 21.0; c = d > 8.0 ? brass : p + d < 6.0 ? pale : slate; if (ey < 1.0 || cu * cw < 1.0) c *= 0.7; }
        float worn = sm(px * 1.7 + 150.0); if (finish == 0 && worn > 0.82) { c = mix(c, c1, 0.55); glow *= 0.3; }
      }
    }
  } else if (t == 7 || t == 17 || t == 23) {                               // cut tiles
    vec2 cell = floor(px / 12.0); vec2 e = mod(px, 12.0); float off = 0.0; if (t == 17) { off = mod(cell.y, 2.0) * 6.0; cell.x = floor((px.x + off) / 12.0); e.x = mod(px.x + off, 12.0); }
    float h = h21(cell * 5.0 + 3.0); stone = h; c = h > 0.7 ? mix(c1, c2, 0.5) : h < 0.25 ? mix(c1, c0, 0.45) : c1;
    if (e.x < 1.0 || e.y < 1.0) c = c0; else if (e.y < 2.0 || e.x < 2.0) c = mix(c, c2, 0.7);
    if (h > 0.9 && abs(e.x - e.y - 2.0 + (b - 0.5) * 8.0) < 0.8) c = c0;
    if (t == 7 && h < 0.06) { vec2 k = abs(e - 6.0); float q = k.x + k.y; if (q < 5.0) c = q > 3.6 ? c0 : mix(c2, c3, 0.22); } n = normalize(vec3((h - 0.5) * 0.16, 1.0, (fract(h * 7.0) - 0.5) * 0.16));
    if (t == 7) { // a mosaic in the middle of the better rooms
      vec2 rm = floor(w / 13.0), d = px + 0.5 - (rm * 13.0 + 7.5) * T; float rh = h21(rm * 3.0 + 29.0), r = length(d);
      if (rh < 0.6 && r < 73.0 && h21(floor(px / 6.0) + 17.0) > 0.07 + 0.55 * smoothstep(0.56, 0.72, sm(px * 0.7 + rm * 31.0))) {
        float N = rh < 0.2 ? 8.0 : rh < 0.4 ? 12.0 : 16.0, an = atan(d.y, d.x) / 6.2831853, s1 = abs(fract(an * N) - 0.5) * 2.0, s2 = abs(fract(an * N * 2.0) - 0.5) * 2.0;
        vec3 hue = rh < 0.2 ? vec3(0.78, 0.25, 0.26) : rh < 0.4 ? vec3(0.13, 0.55, 0.48) : vec3(0.24, 0.40, 0.95), pale = vec3(0.70, 0.71, 0.84), m = c0; float pet = 18.0 + 25.0 * s1;
        if (r > 70.0) m = c0; else if (r > 66.0) m = c3; else if (r > 64.0) m = c0; else if (r > 49.0) m = s2 * 8.0 > abs(r - 56.5) + 0.8 ? hue : mix(c0, c1, 0.45); else if (r > 46.0) m = c3; else if (r > 44.5) m = c0;
        else if (r > 14.0) m = r < pet - 3.0 ? hue : r < pet ? c3 : mix(pale, c2, 0.35); else if (r > 12.0) m = c0; else if (r > 5.0) m = pale; else m = c3;
        float chip = h21(floor(px / 3.0) + 5.0); c = mix(m * (0.8 + 0.26 * chip), c1, 0.16); if (sm(px * 2.4 + 9.0) > 0.66) c = mix(c, c0, 0.4); if (e.x < 1.0 || e.y < 1.0) c *= 0.72; wetness = 0.12;
      }
    }
    if (t == 23 && ((e.x == 2.0 || e.x == 10.0) && (e.y == 2.0 || e.y == 10.0))) c = c3;
  } else if (t == 8) {                                                     // mosaic star field
    vec2 big = floor(px / 24.0); vec2 q = mod(px, 24.0) - 11.5; if (mod(big.x + big.y, 2.0) > 0.5) q += 40.0; q *= 1.0; float m = abs(q.x) + abs(q.y); c = m < 5.0 ? c3 : m < 6.4 ? c0 : (mod(px.x, 24.0) < 1.0 || mod(px.y, 24.0) < 1.0) ? c0 : (m > 14.0 && m < 16.0) ? c2 : mod(big.x + big.y, 2.0) > 0.5 ? mix(c1, c0, 0.35) : c1; float h = h21(floor(px / 4.0)); c = mix(c, h > 0.6 ? c2 : c0, step(0.82, h) * 0.35);
  } else if (t == 9 || t == 10) {                                          // unprinted paper
    float k = a + (b - 0.5) * 0.3; c = k > 0.56 ? c2 : k < 0.36 ? mix(c1, c0, 0.35) : c1; if (white > 0.985) c = c0;
    if (t == 10 && mod(px.y, 12.0) == 0.0 && b > 0.32) c = mix(c, vec3(0.45, 0.62, 0.8), 0.55); if (t == 10 && mod(px.x, 192.0) == 40.0) c = mix(c, c3, 0.7);
    vec2 r = mod(px, 240.0) - 120.0; float rr = length(r); if (t == 9 && (abs(rr - 9.0) < 0.6 || ((abs(r.x) < 0.6 || abs(r.y) < 0.6) && rr < 14.0))) c = mix(c, c3, 0.55);
  } else if (t == 14 || t == 15 || t == 34) {                             // furrows
    float f = mod(px.y + floor((sm(vec2(px.x * 3.0, floor(px.y / 6.0) * 31.0)) - 0.5) * 3.0), 6.0); c = f < 1.0 ? c2 : f < 3.0 ? c1 : f < 5.0 ? mix(c1, c0, 0.5) : c0; if (white > 0.95) c = c3; n = normalize(vec3(0.0, 1.0, f < 3.0 ? 0.5 : -0.4)); wetness = t != 14 ? 0.5 : 0.0; if (t == 34 && white > 0.86) c = c3;
  } else if (t == 16 || t == 20) {                                         // boards
    bool br = t == 20; vec2 q = br ? px.yx : px;
    if ((finish & 15) >= 12) { q = vec2(px.x + floor(px.x / 18.0) * 7.0, px.y + floor(abs(mod(px.x, 36.0) - 17.5) * 0.5)); }
    float row = floor(q.y / 6.0), e = mod(q.y, 6.0); float seg = floor((q.x + h21(vec2(row, 3.0)) * 40.0) / 36.0); float h = h21(vec2(row * 3.0, seg * 7.0)); stone = h;
    c = h > 0.62 ? mix(c1, c2, 0.6) : h < 0.3 ? mix(c1, c0, 0.5) : c1; float gr = sm(vec2(q.x * 1.4, q.y * 9.0 + h * 90.0)); if (gr > 0.6) c = mix(c, c0, 0.35); if (e < 1.0) c = c0 * 0.8; else if (e < 2.0) c = mix(c, c2, 0.6);
    float end = mod(q.x + h21(vec2(row, 3.0)) * 40.0, 36.0); if (end < 1.0) c = c0 * 0.8; if ((end == 3.0 || end == 33.0) && e == 3.0) c = c3;
    if (finish > 8) { // wax, holly stringing and a wind rose inside the door
      int grade = (finish & 15) - 8;
      c = mix(c, c2, 0.08 * float(grade)) * vec3(1.08, 1.12, 1.05);
      float edge = min((finish & 16) != 0 ? inT.x : (finish & 32) != 0 ? 23.0 - inT.x : 40.0, (finish & 64) != 0 ? inT.y : (finish & 128) != 0 ? 23.0 - inT.y : 40.0);
      vec3 gold = vec3(0.99, 0.72, 0.32), blue = vec3(0.08, 0.32, 0.36);
      if (grade >= 2 && edge < 8.0) c = edge == 3.0 || edge == 7.0 ? gold : edge > 3.0 ? (grade >= 4 ? blue : c0) : c * 0.68;
      if (grade >= 4 && edge < 14.0) {
        float diamond = abs(inT.x - 11.5) + abs(inT.y - 11.5);
        c = edge < 2.0 || edge == 12.0 ? gold : edge > 12.0 ? c0 : diamond < 4.0 ? (grade == 5 ? gold : vec3(0.95, 0.81, 0.56)) : diamond < 6.0 ? c0 : blue * (0.8 + gr * 0.5);
      }
      if (grade >= 3) {
        vec2 d = abs(px + 0.5 - vec2(69.5, 47.0) * T); float r = length(d), a = max(d.x, d.y), b1 = min(d.x, d.y);
        float spoke = min(a + b1 * 4.0, grade >= 4 ? (a + b1) * 0.9 + (a - b1) * 3.0 : 40.0);
        if (r < 24.0) c = r > 22.5 || abs(r - 17.0) < 0.8 ? gold : mix(c, blue, grade >= 4 ? 0.82 : 0.45);
        if (spoke < 28.0) c = spoke > 24.0 ? c0 : d.x > d.y ? gold : vec3(1.0, 0.92, 0.68);
        if (grade == 5 && r < 6.0) c = r < 4.5 ? vec3(0.83, 0.21, 0.12) : gold;
      }
    }
    if (br && (inT.x == 0.0 && typ(w - vec2(1, 0)) == 11 || inT.x == T - 1.0 && typ(w + vec2(1, 0)) == 11)) c = c0;
  } else if (t == 29) {                                                    // parquet: baskets of four staves
    vec2 cell = floor(px / 12.0), e = mod(px, 12.0); bool f = mod(cell.x + cell.y, 2.0) > 0.5; if (f) e = e.yx; float st = floor(e.y / 3.0), h = h21(cell * 5.0 + st); stone = h; c = h > 0.6 ? mix(c1, c2, 0.7) : h < 0.3 ? mix(c1, c0, 0.4) : c1; float r = mod(e.y, 3.0); if (r < 1.0) c = mix(c, c0, 0.7); if (e.x < 1.0) c = c0; if (sm(vec2(e.x * 1.6 + cell.x * 31.0, e.y * 9.0)) > 0.66) c = mix(c, c0, 0.25);
  } else if (t == 30) {                                                    // terracotta: hexagons
    vec2 q = px * vec2(1.0, 1.12), r = vec2(10.0, 17.32), hh = r * 0.5, u = mod(q, r) - hh, v = mod(q - hh, r) - hh; bool ub = dot(u, u) < dot(v, v); vec2 gv = ub ? u : v, cell = floor((q - gv) / hh + 0.5); float h = h21(cell * 3.0 + 5.0); stone = h; vec2 ag = abs(gv); float ed = 5.0 - max(dot(ag, vec2(0.5, 0.866)), ag.x); c = h > 0.7 ? mix(c1, c2, 0.6) : h < 0.3 ? mix(c1, c0, 0.35) : c1; if (ed < 0.8) c = c0; else if (ed < 1.8 && gv.y < 0.0) c = mix(c, c2, 0.8); if (h > 0.94) c = mix(c, c3, 0.7); n = normalize(vec3((h - 0.5) * 0.14, 1.0, 0.0));
  } else if (t == 31) {                                                    // porcelain: white, with a blue star at each corner
    vec2 e = mod(px, 24.0) - 11.5, k = abs(mod(px + 12.0, 24.0) - 11.5); float h = h21(floor(px / 24.0) * 3.0); c = mix(c2, c1, h * 0.7); if (abs(e.x) > 11.0 || abs(e.y) > 11.0) c = c0; if (k.x + k.y < 4.0) c = c3; if (abs(length(e) - 6.0) < 0.6) c = mix(c, c3, 0.55); if (abs(e.x) + abs(e.y) < 2.0) c = c3; wetness = 0.22;
  } else if (t == 32) {                                                    // obsidian: polished, veined
    vec2 e = mod(px, 24.0); float v = abs(sm(px * 0.8) - 0.5), h = h21(floor(px / 24.0) * 7.0); c = mix(c0, c1, h); if (v < 0.018) c = c3; else if (v < 0.04) c = c2; if (e.x < 1.0 || e.y < 1.0) c = c0 * 0.6; else if (e.x < 2.0 || e.y < 2.0) c = mix(c, c2, 0.5); wetness = 0.45;
  } else if (t == 33) {                                                    // moon floor: a little light left in every other tile
    vec2 cell = floor(px / 24.0), e = mod(px, 24.0) - 11.5; float h = h21(cell * 11.0); c = mix(c1, c0, h * 0.5); float d = length(e), d2 = length(e - vec2(3.0, -2.0)); if (d < 7.0 && d2 > 6.0) { c = c3; glow = 0.55 + 0.2 * sin(uTime * 1.3 + h * 20.0); } if (abs(e.x) > 11.0 || abs(e.y) > 11.0) c = c0; else if (abs(e.x) > 10.0 || abs(e.y) > 10.0) c = c2;
  } else if (t == 18) {                                                    // cobbles
    float R = 26.0, j = ceil(px.y / R); vec2 q = px + (vec2(sm(px * 1.6), sm(px * 1.6 + 60.0)) - 0.5) * 2.4; vec2 ce = vec2((floor((q.x - mod(j, 2.0) * R) / (2.0 * R)) + 0.5) * 2.0 * R + mod(j, 2.0) * R, j * R); if (length(q - ce) > R) { j -= 1.0; ce = vec2((floor((q.x - mod(j, 2.0) * R) / (2.0 * R)) + 0.5) * 2.0 * R + mod(j, 2.0) * R, j * R); }
    vec2 d = q - ce; float r = length(d), rg = floor(r / 6.5), er = mod(r, 6.5), cn = max(3.0, floor(6.2831853 * (rg + 0.5) * 6.5 / 7.5)), au = atan(d.y, d.x) / 6.2831853 * cn + h21(vec2(rg, j)) , ex = fract(au) * 6.2831853 * r / cn, hid = h21(vec2(floor(au) + ce.x, rg + ce.y * 3.0)); stone = hid;
    bool gap = er < 1.3 || ex < 1.3; c = gap ? c0 : hid > 0.68 ? mix(c1, c2, 0.75) : hid < 0.26 ? mix(c1, c0, 0.4) : c1; if (!gap && d.y > 0.0 ? er < 2.6 : er > 5.2) c = gap ? c : mix(c, c2, 0.5); if (finish == 0 && gap && sm(px * 0.8 + 420.0) > 0.74) c = pal(3, 1); if (gap) stone = 0.35; n = normalize(vec3((hid - 0.5) * 0.3, 1.0, (fract(hid * 9.0) - 0.5) * 0.3));
  } else if (t == 19 || t == 25 || t == 26) {                              // rugs, bordered where they end
    bvec4 e = bvec4(typ(w + vec2(-1, 0)) != t, typ(w + vec2(1, 0)) != t, typ(w + vec2(0, -1)) != t, typ(w + vec2(0, 1)) != t);
    float d = 99.0; if (e.x) d = min(d, inT.x); if (e.y) d = min(d, T - 1.0 - inT.x); if (e.z) d = min(d, inT.y); if (e.w) d = min(d, T - 1.0 - inT.y);
    vec2 q = abs(mod(px, 24.0) - 11.5); c = q.x + q.y < 5.0 ? c3 : q.x + q.y < 7.0 ? c0 : mod(px.x + px.y, 4.0) < 1.0 ? c2 : c1; if (d < 1.0) c = c0; else if (d < 3.0) c = c3; else if (d < 4.0) c = c0; if (d < 1.0 && (e.z || e.w) && mod(px.x, 2.0) == 0.0) c = c3;
  } else if (t == 24) { vec2 e = mod(px, 6.0); c = (e.x < 1.0 || e.y < 1.0) ? c2 : (e.x < 2.0 || e.y < 2.0) ? c1 : vec3(0.05, 0.04, 0.09); }
  else if (t == 27) { float e = mod(px.y - uTime * 24.0, 8.0); c = inT.x < 2.0 || inT.x > 21.0 ? c0 : e < 1.0 ? c3 : e < 4.0 ? c1 : mix(c1, c0, 0.5); }
  else if (t == 21) {                                                      // blotted ground: ink that is awake
    vec2 q = px + vec2(sin(uTime * 0.8 + px.y * 0.11), cos(uTime * 0.7 + px.x * 0.09)) * 1.6; float k = sm(q * 1.5) + (sm(q * 3.4 + 40.0) - 0.5) * 0.5; c = k > 0.63 ? c2 : k < 0.42 ? c0 : c1; if (abs(k - 0.63) < 0.02) { c = c3; glow = 0.35; } wetness = 0.35;
#endif
  }
#if MODE == 1
  bool liquid = false; {
#else
  bool liquid = wetT(t);
  #if MODE == 2
  bool swim = t == 11; float deepness = gSea - gBed;
#else
  bool swim = t == 11 && !wetT(GROUND_HERE); float deepness = swim ? seaAt(px) - bedAt(px) : 1.0;
#endif
  if (swim) {                                                              // the tide: thin over the sand, ink further out
    float up = 0.0;
#if MODE == 0
    int ov = typ((px - vec2(0.0, 9.0)) / T); if (built(ov) || ov == 28) for (float k = 1.0; k <= 9.0; k++) { int q = ground(px - vec2(0.0, k)); if (built(q) || q == 28) { up = k; break; } }
#endif
    int g = GROUND_HERE; vec3 s0 = pal(g, 0), s1 = pal(g, 1); vec3 bed = mix(s0, s1, 0.35 + 0.3 * a); vec2 fl = vec2(uTime * 2.4, -uTime * 1.1);
    float k = sm(px * vec2(1.1, 2.4) + fl), j = sm(px * vec2(1.8, 3.6) - fl.yx * 1.3 + 60.0), line = abs(k - j), swell = sin(px.y * 0.16 + sm(px * vec2(0.35, 0.2)) * 16.0 - uTime * 0.9);
    c = deepness < 0.05 ? mix(bed * 0.8, c2, 0.35 + deepness * 6.0) : deepness < 0.13 ? mix(c1, c2, 0.35 * (1.0 - (deepness - 0.05) / 0.08)) : mix(c1, c0, smoothstep(0.13, 0.36, deepness + (a - 0.5) * 0.1));
    if (line < 0.02) c = mix(c, c2, 0.8); if (line < 0.011 && k > 0.5) { c = c3; glow = 0.05; } if (deepness > 0.1 && swell > 0.93 && b > 0.42) c = mix(c, c2, 0.75);
    float lace = sm(px * 3.4 + vec2(uTime * 1.5, 0.0)); float roll = 0.03 + 0.012 * sin(uTime * 0.7 + px.x * 0.013); if (deepness < 0.0012 + 0.0052 * smoothstep(0.34, 0.6, lace)) { c = lace > 0.4 ? c3 : mix(c, c3, 0.55); glow = 0.1; } else if (abs(deepness - roll * 0.6) < 0.0018 && lace > 0.45) { c = mix(c, c3, 0.85); glow = 0.06; }
    float rip = rings(w); if (rip > 0.4) c = c3;
    wetness = 1.0; n = normalize(vec3((k - 0.5) * 0.5, 1.0, (j - 0.5) * 0.5)); id = 1.0;
    if (up > 0.0) { c = up < 2.0 ? pal(28, 2) * 0.8 : mix(pal(28, 0), pal(28, 1), step(0.5, h21(floor(vec2((px.x + floor((px.y - up) / 5.0) * 6.0) / 11.0, up / 5.0)))) * 0.6) * (mod(px.x, 11.0) < 1.0 ? 0.6 : 0.9); if (up > 7.0) { c = c3; glow = 0.08; } id = 0.0; wetness = 0.0; glow = 0.0; n = vec3(0.0, 0.35, 0.94); }
#if MODE == 0
  } else if (liquid) {
    // The bank: a strip of cut earth under the north shore.
    float drop = t == 12 ? 5.0 : 8.0; bool bank = false; int up = t; for (float k = 1.0; k <= 8.0; k++) { if (k > drop) break; up = look(px - vec2(0.0, k)); if (!wetT(up)) { bank = true; shade = k / drop; break; } }
    if (bank && up != 20 && up != 16) { vec3 u0 = pal(up, 0), u1 = pal(up, 1); float k = sm(vec2(px.x * 3.0, px.y * 5.0)); c = k > 0.5 ? mix(u0, u1, 0.45) : u0; c *= 1.0 - 0.45 * shade; n = vec3(0, 0.35, 0.94); if (shade > 0.86) { c = t == 12 ? c2 : mix(c, c3, 0.7); glow = t == 12 ? 0.7 : 0.05; } shade = 1.0; }
    else if (bank) { c = c0 * 0.5; }
    else {
      vec2 fl = t == 12 ? vec2(uTime * 2.0, uTime * 1.1) : vec2(uTime * 3.0, 0.0);
      if (t == 11) {
        float rip = rings(w);
        float k = sm(px * vec2(1.2, 2.6) + fl), j = sm(px * vec2(1.9, 3.8) - fl.yx * 1.4 + 60.0); float line = abs(k - j); float deep = sm(px * 0.7);
        c = deep > 0.55 ? c1 : mix(c1, c0, 0.55); if (line < 0.022) c = c2; if (line < 0.011 && k > 0.52) { c = c3; glow = 0.06; } if (rip > 0.4) c = c3; wetness = 1.0; n = normalize(vec3((k - 0.5) * 0.6, 1.0, (j - 0.5) * 0.6));
      } else if (t == 12) {
        float k = sm(px * 1.4 + fl) + (sm(px * 3.0 - fl * 1.5) - 0.5) * 0.5; float crust = sm(px * 0.9 + fl * 0.4 + 120.0);
        c = k > 0.6 ? c2 : k > 0.44 ? c1 : mix(c1, c0, 0.5); if (k > 0.84) c = c3; glow = 0.62; if (crust > 0.52) { c = crust > 0.56 ? c0 * 0.62 : c1; glow = crust > 0.56 ? 0.1 : 0.62; }
      } else { float k = sm(px * vec2(1.0, 2.2) + fl * 0.5), j = sm(px * vec2(1.5, 3.0) - fl.yx * 0.7 + 60.0); c = k > 0.6 ? c1 : c0; if (abs(k - j) < 0.012) c = c2; wetness = 1.0; }
      // Foam where liquid meets a south or side shore.
      float lap = 1.5 + sin(uTime * 1.7 + px.x * 0.12 + px.y * 0.08); float shore = wetT(look(px + vec2(0.0, lap))) && wetT(look(px + vec2(lap, 0.0))) && wetT(look(px - vec2(lap, 0.0))) && wetT(look(px + vec2(0.0, lap * 2.0))) ? 0.0 : 1.0;
      if (shore > 0.0) { c = t == 11 ? c3 : c2; if (t == 11) glow = 0.08; if (t == 12) glow = 0.7; }
    }
    id = 1.0;
#endif
  } else {
    float raised = mapAt(w, uRegion).r;
    if (!built(t) && t != 28 && raised < 0.93) {                             // the quay stands over the sand; wet sand keeps the sky in it
      float up = 0.0;
#if MODE == 0
      int ov = typ((px - vec2(0.0, 12.0)) / T); if (built(ov) || ov == 28) for (float k = 1.0; k <= 12.0; k++) { int q = ground(px - vec2(0.0, k)); if (built(q) || q == 28) { up = k; break; } }
#endif
      if (up > 0.0) { float wood = float(ground(px - vec2(0.0, up)) == 20); vec2 cl = floor(vec2((px.x + floor(up / 4.0) * 5.0) / 10.0, up / 4.0)); float h = h21(cl + floor(px.y - up)); c = up < 2.0 ? pal(28, 3) : mix(pal(28, 0), pal(28, 1), 0.35 + 0.65 * h); if (mod(px.x + floor(up / 4.0) * 5.0, 10.0) < 1.0 || mod(up, 4.0) < 1.0) c = pal(28, 0) * 0.8; if (up > 7.0) c = mix(c, vec3(0.2, 0.36, 0.3), 0.6 * step(0.35, b)); if (wood > 0.5) { c = mod(px.x, 24.0) < 4.0 ? pal(20, 0) : pal(20, 0) * 0.35; } n = vec3(0.0, 0.3, 0.95); shade = 1.0 - 0.04 * up; }
      else {
#if MODE == 2
        float bd = gBed;
#else
        float bd = bedAt(px);
#endif
        float over = bd - uTide, wet = smoothstep(0.075, 0.01, over + (a - 0.5) * 0.03) * (1.0 - uUnder), damp = smoothstep(0.26, 0.1, over + (a - 0.5) * 0.08) * (1.0 - uUnder); c = mix(c, c * vec3(0.78, 0.78, 0.84), damp); c = mix(c, c * vec3(0.7, 0.74, 0.84), wet);
        float rill = abs(sm(px * vec2(1.5, 0.42) + vec2(sm(px * 0.9) * 22.0, 40.0)) - 0.5), full = damp * smoothstep(0.45, 0.62, sm(px * 0.4 + 90.0)); if (raised < 0.9 && uUnder < 0.5) { if (rill < 0.02 * full) { c = mix(c, c0, 0.65); id = 1.0; wetness = 0.93; } else if (rill < 0.036 * full) c = mix(c, c0, 0.4); }
        float line = min(abs(bd - 0.635), min(abs(bd - 0.545), abs(bd - 0.47))) + (b - 0.5) * 0.008; if (raised < 0.9 && line < 0.0036) { c = white > 0.8 ? c3 : white > 0.42 ? mix(c0, vec3(0.2, 0.16, 0.2), 0.6) : c; } // where other tides stopped
        if (wet > 0.6 && a > 0.36) { id = 1.0; wetness = 0.95; } }
    }
#endif
    if (uWet > 0.0 && (t == 18 || t == 28 || t == 1 || t == 17) && mapAt(w, uRegion).b < 0.3) { float pud = sm(px * vec2(0.8, 1.2) + 210.0) + (sm(px * 4.0) - 0.5) * 0.05, lvl = 1.0 - 0.125 * uWet; c *= 1.0 - 0.2 * uWet; if (pud > lvl) { c = mix(c, c0, 0.55); id = 1.0; wetness = 0.96; n = vec3(0.0, 1.0, 0.0); stone = 0.5; } else if (pud > lvl - 0.012) c = mix(c, c2, 0.4); else if (pud > lvl - 0.05) c *= 0.8; }
#if MODE == 2
    if (gBed - gSea < 0.13 && raised < 0.98 && tidal(px + vec2(0, 1))) c = mix(c2, c3, 0.45); // the bed cannot fall further than that in one step
#elif MODE == 0
    // Soft lip where one ground meets another.
    int s = LOOK_DOWN, u = LOOK_UP; if (!built(t)) { if (wetT(s)) c = mix(c2, c3, 0.45); else if (u != t && !built(u) && !wetT(u)) c = c0; }
#endif
    // Contact shadow at the foot of walls and a cleaner line under their faces.
    float gw = max(step(0.002, tile(w + vec2(0.0, -0.3)).g), 0.6 * step(0.002, max(tile(w + vec2(0.2, 0.0)).g, max(tile(w - vec2(0.2, 0.0)).g, tile(w + vec2(0.0, 0.2)).g)))); shade = 1.0 - gw * 0.42;
  }
  // The ground is the quiet part of the picture: a few close values, a step darker and greyer than what stands on it.
  if (finish == 3 && (t == 18 || t == 28) && floor(w.y) == 56.0) {
    vec2 e = abs(inT - 11.5); float d = e.x + e.y;
    if (e.y < 10.0) c = (e.y > 8.0 || d < 3.0 ? vec3(1.0, 0.68, 0.23) : d < 7.0 ? vec3(1.0, 0.94, 0.76) : vec3(0.12, 0.46, 0.51)) * (0.85 + stone * 0.25);
  }
  if (!liquid && id < 0.5 && t != 9 && t != 10 && glow < 0.05) { bool bt = built(t) || t == 28; c = mix(c, c1, bt ? (t == 7 ? 0.12 : t == 28 ? 0.1 : t == 18 ? 0.12 : 0.26) : t == 22 ? 0.26 : 0.36); float gy = dot(c, vec3(0.35, 0.5, 0.15)); c = mix(c, vec3(gy), bt ? 0.18 : 0.06) * (bt ? 0.8 : 0.92); }
  if (t == 9 || t == 10) c = mix(c, c1, 0.3) * vec3(0.8, 0.8, 0.84);
  if (uWet > 0.25 && id == 1.0 && wetness > 0.9 && uUnder < 0.5) { vec2 ce = floor(px / 13.0), q = px - ce * 13.0 - 6.5; float h = h21(ce * 3.0 + 7.0), ph = fract(uTime * 1.5 + h * 9.0), kk = floor(uTime * 1.5 + h * 9.0); if (h21(ce + kk * 7.0) < 0.55 * uWet && abs(length(q * vec2(1.0, 1.35)) - ph * 6.0) < 0.6) { c = mix(c, vec3(0.86, 0.92, 0.98), 0.6 * (1.0 - ph)); glow = max(glow, 0.05); } }
  float seen = tile(w).b;
  o0 = vec4(c, glow); o1 = vec4(n * 0.5 + 0.5, shade); o2 = vec4(id / 255.0, 0.0, liquid || id == 1.0 ? wetness : built(t) || t == 28 ? 0.1 + 0.7 * stone : 0.0, seen);
  // Depth is written by the render state: everything here lies at height zero.
}`;
// Ground that never changes is printed once and kept, each tile in a pigeonhole of its own. This takes it out again.
export const KEPT_FS = `flat in vec3 vPx; uniform sampler2D u0, u1, u2; uniform vec2 uWrap, uSize; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ vec2 p = floor(gl_FragCoord.xy) * vec2(1.0, -1.0) + vPx.xy - uWrap; ivec2 q = ivec2(p - uSize * step(uSize, p)); o0 = texelFetch(u0, q, 0); o1 = texelFetch(u1, q, 0); o2 = texelFetch(u2, q, 0); }`;
export const FLOOR_FS = [0, 1, 2].map(m => `#define MODE ${m}\n${FLOOR}`), LOOKS_FS = `#define LOOKS\n${FLOOR_FS[0]}`;
// What the ground is made of, before the sea has a say in it: here, a ragged step away, one below, one above. 64 if it was laid by hand, because the tide leaves that alone.
export const PEEK_FS = `#define MODE 0\n${FLOOR.slice(0, FLOOR.indexOf('void main(){'))}float told(vec2 p){ return float(ground(p) + (built(typ(p / T)) ? 64 : 0)) / 255.0; }
void main(){ vec2 px = floor(gl_FragCoord.xy) * vec2(1.0, vPx.z) + vPx.xy; o0 = vec4(told(px), told(px + ragged(px)), told(px + vec2(0, 1)), told(px - vec2(0, 1))); o1 = o2 = vec4(0.0); }`;

// ---- anything with geometry -------------------------------------------------
export const MESH_VS = `${C}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aE;
// Where each thing stands is written on a sheet, five to a thing and 256 things to a row. The top two rows say where each kind begins.
uniform sampler2D uInst; uniform int uBase; vec4 r0, r1, r2, aT, aM;
#ifdef MANY
#define FIRST int(texelFetch(uInst, ivec2((uBase + gl_DrawID) % 1280, (uBase + gl_DrawID) / 1280), 0).x)
#else
#define FIRST uBase
#endif
uniform vec2 uCam, uRes; uniform float uTime; uniform vec4 uPush[8]; uniform bool uStatic; uniform vec4 uPunch;
vec3 shove(vec2 root, vec4 q){ vec2 d = root - q.xy; float l = length(d), f = max(0.0, 1.0 - l / 0.85) * q.w; d *= f * 0.42 / max(l, 0.12); return vec3(d.x, -f * 0.13, d.y); }
out vec3 vW; out vec3 vN; out vec4 vC; flat out ivec2 vK; out float vS; flat out vec4 vT; flat out vec4 vM; out vec3 vL;
void main(){
  if (!uStatic) { int i = FIRST + gl_InstanceID; ivec2 q = ivec2((i & 255) * 5, 2 + (i >> 8)); r0 = texelFetch(uInst, q, 0); q.x++; r1 = texelFetch(uInst, q, 0); q.x++; r2 = texelFetch(uInst, q, 0); q.x++; aT = texelFetch(uInst, q, 0); q.x++; aM = texelFetch(uInst, q, 0); }
  vec4 p = vec4(aP, 1.0); vec3 w = uStatic ? aP : vec3(dot(r0, p), dot(r1, p), dot(r2, p));
  vec3 n = uStatic ? aN : vec3(dot(r0.xyz, aN), dot(r1.xyz, aN), dot(r2.xyz, aN));
  if (aE.y > 0.0 && !uStatic) {
    float s = aE.y * 1.6; float ph = r0.w * 1.7 + r2.w * 1.3; w.x += sin(uTime * 1.9 + ph) * 0.05 * s + sin(uTime * 0.7 + r0.w * 0.4) * 0.05 * s;
    vec2 root = vec2(r0.w, r2.w); vec3 pu = shove(root, uPush[0]) + shove(root, uPush[1]) + shove(root, uPush[2]) + shove(root, uPush[3]) + shove(root, uPush[4]) + shove(root, uPush[5]) + shove(root, uPush[6]) + shove(root, uPush[7]); w += pu * s;
  }
  if (uStatic && uPunch.z != 0.0) { vec2 d = w.xz - uPunch.xy; float f = smoothstep(1.0, 0.15, max(abs(d.x), abs(d.y))); w.y -= w.y * uPunch.z * f; w.xz += d * uPunch.z * f * 0.4; }
  vW = w; vN = n; vC = aC; vS = aE.x; vK = ivec2(int(aE.z * 255.0 + 0.5), int(aE.w * 255.0 + 0.5)); vL = aP;
  vT = uStatic ? vec4(1, 1, 1, 0) : aT; vM = uStatic ? vec4(2, 0, 0, 0) : aM;
  vec2 cam = floor(uCam * T + 0.5) / T; vec2 s = vec2(w.x - cam.x, w.z - cam.y - w.y * K) * T; vec2 half_ = floor(uRes * 0.5);
  gl_Position = vec4((s.x + half_.x) / uRes.x * 2.0 - 1.0, 1.0 - (s.y + half_.y) / uRes.y * 2.0, 1.0 - 2.0 * (w.y - YMIN) / YSPAN, 1.0);
}`;
export const MESH_FS = `${C}${NOISE}
in vec3 vW; in vec3 vN; in vec4 vC; flat in ivec2 vK; in float vS; flat in vec4 vT; flat in vec4 vM; in vec3 vL; uniform sampler2D uPal; uniform sampler2D uTiles; uniform vec2 uRegion; uniform float uEve;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
vec3 pal(int t, int k){ return texelFetch(uPal, ivec2(k, t + 40), 0).rgb; }
bool rough(int m){ return (m >= 1 && m <= 4) || m == 7; }
void main(){
  vec3 n = normalize(vN), c = vC.rgb; float glow = vC.a, shade = vS; int kind = vK.x, m = vK.y; if (vM.y < 0.0) c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.34, 0.31, 0.42), clamp(-vM.y * vC.a * 1.2, 0.0, 1.0)); // a fire that is out
  if (vM.z > 0.0) { vec2 q = floor(gl_FragCoord.xy); if (h21(q * 1.0 + floor(vW.xz * 3.0)) < vM.z) discard; }
  float seen = 1.0; if (kind == 6) { c = mix(vec3(0.24, 0.3, 0.42) * (0.8 + 0.4 * c.g), c, uEve); glow *= uEve; kind = 5; } // window panes: dull by day, lit by evening
  if (kind == 1 || kind == 2) {
    seen = texture(uTiles, (floor(vW.xz - vec2(0.0, 0.02)) - uRegion + 0.5) / vec2(RW, RH)).b;
    if (rough(m)) { // one rock runs into the next along a ragged line, never along a tile
      vec2 j = kind == 2 ? floor(vW.xz * T) : floor(vec2(vW.x, vW.y * K) * T), k = vec2(sm(j * 2.2 + 19.0) - 0.5, sm(j * 2.2 + 73.0) - 0.5) * 1.5 + vec2(sm(j * 7.0) - 0.5, sm(j * 7.0 + 33.0) - 0.5) * 0.5;
      vec2 at = kind == 2 ? vW.xz + k : vec2(vW.x + k.x, vW.z - 0.3); int m2 = int(texture(uTiles, (floor(at) - uRegion + 0.5) / vec2(RW, RH)).g * 255.0 + 0.5); if (rough(m2)) m = m2;
    }
    vec3 c0 = pal(m, 0), c1 = pal(m, 1), c2 = pal(m, 2), c3 = pal(m, 3); float tv = vC.r; vec2 px; m = m == 18 ? 11 : m == 19 || m == 20 ? 12 : m;
    if (kind == 2) {
      px = floor(vec2(vW.x, vW.z) * T); float a = sm(px * 1.1 + 40.0), b = sm(px * 3.0); c = c3;
      if (vC.g > 0.5) c = mix(c2, c1, 0.05);                                    // the lip catches the light
      else if (m == 17 || m == 6 || m == 8 || m == 9 || (m > 11 && m < 17) || m == 21 || m == 23) {                                             // planed boards, pegged at the ends
        vec2 e = mod(px, vec2(24.0, 6.0)); float h = h21(vec2(floor(px.x / 24.0), floor(px.y / 6.0)) * 5.0), gr = sm(vec2(px.x * 1.2, px.y * 8.0)); vec3 wd = m == 17 ? c0 : vec3(0.29, 0.19, 0.25); c = mix(wd, h > 0.5 ? wd * 1.2 : wd * 0.86, abs(h - 0.5)); if (gr > 0.66) c *= 0.9; if (e.y < 1.0 || e.x < 1.0) c = wd * 0.74;
      }
      else if (m == 5 || m == 11 || m == 12) { vec2 e = mod(px, vec2(12.0)); float h = h21(floor(px / 12.0) * 3.0); c = mix(c3, h > 0.5 ? c1 : c0, abs(h - 0.5) * 0.7); if (e.x < 1.0 || e.y < 1.0) c = c0; }
      else if (m == 10) { float e = mod(px.x, 6.0); c = e < 1.0 ? c0 : mix(c3, c2, step(0.62, sm(vec2(px.x * 9.0, px.y * 1.4))) * 0.5); }
      else if (m == 13 || m == 14) { vec2 e = mod(px, 24.0); c = (e.x < 1.0 || e.y < 1.0) ? c0 : c3; if ((e.x == 3.0 || e.x == 20.0) && (e.y == 3.0 || e.y == 20.0)) c = c2; }
      else if (m == 16) { c = mix(c1, c2, step(0.6, sm(px * 1.2 + px.yx))); }
      else if (m == 22) {                                                       // capstones, chiselled, with moss in the joints
        vec2 cell = floor(px / 24.0), e = abs(mod(px, 24.0) - 11.5); float h = h21(cell * 3.0 + 7.0), d = max(e.x, e.y), f = e.x + e.y; c = mix(c3, h > 0.5 ? c2 : c1, abs(h - 0.5) * 0.6);
        if (d > 11.0) c = c0; else if (d > 10.0) c = mix(c3, c2, 0.75); else if (d > 7.0 && d < 8.0) c = mix(c3, c0, 0.6); else if (d > 6.0 && d < 7.0) c = mix(c3, c2, 0.4);
        if (h > 0.55 && f < 5.0) c = f < 3.0 ? mix(c2, vec3(0.92, 0.72, 0.3), 0.6) : c0; if (abs(a - 0.5) < 0.013) c = c0;
        float mo = a * 0.6 + b * 0.4; if (mo > 0.66) c = b > 0.55 ? vec3(0.6, 0.72, 0.36) : vec3(0.33, 0.5, 0.33);
      }
      else {                                                                    // split along its bedding, and whatever will grow on it growing on it
        float k = a * 3.4 + b * 0.55 + px.y * 0.012, l = fract(k), pl = fract(floor(k) * 0.37 + 0.2); bool dry = m == 1 || m == 2 || m == 7; vec3 tp = mix(mix(c3, c1, 0.4), mix(c1, c2, 0.3), pl); c = l < 0.09 ? c0 : l < 0.22 ? mix(tp, c2, 0.5) : tp;
        float cr = abs(sm(px * vec2(2.2, 1.7) + 33.0) - 0.5); if (cr < 0.02) c = c0; else if (cr < 0.045) c = mix(c, c2, 0.35); float g = sm(px * 0.75 + 250.0) * 0.72 + b * 0.28; vec2 tu = floor(px / vec2(3.0, 4.0)), te = px - tu * vec2(3.0, 4.0); float th = h21(tu * 3.0 + 5.0);
        if (dry && vW.z < 58.0 && g > (m == 7 ? 0.62 : 0.43)) { float ed = g - (m == 7 ? 0.62 : 0.43); int fl = sm(px * 0.42 + 71.0) > 0.52 ? 2 : 3; vec3 g0 = texelFetch(uPal, ivec2(0, fl), 0).rgb, g1 = texelFetch(uPal, ivec2(1, fl), 0).rgb, g2 = texelFetch(uPal, ivec2(2, fl), 0).rgb, g3 = texelFetch(uPal, ivec2(3, fl), 0).rgb; c = ed < 0.022 ? g0 * 0.8 : b > 0.6 ? mix(g1, g2, 0.8) : b < 0.36 ? g0 : g1; if (ed > 0.03 && th > 0.7 && te.x < 1.0) c = te.y < 1.0 && th > 0.9 ? g3 : g2; }
        else if (m == 3) { if (g > 0.56) { c = b > 0.55 ? vec3(0.42, 0.5, 0.26) : vec3(0.2, 0.33, 0.27); if (th > 0.8 && te.x < 1.0) c = vec3(0.62, 0.62, 0.3); } else if (th > 0.88 && te.x < 2.0 && te.y < 2.0) c = te.y < 1.0 ? vec3(0.9, 0.88, 0.8) : c0; }
        else if (m == 4) { if (cr < 0.012) { c = vec3(0.25, 0.75, 0.72); glow = 0.3; } } else if (!dry || vW.z > 58.0) c = mix(c, c0, 0.3); c = mix(c, vec3(dot(c, vec3(0.35, 0.5, 0.15))), 0.1) * 0.86;
      }
      c *= 0.94 + 0.12 * tv; if (!rough(m) && m != 6 && vC.g < 0.5) c = mix(c, c0, 0.38) * 0.62;      // a built wall is its face; the top only frames it
    } else {
      px = floor(vec2(vW.x, vW.y * K) * T); float up = vW.y; float a = sm(px * vec2(1.4, 2.6) + 11.0 + tv * 0.0), b = sm(px * vec2(4.0, 5.0) + 90.0); c = c1;
      if (m == 6) {                                                             // two shelves of books, no two alike
        float sh = px.y < 10.0 ? 0.0 : 1.0, y = px.y - sh * 10.0, bx = floor(px.x / 3.0), h = h21(vec2(bx, sh * 7.0 + 3.0)), tall = 5.0 + floor(h * 4.0); vec3 bk = h < 0.3 ? c1 : h < 0.55 ? c3 : h < 0.8 ? vec3(0.62, 0.24, 0.24) : c2; c = c0 * 0.75;
        if (y < 1.0) c = c1 * 0.9; else if (y < 1.0 + tall) { c = bk; if (mod(px.x, 3.0) < 1.0) c *= 0.62; else if (y == tall - 1.0 || y == 3.0) c = mix(bk, vec3(0.95, 0.77, 0.4), 0.7); } if (mod(px.x, 24.0) < 2.0) c = c1; }
      else if (m == 8) {                                                        // damask: a leaf, and its reflection
        vec2 e = mod(px, vec2(12.0, 14.0)) - vec2(5.5, 6.5); e.x = abs(e.x); float r = length(e * vec2(1.25, 0.8)); c = mod(floor(px.x / 6.0), 2.0) > 0.5 ? c1 : c1 * 0.93; if (r < 4.6 && r > 3.2) c = c2; if (r < 1.8) c = c3; if (e.x < 1.0 && abs(e.y) < 6.0) c = mix(c2, c3, 0.4); if (r > 4.9 && abs(e.x - 4.0) < 1.0 && abs(e.y) > 4.0) c = c2; if (px.y < 4.0) c = px.y == 3.0 ? c3 : c0; }
      else if (m == 9) { float e = mod(px.x, 8.0); c = e < 4.0 ? c1 : mix(c2, c1, 0.25); if (e == 1.0 || e == 2.0) c = mix(c1, c3, 0.35); if (e == 4.0 || e == 7.0) c = c2 * 0.8; if (px.y < 6.0) c = px.y == 5.0 ? c3 : mod(px.x, 12.0) < 1.0 ? c0 : c1 * 0.8; if (px.y == 16.0) c = c3; }
      else if (m == 16) { vec2 e = vec2(mod(px.x + floor(px.y / 9.0) * 5.0, 10.0) - 4.5, mod(px.y, 9.0) - 4.0); float lf = abs(e.x - e.y * 0.5) + abs(e.y) * 0.35; c = c1; if (lf < 1.9) c = c2; if (abs(e.x - e.y * 0.5) < 0.6 && abs(e.y) < 3.5) c = c2 * 1.18; if (h21(floor(px / 3.0)) > 0.965) c = c3; if (px.y < 3.0) c = c0; }
      else if (m == 21) { vec2 e = vec2(mod(px.x, 16.0), px.y); float gr = sm(vec2(px.x * 4.0, px.y * 0.9)); c = gr > 0.6 ? c1 * 0.88 : c1; bool pn = e.x > 2.0 && e.x < 14.0; if (pn && e.y > 3.0 && e.y < 13.0) { c = (e.x == 3.0 || e.y == 12.0) ? c0 : (e.x == 13.0 || e.y == 4.0) ? c2 : mix(c1, c2, 0.35 * step(gr, 0.5)); } if (e.y == 15.0) c = c3; if (e.y == 14.0 || e.y < 1.0) c = c0; if (e.x < 1.0 && e.y < 14.0) c = c0; if (e.y > 15.0) c = mix(c1, c2, 0.4); }
      else if (m == 23) { float row = floor(px.y / 6.0), x = mod(px.x + mod(row, 2.0) * 6.0, 12.0) - 6.0, y = mod(px.y, 6.0), r = length(vec2(x, y * 1.3)); c = r < 6.2 && r > 5.0 ? c0 : r < 3.8 && r > 2.6 ? c2 : r < 1.4 ? c2 : c1; if (px.y >= 17.0) c = px.y == 17.0 ? c0 : c3; }
      else if (m == 5 || m == 11 || m == 12) { float row = floor(px.y / 6.0); vec2 e = vec2(mod(px.x + mod(row, 2.0) * 6.0, 12.0), mod(px.y, 6.0)); float h = h21(vec2(floor((px.x + mod(row, 2.0) * 6.0) / 12.0), row * 5.0)); c = h > 0.66 ? mix(c1, c2, 0.4) : h < 0.3 ? mix(c1, c0, 0.45) : c1; if (e.x < 1.0 || e.y < 1.0) c = c0; else if (e.y > 4.0) c = mix(c, c2, 0.55); if (m == 5 && h > 0.965) c = vec3(0.95, 0.77, 0.36);
        if (m == 5 && h21(floor(vW.xz / 13.0) * 5.0 + 61.0) < 0.72) { // a line of lettering runs round the better rooms
          vec3 gold = vec3(0.95, 0.77, 0.36); float col = floor(px.x / 8.0); vec2 g = vec2(abs(mod(px.x, 8.0) - 3.0), px.y - 10.0);
          if (px.y >= 8.0 && px.y <= 16.0) { c = c0 * 0.75; if (px.y == 8.0 || px.y == 16.0) c = mix(c1, gold, 0.62); else if (g.y >= 0.0 && g.y < 5.0 && g.x < 3.0 && h21(vec2(col * 7.0 + g.x, g.y + 3.0)) > 0.46 && h21(vec2(col, 9.0)) > 0.14) { c = gold; glow = 0.12; } }
        } }
      else if (m == 10) { float e = mod(px.x, 6.0); c = e < 1.0 ? c0 : e < 2.0 ? c2 : mix(c1, c0, step(0.6, sm(vec2(px.x * 9.0, px.y * 1.6))) * 0.5); if (px.y == 3.0 || px.y == 15.0) c = mix(c, c0, 0.6); }
      else if (m == 13 || m == 14) { vec2 e = mod(px, vec2(12.0, 10.0)); c = (e.x < 1.0 || e.y < 1.0) ? c0 : e.y > 8.0 ? c2 : c1; if (e.x == 3.0 && e.y == 5.0) c = c2; if (px.y == 11.0) c = c3; if (px.y < 2.0) c = c0; }
      else if (m == 17) {                                                       // posts, braces and plaster, and a window with someone home
        float cell = floor(px.x / 24.0), h = h21(vec2(cell, floor(vW.z + 0.3)) * 5.0 + 1.0), ex = mod(px.x, 24.0), gr = sm(vec2(px.x * 5.0, px.y * 1.2)); vec3 wd = c3 * (gr > 0.6 ? 0.84 : 1.0); c = mix(c1, c1 * 0.86, step(0.62, sm(px * 1.7))); if (h21(px) > 0.985) c = c1 * 0.75;
        float sl = h < 0.5 ? ex - 3.0 : 20.0 - ex; bool win = h > 0.66 && abs(ex - 11.5) < 6.0 && px.y > 5.0 && px.y < 16.0;
        if (h <= 0.66 && abs((px.y - 3.0) - sl * 0.82) < 1.6) c = wd; if (win) { bool fr = abs(ex - 11.5) > 5.0 || px.y < 7.0 || px.y > 14.0 || abs(ex - 11.5) < 1.0 || px.y == 10.0; c = fr ? c0 : mix(vec3(0.3, 0.38, 0.5), vec3(1.0, 0.8, 0.42), uEve); if (!fr) glow = 0.42 * uEve; }
        if (ex < 3.0 || ex > 20.0) c = wd; if (px.y < 3.0 || px.y > 16.0) c = wd; if (ex == 3.0 || ex == 20.0 || px.y == 3.0 || px.y == 16.0) c = c0; if (px.y == 19.0 && (ex == 1.0 || ex == 22.0)) c = c0;
      }
      else if (m == 22) {                                                       // coursed stone with blind arches, a frieze and a plinth
        float cell = floor(px.x / 24.0), h = h21(vec2(cell, floor(vW.z + 0.3)) * 7.0 + 3.0), ex = mod(px.x, 24.0) - 11.5, ax = abs(ex), row = floor(px.y / 5.0); vec2 e = vec2(mod(px.x + mod(row, 2.0) * 5.0, 10.0), mod(px.y, 5.0)); float hb = h21(vec2(floor((px.x + mod(row, 2.0) * 5.0) / 10.0), row * 5.0));
        c = hb > 0.66 ? mix(c1, c2, 0.45) : hb < 0.3 ? mix(c1, c0, 0.45) : c1; if (e.x < 1.0 || e.y < 1.0) c = c0; else if (e.y > 3.0) c = mix(c, c2, 0.3);
        vec3 gold = vec3(0.95, 0.74, 0.32); float r = px.y < 10.0 ? ax : length(vec2(ex, px.y - 10.0));
        if (h < 0.42) {                                                         // an arch, and in some of them a lamp still carved
          if (r < 8.0) c = r > 7.0 ? c0 : r > 5.5 ? (mod(floor(atan(px.y - 9.0, ex) * 4.0), 2.0) > 0.5 ? c2 : c3) : mix(c0 * 0.55, c0, smoothstep(12.0, 4.0, px.y));
          if (h < 0.2 && r < 5.5) { float fy = px.y - 6.0, w = fy < 0.0 ? 0.0 : fy < 3.0 ? 1.6 + fy * 0.4 : max(0.0, 3.1 - (fy - 3.0) * 0.72); if (ax < w && fy >= 0.0) { c = ax < w - 1.6 && fy < 4.0 ? vec3(1.0, 0.93, 0.72) : gold; glow = 0.16; } if (fy >= -2.0 && fy < -1.0 && ax < 3.0) c = c2; }
        } else if (h > 0.84) { float q = length(vec2(ex, px.y - 10.5)); if (q < 5.5) c = q > 4.5 ? c2 : q > 3.5 ? c0 : mod(floor(atan(px.y - 10.5, ex) * 2.55), 2.0) > 0.5 ? c3 : mix(c1, c0, 0.5); if (q < 1.5) c = gold; }
        if (px.y < 4.0) c = px.y == 3.0 ? c2 : px.y < 1.0 ? c0 : mod(px.x, 12.0) < 1.0 ? c0 : c3;
        if (px.y >= 17.0) { float z = abs(mod(px.x, 8.0) - 3.5); c = px.y == 17.0 ? c0 : px.y - 17.5 > z ? c3 : z < 1.0 && px.y > 19.0 ? gold : mix(c0, c1, 0.4); }
        if (abs(a - 0.5) < 0.012) c = c0 * 0.8; float mo = sm(px * vec2(1.6, 2.2) + 140.0) + (1.0 - up) * 0.2; if (mo > 0.84) c = b > 0.5 ? vec3(0.55, 0.67, 0.34) : vec3(0.28, 0.44, 0.31);
      }
      else if (m == 15) { vec2 e = mod(px, vec2(8.0, 8.0)); float h = h21(floor(px / 8.0) + 9.0); c = (e.x < 1.0 || e.y < 1.0) ? c0 : e.y > 6.0 ? c2 : c1; if (h > 0.72) { vec2 q = abs(e - vec2(4.0)); if (q.x + q.y < 1.5 || (h > 0.88 && (q.x < 0.5 || q.y < 0.5) && q.x + q.y < 3.5)) { c = c3; glow = 0.5; } } }
      else {                                                                    // strata, bitten by the gouge
        float k = up * 4.4 + a * 2.6 + b * 0.5; float l = fract(k); float band = fract(floor(k) * 0.37); c = band > 0.6 ? mix(c1, c2, 0.42) : band < 0.25 ? mix(c1, c0, 0.38) : c1; if (l < 0.17) c = mix(c, c0, 0.85); else if (l > 0.84) c = mix(c, c2, 0.75);
        if (h21(floor(px / vec2(3.0, 1.0))) > 0.955) c = c0;
      }
      n = normalize(n + vec3((b - 0.5) * 0.8, (a - 0.5) * 0.5, 0.0)); c = min(c * 1.16, 1.0); shade *= 0.7 + 0.3 * smoothstep(0.0, 0.6, up);
    }
  }
  c *= vT.rgb; float fl = vT.a; c = mix(c, min(c * 1.25 + vec3(0.24, 0.2, 0.15) * smoothstep(0.04, 0.3, max(c.r, max(c.g, c.b))), 1.0), clamp(fl, 0.0, 1.0)); glow = clamp(max(glow * (1.0 + vM.y), fl * 0.4), 0.0, 1.0);
  o0 = vec4(c, glow); o1 = vec4(n * 0.5 + 0.5, clamp(shade, 0.0, 1.0)); o2 = vec4(vM.x / 255.0, float(kind) / 255.0, vM.w / 255.0, seen);
}`;

// ---- lighting, engraving and ink ---------------------------------------------
export const COMPOSE_FS = `${C}${NOISE}${MAP}
in vec2 vUv; uniform sampler2D u0, u1, u2, uDepth, uLa, uLb, uLd, uAmb; uniform vec2 uCam, uRes, uRegion; uniform vec3 uInk, uHaze, uSky; uniform float uTime, uTone, uMemory, uUnder, uTide; uniform vec3 uSun, uSunD; uniform vec4 uFog, uWin, uLitA; uniform vec3 uLitB; uniform vec2 uAir, uSnow;
layout(location=0) out vec4 o; layout(location=1) out vec4 oGlow;
float yAt(ivec2 p){ return (1.0 - texelFetch(uDepth, p, 0).r) * YSPAN + YMIN; }
vec3 amb(vec2 uv){ // B-spline filtered tile light, so spill curves instead of forming diamonds
  vec2 sz = vec2(RW, RH), p = uv * sz - 0.5, f = fract(p); p -= f; vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 s0 = w0 + w1, s1 = w2 + w3, f0 = w1 / s0 - 1.0 + 0.5, f1 = w3 / s1 + 1.0 + 0.5;
  return (texture(uAmb, (p + f0) / sz).rgb * s0.x + texture(uAmb, (p + vec2(f1.x, f0.y)) / sz).rgb * s1.x) * s0.y + (texture(uAmb, (p + vec2(f0.x, f1.y)) / sz).rgb * s0.x + texture(uAmb, (p + f1) / sz).rgb * s1.x) * s1.y;
}
float engrave(vec2 px, int kind, vec3 n){
  // Threshold field whose level sets are long tapered cuts. Direction follows the surface.
  float wob = (sm(px * 1.3) - 0.5) * 7.0; float v;
  if (kind == 1) v = px.x + px.y * 0.25 + wob * 0.7; else if (kind == 2) v = px.x * 0.55 + px.y * 0.85 + wob; else if (kind >= 3) v = px.y * 0.8 - px.x * 0.6 + n.x * 3.0; else v = px.y + wob;
  float tri = abs(fract(v / 4.0) * 2.0 - 1.0); return clamp(tri * 0.86 + (sm(px * 3.1 + 77.0) - 0.5) * 0.7 + 0.07, 0.02, 0.98);
}
// Is there a body at this height, between the ground here and the light? Whatever carries a light of its own (id over 202) throws no shadow.
float bodyAt(ivec2 p, vec2 d, float h, bool any){
  ivec2 r = clamp(p + ivec2(int(floor(d.x * T + 0.5)), int(floor((h * K - d.y) * T + 0.5))), ivec2(0), ivec2(uRes) - 1); vec4 q = texelFetch(u2, r, 0); float id = q.r * 255.0; if (q.g * 255.0 < 2.5 || id < 0.5 || (!any && id > 202.5 && id < 209.5)) return 0.0;
  float up = yAt(r) - h; return up > -0.03 && up < 0.5 ? 1.0 : 0.0;
}
void edge(ivec2 r, float id, int kind, float y, inout float near, inout float idn){
  r = clamp(r, ivec2(0), ivec2(uRes) - 1); vec4 mr = texelFetch(u2, r, 0); float ir = floor(mr.r * 255.0 + 0.5); if (ir <= 1.0 || (ir == id && kind < 3)) return; float yr = yAt(r);
  if (ir != id && ir > 1.0 && yr > y + 0.05) { near = 1.0; idn = max(idn, mr.b * 255.0); } else if (ir == id && id > 1.0 && kind >= 3 && yr > y + 0.3) near = max(near, 0.7);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(u0, p, 0), b = texelFetch(u1, p, 0), m = texelFetch(u2, p, 0);
  int kind = int(m.g * 255.0 + 0.5); float id = floor(m.r * 255.0 + 0.5), y = yAt(p); vec3 n = normalize(b.xyz * 2.0 - 1.0);
  vec2 half_ = floor(uRes * 0.5), cam = floor(uCam * T + 0.5); vec2 sp = vec2(float(p.x), uRes.y - 1.0 - float(p.y));
  vec2 g = sp - half_ + cam; vec3 w = vec3((g.x + 0.5) / T, y, (g.y + 0.5) / T + y * K); vec2 px = kind == 1 ? vec2(g.x, floor(y * K * T)) : g;
  vec2 q = w.xz; if (kind == 1) q += normalize(n.xz + vec2(0.0, 0.01)) * 0.3; if (kind == 4) q += vec2(0.0, 0.16);
  vec2 uv = (q - uRegion) / vec2(RW, RH);
  vec3 dir = texture(uLd, uv).rgb; vec3 L = (kind == 0 ? texture(uLb, uv).rgb : texture(uLa, uv).rgb); if (kind >= 3 && id == 2.0 && y > 1.12) { vec2 k = vec2(0.85) / vec2(RW, RH); L = max(L, max(texture(uLa, uv + vec2(0.0, k.y)).rgb, max(texture(uLa, uv + vec2(k.x, 0.0)).rgb, max(texture(uLa, uv - vec2(k.x, 0.0)).rgb, texture(uLa, uv - vec2(0.0, k.y)).rgb))) * 0.85); } vec3 A = amb(uv); { float am = max(A.r, max(A.g, A.b)); A *= smoothstep(0.02, 0.27, am); } // spill light dies away to nothing, so the dark is really dark
  vec2 ld = dir.xy / max(dir.z, 1e-4); vec3 lv = normalize(vec3(ld.x, 0.62, ld.y)); float nd = dot(n, lv);
  float wrap = kind == 0 ? clamp(nd * 1.16, 0.0, 1.3) : kind == 1 ? 0.62 + 0.55 * nd : kind == 2 ? 0.8 + 0.35 * max(nd, 0.0) : 0.42 + 0.78 * nd;
  float dusk = 0.0; if (kind == 0 && dir.z > 0.004) { // shadows with the shape of the thing that throws them, and a dark seat under it
    float lean = length(ld), sh = 0.0; vec2 to = ld / max(lean, 1e-3); if (lean > 0.2) for (int i = 1; i <= 12; i++) { float s = float(i) * 0.105; if (bodyAt(p, to * s, s * 0.72 + 0.02, false) > 0.5) { sh = 1.0 - 0.8 * float(i) / 12.0; break; } } // the nearest is the darkest
    float seat = (bodyAt(p, vec2(0.09, 0.0), 0.03, true) > 0.5 || bodyAt(p, vec2(-0.09, 0.0), 0.03, true) > 0.5 || bodyAt(p, vec2(0.0, -0.09), 0.03, true) > 0.5 ? 0.55 : 0.0) + (bodyAt(p, vec2(0.17, -0.06), 0.03, true) > 0.5 || bodyAt(p, vec2(-0.17, -0.06), 0.03, true) > 0.5 || bodyAt(p, vec2(0.0, -0.2), 0.03, true) > 0.5 ? 0.35 : 0.0);
    sh *= smoothstep(0.2, 0.6, lean); L *= 1.0 - 0.45 * sh; A *= 1.0 - 0.3 * sh; dusk = max(sh, seat) * smoothstep(0.03, 0.3, max(L.r, max(L.g, L.b)) + max(A.r, max(A.g, A.b)));
  }
  // The sun, and what stands in its way. uSunD: where it is on the ground plane, and how far it climbs for each step toward it.
  vec4 mp = mapAt(w.xz, uRegion);
  if (uUnder < 0.5 && y > -0.2 && !(kind == 0 && id == 1.0) && (y > uSnow.y || mp.b < 0.3)) { // what the season has let fall: leaves, petals, snow
    float land = smoothstep(0.9, 0.97, mp.r);
    if (kind == 0 && land > 0.5 && uLitA.a > 0.0) { vec2 ce = floor(px / vec2(5.0, 4.0)), e = px - ce * vec2(5.0, 4.0); float h = h21(ce * 3.0 + 57.0), dn = uLitA.a * (m.b > 0.05 ? 0.5 : 1.0) * smoothstep(0.36, 0.66, sm(px * 0.34 + 170.0)) * 2.0; if (h < dn && ((e.x > 0.5 && e.x < 3.5 && e.y == 1.0) || (e.x > 1.5 && e.x < 4.5 && e.y == 2.0))) a.rgb = mix(uLitA.rgb, uLitB, step(0.5, fract(h * 97.0))) * (e.y == 2.0 ? 0.72 : 1.0); }
    if (uSnow.x > 0.0 && n.y > 0.52 && !(kind >= 3 && id == 2.0)) {
      float k = sm(px * 0.3 + 24.0) * 0.6 + sm(px * 1.9 + 8.0) * 0.28 + sm(px * 5.0) * 0.12, cov = uSnow.x * (kind == 0 ? (m.b > 0.05 ? 0.43 : 0.69) * land : kind == 2 ? 0.9 : 0.52 + 0.3 * smoothstep(0.55, 0.9, n.y)), dr = sin(px.y * 0.2 + sm(px * vec2(0.34, 0.24) + 90.0) * 9.0) * smoothstep(0.46, 0.7, sm(px * vec2(0.9, 2.2) + 44.0));
      if (k < cov) { a.rgb = k > cov - 0.022 ? vec3(0.56, 0.62, 0.78) : dr > 0.6 ? vec3(0.93, 0.95, 0.99) : dr < -0.6 ? vec3(0.73, 0.78, 0.89) : k > cov - 0.075 ? vec3(0.76, 0.81, 0.91) : vec3(0.83, 0.87, 0.94); a.a *= 0.4; if (kind == 0) { n = normalize(vec3(0.0, 1.0, dr * 0.12)); m.b = 0.0; } }
    }
  }
  float roofed = y < 1.16 ? smoothstep(0.3, 0.7, mp.b) : 0.0; float sun = 0.0, sl0 = max(uSun.r, uSun.g);
  float beam = 0.0; if (sl0 > 0.01 && roofed > 0.5 && kind == 0 && uWin.w > 0.0 && w.z < uWin.z && w.z > uWin.z - 5.0) { // the shop window, laid out on the floor and walked slowly across it by the sun
    float s = (uWin.z - w.z) / max(uSunD.y, 0.05), h = s * (0.17 + 0.1 * uSunD.z), x = w.x + uSunD.x * s * 0.5; float fx = fract(x), fy = (h - 0.3) / 0.72; if (x > uWin.x && x < uWin.y && fy > 0.0 && fy < 1.0 && fx > 0.12 && fx < 0.88) { beam = (abs(fx - 0.5) < 0.05 || abs(fy - 0.5) < 0.06) ? 0.12 : 0.85 + (uWin.w - 1.0) * 0.09; for (int i = 1; i <= 5; i++) beam *= 1.0 - 0.8 * bodyAt(p, uSunD.xy * float(i) * 0.14, float(i) * 0.14 * uSunD.z * 0.8 + 0.02, true); }
  }
  if (sl0 > 0.01 && roofed < 0.99) {
    float cover = 0.0, top = texelFetch(uMap, clamp(ivec2(floor(w.xz - uRegion)), ivec2(0), ivec2(RW, RH) - 1), 0).a * 4.0; for (int i = 1; i <= 14; i++) { float s = float(i) * 0.24, h = y + 0.04 + s * uSunD.z; if (h >= top) break; vec2 at = w.xz + vec2(0.0, kind == 1 ? 0.3 : 0.0) + uSunD.xy * s; cover = max(cover, smoothstep(0.0, 0.16, mapAt(at, uRegion).g * 4.0 - h)); if (cover >= 1.0) break; }
    if ((kind == 0 || kind == 2) && cover < 0.9) for (int i = 1; i <= 9; i++) { float s = float(i) * 0.1; if (bodyAt(p, uSunD.xy * s, s * uSunD.z + 0.02, true) > 0.5) { cover = 0.9; break; } }
    vec3 sd = normalize(vec3(uSunD.x, uSunD.z, uSunD.y)); float ns = dot(n, sd); sun = (1.0 - cover) * (kind == 0 ? clamp(0.25 + ns, 0.0, 1.15) : kind == 1 ? clamp(0.4 + 0.7 * ns, 0.0, 1.1) : clamp(0.3 + 0.95 * ns, 0.0, 1.2)) * (1.0 - roofed);
    float cv = sm(w.xz * vec2(1.25, 1.7) + vec2(uTime * 0.62, uTime * 0.2)) * 0.68 + sm(w.xz * vec2(3.6, 5.0) + vec2(uTime * 1.5, 0.0)) * 0.32; sun *= 1.0 - uAir.x * smoothstep(0.53, 0.63, cv); // cloud shadows go over
  }
  sun += beam; vec3 air = uSky * (0.84 + 0.16 * n.y) * (1.0 - 0.93 * roofed) + uSun * sun;
  if (uUnder > 0.0) { float dp = max(0.0, uTide - mp.r - y * 0.06); float ca = abs(sm(g * 0.9 + vec2(uTime * 7.0, uTime * 3.0)) - sm(g * 1.15 - vec2(uTime * 5.0, -uTime * 4.0) + 60.0)); float lit = exp(-dp * 3.6); vec3 deepc = air * vec3(0.26, 0.72, 0.95) * lit * (0.6 + 1.5 * smoothstep(0.05, 0.0, ca) * (n.y > 0.3 ? 1.0 : 0.3)); air = mix(air, deepc, uUnder); }
  L *= max(wrap, 0.12); L += A * (kind == 2 ? 1.7 : 0.8 + 0.2 * n.y) + air; float shade = b.a; L *= shade;
  float lum = max(L.r, max(L.g, L.b)); vec3 hue = L / max(lum, 1e-4);
  // Tone: four cuts from ink to paper.
  float t = 1.0 - exp(-lum * uTone); float N = kind == 0 ? 7.0 : 4.0; float s = t * N, f = fract(s), lv0 = floor(s); float e; float sl = 1.75;
  if (kind == 0) { // hatching belongs to the last of the light on bare earth; a made floor darkens stone by stone
    if (id == 0.0 && m.b > 0.05) { e = clamp(0.5 + ((m.b - 0.1) / 0.7 - 0.5) * 0.8 + (h21(px) - 0.5) * 0.12, 0.03, 0.97); sl = 1.5; } else if (lv0 > 0.5 && id == 0.0) { e = clamp(0.5 + (sm(px * 2.6 + 30.0) - 0.5) * 0.9 + (h21(px) - 0.5) * 0.5, 0.03, 0.97); sl = 1.35; } else { e = engrave(px, kind, n); sl = 3.0; }
  } else if (kind == 2) { e = 0.5 + (sm(px * 1.2 + 55.0) - 0.5) * 0.7; sl = 5.0; } else e = engrave(px, kind, n);
  float ff = clamp((f - 0.5) * sl + 0.5, 0.0, 1.0); float cut = lv0 + step(e, ff); float tone = cut / N;
  tone = tone * tone * 0.35 + tone * 0.65;
  vec3 alb = a.rgb; vec3 lit = alb * mix(vec3(1.0), hue, kind >= 3 ? 0.26 : 0.5) * 1.24; vec3 ink = uInk;
  vec3 deep = mix(ink, alb * mix(uHaze * 1.6, hue, 0.35), 0.5);
  vec3 c = tone < 0.5 ? mix(ink, mix(deep, lit, 0.42), tone * 2.0) : mix(mix(deep, lit, 0.42), lit, tone * 2.0 - 1.0);
  // Solid ink: what no light reaches is as black as the block was before anyone cut it.
  c = mix(ink * 0.3, c, smoothstep(0.012, 0.13, lum));
  // Past paper: two more cuts, taking on the colour of the flame itself.
  float hs = clamp((lum - 0.62) / 1.15, 0.0, 1.0) * 2.0, hot = (floor(hs) + step(e, fract(hs))) * 0.5 * (1.0 - 0.8 * smoothstep(0.55, 0.9, max(alb.r, max(alb.g, alb.b)))); c = mix(c, (c * 1.3 + alb * 0.12) * mix(vec3(1.0), hue, 0.36) + hue * 0.085, hot);
  c *= mix(vec3(1.0), vec3(0.6, 0.54, 0.68), dusk);
  // Reflections: walk up the screen for whatever stands behind the water.
  if (m.b > 0.0 && kind == 0 && id == 1.0 && m.b > 0.9) {
    float wv = sin(g.y * 0.7 + uTime * 2.2) * 1.2 + sin(g.y * 0.31 - uTime * 1.3) * 1.0;
    for (int k = 2; k < 40; k += 2) { ivec2 r = p + ivec2(int(wv * min(1.0, float(k) / 8.0)), k); if (r.y >= int(uRes.y)) break; float yy = yAt(r), want = float(k) / (2.0 * K * T); if (yy > want * 0.82 && yy > 0.12 && texelFetch(u2, r, 0).g * 255.0 > 0.5) { vec4 ra = texelFetch(u0, r, 0); vec2 ruv = (vec2((g.x + 0.5) / T, (g.y + 0.5 - float(k)) / T + yy * K + 0.25) - uRegion) / vec2(RW, RH); vec3 rl = texture(uLa, ruv).rgb + amb(ruv); float rm = 1.0 - exp(-max(rl.r, max(rl.g, rl.b)) * uTone); c = mix(c, mix(ink, ra.rgb * mix(vec3(1.0), rl / max(max(rl.r, max(rl.g, rl.b)), 1e-3), 0.5), floor(rm * 4.0 + 0.5) / 4.0) + ra.rgb * ra.a * 0.7, 0.5 * (1.0 - float(k) / 46.0)); break; } }
  }
  if (kind == 0 && id == 1.0 && m.b > 0.9 && uUnder < 0.5) { // still water holds the sky, and breaks the sun into chips
    float sw = sm(g * vec2(0.55, 1.9) + vec2(uTime * 2.2, uTime * 0.7)), up = sm(g * vec2(0.22, 0.36) + vec2(uTime * 0.7, 0.0)); vec3 skc = uSky * 1.75 + uSun * 0.42 + vec3(0.015, 0.02, 0.04); bool sea = m.b > 0.985; c = mix(c, skc, sea ? 0.05 + 0.09 * step(0.56, up) + 0.14 * step(0.8, sw) : 0.2 + 0.14 * step(0.56, up) + 0.14 * step(0.72, sw)); float gl = sm(g * vec2(1.6, 4.4) + vec2(uTime * 6.0, -uTime * 2.0)); float gs = sun * max(uSun.r, uSun.g); if (gs > 0.16 && gl > 0.988 - 0.022 * smoothstep(0.45, 0.8, sm(g * 0.6 + 33.0)) - 0.012 * uAir.y) c = mix(c, vec3(1.0, 0.93, 0.78), min(1.0, gs * 1.7)); }
  if (uFog.a > 0.0) { float ff2 = sm(g * vec2(0.32, 0.6) + vec2(uTime * 3.0, 0.0)) * 0.7 + sm(g * vec2(0.8, 1.4) - vec2(uTime * 4.0, 0.0)) * 0.3; float fa = clamp((ff2 - 0.75 + uFog.a) * 1.6, 0.0, 0.86) * (1.0 - roofed) * (1.0 - 0.3 * clamp(y, 0.0, 1.6)); float st = (floor(fa * 5.0) + step(e, fract(fa * 5.0))) / 5.0; c = mix(c, uFog.rgb * (0.75 + 0.5 * min(lum, 1.0)), st); }
  if (uAir.y > 0.01 && roofed < 0.5) { // low sun, or the surface a long way up: light comes down in planks
    vec2 sd2 = normalize(vec2(uSunD.x, -0.55 - uSunD.z * 0.4)), pp = vec2(-sd2.y, sd2.x); float u = dot(g, pp), sh = sm(vec2(u * 0.62 + uTime * 0.9, 8.0 + uTime * 0.25)) * 0.62 + sm(vec2(u * 1.7 - uTime * 1.3, 90.0)) * 0.38; float br = smoothstep(0.56, 0.86, sh) * (0.55 + 0.45 * sm(g * 0.5 + 20.0)); br = (floor(br * 4.0) + step(e, fract(br * 4.0))) * 0.25; vec3 bc = uUnder > 0.5 ? vec3(0.14, 0.36, 0.42) * max(uSky.g * 3.0, 0.25) : uSun; c += bc * br * uAir.y * (0.4 + 0.6 * min(1.0, lum + 0.3)); }
  float glow = a.a; c = mix(c, alb * (1.0 + 0.25 * glow), smoothstep(0.0, 0.8, glow)); vec3 bloom = alb * glow * glow;
  // Outlines sit outside a shape; crests get a bright cut along the edge.
  float near = 0.0; int ok = 0; float cr = 0.0; float okl = 0.0; float idn = 0.0;
  edge(p + ivec2(1, 0), id, kind, y, near, idn); edge(p - ivec2(1, 0), id, kind, y, near, idn); edge(p + ivec2(0, 1), id, kind, y, near, idn); edge(p - ivec2(0, 1), id, kind, y, near, idn);
  int style = int(idn + 0.5);
  if (near > 0.0) {
    float lit01 = smoothstep(0.02, 0.2, lum); vec3 line = ink * 0.55; 
    if (style == 1) line = mix(ink * 0.5, vec3(1.0, 0.94, 0.92), 0.36 + 0.64 * lit01);          // ink creatures are cut out in white
    if (style == 3) line = vec3(1.0, 0.93, 0.74); if (style == 4) line = vec3(1.0, 0.36, 0.25);
    c = mix(c, line, style >= 3 ? 1.0 : near * (style == 1 ? 0.96 : 0.92)); if (style >= 3) bloom += line * 0.12;
    // Where you have been, the dark keeps a scratch of it.
    if (style == 0) c += (vec3(0.62, 0.55, 0.62) * 0.13 + uHaze * 0.08) * m.a * uMemory * (1.0 - smoothstep(0.03, 0.2, lum)) * step(0.28, h21(floor(g / 3.0)));
  }
  o = vec4(c, 1.0); oGlow = vec4(bloom, lum);
}`;

// ---- whoever stands behind a wall is hatched onto the front of it ------------
export const HIDE_FS = `${C}${NOISE}
in vec3 vW; in vec3 vN; in vec4 vC; flat in ivec2 vK; in float vS; flat in vec4 vT; flat in vec4 vM; in vec3 vL; uniform sampler2D u2, uDepth, uLa, uAmb; uniform vec2 uRegion;
layout(location=0) out vec4 o; layout(location=1) out vec4 oGlow;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); int k = int(texelFetch(u2, p, 0).g * 255.0 + 0.5); if ((k != 1 && k != 2 && k != 5) || vW.y < 0.04) discard;
  float y = (1.0 - texelFetch(uDepth, p, 0).r) * YSPAN + YMIN; if (y < vW.y + 0.03) discard;
  if (vM.z > 0.0 && h21(floor(gl_FragCoord.xy) + floor(vW.xz * 3.0)) < vM.z) discard;
  vec2 uv = (vW.xz - uRegion) / vec2(RW, RH); vec3 L = texture(uLa, uv).rgb + texture(uAmb, uv).rgb; float lum = max(L.r, max(L.g, L.b)); bool me = vT.a > 1.5;
  if (!me && lum < 0.05) discard;
  float eye = max(vC.a, step(0.8, dot(vC.rgb, vec3(0.3, 0.59, 0.11)))); float cut = mod(float(p.x + p.y), 3.0);
  if (!me && eye < 0.5 && cut > 0.5) discard;
  vec3 c = vT.rgb * (eye >= 0.5 ? 1.15 : 0.92); o = vec4(mix(c * 0.6, c, me ? 1.0 : smoothstep(0.05, 0.3, lum)), 1.0); oGlow = vec4(vT.rgb * (eye >= 0.5 ? 0.35 : 0.08), lum);
}`;

// ---- sprites in the air: sparks, chips, spores, slashes ------------------------
export const PART_VS = `${C}
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aX; uniform vec2 uCam, uRes; out vec4 vC; out vec2 vQ; flat out vec4 vX; out vec3 vW;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; vQ = c; vC = aC; vX = aX; vW = aP.xyz;
  vec2 cam = floor(uCam * T + 0.5) / T; vec2 s = floor(vec2(aP.x - cam.x, aP.z - cam.y - aP.y * K) * T); float sz = aP.w; vec2 e = aX.z > 0.0 ? vec2(aX.z, 1.0) * sz : vec2(sz); float ca = cos(aX.y), sa = sin(aX.y); vec2 r = c * e * 0.5; r = vec2(r.x * ca - r.y * sa, r.x * sa + r.y * ca);
  vec2 f = s + r + floor(uRes * 0.5); gl_Position = vec4(f.x / uRes.x * 2.0 - 1.0, 1.0 - f.y / uRes.y * 2.0, 1.0 - 2.0 * (aP.y + 0.25 - YMIN) / YSPAN, 1.0); }`;
// aX.x kind: 0 lit square, 1 glowing square, 2 glowing disc, 3 soft light, 4 ring
export const PART_FS = `${C}
in vec4 vC; in vec2 vQ; flat in vec4 vX; in vec3 vW; uniform sampler2D uLa, uAmb; uniform vec2 uRegion; uniform vec3 uInk, uSky; layout(location=0) out vec4 o; layout(location=1) out vec4 oG;
void main(){ int k = int(vX.x + 0.5); float d = length(vQ); vec3 c = vC.rgb; float al = vC.a; vec3 g = vec3(0);
  if (k == 0) { vec2 uv = (vW.xz - uRegion) / vec2(RW, RH); vec3 L = texture(uLa, uv).rgb + texture(uAmb, uv).rgb + uSky; float l = max(L.r, max(L.g, L.b)); float t = 1.0 - exp(-l * 2.4); t = floor(t * 4.0 + 0.5) / 4.0; c = mix(uInk, c * mix(vec3(1), L / max(l, 1e-3), 0.5) * 1.15, t); }
  else if (k == 1) g = c * al; else if (k == 2) { if (d > 1.0) discard; g = c * al; } else if (k == 3) { al *= max(0.0, 1.0 - d); al *= al; g = c * al * 0.4; } else if (k == 4) { float w = vX.w; if (d > 1.0 || d < 1.0 - w) discard; g = c * al * 0.7; } else if (k == 5) { if (d > 1.0) discard; }
  o = vec4(c * al, al); oG = vec4(g, 0.0); }`;

export const BLUR_FS = `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD; void main(){ vec3 c = texture(uT, vUv).rgb * 0.227; c += (texture(uT, vUv + uD * 1.385).rgb + texture(uT, vUv - uD * 1.385).rgb) * 0.316; c += (texture(uT, vUv + uD * 3.231).rgb + texture(uT, vUv - uD * 3.231).rgb) * 0.0703; o = vec4(c, 1.0); }`;

// ---- pulling the print: enlarge, bloom, paper, and plates that slip on impact ----
// PLAIN leaves out what is not happening: no wave, no slip, no wound, no fade. 1: and a whole number of screen pixels to each of ours. 2: not that. This one runs for every pixel of the screen.
const FINAL = `${NOISE}
in vec4 vQ; in vec4 vV; out vec4 o; uniform sampler2D uImg, uBloom; uniform vec2 uRes, uSlip; uniform float uScale, uTime, uVig, uHurt, uFade, uUnder; uniform vec3 uInk, uHurtCol; uniform vec3 uSun;
vec3 img(vec2 p){ // crisp at whole scales, clean-edged at the rest
#if PLAIN == 1
  return texture(uImg, vQ.zw).rgb;
#elif PLAIN == 2
  vec2 b = floor(p - 0.5); return texture(uImg, (b + 0.5 + clamp((p - 1.0 - b) * uScale + 0.5, 0.0, 1.0)) / uRes).rgb; // the card blends the four of them itself
#else
  if (abs(uScale - floor(uScale + 0.5)) < 0.01) return texture(uImg, p / uRes).rgb;
  vec2 b = floor(p - 0.5), f = clamp((p - 0.5 - b - 0.5) * uScale + 0.5, 0.0, 1.0); ivec2 i = ivec2(b), m = ivec2(uRes) - 1;
  return mix(mix(texelFetch(uImg, clamp(i, ivec2(0), m), 0).rgb, texelFetch(uImg, clamp(i + ivec2(1, 0), ivec2(0), m), 0).rgb, f.x), mix(texelFetch(uImg, clamp(i + ivec2(0, 1), ivec2(0), m), 0).rgb, texelFetch(uImg, clamp(i + 1, ivec2(0), m), 0).rgb, f.x), f.y);
#endif
}
void main(){
  vec2 q = vQ.xy, v = vV.xy;
#if PLAIN
  vec3 c = img(q); vec2 buv = vQ.zw;
#else
  vec2 sp = vV.zw * 256.0 * max(1.0, uScale * 0.5), p = vec2(q.x, uRes.y - q.y); if (uUnder > 0.01) q += vec2(sin(p.y * 0.055 + uTime * 1.3), cos(p.x * 0.04 + uTime)) * 0.9 * uUnder;
  vec3 c; if (dot(uSlip, uSlip) > 0.02) { c.r = img(q + uSlip).r; c.g = img(q - uSlip * 0.35).g; c.b = img(q - uSlip).b; } else c = img(q);
  vec2 buv = q / uRes;
#endif
  vec3 bl = texture(uBloom, buv).rgb; c += bl * (1.0 - c * 0.45);
  c = max(c * 1.13 - dot(c, vec3(0.0416, 0.0676, 0.0208)), 0.0); c *= 0.84 + c * (0.48 - 0.32 * min(c, vec3(1.0))); // a little more colour, and a gentle s-curve
  float gr = texture(uNoise, vV.zw).r; c *= 0.975 + 0.05 * gr;
#ifndef MID
  float vg = smoothstep(0.32, 0.95, dot(v, v) * 2.1); c = mix(c, uInk * 0.6, vg * uVig);
#endif
#if !PLAIN
  if (uHurt > 0.0) { float hv = smoothstep(0.1, 0.62, dot(v, v) * 1.7 + (texture(uNoiseL, sp / 256.0 / uScale).g - 0.5) * 0.25); c = mix(c, uHurtCol * (0.55 + 0.45 * dot(c, vec3(0.34))), hv * uHurt); }
  c = mix(uInk, c, uFade);
#endif
  o = vec4(c, 1.0);
}`;
// There are seven million of these on a sharp screen, and all the sums about where one is come out the same worked from the corners.
// The corners are darkened and the middle is not, so the middle goes down by itself: a disc of 32 sides just inside where the dark begins, and then all that is round it. They overlap by a hair, where both would print the same.
const PIE = 32, FINAL_AT = how => `out vec4 vQ; out vec4 vV; uniform vec2 uRes, uOff, uOut; uniform float uScale; vec2 spoke(int i){ float a = float(i) * ${(Math.PI * 2 / PIE).toFixed(9)}; return vec2(cos(a), sin(a)); } void main(){
  vec2 u; ${how} vec2 sp = vec2(u.x, 1.0 - u.y) * uOut, p = sp / uScale + uOff, q = vec2(p.x, uRes.y - p.y);
  vQ = vec4(q, q / uRes); vV = vec4(u - 0.5, sp / 256.0 / max(1.0, uScale * 0.5)); gl_Position = vec4(u * 2.0 - 1.0, 0.0, 1.0); }`;
export const FINAL_VS = FINAL_AT('u = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);'), MID_VS = FINAL_AT('int k = gl_VertexID % 3; u = vec2(0.5); if (k > 0) u += 0.389 * spoke(gl_VertexID / 3 + k - 1);'), RIM_VS = FINAL_AT('int k = gl_VertexID % 6; vec2 d = spoke(gl_VertexID / 6 + (k == 2 || k > 3 ? 1 : 0)); u = 0.5 + d * (k == 1 || k == 2 || k == 4 ? 0.5002 / max(abs(d.x), abs(d.y)) : 0.385);'), PIES = [PIE * 3, PIE * 6];
export const MERGE_FS = `in vec2 vUv; out vec4 o; uniform sampler2D uT, uB; void main(){ o = vec4(texture(uT, vUv).rgb * 0.85 + texture(uB, vUv).rgb * 1.1, 1.0); }`;
export const FINAL_FS = [0, 1, 2].map(m => `#define PLAIN ${m}\n${FINAL}`), MID_FS = `#define MID\n${FINAL_FS[1]}`;

export const COPY_FS = `in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = vec4(max(texture(uT, vUv).rgb, 0.0), 1.0); }`;

// Item icons use the same three-tone cut, from a fixed lamp up and to the left.
export const ICON_VS = `${C}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aE; uniform mat4 uM; out vec3 vN; out vec4 vC; out vec3 vP;
void main(){ vec4 p = uM * vec4(aP, 1.0); vN = mat3(uM) * aN; vC = aC; vP = p.xyz; gl_Position = vec4(p.xy, -p.z * 0.25, 1.0); }`;
export const ICON_FS = `in vec3 vN; in vec4 vC; in vec3 vP; out vec4 o;
void main(){ vec3 n = normalize(vN); float d = dot(n, normalize(vec3(-0.55, 0.7, 0.75))); vec2 p = floor(gl_FragCoord.xy); float e = abs(fract((p.x * 0.6 + p.y * 0.8) / 4.0) * 2.0 - 1.0) * 0.8 + 0.1; float s = clamp(d * 1.5 + 1.0, 0.0, 2.6), f = fract(s); float k = floor(s) + step(e, clamp((f - 0.5) * 2.2 + 0.5, 0.0, 1.0)); vec3 c = vC.rgb; vec3 dark = c * vec3(0.42, 0.32, 0.5); vec3 r = k < 1.0 ? dark : k < 2.0 ? mix(dark, c, 0.62) : k < 3.0 ? c * 1.06 : mix(c, vec3(1.0, 0.97, 0.86), 0.45); r = mix(r, c, vC.a * 0.7); o = vec4(r, 1.0); }`;
