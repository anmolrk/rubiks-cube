import { useEffect, useRef } from 'react';
import { explainMove } from '../cube/explain.js';
import { Icon } from './Icon.jsx';
import { phaseSplit } from './SolveExplained.jsx';

export const SPEEDS = [
  ['slow', 'Slow', 900],
  ['normal', 'Normal', 480],
  ['fast', 'Fast', 220],
];

/** quality: { proven, label } for the badge; better: a shorter solution found while this one plays */
export default function SolutionPlayer({ solution, quality, better, onUseBetter, speed, onSpeed, onStep, onPlay, onGoto }) {
  const { moves, index, playing } = solution;
  const done = index >= moves.length;
  const current = index > 0 ? index - 1 : -1;
  const split = solution.info?.split ?? phaseSplit(moves);
  const listRef = useRef(null);

  // on narrow screens the list is one scrolling row: keep the current move in view
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector('[aria-current="step"]') || list?.firstElementChild;
    if (!el || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = el.offsetLeft - list.offsetLeft - list.clientWidth / 2 + el.offsetWidth / 2;
  }, [current]);

  let caption;
  if (done) caption = `Solved in ${moves.length} move${moves.length === 1 ? '' : 's'}.`;
  else if (index === 0) caption = `Ready: ${moves.length} moves. First, ${moves[0]}: ${explainMove(moves[0])}`;
  else caption = `${moves[current]}: ${explainMove(moves[current])}`;

  return (
    <section className="player card" aria-label="Solution">
      <div className="player-head">
        <h2 className="player-title">
          Solution <span className="player-count">{Math.min(index, moves.length)} / {moves.length}</span>
        </h2>
        <span className={`quality${quality.proven ? ' is-proven' : ''}`}>{quality.label}</span>
        <div className="seg" role="radiogroup" aria-label="Speed">
          {SPEEDS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={speed === id}
              className="seg-btn"
              onClick={() => onSpeed(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {better && (
        <p className="better">
          <span>{better.length} moves found.</span>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onUseBetter} aria-label={`Use it: play the ${better.length} move solution from the scrambled cube`}>
            Use it
          </button>
        </p>
      )}

      {moves.length > 0 && (
        <p className="phase-legend">
          <span className="phase-item">
            <span className="phase-key phase-key--1" aria-hidden="true" />
            {split ? `Phase 1: ${split === 1 ? 'move 1' : `moves 1 to ${split}`}` : 'Phase 1: no moves'}
          </span>
          <span className="phase-item">
            <span className="phase-key phase-key--2" aria-hidden="true" />
            {split < moves.length ? `Phase 2: ${split + 1 === moves.length ? `move ${moves.length}` : `moves ${split + 1} to ${moves.length}`}` : 'Phase 2: no moves'}
          </span>
        </p>
      )}
      <ol className="moves" ref={listRef} aria-label="Moves">
        {moves.map((m, i) => (
          <li key={i}>
            <button
              type="button"
              className={`move-chip phase-${i < split ? 1 : 2}${i === split && i > 0 ? ' phase-start' : ''}${i < current ? ' is-done' : ''}`}
              aria-current={i === current ? 'step' : undefined}
              aria-label={`Go to move ${i + 1}, ${m}, phase ${i < split ? 1 : 2}`}
              onClick={() => onGoto(i + 1)}
            >
              {m}
            </button>
          </li>
        ))}
      </ol>

      <p className="player-caption" aria-live="polite">
        {!done && index > 0 && <span className="player-step">Move {index} of {moves.length}. </span>}
        {caption}
      </p>

      <div className="player-controls">
        <button type="button" className="icon-btn" onClick={() => onStep(-1)} disabled={index === 0} aria-label="Previous move">
          <Icon name="prev" />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--main"
          onClick={() => onPlay(!playing)}
          aria-label={playing ? 'Pause' : done ? 'Play again from the start' : 'Play'}
        >
          <Icon name={playing ? 'pause' : done ? 'replay' : 'play'} />
        </button>
        <button type="button" className="icon-btn" onClick={() => onStep(1)} disabled={done} aria-label="Next move">
          <Icon name="next" />
        </button>
      </div>
    </section>
  );
}
