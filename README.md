# Rubik's Cube Solver

A Rubik's Cube you can play with in the browser. It opens scrambled. Press **Solve it** and watch it solve, one move at a time, with every move explained in words.

Live: https://cube.anmolraj.workers.dev

![The solver at work: a 3D cube on the left, the solution player on the right](docs/screenshot.png)

## What it does

- **3D cube** in plain CSS 3D. Drag it to look around (or focus it and use the arrow keys). The layers turn for real.
- **Turn it yourself** with the 18 move buttons, or the keys R L U D F B (Shift for the reverse turn). Scramble, Reset and Undo.
- **Short solutions**: easy cubes get the shortest possible solution (after only R, the answer is R'), and the page says so. Hard cubes get the best one found in about a second.
- **Solution player**: previous, play or pause, next, three speeds, and the move list with the current move and the two phases marked. Tap a move to jump to it.
- **How this cube was solved**: an open-up section with the real numbers of this solve, in simple words first, with a "Show the maths" switch for the numbers after every move.
- **Enter my own cube**: tap the colours on an unfolded cube, or use the camera (or photos) one side at a time. The centres are fixed, a counter shows how many of each colour are left, doubtful stickers are marked, and impossible cubes are explained in plain words.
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

**Two phases.** Solving uses [cubejs](https://github.com/ldez/cubejs) 1.3.2, a JavaScript version of Herbert Kociemba's two-phase method. Phase one turns the cube until every piece is the right way round and the middle-layer edges are in the middle layer. Phase two finishes it using only U, D and half turns of the other faces.

**Shortest solutions.** Plain cubejs stops at the first solution it finds, and each phase had to have at least one move, so a cube one turn from solved got 8 to 15 moves. [public/solver/solve.js](public/solver/solve.js) is changed from cubejs 1.3.2 (the note at its top lists the changes): both phases may now have 0 moves, nothing found within a length returns null instead of crashing, and the search counts positions and can stop at a deadline. [public/solver/search.js](public/solver/search.js) then searches like this:

1. try at most 0 moves, then 1, 2, 3 and so on, for about 0.3 seconds. The first solution found this way is a shortest one.
2. if that runs out of time, take a normal solution (at most 22 moves), then keep asking for one move less until 1 second has passed, and keep the best.

The page shows "Shortest possible" only when that is proven: step 1 found it, or one move less was searched completely and gave nothing. Otherwise it says "Best found in 1 second". Full scrambles now get about 20 moves, sometimes 22. The search only looks at the cube, never at how it was scrambled, so a cube entered by hand gets the same quality.

**How this cube was solved.** The worker also returns the numbers behind each solve: phase 1 brings corner twist (0 to 2186), edge flip (0 to 2047) and the places of the four middle-layer edges (0 to 494) to 0, which is 2187 × 2048 × 495 = 2,217,093,120 cases. Phase 2 then has 19,508,428,800 cubes left and places every corner and edge. The section shows these numbers after every move, the positions checked, the time and the lengths tried, and its rows are linked to the player. Phase 1 ends after the last move that is not U, D or a half turn.

**The camera.** "Use the camera" asks for the camera only after a click, prefers the back camera on phones, and guides one side at a time with a 3x3 grid over the video: green, red, blue and orange with white on top, then white with blue at the top, then yellow with green at the top. Laptop cameras are mirrored on screen only; colours are always read from the unmirrored picture. Each square's colour is the median of its middle part ([src/scan/color.js](src/scan/color.js)). After six sides every sticker is compared with the six centres in Lab colour space, and each colour gets exactly 9 stickers with the best total match, so no fixed colour values are needed. The result opens in the colour editor with doubtful stickers marked. If the cube is impossible and turning some scanned sides would make it possible in exactly one way, that fix is offered ([src/scan/fix.js](src/scan/fix.js)). Pictures stay in memory on the device, are never uploaded or saved, and the camera turns off when the scan is finished, closed, cancelled or the page is hidden. Without a camera, without permission or on an address that is not secure, photos and tapping still work. The live camera needs https or localhost.

**The solver runs in a worker.** cubejs needs a second or two to build its tables, so [public/solver/worker.js](public/solver/worker.js) does that after the first paint, and the page stays usable meanwhile. cube.js, solve.js and search.js are old-style scripts that break as ES modules, so the classic worker loads them with `importScripts`. cube.js and solve.js come from the npm package (with its LICENSE), solve.js with the changes above. They are not installed with npm: the package would pull in old dependencies with many audit warnings.

**Impossible cubes are caught first.** cubejs does not reject an impossible cube: it returns a wrong solution. So [src/cube/validate.js](src/cube/validate.js) checks, in this order: colour counts, centres, every corner and edge present exactly once, a twisted corner, a flipped edge, and two swapped pieces (parity). It says what is wrong in plain words. A solved cube is answered directly, because cubejs would return 14 needless moves. Every solution is then played on a copy of the cube and shown only if that copy ends up solved ([src/cube/solve.js](src/cube/solve.js)).

**Animation.** The 3D view draws 26 cubies. A turn rotates the 9 cubies of one layer with the Web Animations API. When it ends, the stickers take their new colours and the rotation is removed in the same frame. Moves wait in a queue, so fast key presses never get lost.

## Tests

`npm test` runs the Node test runner on [test/](test/):

- two scrambles give exactly the cubes the Python version gave
- all 18 moves agree with cubejs
- 100 random scrambles are solved, and each answer is checked by playing it
- every single move is undone in 1 move, a solved cube gives 0 moves, and scrambles of 2 to 8 moves never get a longer solution
- the numbers in "How this cube was solved" match the cube, and both phases together are the whole solution
- colours are read right from generated pictures in warm, cool and dark light, blurred, shiny, and with light that changes from side to side; a side scanned turned the wrong way is found
- a flipped edge, two swapped edges, a twisted corner and a wrong colour count are rejected with the right reason
- the real `worker.js` runs with an `importScripts` stand-in, the way a browser runs it
- the timer's average of 5 and its storage fallback

In Node, cube.js, solve.js and search.js run together in one `node:vm` context, as they would in the worker.

## From Python to the browser

The first version is [RubikCubeSolver](https://github.com/anmolrk/RubikCubeSolver), a Python desktop app made with tkinter. It had colour input for the faces, buttons for the moves, the kociemba library as solver, and a stopwatch tab. Its moves were written by hand as NumPy array operations, and its README warns that the moves, the colour mapping and the solver all have to agree on one orientation, or the solver gets a cube that looks valid and returns a wrong answer.

This version keeps those ideas and fixes what the desktop app could not do. It runs in any browser, shows the cube in 3D and plays the solution instead of printing it. The orientation rule lives in one place: moves are built from 3D positions, and tests compare them with cubejs and with results from the Python code. Impossible cubes are caught before the solver sees them.

## Deploy

The site is static. Cloudflare Workers serves `dist/` as set in [wrangler.jsonc](wrangler.jsonc): build command `npm run build`, deploy command `npx wrangler deploy`. No X-Frame-Options or frame-ancestors header is sent, so other sites (the portfolio's Lab) can frame it.

## Credits

- [cubejs](https://github.com/ldez/cubejs) by Petri Lehtinen and Ludovic Fernandez, MIT licence: [public/solver/LICENSE](public/solver/LICENSE). solve.js is changed, as noted at its top.
- Poppins and JetBrains Mono fonts, SIL Open Font License: [src/assets/fonts/](src/assets/fonts/)
