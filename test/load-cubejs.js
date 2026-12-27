// Runs public/solver/cube.js, solve.js, engine.js and search.js in one node:vm context, the way the worker's
// importScripts runs them in one global scope. They are old-style scripts, not modules.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

let context = null;

/** The shared context: { Cube, CubeEngine, firstSolution, traceOf, phaseSplit, engine, tables },
    with the solver tables built. */
export function loadSolver() {
  if (context) return context;
  context = vm.createContext({});
  for (const file of ['cube.js', 'solve.js', 'engine.js', 'search.js']) {
    const url = new URL(`../public/solver/${file}`, import.meta.url);
    vm.runInContext(readFileSync(url, 'utf8'), context, { filename: file });
  }
  context.Cube.initSolver();
  context.tables = context.CubeEngine.makeTables(context.Cube);
  context.engine = context.CubeEngine.create(context.tables);
  return context;
}

export function loadCubejs() {
  return loadSolver().Cube;
}
