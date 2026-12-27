import { FACES, COLOR_NAME } from '../cube/model.js';
import { moveLabel } from '../cube/explain.js';

const ROWS = [['', 'clockwise'], ["'", 'counterclockwise'], ['2', 'half turn']];

/** The 18 face turns: one column per face, rows for clockwise, counterclockwise and half. */
export default function MovePad({ onMove }) {
  return (
    <div className="pad" role="group" aria-label="Turn a face">
      {ROWS.map(([suffix]) =>
        FACES.map((f) => {
          const m = f + suffix;
          return (
            <button
              key={m}
              type="button"
              className={`pad-btn pad-${f}`}
              onClick={() => onMove(m)}
              aria-label={`${m}: ${moveLabel(m)} (${COLOR_NAME[f]})`}
              title={moveLabel(m)}
            >
              <span className="pad-dot" aria-hidden="true" />
              {m}
            </button>
          );
        }),
      )}
    </div>
  );
}
