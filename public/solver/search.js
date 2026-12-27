/* The quick first solution, and the numbers for "How this cube was solved".
   A classic script like cube.js, solve.js and engine.js: the solver worker loads it with
   importScripts, the Node tests run it in node:vm.

   firstSolution(engine, text) -> { moves, views, positions, ms, split, trace }
     'shorter' from engine.js with phase 1 depth 0, 1, 2 ..., all 6 views, at most 22 moves,
     stopping at the first hit. Not proven to be the shortest: the pool does that.
   traceOf(text, moves) -> { split, trace }
     after each move (index 0 = the start): twist(), flip(), FRtoBR() / 24 rounded down, and how
     many corners and edges are in their place. Phase 1 ends after the last move that is not
     U, D or a half turn. */
(function (root) {
  'use strict';

  var PHASE2 = { U: 1, "U'": 1, U2: 1, D: 1, "D'": 1, D2: 1, R2: 1, L2: 1, F2: 1, B2: 1 };

  function words(moves) {
    return typeof moves === 'string' ? (moves === '' ? [] : moves.split(' ')) : moves;
  }

  function phaseSplit(moves) {
    var list = words(moves);
    for (var i = list.length - 1; i >= 0; i--) if (!PHASE2[list[i]]) return i + 1;
    return 0;
  }

  // Every piece in its place, the right way round
  function placed(cube) {
    var corners = 0, edges = 0, i;
    for (i = 0; i < 8; i++) if (cube.cp[i] === i && cube.co[i] === 0) corners++;
    for (i = 0; i < 12; i++) if (cube.ep[i] === i && cube.eo[i] === 0) edges++;
    return { corners: corners, edges: edges };
  }

  function traceOf(text, moves) {
    var list = words(moves);
    var cube = root.Cube.fromString(text);
    var out = [];
    for (var i = 0; i <= list.length; i++) {
      if (i > 0) cube.move(list[i - 1]);
      var p = placed(cube);
      out.push({ twist: cube.twist(), flip: cube.flip(), slice: (cube.FRtoBR() / 24) | 0, corners: p.corners, edges: p.edges });
    }
    return { split: phaseSplit(list), trace: out };
  }

  function firstSolution(engine, text) {
    var t0 = Date.now();
    var views = root.CubeEngine.startOf(root.Cube, text);
    var positions = 0;
    for (var depth = 0; depth <= 22; depth++) {
      for (var view = 0; view < 6; view++) {
        var r = engine.shorter({ views: views, view: view, depth: depth, start: null, limit: 22 });
        positions += r.positions;
        if (r.moves) {
          var t = traceOf(text, r.moves);
          return { moves: r.moves.join(' '), views: views, positions: positions, ms: Date.now() - t0, split: t.split, trace: t.trace };
        }
      }
    }
    return null;
  }

  root.firstSolution = firstSolution;
  root.traceOf = traceOf;
  root.phaseSplit = phaseSplit;
})(this);
