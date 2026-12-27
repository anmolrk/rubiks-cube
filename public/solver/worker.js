/* Classic worker (not a module): cube.js and solve.js from cubejs 1.3.2 are old-style
   scripts that attach Cube to the global scope, so they are loaded with importScripts.

   Messages in:  { cmd: 'init' }            builds the solver tables (takes a second or two)
                 { cmd: 'solve', id, cube } cube is the 54-letter string, faces U R F D L B
   Messages out: { cmd: 'ready', ms }
                 { cmd: 'solution', id, result } result from searchCube in search.js:
                   { moves, proven, positions, ms, tried, split, trace }
                 { cmd: 'error', id, message } */
importScripts('cube.js', 'solve.js', 'search.js');

var ready = false;

function init() {
  if (ready) return;
  var t = Date.now();
  Cube.initSolver();
  ready = true;
  self.postMessage({ cmd: 'ready', ms: Date.now() - t });
}

self.onmessage = function (event) {
  var msg = event.data || {};
  try {
    if (msg.cmd === 'init') {
      init();
    } else if (msg.cmd === 'solve') {
      init();
      var result = searchCube(msg.cube);
      self.postMessage({ cmd: 'solution', id: msg.id, result: result });
    }
  } catch (err) {
    self.postMessage({ cmd: 'error', id: msg.id, message: String((err && err.message) || err) });
  }
};
