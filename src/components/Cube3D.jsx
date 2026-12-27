// The cube in CSS 3D: 26 cubies, each a box of 6 faces with a sticker on the outside ones.
// A layer turn rotates the wrappers of the 9 cubies in that layer with the Web Animations
// API; when it ends, the parent drops the move from its queue, the stickers get their new
// colours and the rotation is removed in the same frame, so nothing jumps.

import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { FACES, NORMAL, STICKERS, COLOR_NAME, FACE_NAME } from '../cube/model.js';

const INITIAL = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }; // colour initials

const CUBIES = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const faces = FACES.map((f) => {
        const n = NORMAL[f];
        const i = STICKERS.findIndex((s) => s.normal === n && s.pos[0] === x && s.pos[1] === y && s.pos[2] === z);
        return [f, i];
      });
      CUBIES.push({ pos: [x, y, z], faces });
    }
  }
}

// Model axes are y-up; CSS is y-down. A clockwise face turn is +90deg about (nx, -ny, nz).
function cssTurn(move) {
  const [nx, ny, nz] = NORMAL[move[0]];
  const angle = move.endsWith('2') ? 180 : move.endsWith("'") ? -90 : 90;
  return { axis: `${nx}, ${-ny}, ${nz}`, angle };
}

function inLayer(pos, move) {
  const n = NORMAL[move[0]];
  return pos[0] * n[0] + pos[1] * n[1] + pos[2] * n[2] === 1;
}

const Cubies = memo(function Cubies({ shown, letters, refs }) {
  return CUBIES.map((c, k) => (
    <div className="turn" key={k} ref={(el) => { refs.current[k] = el; }}>
      <div className="cubie" style={{ '--x': c.pos[0], '--y': -c.pos[1], '--z': c.pos[2] }}>
        {c.faces.map(([f, i]) => (
          <div key={f} className={`face face-${f}`}>
            {i >= 0 && (
              <span className={`st st-${shown[i]}`}>{letters ? INITIAL[shown[i]] : null}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  ));
});

function describe(cube) {
  return ['F', 'U', 'R', 'B', 'L', 'D'].map((f) => {
    const start = FACES.indexOf(f) * 9;
    const counts = {};
    for (const l of cube.slice(start, start + 9)) counts[l] = (counts[l] || 0) + 1;
    const parts = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([l, n]) => `${n} ${COLOR_NAME[l]}`);
    return `${FACE_NAME[f]} face, ${COLOR_NAME[f]} centre: ${parts.join(', ')}`;
  });
}

export default function Cube3D({ cube, current, onDone, letters }) {
  const shown = current ? current.before : cube;
  const refs = useRef([]);
  const running = useRef([]);
  const [view, setView] = useState({ x: -26, y: -38 });
  const [moved, setMoved] = useState(false);
  const drag = useRef(null);

  useLayoutEffect(() => {
    running.current.forEach((a) => a.cancel());
    running.current = [];
    if (!current) return undefined;
    let live = true;
    const { axis, angle } = cssTurn(current.move);
    const els = CUBIES.map((c, k) => (inLayer(c.pos, current.move) ? refs.current[k] : null)).filter(Boolean);
    if (!current.duration || !els[0]?.animate) {
      onDone();
      return undefined;
    }
    running.current = els.map((el) => el.animate(
      [{ transform: `rotate3d(${axis}, 0deg)` }, { transform: `rotate3d(${axis}, ${angle}deg)` }],
      { duration: current.duration, easing: 'cubic-bezier(.35, .05, .25, 1)', fill: 'forwards' },
    ));
    running.current[0].finished.then(() => { if (live) onDone(); }, () => {});
    return () => { live = false; };
  }, [current, onDone]);

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, ...view };
    setMoved(true);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const x = Math.max(-85, Math.min(85, d.x - (e.clientY - d.py) * 0.45));
    const y = d.y + (e.clientX - d.px) * 0.45;
    setView({ x, y });
  };
  const endDrag = () => { drag.current = null; };

  const onKeyDown = useCallback((e) => {
    const step = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [15, 0], ArrowDown: [-15, 0] }[e.key];
    if (!step) return;
    e.preventDefault();
    setMoved(true);
    setView((v) => ({ x: Math.max(-85, Math.min(85, v.x + step[0])), y: v.y + step[1] }));
  }, []);

  return (
    <div className="stage">
      <div
        className="scene"
        tabIndex={0}
        role="group"
        aria-roledescription="3D cube"
        aria-label="The cube. Drag, or use the arrow keys, to look around it."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <div className={moved ? 'sway' : 'sway is-idle'}>
          <div className="cube" style={{ transform: `rotateX(${view.x}deg) rotateY(${view.y}deg)` }}>
            <Cubies shown={shown} letters={letters} refs={refs} />
          </div>
        </div>
        <div className="cube-shadow" aria-hidden="true" />
      </div>
      <ul className="sr-only">
        {describe(cube).map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  );
}
