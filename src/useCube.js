// All cube state in one reducer.
//   cube      the real state, updated at once on every move
//   queue     moves still being animated: [{ move, before, duration }]; the 3D view shows
//             queue[0].before and turns that layer, then drops it
//   history   what Undo can take back: { move } or { cube } (the state before a jump)
//   solution  { moves, start, info, index, playing }: index = how many moves are done,
//             info = the first search (positions, ms, views) and the maths (split, trace)

import { useCallback, useReducer } from 'react';
import { SOLVED, applyMove, applyMoves, inverseMove, randomScramble } from './cube/model.js';

const MAX_HISTORY = 300;

function turn(state, move, duration) {
  const before = state.cube;
  const cube = applyMove(before, move);
  if (!duration) return { ...state, cube, queue: [] };
  // a long queue (fast key presses) catches up quickly
  const d = state.queue.length > 2 ? Math.min(duration, 90) : duration;
  return { ...state, cube, queue: [...state.queue, { move, before, duration: d }] };
}

function jump(state, cube, keepHistory = true) {
  const history = keepHistory ? [...state.history, { cube: state.cube }].slice(-MAX_HISTORY) : state.history;
  return { ...state, cube, queue: [], history, solution: null };
}

function reducer(state, a) {
  switch (a.type) {
    case 'turn': {
      const next = turn(state, a.move, a.duration);
      return { ...next, solution: null, history: [...state.history, { move: a.move }].slice(-MAX_HISTORY) };
    }
    case 'scramble': {
      const moves = randomScramble();
      let next = { ...jump(state, state.cube), scramble: moves };
      for (const m of moves) next = turn(next, m, a.duration);
      return next;
    }
    case 'set':
      return jump(state, a.cube);
    case 'undo': {
      // after playing part of a solution, Undo first goes back to where the solution began
      if (state.solution?.index > 0) return { ...state, cube: state.solution.start, queue: [], solution: null };
      const last = state.history.at(-1);
      if (!last) return state;
      const rest = { ...state, history: state.history.slice(0, -1), solution: null };
      if (last.move) return turn(rest, inverseMove(last.move), a.duration);
      return { ...rest, cube: last.cube, queue: [] };
    }
    case 'animDone':
      return { ...state, queue: state.queue.slice(1) };
    case 'solution':
      if (a.start !== state.cube) return state; // the cube changed while the solver worked
      return { ...state, solution: { moves: a.moves, start: a.start, info: a.info || {}, index: 0, playing: a.play } };
    case 'replace': {
      // a shorter solution of the same cube: start again from the scrambled cube
      const s = state.solution;
      if (!s || s.start !== a.start) return state;
      return { ...state, cube: s.start, queue: [], solution: { ...s, moves: a.moves, info: a.info, index: 0, playing: a.play } };
    }
    case 'trace': {
      // the maths numbers arrive later than a replaced solution; only for the moves on screen
      const s = state.solution;
      if (!s || s.start !== a.start || s.moves.join(' ') !== a.moves.join(' ')) return state;
      return { ...state, solution: { ...s, info: { ...s.info, split: a.split, trace: a.trace } } };
    }
    case 'step': {
      const s = state.solution;
      if (!s) return state;
      const index = s.index + a.dir;
      if (index < 0 || index > s.moves.length) return { ...state, solution: { ...s, playing: false } };
      const move = a.dir > 0 ? s.moves[s.index] : inverseMove(s.moves[index]);
      const playing = a.dir > 0 ? s.playing && index < s.moves.length : false;
      return { ...turn(state, move, a.duration), solution: { ...s, index, playing } };
    }
    case 'goto': {
      const s = state.solution;
      if (!s) return state;
      const index = Math.max(0, Math.min(s.moves.length, a.index));
      const cube = applyMoves(s.start, s.moves.slice(0, index));
      return { ...state, cube, queue: [], solution: { ...s, index, playing: false } };
    }
    case 'play': {
      const s = state.solution;
      if (!s) return state;
      const restart = a.playing && s.index >= s.moves.length;
      if (restart) return { ...state, cube: s.start, queue: [], solution: { ...s, index: 0, playing: true } };
      return { ...state, solution: { ...s, playing: a.playing } };
    }
    case 'clearSolution':
      return { ...state, solution: null };
    default:
      return state;
  }
}

function init() {
  const scramble = randomScramble();
  return { cube: applyMoves(SOLVED, scramble), scramble, queue: [], history: [], solution: null };
}

export function useCube() {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const animDone = useCallback(() => dispatch({ type: 'animDone' }), []);
  return [state, dispatch, animDone];
}
