# The islet and the figures

`islet.cpp` models the scene and lays about 33,000 brush strokes on its surfaces. Each stroke is 20 bytes:
position, surface direction, stroke direction, colour, size, and the sunlight it gets from eight sides.
`assets/islet.js` draws them. `core.h` holds the vector maths, the noise and the stone shapes.

```sh
clang++ -O3 -ffast-math -march=native -std=c++17 -o islet islet.cpp
./islet ../../assets/islet.bin
```

Strokes are saved in the order they are painted, by `score`: broad washes first, then outwards from the
tallest fir (`F0`). "Paint 51.2%" draws the first 51.2% of the file. The shares are the overall soft match
rates in PANORAMA, table 1, and live in `assets/home.js`.

`assets/islet-day.webp` and `islet-night.webp` are stills at 51.2%, for browsers without WebGL2 or scripts.
Re-export them after changing the scene.

`figures.py` holds the numbers behind the research figures and prints the SVG in `index.html`:

```sh
python3 figures.py citechoice   # or search, matrix, profile, panorama
```
