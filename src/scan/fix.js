// When a scanned cube is impossible, a side may simply have been held turned.
// Try every way of turning the six scanned sides (4^6 = 4096, centres stay put) and
// offer the fix only if exactly one different cube comes out possible.

import { FACES } from '../cube/model.js';
import { validateCube } from '../cube/validate.js';

/** Turn one 3x3 side (9 letters) a quarter turn clockwise, `times` times. */
export function turnSide(nine, times = 1) {
  let s = nine;
  for (let t = 0; t < ((times % 4) + 4) % 4; t++) {
    let out = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out += s[(2 - c) * 3 + r];
    s = out;
  }
  return s;
}

/** { cube, turns: { U: 1, ... } } if exactly one way of turning sides makes it possible. */
export function findSideTurnFix(cube) {
  if (validateCube(cube).ok) return null;
  const sides = FACES.map((_, k) => cube.slice(k * 9, k * 9 + 9));
  const found = new Map();
  for (let code = 1; code < 4096; code++) {
    let next = '';
    const turns = {};
    for (let k = 0; k < 6; k++) {
      const t = (code >> (2 * k)) & 3;
      if (t) turns[FACES[k]] = t;
      next += turnSide(sides[k], t);
    }
    if (next === cube || found.has(next)) continue;
    if (validateCube(next).ok) {
      found.set(next, turns);
      if (found.size > 1) return null;
    }
  }
  if (found.size !== 1) return null;
  const [[fixed, turns]] = [...found];
  return { cube: fixed, turns };
}
