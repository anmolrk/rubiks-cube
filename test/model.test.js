import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLVED, MOVES, applyMove, applyMoves, invertMoves, isSolved, parseMoves, randomScramble,
} from '../src/cube/model.js';
import { loadCubejs } from './load-cubejs.js';

// Expected cubes come from the first version, the Python app.
const FROM_PYTHON = [
  ["F U U' D D2 U2 D2 R2 R' D D2 R R2 L2 R U2 U' L' D F' R R R B2 R",
    'BDUBULUFUBFFFRLRBBLRRUFDLUFURDDDULDRLLBRLFDBFRRDUBBDLF'],
  ["R2 R' L2 R F2 L' U2 D2 B2 L' B' L' L' U2 D' R L2 B2 D B D' D F' F2 L2",
    'UDFUUBURFLLRRRFDLFLUULFDDLLFDBDDFDRLBBBBLUBBRUFRUBRDFR'],
];

for (const [scramble, expected] of FROM_PYTHON) {
  test(`scramble gives the Python result: ${scramble.slice(0, 24)}...`, () => {
    assert.equal(applyMoves(SOLVED, scramble), expected);
  });
}

test('all 18 moves match cubejs', () => {
  const Cube = loadCubejs();
  let state = applyMoves(SOLVED, randomScramble(30));
  for (const m of MOVES) {
    const c = Cube.fromString(state);
    c.move(m);
    assert.equal(applyMove(state, m), c.asString(), m);
  }
});

test('a move then its inverse gives the start back', () => {
  const s = randomScramble(40);
  const scrambled = applyMoves(SOLVED, s);
  assert.ok(!isSolved(scrambled));
  assert.ok(isSolved(applyMoves(scrambled, invertMoves(s))));
});

test('four quarter turns are a full turn', () => {
  for (const f of 'URFDLB') assert.equal(applyMoves(SOLVED, `${f} ${f} ${f} ${f}`), SOLVED);
});

test('move text is parsed strictly', () => {
  assert.deepEqual(parseMoves(" R  U2  F’ "), ['R', 'U2', "F'"]);
  assert.throws(() => parseMoves('R X'));
});

test('scrambles never turn one face twice in a row', () => {
  for (let i = 0; i < 50; i++) {
    const s = randomScramble();
    for (let j = 1; j < s.length; j++) assert.notEqual(s[j][0], s[j - 1][0]);
  }
});
