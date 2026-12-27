// A cube timer: tap the clock or press space to start and stop.
// Times are kept in localStorage; if storage is blocked they last until the page closes.

import { useCallback, useEffect, useRef, useState } from 'react';
import { averageOf5, cleanTimes, formatTime, isRealisticTime, makeStore } from '../timer/stats.js';
import { randomScramble } from '../cube/model.js';
import { timerPresence } from '../timer/presence.js';

const store = makeStore('rubiks-cube:times');
const SHOWN = 12;

const isTyping = (el) => el?.closest?.('input, select, textarea, button, a, [contenteditable], dialog, [role="radio"]');

export default function Timer() {
  const [times, setTimes] = useState(() => cleanTimes(store.read([])));
  const [start, setStart] = useState(null);
  const [now, setNow] = useState(0);
  const [last, setLast] = useState(null);
  const [scramble, setScramble] = useState(() => randomScramble(20).join(' '));
  const clockRef = useRef(null);

  useEffect(() => {
    if (start == null) return undefined;
    let id;
    const tick = () => { setNow(performance.now()); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [start]);

  // another tab saved or deleted times
  useEffect(() => {
    const onStorage = (e) => { if (e.key === null || e.key === 'rubiks-cube:times') setTimes(cleanTimes(store.read([]))); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // the clock's place on screen decides whether space starts it
  useEffect(() => {
    timerPresence.clock = clockRef.current;
    return () => { timerPresence.clock = null; };
  }, []);
  useEffect(() => () => { timerPresence.running = false; }, []);

  const toggle = useCallback(() => {
    timerPresence.running = start == null;
    if (start == null) {
      const t = performance.now();
      setStart(t);
      setNow(t);
      setLast(null);
      return;
    }
    const ms = Math.round(performance.now() - start);
    setStart(null);
    setLast(ms);
    if (!isRealisticTime(ms)) return; // a timer left running for a day is not a solve
    setTimes(store.update((old) => [...cleanTimes(old), ms].slice(-50)));
    setScramble(randomScramble(20).join(' '));
  }, [start]);

  const reset = () => { timerPresence.running = false; setStart(null); setLast(null); };
  // two taps instead of window.confirm, which a sandboxed frame may block
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return undefined;
    const id = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(id);
  }, [confirming]);
  const clearAll = () => {
    if (!confirming) { setConfirming(true); return; }
    setConfirming(false);
    setTimes([]);
    store.write([]);
    reset();
  };

  // space bar: a running timer always stops; a stopped one starts only when the clock is in
  // view and focus is not on something that uses space itself. Otherwise space belongs to the
  // solution player (App.jsx). preventDefault tells App that the timer took this press.
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      if (!timerPresence.running) {
        const target = e.target;
        if (target !== clockRef.current && isTyping(target)) return;
        if (target !== clockRef.current && !timerPresence.inView()) return;
      }
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const running = start != null;
  const shown = running ? now - start : last ?? 0;
  const ao5 = averageOf5(times);
  const best = times.length ? Math.min(...times) : null;
  const recent = times.slice(-SHOWN).reverse();

  return (
    <section className="section" id="timer" aria-labelledby="timer-title">
      <div className="section-head">
        <p className="eyebrow">Timer</p>
        <h2 id="timer-title" className="section-title">Time your own solves</h2>
        <p className="section-lead">Scramble a real cube, then tap the clock or press space to start and stop.</p>
      </div>

      <div className="timer-grid">
        <div className="card timer-card">
          <p className="timer-scramble">
            <span className="timer-label">Scramble</span>
            <span className="mono">{scramble}</span>
            <button type="button" className="link-btn" onClick={() => setScramble(randomScramble(20).join(' '))}>New scramble</button>
          </p>
          <button
            ref={clockRef}
            type="button"
            className={`clock${running ? ' is-running' : ''}`}
            onClick={toggle}
            aria-label={running ? 'Stop the timer' : 'Start the timer'}
          >
            <span className="clock-time mono">{formatTime(shown)}</span>
            <span className="clock-hint">{running ? 'Tap or press space to stop' : 'Tap or press space to start'}</span>
          </button>
          <p className="sr-only" aria-live="polite">{last != null ? `Time: ${formatTime(last)} seconds` : ''}</p>
          <div className="timer-actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={toggle} aria-label={running ? 'Stop the timer' : 'Start the timer'}>{running ? 'Stop' : 'Start'}</button>
            <button type="button" className="btn btn--quiet btn--sm" onClick={reset} disabled={!running && last == null} aria-label="Reset the timer">Reset</button>
          </div>
        </div>

        <div className="card stats-card">
          <dl className="stats">
            <div><dt>Average of 5</dt><dd className="mono">{ao5 != null ? formatTime(ao5) : '-'}</dd></div>
            <div><dt>Best</dt><dd className="mono">{formatTime(best)}</dd></div>
            <div><dt>Solves</dt><dd className="mono">{times.length}</dd></div>
          </dl>
          <p className="stats-note">
            {ao5 == null
              ? `The average needs 5 solves (${5 - times.length} to go). It leaves out the best and the worst of the last 5.`
              : 'The last 5 solves without the best and the worst.'}
          </p>
          {recent.length > 0 && (
            <>
              <h3 className="stats-title">Last solves</h3>
              <ol className="recent" reversed>
                {recent.map((t, i) => <li key={times.length - i} className="mono">{formatTime(t)}</li>)}
              </ol>
              <button type="button" className="link-btn" onClick={clearAll}>
                {confirming ? 'Tap again to delete all times' : 'Delete all times'}
              </button>
            </>
          )}
          {!store.persistent && (
            <p className="stats-note">This browser blocks storage, so times are kept only until you close the page.</p>
          )}
        </div>
      </div>
    </section>
  );
}
