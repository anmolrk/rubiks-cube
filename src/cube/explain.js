import { COLOR_NAME, FACE_NAME } from './model.js';

/** "R'" -> "Turn the right face (red centre) a quarter turn counterclockwise." */
export function explainMove(move) {
  const f = move[0];
  const face = `the ${FACE_NAME[f]} face (${COLOR_NAME[f]} centre)`;
  if (move.endsWith('2')) return `Turn ${face} half a turn.`;
  const dir = move.endsWith("'") ? 'counterclockwise' : 'clockwise';
  return `Turn ${face} a quarter turn ${dir}, as you look straight at that face.`;
}

/** Short form for buttons and screen readers: "right face counterclockwise". */
export function moveLabel(move) {
  const f = FACE_NAME[move[0]];
  if (move.endsWith('2')) return `${f} face half turn`;
  return `${f} face ${move.endsWith("'") ? 'counterclockwise' : 'clockwise'}`;
}
