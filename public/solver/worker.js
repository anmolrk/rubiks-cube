/* The solver worker. A classic worker (not a module): cube.js and solve.js from cubejs 1.3.2
   and engine.js and search.js are old-style scripts sharing one global scope, so they are
   loaded with importScripts.

   Messages in:  { cmd: 'init' }                    builds the tables (a second or two)
                 { cmd: 'solve', id, cube }         cube is the 54-letter string, faces U R F D L B
                 { cmd: 'trace', id, cube, moves }  the maths numbers for another solution
   Messages out: { cmd: 'ready', ms, tables, starts }  tables (about 6 MB) and starts for the pool
                 { cmd: 'solution', id, result }      result of firstSolution in search.js
                 { cmd: 'trace', id, result }         { split, trace }
                 { cmd: 'error', id, message } */
importScripts('cube.js', 'solve.js', 'engine.js', 'search.js');

var tables = null;
var engine = null;

function init() {
  if (engine) return;
  var t = Date.now();
  Cube.initSolver();
  tables = CubeEngine.makeTables(Cube);
  engine = CubeEngine.create(tables);
  self.postMessage({ cmd: 'ready', ms: Date.now() - t, tables: tables, starts: CubeEngine.starts() });
}

self.onmessage = function (event) {
  var msg = event.data || {};
  try {
    if (msg.cmd === 'init') {
      init();
    } else if (msg.cmd === 'solve') {
      init();
      var result = firstSolution(engine, msg.cube);
      if (!result) throw new Error('No solution found within 22 moves.');
      self.postMessage({ cmd: 'solution', id: msg.id, result: result });
    } else if (msg.cmd === 'trace') {
      init();
      self.postMessage({ cmd: 'trace', id: msg.id, result: traceOf(msg.cube, msg.moves) });
    }
  } catch (err) {
    self.postMessage({ cmd: 'error', id: msg.id, message: String((err && err.message) || err) });
  }
};
