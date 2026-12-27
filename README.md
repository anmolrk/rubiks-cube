# Rubik's Cube Solver

A Rubik's Cube you can play with in the browser. It opens scrambled. Press **Solve it** and watch it solve, one move at a time, with every move explained in words.

Live: https://cube.anmolraj.workers.dev

![The solver at work: a 3D cube on the left, the solution player on the right](docs/screenshot.png)

## What it does

- **3D cube** in plain CSS 3D. Drag it to look around (or focus it and use the arrow keys). The layers turn for real.
- **Turn it yourself** with the 18 move buttons, or the keys R L U D F B (Shift for the reverse turn). Scramble, Reset and Undo.
- **Quick answer, then the shortest**: "Solve it" shows a first solution in a few milliseconds. Then a live search keeps going in several workers: the move count drops when a shorter solution turns up, short lengths are ruled out one by one, and when the two meet the page says "Shortest possible". After only R, the answer is R', proven at once.
- **Solution player**: previous, play or pause, next, three speeds, and the move list with the current move and the two phases marked. Tap a move to jump to it.
- **How this cube was solved**: an open-up section with the real numbers of this solve and a timeline of its search, in simple words first, with a "Show the maths" switch for the numbers after every move.
- **Enter my own cube**: tap the colours on an unfolded cube, or use the camera (or photos) one side at a time. The centres are fixed, a counter shows how many of each colour are left, doubtful stickers are marked, and impossible cubes are explained in plain words.
- **Timer** for real solves: tap the clock, or press space while the timer is in view (elsewhere on the page, space plays or pauses the solution, and while the timer runs the turning keys are ignored). It keeps your last solves and the average of 5 (without the best and the worst). Times are saved in localStorage, and the timer still works if storage is blocked.
- **Letters on stickers** (W R G Y O B), for anyone who finds the colours hard to tell apart.
- Works from 360px wide, with touch, keyboard and screen readers. With reduced motion turned on, nothing animates.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173
npm test          # Node tests, a few seconds
npm run test:e2e  # browser tests in Chrome and WebKit, about 5 minutes
npm run build     # production build in dist/
npm run preview   # serve dist/ locally
```

Needs Node 20.19 or newer (for Vite). The only runtime dependencies are React and React DOM. The browser tests use Playwright (a dev dependency) with the installed Google Chrome and Playwright's WebKit (`npx playwright install webkit` once).

### Theme and embedding

The page reads its look from the address, so the portfolio's Lab can show it in its own palette:

```
https://cube.anmolraj.workers.dev/#theme=dark&bg=ocean&embed=1
```

- `theme`: `light` or `dark`. Without it, the system setting is used.
- `bg`: `warm` (default), `green`, `ocean` or `dusk`, the four portfolio palettes.
- `embed=1` hides the page's own header (with "← Lab" and "by Anmol Raj") and its footer (the portfolio's footer).

Other values are ignored. All colours live in [src/styles/colors.css](src/styles/colors.css).

## How it works

**The cube as 54 letters.** Each sticker is written as the letter of the face whose centre has its colour: U (white, up), R (red, right), F (green, front), D (yellow, down), L (orange, left), B (blue, back). The faces go in the order U R F D L B, nine letters each. The cube is held with green in front and white on top. [src/cube/model.js](src/cube/model.js) places every sticker in 3D and builds the 18 moves by rotating those positions, so the moves on screen and the moves in the maths are the same thing.

**Two phases.** Solving uses [cubejs](https://github.com/ldez/cubejs) 1.3.2, a JavaScript version of Herbert Kociemba's two-phase method. Phase one turns the cube until every piece is the right way round and the middle-layer edges are in the middle layer. Phase two finishes it using only U, D and half turns of the other faces.

**Quick answer, then the shortest.** Two searches close in on the shortest solution from both sides ([public/solver/engine.js](public/solver/engine.js)):

- `shorter` lowers the best length (the upper limit). It is the two-phase search, run on 6 views of the cube: held 3 ways, and the same 3 for the inverse cube. Finding nothing proves nothing.
- `prove` raises the length that is ruled out (the lower limit). It goes through every sequence of exactly n moves and cuts a branch only when a table proves it is too far away, seen from 3 sides.

The solver worker builds the tables once (about 6 MB) and hands them to the page. For each solve it returns the 6 views and a first solution: `shorter` with phase 1 depth 0, 1, 2 and so on, stopping at the first hit ([public/solver/search.js](public/solver/search.js)). The page then shares the work between a pool of workers ([src/solver/pool.js](src/solver/pool.js), [public/solver/finder-worker.js](public/solver/finder-worker.js)): `navigator.hardwareConcurrency` minus 1, at least 1 and at most 8, on phones at most 3. The pool is made once, after the solver is ready.

The search runs for 10 seconds, then stops; "Keep searching" continues from the same point for 30 seconds more each time. It ends when the cube changes or the solution is cleared, stops when the editor opens, and pauses while the tab is hidden ([src/useSearch.js](src/useSearch.js)). A solution proven within a moment plays at once; otherwise the player waits for the end of the search or for Play, and Play always takes the best solution of that moment. A shorter solution found during playback does not change the running one: the page offers "18 moves found. Use it", which starts again from the scrambled cube. Every new solution is played on a copy of the cube before it is shown, and "Shortest possible" appears only with the proof. If the pool fails, the first solution still works and the page says the longer search is not available.

On an 18-core Mac (8 workers) a full scramble gets about 20 or 21 moves at once, 18 or 19 within 10 seconds, with every length up to 14 ruled out after about 2 seconds. Each further length is about 13 times more work, so the full proof for a fully scrambled cube usually takes hours.

[public/solver/solve.js](public/solver/solve.js) still has the changes to cubejs 1.3.2 listed at its top (both phases may have 0 moves, nothing found returns null, a deadline). The page no longer calls it for solving, but they are kept and tested.

**How this cube was solved.** The worker also returns the numbers behind each solve: phase 1 brings corner twist (0 to 2186), edge flip (0 to 2047) and the places of the four middle-layer edges (0 to 494) to 0, which is 2187 × 2048 × 495 = 2,217,093,120 cases. Phase 2 then has 19,508,428,800 cubes left and places every corner and edge. The section shows these numbers after every move and a timeline of the live search ("0.00 s first solution, 21 moves", "0.2 s ruled out: 13 moves or fewer"), follows the solution on screen when a shorter one replaces it, and its rows are linked to the player. Phase 1 ends after the last move that is not U, D or a half turn.

**The camera.** "Use the camera" asks for the camera only after a click, prefers the back camera on phones, and guides one side at a time with a 3x3 grid over the video: green, red, blue and orange with white on top, then white with blue at the top, then yellow with green at the top. Laptop cameras are mirrored on screen only; colours are always read from the unmirrored picture. Each square's colour is the median of its middle part ([src/scan/color.js](src/scan/color.js)). After six sides every sticker is compared with the six centres in Lab colour space, and each colour gets exactly 9 stickers with the best total match, so no fixed colour values are needed. The result opens in the colour editor with doubtful stickers marked. If the cube is impossible and turning some scanned sides would make it possible in exactly one way, that fix is offered ([src/scan/fix.js](src/scan/fix.js)). Pictures stay in memory on the device, are never uploaded or saved, and the camera turns off when the scan is finished, closed, cancelled or the page is hidden. Without a camera, without permission or on an address that is not secure, photos and tapping still work. The live camera needs https or localhost.

**The solver runs in a worker.** cubejs needs a second or two to build its tables, so [public/solver/worker.js](public/solver/worker.js) does that after the first paint, and the page stays usable meanwhile. cube.js, solve.js, engine.js and search.js are old-style scripts that break as ES modules, so the classic worker loads them with `importScripts`. cube.js and solve.js come from the npm package (with its LICENSE), solve.js with the changes above. They are not installed with npm: the package would pull in old dependencies with many audit warnings.

**Impossible cubes are caught first.** cubejs does not reject an impossible cube: it returns a wrong solution. So [src/cube/validate.js](src/cube/validate.js) checks, in this order: colour counts, centres, every corner and edge present exactly once, a twisted corner, a flipped edge, and two swapped pieces (parity). It says what is wrong in plain words. A solved cube is answered directly, because cubejs would return 14 needless moves. Every solution is then played on a copy of the cube and shown only if that copy ends up solved ([src/cube/solve.js](src/cube/solve.js)).

**Animation.** The 3D view draws 26 cubies. A turn rotates the 9 cubies of one layer with the Web Animations API. When it ends, the stickers take their new colours and the rotation is removed in the same frame. Moves wait in a queue, so fast key presses never get lost.

## Tests

`npm test` runs the Node test runner on [test/](test/):

- two scrambles give exactly the cubes the Python version gave
- all 18 moves agree with cubejs
- 300 random cubes are solved in 22 moves or fewer, and each answer is checked by playing it
- `shorter` and `prove` both give the exact length for all 3,240 cubes up to 3 moves from solved; `prove` over all 243 starts gives the same answer as with no start
- the pool with fake workers proves every one of those 3,501 cubes at exactly its length; the best length never rises, the ruled-out length never falls, "proven" only when they meet, an old search never changes a new one, stop and continue keep the progress, and a crashing worker is reported
- the numbers in "How this cube was solved" match the cube, and both phases together are the whole solution
- colours are read right from generated pictures in warm, cool and dark light, blurred, shiny, and with light that changes from side to side; a side scanned turned the wrong way is found
- a flipped edge, two swapped edges, a twisted corner, a wrong colour count, wrong centres, a piece twice, empty stickers, a wrong length and a wrong type are rejected with the right reason; 300 random legal cubes are accepted
- "proven" is only shown when the solution on screen has the proven length
- the real `worker.js` runs with an `importScripts` stand-in, the way a browser runs it
- the timer: average of 5 (equal times, exactly 5, more than 5, over a minute), blocked or full storage, two tabs, and damaged saved times (24 hours or more are dropped)

In Node, cube.js, solve.js, engine.js and search.js run together in one `node:vm` context, as they would in the worker.

`npm run test:e2e` builds the site, serves it with `vite preview` and runs [e2e/](e2e/) with Playwright. Every test gets a fresh browser profile, so saved solve times are never touched. It covers:

- the space bar (it plays or pauses the solution, and starts the timer only when the timer is in view), the turning keys while timing, the headline, the focus frame and 44px move buttons at 320px
- all 18 moves, Shift, fast clicking, Undo, and Scramble, a turn, Undo or Reset during a scramble, a solve, playback and the live search
- the player, the editor with every error message, the camera (with a canvas as the camera: a full scan, photos, refused, missing and busy cameras, and the camera always off afterwards)
- the live search: R gives R' proven at once, Stop and Keep searching, a hidden tab pausing and continuing it, a shorter solution offered during playback, a crashing search worker, and no extra workers after 20 solves
- the solver worker failing to load, hanging, crashing, or answering for a cube that has changed
- 320 to 1728px wide, a phone held sideways, 200% zoom, both themes with all four palettes, `#embed=1`, wrong address values, reduced motion, keyboard only, screen reader names, and the page inside a sandboxed iframe on another address ([e2e/host.js](e2e/host.js))
- speed in Chrome: start-up time, frame times with the CPU slowed down 4 times during the search, memory and workers after 50 solves

Playwright's Firefox does not start on macOS 27 yet; `E2E_FIREFOX=1 npm run test:e2e` adds it elsewhere.

## From Python to the browser

The first version is [RubikCubeSolver](https://github.com/anmolrk/RubikCubeSolver), a Python desktop app made with tkinter. It had colour input for the faces, buttons for the moves, the kociemba library as solver, and a stopwatch tab. Its moves were written by hand as NumPy array operations, and its README warns that the moves, the colour mapping and the solver all have to agree on one orientation, or the solver gets a cube that looks valid and returns a wrong answer.

This version keeps those ideas and fixes what the desktop app could not do. It runs in any browser, shows the cube in 3D and plays the solution instead of printing it. The orientation rule lives in one place: moves are built from 3D positions, and tests compare them with cubejs and with results from the Python code. Impossible cubes are caught before the solver sees them.

## Deploy

The site is static. Cloudflare Workers serves `dist/` as set in [wrangler.jsonc](wrangler.jsonc): build command `npm run build`, deploy command `npx wrangler deploy`. No X-Frame-Options or frame-ancestors header is sent, so other sites (the portfolio's Lab) can frame it.

## Credits

- [cubejs](https://github.com/ldez/cubejs) by Petri Lehtinen and Ludovic Fernandez, MIT licence: [public/solver/LICENSE](public/solver/LICENSE). solve.js is changed, as noted at its top.
- Poppins and JetBrains Mono fonts, SIL Open Font License: [src/assets/fonts/](src/assets/fonts/)
