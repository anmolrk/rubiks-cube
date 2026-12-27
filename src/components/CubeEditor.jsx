// "Enter my own cube": an unfolded cube to paint with a colour palette, or a camera scan
// that ends here with its result filled in and the doubtful stickers marked.
// Wide screens paint straight onto the net. Narrow screens tap a face in the net
// and paint it larger below, so every sticker stays at least 44px.

import { useEffect, useRef, useState } from 'react';
import { FACES, SOLVED, COLOR_NAME, FACE_NAME } from '../cube/model.js';
import { validateCube } from '../cube/validate.js';
import { findSideTurnFix } from '../scan/fix.js';
import { Icon } from './Icon.jsx';
import CameraScan from './CameraScan.jsx';

const CENTRES = new Set([4, 13, 22, 31, 40, 49]);
const KEY_TO_FACE = { w: 'U', r: 'R', g: 'F', y: 'D', o: 'L', b: 'B' };
const HINT = {
  F: 'Green faces you, white is on top.',
  U: 'Tilt the cube towards you so white faces you. The row next to green is the bottom row.',
  D: 'Tilt the cube away from you so yellow faces you. The row next to green is the top row.',
  R: 'Turn the cube to the left so red faces you, white still on top.',
  L: 'Turn the cube to the right so orange faces you, white still on top.',
  B: 'Turn the cube halfway round so blue faces you, white still on top.',
};

function useNarrow() {
  const query = '(max-width: 639px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m) return undefined;
    const fn = () => setNarrow(m.matches);
    m.addEventListener?.('change', fn);
    return () => m.removeEventListener?.('change', fn);
  }, []);
  return narrow;
}

const TURN_WORDS = { 1: 'a quarter turn clockwise', 2: 'half a turn', 3: 'a quarter turn counterclockwise' };

function stickerLabel(i, letter, unsure) {
  const face = FACES[Math.floor(i / 9)];
  const r = Math.floor((i % 9) / 3) + 1;
  const c = (i % 3) + 1;
  const colour = letter === '.' ? 'empty' : COLOR_NAME[letter];
  const lock = CENTRES.has(i) ? ', centre, fixed' : '';
  return `${FACE_NAME[face]} face, row ${r}, column ${c}: ${colour}${lock}${unsure ? ', not sure, please check' : ''}`;
}

function Face({ face, draft, paint, interactive, big, letters, selected, onPick, unsure }) {
  const start = FACES.indexOf(face) * 9;
  const cells = draft.slice(start, start + 9);
  const grid = (
    <span className="ed-grid" aria-hidden={interactive ? undefined : 'true'}>
      {cells.map((l, k) => {
        const i = start + k;
        const cls = `ed-st st-${l === '.' ? 'empty' : l}${CENTRES.has(i) ? ' is-centre' : ''}${unsure?.has(i) ? ' is-unsure' : ''}`;
        const text = letters && l !== '.' ? { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }[l] : null;
        if (!interactive) return <span key={i} className={cls}>{text}</span>;
        return (
          <button
            key={i}
            type="button"
            className={cls}
            aria-label={stickerLabel(i, l, unsure?.has(i))}
            aria-disabled={CENTRES.has(i) || undefined}
            onClick={() => paint(i)}
            onKeyDown={(e) => {
              const f = KEY_TO_FACE[e.key.toLowerCase()];
              if (f && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); paint(i, f); }
            }}
          >
            {text}
          </button>
        );
      })}
    </span>
  );
  const title = `${FACE_NAME[face]} (${COLOR_NAME[face]})`;
  if (onPick) {
    return (
      <button
        type="button"
        className={`ed-face ed-face-${face}${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        aria-label={`Edit the ${title} face`}
        onClick={() => onPick(face)}
      >
        {grid}
      </button>
    );
  }
  return (
    <div className={`ed-face ed-face-${face}${big ? ' is-big' : ''}`} role="group" aria-label={`${title} face`}>
      {grid}
      {!big && <span className="ed-face-name" aria-hidden="true">{FACE_NAME[face]}</span>}
    </div>
  );
}

export default function CubeEditor({ open, start, letters, onClose, onUse, returnTo }) {
  const ref = useRef(null);
  const [draft, setDraft] = useState(start.split(''));
  const [colour, setColour] = useState('U');
  const [face, setFace] = useState('F');
  const [error, setError] = useState(null);
  const [mode, setMode] = useState('tap'); // tap | camera
  const [unsure, setUnsure] = useState(() => new Set());
  const [fix, setFix] = useState(null);
  const [note, setNote] = useState(null);
  const narrow = useNarrow();

  // when it closes, focus goes back to the button that opened it (Safari does not focus
  // clicked buttons, so the dialog cannot do that by itself there)
  const wasOpen = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      wasOpen.current = true;
      setDraft(start.split(''));
      setError(null);
      setMode('tap');
      setUnsure(new Set());
      setFix(null);
      setNote(null);
      d.showModal?.();
    } else if (!open) {
      if (d.open) d.close();
      if (wasOpen.current) {
        wasOpen.current = false;
        returnTo?.current?.focus();
      }
    }
  }, [open, start, returnTo]);

  const counts = Object.fromEntries(FACES.map((f) => [f, draft.filter((l) => l === f).length]));

  const paint = (i, f = colour) => {
    if (CENTRES.has(i)) return;
    setError(null);
    setFix(null);
    if (unsure.has(i)) setUnsure((u) => { const n = new Set(u); n.delete(i); return n; });
    setDraft((d) => d.map((l, k) => (k === i ? (l === f && f === colour ? '.' : f) : l)));
  };
  const reset = (to) => { setError(null); setFix(null); setNote(null); setUnsure(new Set()); setDraft(to.split('')); };

  // the camera scan ends here: fill in what it read, mark the doubtful stickers, check it
  const scanned = ({ letters, unsure: doubtful }) => {
    setDraft(letters.split(''));
    setUnsure(new Set(doubtful));
    setMode('tap');
    const check = validateCube(letters);
    const marked = doubtful.length
      ? `${doubtful.length} sticker${doubtful.length === 1 ? ' is' : 's are'} marked with a dashed ring: check ${doubtful.length === 1 ? 'it' : 'them'} against your cube.`
      : 'Check the colours against your cube.';
    if (check.ok) {
      setError(null);
      setFix(null);
      setNote(`Scan done. ${marked} Then press Use this cube.`);
      return;
    }
    setNote(`Scan done. ${marked}`);
    setError(check.message);
    setFix(findSideTurnFix(letters));
  };
  const applyFix = () => {
    setDraft(fix.cube.split(''));
    setUnsure(new Set());
    setFix(null);
    setError(null);
    setNote('Fixed. Check the colours, then press Use this cube.');
  };
  const fixText = fix && Object.entries(fix.turns)
    .map(([f, t]) => `the ${FACE_NAME[f]} (${COLOR_NAME[f]}) side ${TURN_WORDS[t]}`).join(' and ');
  const clear = () => reset(SOLVED.split('').map((l, i) => (CENTRES.has(i) ? l : '.')).join(''));

  const submit = (e) => {
    e.preventDefault();
    const cube = draft.join('');
    const check = validateCube(cube);
    if (!check.ok) { setError(check.message); return; }
    onUse(cube);
  };

  return (
    <dialog ref={ref} className="editor" aria-labelledby="ed-title" onClose={onClose} onCancel={onClose}>
      <form className="editor-body" onSubmit={submit}>
        <header className="editor-head">
          <div>
            <h2 id="ed-title">Enter my own cube</h2>
            <p className="editor-hold">
              Hold your cube with the <strong>green centre facing you</strong> and the <strong>white centre on top</strong>.
              {mode === 'tap' ? ' Pick a colour, then tap the stickers. The centres are fixed.' : ' Show the camera one side at a time.'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close without changing the cube">
            <Icon name="close" />
          </button>
        </header>

        <div className="seg ed-modes" role="radiogroup" aria-label="How to enter the cube">
          <button type="button" role="radio" aria-checked={mode === 'tap'} className="seg-btn" onClick={() => setMode('tap')}>
            Tap the colours
          </button>
          <button type="button" role="radio" aria-checked={mode === 'camera'} className="seg-btn" onClick={() => { setMode('camera'); setError(null); setNote(null); }}>
            Use the camera
          </button>
        </div>

        {mode === 'camera' && open && <CameraScan onDone={scanned} onCancel={() => setMode('tap')} />}

        {mode === 'tap' && (<>
        {note && <p className="editor-note" role="status">{note}</p>}
        <div className="palette" role="radiogroup" aria-label="Colour to paint">
          {FACES.map((f) => {
            const left = 9 - counts[f];
            const note = left > 0 ? `${left} left` : left === 0 ? 'done' : `${-left} too many`;
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={colour === f}
                className={`swatch${left < 0 ? ' is-over' : ''}`}
                onClick={() => setColour(f)}
                aria-label={`${COLOR_NAME[f]}, ${note}`}
              >
                <span className={`swatch-chip st-${f}`} aria-hidden="true" />
                <span className="swatch-text" aria-hidden="true">
                  <span className="swatch-name">{COLOR_NAME[f]}</span>
                  <span className="swatch-left">{note}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className={`net${narrow ? ' is-map' : ''}`}>
          {['U', 'L', 'F', 'R', 'B', 'D'].map((f) => (
            <Face
              key={f}
              face={f}
              draft={draft}
              paint={paint}
              letters={letters}
              interactive={!narrow}
              unsure={unsure}
              selected={narrow && face === f}
              onPick={narrow ? setFace : null}
            />
          ))}
        </div>

        {narrow && (
          <div className="ed-zoom">
            <p className="ed-zoom-title"><strong>{FACE_NAME[face][0].toUpperCase() + FACE_NAME[face].slice(1)} face ({COLOR_NAME[face]} centre).</strong> {HINT[face]}</p>
            <Face face={face} draft={draft} paint={paint} letters={letters} unsure={unsure} interactive big />
          </div>
        )}
        {!narrow && (
          <p className="editor-tip">
            For the top, tilt the cube towards you. For the bottom, tilt it away. For the sides, turn it left or right
            and keep white on top. Tip: on a focused sticker, press W, R, G, Y, O or B.
          </p>
        )}

        {error && (
          <div className="editor-error" role="alert">
            <p>{error}</p>
            {fix && (
              <p className="editor-fix">
                It works if {fixText}.{' '}
                <button type="button" className="link-btn" onClick={applyFix}>Turn it and use that</button>
              </p>
            )}
          </div>
        )}
        </>)}

        <footer className="editor-actions">
          {mode === 'tap' && (<>
            <button type="button" className="btn btn--quiet" onClick={() => reset(SOLVED)}>Start from solved</button>
            <button type="button" className="btn btn--quiet" onClick={clear}>Clear stickers</button>
          </>)}
          <span className="editor-gap" />
          <button type="button" className="btn btn--secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={mode !== 'tap'}>Use this cube</button>
        </footer>
      </form>
    </dialog>
  );
}
