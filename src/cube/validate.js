// Checks that 54 letters describe a cube you could reach by turning a real one.
// cubejs does not check this: given an impossible cube it returns a wrong "solution".
// Returns { ok: true } or { ok: false, code, message } with the first problem found.

import { FACES, COLOR_NAME, FACE_NAME } from './model.js';

// Sticker indices of each corner and edge position, in the cubejs/kociemba order.
export const CORNERS = [
  ['URF', [8, 9, 20]], ['UFL', [6, 18, 38]], ['ULB', [0, 36, 47]], ['UBR', [2, 45, 11]],
  ['DFR', [29, 26, 15]], ['DLF', [27, 44, 24]], ['DBL', [33, 53, 42]], ['DRB', [35, 17, 51]],
];
export const EDGES = [
  ['UR', [5, 10]], ['UF', [7, 19]], ['UL', [3, 37]], ['UB', [1, 46]],
  ['DR', [32, 16]], ['DF', [28, 25]], ['DL', [30, 43]], ['DB', [34, 52]],
  ['FR', [23, 12]], ['FL', [21, 41]], ['BL', [50, 39]], ['BR', [48, 14]],
];
const CENTERS = [4, 13, 22, 31, 40, 49];

const colorList = (letters) => {
  const names = [...letters].map((l) => COLOR_NAME[l] || 'empty');
  return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};
const where = (name) => [...name].map((f) => FACE_NAME[f]).join(' ');
const pieceName = (name) => [...name].map((f) => COLOR_NAME[f]).join('-');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function fail(code, message) {
  return { ok: false, code, message };
}

function parity(perm) {
  let swaps = 0;
  const seen = new Array(perm.length).fill(false);
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let len = 0;
    for (let j = i; !seen[j]; j = perm[j]) { seen[j] = true; len++; }
    swaps += len - 1;
  }
  return swaps % 2;
}

/** Problems with the pieces themselves: unknown colour sets, or a piece missing or twice. */
function readPieces(cube, positions, homes, kind) {
  const found = [];
  const orient = [];
  for (const [pos, idx] of positions) {
    const cols = idx.map((i) => cube[i]);
    let piece = -1;
    let ori = 0;
    // turn the colours until the U/D colour (or, for middle edges, F/B) comes first
    for (let o = 0; o < cols.length && piece < 0; o++) {
      const turned = cols.slice(o).concat(cols.slice(0, o)).join('');
      piece = homes.indexOf(turned);
      ori = o;
    }
    if (piece < 0) {
      const sorted = (s) => [...s].sort().join('');
      const mirrored = homes.find((h) => sorted(h) === sorted(cols.join('')));
      if (mirrored) {
        return fail('piece', `The ${kind} at ${where(pos)} has ${colorList(cols)} in an order no real ${kind} has. Two of its stickers look swapped.`);
      }
      return fail('piece', `The ${kind} at ${where(pos)} has ${colorList(cols)}. No ${kind} of a real cube has these colours together.`);
    }
    found.push(piece);
    orient.push(ori);
  }
  const names = positions.map(([n]) => n);
  const twice = names.filter((_, p) => found.filter((f) => f === p).length > 1);
  const missing = names.filter((_, p) => !found.includes(p));
  if (twice.length || missing.length) {
    const a = twice.map((n) => `the ${pieceName(n)} ${kind}`).join(' and ');
    const b = missing.map((n) => `the ${pieceName(n)} ${kind}`).join(' and ');
    const verb = (list, one, many) => (list.length === 1 ? one : many);
    const text = `${a} ${verb(twice, 'appears', 'appear')} twice, and ${b} ${verb(missing, 'is', 'are')} missing. Every ${kind} must be there exactly once.`;
    return fail('piece', text[0].toUpperCase() + text.slice(1));
  }
  return { ok: true, perm: found, orient };
}

export function validateCube(cube) {
  if (typeof cube !== 'string' || cube.length !== 54) {
    return fail('format', 'A cube needs exactly 54 stickers.');
  }
  const empty = [...cube].filter((l) => !FACES.includes(l)).length;
  if (empty) {
    return fail('empty', `${plural(empty, 'sticker')} ${empty === 1 ? 'is' : 'are'} still empty. Give every sticker a colour.`);
  }

  const counts = Object.fromEntries(FACES.map((f) => [f, 0]));
  for (const l of cube) counts[l]++;
  const off = FACES.filter((f) => counts[f] !== 9);
  if (off.length) {
    const list = off.map((f) => `${counts[f]} ${COLOR_NAME[f]}`).join(', ');
    return fail('count', `Each colour must appear exactly 9 times, but there are ${list}.`);
  }

  const badCentre = CENTERS.findIndex((i, n) => cube[i] !== FACES[n]);
  if (badCentre >= 0) {
    const f = FACES[badCentre];
    return fail('centre', `The ${FACE_NAME[f]} centre must be ${COLOR_NAME[f]}. Hold the cube with green facing you and white on top.`);
  }

  const corners = readPieces(cube, CORNERS, CORNERS.map(([n]) => n), 'corner');
  if (!corners.ok) return corners;
  const edges = readPieces(cube, EDGES, EDGES.map(([n]) => n), 'edge');
  if (!edges.ok) return edges;

  if (corners.orient.reduce((a, b) => a + b, 0) % 3) {
    return fail('twist', 'One corner is twisted in place. Turning the faces can never do that, so this cube cannot be solved. Twist one corner a third of a turn and check again.');
  }
  if (edges.orient.reduce((a, b) => a + b, 0) % 2) {
    return fail('flip', 'One edge is flipped over. Turning the faces can never flip a single edge, so this cube cannot be solved. Check the edge stickers, or flip one edge back.');
  }
  if (parity(corners.perm) !== parity(edges.perm)) {
    return fail('parity', 'Two pieces are swapped. Turning the faces can never swap just two pieces, so this cube cannot be solved. Look for two edges or two corners that have traded places.');
  }
  return { ok: true };
}
