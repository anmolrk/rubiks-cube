import { useCallback, useEffect, useRef, useState } from 'react';
import Cube3D from './components/Cube3D.jsx';
import MovePad from './components/MovePad.jsx';
import SolutionPlayer, { SPEEDS } from './components/SolutionPlayer.jsx';
import SolveExplained, { phaseSplit } from './components/SolveExplained.jsx';
import SearchPanel from './components/SearchPanel.jsx';
import CubeEditor from './components/CubeEditor.jsx';
import Timer from './components/Timer.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import { Icon } from './components/Icon.jsx';
import { useCube } from './useCube.js';
import { useSearch } from './useSearch.js';
import { SOLVED, isSolved } from './cube/model.js';
import { moveLabel } from './cube/explain.js';
import { planSolve, solveWith } from './cube/solve.js';
import { askSolver, askTrace, onSolverStatus, solverStatus, startSolver } from './solver/client.js';
import { makeStore } from './timer/stats.js';
import { timerPresence } from './timer/presence.js';
import { watchTheme } from './theme.js';

const REPO = 'https://github.com/anmolrk/rubiks-cube';
const prefs = makeStore('rubiks-cube:letters');
const TURN_MS = 230;
const SCRAMBLE_MS = 75;
const FACE_KEYS = { KeyR: 'R', KeyL: 'L', KeyU: 'U', KeyD: 'D', KeyF: 'F', KeyB: 'B' };
const ENDED = new Set(['proven', 'timeup', 'stopped', 'failed']);
// keys go to these elements themselves (a focused button keeps its own space bar)
const OWN_KEYS = 'input, select, textarea, button, a, [contenteditable], [role="radio"], [role="button"]';

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    const fn = () => setReduced(m.matches);
    m?.addEventListener?.('change', fn);
    return () => m?.removeEventListener?.('change', fn);
  }, []);
  return reduced;
}

const HEADLINE = {
  scrambled: 'Scrambled. Watch it solve itself.',
  solved: 'Solved. Scramble it, then watch again.',
};

const STATUS_TEXT = {
  idle: 'Solver starts after the page loads.',
  loading: 'Getting the solver ready in the background.',
  ready: 'Solver ready.',
  failed: 'The solver could not start.',
};

export default function App() {
  const [embed, setEmbed] = useState(() => document.documentElement.dataset.embed === '1');
  const reduced = useReducedMotion();
  const [state, dispatch, animDone] = useCube();
  const [speed, setSpeed] = useState('normal');
  const [letters, setLetters] = useState(() => prefs.read(false) === true);
  const [status, setStatus] = useState(solverStatus);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [announce, setAnnounce] = useState('');

  const dur = useCallback((ms) => (reduced ? 0 : ms), [reduced]);
  const { cube, queue, solution, history } = state;
  const { search, start: startSearch, stop: stopSearch, keep: keepSearching, cancel: cancelSearch } = useSearch();
  const cubeRef = useRef(cube);
  const editButton = useRef(null);
  cubeRef.current = cube;
  // play by itself once the search ends, unless Play was pressed first
  const autoplay = useRef(null);

  useEffect(() => watchTheme(setEmbed), []);

  // start the solver's slow setup only once the page has painted
  useEffect(() => {
    const off = onSolverStatus(setStatus);
    let timer;
    const frame = requestAnimationFrame(() => { timer = setTimeout(startSolver, 0); });
    return () => { off(); cancelAnimationFrame(frame); clearTimeout(timer); };
  }, []);

  const turn = useCallback((m) => {
    dispatch({ type: 'turn', move: m, duration: dur(TURN_MS) });
    setMessage(null);
    setAnnounce(`${m}, ${moveLabel(m)}`);
  }, [dispatch, dur]);

  const scramble = () => {
    dispatch({ type: 'scramble', duration: dur(SCRAMBLE_MS) });
    setMessage(null);
    setAnnounce('Scrambled.');
  };
  const reset = () => {
    dispatch({ type: 'set', cube: SOLVED });
    setMessage(null);
    setAnnounce('Reset to a solved cube.');
  };
  const undo = () => {
    dispatch({ type: 'undo', duration: dur(TURN_MS) });
    setMessage(null);
    setAnnounce('Undone.');
  };

  // on phones the player sits under the cube: bring the cube into view to watch it solve
  const showCube = () => {
    const el = document.querySelector('.hero-cube');
    if (!el || !window.matchMedia?.('(max-width: 900px)').matches) return;
    const top = el.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.3) el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  };

  const play = (playing) => {
    if (playing) autoplay.current = null;
    dispatch({ type: 'play', playing });
    if (playing) showCube();
  };

  const solve = async () => {
    if (solution) {
      play(true);
      return;
    }
    const plan = planSolve(cube);
    if (plan.status === 'invalid') {
      setMessage({ tone: 'error', text: plan.message });
      return;
    }
    if (plan.status === 'solved') {
      setMessage({ tone: 'info', text: 'This cube is already solved. Scramble it, turn a few faces, or enter your own cube.' });
      return;
    }
    setBusy(true);
    setMessage(solverStatus() === 'ready' ? null : { tone: 'info', text: 'Getting the solver ready. The first time takes a second or two.' });
    try {
      const r = await solveWith(cube, askSolver);
      if (r.status === 'ok') {
        if (cubeRef.current !== cube) return; // the cube changed while the solver worked
        const { views, ...info } = r.info;
        dispatch({ type: 'solution', moves: r.moves, info, start: cube, play: false });
        autoplay.current = cube;
        startSearch(cube, views, r.moves, info.positions || 0);
        setMessage(null);
      } else {
        setMessage({ tone: 'error', text: r.message });
      }
    } catch {
      setMessage({ tone: 'error', text: 'The solver could not run. Press Solve it to try again.' });
    } finally {
      setBusy(false);
    }
  };

  // a search belongs to one cube: a turn, Scramble, Undo, Reset or a new cube ends it
  const searching = search.status !== 'idle';
  useEffect(() => {
    if (searching && solution?.start !== search.cube) cancelSearch();
  }, [searching, solution?.start, search.cube, cancelSearch]);

  // a shorter solution: shown at once while the player is untouched, otherwise offered
  const best = search.cube && solution?.start === search.cube ? search.best : null;
  const untouched = solution && solution.index === 0 && !solution.playing;
  const better = best && solution && best.length < solution.moves.length ? best : null;
  useEffect(() => {
    if (!better || !untouched) return;
    dispatch({ type: 'replace', start: solution.start, moves: better, info: { ...solution.info, split: phaseSplit(better), trace: null }, play: false });
    askTrace(solution.start, better).then(
      (t) => dispatch({ type: 'trace', start: solution.start, moves: better, ...t }),
      () => {},
    );
  }, [better, untouched, solution, dispatch]);

  // when the search ends, play the best solution (proven in a moment = plays at once)
  useEffect(() => {
    if (!solution || autoplay.current !== solution.start || better) return;
    if (!ENDED.has(search.status) || search.cube !== solution.start) return;
    autoplay.current = null;
    if (untouched) play(true);
  });

  const useBetter = () => {
    if (!better) return;
    autoplay.current = null;
    dispatch({ type: 'replace', start: solution.start, moves: better, info: { ...solution.info, split: phaseSplit(better), trace: null }, play: true });
    showCube();
    askTrace(solution.start, better).then(
      (t) => dispatch({ type: 'trace', start: solution.start, moves: better, ...t }),
      () => {},
    );
  };

  const openEditor = () => {
    autoplay.current = null;
    stopSearch();
    setEditing(true);
  };

  const quality = !solution ? null
    : search.status === 'proven' && best?.length === solution.moves.length ? { proven: true, label: 'Shortest possible' }
      : search.first && solution.moves.length < search.first.length ? { proven: false, label: `Best found: ${solution.moves.length} moves` }
        : { proven: false, label: `Quick answer: ${solution.moves.length} move${solution.moves.length === 1 ? '' : 's'}` };

  // play the solution: one move after another, waiting for each animation
  useEffect(() => {
    if (!solution?.playing || queue.length) return undefined;
    const ms = SPEEDS.find(([id]) => id === speed)[2];
    const t = setTimeout(
      () => dispatch({ type: 'step', dir: 1, duration: dur(Math.round(ms * 0.8)) }),
      solution.index === 0 ? 250 : reduced ? ms : Math.round(ms * 0.2),
    );
    return () => clearTimeout(t);
  }, [solution, queue.length, speed, reduced, dispatch, dur]);

  // space plays or pauses the solution, unless the timer takes it (running, or in view)
  const playRef = useRef(null);
  playRef.current = solution ? () => play(!solution.playing) : null;
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.defaultPrevented || timerPresence.running || timerPresence.inView()) return;
      if (!playRef.current || document.querySelector('dialog[open]')) return;
      if (e.target.closest?.(OWN_KEYS)) return;
      e.preventDefault();
      playRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // keys R L U D F B turn a face, with Shift for the reverse turn; not while the timer runs
  useEffect(() => {
    const onKey = (e) => {
      const face = FACE_KEYS[e.code];
      if (!face || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (timerPresence.running) return; // a real solve is being timed
      if (document.querySelector('dialog[open]')) return;
      // text fields keep their keys; buttons, the cube and checkboxes do not need them
      if (e.target.closest?.('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable]')) return;
      e.preventDefault();
      turn(e.shiftKey ? `${face}'` : face);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  const toggleLetters = () => {
    setLetters((v) => { prefs.write(!v); return !v; });
  };

  const useOwnCube = (next) => {
    dispatch({ type: 'set', cube: next });
    setEditing(false);
    setMessage(isSolved(next)
      ? { tone: 'info', text: 'That cube is solved. Turn a few faces first, or press Scramble.' }
      : { tone: 'ok', text: 'Your cube is in. Press Solve it to see the moves.' });
  };

  const solved = isSolved(cube) && !queue.length;

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to the cube</a>
      {!embed && (
        <header className="top">
          <a className="brand" href="#main">
            <span className="brand-mark" aria-hidden="true" />
            Rubik&apos;s Cube Solver
          </a>
          <nav className="top-nav" aria-label="Sections">
            <a href="#timer">Timer</a>
            <a href="#how">How it works</a>
            <a href={REPO} target="_blank" rel="noreferrer" className="top-code">
              <Icon name="github" /><span>Code</span>
            </a>
          </nav>
        </header>
      )}

      <main id="main" tabIndex={-1}>
        <section className="hero" aria-labelledby="title">
          <div className="hero-text">
            <p className="eyebrow">Rubik&apos;s Cube Solver</p>
            {/* both headlines share one grid cell, so the taller one sets the height and nothing jumps */}
            <div className="headline">
              <h1 id="title">{solved ? HEADLINE.solved : HEADLINE.scrambled}</h1>
              <p className="headline-sizer" aria-hidden="true">{solved ? HEADLINE.scrambled : HEADLINE.solved}</p>
            </div>
            <p className="lede">
              Drag the cube to look around, turn its faces, or enter the colours of your own cube.
              Then press <strong>Solve it</strong> and follow every move.
            </p>
          </div>

          <div className="hero-cube">
            <Cube3D cube={cube} current={queue[0]} onDone={animDone} letters={letters} />
            <p className={`cube-state${solved ? ' is-solved' : ''}`}>{solved ? 'Solved' : 'Drag to look around'}</p>
          </div>

          <div className="hero-actions">
            <div className="cta">
              <button type="button" className="btn btn--primary btn--lg" onClick={solve} disabled={busy} aria-describedby="solver-state">
                {busy ? 'Solving...' : 'Solve it'}
              </button>
              <button type="button" className="btn btn--secondary btn--lg" onClick={openEditor} ref={editButton}>
                <Icon name="edit" /> Enter my own cube
              </button>
            </div>
            <p id="solver-state" className={`solver-state is-${status}`}>
              <span className="dot" aria-hidden="true" />
              {STATUS_TEXT[status]}
              {status === 'failed' && (
                <button type="button" className="link-btn" onClick={() => { setMessage(null); startSolver(); }}>Try again</button>
              )}
            </p>
            <div aria-live="polite" className="msg-slot">
              {message && <p className={`msg msg--${message.tone}`} role={message.tone === 'error' ? 'alert' : undefined}>{message.text}</p>}
            </div>
            {solution && (
              <SolutionPlayer
                solution={solution}
                quality={quality}
                better={better && !untouched ? better : null}
                onUseBetter={useBetter}
                speed={speed}
                onSpeed={setSpeed}
                onStep={(dir) => { autoplay.current = null; dispatch({ type: 'step', dir, duration: dur(TURN_MS) }); }}
                onPlay={play}
                onGoto={(index) => { autoplay.current = null; dispatch({ type: 'goto', index }); }}
              />
            )}
            {solution && search.cube === solution.start && (
              <SearchPanel key={solution.start} search={search} onStop={stopSearch} onKeep={keepSearching} />
            )}
            {solution && <SolveExplained solution={solution} search={search} onGoto={(index) => { autoplay.current = null; dispatch({ type: 'goto', index }); }} />}
          </div>

          <div className="hero-controls">
            <div className="tools">
              <button type="button" className="btn btn--secondary btn--sm" onClick={scramble} aria-label="Scramble the cube">
                <Icon name="shuffle" /> Scramble
              </button>
              <button type="button" className="btn btn--secondary btn--sm" onClick={reset} aria-label="Reset to a solved cube">
                <Icon name="reset" /> Reset
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={undo}
                aria-label="Undo the last change to the cube"
                disabled={!history.length && !(solution?.index > 0)}
              >
                <Icon name="undo" /> Undo
              </button>
              <label className="switch">
                <input type="checkbox" checked={letters} onChange={toggleLetters} />
                <span className="switch-track" aria-hidden="true" />
                Letters
              </label>
            </div>
            <MovePad onMove={turn} />
            <p className="keys-hint">
              Keys: <kbd>R</kbd> <kbd>L</kbd> <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> turn a face,
              with <kbd>Shift</kbd> the other way. Arrow keys on the cube turn the view.
            </p>
          </div>
        </section>

        <Timer />
        <HowItWorks cube={cube} />
      </main>

      <footer className="foot">
        <p>
          Solving by <a href="https://github.com/ldez/cubejs" target="_blank" rel="noreferrer">cubejs</a> (MIT).{' '}
          <a href={REPO} target="_blank" rel="noreferrer">Source code</a>.{' '}
          <a href="https://github.com/anmolrk/RubikCubeSolver" target="_blank" rel="noreferrer">The first, Python version</a>.
        </p>
      </footer>

      <p className="sr-only" aria-live="polite">{announce}</p>

      <CubeEditor
        open={editing}
        start={cube}
        letters={letters}
        onClose={() => setEditing(false)}
        returnTo={editButton}
        onUse={useOwnCube}
      />
    </div>
  );
}
