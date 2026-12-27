import { useEffect, useRef } from 'react';
import { explainMove } from '../cube/explain.js';
import { Icon } from './Icon.jsx';

export const SPEEDS = [
  ['slow', 'Slow', 900],
  ['normal', 'Normal', 480],
  ['fast', 'Fast', 220],
];

export default function SolutionPlayer({ solution, speed, onSpeed, onStep, onPlay, onGoto }) {
  const { moves, index, playing } = solution;
  const done = index >= moves.length;
  const current = index > 0 ? index - 1 : -1;
  const listRef = useRef(null);

  // on narrow screens the list is one scrolling row: keep the current move in view
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector('[aria-current="step"]') || list?.firstElementChild;
    if (!el || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = el.offsetLeft - list.offsetLeft - list.clientWidth / 2 + el.offsetWidth / 2;
  }, [current]);

  let caption;
  if (done) caption = `Solved in ${moves.length} moves.`;
  else if (index === 0) caption = `Ready: ${moves.length} moves. First, ${moves[0]}: ${explainMove(moves[0])}`;
  else caption = `${moves[current]}: ${explainMove(moves[current])}`;

  return (
    <section className="player card" aria-label="Solution">
      <div className="player-head">
        <h2 className="player-title">
          Solution <span className="player-count">{Math.min(index, moves.length)} / {moves.length}</span>
        </h2>
        <span className={`quality${solution.info?.proven ? ' is-proven' : ''}`}>
          {solution.info?.proven ? 'Shortest possible' : 'Best found in 1 second'}
        </span>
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

      <ol className="moves" ref={listRef} aria-label="Moves">
        {moves.map((m, i) => (
          <li key={i}>
            <button
              type="button"
              className={`move-chip${i < current ? ' is-done' : ''}`}
              aria-current={i === current ? 'step' : undefined}
              aria-label={`Go to move ${i + 1}, ${m}`}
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
