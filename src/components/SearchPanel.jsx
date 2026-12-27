// The live search: the best length so far, the lengths ruled out, and how they close in.
// Screen readers hear only new best lengths and the ending (its own live region).

import { useEffect, useRef, useState } from 'react';

export const MAX_LENGTH = 22;
const n = (x) => x.toLocaleString('en-US');
const moves = (k) => `${k} move${k === 1 ? '' : 's'}`;

export function seconds(ms) {
  const s = ms / 1000;
  return `${s < 0.095 ? s.toFixed(2) : s < 10 ? s.toFixed(1) : Math.round(s)} s`;
}

/** The ending in words, or null while the search runs. */
export function endingText(search) {
  const best = search.best.length;
  if (search.status === 'proven') return `Shortest possible: ${moves(best)}. Every shorter length was checked.`;
  if (search.status === 'timeup' || search.status === 'stopped') {
    return search.ruledOut >= 0
      ? `Best found: ${moves(best)}. Every length up to ${search.ruledOut} is ruled out.`
      : `Best found: ${moves(best)}. No length is ruled out yet.`;
  }
  return null;
}

export default function SearchPanel({ search, onStop, onKeep }) {
  const { status } = search;
  const best = search.best.length;
  const low = search.ruledOut + 1; // the shortest solution has at least this many moves
  const ending = endingText(search);
  const running = status === 'running';

  // a short animation each time the number drops
  const [drop, setDrop] = useState(0);
  const lastBest = useRef(best);
  useEffect(() => {
    if (best < lastBest.current) setDrop((d) => d + 1);
    lastBest.current = best;
  }, [best]);

  // what screen readers hear: new best lengths and the ending, nothing else
  const [said, setSaid] = useState('');
  const heard = useRef({ best: search.first?.length ?? best, ending: null });
  useEffect(() => {
    if (best < heard.current.best) {
      heard.current.best = best;
      setSaid(`Found a solution with ${moves(best)}.`);
    }
  }, [best]);
  useEffect(() => {
    if (ending && ending !== heard.current.ending) setSaid(ending);
    heard.current.ending = ending;
  }, [ending]);

  if (status === 'failed') {
    return (
      <section className="search card" aria-label="Search for the shortest solution">
        <p className="search-note">The longer search for a shorter solution is not available here. The quick answer above still works.</p>
      </section>
    );
  }

  const range = low >= best ? `The shortest solution has ${moves(best)}.` : `The shortest solution has between ${low} and ${best} moves.`;
  const pct = (k) => `${(Math.max(0, Math.min(MAX_LENGTH + 1, k)) / (MAX_LENGTH + 1)) * 100}%`;

  return (
    <section className={`search card is-${status}`} aria-label="Search for the shortest solution">
      <div className="search-head">
        <div className="search-best">
          <span key={drop} className={`search-num${drop ? ' is-drop' : ''}`}>{best}</span>
          <span className="search-unit">{best === 1 ? 'move' : 'moves'}</span>
        </div>
        <div className="search-what">
          <p className="search-title">
            {running ? 'Searching for a shorter solution' : status === 'hidden' ? 'Paused while this tab is hidden' : status === 'proven' ? 'Shortest possible' : 'Search stopped'}
          </p>
          <p className="search-range">{range}</p>
        </div>
      </div>

      <div className="search-scale" aria-hidden="true">
        <div className="scale-bar">
          <span className="scale-out" style={{ width: pct(low) }} />
          <span className="scale-best" style={{ width: pct(MAX_LENGTH + 1 - best) }} />
        </div>
        <div className="scale-ticks"><span>0</span><span>11</span><span>{MAX_LENGTH}</span></div>
        <div className="scale-key">
          <span><span className="scale-swatch scale-swatch--out" />Ruled out</span>
          <span><span className="scale-swatch scale-swatch--best" />Best found and longer</span>
        </div>
      </div>

      <div className="search-foot">
        <p className="search-stats">
          <span>{n(search.positions)} positions checked</span>
          <span>{seconds(search.ms)}</span>
        </p>
        {running && <button type="button" className="btn btn--secondary btn--sm" onClick={onStop}>Stop</button>}
        {(status === 'timeup' || status === 'stopped') && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={onKeep}>Keep searching</button>
        )}
      </div>

      {ending && <p className={`search-end${status === 'proven' ? ' is-proven' : ''}`}>{ending}</p>}
      {status !== 'proven' && (
        <p className="search-note">
          For a fully scrambled cube the proof usually takes hours: short lengths are ruled out in seconds, but each
          further length takes about 13 times longer.
        </p>
      )}
      <p className="sr-only" aria-live="polite">{said}</p>
    </section>
  );
}
