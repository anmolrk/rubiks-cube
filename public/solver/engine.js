/* Two searches that together close in on the shortest solution. Classic script.
   CubeEngine.makeTables(Cube)      typed copies of the cubejs tables (after Cube.initSolver())
   CubeEngine.startOf(Cube, text)   the cube seen in 6 ways: 3 ways to hold it, and its inverse
   CubeEngine.create(tables)        { shorter(task), prove(task) }, needs only the tables */
(function (root) {
  'use strict';
  var NAMES = [], IDX = {}, HALF = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16], isHalf = new Uint8Array(18);
  'URFDLB'.split('').forEach(function (f) { ['', '2', "'"].forEach(function (p) { IDX[f + p] = NAMES.length; NAMES.push(f + p); }); });
  HALF.forEach(function (m) { isHalf[m] = 1; });
  // Holding the cube another way renames the faces: U>R>F>U and D>L>B>D
  var TURN = { U: 'R', R: 'F', F: 'U', D: 'L', L: 'B', B: 'D' };
  var next = NAMES.map(function (n) { return IDX[TURN[n[0]] + n.slice(1)]; });
  var prev = []; next.forEach(function (to, from) { prev[to] = from; });
  // Never the same face twice in a row, and opposite faces in one order only
  function allowed(list) {
    var out = [];
    for (var f = 0; f < 7; f++) out.push(list.filter(function (m) { var g = (m / 3) | 0; return f === 6 || (g !== f && g + 3 !== f); }));
    return out;
  }
  var N1 = allowed(NAMES.map(function (_, i) { return i; })), N2 = allowed(HALF);

  function makeTables(Cube) {
    var M = Cube.moveTables, P = Cube.pruningTables, i, j;
    function flat(t) { var a = new Uint16Array(t.length * 18); for (i = 0; i < t.length; i++) for (j = 0; j < 18; j++) a[i * 18 + j] = t[i][j]; return a; }
    function bytes(t, n) { var a = new Uint8Array(n); for (i = 0; i < n; i++) a[i] = (t[i >> 3] >>> ((i & 7) << 2)) & 15; return a; }
    var T = { tw: flat(M.twist), fl: flat(M.flip), fr: flat(M.FRtoBR), co: flat(M.URFtoDLF), ed: flat(M.URtoDF), ul: flat(M.URtoUL), df: flat(M.UBtoDF), pa: flat(M.parity),
      sl: new Uint16Array(495 * 18), mg: new Uint16Array(336 * 336),
      p1t: bytes(P.sliceTwist, 495 * 2187), p1f: bytes(P.sliceFlip, 495 * 2048),
      p2c: bytes(P.sliceURFtoDLFParity, 48 * 20160), p2e: bytes(P.sliceURtoDFParity, 48 * 20160) };
    for (i = 0; i < 495; i++) for (j = 0; j < 18; j++) T.sl[i * 18 + j] = (M.FRtoBR[i * 24][j] / 24) | 0;
    for (i = 0; i < 336; i++) for (j = 0; j < 336; j++) T.mg[i * 336 + j] = M.mergeURtoDF[i][j];
    return T;
  }

  function startOf(Cube, text) {
    var R = new Cube().move('x y'), Ri = new Cube().move("y' x'"), c = Cube.fromString(text), inv = new Cube(), i, out = [];
    for (i = 0; i < 8; i++) { inv.cp[c.cp[i]] = i; inv.co[c.cp[i]] = (3 - c.co[i]) % 3; }
    for (i = 0; i < 12; i++) { inv.ep[c.ep[i]] = i; inv.eo[c.ep[i]] = c.eo[i]; }
    [c, inv].forEach(function (x, inverse) {
      for (var turn = 0; turn < 3; turn++) {
        var fr = x.FRtoBR();
        out.push({ inverse: inverse, turn: turn, tw: x.twist(), fl: x.flip(), sl: (fr / 24) | 0, fr: fr, co: x.URFtoDLF(), pa: x.cornerParity(), ul: x.URtoUL(), df: x.UBtoDF() });
        var y = Ri.clone(); y.multiply(x); y.multiply(R); x = y;
      }
    });
    return out;
  }

  // Moves found for one of the 6 views, written for the real cube
  function forRealCube(view, moves) {
    var a = moves.map(function (m) { for (var i = 0; i < view.turn; i++) m = prev[m]; return m; });
    if (view.inverse) a = a.reverse().map(function (m) { return m % 3 === 1 ? m : m - (m % 3) + 2 - (m % 3); });
    return a.map(function (m) { return NAMES[m]; });
  }

  // Every way to start with 2 moves (243), so the work can be shared between workers
  function starts() { var out = []; N1[6].forEach(function (a) { N1[(a / 3) | 0].forEach(function (b) { out.push([a, b]); }); }); return out; }

  function create(T) {
    var P = new Uint8Array(40), positions = 0, limit = 0, found = null, view = null, tw = T.tw, fl = T.fl, sl = T.sl, fr = T.fr, co = T.co, ed = T.ed, pa = T.pa, p1t = T.p1t, p1f = T.p1f, p2c = T.p2c, p2e = T.p2e;
    function max(a, b) { return a > b ? a : b; }
    function h1(t, f, s) { return max(p1t[t * 495 + s], p1f[f * 495 + s]); }

    // Phase 1: exactly `left` more moves until twist, flip and slice are all 0
    function phase1(t, f, s, left, last, d) {
      positions++;
      if (left === 0) { if (t === 0 && f === 0 && s === 0 && !(d > 0 && isHalf[P[d - 1]])) startPhase2(d); return; }
      var L = N1[last];
      for (var i = 0; i < L.length && d < limit; i++) {
        var m = L[i], a = tw[t * 18 + m], b = fl[f * 18 + m], c = sl[s * 18 + m];
        if (p1t[a * 495 + c] >= left || p1f[b * 495 + c] >= left) continue;
        P[d] = m; phase1(a, b, c, left - 1, (m / 3) | 0, d + 1);
      }
    }
    function phase2Start(d) {
      var c = view.co, r = view.fr, p = view.pa, u = view.ul, w = view.df;
      for (var i = 0; i < d; i++) { var m = P[i]; c = co[c * 18 + m]; r = fr[r * 18 + m]; p = pa[p * 18 + m]; u = T.ul[u * 18 + m]; w = T.df[w * 18 + m]; }
      return [c, T.mg[u * 336 + w], r, p];
    }
    function startPhase2(d) {
      var q = phase2Start(d), c = q[0], e = q[1], r = q[2], p = q[3], room = limit - d < 11 ? limit - d : 11;
      for (var n = max(p2c[(c * 24 + r) * 2 + p], p2e[(e * 24 + r) * 2 + p]); n <= room; n++) if (phase2(c, e, r, p, n, d ? (P[d - 1] / 3) | 0 : 6, d)) return;
    }
    function phase2(c, e, r, p, left, last, d) {
      positions++;
      if (left === 0) { if (c || e || r || p) return false; found = Array.prototype.slice.call(P, 0, d); limit = d - 1; return true; }
      var L = N2[last];
      for (var i = 0; i < L.length; i++) {
        var m = L[i], a = co[c * 18 + m], b = ed[e * 18 + m], x = fr[r * 18 + m], y = pa[p * 18 + m];
        if (p2c[(a * 24 + x) * 2 + y] >= left || p2e[(b * 24 + x) * 2 + y] >= left) continue;
        P[d] = m; if (phase2(a, b, x, y, left - 1, (m / 3) | 0, d + 1)) return true;
      }
      return false;
    }

    /* task: { views, view: 0-5, depth: phase 1 length, start: [a, b] or null, limit: longest useful length }
       Finds any solution with at most `limit` moves. Fast, but finding nothing proves nothing. */
    function shorter(task) {
      view = task.views[task.view]; positions = 0; found = null; limit = task.limit;
      var t = view.tw, f = view.fl, s = view.sl, last = 6, d = 0;
      (task.start || []).forEach(function (m) { t = tw[t * 18 + m]; f = fl[f * 18 + m]; s = sl[s * 18 + m]; P[d++] = m; last = (m / 3) | 0; });
      if (h1(t, f, s) <= task.depth - d) phase1(t, f, s, task.depth - d, last, d);
      return { moves: found && forRealCube(view, found), positions: positions };
    }

    /* task: { views, length, start: [a, b] or null }
       Goes through every sequence of exactly `length` moves. A branch is cut only when a table
       proves that it is too far away, seen from one of the 3 sides. Nothing found for all
       starts = no solution of that length exists. */
    function prove(task) {
      var v = task.views, ok = false, x = [v[0].tw, v[0].fl, v[0].sl, v[1].tw, v[1].fl, v[1].sl, v[2].tw, v[2].fl, v[2].sl], last = 6, d = 0;
      view = v[0]; positions = 0;
      (task.start || []).forEach(function (m) {
        P[d++] = m; last = (m / 3) | 0;
        for (var k = 0; k < 9; k += 3) { x[k] = tw[x[k] * 18 + m]; x[k + 1] = fl[x[k + 1] * 18 + m]; x[k + 2] = sl[x[k + 2] * 18 + m]; m = next[m]; }
      });
      var left = task.length - d;
      if (left >= 0 && h1(x[0], x[1], x[2]) <= left && h1(x[3], x[4], x[5]) <= left && h1(x[6], x[7], x[8]) <= left) ok = all(x[0], x[1], x[2], x[3], x[4], x[5], x[6], x[7], x[8], left, last, d);
      return { moves: ok ? Array.prototype.slice.call(P, 0, task.length).map(function (m) { return NAMES[m]; }) : null, positions: positions };
    }
    function all(t0, f0, s0, t1, f1, s1, t2, f2, s2, left, last, d) {
      positions++;
      if (left === 0) { if (t0 || f0 || s0) return false; var q = phase2Start(d); return !(q[0] || q[1] || q[2] || q[3]); }
      var L = N1[last], n = left - 1;
      for (var i = 0; i < L.length; i++) {
        var m = L[i], a = tw[t0 * 18 + m], b = fl[f0 * 18 + m], c = sl[s0 * 18 + m], ha = h1(a, b, c); if (ha > n) continue;
        var k = next[m], a1 = tw[t1 * 18 + k], b1 = fl[f1 * 18 + k], c1 = sl[s1 * 18 + k], hb = h1(a1, b1, c1); if (hb > n) continue;
        k = next[k]; var a2 = tw[t2 * 18 + k], b2 = fl[f2 * 18 + k], c2 = sl[s2 * 18 + k], hc = h1(a2, b2, c2); if (hc > n) continue;
        // the last move of a solution is always a phase 2 move from one of the 3 sides, so not all three can need n
        if (n > 0 && ha === n && hb === n && hc === n) continue;
        P[d] = m; if (all(a, b, c, a1, b1, c1, a2, b2, c2, n, (m / 3) | 0, d + 1)) return true;
      }
      return false;
    }
    return { shorter: shorter, prove: prove };
  }
  root.CubeEngine = { makeTables: makeTables, startOf: startOf, starts: starts, create: create };
})(typeof self !== 'undefined' ? self : globalThis);
