/* An islet made of brush strokes.

   Every stroke lives in 3D: it has a place, a surface direction, a colour and
   the sunlight it receives. Nothing else is drawn; there is no mesh underneath.

   The file holds two pictures of the same place. One is the original. The other
   is what a model might make up. "Recall 51.2%" means the first 51.2% of the
   original's strokes, and the invented picture wherever those run out. */

const ROCK = 0, FIR = 1, GRASS = 2, LEAF = 3, WOOD = 4, WATER = 5, GLINT = 6, FISH = 7;
const TEXELS = 2, ROW = 1024;                        // strokes per texture row
const STOPS = [0, .088, .352, .4, .512, 1], CODES = [0, 22, 90, 102, 131, 255];

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
in vec2 corner; in uint aId;
uniform usampler2D strokes;
uniform vec3 eye, right, up, fwd;
uniform vec2 lens;               // projection scale x, y
uniform vec2 shift;
uniform float laid, total, soft, time, sun, night, live, el, show;
uniform float shore[64];         // where the lake ends, all the way round
uniform vec3 rings[4];           // where the lake was touched, and how many seconds ago
uniform vec4 swim[3];            // each fish: where it is, which way it points, how far along its tail is
out vec2 st; out vec3 tint; out float alpha, seed, relief;

float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 unfold(vec2 e){ e = e * 2. - 1.; vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1.); return normalize(v); }
float edgeAt(float a){ float k = mod(a / 6.2831853 * 64. + 64., 64.); int i = int(k); return max(3.15 + .2 * sin(a * 7. + 2.6), mix(shore[i], shore[(i + 1) & 63], fract(k))); }

// How the touched lake stands here: which way it slopes, and how high. It bends the reflections.
vec3 ripple(vec2 w){
  vec3 sum = vec3(0.);
  for (int i = 0; i < 4; i++) { float t = rings[i].z; if (t < 0.) continue;
    vec2 d = w - rings[i].xy; float r = length(d), x = r - .06 - .62 * t, e = exp(-x * x * (x < 0. ? 16. : 60.)) * smoothstep(0., .10, t) * exp(-t * .8) * smoothstep(3.6, 2.4, t);
    sum += vec3(d / max(r, .001) * -sin(x * 27.), cos(x * 27.)) * e; }
  return sum;
}

// A ring on the water is painted too: a bright crest, a dark trough behind it and a fainter crest inside.
void ringStroke(int j){
  int part = (j / 40) % 3; vec3 g = rings[j / 120]; float t = g.z; seed = hash(float(j) * .73 + 4.1);
  float R = .06 + .62 * t - (part == 0 ? 0. : part == 1 ? .06 : .20) + .03 * (hash(seed * 31.) - .5), a = (float(j % 40) + .7 * (seed - .5)) / 40. * 6.2831853;
  vec3 out3 = vec3(cos(a), 0., sin(a)), d = vec3(-out3.z, 0., out3.x), q = vec3(g.x, 0., g.y) + out3 * R; vec2 s = vec2(dot(d, right), dot(d, up)), w = vec2(dot(out3, right), dot(out3, up));
  float depth = dot(q.xz, normalize(fwd.xz)), fade = smoothstep(0., .10, t) * exp(-t * .62) * smoothstep(3.6, 2.0, t);
  alpha = mix(1.45, 1., night) * fade * (part == 0 ? .66 : part == 1 ? .38 : .30) * mix(.18, 1., smoothstep(.25, .95, abs(dot(d, right)))) * smoothstep(.10 + .20 * t, .40 + .20 * t, hash(seed * 57.) + .12);      // it breaks up as it spreads
  bool gone = t < 0. || R < .09 || alpha < .02 || depth > 2.2 || depth < -2.9 || length(q.xz) > edgeAt(atan(q.z, q.x)) - .12 - .3 * seed;
  vec2 dir = normalize(s), nor = vec2(-dir.y, dir.x), size = vec2(max(.05, R * .157 * (1.1 + 1.3 * seed)) * length(s), (part == 1 ? .046 : .027) * max(.42, length(w)) * (.6 + .8 * seed));
  vec3 rel = q - eye; float z = dot(rel, fwd); size = size / z * .5;
  vec3 col = part == 1 ? mix(vec3(.16, .33, .36), vec3(.010, .022, .034), night) : mix(vec3(1.35, 1.5, 1.5), vec3(.20, .28, .41), night);
  tint = pow(1. - exp(-col * mix(1.28, 1.9, night)), vec3(1. / 2.2)); relief = .1; st = corner;
  gl_Position = gone ? vec4(9., 9., 9., 1.) : vec4((vec2(dot(rel, right), dot(rel, up)) / z + dir * corner.x * size.x + nor * (corner.y * size.y - .10 * size.x * corner.x * corner.x * sign(dot(nor, w)))) * lens + shift, 0., 1.);
}

void main(){
  if (aId >= 2000000u) { ringStroke(int(aId - 2000000u)); return; }
  bool mirror = aId >= 1000000u;
  uint id = mirror ? aId - 1000000u : aId;
  ivec2 at = ivec2(int(id % ${ROW}u) * ${TEXELS}, int(id / ${ROW}u));
  uvec4 a = texelFetch(strokes, at, 0), b0 = texelFetch(strokes, at + ivec2(1, 0), 0);
  vec3 p = vec3(float(a.x & 65535u), float(a.x >> 16), float(a.y & 65535u)) / 8192. - 4.;
  int kind = int(b0.z & 15u), member = int(b0.z >> 4), layer = int(a.y >> 19) & 3;
  float ao = float((a.y >> 21) & 7u) / 7.;
  vec4 dirs = vec4(a.z & 255u, (a.z >> 8) & 255u, (a.z >> 16) & 255u, a.z >> 24) / 255.; vec3 n = unfold(dirs.xy), t = unfold(dirs.zw);
  vec3 c = vec3(float(a.w & 255u), float((a.w >> 8) & 255u), float((a.w >> 16) & 255u)) / 255.;
  float rank = float(b0.x & 65535u) / 65535., len = float(b0.x >> 16) / 32768., wid = float(b0.y & 65535u) / 65535.;
  vec3 suns = vec3(float((b0.y >> 16) & 31u), float((b0.y >> 21) & 31u), float((b0.y >> 26) & 31u)) / 31.;
  seed = hash(float(id) * .317 + 1.7);
  bool made = float(id) >= total;
  float down = clamp((laid - rank) * total / soft + (rank == 0. ? 1. : 0.), 0., 1.);
  if (made) down = 1. - down;
  if (made && (kind == ${ROCK} || kind == ${GRASS})) down *= mix(1., smoothstep(.030, .046, rank - laid), show);   // a clean edge when lifted
  float pale = made ? show : 0.;
  alpha = 1.;

  // the wind only reaches what bends
  if (kind == ${FIR} || kind == ${GRASS} || kind == ${LEAF}) {
    float h = max(p.y - .35, 0.), g = sin(time * .7 + p.x * 1.3) * .6 + sin(time * 1.7 + p.x * 4. + seed * 3.) * .4;
    p.x += live * g * (kind == ${FIR} ? .0065 * h * h : .006);
  }
  float s = clamp(sun, 0., 2.), lit = s < 1. ? mix(suns.x, suns.y, s) : mix(suns.y, suns.z, s - 1.);

  vec3 q = mirror ? vec3(p.x, -p.y, p.z) : p, m = mirror ? vec3(n.x, -n.y, n.z) : n, d = mirror ? vec3(t.x, -t.y, t.z) : t;
  vec3 view = normalize(eye - q);
  vec2 dir, size;
  bool water = kind == ${WATER} || kind == ${GLINT};
  if (water) {
    q += right * live * .020 * sin(time * .5 + seed * 6.3 + q.z * 5.);
    float depth = dot(q.xz, normalize(fwd.xz)), side = dot(q, right);
    if (depth > 2.35 + .5 * sin(side * 2.3 + 1.) * sin(side * 5.1) + .5 * seed) down = 0.;   // leave the far shore open
    if (depth < -3.0 - .30 * sin(side * 1.9) - .35 * seed) down = 0.;
    dir = vec2(1., 0.); size = vec2(len, wid * (.10 + sin(el)));
    float w = .5 + .5 * sin(time * (.4 + seed * .7) + seed * 80.);
    if (kind == ${GLINT}) alpha = pow(w, 3.) * .8;
  } else if (kind == ${FISH}) {                        // round and round, never in a hurry
    float k = float(member), u = p.y, beat = swim[member].w;
    vec2 middle = swim[member].xy, way = vec2(cos(swim[member].z), sin(swim[member].z)), side = vec2(-way.y, way.x);
    float sway = u * u * (.018 * sin(u * 5. + k) + live * .034 * sin(u * 5. - beat)), lean = 2. * u * (.018 * sin(u * 5. + k) + live * .034 * sin(u * 5. - beat));
    vec2 off = way * p.x / 8. + side * (p.z / 8. + sway), run = way * t.x + side * (t.z - lean * 3. * t.x);
    vec3 away = normalize(vec3(fwd.x, 0., fwd.z));       // tipped a little towards us, as painters do
    vec2 flat2 = vec2(dot(run, right.xz), dot(run, away.xz) * .84), cross2 = vec2(dot(vec2(-run.y, run.x), right.xz), dot(vec2(-run.y, run.x), away.xz) * .84);
    q = vec3(middle.x, 0., middle.y) + right * dot(off, right.xz) + up * (dot(off, away.xz) * .84 - (layer == 0 ? .050 : 0.));
    dir = normalize(flat2); size = vec2(len * length(flat2), wid * max(.55, length(cross2)) * mix(.80, 1., abs(dir.x)));
    alpha = layer == 0 ? .22 : .86;
  } else {
    vec3 b = cross(m, d);
    vec2 u = vec2(dot(d, right), dot(d, up)), v = vec2(dot(b, right), dot(b, up));
    float lu = length(u);
    dir = lu > .02 ? u / lu : vec2(1., 0.);
    size = vec2(len * max(lu, kind == ${ROCK} ? .26 : .45), wid * (kind == ${ROCK} ? max(length(v), .24) : 1.));
    if (kind == ${ROCK}) { float f = dot(m, view); if (f < .02) down = 0.; size *= smoothstep(-.02, .30, f) * .65 + .35; }
  }
  vec3 rel = q - eye;

  // light
  c = pow(c, vec3(2.2));
  vec3 sunC = mix(vec3(3.05, 2.42, 1.62), vec3(.26, .38, .62), night);
  vec3 skyC = mix(vec3(.42, .55, .78), vec3(.030, .052, .098), night) * (.62 + .38 * n.y);
  vec3 bounce = mix(vec3(.20, .23, .20), vec3(.010, .018, .028), night) * (1. - n.y) * .5;
  float back = 0.;
  if (kind == ${FIR} || kind == ${LEAF} || kind == ${GRASS}) back = .10 * ao;    // light through leaves
  vec3 col = c * (sunC * (lit + back) + (skyC + bounce) * (.14 + .86 * ao));

  if (water) {
    float far = clamp(dot(q, -normalize(vec3(fwd.x, 0., fwd.z))) * -.16 + .45, 0., 1.);
    vec3 sky = mix(vec3(.66, .77, .80), vec3(.045, .080, .125), night);
    vec3 base = c * mix(vec3(1.18, 1.22, 1.22), vec3(.070, .105, .150), night);
    col = mix(base, sky, .06 + .50 * far * far + (layer == 3 ? .12 : .26) * (seed - .5) * (.4 + far));
    col *= .80 + .20 * lit;
    if (kind == ${GLINT}) { col = mix(vec3(.93, .97, .96), vec3(.50, .64, .86), night); alpha *= mix(1., .55, night); }
  }
  if (kind == ${FISH}) col = mix(c * mix(vec3(2.1, 1.85, 1.6), vec3(.16, .18, .24), night), mix(vec3(.16, .33, .36), vec3(.010, .022, .034), night), layer == 0 ? 0. : .24);
  if (mirror) {                                        // what the lake makes of it
    float k = eye.y / (eye.y - q.y); vec3 w = eye + rel * k; float r = length(w.xz), e = edgeAt(atan(w.z, w.x));
    float front = dot(w.xz, normalize(fwd.xz)); if (r > e + .3 - .5 * seed || front < -3.25) down = 0.;
    float deep = p.y; vec3 bent = ripple(w.xz);
    q += right * (.012 + .030 * deep) * (sin(w.z * 21. + time * 1.1 * live + seed * 1.5) + .6 * sin(w.z * 47. - time * 1.7 * live)) + right * (seed - .5) * (.05 + .07 * deep) + right * bent.x * .20 + up * bent.z * .13;
    rel = q - eye;
    dir = normalize(mix(dir * sign(dir.x + .0001), vec2(1., 0.), .86));
    size = vec2(max(size.x, size.y) * (1.10 + .7 * seed), max(min(size.x, size.y) * .82, .018));
    vec3 lake = mix(vec3(.105, .205, .225), vec3(.008, .018, .030), night);
    col = mix(col * vec3(.66, .78, .80), lake, .30 + .10 * deep) * (1. + .34 * dot(bent.xy, normalize(fwd.xz)) + .14 * bent.z);
    alpha = (.86 - .16 * deep) * smoothstep(e + .5, e - .1, r);
  }

  float z = dot(rel, fwd);
  vec2 c0 = vec2(dot(rel, right), dot(rel, up)) / z;
  size = size / z * .5;
  float u = corner.x, along = -1. + (u + 1.) * down;     // strokes are pulled, not faded in
  float bend = (hash(seed * 91.) - .5) * (kind == ${FISH} ? .02 : kind == ${ROCK} || water ? .10 : .32);
  float taper = kind == ${ROCK} ? mix(1., .70, u * .5 + .5) : kind == ${GRASS} ? mix(1., .25, u * .5 + .5) : kind == ${FIR} ? mix(1., .55, u * .5 + .5) : 1.;
  vec2 nor = vec2(-dir.y, dir.x);
  c0 += dir * along * size.x + nor * (corner.y * size.y * taper + bend * size.x * (along * along - .33));
  col = 1. - exp(-col * mix(1.28, 1.9, night));
  tint = pow(col, vec3(1. / 2.2));
  float grey = dot(tint, vec3(.3, .59, .11));
  tint = clamp(mix(vec3(grey), tint, 1.14), 0., 1.);
  { vec3 paper = mix(vec3(.992, .992, .988), vec3(.055, .071, .078), night); float g = dot(tint, vec3(.3, .59, .11));
    vec3 wash = mix(paper - vec3(.035, .030, .026) - (1. - g) * vec3(.27, .255, .245), paper + vec3(.012, .016, .019) + g * vec3(.17, .20, .22), night);
    tint = mix(tint, wash, pale); }
  relief = dot(nor, normalize(vec2(-.62, .78))) * (water || kind == ${FISH} ? .12 : kind == ${ROCK} ? .62 : 1.) * (1. - pale * .6) * smoothstep(.0015, .010, size.y);   // only where there is paint enough
  st = vec2(u, corner.y);
  gl_Position = down <= 0. || alpha < .02 ? vec4(9., 9., 9., 1.) : vec4(c0 * lens + shift, 0., 1.);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 st; in vec3 tint; in float alpha, seed, relief; out vec4 o;
uniform sampler2D bristle;
void main(){
  float v = st.y * .5 + .5, u = st.x * .5 + .5;
  vec2 at = vec2(u * .45 + seed * 7.13, v * .38 + seed * 3.71), b = texture(bristle, at).rg;
  float a = smoothstep(0., .08 + .12 * b.r, u) * smoothstep(0., .12 + .36 * b.r, 1. - u)
          * (1. - smoothstep(.74, 1., abs(st.y) + (b.r - .5) * .36));
  a *= mix(1., smoothstep(.10, .46, b.r + .55 * (1. - u)), .8) * alpha;
  if (a < .015) discard;
  float slope = texture(bristle, at + vec2(0., .022)).r - b.r + .16 * st.y * st.y * st.y;      // the paint has thickness, and the light finds it
  vec3 c = tint * (1. + (b.r - .5) * .13 + (b.g - .5) * .12 - slope * relief * .20);
  o = vec4(clamp(c, 0., 1.) * a, a);
}`;

/* The opening. The finished picture is drawn out of sight, and one wide flat brush paints it onto the
   paper. It lands at the top of the tallest fir and zigzags down to the foot of the lake without
   lifting. Its corners are in the picture's own units, with the middle at 0, 0. */
const ZIGZAG = [                                       // where the hand turns, half the brush's width there, and seconds to get there
  [.10, 1.90, .34, 0],
  [-1.22, 1.24, .56, .36],
  [1.30, .60, .70, .44],
  [-2.60, -.24, .78, .54],
  [3.20, -.98, .92, .62],
  [-3.60, -1.86, .82, .64],
];
const LIFT = ZIGZAG.reduce((sum, corner) => sum + corner[3], 0), OPENING = LIFT + .90;      // seconds: the brush leaves, and the paint has dried
const HAIRS = 72, BEATS = 420;                         // clumps of hair across the brush; moments along the way

/* The brush is dragged, not slid. The hand moves the ferrule, and every clump of hair trails behind it on
   its own length, so the hairs bend, lag and flip over one after another at each turn. Returns where the
   tips have been: x, y, across, along, heading, when, how fast. */
const hand = (t) => {
  let leg = 1; while (leg < ZIGZAG.length - 1 && t > ZIGZAG[leg][3]) t -= ZIGZAG[leg++][3];
  const [x0, y0, w0] = ZIGZAG[leg - 1], [x1, y1, w1, takes] = ZIGZAG[leg], u = Math.max(0, Math.min(1, t / takes)), swing = .5 - .5 * Math.cos(Math.PI * u);
  const e = leg === ZIGZAG.length - 1 ? u * u * (1.7 - .7 * u) : swing;                      // slow into every turn, and off the paper at speed
  return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * (u * .72 + e * .28), w0 + (w1 - w0) * u, (x1 > x0 ? 1 : -1) * Math.sin(Math.PI * u)];
};
const drag = () => {
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let seed = 41; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rough = Array.from({ length: HAIRS + 8 }, random), lengths = rough.slice(8).map((_, j) => .24 + .34 * [1, 3, 6, 9, 10, 9, 6, 3, 1].reduce((sum, k, i) => sum + k / 48 * rough[j + i], 0) + .035 * rough[j]);      // in locks, and ragged
  const tips = [], out = new Float32Array((BEATS + 1) * HAIRS * 7);
  for (let i = 0, o = 0; i <= BEATS; i++) {
    const t = LIFT * i / BEATS, [x, y, wide, way] = hand(t), press = smooth(-.10, .16, t) * (1 - .45 * smooth(LIFT - .22, LIFT, t));
    const tilt = 1.36 + .10 * way, ax = Math.cos(tilt), ay = Math.sin(tilt);
    for (let j = 0; j < HAIRS; j++) {
      const v = j / (HAIRS - 1) * 2 - 1, half = wide * (.55 + .45 * press), rx = x + ax * v * half, ry = y + ay * v * half;
      const tip = tips[j] ??= { x: rx, y: ry, along: 0, dx: -1, dy: -.35, speed: 0 }, gx = rx - tip.x, gy = ry - tip.y, far = Math.hypot(gx, gy), pull = Math.max(0, far - lengths[j] * (.6 + .5 * wide));
      if (pull > 1e-5) {
        tip.x += gx / far * pull; tip.y += gy / far * pull; tip.along += pull;
        tip.dx += (gx / far - tip.dx) * .5; tip.dy += (gy / far - tip.dy) * .5;
      }
      tip.speed += (pull / (LIFT / BEATS) - tip.speed) * .2;
      let turn = Math.atan2(tip.dy, tip.dx); if (turn > 1.6) turn -= 2 * Math.PI;           // right is 0, left is -pi, and it always turns downwards
      out.set([tip.x, tip.y, v, tip.along, turn, t, tip.speed], o); o += 7;
    }
  }
  const mesh = new Uint16Array(BEATS * (HAIRS - 1) * 6);
  for (let i = 0, o = 0; i < BEATS; i++) for (let j = 0; j < HAIRS - 1; j++) { const k = i * HAIRS + j; mesh.set([k, k + 1, k + HAIRS, k + HAIRS, k + 1, k + HAIRS + 1], o); o += 6; }
  return { trail: out, mesh };
};

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;

// The paint. Red: how wet. Green: which way it was dragged. Blue: how thick. Alpha: paint or bare paper.
// The second layer adds up how much of the picture has come through.
const SWIPE_VS = `#version 300 es
precision highp float;
in vec4 place; in vec3 pace; uniform vec2 lens; out vec2 at, spot; out vec3 how;
void main(){ at = place.zw; how = pace; spot = place.xy; gl_Position = vec4(place.xy / 11. * lens, 0., 1.); }`;
const SWIPE_FS = `#version 300 es
precision highp float;
in vec2 at, spot; in vec3 how; uniform sampler2D picture; uniform float now, unit, lift; layout(location = 0) out vec4 o; layout(location = 1) out vec4 through;${NOISE}
void main(){
  float v = at.x, s = at.y, y = v * .6 + 3., speed = how.z;
  float hair = noise(vec2(y * 70., s * .35)), lock = noise(vec2(y * 15., s * .5)), clot = noise(vec2(y * 26., s * 1.7));
  float age = now - how.y - .020 * (1. - hair) - .016 * (1. - lock);                 // seconds since this hair went by
  if (age < 0. || s < .10 * lock + .05 * hair) discard;
  vec2 way = vec2(cos(how.x), sin(how.x)), size = vec2(textureSize(picture, 0)); float early = (lock - .5) * .46 + (hair - .5) * .24, under = 0.;
  for (int i = 0; i < 5; i++) under += textureLod(picture, (gl_FragCoord.xy + way * unit * (early + .07 * float(i - 2))) / size, log2(unit * .12)).a * .2;
  under = smoothstep(.05, .45, under);                                               // each hair feels for the picture, some a little early, some late, and lifts where there is none
  if (under <= 0.) discard;
  float rim = abs(v) + .10 * (1. - lock) + .05 * (1. - hair);
  if (rim > 1.02) discard;
  float tooth = .55 * noise(vec2(y * 92., s * 9.)) + .45 * noise(spot * min(120., unit * .42));        // the paper is not flat, and the hairs jump over it
  float left = 1. - how.y / lift, load = .50 * hair + .50 * lock + .20 - .016 * speed + .26 * smoothstep(3., .5, speed) + .12 * left;
  float thirst = .10 + .44 * smoothstep(.74, 1., rim) + .44 * smoothstep(.13, .0, left) + .52 * (tooth - .5) + 1.1 * (1. - under);
  float a = smoothstep(thirst - .06, thirst + .10, load) * smoothstep(1.02, .97, rim);
  float dries = .46 + .20 * lock + .16 * hair + .10 * clot, wet = 1. - smoothstep(dries, dries + .20, age);
  float bead = smoothstep(.80, .95, rim) * (.4 + .6 * clot), pool = smoothstep(2.6, .4, speed);
  float thick = .24 + .34 * hair + .20 * lock + .12 * clot + .16 * bead + .10 * pool + .30 * smoothstep(.055, .0, age) - .10 * (tooth - .5);      // some is pushed to the sides, and some ahead
  o = vec4(wet, how.x * .2 + .8, clamp(thick, 0., 1.), 1.) * a;
  through = vec4(smoothstep(.30, .75, age + .2 * (hair - .5)) * (1. - smoothstep(.52, .86, rim + .20 * (hair - .5))), 0., 0., 0.);
}`;
const WIPE_VS = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const WIPE_FS = `#version 300 es
precision highp float;
uniform sampler2D picture, swiped, through; uniform float unit, settled, night, front, tall; out vec4 o;${NOISE}
float thick(ivec2 p){ vec4 f = texelFetch(swiped, p, 0); return f.a < .02 ? .26 : mix(.26, f.b / f.a, f.a) * f.r / f.a; }
void main(){
  ivec2 here = ivec2(gl_FragCoord.xy); vec2 size = vec2(textureSize(picture, 0));
  vec4 f = texelFetch(swiped, here, 0), own = texelFetch(picture, here, 0);
  float up = (gl_FragCoord.y - tall * .5) / unit, seen = max(texelFetch(through, here, 0).r, max(settled, smoothstep(front, front + .7, up)));      // what the brush missed comes through behind it
  o = own * seen;
  float wet = f.a > 0. ? f.r / f.a * (1. - settled) : 0.;
  if (wet > .004) {
    vec3 k = f.rgb / f.a; float angle = (k.g - .8) * 5., own_ = k.b - .5;
    vec2 way = vec2(cos(angle), sin(angle)), at = gl_FragCoord.xy + vec2(-way.y, way.x) * own_ * unit * .42;      // each hair carries a colour of its own
    float reach = unit * (.30 + .62 * k.b), stray = hash(gl_FragCoord.xy), lod = log2(max(1., reach / 34.)), far = log2(unit * .42);
    vec4 c = vec4(0.), carried = vec4(0.);
    for (int i = 0; i < 20; i++) { float x = (float(i) + stray) / 20.; c += (1. - .7 * x) * textureLod(picture, (at - way * reach * (x - .12)) / size, lod); }
    for (int i = 0; i < 12; i++) { float x = (float(i) + stray) / 12.; carried += (1. - .6 * x) * textureLod(picture, (at - way * unit * 2.4 * (x - .15)) / size, far); }
    carried += textureLod(picture, at / size, 20.) * .16;                                                          // far from everything, a little of it all
    vec3 paint = mix(carried.rgb / max(carried.a, 1e-4), c.rgb / max(c.a, 1e-4), smoothstep(.0, 4., c.a));          // past the edge of things it goes on with what it had
    int e = max(1, int(unit * .007 + .5));
    vec2 slope = vec2(thick(here + ivec2(e, 0)) - thick(here - ivec2(e, 0)), thick(here + ivec2(0, e)) - thick(here - ivec2(0, e)));
    float lit = dot(slope, normalize(vec2(.62, -.78)));                                                             // thick paint catches the light
    paint *= 1. + clamp(lit * .85, -.34, .30) + .10 * own_;
    paint += pow(clamp(lit * 1.5, 0., 1.), 2.) * mix(.34, .16, night);
    float cover = f.a * wet;
    o = mix(o, vec4(clamp(paint, 0., 1.), 1.), cover);
  }
}`;

const makeProgram = (gl, vertex = VS, fragment = FS) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(program, i); at[name.replace('[0]', '')] = gl.getUniformLocation(program, name); }
  return { program, at };
};

// Draws a picture as it is being painted on. Holds three canvas-sized textures until it is thrown away.
const wiper = (gl) => {
  const swipe = makeProgram(gl, SWIPE_VS, SWIPE_FS), wipe = makeProgram(gl, WIPE_VS, WIPE_FS), path = gl.createVertexArray(), { trail, mesh } = drag(), sorted = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const buffers = [[gl.ARRAY_BUFFER, trail], [gl.ELEMENT_ARRAY_BUFFER, mesh]];
  gl.bindVertexArray(path);
  for (const pair of buffers) { const [kind, data] = pair; pair.push(gl.createBuffer()); gl.bindBuffer(kind, pair[2]); gl.bufferData(kind, data, gl.STATIC_DRAW); }
  for (const [name, size, from] of [['place', 4, 0], ['pace', 3, 16]]) { const k = gl.getAttribLocation(swipe.program, name); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, 28, from); }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, sorted);                     // the strokes are sorted into whatever is bound
  const [picture, paint, through] = [2, 3, 4].map((unit) => ({ unit, texture: gl.createTexture() })), frames = [gl.createFramebuffer(), gl.createFramebuffer()];
  let w = 0, h = 0;
  gl.useProgram(swipe.program); gl.uniform1f(swipe.at.lift, LIFT); gl.uniform1i(swipe.at.picture, 2);
  gl.useProgram(wipe.program);
  gl.uniform1i(wipe.at.picture, 2); gl.uniform1i(wipe.at.swiped, 3); gl.uniform1i(wipe.at.through, 4);
  return {
    // The picture is drawn again only when asked: the brush moves faster than the wind.
    draw(width, height, fit, seconds, night, scene) {
      const fresh = w !== width || h !== height;
      if (fresh) {
        w = width; h = height;
        for (const { unit, texture } of [picture, paint, through]) {
          gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit === 2 ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
          for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        }
        [[picture], [paint, through]].forEach((layers, f) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, frames[f]);
          layers.forEach(({ texture }, k) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, texture, 0));
          gl.drawBuffers(layers.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
        });
      }
      if (fresh || scene.due) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frames[0]); scene.paint();
        gl.activeTexture(gl.TEXTURE2); gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindVertexArray(path); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frames[1]); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(swipe.program); gl.uniform2f(swipe.at.lens, fit / w, fit / h); gl.uniform1f(swipe.at.now, seconds); gl.uniform1f(swipe.at.unit, fit / 22);
      gl.drawElements(gl.TRIANGLES, Math.min(BEATS, Math.ceil(seconds / LIFT * BEATS)) * (HAIRS - 1) * 6, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(wipe.program); gl.uniform1f(wipe.at.unit, fit / 22); gl.uniform1f(wipe.at.night, night); gl.uniform1f(wipe.at.tall, h); gl.uniform1f(wipe.at.front, hand(seconds - .50)[1] + .80); gl.uniform1f(wipe.at.settled, Math.max(0, Math.min(1, (seconds - OPENING + .45) / .45)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
    dispose() {
      for (const { texture } of [picture, paint, through]) gl.deleteTexture(texture);
      for (const frame of frames) gl.deleteFramebuffer(frame);
      for (const [, , buffer] of buffers) gl.deleteBuffer(buffer);
      gl.deleteProgram(swipe.program); gl.deleteProgram(wipe.program); gl.deleteVertexArray(path);
    },
  };
};

// Bristle tracks: noise stretched along the stroke.
const bristles = () => {
  const w = 256, h = 128, out = new Uint8Array(w * h * 2);
  let s = 7;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(w * h);
    for (const [cx, cy, gain] of [[4, 64, .5], [8, 32, .3], [32, 128, .2]]) {
      const grid = Float32Array.from({ length: cx * cy }, random);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const fx = x / w * cx, fy = y / h * cy, X = Math.floor(fx), Y = Math.floor(fy);
        const u = (fx - X) ** 2 * (3 - 2 * (fx - X)), v = (fy - Y) ** 2 * (3 - 2 * (fy - Y));
        const at = (i, j) => grid[((Y + j) % cy) * cx + (X + i) % cx];
        sum[y * w + x] += gain * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v);
      }
    }
    for (let i = 0; i < w * h; i++) out[i * 2 + channel] = Math.max(0, Math.min(255, ((sum[i] - .5) * 1.7 + .5) * 255));
  }
  return { w, h, out };
};

const unfold = (x, y) => {                 // octahedral direction, 0..62
  x = x / 31 - 1; y = y / 31 - 1;
  let z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const fold = ([x, y, z]) => {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s;
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  return Math.round((x * .5 + .5) * 255) | Math.round((y * .5 + .5) * 255) << 8;
};
const unit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Fir sprays, grass tufts and leaf clusters are stored once and grown here.
const kidsOf = (kind, layer) => kind === FIR ? [0, 0, 3, 2][layer] : kind === GRASS ? 9 : kind === LEAF ? [0, 0, 3, 4][layer] : 0;
const WILD = { [ROCK]: [.036, .012], [FIR]: [.11, .05], [GRASS]: [.12, .05], [LEAF]: [.10, .05], [WOOD]: [.12, .04], [WATER]: [.06, .035], [GLINT]: [0, 0], [FISH]: [.04, .02] };

const unpack = (buffer) => {
  const head = new DataView(buffer), groups = [], records = head.getUint32(4, true);
  const shore = Float32Array.from({ length: 64 }, (_, k) => head.getFloat32(8 + k * 4, true));
  let at = 264;
  for (let g = head.getUint32(0, true); g--; at += 20) groups.push([0, 4, 8, 12, 16].map((k) => head.getUint32(at + k, true)));
  const stream = () => new Uint8Array(buffer, (at += records) - records, records);
  const place = [0, 1, 2].map(() => [stream(), stream()]), [n0, n1, t0, t1, r, g, b, long, wide, ao, s0, s1, s2, rank] = Array.from({ length: 14 }, stream);
  const share = (code) => { let i = 1; while (code >= CODES[i]) i++; return STOPS[i - 1] + (code + .5 - CODES[i - 1]) / (CODES[i] - CODES[i - 1]) * (STOPS[i] - STOPS[i - 1]); };

  let count = 0, N = 0, seed = 9;
  for (const [world, , kind, layer, size] of groups) { const n = size * (1 + kidsOf(kind, layer)); count += n; if (!world) N += n; }
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = (k) => (random() * 2 - 1) * k;
  const rows = Math.ceil(count / ROW), data = new Uint32Array(rows * ROW * TEXELS * 4);
  const pos = new Float32Array(count * 3), form = new Uint8Array(count), ranks = new Float32Array(count);
  let i = 0, o = 0, member = 0;
  const lay = (kind, layer, p, n, t, len, wid, light = 1, own = 1) => {
    const [v, h] = WILD[kind], bright = 1 + spread(v * (layer ? 1 : .55)), shade = (c, k) => Math.max(0, Math.min(255, Math.round(c / 63 * 255 * bright * own * (1 + spread(k)))));
    const sunlit = (x) => Math.min(31, Math.round(x * light)), where = p.map((x) => Math.max(0, Math.min(65535, Math.round((x + 4) * 8192)))), k = o * TEXELS * 4;
    data[k] = where[0] | where[1] << 16; data[k + 1] = (where[2] | layer << 19 | Math.round(ao[i] / 15 * 7) << 21) >>> 0;
    data[k + 2] = (fold(n) | fold(t) << 16) >>> 0; data[k + 3] = shade(r[i], h) | shade(g[i], h * .6) << 8 | shade(b[i], h) << 16;
    ranks[o] = share(rank[i]);
    data[k + 4] = (Math.round(ranks[o] * 65535) | Math.round(len * 32768) << 16) >>> 0;
    data[k + 5] = (Math.round(wid * 65535) | sunlit(s0[i]) << 16 | sunlit(s1[i]) << 21 | sunlit(s2[i]) << 26) >>> 0;
    data[k + 6] = kind | member << 4;
    pos.set(p, o * 3); form[o++] = kind | layer << 4;
  };
  for (const [, which, kind, layer, size] of groups) {
    member = which;
    const last = [2048, 2048, 2048], kids = kidsOf(kind, layer);
    for (let j = 0; j < size; j++, i++) {
      const p = last.map((x, k) => { const z = place[k][0][i] | place[k][1][i] << 8; return (last[k] = x + (z & 1 ? -(z + 1) / 2 : z / 2)) / 4095 * 8 - 4; });
      const n = unfold(n0[i], n1[i]), t = unfold(t0[i], t1[i]), len = .01 * 180 ** (long[i] / 63), wid = .003 * 200 ** (wide[i] / 63);
      if (kind === GRASS) {
        for (let k = 0; k <= kids; k++) { const a = random() * 6.283, d = unit([t[0] + Math.cos(a) * .42, 1, t[2] + Math.sin(a) * .42]), l = len * (.7 + .6 * random()); lay(kind, layer, [p[0] + Math.cos(a) * .026 + d[0] * l * .42, p[1] + d[1] * l * .42, p[2] + Math.sin(a) * .026 + d[2] * l * .42], unit([Math.cos(a) * .4, 1, Math.sin(a) * .4]), d, l, wid * (.7 + .5 * random()), 1, .66 + .42 * random()); }
        continue;
      }
      if (kind === LEAF && kids) {
        for (let k = 0; k <= kids; k++) { const off = [spread(1), spread(.7), spread(1)].map((x) => x * len * 1.15), m = unit(n.map((x) => x + spread(.45))); lay(kind, layer, p.map((x, q) => x + off[q]), m, unit(t.map((x) => x + spread(.9))), len * (.62 + .5 * random()), wid * (.62 + .5 * random()), .80 + .36 * random()); }
        continue;
      }
      lay(kind, layer, p, n, t, len, wid);
      if (kids) {                                      // needles, fanning from the twig
        const side = cross(n, t);
        for (let k = 0; k < kids; k++) { const s = k % 2 ? 1 : -1, along = random() - .32, d = unit(t.map((x, q) => x + side[q] * s * (.35 + .5 * random()) + (q === 1 ? -.12 * random() : 0))); lay(kind, layer, p.map((x, q) => x + t[q] * len * along * .8 + side[q] * s * len * (.10 + .20 * random()) + n[q] * .006), n, d, len * (.42 + .28 * random()), wid * (.40 + .22 * random()), .84 + .34 * random(), .92 + .24 * random()); }
      }
    }
  }
  return { data, rows, count, N, pos, form, ranks, shore };
};

export async function islet(canvas, { src, recall = .512, night = false, still = false, yaw = 0, behind, onlost } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL2 is unavailable');
  const response = await fetch(src);
  if (!response.ok) throw new Error(`Could not load the strokes: ${response.status}`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { data, rows, count, N, pos, form, ranks, shore } = unpack(buffer);

  const { program, at } = makeProgram(gl);
  gl.useProgram(program);
  const texture = (unit, internal, w, h, format, type, pixels, filter, wrap) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, pixels);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  };
  texture(0, gl.RGBA32UI, ROW * TEXELS, rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const b = bristles();
  texture(1, gl.RG8, b.w, b.h, gl.RG, gl.UNSIGNED_BYTE, b.out, gl.LINEAR, gl.REPEAT);
  gl.uniform1i(at.strokes, 0); gl.uniform1i(at.bristle, 1); gl.uniform1fv(at.shore, shore); gl.uniform1f(at.total, N);

  const cornerAt = gl.getAttribLocation(program, 'corner'), idAt = gl.getAttribLocation(program, 'aId');
  const strip = []; for (let i = 0; i <= 4; i++) strip.push(i / 2 - 1, -1, i / 2 - 1, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(cornerAt); gl.vertexAttribPointer(cornerAt, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(idAt); gl.vertexAttribDivisor(idAt, 1); gl.vertexAttribIPointer(idAt, 1, gl.UNSIGNED_INT, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Back to front, in five passes: the lake, what it reflects, what swims in it, its glints, then the islet.
  const BUCKETS = 8192, order = new Uint32Array(count * 2 + 480), keys = new Uint16Array(count), tally = new Uint32Array(BUCKETS + 1);
  const [lake, fish, mirrored, glints, solid] = [[], [], [], [], []];       // [stroke, how far to pull it forward]
  for (let i = 0; i < count; i++) {
    const kind = form[i] & 15, layer = form[i] >> 4;
    if (kind === WATER) lake.push([i, (3 - layer) * 8.4]);
    else if (kind === FISH) fish.push([i, 4 - layer]);
    else if (kind === GLINT) glints.push([i, 0]);
    else {
      solid.push([i, -layer * .055]);
      if (layer < 3 || i % 3 === 0) mirrored.push([i, -layer * .05]);
    }
  }
  const passes = [[lake, 1, 4.2, 33.6, 0], [mirrored, -1, 3.5, 7, 1000000], [fish, 0, 0, 5, 0], [glints, 1, 4.2, 8.4, 0], [solid, 1, 3.5, 7, 0]]
    .map(([list, flip, near, range, flag]) => ({ ids: Uint32Array.from(list, (x) => x[0]), pull: Float32Array.from(list, (x) => x[1] + near), flip, range, flag }));
  let drawn = 0;
  const eye = [0, 0, 0], right = [0, 0, 0], up = [0, 0, 0], fwd = [0, 0, 0];
  const DISTANCE = 11, target = [0, .84, 0];
  const near = () => canvas.clientWidth <= 560;         // on a phone the view is closer, and holds still
  const reach = () => (near() ? 2.42 : canvas.clientWidth < 760 ? 3.4 : 3.95) / DISTANCE;     // half the width of the view
  const aim = (a, e) => {
    const ce = Math.cos(e), se = Math.sin(e), ca = Math.cos(a), sa = Math.sin(a);
    fwd[0] = -sa * ce; fwd[1] = -se; fwd[2] = -ca * ce;
    right[0] = ca; right[1] = 0; right[2] = -sa;
    up[0] = -sa * se; up[1] = ce; up[2] = -ca * se;
    for (let k = 0; k < 3; k++) eye[k] = target[k] - fwd[k] * DISTANCE;
  };
  const sort = () => {
    const lo = Math.min(state.laid, state.recall), hi = Math.max(state.laid, state.recall);
    drawn = 0;
    for (const { ids, pull, flip, range, flag } of passes) {
      const level = flip ? 1 : 0, x = -level * fwd[0] / range * BUCKETS, y = -flip * fwd[1] / range * BUCKETS, z = -level * fwd[2] / range * BUCKETS, w = -BUCKETS / range;
      tally.fill(0);
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j];
        if (i < N ? ranks[i] > hi : ranks[i] < lo) { keys[j] = BUCKETS; continue; }
        const k = BUCKETS + pos[i * 3] * x + pos[i * 3 + 1] * y + pos[i * 3 + 2] * z + pull[j] * w | 0;
        tally[(keys[j] = k < 0 ? 0 : k >= BUCKETS ? BUCKETS - 1 : k) + 1]++;
      }
      for (let k = 0; k < BUCKETS; k++) tally[k + 1] += tally[k];
      const n = tally[BUCKETS];
      for (let j = 0; j < ids.length; j++) if (keys[j] < BUCKETS) order[drawn + tally[keys[j]]++] = ids[j] + flag;
      drawn += n;
      if (flag) for (let j = 0; j < 480; j++) order[drawn++] = 2000000 + j;      // the rings lie on the reflections, under the fish and the stones
    }
    gl.bufferData(gl.ARRAY_BUFFER, order.subarray(0, drawn), gl.DYNAMIC_DRAW);
  };

  const state = { yaw, turn: yaw, el: .235, laid: recall, opening: null, show: 0, showTo: 0, recall, haste: 2.4, night: night ? 1 : 0, nightTo: night ? 1 : 0, sun: 1.2, sunTo: 1.2 };
  let quality = 1, pace = .033, wipes = null;
  const rings = new Float32Array(12).fill(-1), swim = new Float32Array(12), school = [0, 1, 2].map(() => ({ off: [0, 0], dash: [0, 0], lean: 0, tail: 0 }));
  // Round and round, never in a hurry, until the lake is touched. Then they dash off, turn along the shore and drift home.
  const steer = (time, dt) => school.forEach((one, k) => {
    const a = time * .125 + 5.35 - k * 2.09 + .16 * Math.sin(time * .21 + k * 2), size = 1 - .09 * k, { off, dash } = one;
    const x = 2.04 + .56 * size * Math.cos(a), z = 1.40 + .60 * size * Math.sin(a), vx = -.07 * size * Math.sin(a), vz = .075 * size * Math.cos(a), heading = Math.atan2(vz, vx);
    if (dt) {
      const px = x + off[0], pz = z + off[1], r = Math.hypot(px, pz), e = Math.hypot(px / 1.9, pz / 1.05), sideX = -px / 3.61, sideZ = -pz / 1.1025, s = Math.hypot(sideX, sideZ);
      for (const [ox, oz, near] of [[px / r, pz / r, (r - 2.3) / .4], [sideX / s, sideZ / s, (1.45 - e) / .3]]) {     // the shore and the stone: turn along them, and keep the speed
        const into = dash[0] * ox + dash[1] * oz, much = Math.max(0, Math.min(1, near)); if (into <= 0 || !much) continue;
        const was = Math.hypot(...dash); dash[0] -= ox * into * much; dash[1] -= oz * into * much;
        const is = Math.hypot(...dash) || 1; dash[0] *= was / is; dash[1] *= was / is;
      }
      const speed = Math.hypot(...dash), calm = .5 * Math.max(0, 1 - speed * 2.5), sx = dash[0] - off[0] * calm, sz = dash[1] - off[1] * calm;
      off[0] += sx * dt; off[1] += sz * dt; dash[0] *= Math.exp(-dt * 1.9); dash[1] *= Math.exp(-dt * 1.9);
      const turn = Math.atan2(vz + sz, vx + sx) - heading - one.lean;
      one.lean += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * (2 + 5 * speed)));
      one.tail += dt * Math.min(16, 15 * Math.hypot(sx, sz));
    }
    const flat = Math.hypot(fwd[0], fwd[2]), nx = fwd[0] / flat, nz = fwd[2] / flat;
    const r = Math.hypot(x + off[0], z + off[1]), hold = (r > 2.4 ? 2.8 - .4 * Math.exp((2.4 - r) / .4) : r) / r, hx = (x + off[0]) * hold, hz = (z + off[1]) * hold, deep = hx * nx + hz * nz;     // never past the painted edge, all the way round
    const kept = deep > 1.5 ? 1.9 - .4 * Math.exp((1.5 - deep) / .4) : deep < -2.3 ? -2.65 + .35 * Math.exp((deep + 2.3) / .35) : deep;
    swim.set([hx + nx * (kept - deep), hz + nz * (kept - deep), heading + one.lean, time * (4.2 + .5 * k) + k * 2.1 + one.tail], k * 4);
  });
  let sortedYaw = NaN, sortedEl = NaN;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2) * quality, w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return [w, h];
  };
  const draw = (time, due = true, dt = 0) => {
    const [w, h] = resize();
    if (!w || !h) return;
    aim(state.yaw, state.el);
    steer(time, dt);
    if (Math.abs(state.yaw - sortedYaw) > .012 || Math.abs(state.el - sortedEl) > .012 || !drawn || state.laid !== state.recall || state.stale) { sort(); sortedYaw = state.yaw; sortedEl = state.el; state.stale = state.laid !== state.recall; }
    const halfW = reach(), halfH = 2.22 / DISTANCE, fit = Math.min(w / halfW, h / halfH);
    const picture = { due, paint: () => paint(time, w, h, fit) };
    if (state.opening === null) { wipes?.dispose(); wipes = null; picture.paint(); } else (wipes ??= wiper(gl)).draw(w, h, fit, state.opening, state.night, picture);
    behind?.(state, time, fit / 22 * canvas.clientWidth / w, still);
  };
  const paint = (time, w, h, fit) => {
    gl.useProgram(program);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(at.eye, eye); gl.uniform3fv(at.right, right); gl.uniform3fv(at.up, up); gl.uniform3fv(at.fwd, fwd);
    gl.uniform2f(at.lens, fit / w, fit / h); gl.uniform2f(at.shift, 0, 0);
    gl.uniform1f(at.laid, state.laid); gl.uniform1f(at.show, state.show); gl.uniform1f(at.soft, Math.max(1, Math.min(420, Math.abs(state.recall - state.laid) * N)));   // at rest, every stroke is finished
    gl.uniform1f(at.time, time); gl.uniform1f(at.sun, state.sun); gl.uniform1f(at.night, state.night);
    gl.uniform1f(at.live, still ? 0 : 1); gl.uniform1f(at.el, state.el);
    gl.uniform3fv(at.rings, rings); gl.uniform4fv(at.swim, swim);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.length / 2, drawn);
  };

  let frame = 0, last = 0, visible = true, spin = 0, clock = 0, painted = 0, dead = false;
  const tick = (now) => {
    frame = 0;
    if (dead || !visible || document.hidden) { last = 0; return; }
    if (last && now - last < (state.opening === null ? 30 : 0)) { frame = requestAnimationFrame(tick); return; }   // painters are not fast
    const dt = last ? Math.min(.1, (now - last) / 1000) : .033;
    last = now; clock += dt;
    pace += (dt - pace) * .06;                            // too much for this device: use a smaller canvas
    if (pace > .055 && quality > .5) { quality *= .75; pace = .033; }
    if (state.opening !== null) { state.opening += Math.min(dt, .034); if (state.opening >= OPENING) state.opening = null; }   // a slow start skips nothing
    state.laid += (state.recall - state.laid) * (1 - Math.exp(-dt * state.haste));
    if (Math.abs(state.recall - state.laid) < .0008) state.laid = state.recall;
    state.show += (state.showTo - state.show) * (1 - Math.exp(-dt * 4));
    state.turn += spin * dt; spin *= Math.exp(-dt * 3.2);
    state.yaw = state.turn + (near() ? 0 : .09 * Math.sin(clock * .11));
    state.night += (state.nightTo - state.night) * (1 - Math.exp(-dt * 3.4));
    state.sun += (state.sunTo - state.sun) * (1 - Math.exp(-dt * 2.2));
    const due = state.opening === null || now - painted > 30;
    if (due) painted = now;
    for (let i = 2; i < 12; i += 3) if (rings[i] >= 0 && (rings[i] += dt) > 3.6) rings[i] = -1;
    draw(clock, due, dt);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame && !still) frame = requestAnimationFrame(tick); };
  const now = () => { state.laid = state.recall; state.opening = null; state.show = state.showTo; state.night = state.nightTo; state.sun = state.sunTo; state.yaw = state.turn; state.stale = true; draw(0); };

  canvas.addEventListener('webglcontextlost', () => { dead = true; onlost?.(new Error('The graphics context was lost')); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(canvas);
  new ResizeObserver(() => { if (still) now(); else wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);

  return {
    canvas, state, draw, count,
    recall(share, { opening: first = false, jump = false, slow = false } = {}) {
      state.recall = share; state.haste = slow ? 1.1 : 2.4;
      if (still) return now();
      if (document.hidden || first || jump) now();                // never an empty canvas while paused
      if (first) state.opening = 0;
      wake();
    },
    night(on) { state.nightTo = on ? 1 : 0; if (still) now(); else wake(); },
    reveal(on) { state.showTo = on ? 1 : 0; if (still) now(); else wake(); },
    light(x) { state.sunTo = 1.2 + (x - .5) * 1.6; if (!still) wake(); },
    // The lake was touched, at a point across and down the canvas from 0 to 1.
    touch(across, down) {
      if (still || state.opening !== null) return;
      const { clientWidth: w, clientHeight: h } = canvas, fit = Math.min(w / reach(), h * DISTANCE / 2.22), a = (across * 2 - 1) * w / fit, b = (1 - down * 2) * h / fit;
      const ray = fwd.map((x, k) => x + right[k] * a + up[k] * b), far = -eye[1] / ray[1], x = eye[0] + ray[0] * far, z = eye[2] + ray[2] * far;
      if (far < 0 || Math.hypot(x, z) > 3.2 || (x / 1.9) ** 2 + (z / 1.05) ** 2 < 1) return;      // the sky, or the stone
      let slot = 0; for (let i = 0; i < 12; i += 3) { if (rings[i + 2] < 0) { slot = i; break; } if (rings[i + 2] > rings[slot + 2]) slot = i; }
      rings.set([x, z, 0], slot);
      school.forEach(({ dash }, k) => {
        const dx = swim[k * 4] - x, dz = swim[k * 4 + 1] - z, d = Math.hypot(dx, dz) || .01, fright = 2.6 * Math.max(0, 1 - d / 2.1) ** .7;
        dash[0] += dx / d * fright; dash[1] += dz / d * fright;
        const s = Math.hypot(...dash); if (s > 2.4) { dash[0] *= 2.4 / s; dash[1] *= 2.4 / s; }
      });
      wake();
    },
    turn(dx) { state.turn -= dx * 4; spin = spin * .6 - dx * 4 * 9; if (still) now(); else wake(); },
  };
}
