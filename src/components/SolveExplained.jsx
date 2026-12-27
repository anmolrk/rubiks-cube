// "How this cube was solved": the real numbers of this solve, from the worker's search
// (search.js). Simple words first; "Show the maths" adds the numbers after every move.
// Rows are linked to the player: the current move is marked, a click jumps to it.

import { useState } from 'react';

const ALL_CUBES = '43,252,003,274,489,856,000';
const PHASE1_CASES = '2,217,093,120'; // 2187 x 2048 x 495
const PHASE2_CUBES = '19,508,428,800'; // 8! x 8! x 4! / 2
const PHASE2_MOVES = new Set(['U', "U'", 'U2', 'D', "D'", 'D2', 'R2', 'L2', 'F2', 'B2']);

/** Phase 1 ends after the last move that is not U, D or a half turn. */
export function phaseSplit(moves) {
  for (let i = moves.length - 1; i >= 0; i--) if (!PHASE2_MOVES.has(moves[i])) return i + 1;
  return 0;
}

import { seconds } from './SearchPanel.jsx';

const n = (x) => x.toLocaleString('en-US');
const list = (moves) => moves.join(' ');
const turns = (k) => (k === 1 ? 'One turn' : `${k} turns`);
const range = (a, b) => (a === b ? `move ${a}` : `moves ${a} to ${b}`);

function time(ms) {
  if (ms == null) return 'a moment';
  if (ms < 1) return 'under a millisecond';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} seconds`;
}

/** The pool's log as lines. Lengths ruled out one after another are joined into one line. */
export function timelineLines(log) {
  const lines = [];
  for (let k = 0; k < log.length; k++) {
    const e = log[k];
    if (e.type === 'ruledOut') {
      let last = e;
      while (log[k + 1]?.type === 'ruledOut') last = log[++k];
      lines.push({ ms: last.ms, text: `ruled out: ${last.length === 0 ? '0 moves' : `${last.length} moves or fewer`}` });
    } else if (e.type === 'first') {
      lines.push({ ms: e.ms, text: `first solution, ${e.length} move${e.length === 1 ? '' : 's'}` });
    } else if (e.type === 'shorter') {
      lines.push({ ms: e.ms, text: `${e.length} move${e.length === 1 ? '' : 's'}` });
    } else if (e.type === 'proven') {
      lines.push({ ms: e.ms, text: `proven: ${e.length} move${e.length === 1 ? ' is' : 's is'} the shortest` });
    }
  }
  return lines;
}

function Row({ i, move, cells, current, onGoto, label }) {
  const isStart = i === 0;
  return (
    <tr
      className={current ? 'is-current' : undefined}
      aria-current={current ? 'step' : undefined}
      onClick={() => onGoto(i)}
    >
      <th scope="row">
        <button type="button" className="row-btn" onClick={(e) => { e.stopPropagation(); onGoto(i); }} aria-label={label ? `Go to the ${label.toLowerCase()}` : isStart ? 'Go to the start' : `Go to move ${i}, ${move}`}>
          {label || (isStart ? 'Start' : <><span className="row-num">{i}.</span> <span className="mono">{move}</span></>)}
        </button>
      </th>
      {cells.map((c, k) => <td key={k} className="mono">{c}</td>)}
    </tr>
  );
}

export default function SolveExplained({ solution, search, onGoto }) {
  const [maths, setMaths] = useState(false);
  const { moves, start, index, info = {} } = solution;
  const total = moves.length;
  const split = info.split ?? phaseSplit(moves);
  const p1 = moves.slice(0, split);
  const p2 = moves.slice(split);
  const trace = info.trace?.length === total + 1 ? info.trace : null;
  const live = search?.cube === start && search.log?.length ? search : null;
  const low = live ? live.ruledOut + 1 : null;
  const high = live ? live.best.length : null;

  return (
    <details className="card explain">
      <summary>How this cube was solved</summary>
      <div className="explain-body">
        <label className="switch explain-switch">
          <input type="checkbox" checked={maths} onChange={() => setMaths((m) => !m)} />
          <span className="switch-track" aria-hidden="true" />
          Show the maths
        </label>

        <section>
          <h3>The start</h3>
          <p>This cube, written as 54 letters (one per sticker, faces U R F D L B):</p>
          <p className="facelets mono">{[0, 1, 2, 3, 4, 5].map((k) => <span key={k}>{start.slice(k * 9, k * 9 + 9)}</span>)}</p>
          <p>It is one of {ALL_CUBES} possible cubes.</p>
        </section>

        <section>
          <h3>Phase 1</h3>
          <p>
            Phase 1 brings three numbers to 0: how the corners are twisted, how the edges are flipped, and where the
            four middle-layer edges are.
          </p>
          {split === 0 ? (
            <p>Phase 1 needed no moves: all three numbers were already 0.</p>
          ) : p2.length === 0 ? (
            <p>
              {turns(split)}, <span className="mono">{list(p1)}</span>, {split === 1 ? 'brings' : 'bring'} all three numbers to 0
              and {split === 1 ? 'solves' : 'solve'} the cube.
            </p>
          ) : (
            <p>
              {turns(split)} ({range(1, split)}): <span className="mono">{list(p1)}</span>. After {split === 1 ? 'it' : 'them'}, all
              three numbers are 0.
            </p>
          )}
          {maths && (
            <>
              <p className="explain-maths">
                Corner twist goes from 0 to 2186, edge flip from 0 to 2047, and the places of the four middle-layer
                edges from 0 to 494. Together that is 2187 × 2048 × 495 = {PHASE1_CASES} cases. Phase 1 may use any
                turn, and it ends after the last move that is not U, D or a half turn.
              </p>
              {trace && (
                <div className="explain-table">
                  <table>
                    <caption className="sr-only">Phase 1 numbers after each move</caption>
                    <thead><tr><th scope="col">Move</th><th scope="col">Twist</th><th scope="col">Flip</th><th scope="col">Middle edges</th></tr></thead>
                    <tbody>
                      {trace.slice(0, split + 1).map((t, i) => (
                        <Row key={i} i={i} move={moves[i - 1]} cells={[t.twist, t.flip, t.slice]} current={i === index} onGoto={onGoto} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>

        <section>
          <h3>Phase 2</h3>
          {p2.length === 0 ? (
            <p>Phase 2 needed no moves: after phase 1 the cube was already solved.</p>
          ) : (
            <p>
              From here only U, D and half turns of the other sides are needed, so {PHASE2_CUBES} cubes are left
              instead of 43 quintillion. {turns(p2.length)} ({range(split + 1, total)}): <span className="mono">{list(p2)}</span>.
            </p>
          )}
          {maths && trace && p2.length > 0 && (
            <div className="explain-table">
              <table>
                <caption className="sr-only">Pieces in their place after each phase 2 move</caption>
                <thead><tr><th scope="col">Move</th><th scope="col">Corners in place</th><th scope="col">Edges in place</th></tr></thead>
                <tbody>
                  {trace.slice(split).map((t, k) => {
                    const i = split + k;
                    return <Row key={i} i={i} move={moves[i - 1]} label={k === 0 ? 'Start of phase 2' : null} cells={[`${t.corners} / 8`, `${t.edges} / 12`]} current={i === index} onGoto={onGoto} />;
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h3>The search</h3>
          <p>
            The quick answer came after checking {info.positions != null ? n(info.positions) : 'some'} positions
            in {time(info.ms)}. It is quick because each phase is kept short, but the shortest way through two phases
            is not always the shortest way overall. So the page keeps searching.
          </p>
          {live && (
            <ol className="explain-timeline">
              {timelineLines(live.log).map((l, k) => (
                <li key={k}><span className="mono">{seconds(l.ms)}</span> {l.text}</li>
              ))}
            </ol>
          )}
          <p>
            Two searches run side by side. One looks for shorter solutions with the same two phases, starting from
            6 sides of the cube: held 3 ways, and the same 3 for the moves played backwards. Each side gives a
            different start, and one of them often leads to a shorter answer. The other search rules lengths out:
            a length is ruled out when every way of making that many moves was checked and none solves the cube.
          </p>
          <p>
            It can skip most of those ways because its tables say how many moves are needed at least. When the
            two searches meet, the solution is proven to be the shortest.
          </p>
          {maths && (
            <>
              <p className="explain-maths">
                Lower limit ≤ shortest ≤ upper limit
                {live ? `: ${low} ≤ shortest ≤ ${high}` : ''}. The lower limit is one more than the longest length
                ruled out, the upper limit is the best solution found. Proven means the two are equal.
              </p>
              <p className="explain-maths">
                There are 18 turns, but turning the same side twice in a row is never useful, and two opposite sides
                need only one order. That leaves about 13.3 useful moves at each step, so each length is about 13
                times more work than the one before.
              </p>
              <p className="explain-maths">
                The rule for cutting a branch: if the table says at least h moves are needed and fewer than h moves
                are left, stop there.
              </p>
            </>
          )}
        </section>
      </div>
    </details>
  );
}
