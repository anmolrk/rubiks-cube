// The cube as 54 letters, faces in the order U R F D L B (9 each, read left to right,
// top to bottom, as you look at that face). Each letter names the face whose centre has
// that colour: white=U, red=R, green=F, yellow=D, orange=L, blue=B.
// Held with green facing you and white on top. This is the format cubejs and kociemba use.

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const SOLVED = FACES.map((f) => f.repeat(9)).join('');

export const COLOR_NAME = { U: 'white', R: 'red', F: 'green', D: 'yellow', L: 'orange', B: 'blue' };
export const FACE_NAME = { U: 'top', R: 'right', F: 'front', D: 'bottom', L: 'left', B: 'back' };

// Outward normal of each face, in a right-handed frame: x to the right, y up, z towards you.
export const NORMAL = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};

// Where sticker (row r, column c) of each face sits on the cube.
const PLACE = {
  U: (r, c) => [c - 1, 1, r - 1],
  R: (r, c) => [1, 1 - r, 1 - c],
  F: (r, c) => [c - 1, 1 - r, 1],
  D: (r, c) => [c - 1, -1, 1 - r],
  L: (r, c) => [-1, 1 - r, c - 1],
  B: (r, c) => [1 - c, 1 - r, -1],
};

// STICKERS[i] = { face, row, col, pos: [x,y,z], normal: [x,y,z] } for facelet i.
export const STICKERS = [];
FACES.forEach((face) => {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      STICKERS.push({ face, row: r, col: c, pos: PLACE[face](r, c), normal: NORMAL[face] });
    }
  }
});

const key = (pos, normal) => pos.join(',') + '|' + normal.join(',');
const INDEX = new Map(STICKERS.map((s, i) => [key(s.pos, s.normal), i]));

// A quarter turn clockwise, as seen looking at the face: -90 degrees about its normal.
function rotateQuarter(v, axis) {
  const [x, y, z] = v;
  if (axis[0]) return axis[0] > 0 ? [x, z, -y] : [x, -z, y];
  if (axis[1]) return axis[1] > 0 ? [-z, y, x] : [z, y, -x];
  return axis[2] > 0 ? [y, -x, z] : [-y, x, z];
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// PERM[move][dest] = source index: after the move, sticker dest holds what source held.
const QUARTER = {};
for (const face of FACES) {
  const n = NORMAL[face];
  const perm = STICKERS.map((_, i) => i);
  STICKERS.forEach((s, src) => {
    if (dot(s.pos, n) !== 1) return; // not in this layer
    const dest = INDEX.get(key(rotateQuarter(s.pos, n), rotateQuarter(s.normal, n)));
    perm[dest] = src;
  });
  QUARTER[face] = perm;
}

const compose = (p, q) => q.map((i) => p[i]); // p first, then q

export const PERM = {};
for (const face of FACES) {
  const q = QUARTER[face];
  PERM[face] = q;
  PERM[face + '2'] = compose(q, q);
  PERM[face + "'"] = compose(compose(q, q), q);
}

export const MOVES = FACES.flatMap((f) => [f, f + "'", f + '2']);

export function isMove(m) {
  return Object.prototype.hasOwnProperty.call(PERM, m);
}

/** Split "R U2 F'" into ['R', 'U2', "F'"]. Accepts ’ and 2' as well. Throws on anything else. */
export function parseMoves(text) {
  if (Array.isArray(text)) return text;
  return String(text)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((m) => {
      const t = m.replace(/[’‘`]/g, "'").replace(/^([URFDLB])2'$/, '$12');
      if (!isMove(t)) throw new Error(`"${m}" is not a move`);
      return t;
    });
}

export function applyMove(cube, move) {
  const p = PERM[move];
  if (!p) throw new Error(`"${move}" is not a move`);
  let out = '';
  for (let i = 0; i < 54; i++) out += cube[p[i]];
  return out;
}

export function applyMoves(cube, moves) {
  return parseMoves(moves).reduce(applyMove, cube);
}

export function inverseMove(m) {
  if (m.endsWith('2')) return m;
  return m.endsWith("'") ? m[0] : m + "'";
}

export function invertMoves(moves) {
  return parseMoves(moves).slice().reverse().map(inverseMove);
}

export function isSolved(cube) {
  return cube === SOLVED;
}

const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

/** A random scramble: no face twice in a row, and no U D U style runs on one axis. */
export function randomScramble(length = 22, random = Math.random) {
  const out = [];
  while (out.length < length) {
    const face = FACES[Math.floor(random() * 6)];
    const last = out[out.length - 1]?.[0];
    const before = out[out.length - 2]?.[0];
    if (face === last) continue;
    if (face === before && last === OPPOSITE[face]) continue;
    out.push(face + ['', "'", '2'][Math.floor(random() * 3)]);
  }
  return out;
}
