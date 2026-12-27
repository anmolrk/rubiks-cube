// Talks to public/solver/worker.js. The worker builds its tables once (a second or two),
// so it is started after the first paint and the page stays usable meanwhile.

let worker = null;
let ready = null;
let nextId = 1;
const pending = new Map();
const listeners = new Set();
let status = 'idle'; // idle | loading | ready | failed
let poolData = null; // { tables, starts } from the worker, for the search pool

function setStatus(s) {
  status = s;
  listeners.forEach((fn) => fn(s));
}

export function solverStatus() {
  return status;
}

export function onSolverStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function startSolver() {
  if (ready) return ready;
  setStatus('loading');
  ready = new Promise((resolve, reject) => {
    try {
      worker = new Worker(`${import.meta.env.BASE_URL}solver/worker.js`);
    } catch (err) {
      setStatus('failed');
      reject(err);
      return;
    }
    worker.onmessage = ({ data }) => {
      if (data.cmd === 'ready') {
        poolData = { tables: data.tables, starts: data.starts };
        setStatus('ready');
        resolve();
      } else if (pending.has(data.id)) {
        const { ok, fail } = pending.get(data.id);
        pending.delete(data.id);
        if (data.cmd === 'solution' || data.cmd === 'trace') ok(data.result);
        else fail(new Error(data.message));
      }
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      setStatus('failed');
      reject(new Error('The solver could not start.'));
      pending.forEach(({ fail }) => fail(new Error('The solver stopped.')));
      pending.clear();
    };
    worker.postMessage({ cmd: 'init' });
  });
  ready.catch(() => {});
  return ready;
}

/** The tables and starts the search pool needs, once the solver is ready (else null). */
export function solverPoolData() {
  return poolData;
}

function ask(message) {
  return startSolver().then(
    () => new Promise((ok, fail) => {
      const id = nextId++;
      pending.set(id, { ok, fail });
      worker.postMessage({ ...message, id });
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          fail(new Error('The solver took too long.'));
        }
      }, 20000);
    }),
  );
}

/** The quick first solution: { moves, views, positions, ms, split, trace } (see search.js). */
export function askSolver(cube) {
  return ask({ cmd: 'solve', cube });
}

/** The maths numbers for another solution of the same cube: { split, trace }. */
export function askTrace(cube, moves) {
  return ask({ cmd: 'trace', cube, moves });
}
