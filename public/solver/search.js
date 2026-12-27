/* Finds a short solution with the changed solve.js. A classic script like cube.js and
   solve.js: the worker loads it with importScripts, the Node tests run it in node:vm.

   searchCube(cubeString, options) returns
     { moves, proven, positions, ms, tried: [{ depth, result }], trace }
   1. Try maxDepth 0, 1, 2, ... for about 0.3 s. The first solution found is a shortest one.
   2. If that runs out of time, take a normal solution (maxDepth 22, no deadline), then ask
      for one move less until about 1 s has passed in total. Keep the best one.
   proven: step 1 found it, or one move less was searched completely and gave nothing.
   trace: after each move (index 0 = the start), the numbers the maths section shows. */
(function (root) {
  'use strict';

  var PHASE2 = { U: 1, "U'": 1, U2: 1, D: 1, "D'": 1, D2: 1, R2: 1, L2: 1, F2: 1, B2: 1 };

  function count(moves) {
    return moves === '' ? 0 : moves.split(' ').length;
  }

  // Every piece in its place, the right way round
  function placed(cube) {
    var corners = 0, edges = 0, i;
    for (i = 0; i < 8; i++) if (cube.cp[i] === i && cube.co[i] === 0) corners++;
    for (i = 0; i < 12; i++) if (cube.ep[i] === i && cube.eo[i] === 0) edges++;
    return { corners: corners, edges: edges };
  }

  function trace(Cube, cubeString, moves) {
    var cube = Cube.fromString(cubeString);
    var list = moves === '' ? [] : moves.split(' ');
    var out = [];
    for (var i = 0; i <= list.length; i++) {
      if (i > 0) cube.move(list[i - 1]);
      var p = placed(cube);
      out.push({
        twist: cube.twist(),
        flip: cube.flip(),
        slice: (cube.FRtoBR() / 24) | 0,
        corners: p.corners,
        edges: p.edges,
      });
    }
    return out;
  }

  /** Moves 0 .. split-1 are phase 1: up to the last move that is not U, D or a half turn. */
  function phaseSplit(moves) {
    var list = moves === '' ? [] : moves.split(' ');
    for (var i = list.length - 1; i >= 0; i--) if (!PHASE2[list[i]]) return i + 1;
    return 0;
  }

  function searchCube(cubeString, options) {
    var Cube = root.Cube;
    var o = options || {};
    var now = o.now || Date.now;
    var firstMs = o.firstMs == null ? 300 : o.firstMs;
    var totalMs = o.totalMs == null ? 1000 : o.totalMs;
    var start = now();
    var stats = { positions: 0 };
    var tried = [];
    var cube = Cube.fromString(cubeString);
    var best = null;
    var proven = false;
    var noneUpTo = -1; // every length up to this one was fully searched without a solution
    var depth, answer;

    function attempt(maxDepth, deadline) {
      try {
        answer = cube.clone().solveUpright(maxDepth, deadline, stats);
      } catch (err) {
        if (err && err.timeout) {
          tried.push({ depth: maxDepth, result: 'timeout' });
          return 'timeout';
        }
        throw err;
      }
      tried.push({ depth: maxDepth, result: answer === null ? 'none' : 'found' });
      return answer === null ? 'none' : 'found';
    }

    // 1. shortest first
    for (depth = 0; depth <= 22; depth++) {
      var r = attempt(depth, start + firstMs);
      if (r === 'timeout') break;
      if (r === 'found') { best = answer; proven = true; break; }
      noneUpTo = depth;
    }

    // 2. a normal solution, then shorter ones while there is time
    if (best === null) {
      attempt(22, null);
      best = answer;
      while (count(best) - 1 > noneUpTo) {
        if (now() - start >= totalMs) break;
        var shorter = attempt(count(best) - 1, start + totalMs);
        if (shorter === 'timeout') break;
        if (shorter === 'none') { noneUpTo = count(best) - 1; break; }
        best = answer;
      }
      proven = count(best) - 1 <= noneUpTo;
    }

    return {
      moves: best,
      proven: proven,
      positions: stats.positions,
      ms: Math.round(now() - start),
      tried: tried,
      split: phaseSplit(best),
      trace: trace(Cube, cubeString, best),
    };
  }

  root.searchCube = searchCube;
  root.phaseSplit = phaseSplit;
})(this);
