# The islet and the figures

The painting on the homepage shows a result from PANORAMA: how much of a passage a language model can
recite after seeing it 1, 5, 10 or 25 times. A model never leaves a blank, so the painting doesn't either.
What isn't recalled is made up.

`islet.cpp` models the same place twice. One is the original. The other has the same rock but different
firs and stones, and something in the lake that was never there. Each world is covered in brush strokes,
about 130,000 in all.

**The fish.** There were never any. They are stored around their own middle, eight times life size, and the
shader makes them swim.

**The rock.** It should read as one stone, not as tiles. So neighbouring strokes take their light from the
broad shape beneath them, run along an edge and never across it, and end where the stone does. The first
`MASSES` stones make up the islet, and it should slope into the lake at both ends. The rest lie loose around
it. A loose stone has to be in the list of moments in `main()`, or it is never drawn. `world()`
sets the dice (`state`) again after the rock, before the bushes, before the grass and before the lake, so
one of them can change without moving the others.

```sh
clang++ -O3 -ffast-math -march=native -std=c++17 -o islet islet.cpp
./islet islet.raw && gzip -9 -n -c islet.raw > ../../assets/islet.bin
node ../stamp.mjs    # new URLs for whatever changed in assets/, so no browser shows an old copy
```

**What is recalled.** Every stroke of the original has a `rank`, from 0 to 1. Recalling 51.2% shows the
original's strokes ranked below .512. An invented stroke disappears when the original reaches the same
spot. Ranks follow visible painted area, not the number of strokes, so 51.2% looks like 51.2%. Seen from
the front, the four stops measure 8.8, 35.3, 39.2 and 51.3% of the painted pixels. After changing the
scene, count them again and update `counted()`: render with `reveal` off and on, and the pixels that don't
change are the original's. No tree or stone is ever half there at a stop, and the lake is recalled a little
after the islet (`LAKE`), so that at 51.2% the line falls in the water.

**How the page opens.** The browser does it, and nothing in the file is about it. The finished picture is drawn
out of sight, and one wide brush paints it on, zigzagging down the paper without lifting. `drag()` in
`assets/islet.js` moves a hand along the `ZIGZAG` table and pulls 72 clumps of hair behind it, each on its own
length, so they bend, lag and flip over at the turns. `SWIPE_FS` lays paint where the tips have been: how wet,
which way, how thick. `WIPE_FS` gives it the picture's colours, dragged along the stroke and carried on over
bare paper, and lights its ridges. As each hair's paint dries, the picture comes through.
Each hair also feels for the picture beneath it, a little early or late, and leaves no paint where the paper
stays white. So the `ZIGZAG` turns sit near the picture's outline. Move them if the outline changes.

`score` in `islet.cpp` isn't in the file either. It only fixes the order strokes are handled in, and with it
which random number each one gets, so changing a score reshuffles the invented picture.

**The night sky.** Dark mode has stars, drawn by `assets/stars.js` on a canvas of its own behind the painting.
They are the real ones around Polaris, down to magnitude 4.5, from the Yale Bright Star Catalogue (`bsc5p` at
NASA's HEASARC). They follow the painting's rule: at 51.2%, that share of the stars is where it should be and
the rest are made up. The original has the Big Dipper on the left and Cassiopeia on the right. They come out
brightest first once the brush has left, and dragging the islet turns the sky around Polaris.

**The ripple.** Click or tap the lake and a ring of 120 strokes spreads from there, bending the reflections it
crosses, while the fish dash off and then drift home. Up to four rings at once. Dragging still turns the islet.

**The file.** Records are grouped by kind, sorted by place and stored one field at a time, which is what
makes them compress well. Fir sprays, grass tufts and leaf clusters are stored once, and `assets/islet.js`
grows the small strokes from them. The count in `kids()` has to match `kidsOf()` there. The four stops are
in `STOPS` in both files, and in `assets/home.js`. They come from PANORAMA, table 1 (overall soft match).

`core.h` holds the vector maths, the noise and the stone shapes. `assets/islet-day.webp` and
`islet-night.webp` are stills at 51.2%, for browsers without WebGL2 or scripts. Re-export them, and
`assets/img/og.jpg`, after changing the scene.

`figures.py` holds the numbers behind the research figures and prints the SVG in `index.html`:

```sh
python3 figures.py citechoice   # or hunch, search, matrix, profile, panorama
```
