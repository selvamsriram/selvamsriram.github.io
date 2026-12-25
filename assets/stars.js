/* The night sky behind the painting, in dark mode only. These are the real stars around Polaris, brightest
   first, from the Yale Bright Star Catalogue: right ascension, distance from the pole, magnitude and colour
   (B-V), all in tenths. The sky follows the same rule as the painting. A star that isn't recalled yet is
   made up: just as bright, in the wrong place. */
const STARS = `
2792,512,0,0 792,440,1,8 1163,620,11,10 3104,447,12,1 816,614,16,-1 1935,340,18,0 1659,282,18,11
511,401,18,5 2069,407,19,-2 899,450,19,0 1136,581,20,0 2399,641,20,1 380,7,20,6 174,544,21,16 21,609,21,-1
2227,158,21,15 470,490,21,0 3056,497,22,7 2337,633,22,0 101,335,22,12 2692,385,22,15 310,477,23,14
23,308,23,3 2010,351,23,0 1655,336,24,0 3459,619,24,17 1785,363,24,0 3196,274,24,2 3116,560,25,10
142,293,25,-2 899,528,26,-1 214,298,27,1 742,568,27,15 2212,629,27,10 2460,285,27,9 2626,377,28,10
2503,584,28,6 585,581,28,1 569,659,29,-1 2962,449,29,0 595,500,29,-2 1940,517,29,-1 462,365,29,7
3408,598,29,9 1010,649,30,14 755,462,30,5 324,550,30,1 1674,455,30,11 557,422,30,-1 2180,517,30,2
1556,485,30,16 2302,182,30,0 2881,223,31,10 2927,620,31,11 1403,556,31,16 2588,652,31,1 1348,420,31,2
2588,532,32,14 766,488,32,-2 1432,383,32,5 2572,243,32,-1 3182,598,32,10 3548,124,32,10 3222,194,32,-2
2847,573,32,0 98,591,33,13 2312,310,33,12 1839,330,33,1 3327,318,34,16 1276,293,34,8 286,263,34,-2
463,512,34,16 283,604,34,5 2666,623,34,8 3113,282,34,9 123,322,34,6 1543,471,34,0 2825,566,34,0
2289,567,35,10 1696,569,35,14 3425,654,35,9 2255,496,35,10 3424,238,35,10 2507,511,35,9 2753,173,36,5
245,414,36,13 1161,656,36,9 2180,596,36,13 1032,560,36,1 1359,428,36,0 3455,477,36,-1 573,660,36,-1
425,627,36,-1 2111,256,36,0 92,361,37,-2 1429,269,37,3 2320,609,37,3 562,659,37,-1 2694,608,37,9
1765,422,37,12 3187,520,37,4 3162,461,37,16 899,357,37,10 756,489,38,12 2684,331,38,12 3373,316,38,6
3318,647,38,4 427,341,38,17 563,474,38,4 2893,366,38,10 3378,397,38,0 3034,433,38,13 2924,383,38,1
1114,622,38,10 474,451,38,10 2649,440,38,-2 1478,310,38,3 3544,435,38,10 1397,532,38,1 561,577,38,0
2719,612,38,0 1633,558,38,10 2970,197,38,9 2357,637,38,0 1728,207,38,16 2691,528,39,14 142,515,39,1
565,656,39,-1 1884,202,39,-1 1482,640,39,12 2449,437,39,-2 2991,549,39,10 2551,591,39,0 3143,488,39,0
436,372,40,7 1352,482,40,4 879,508,40,11 309,176,40,0 3039,423,40,15 3074,596,40,4 2405,314,40,5
343,562,40,0 2013,350,40,2 3235,444,40,9 1317,612,40,10 758,296,40,9 597,542,40,0 2838,460,40,16
622,423,40,0 2163,382,40,5 473,404,40,6 1140,631,41,15 118,657,41,11 259,393,41,0 3259,312,41,24
242,486,41,5 410,408,41,5 3262,644,41,4 3340,522,41,15 2332,586,41,-1 3551,457,41,-1 637,416,41,10
2394,631,42,12 82,271,42,1 2141,439,42,1 1123,582,42,3 3338,330,42,3 2485,476,42,0 523,301,42,4
1570,533,42,9 2752,187,42,-1 3114,593,42,10 3074,270,42,2 2976,571,42,18 2515,80,42,9 3267,407,42,-1
541,418,42,-1 3194,506,42,1 426,517,42,3 2169,143,42,14 174,428,42,-1 692,487,42,12 172,37,42,12
1257,468,42,16 1980,621,43,6 2422,451,43,-1 1884,486,43,6 900,441,43,17 1158,611,43,11 735,237,43,0
616,396,43,0 3325,568,43,5 3264,289,43,5 3310,254,43,3 3545,467,43,-1 1443,87,43,15 2836,531,43,17
3034,334,43,1 563,655,43,-1 2311,526,43,3 2360,122,43,0 2750,539,43,12 178,348,43,2 938,605,44,10
1043,316,44,8 2812,524,44,2 1867,617,44,11 92,563,44,-1 3374,423,44,17 526,420,44,14 2891,519,44,13
2630,34,44,0 96,607,44,9 2884,508,44,-2 3022,123,44,0 2696,598,44,4 1696,585,44,6 3470,146,44,8
2627,639,44,14 1078,598,44,13 3195,551,44,-1 3060,578,44,13 3359,378,44,10 2922,653,44,15 2889,166,44,12
1412,638,45,12 3401,457,45,13 2187,602,45,4 743,362,45,0 501,610,45,16 574,245,45,19 1519,548,45,2
949,310,45,0 1372,384,45,3 2941,398,45,4 3335,503,45,14 1639,652,45,0 1437,380,45,0 179,599,45,11
3007,221,45,13 420,608,45,11 3113,324,45,5 3376,469,45,-1 373,226,45,1 873,508,45,9 46,532,45,0
3039,622,45,13 2609,528,45,0 3481,406,45,3 124,489,45,-2 3118,535,45,-1 429,549,45,16 112,417,45,-1
2261,630,45,12 795,566,45,13 3586,325,45,12 2134,382,45,2 305,191,45,2 525,311,45,6
`.trim().split(/\s+/).map((star) => star.split(',').map((x) => x / 10));

const POLE = [.63, 1.25], DEGREE = .084, WEST = 284;      // where Polaris stands, in the painting's units; how big a degree is; which way the sky starts out turned
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Returns a function that draws the sky, for the painting to call with every frame.
export const sky = (plate) => {
  const canvas = document.createElement('canvas'), ink = canvas.getContext('2d');
  canvas.className = 'sky'; canvas.setAttribute('aria-hidden', 'true');
  plate.append(canvas);
  let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ranks = STARS.map((_, i) => (i + .5) / STARS.length);
  for (let i = ranks.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [ranks[i], ranks[j]] = [ranks[j], ranks[i]]; }
  const stars = STARS.map(([ra, far, size, hue], i) => {
    const a = (ra - WEST) * Math.PI / 180, x = Math.sin(a) * far, y = Math.cos(a) * far, b = random() * 6.283, off = 6 + 9 * random();
    return { real: [x, y], made: [x + Math.cos(b) * off, y + Math.sin(b) * off], rank: ranks[i], radius: Math.max(.5, 1.6 - .25 * size), glow: Math.max(.24, 1.06 - .18 * size), hue: hue > .95 ? '#f2dcc2' : hue < .05 ? '#cddcf4' : '#e8ecee', beat: .5 + random(), phase: random() * 6.283 };
  });
  let dusk = 0, last = 0, blank = true;

  return ({ night, opening, turn, laid, show }, clock, unit, still) => {
    const out = night > .5 && opening === null, dt = Math.max(0, Math.min(.1, clock - last)); last = clock;
    dusk = still ? +out : Math.max(0, Math.min(1, dusk + (out ? dt / 3.2 : -dt / .5)));      // they come out one by one, once the brush has left
    if (!dusk) { if (!blank) ink.clearRect(0, 0, canvas.width, canvas.height); blank = true; return; }
    const ratio = Math.min(devicePixelRatio || 1, 2), wide = plate.clientWidth, high = plate.clientHeight, w = Math.round(wide * ratio), h = Math.round(high * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ink.setTransform(ratio, 0, 0, ratio, 0, 0); ink.clearRect(0, 0, wide, high); blank = false;
    const a = turn - clock * .0015, ca = Math.cos(a), sa = Math.sin(a), edge = Math.min(wide / 2, unit * 6.2), small = Math.min(1, .6 + unit / 300);
    stars.forEach(({ real, made, rank, radius, glow, hue, beat, phase }, i) => {
      const there = smooth(-.012, .012, laid - rank), lit = glow * smooth(0, .3, dusk * 1.3 - i / stars.length) * (1 - .35 * Math.max(0, Math.sin(clock * beat + phase)) ** 8);
      ink.fillStyle = hue;
      for (const [[x, y], share] of [[real, there], [made, (1 - there) * (1 - .75 * show)]]) {
        if (share < .01) continue;
        const px = wide / 2 + (POLE[0] + (x * ca + y * sa) * DEGREE) * unit, up = POLE[1] + (y * ca - x * sa) * DEGREE, py = high / 2 - up * unit;
        const seen = lit * share * smooth(-.35, -.05, up) * smooth(edge, edge * .86, Math.abs(px - wide / 2)) * smooth(0, 14, py);      // none in the lake, and none at the edges
        if (seen < .01) continue;
        ink.globalAlpha = seen; ink.beginPath(); ink.arc(px, py, radius * small, 0, 6.2832); ink.fill();
      }
    });
  };
};
