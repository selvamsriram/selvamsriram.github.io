// Models a small lake islet twice, once as the original and once as something
// a model might make up, and lays brush strokes on both. See README.md.
#include "core.h"
#include <map>
#include <array>
#include <functional>

// ---------------------------------------------------------------- strokes
enum Kind { ROCK, FIR, GRASS, LEAF, WOOD, WATER, GLINT, BOAT, FISH };
enum Filling { ALWAYS, WITH_FISH, WITH_BOAT };      // what the invented picture puts in the water
// A record can stand for a whole spray: this many smaller strokes grow from it in the browser.
static int kids(int kind, int layer) {
  if (kind == FIR) return layer == 2 ? 3 : layer == 3 ? 2 : 0;
  if (kind == GRASS) return 9;
  if (kind == LEAF) return layer == 2 ? 3 : layer == 3 ? 4 : 0;
  return 0;
}
struct Stroke {
  V p, n, t, c;
  float len, wid, ao, lit[3];
  int kind, layer;
  float score, where, rank;        // the order it was thought of (not in the file); how early it is recalled; that as a share
  int obj;                         // 0, or the thing it belongs to
  int filling = 0, member = 0;     // which variant it belongs to; which fish
  float wrap = .1f, shade = 1;     // light creeping round the edge; how much the trees shade it
  int self = -1;
};
static vector<Stroke> O;
static int object = 0, filling = ALWAYS, member = 0;
static float moment = -1;          // objects are recalled at one moment, not from the shore outwards

static unsigned state = 12345;
static float U() { unsigned &s = state; s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s & 0xffffff) / 16777216.f; }
static float R(float a, float b) { return a + (b - a) * U(); }
static V rgb(int h) { return V((h >> 16) & 255, (h >> 8) & 255, h & 255) / 255.f; }
static V tang(V n, V d) { return norm(d - n * dot(d, n)); }

static float recalledAt(V p) {
  float x = (p.x + .75f) * .80f, z = (p.z - .15f) * .9f;
  return sqrtf(x * x + z * z) + (fbm(V(p.x * 1.3f + p.z * .5f + 4, 4.6f + p.y * .6f, p.z * 1.3f - p.x * .5f), 3) - .5f) * 1.1f;
}
static void add(Stroke q) { q.where = moment >= 0 ? moment + .03f * U() : recalledAt(q.p); q.obj = object; q.filling = filling; q.member = member; O.push_back(q); }
static V eyeFirst(-.46f, 1.75f, .1f);
static float focus(V p) { return max(0.f, len((p - eyeFirst) * V(.80f, .40f, .40f)) * 1.05f + (fbm(p * 1.9f + V(9), 3) - .5f) * .9f); }

// ---------------------------------------------------------------- rock
static float rock(V p, bool fine = true) { float d = 1e9; for (auto &s : S) d = min(d, sdS(s, p, fine)); return d; }
static V normalAt(V p, float e) {
  V a(1, -1, -1), b(-1, -1, 1), c(-1, 1, -1), d(1, 1, 1);
  return norm(a * rock(p + a * e) + b * rock(p + b * e) + c * rock(p + c * e) + d * rock(p + d * e));
}
static float topY(float x, float z) {
  float y = 1.6f;
  for (int i = 0; i < 300; i++) { float d = rock(V(x, y, z)); if (d < .002f) return y; y -= max(.002f, d * .45f); if (y < -.2f) return -9; }
  return y;
}
static float ridge(V p, float e) {               // > 0 on an edge, < 0 in a crease
  float s = 0; for (int k = 0; k < 3; k++) { V a(k == 0 ? e : 0, k == 1 ? e : 0, k == 2 ? e : 0); s += rock(p + a) + rock(p - a); }
  return (s / 6 - rock(p)) / e;
}
static float occlusion(V p, V n) {
  float s = 0, w = 1, total = 0;
  for (int i = 0; i < 6; i++) { float h = .018f + .085f * i * (1 + .2f * i); s += w * cl((h - rock(p + n * h, i < 3)) / h); total += w; w *= .8f; }
  float a = 1 - s / total; return cl(a * a * 1.05f);
}

// ---------------------------------------------------------------- trees and light
struct Tree { V b; float H, R, h0; V lean; float gap; int seed; };
static vector<Tree> T;
static float spread(const Tree &t, float f) { if (f < t.h0 || f > 1) return 0; float g = (f - t.h0) / (1 - t.h0); return t.R * powf(1 - g, .93f) * ss(-.05f, .12f, g + .02f); }
static V trunk(const Tree &t, float f) { return t.b + V(0, t.H * f, 0) + t.lean * (f * f); }
static V sun[3];                                 // the three places the sun can be
static float throughTrees(V o, V d, int self) {
  float tr = 1;
  for (size_t i = 0; i < T.size(); i++) {
    float m = 0;
    for (int k = 1; k <= 26; k++) {
      V q = o + d * (k * .10f); float f = (q.y - T[i].b.y) / T[i].H; if (f < 0 || f > 1) continue;
      V c = trunk(T[i], f); float r = sqrtf((q.x - c.x) * (q.x - c.x) + (q.z - c.z) * (q.z - c.z)), w = spread(T[i], f) * .86f;
      if (w > 0) m += .10f * ss(w, w * .45f, r);
    }
    tr *= expf(-m * ((int)i == self ? 5.5f : 7.5f));
  }
  return tr;
}
static float pastRock(V o, V l) {
  float r = 1, t = .02f;
  for (int i = 0; i < 60; i++) { float h = rock(o + l * t, t < .3f); r = min(r, 10 * h / t); if (r < .01f) return 0; t += cl(h * .7f, .012f, .25f); if (t > 4) break; }
  r = cl(r); return r * r * (3 - 2 * r);
}
static void lightAll() {
  atomic<size_t> next(0); vector<thread> pool;
  for (unsigned w = 0; w < max(1u, thread::hardware_concurrency()); w++) pool.emplace_back([&] {
    for (size_t i; (i = next.fetch_add(64)) < O.size();) for (size_t k = i; k < min(O.size(), i + 64); k++) {
      Stroke &s = O[k]; if (s.kind == GLINT || s.kind == FISH) { s.lit[0] = s.lit[1] = s.lit[2] = 1; continue; }
      for (int j = 0; j < 3; j++) {
        float nl = (dot(s.n, sun[j]) + s.wrap) / (1 + s.wrap);
        s.lit[j] = nl <= 0 ? 0 : cl(nl * pastRock(s.p + s.n * .03f, sun[j]) * mixf(1, throughTrees(s.p + s.n * .02f, sun[j], s.self), s.shade));
      }
    }
  });
  for (auto &t : pool) t.join();
}

// Points kept at least `r` apart; r may differ from point to point.
struct Scatter {
  float cell; vector<V> kept; vector<float> rad; vector<vector<int>> grid = vector<vector<int>>(1 << 16);
  Scatter(float c) : cell(c) {}
  static unsigned at(int a, int b, int d) { return (unsigned)(a * 73856093 ^ b * 19349663 ^ d * 83492791) & 0xffff; }
  bool put(V p, float r) {
    int X = floorf(p.x / cell), Y = floorf(p.y / cell), Z = floorf(p.z / cell);
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) for (int i : grid[at(X + a, Y + b, Z + c)]) if (len(kept[i] - p) < .5f * (r + rad[i])) return false;
    grid[at(X, Y, Z)].push_back(kept.size()); kept.push_back(p); rad.push_back(r); return true;
  }
};

static void paintRock(const vector<float> &stones) {
  struct Layer { float r, len, wid; int tries; } L[4] = {{.22f, .50f, .27f, 5000}, {.100f, .27f, .118f, 16000}, {.052f, .132f, .068f, 60000}, {.036f, .086f, .042f, 160000}};
  for (int l = 0; l < 4; l++) {
    Scatter near(L[l].r);
    for (int i = 0; i < L[l].tries; i++) {
      int k = (int)(U() * U() * S.size()); if (U() < .45f) k = (int)(U() * 3);
      const Stone &s = S[k];
      float z = R(-.35f, 1), a = U() * 6.2832f, rr = sqrtf(max(0.f, 1 - z * z));
      V d(rr * cosf(a) * s.r.x, z * s.r.y, rr * sinf(a) * s.r.z), o = s.c + d * 1.6f, dir = norm(d * -1);
      float t = 0; bool hit = false;
      for (int j = 0; j < 90; j++) { float e = sdS(s, o + dir * t, true); if (e < .0012f) { hit = true; break; } t += max(.0012f, e * .6f); if (t > 4) break; }
      if (!hit) continue;
      V p = o + dir * t; if (p.y < -.015f) continue;
      bool inside = false; for (size_t j = 0; j < S.size(); j++) if ((int)j != k && sdS(S[j], p) < -.004f) inside = true; if (inside) continue;
      if (!near.put(p, L[l].r * (l == 1 && p.y < .30f ? .66f : 1))) continue;

      Stroke q; q.kind = ROCK; q.layer = l; q.n = normalAt(p, l < 1 ? .06f : l == 1 ? .034f : l == 2 ? .022f : .015f);
      q.p = p - q.n * (l == 0 ? .040f : l == 1 ? .010f : 0);         // the broad strokes sit behind the finer ones
      V w = toL(s, p) * (1.f / s.sz); float f1 = fbm(w * 1.1f + V(s.seed + 2), 3), f2 = fbm(w * 3.2f + V(s.seed + 8), 3);
      V col = mix(s.a, s.b, ss(.34f, .66f, f1)) * (.88f + .24f * f2) * (.86f + .28f * vn(p * 1.9f + V(13)));
      col = mix(col, rgb(0xA97B52), .20f * ss(.54f, .72f, fbm(p * 1.7f + V(41), 3)));
      float moss = ss(.44f, .58f, fbm(p * 2.4f + V(5), 4) + .14f * q.n.y) * ss(.62f, .88f, q.n.y) * ss(.20f, .36f, p.y);
      col = mix(col, mix(rgb(0x525F30), rgb(0x8C8B48), f2), .9f * moss);
      col = col * (1 - .22f * (l > 1) * ss(-.06f, -.26f, ridge(p, .03f)));
      float foot = p.y - .30f * L[l].len * fabsf(q.n.y < .8f ? sqrtf(1 - q.n.y * q.n.y) : 0), wet = ss(.10f, .0f, foot + (f2 - .5f) * .08f); col = col * mix(V(1), V(.42f, .44f, .44f), wet); col = mix(col, rgb(0x4E5232), .35f * wet);
      q.c = col;

      // strokes run with the form: over the top, then down and round the sides
      float turn = fbm(p * .9f + V(17), 2) * 5.f; V flow = tang(q.n, V(cosf(turn * .35f), -.55f, .45f * sinf(turn * .35f)));
      V round = tang(q.n, V(1, .12f * sinf(turn), .25f)); q.t = tang(q.n, norm(mix(round, flow, ss(.85f, .45f, q.n.y))) + V(R(-.16f, .16f), R(-.16f, .16f), R(-.16f, .16f)));
      float shore = ss(.24f, .05f, p.y); q.t = tang(q.n, norm(mix(q.t, V(cosf(fbm(p * 2.f, 2) * 3.f), 0, -.3f), shore)));
      float size = R(.8f, 1.2f) * (k > 2 ? (l == 0 ? .36f : l == 1 ? .62f : .85f) : 1); if (l == 0) size *= mixf(.5f, 1.f, ss(.02f, .26f, p.y + (k > 2 ? .2f : 0)));
      q.len = L[l].len * size; q.wid = L[l].wid * size * R(.9f, 1.15f); q.ao = max(.22f, occlusion(p, q.n)); q.wrap = .10f;
      float fo = focus(p);
      q.score = k > 2 ? (l == 0 ? .10f : l == 1 ? .12f : l == 2 ? .17f : .34f) + .36f * fo : l == 0 ? .004f * U() : l == 1 ? .010f + .16f * fo + .02f * U() : l == 2 ? .05f + .60f * fo : .12f + .72f * fo;
      object = k > 2 ? 100 + k : 0; moment = k > 2 ? stones[k - 3] : -1; add(q); moment = -1; object = 0;
    }
    fprintf(stderr, "  rock %d: %zu\n", l, near.kept.size());
  }
}

// ---------------------------------------------------------------- firs
static void paintFir(int ti) {
  Tree &t = T[ti]; float big = t.H / 2.3f; unsigned rs = t.seed * 977;
  V dk = rgb(0x18292A), md = rgb(0x2F4F3E), lt = rgb(0x7E8E50);
  if (ti % 3 == 1) { dk = rgb(0x172B33); md = rgb(0x2B4B4D); lt = rgb(0x6A866E); }
  if (ti == 3) { md = rgb(0x3B5436); lt = rgb(0x949651); }
  auto put = [&](V p, V n, V dir, float L, float w, V col, int layer, float ao, float score) { Stroke q; q.p = p; q.n = norm(n); q.t = norm(dir); q.len = L; q.wid = w; q.c = col; q.kind = FIR; q.layer = layer; q.ao = ao; q.wrap = .30f; q.self = ti; q.score = score; add(q); };
  int nt = 10 + 22 * big;
  for (int i = 0; i < nt; i++) for (int e = -1; e <= 1; e += 2) {
    float f = (i + .5f) / nt; Stroke q; float a = U() * 6.28f; V r(cosf(a), 0, sinf(a)); float w = .046f * big * (1 - f * .85f) + .005f;
    q.p = trunk(t, f * .97f) + r * (w * .3f); q.n = norm(r); q.t = norm(trunk(t, f + .02f) - trunk(t, f)); q.len = t.H / nt * 2.0f; q.wid = w; q.c = mix(rgb(0x4B3A2E), rgb(0x7E6650), U()); q.kind = WOOD; q.layer = 2; q.ao = .5f; q.wrap = .2f; q.self = ti; q.score = .02f + .05f * f; add(q);
  }
  int mass = 70 * big + 14;                      // a dark mass to sit the boughs on
  for (int i = 0; i < mass; i++) { float f = mixf(t.h0, .80f, powf(U(), 1.25f)), rr = spread(t, f) * R(0, .46f), a = U() * 6.2832f; V r(cosf(a), 0, sinf(a)); put(trunk(t, f) + r * rr, r + V(0, .25f, 0), V(r.x * .55f, -1, r.z * .55f), (.28f * big + .04f) * (1 - .75f * f), (.115f * big + .015f) * (1 - .85f * f), dk, 0, .5f, .006f * U()); }
  float y = t.h0;
  while (y < .975f) {
    float g = (y - t.h0) / (1 - t.h0); int nb = 8 - (int)(g * 3.f); float off = rnd(rs) * 6.28f, Rm = spread(t, y);
    for (int b = 0; b < nb; b++) {
      if (rnd(rs) < t.gap) continue;
      float a = off + b * 6.2832f / nb + (rnd(rs) - .5f) * .8f, lr = rnd(rs), L = Rm * (.52f + .50f * lr + .42f * lr * lr * lr) + .010f, droop = .46f - .85f * g + (rnd(rs) - .5f) * .25f, tint = rnd(rs);
      V r(cosf(a), 0, sinf(a)), side(-r.z, 0, r.x), o = trunk(t, y);
      auto at = [&](float s) { return o + r * (L * s) + V(0, -L * droop * s * s * 1.05f + L * .24f * powf(s, 4.f) + L * .10f * s, 0); };
      float fine = .30f + .70f * cl(L / (.40f * t.R + .05f));             // sprays shrink with the bough, so the top comes to a point
      if (L > .06f) for (int i = 0; i < 2; i++) { float s = R(.12f, .46f); put(at(s) + V(0, -.030f * big - .004f, 0), r * .7f + V(0, -.35f, 0), at(s + .05f) - at(s) + V(0, -.02f, 0), L * .34f, .036f * big * fine + .004f, mix(dk, md, .30f), 1, .34f + .2f * s, .03f + .62f * focus(at(s))); }
      int k = max(2, (int)(L / .050f));
      for (int i = 0; i < k; i++) {
        float s = (i + .35f + U() * .5f) / k; V p = at(s), d = norm(at(s + .06f) - p);
        for (int e = -1; e <= 1; e++) {
          if (e && s < .12f) continue;
          float wide = (1 - s * .78f) * L * .42f; V p2 = p + side * (e * wide * R(.25f, .95f)) + V(0, -fabsf((float)e) * wide * .20f, 0);
          V dir = d + side * (e * R(.45f, 1.f)) + V(0, -.16f * fabsf((float)e) - R(0, .20f), 0), n = r * .55f + V(0, .85f, 0) + side * (e * .45f) + V(R(-.2f, .2f), 0, R(-.2f, .2f));
          float tip = ss(.35f, 1.f, s) * .62f + .22f * g + .20f * (tint - .5f); V col = mix(dk, md, cl(.20f + s)); col = mix(col, lt, cl(tip) * .62f); if (tint > .9f) col = mix(col, rgb(0xA99A4A), .25f);
          float ao = cl(.26f + .74f * s + .12f * g), fo = focus(p2); int lay = e == 0 ? 2 : (U() < .6f ? 3 : 2);
          put(p2, n, dir, (lay == 2 ? .135f : .095f) * (.50f + .55f * big) * R(.75f, 1.2f) * fine, (lay == 2 ? .034f : .024f) * (.55f + .5f * big) * R(.8f, 1.2f) * (.35f + .65f * fine), col, lay, ao, (lay == 2 ? .02f + .62f * fo : .09f + .72f * fo) + .05f * U());
        }
      }
    }
    y += (.034f + .024f * rnd(rs)) * (1.15f - .62f * g) * (.55f / (.25f + .75f * big)) * .66f + .004f;
  }
  for (int i = 0; i < 7; i++) { float f = .955f + .0095f * i; put(trunk(t, f), V(R(-.4f, .4f), .3f, 1), V(R(-.10f, .10f), 1, 0), .055f * big + .014f, .010f * big + .003f, mix(md, lt, .3f), 1, .9f, .03f + .01f * i); }
}

// ---------------------------------------------------------------- what grows low
struct Leafage { V shade, body, tip; };
static void paintBush(V o, float w, float h, int n, Leafage c) {
  for (int i = 0; i < n; i++) {
    int lay = i < n * .08f ? 0 : i < n * .45f ? 2 : 3; float z = R(-.35f, 1), an = U() * 6.28f, rr = sqrtf(1 - z * z), rad = lay == 0 ? .55f : powf(U(), .4f); V d(rr * cosf(an), z, rr * sinf(an));
    float clump = fbm(d * 2.2f + o * V(7, 3, 5), 3); if (lay && clump < .42f) continue;
    Stroke q; q.p = o + V(0, h * .60f, 0) + d * V(w, h * .48f, w) * (rad * (.75f + .6f * (clump - .3f))); q.n = norm(d * V(1, 1.2f, 1) + V(0, .35f, 0)); q.t = norm(V(R(-1, 1), R(-.6f, .5f), R(-1, 1)));
    float s = lay == 0 ? w * .8f : lay == 2 ? .046f : .032f; q.len = s * R(.7f, 1.3f); q.wid = s * R(.42f, .62f);
    q.c = mix(c.shade, mix(c.body, c.tip, U()), cl(.15f + rad * (.5f + .5f * d.y) + R(-.2f, .2f))); q.kind = LEAF; q.layer = lay; q.ao = cl(.35f + .6f * rad * (.6f + .4f * d.y)); q.wrap = .35f;
    float fo = focus(q.p); q.score = lay == 0 ? .006f * U() : lay == 2 ? .02f + .30f * fo : .08f + .5f * fo; add(q);
  }
}
// A vine maple that has turned: a few stems and one round crown, made of soft clumps.
static void paintMaple(V o, float w, float h, int stems, Leafage c, int n) {
  for (int i = 0; i < stems; i++) {
    float a = (i + .5f * U()) * 6.28f / stems; V d(cosf(a) * w * .55f, h * .62f, sinf(a) * w * .55f);
    for (int k = 0; k < 6; k++) { float s = (k + .5f) / 6; Stroke q; q.p = o + V(d.x * s * s, d.y * s, d.z * s * s); q.t = norm(V(d.x * 2 * s, d.y, d.z * 2 * s)); q.n = norm(V(cosf(a) * .4f, .2f, .9f)); q.len = h * .16f; q.wid = .014f * (1 - .45f * s); q.c = mix(rgb(0x5B4536), rgb(0x8D7460), U()); q.kind = WOOD; q.layer = 2; q.ao = .7f; q.wrap = .2f; q.score = .04f + .02f * s; add(q); }
  }
  for (int i = 0; i < n; i++) {
    int lay = i < n * .05f ? 0 : i < n * .45f ? 2 : 3; float z = R(-.42f, 1), an = U() * 6.28f, rr = sqrtf(1 - z * z), rad = lay == 0 ? .5f : powf(U(), .33f); V d(rr * cosf(an), z, rr * sinf(an));
    float clump = fbm(d * 1.9f + o * V(7, 3, 5), 3); if (lay && clump < .40f) continue;
    Stroke q; q.p = o + V(0, h * .66f, 0) + d * V(w, h * .42f, w) * (rad * (.80f + .55f * (clump - .3f))); q.n = norm(d * V(1, 1.2f, 1) + V(0, .30f, 0)); q.t = norm(V(R(-1, 1), R(-.6f, .4f), R(-1, 1)));
    float s = lay == 0 ? w * .75f : lay == 2 ? .036f : .026f; q.len = s * R(.75f, 1.25f); q.wid = s * R(.48f, .66f);
    q.c = mix(c.shade, mix(c.body, c.tip, U()), cl(.10f + rad * (.50f + .50f * d.y) + .5f * (clump - .5f) + R(-.14f, .14f))); q.kind = LEAF; q.layer = lay; q.ao = cl(.38f + .58f * rad * (.60f + .40f * d.y)); q.wrap = .35f;
    float fo = focus(q.p); q.score = lay == 0 ? .02f * U() : lay == 2 ? .03f + .30f * fo : .09f + .5f * fo; add(q);
  }
}

// ---------------------------------------------------------------- the boat that was never there
static V lamp;
static void paintBoat(V o, float heading) {
  V ex(cosf(heading), 0, -sinf(heading)), ez(sinf(heading), 0, cosf(heading)), up(0, 1, 0);
  auto world = [&](V l) { return ex * l.x + up * l.y + ez * l.z; };
  auto put = [&](V l, V n, V t, float L, float w, V col, int layer, float ao, float score) { Stroke q; q.p = o + world(l); q.n = norm(world(n)); q.t = norm(world(t)); q.len = L; q.wid = w; q.c = col; q.kind = BOAT; q.layer = layer; q.ao = ao; q.wrap = .12f; q.shade = .25f; q.score = score + .02f * U(); add(q); };
  auto line = [&](V a, V b, int n, float w, V c0, V c1, int layer, float score) { V d = b - a; float L = len(d) / n; V side = norm(cross(d, V(0, 0, 1)) + V(.001f, 0, 0)); for (int s = -1; s <= 1; s += 2) for (int i = 0; i < n; i++) put(a + d * ((i + .5f) / n), V(0, .25f, (float)s) + side * .3f, d, L * 1.35f, w, mix(c0, c1, U()), layer, .95f, score); };
  V cream = rgb(0xEDE6D6), shade = rgb(0xB9B3A6), keel = rgb(0x35413F), oak = rgb(0x8A5E38), oak2 = rgb(0xC69558);
  V deep = rgb(0x5E1D17), red = rgb(0x9C3420), warm = rgb(0xCB6B3C);
  const float half = .46f, beam = .150f;
  auto b = [&](float u) { return beam * powf(max(0.f, 1 - powf(fabsf(u < 0 ? u * .80f : u), 2.3f)), .75f); };
  auto sheer = [&](float u) { return .118f + .050f * u * u + (u > 0 ? .030f * u * u * u : 0); };
  auto hull = [&](float u, float v, int s) { return V(u * half + (u > 0 ? .035f * v * u * u : 0), mixf(-.02f, sheer(u), v), s * b(u) * (.66f + .34f * sqrtf(v))); };
  for (int pass = 0; pass < 2; pass++) for (int s = -1; s <= 1; s += 2) {          // planked sides
    int nv = pass ? 8 : 4, nu = pass ? 17 : 8;
    for (int j = 0; j < nv; j++) for (int i = 0; i < nu; i++) {
      float v = (j + .5f) / nv, u = -1 + 2 * (i + .5f + R(-.15f, .15f)) / nu; V p = hull(u, v, s), t = hull(min(1.f, u + .05f), v, s) - hull(max(-1.f, u - .05f), v, s), n = cross(t, hull(u, min(1.f, v + .1f), s) - hull(u, max(0.f, v - .1f), s)) * (float)s;
      V col = v < .22f ? keel : v > .90f ? mix(red, deep, .3f) : mix(shade, cream, cl(.35f + .5f * v + R(-.25f, .25f))); put(p, n, t, 2 * half / nu * (fabsf(u) > .85f ? 1.1f : 1.6f), (pass ? .023f : .040f), col, pass + 1, .60f + .4f * v, pass ? .10f : .06f);
      if (!pass) put(p - n * .008f, n * -1, t, 2 * half / nu * 1.5f, .045f, mix(oak * .45f, oak * .8f, v), 1, .3f + .5f * v, .06f);
    }
    for (int i = 0; i < 18; i++) { float u = -1 + 2 * (i + .5f) / 18; V p = hull(u, 1, s); put(p + V(0, .004f, 0), V(0, 1, .7f * s), hull(min(1.f, u + .05f), 1, s) - hull(max(-1.f, u - .05f), 1, s), 2 * half / 18 * 1.5f, .015f, mix(oak, oak2, U()), 2, 1, .12f); }
  }
  for (int i = 0; i < 18; i++) for (int j = 0; j < 7; j++) { float u = mixf(-.92f, .95f, (i + .5f + R(-.3f, .3f)) / 18), z = mixf(-.88f, .88f, (j + .5f) / 7) * b(u); bool well = u < -.05f; put(V(u * half, sheer(u) - (well ? .050f : .012f), z), V(0, 1, 0), V(1, 0, 0), .080f, .30f * b(u) + .004f, mix(well ? oak * .55f : oak, well ? oak : oak2, U()), 1, well ? .55f : .95f, .09f); }
  for (int j = 0; j < 5; j++) put(V(-half * 1.0f, .01f + j * .026f, 0), V(-1, .1f, 0), V(0, 0, 1), beam * 1.05f, .030f, j < 1 ? keel : mix(shade, cream, U()), 2, .8f, .11f);
  for (int e = -1; e <= 1; e++) for (int j = 0; j < 4; j++) { float v = (j + .5f) / 4; put(hull(1, v, 1) * V(1, 1, 0) + V(.002f, 0, 0), V(1, .1f, .8f * e), V(.03f, .16f, 0), .062f, .030f, j < 1 ? keel : mix(shade, cream, .5f + .5f * U()), 2, .9f, .11f); }      // stem
  const float mast = .085f; float top = 1.06f;
  line(V(mast, .08f, 0), V(mast - .015f, top, 0), 9, .017f, oak, oak2, 2, .13f);
  // the sails: cloth with a belly in it, seen from both sides
  auto sail = [&](V a, V b_, V c, V d, float belly, int nu, int nv, float score) {
    auto at = [&](float u, float v) { V p = mix(mix(a, b_, v), mix(d, c, v), u); p.z += belly * sinf(3.14f * powf(u, .8f)) * (.35f + .65f * sinf(3.14f * cl(.15f + .75f * v))); return p; };
    for (int pass = 0; pass < 2; pass++) for (int f = -1; f <= 1; f += 2) { int NU = pass ? nu * 2 : nu, NV = pass ? nv * 2 : nv;
      for (int j = 0; j < NV; j++) for (int i = 0; i < NU; i++) {
        float in = pass ? .01f : .02f, u = mixf(in, 1 - in, (i + .5f + R(-.2f, .2f)) / NU), v = mixf(.03f, .97f, (j + .5f + R(-.25f, .25f)) / NV); V p = at(u, v), du = at(min(1.f, u + .04f), v) - at(max(0.f, u - .04f), v), dv = at(u, min(1.f, v + .04f)) - at(u, max(0.f, v - .04f)), n = norm(cross(du, dv)) * (float)f; if (len(du) < .002f) continue;
        float panel = v * 6, seam = fabsf(panel - floorf(panel + .5f)), fold = .5f + .5f * sinf(u * 9.f + v * 5.f); V col = mix(deep, mix(red, warm, cl(.25f + .5f * v + R(-.2f, .25f))), cl(.42f + .40f * fold + R(-.12f, .12f))); if (pass && seam < .10f) col = mix(col, deep, .55f);
        float wd = len(at(1, v) - at(0, v)), hd = len(at(u, 1) - at(u, 0)); if (wd < .015f) continue;
        bool rim = i == 0 || i == NU - 1;                                  // along the edge of the cloth, not across it
        put(p + n * .004f, n, rim ? dv : pass ? du : du + dv * .4f, rim ? hd / NV * 1.9f : wd / NU * 1.6f, rim ? max(.018f, wd / NU * 1.5f) : hd / NV * 1.35f, col, pass + 1, .92f, score + pass * .02f);
      } }
    // a hem round the cloth
    auto hem = [&](V p, V q_, V n, V c) { for (int f = -1; f <= 1; f += 2) put((p + q_) * .5f + n * (f * .005f), n * (float)f, q_ - p, len(q_ - p) * 1.5f, .032f, c, 2, .92f, score + .04f); };
    for (int e = 0; e < 2; e++) for (int i = 0; i < 16; i++) { float x0 = i / 16.f, x1 = (i + 1) / 16.f, k = e ? .975f : .025f; V du = at(.6f, .5f) - at(.4f, .5f), dv = at(.5f, .6f) - at(.5f, .4f), n = norm(cross(du, dv)); V c1 = mix(red, warm, R(.1f, .7f)); hem(at(k, x0), at(k, x1), n, mix(c1, deep, e ? .35f : .6f)); if (len(at(1, k) - at(0, k)) > .12f) hem(at(x0, k), at(x1, k), n, mix(c1, deep, .45f)); }
  };
  V tack(mast - .02f, .235f, 0), throat(mast - .025f, .74f, 0), peak(-.27f, 1.10f, 0), clew(-.50f, .225f, 0);
  sail(tack, throat, peak, clew, .060f, 7, 10, .15f);
  sail(V(.60f, .215f, 0), V(mast + .02f, .93f, 0), V(mast + .015f, .925f, 0), V(mast + .05f, .235f, 0), .050f, 5, 9, .16f);
  line(tack + V(0, -.012f, 0), clew + V(-.02f, -.012f, 0), 6, .013f, oak, oak2, 2, .19f); line(throat + V(.02f, 0, 0), peak + V(-.02f, .012f, 0), 5, .011f, oak, oak2, 2, .19f);
  line(V(half * .95f, .20f, 0), V(.62f, .225f, 0), 3, .012f, oak, oak2, 2, .19f);
  V rope = rgb(0x4A4640); line(V(.62f, .22f, 0), V(mast, 1.0f, 0), 8, .0045f, rope, rope, 2, .20f); line(V(-.10f, .13f, beam * .95f), V(mast, .92f, 0), 7, .0040f, rope, rope, 2, .20f); line(V(-.10f, .13f, -beam * .95f), V(mast, .92f, 0), 7, .0040f, rope, rope, 2, .20f);
  for (int i = 0; i < 3; i++) put(V(mast - .035f - i * .020f, top + .012f - .004f * i, 0), V(0, .2f, 1), V(-1, -.15f, 0), .045f, .020f, cream, 2, 1, .21f);
  V l(-half * .86f, .205f, 0); lamp = o + world(l);
  for (int k = 0; k < 6; k++) { float a = k * 1.047f; put(l + V(cosf(a) * .008f, 0, sinf(a) * .008f), V(cosf(a), 0, sinf(a)), V(0, 1, 0), .034f, .022f, rgb(0xF5C15C), 3, 1, .22f); }
  for (int k = 0; k < 7; k++) { float a = k * .9f; put(l + V(.03f * cosf(a), .02f * sinf(a * 1.7f), 0), V(0, .1f, 1), V(cosf(a), sinf(a), 0), .12f + .055f * k, .07f + .034f * k, rgb(0xF5C15C), 0, 1, .23f); }      // its halo, only seen at night
  line(l + V(0, -.07f, 0), l + V(0, -.015f, 0), 2, .008f, keel, keel, 2, .21f); put(l + V(0, .020f, 0), V(0, 1, .4f), V(1, 0, 0), .024f, .010f, keel, 2, 1, .22f); put(l + V(0, .020f, 0), V(0, 1, -.4f), V(1, 0, 0), .024f, .010f, keel, 2, 1, .22f);
}

// Three small fish. They are stored nose to tail around their own middle, eight times life size,
// with the distance from the nose in y. The browser makes them swim.
static void paintFish(int which, float L, V deep, V body, V back, V patch) {
  member = which;
  auto girth = [&](float u) { return .150f * L * sqrtf(ss(-.10f, .26f, u)) * (1 - .84f * ss(.28f, .84f, u)); };
  auto put = [&](float u, float z, V t, float len_, float wid, V c, int layer) { Stroke q; q.p = V((.46f - u) * L * 8, u, z * 8); q.n = V(0, 1, 0); q.t = norm(t); q.len = len_; q.wid = wid; q.c = c; q.kind = FISH; q.layer = layer; q.ao = 1; q.score = .62f + .10f * U(); q.lit[0] = q.lit[1] = q.lit[2] = 1; add(q); };
  for (int i = 0; i < 4; i++) put(.12f + .20f * i, 0, V(1, 0, 0), .34f * L, girth(.12f + .20f * i) * 2.1f, rgb(0x1F4650), 0);
  for (int e = -1; e <= 1; e += 2) {
    for (int i = 0; i < 3; i++) put(.86f + .035f * i, e * L * (.018f + .030f * i), V(-1, 0, e * (.30f + .20f * i)), .22f * L, .050f * L, mix(body, back, .3f + .3f * i), 1);        // tail
    put(.34f, e * girth(.34f) * 1.15f, V(-.75f, 0, (float)e), .17f * L, .055f * L, mix(body, back, .5f), 1); put(.62f, e * girth(.62f) * 1.2f, V(-1, 0, .7f * e), .11f * L, .040f * L, mix(body, back, .5f), 1);        // fins
  }
  for (int i = 0; i < 8; i++) for (int r = -1; r <= 1; r++) { float u = .06f + .80f * (i + .5f) / 8; put(u, r * girth(u) * .52f, V(1, 0, 0), .19f * L, girth(u) * .95f + .004f, mix(deep, body, r ? .45f : .9f), 1); }
  for (int i = 0; i < 9; i++) for (int r = -1; r <= 1; r++) { float u = .05f + .78f * (i + .5f + R(-.2f, .2f)) / 9; bool pale = vn(V(u * 4.2f, which * 7.f, r * .4f)) > .56f; put(u, r * girth(u) * .42f, V(1, 0, R(-.12f, .12f)), .13f * L, girth(u) * .62f + .003f, pale ? patch : mix(body, back, R(.1f, .7f)), 2); }
  for (int i = 0; i < 3; i++) put(.22f + .17f * i, 0, V(1, 0, 0), .24f * L, .026f * L, mix(back, rgb(0xFFF1DC), .22f), 3);
  for (int e = -1; e <= 1; e += 2) put(.085f, e * girth(.085f) * .62f, V(1, 0, 0), .036f * L, .028f * L, rgb(0x2A2220), 3);
  member = 0;
}

// ---------------------------------------------------------------- the lake
// The lake reaches further to the front right, where there may be a boat to reflect.
static float bay(float a) { float d = (atan2f(sinf(a - .80f), cosf(a - .80f))) / .42f; return expf(-d * d); }
static float shoreline(float a, float wobble) { float z = sinf(a); return .15f * bay(a) + (.90f + .70f * (fbm(V(cosf(a) * 2.1f, wobble, sinf(a) * 2.1f) + V(23), 3) - .5f)) * (1 - (z < 0 ? .16f : .02f) * z * z); }
static void paintWater() {
  struct Layer { float r, len, wid, reach; int tries; } L[4] = {{.40f, 1.20f, .50f, 2.95f, 5000}, {.18f, .66f, .22f, 3.32f, 20000}, {.095f, .44f, .105f, 3.42f, 70000}, {.066f, .27f, .050f, 3.38f, 120000}};
  V deep = rgb(0x24525C), mid = rgb(0x4A7F87), pale = rgb(0xB9D0CD), moss = rgb(0x7E8A5C);
  for (int l = 0; l < 4; l++) {
    Scatter near(L[l].r);
    for (int i = 0; i < L[l].tries; i++) {
      float a = U() * 6.2832f, r = sqrtf(U()) * L[l].reach; V p(cosf(a) * r, 0, sinf(a) * r);
      float edge = L[l].reach * (shoreline(a, l * .22f) + .62f * (1 - .75f * bay(a)) * (vn(V(p.x * .4f, l * .3f, p.z * 3.4f) + V(3)) - .5f)); if (r > edge) continue;
      float shore = 1e9; for (auto &s : S) shore = min(shore, sdS(s, p, false)); if (shore < -.05f || !near.put(p, L[l].r)) continue;
      Stroke q; q.p = p; q.n = V(0, 1, 0); q.t = V(1, 0, 0); q.kind = WATER; q.layer = l; q.wrap = 0;
      float d = fbm(V(p.x * .8f, 3, p.z * .8f), 3); V col = mix(deep, mid, ss(.38f, .62f, d)); col = mix(col, pale, .85f * ss(1.0f, 2.9f, r + (d - .5f) * 1.6f));
      if (l > 1) { float swell = sinf(p.z * 17.f + p.x * 2.2f + fbm(p * 1.6f + V(31), 3) * 9.f); col = mix(col, swell > 0 ? pale : deep, .13f * fabsf(swell)); }
      col = mix(col, moss, .55f * ss(.34f, .0f, shore)); col = mix(col, rgb(0x3F4A38), .5f * ss(.06f, 0, shore));
      q.c = col; q.len = L[l].len * R(.6f, 1.35f); q.wid = L[l].wid * R(.7f, 1.2f); q.ao = cl(.45f + .9f * shore);
      float fo = r / L[l].reach + (fbm(V(p.x * 1.1f, 7, p.z * 1.1f), 3) - .5f) * .8f;
      q.score = l == 0 ? (fo < .46f ? .008f * U() : .05f + .75f * fo) : l == 1 ? (.03f + .62f * fo + (fo > .8f ? .30f : 0)) : l == 2 ? .10f + .80f * fo : .20f + .80f * fo; add(q);
    }
    fprintf(stderr, "  water %d: %zu\n", l, near.kept.size());
  }
  for (int i = 0; i < 1100; i++) {
    float a = U() * 6.2832f, r = sqrtf(U()) * 2.5f; V p(cosf(a) * r, 0, sinf(a) * r); if (rock(p, false) < .02f) continue;
    Stroke q; q.p = p; q.n = V(0, 1, 0); q.t = V(1, 0, 0); q.kind = GLINT; q.layer = 3; q.c = V(1); q.len = R(.06f, .26f); q.wid = R(.009f, .020f); q.ao = 1; q.score = .12f + .5f * r / 3.3f + .1f * U(); add(q);
  }
  // where the water meets the stone it draws a bright, broken line
  for (int i = 0; i < 60000; i++) {
    float a = U() * 6.2832f, r = sqrtf(U()) * 2.8f; V p(cosf(a) * r, 0, sinf(a) * r); float d = rock(p, true); if (d < .004f || d > .030f || vn(p * 7.f + V(51)) < .42f || U() > .10f) continue;
    Stroke q; q.p = p; q.n = V(0, 1, 0); q.t = V(1, 0, 0); q.kind = GLINT; q.layer = 2; q.c = V(1); q.len = R(.03f, .10f); q.wid = R(.010f, .018f); q.ao = 1; q.score = .30f + .3f * focus(p); add(q);
  }
}

// ---------------------------------------------------------------- the two pictures
static void world(bool made) {
  S.clear(); T.clear(); O.clear(); state = made ? 777 : 12345; moment = -1; object = 0;
  for (int i = 0; i < 3; i++) { float a = (5 + i) * 6.2831853f / 8, e = 36 * 3.14159f / 180; sun[i] = norm(V(sinf(a) * cosf(e), sinf(e), cosf(a) * cosf(e))); }
  V B = rgb(0x686C70), W = rgb(0xBDB6AA), Li = rgb(0xB9A24C), G = rgb(0x59636B), G2 = rgb(0x969B98);
  mk(V(0, .02f, 0), V(1.50f, .50f, .96f), .18f, .0f, -.04f, 15, 15, .016f, 0, B, W, Li, .35f, 0, .25f);
  mk(V(-.44f, .42f, -.08f), V(.92f, .46f, .66f), -.35f, .03f, .06f, 11, 14, .015f, 0, G, W, Li, .3f, 0, .6f);
  mk(V(.86f, .14f, .22f), V(.72f, .36f, .56f), .5f, .05f, -.12f, 24, 13, .015f, 0, B, W, Li, .3f, 0, .2f);
  vector<float> stones, trees;
  auto stone = [&](V c, V r, float a, int seed, V x, V y, float when) { mk(c, r, a, .08f, 0, seed, 9, .05f, 0, x, y, Li, .3f, 0, 0); stones.push_back(when); };
  auto fir = [&](float x, float z, float H, float w, float h0, V lean, float gap, int seed, float when) { T.push_back({V(x, topY(x, z) - .03f, z), H, w, h0, lean, gap, seed}); trees.push_back(when); };
  if (!made) {
    stone(V(1.95f, -.06f, .62f), V(.36f, .20f, .28f), .4f, 58, G, W, 3.0f); stone(V(-1.86f, -.05f, .52f), V(.42f, .21f, .33f), -.4f, 66, G, G2, .72f); stone(V(2.42f, -.07f, .18f), V(.20f, .12f, .17f), .9f, 72, B, W, 3.0f);
    stone(V(-1.45f, -.07f, 1.12f), V(.22f, .13f, .19f), .2f, 83, B, W, .98f); stone(V(.75f, -.06f, 1.30f), V(.30f, .14f, .22f), .6f, 91, G, W, 2.6f); stone(V(-2.35f, -.06f, -.30f), V(.24f, .14f, .2f), .6f, 37, B, G2, 1.5f);
    fir(-.50f, -.06f, 2.12f, .47f, .17f, V(.05f, 0, .02f), .10f, 3, .62f); fir(-.16f, -.26f, 1.70f, .38f, .14f, V(.03f, 0, -.02f), .16f, 5, .95f); fir(-.90f, -.10f, 1.52f, .34f, .10f, V(-.05f, 0, .02f), .14f, 8, .02f); fir(.20f, .04f, 1.18f, .30f, .08f, V(.05f, 0, .02f), .10f, 13, 1.18f);
    fir(-.66f, .30f, .74f, .22f, .05f, V(0, 0, .03f), .05f, 21, .60f); fir(.56f, -.22f, .86f, .23f, .07f, V(.03f, 0, 0), .1f, 34, 2.2f); fir(-1.22f, .12f, .50f, .16f, .04f, V(-.02f, 0, 0), .05f, 55, .05f);
  } else {
    stone(V(-1.70f, -.05f, .10f), V(.30f, .17f, .24f), .3f, 166, G, G2, .72f); stone(V(-.95f, -.07f, 1.32f), V(.34f, .13f, .21f), .1f, 183, B, W, .98f); stone(V(-2.2f, -.07f, .75f), V(.18f, .11f, .15f), .6f, 137, B, G2, 1.5f);
    stone(V(1.72f, -.06f, -.42f), V(.26f, .15f, .22f), -.3f, 158, B, W, 3.0f); stone(V(1.18f, -.07f, 1.18f), V(.21f, .12f, .17f), .2f, 191, G, W, 2.6f);
    fir(-.56f, -.10f, 1.28f, .36f, .10f, V(.03f, 0, .02f), .12f, 103, .62f); fir(-.10f, -.24f, 2.00f, .43f, .20f, V(-.05f, 0, -.02f), .18f, 105, .95f); fir(-.98f, -.06f, .92f, .27f, .06f, V(-.03f, 0, .02f), .10f, 108, .02f); fir(.24f, .02f, .72f, .23f, .05f, V(.03f, 0, .02f), .08f, 113, 1.18f);
    fir(.40f, -.30f, 1.46f, .33f, .12f, V(.04f, 0, 0), .14f, 134, 2.2f); fir(-1.22f, .14f, .78f, .22f, .05f, V(-.03f, 0, 0), .05f, 156, .05f); fir(1.16f, .02f, .62f, .19f, .05f, V(.04f, 0, 0), .06f, 155, 2.2f);
  }
  paintRock(stones);
  for (size_t i = 0; i < T.size(); i++) { moment = trees[i]; object = 200 + i; paintFir(i); } moment = -1; object = 0;
  size_t firs = O.size();

  V boat(2.26f, 0, .92f); float heading = -.30f;
  if (made) {
    object = 300; moment = 2.4f; filling = WITH_BOAT; paintBoat(boat, heading);
    V fx(cosf(heading), 0, -sinf(heading)), fz(sinf(heading), 0, cosf(heading));
    for (int i = 0; i < 34; i++) { float a = U() * 6.28f; Stroke q; q.p = boat + fx * (cosf(a) * .49f) + fz * (sinf(a) * .15f); q.n = V(0, 1, 0); q.t = V(1, 0, 0); q.kind = GLINT; q.layer = 2; q.c = V(1); q.len = R(.05f, .13f); q.wid = R(.010f, .018f); q.ao = 1; q.score = .6f; add(q); }
    filling = WITH_FISH; V red = rgb(0xB84E2C), gold = rgb(0xD98F52), white = rgb(0xEBDDCA);
    paintFish(0, .33f, rgb(0x8E2F1C), red, gold, white); paintFish(1, .28f, rgb(0xB9A58C), rgb(0xEBDCC6), white, red); paintFish(2, .25f, rgb(0x93381E), rgb(0xCF6632), gold, gold);
    filling = ALWAYS;
  }
  else {
    Leafage red{rgb(0x7A2A1C), rgb(0xBC4F28), rgb(0xE0914A)}, amber{rgb(0x7E4422), rgb(0xC07834), rgb(0xD9AC5C)};
    object = 300; moment = 2.4f; paintMaple(V(.70f, topY(.70f, .20f), .20f), .27f, .54f, 5, red, 620); paintMaple(V(.98f, topY(.98f, .04f), .04f), .17f, .31f, 3, amber, 260);
  }
  moment = -1; object = 0;
  Leafage scrub{rgb(0x2F4226), rgb(0x566A30), rgb(0x8C9349)};
  auto yard = [&](float x, float z) { return fabsf(x - .74f) < .36f && fabsf(z - .16f) < .36f; };
  for (int i = 0; i < 13; i++) { float x = R(-1.25f, 1.25f), z = R(-.55f, .62f), y = topY(x, z); if (y < .22f) continue; if (yard(x, z) && !made) moment = 2.4f; paintBush(V(x, y, z), R(.08f, .16f), R(.08f, .17f), 110, scrub); moment = -1; }
  int tufts = 0;
  for (int i = 0; i < 6000 && tufts < 210; i++) {
    float x = R(-1.5f, 1.6f), z = R(-.9f, .95f), y = topY(x, z); if (y < .12f) continue; V p(x, y, z), n = normalAt(p, .03f); if (n.y < .72f || fbm(p * 2.4f + V(5), 4) + .14f * n.y < .50f) continue;
    if (yard(x, z) && !made) moment = 2.4f; tufts++;
    Stroke q; q.p = p; q.n = V(0, 1, 0); q.t = norm(V(R(-.25f, .25f), 1, R(-.25f, .25f))); q.len = R(.05f, .125f); q.wid = R(.008f, .013f); q.c = mix(rgb(0x606B38), rgb(0xB8A462), U()); q.kind = GRASS; q.layer = 3; q.ao = .8f; q.wrap = .4f; q.score = .10f + .66f * focus(p) + .05f * U(); add(q); moment = -1;
  }
  size_t islet = O.size();
  paintWater();
  lightAll();
  fprintf(stderr, "%s: firs to %zu, islet to %zu, all %zu records\n", made ? "made up" : "original", firs, islet, O.size());
}

// ---------------------------------------------------------------- what is recalled when
static size_t strokesIn(const Stroke &s) { return 1 + kids(s.kind, s.layer); }
// How much of the finished picture each record accounts for: the pixels it ends up owning, seen
// from the front and from a little to either side, painted back to front as the browser does.
static vector<float> visible(const vector<Stroke> &all) {
  const int W = 1500, H = 844; const float scale = H / (2 * 2.22f) * 11, el = .235f; vector<float> own(all.size(), 0); double total = 0;
  for (float yaw : {-.4f, 0.f, .4f}) {
    V fwd(-sinf(yaw) * cosf(el), -sinf(el), -cosf(yaw) * cosf(el)), right(cosf(yaw), 0, -sinf(yaw)), up(-sinf(yaw) * sinf(el), cosf(el), -cosf(yaw) * sinf(el)), eye = V(0, .84f, 0) - fwd * 11;
    vector<pair<float, int>> order;
    for (size_t i = 0; i < all.size(); i++) { auto &s = all[i]; bool flat = s.kind == WATER; if (s.kind == GLINT || s.kind == FISH || (s.kind == ROCK && dot(s.n, eye - s.p) < 0)) continue; order.push_back({flat ? -100 - s.layer * -10.f - dot(s.p, fwd) : -dot(s.p, fwd) + s.layer * .055f, (int)i}); }
    sort(order.begin(), order.end()); vector<int> last(W * H, -1);
    for (auto &o : order) {
      auto &s = all[o.second]; V rel = s.p - eye; float z = dot(rel, fwd), cx = W / 2 + dot(rel, right) / z * scale, cy = H / 2 - dot(rel, up) / z * scale, k = scale / z * .5f, dx = 1, dy = 0, L, w;
      if (s.kind == WATER) { L = s.len * k * .85f; w = s.wid * (.10f + sinf(el)) * k * .8f; }
      else { V b = cross(s.n, s.t); float a = dot(s.t, right), c = -dot(s.t, up), l = hypotf(a, c); if (l > .02f) dx = a / l, dy = c / l; float thin = hypotf(dot(b, right), dot(b, up)); bool spray = kids(s.kind, s.layer) > 0; L = s.len * k * max(l, .3f) * (spray ? 1.1f : .85f); w = s.wid * k * (s.kind == ROCK ? max(thin, .24f) : 1) * (s.kind == FIR && spray ? 1.9f : spray ? 2.f : .8f); }
      float ex = fabsf(dx) * L + fabsf(dy) * w, ey = fabsf(dy) * L + fabsf(dx) * w;
      for (int y = max(0, (int)(cy - ey)); y <= min(H - 1, (int)(cy + ey)); y++) for (int x = max(0, (int)(cx - ex)); x <= min(W - 1, (int)(cx + ex)); x++) { float u = (x - cx) * dx + (y - cy) * dy, v = -(x - cx) * dy + (y - cy) * dx; if (fabsf(u) <= L && fabsf(v) <= w) last[y * W + x] = o.second; }
    }
    for (int i : last) if (i >= 0) own[i]++, total++;
  }
  for (float &x : own) x /= total; return own;
}
static const float STOPS[6] = {0, .088f, .352f, .400f, .512f, 1}; static const int CODES[6] = {0, 22, 90, 102, 131, 255};
static int rankCode(float r) { for (int i = 1; i < 6; i++) if (r < STOPS[i] || i == 5) return CODES[i - 1] + min(CODES[i] - CODES[i - 1] - 1, (int)((r - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]) * (CODES[i] - CODES[i - 1]))); return 254; }

int main(int argc, char **argv) {
  vector<Stroke> W[2];
  for (int w = 0; w < 2; w++) { world(w); sort(O.begin(), O.end(), [](const Stroke &a, const Stroke &b) { return a.score < b.score; }); for (size_t i = 0; i < O.size(); i++) O[i].score = i / (float)O.size(); W[w] = O; }
  auto &A = W[0], &B = W[1]; size_t N = 0; for (auto &q : A) N += strokesIn(q);
  { auto own = visible(A); for (size_t i = 0; i < A.size(); i++) A[i].wrap = own[i]; }      // the light is done with it

  // The original's objects are recalled at fixed moments, the rest outwards from the left shore.
  vector<pair<float, int>> at = {{.004f, 202}, {.10f, 200}, {.18f, 206}, {.24f, 104}, {.30f, 204}, {.41f, 201}, {.46f, 106}, {.55f, 203}, {.62f, 107}, {.64f, 103}, {.70f, 205}, {.76f, 105}, {.82f, 300}};
  sort(A.begin(), A.end(), [](const Stroke &a, const Stroke &b) { return a.where < b.where; });
  { map<int, vector<Stroke>> ob; map<int, float> size; vector<Stroke> rest, out; for (auto &q : A) { (q.obj ? ob[q.obj] : rest).push_back(q); if (q.obj) size[q.obj] += q.wrap; }
    // The estimate above, corrected against pixels counted in the browser from the front.
    auto counted = [](float x) { static const float from[] = {0, .088f, .352f, .400f, .512f, 1}, to[] = {0, .114f, .397f, .440f, .595f, 1}; for (int i = 1; i < 6; i++) if (x <= from[i]) return mixf(to[i - 1], to[i], (x - from[i - 1]) / (from[i] - from[i - 1])); return 1.f; };
    size_t r = 0, k = 0; float sum = 0, laid = 0; auto lay = [&](Stroke q) { q.rank = laid; sum += q.wrap; laid = counted(sum); out.push_back(q); };
    auto fits = [&](int o) { for (float s : STOPS) if (laid < s && laid + size[o] > s - .002f && s < 1) return false; return true; };      // no object is ever half there
    while (out.size() < A.size()) if (k < at.size() && (r >= rest.size() || (laid >= at[k].first && fits(at[k].second)))) { for (auto &q : ob[at[k].second]) lay(q); k++; } else if (r < rest.size()) lay(rest[r++]); else break;
    A = out; }
  map<int, pair<float, float>> span; vector<pair<float, float>> when;
  for (auto &q : A) if (!q.obj) when.push_back({q.where, q.rank}); else if (!span.count(q.obj)) span[q.obj] = {q.rank, q.rank}; else span[q.obj].second = q.rank;
  // Each invented stroke gives way when the original reaches the same spot.
  map<int, int> gives = {{200, 200}, {201, 201}, {202, 202}, {203, 203}, {205, 206}, {103, 104}, {104, 106}, {105, 107}, {204, 205}, {206, 205}, {106, 103}, {107, 105}, {300, 103}};
  for (auto &q : B) if (q.obj) { auto p = span[gives[q.obj]]; q.rank = p.first + (p.second - p.first) * U(); } else { auto it = lower_bound(when.begin(), when.end(), make_pair(q.where + (q.kind == WATER || q.kind == GLINT ? .02f : .11f), 0.f)); q.rank = it == when.end() ? 1.f : min(1.f, it->second + .006f); }
  B.erase(remove_if(B.begin(), B.end(), [](const Stroke &q) { return q.rank < STOPS[1]; }), B.end());
  for (auto &e : span) fprintf(stderr, "object %d: %.3f-%.3f\n", e.first, e.second.first, e.second.second);

  // ---- the file: records grouped by kind and layer, walked in Morton order, one stream per field
  FILE *f = fopen(argv[1], "wb"); auto u32 = [&](unsigned x) { fwrite(&x, 4, 1, f); }; auto f32 = [&](float x) { fwrite(&x, 4, 1, f); };
  auto q12 = [](float x) { return (int)lrintf(cl((x + 4) / 8) * 4095); };
  auto morton = [&](const Stroke &s) { long m = 0; int c[3] = {q12(s.p.x), q12(s.p.y), q12(s.p.z)}; for (int b = 11; b >= 0; b--) for (int k = 0; k < 3; k++) m = m << 1 | ((c[k] >> b) & 1); return m; };
  vector<Stroke> all; vector<array<int, 5>> groups;
  for (int w = 0; w < 2; w++) for (int v = 0; v < 48; v++) for (int k = 0; k < 9; k++) for (int l = 0; l < 4; l++) {
    vector<Stroke> g; for (auto &q : W[w]) if (q.kind == k && q.layer == l && q.filling * 16 + q.member == v) g.push_back(q); if (g.empty()) continue;
    if (k != FISH) sort(g.begin(), g.end(), [&](const Stroke &a, const Stroke &b) { return morton(a) < morton(b); });
    groups.push_back({w, v, k, l, (int)g.size()}); all.insert(all.end(), g.begin(), g.end());
  }
  u32(groups.size()); u32(all.size()); f32(lamp.x); f32(lamp.y); f32(lamp.z); for (int i = 0; i < 64; i++) f32(3.32f * shoreline(i * 6.2831853f / 64, .33f) - .16f); for (auto &g : groups) for (int x : g) u32(x);
  auto stream = [&](function<int(const Stroke &)> get) { vector<unsigned char> b; for (auto &s : all) b.push_back((unsigned char)get(s)); fwrite(b.data(), 1, b.size(), f); };
  for (int k = 0; k < 3; k++) { vector<unsigned char> lo, hi; size_t i = 0; for (auto &g : groups) { int last = 2048; for (int j = 0; j < g[4]; j++, i++) { V &p = all[i].p; int v = q12(k == 0 ? p.x : k == 1 ? p.y : p.z), d = v - last; last = v; unsigned z = d < 0 ? -2 * d - 1 : 2 * d; lo.push_back(z & 255); hi.push_back(z >> 8); } } fwrite(lo.data(), 1, lo.size(), f); fwrite(hi.data(), 1, hi.size(), f); }
  auto oct = [](V n, int k) { float s = fabsf(n.x) + fabsf(n.y) + fabsf(n.z), x = n.x / s, y = n.y / s; if (n.z < 0) { float a = (1 - fabsf(y)) * (x < 0 ? -1 : 1), b = (1 - fabsf(x)) * (y < 0 ? -1 : 1); x = a; y = b; } return (int)lrintf(cl((k ? y : x) * .5f + .5f) * 62); };
  for (int k = 0; k < 2; k++) stream([&](const Stroke &s) { return oct(s.n, k); }); for (int k = 0; k < 2; k++) stream([&](const Stroke &s) { return oct(s.t, k); });
  for (int k = 0; k < 3; k++) stream([&](const Stroke &s) { return (int)lrintf(cl(k == 0 ? s.c.x : k == 1 ? s.c.y : s.c.z) * 63); });
  stream([](const Stroke &s) { return (int)lrintf(cl(logf(s.len / .01f) / logf(180.f)) * 63); }); stream([](const Stroke &s) { return (int)lrintf(cl(logf(s.wid / .003f) / logf(200.f)) * 63); });
  stream([](const Stroke &s) { return (int)lrintf(cl(s.ao) * 15); }); for (int k = 0; k < 3; k++) stream([&](const Stroke &s) { return (int)lrintf(cl(s.lit[k]) * 31); });
  stream([](const Stroke &s) { return rankCode(s.rank); });
  fclose(f);
  size_t M = 0; for (auto &q : B) M += strokesIn(q); fprintf(stderr, "%zu + %zu strokes from %zu records\n", N, M, all.size());
}
