import { useCallback, useEffect, useState } from 'react';
import Cube3D from './components/Cube3D.jsx';
import MovePad from './components/MovePad.jsx';
import SolutionPlayer, { SPEEDS } from './components/SolutionPlayer.jsx';
import SolveExplained from './components/SolveExplained.jsx';
import CubeEditor from './components/CubeEditor.jsx';
import Timer from './components/Timer.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import { Icon } from './components/Icon.jsx';
import { useCube } from './useCube.js';
import { SOLVED, isSolved } from './cube/model.js';
import { moveLabel } from './cube/explain.js';
import { planSolve, solveWith } from './cube/solve.js';
import { askSolver, onSolverStatus, solverStatus, startSolver } from './solver/client.js';
import { makeStore } from './timer/stats.js';
import { watchTheme } from './theme.js';

const REPO = 'https://github.com/anmolrk/rubiks-cube';
const prefs = makeStore('rubiks-cube:letters');
const TURN_MS = 230;
const SCRAMBLE_MS = 75;
const FACE_KEYS = { KeyR: 'R', KeyL: 'L', KeyU: 'U', KeyD: 'D', KeyF: 'F', KeyB: 'B' };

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

const STATUS_TEXT = {
  idle: 'Solver starts after the page loads.',
  loading: 'Getting the solver ready in the background.',
  ready: 'Solver ready.',
  failed: 'The solver could not start. Reload the page to try again.',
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

  const solve = async () => {
    if (solution) {
      dispatch({ type: 'play', playing: true });
      showCube();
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
        dispatch({ type: 'solution', moves: r.moves, info: r.info, start: cube, play: true });
        setMessage(null);
        showCube();
      } else {
        setMessage({ tone: 'error', text: r.message });
      }
    } catch {
      setMessage({ tone: 'error', text: 'The solver could not run. Reload the page and try again.' });
    } finally {
      setBusy(false);
    }
  };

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

  // keys R L U D F B turn a face, with Shift for the reverse turn
  useEffect(() => {
    const onKey = (e) => {
      const face = FACE_KEYS[e.code];
      if (!face || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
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
            <h1 id="title">Scrambled. Watch it solve itself.</h1>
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
              <button type="button" className="btn btn--secondary btn--lg" onClick={() => setEditing(true)}>
                <Icon name="edit" /> Enter my own cube
              </button>
            </div>
            <p id="solver-state" className={`solver-state is-${status}`}>
              <span className="dot" aria-hidden="true" />
              {STATUS_TEXT[status]}
            </p>
            <div aria-live="polite" className="msg-slot">
              {message && <p className={`msg msg--${message.tone}`} role={message.tone === 'error' ? 'alert' : undefined}>{message.text}</p>}
            </div>
            {solution && (
              <SolutionPlayer
                solution={solution}
                speed={speed}
                onSpeed={setSpeed}
                onStep={(dir) => dispatch({ type: 'step', dir, duration: dur(TURN_MS) })}
                onPlay={(playing) => dispatch({ type: 'play', playing })}
                onGoto={(index) => dispatch({ type: 'goto', index })}
              />
            )}
            {solution && <SolveExplained solution={solution} onGoto={(index) => dispatch({ type: 'goto', index })} />}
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
        onUse={useOwnCube}
      />
    </div>
  );
}
