// Runs public/solver/cube.js and solve.js in one node:vm context, the way the worker's
// importScripts runs them in one global scope. They are old-style scripts, not modules.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

let Cube = null;

export function loadCubejs() {
  if (Cube) return Cube;
  const context = vm.createContext({});
  for (const file of ['cube.js', 'solve.js']) {
    const url = new URL(`../public/solver/${file}`, import.meta.url);
    vm.runInContext(readFileSync(url, 'utf8'), context, { filename: file });
  }
  Cube = context.Cube;
  Cube.initSolver();
  return Cube;
}
