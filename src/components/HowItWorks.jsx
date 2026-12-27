import { FACES, COLOR_NAME, FACE_NAME } from '../cube/model.js';
import { CUBEJS_URL as CUBEJS, PYTHON_REPO_URL as PYTHON_REPO } from '../site.js';

export default function HowItWorks({ cube, embed }) {
  // links open in the same tab; inside the portfolio's frame (#embed=1) GitHub cannot be shown in
  // the frame, so there they open a new tab (the frame allows popups, not leaving the page)
  const out = embed ? { target: '_blank', rel: 'noreferrer' } : {};
  return (
    <section className="section" id="how" aria-labelledby="how-title">
      <div className="section-head">
        <p className="eyebrow">How it works</p>
        <h2 id="how-title" className="section-title">54 letters, two phases</h2>
      </div>

      <div className="how-grid">
        <article className="card how-card">
          <h3>The cube as 54 letters</h3>
          <p>
            Each sticker is written as the letter of the face whose centre has its colour. The faces go in the order
            U R F D L B, nine letters each, read left to right and top to bottom.
          </p>
          <ul className="legend">
            {FACES.map((f) => (
              <li key={f}>
                <span className={`legend-chip st-${f}`} aria-hidden="true" />
                <span className="mono">{f}</span> {FACE_NAME[f]}, {COLOR_NAME[f]}
              </li>
            ))}
          </ul>
          <p className="how-label">The cube on this page right now:</p>
          <p className="facelets mono" aria-label="The cube as 54 letters">
            {FACES.map((f, n) => <span key={f}>{cube.slice(n * 9, n * 9 + 9)}</span>)}
          </p>
        </article>

        <article className="card how-card">
          <h3>Two phases</h3>
          <p>
            The solver uses Herbert Kociemba&apos;s two-phase method. Phase one turns the cube until every corner and
            edge is the right way round and the middle-layer edges are back in the middle layer. From there, phase two
            finishes the cube using only turns of the top and bottom and half turns of the four sides.
          </p>
          <p>
            Both phases look moves up in large tables. Building those tables takes a second or two, so it happens in
            the background while the page loads. The first answer comes in a few milliseconds, usually about 20
            moves for a well-scrambled cube. Then several workers keep going: one search looks for shorter answers,
            another rules out short lengths one by one. When they meet, the answer is proven to be the shortest.
          </p>
        </article>

        <article className="card how-card">
          <h3>Why some cubes are impossible</h3>
          <p>
            Only one in twelve ways of putting the stickers on can be reached by turning. A single corner twisted in
            place, a single edge flipped, or just two pieces swapped can never be undone by turning the faces. This
            happens after a cube pops apart and goes back together wrongly, or when one sticker is entered wrong.
          </p>
          <p>
            Before it asks the solver, the page checks the colour counts, the centres, that every corner and edge is
            there exactly once, and then twist, flip and swaps. It also plays every solution on a copy of the cube and
            only shows it if that copy ends up solved.
          </p>
        </article>
      </div>

      <div className="card how-origin">
        <h3>Where it started</h3>
        <p>
          The first version was a Python desktop app with colour input, move buttons, the kociemba solver and a timer.
          This one keeps those ideas and runs in the browser.{' '}
          <a href={PYTHON_REPO} {...out}>See the Python version on GitHub</a>.
        </p>
        <p>
          Solving is done by <a href={CUBEJS} {...out}>cubejs</a> 1.3.2, a JavaScript version
          of the two-phase method by Petri Lehtinen and Ludovic Fernandez, used under the MIT licence.
        </p>
      </div>
    </section>
  );
}
