# Rubik's Cube Solver

A Rubik's Cube you can play with in the browser. It opens scrambled. Press **Solve it** and watch it solve, one move at a time, with every move explained in words.

Live: https://cube.anmolraj.workers.dev

![The solver at work: a 3D cube on the left, the solution player on the right](docs/screenshot.png)

## What it does

- **3D cube** in plain CSS 3D. Drag it to look around (or focus it and use the arrow keys). The layers turn for real.
- **Turn it yourself** with the 18 move buttons, or the keys R L U D F B (Shift for the reverse turn). Scramble, Reset and Undo.
- **Solution player**: previous, play or pause, next, three speeds, and the move list with the current move marked. Tap a move to jump to it.
- **Enter my own cube**: paint an unfolded cube with a colour palette. The centres are fixed, a counter shows how many of each colour are left, and impossible cubes are explained in plain words.
- **Timer** for real solves: tap the clock or press space. It keeps your last solves and the average of 5 (without the best and the worst). Times are saved in localStorage, and the timer still works if storage is blocked.
- **Letters on stickers** (W R G Y O B), for anyone who finds the colours hard to tell apart.
- Works from 360px wide, with touch, keyboard and screen readers. With reduced motion turned on, nothing animates.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # Node tests, a few seconds
npm run build     # production build in dist/
npm run preview   # serve dist/ locally
```

Needs Node 20.19 or newer (for Vite). The only runtime dependencies are React and React DOM.

### Theme and embedding

The page reads its look from the address, so the portfolio's Lab can show it in its own palette:

```
https://cube.anmolraj.workers.dev/#theme=dark&bg=ocean&embed=1
```

- `theme`: `light` or `dark`. Without it, the system setting is used.
- `bg`: `warm` (default), `green`, `ocean` or `dusk`, the four portfolio palettes.
- `embed=1` hides the page's own header.

Other values are ignored. All colours live in [src/styles/colors.css](src/styles/colors.css).

## How it works

**The cube as 54 letters.** Each sticker is written as the letter of the face whose centre has its colour: U (white, up), R (red, right), F (green, front), D (yellow, down), L (orange, left), B (blue, back). The faces go in the order U R F D L B, nine letters each. The cube is held with green in front and white on top. [src/cube/model.js](src/cube/model.js) places every sticker in 3D and builds the 18 moves by rotating those positions, so the moves on screen and the moves in the maths are the same thing.

**Two phases.** Solving uses [cubejs](https://github.com/ldez/cubejs) 1.3.2, a JavaScript version of Herbert Kociemba's two-phase method. Phase one turns the cube until every piece is the right way round and the middle-layer edges are in the middle layer. Phase two finishes it using only U, D and half turns of the other faces. Solutions are usually about 20 moves, often 21 or 22.

**The solver runs in a worker.** cubejs needs a second or two to build its tables, so [public/solver/worker.js](public/solver/worker.js) does that after the first paint, and the page stays usable meanwhile. cube.js and solve.js are old-style scripts that break as ES modules, so the classic worker loads them with `importScripts`. They are copied as they are from the npm package (with its LICENSE), not installed with npm: the package would pull in old dependencies with many audit warnings.

**Impossible cubes are caught first.** cubejs does not reject an impossible cube: it returns a wrong solution. So [src/cube/validate.js](src/cube/validate.js) checks, in this order: colour counts, centres, every corner and edge present exactly once, a twisted corner, a flipped edge, and two swapped pieces (parity). It says what is wrong in plain words. A solved cube is answered directly, because cubejs would return 14 needless moves. Every solution is then played on a copy of the cube and shown only if that copy ends up solved ([src/cube/solve.js](src/cube/solve.js)).

**Animation.** The 3D view draws 26 cubies. A turn rotates the 9 cubies of one layer with the Web Animations API. When it ends, the stickers take their new colours and the rotation is removed in the same frame. Moves wait in a queue, so fast key presses never get lost.

## Tests

`npm test` runs the Node test runner on [test/](test/):

- two scrambles give exactly the cubes the Python version gave
- all 18 moves agree with cubejs
- 100 random scrambles are solved, and each answer is checked by playing it
- a flipped edge, two swapped edges, a twisted corner and a wrong colour count are rejected with the right reason
- the real `worker.js` runs with an `importScripts` stand-in, the way a browser runs it
- the timer's average of 5 and its storage fallback

In Node, cube.js and solve.js run together in one `node:vm` context, as they would in the worker.

## From Python to the browser

The first version is [RubikCubeSolver](https://github.com/anmolrk/RubikCubeSolver), a Python desktop app made with tkinter. It had colour input for the faces, buttons for the moves, the kociemba library as solver, and a stopwatch tab. Its moves were written by hand as NumPy array operations, and its README warns that the moves, the colour mapping and the solver all have to agree on one orientation, or the solver gets a cube that looks valid and returns a wrong answer.

This version keeps those ideas and fixes what the desktop app could not do. It runs in any browser, shows the cube in 3D and plays the solution instead of printing it. The orientation rule lives in one place: moves are built from 3D positions, and tests compare them with cubejs and with results from the Python code. Impossible cubes are caught before the solver sees them.

## Deploy

The site is static. Cloudflare Workers serves `dist/` as set in [wrangler.jsonc](wrangler.jsonc): build command `npm run build`, deploy command `npx wrangler deploy`. No X-Frame-Options or frame-ancestors header is sent, so other sites (the portfolio's Lab) can frame it.

## Credits

- [cubejs](https://github.com/ldez/cubejs) by Petri Lehtinen and Ludovic Fernandez, MIT licence: [public/solver/LICENSE](public/solver/LICENSE)
- Poppins and JetBrains Mono fonts, SIL Open Font License: [src/assets/fonts/](src/assets/fonts/)
