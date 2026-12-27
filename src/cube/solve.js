// The steps around the solver, kept apart from the worker so Node tests can use them.
//   1. check the cube is possible (cubejs would return a wrong answer otherwise)
//   2. a solved cube needs no moves (cubejs returns 14 needless ones)
//   3. ask the solver
//   4. play the answer on a copy and only accept it if the copy ends up solved

import { applyMoves, isSolved, parseMoves } from './model.js';
import { validateCube } from './validate.js';

/** What to do before calling the solver: { status: 'invalid', message } | 'solved' | 'ask' */
export function planSolve(cube) {
  const check = validateCube(cube);
  if (!check.ok) return { status: 'invalid', code: check.code, message: check.message };
  if (isSolved(cube)) return { status: 'solved' };
  return { status: 'ask' };
}

/** The solver's answer as a move list, or null if it does not solve the cube. */
export function checkSolution(cube, answer) {
  try {
    const moves = parseMoves(answer);
    return isSolved(applyMoves(cube, moves)) ? moves : null;
  } catch {
    return null;
  }
}

/** The whole path with a solver function. It may return (or resolve to) a string of moves,
    or the worker's search result { moves, proven, positions, ms, tried, split, trace }. */
export async function solveWith(cube, solver) {
  const plan = planSolve(cube);
  if (plan.status !== 'ask') return plan;
  const answer = await solver(cube);
  const result = typeof answer === 'string' ? { moves: answer } : answer || {};
  const moves = checkSolution(cube, result.moves);
  if (!moves) return { status: 'wrong', message: 'The solver gave an answer that does not solve this cube, so it is not shown.' };
  const { moves: _text, ...info } = result;
  return { status: 'ok', moves, info: { proven: false, ...info } };
}
