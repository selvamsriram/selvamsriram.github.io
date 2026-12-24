# The islet and the figures

The painting on the homepage shows a result from PANORAMA: how much of a passage a language model can
recite after seeing it 1, 5, 10 or 25 times. A model never leaves a blank, so the painting doesn't either.
What isn't recalled is made up.

`islet.cpp` models the same place twice. One is the original. The other has the same rock but different
firs and stones, and something in the lake that was never there. Each world is covered in brush strokes,
about 130,000 in all.

**What fills the gaps.** The page offers three fillings: three small fish (the default), a boat, or nothing,
which leaves bare paper. All of them come from one file. Every invented stroke is tagged `ALWAYS`,
`WITH_FISH` or `WITH_BOAT` in `islet.cpp`, and `fill()` in `assets/islet.js` picks between them. The fish
are stored around their own middle, eight times life size, and the shader makes them swim. To add another
filling, give it a tag, a radio button in `index.html` and its captions in `assets/home.js`.

```sh
clang++ -O3 -ffast-math -march=native -std=c++17 -o islet islet.cpp
./islet islet.raw && gzip -9 -n -c islet.raw > ../../assets/islet.bin
node ../stamp.mjs    # new URLs for whatever changed in assets/, so no browser shows an old copy
```

**What is recalled.** Every stroke of the original has a `rank`, from 0 to 1. Recalling 51.2% shows the
original's strokes ranked below .512. An invented stroke disappears when the original reaches the same
spot. Ranks follow visible painted area, not the number of strokes, so 51.2% looks like 51.2%. Seen from
the front, the four stops measure 9.0, 35.4, 39.6 and 51.2% of the painted pixels. After changing the
scene, count them again and update `counted()`: render with `reveal` off and on, and the pixels that don't
change are the original's. No tree, stone or boat is ever half there at a stop.

**How the page opens.** The browser does it, and nothing in the file is about it. The finished picture is drawn
out of sight, and one wide brush zigzags down the paper without lifting: first come its colours, dragged
along the stroke, then everything in it as the paint settles. The corners are the `ZIGZAG` table in
`assets/islet.js`.

`score` in `islet.cpp` isn't in the file either. It only fixes the order strokes are handled in, and with it
which random number each one gets, so changing a score reshuffles the invented picture.

**The file.** Records are grouped by kind, sorted by place and stored one field at a time, which is what
makes them compress well. Fir sprays, grass tufts and leaf clusters are stored once, and `assets/islet.js`
grows the small strokes from them. The count in `kids()` has to match `kidsOf()` there. The four stops are
in `STOPS` in both files, and in `assets/home.js`. They come from PANORAMA, table 1 (overall soft match).

`core.h` holds the vector maths, the noise and the stone shapes. `assets/islet-day.webp` and
`islet-night.webp` are stills at 51.2%, for browsers without WebGL2 or scripts. Re-export them, and
`assets/img/og.jpg`, after changing the scene.

`figures.py` holds the numbers behind the research figures and prints the SVG in `index.html`:

```sh
python3 figures.py citechoice   # or search, matrix, profile, panorama
```
