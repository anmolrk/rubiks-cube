/* Shares the search between several workers. Two kinds of work run side by side:
   'shorter' lowers the best length, 'prove' raises the length that is ruled out.
   When they meet, the best solution is proven to be the shortest. */
export function createPool({ tables, starts, count, url, onUpdate, onError }) {
  let job = null, id = 0;
  const workers = Array.from({ length: count }, (_, i) => {
    const w = new Worker(url);
    w.postMessage({ tables });
    const me = { w, prover: count === 1 ? false : i % 3 === 0, task: null };
    w.onmessage = (e) => finished(me, e.data);
    w.onerror = (e) => { stop(); onError?.(e); };
    return me;
  });

  // small searches run as one task, large ones as 243
  function* shorterTasks(j) {
    for (let depth = 0; depth < j.best.length; depth++)
      for (let view = 0; view < 6; view++)
        for (const start of depth < 11 ? [null] : starts) yield { kind: 'shorter', depth, view, start };
  }
  function* proveTasks(j) {
    for (let length = j.ruledOut + 1; length < j.best.length; length++) {
      const list = length < 12 ? [null] : starts;
      j.open.set(length, list.length);
      for (const start of list) yield { kind: 'prove', length, start };
    }
  }
  function next(j, prover) {
    const order = prover || count === 1 && j.turn++ % 3 === 0 ? [j.prove, j.shorter] : [j.shorter, j.prove];
    for (const list of order) { const r = list.next(); if (!r.done) return r.value; }
    return null;
  }
  function feed(me) {
    if (me.task || !job?.running) return;
    const t = next(job, me.prover);
    if (!t) return;
    me.task = { ...t, id: ++id, job };
    me.w.postMessage({ ...t, id, views: job.views, limit: job.best.length - 1 });
  }
  function finished(me, r) {
    const t = me.task, j = t.job;
    me.task = null;
    if (j === job && !j.proven) {
      j.positions += r.positions;
      if (r.moves && r.moves.length < j.best.length) { j.best = r.moves; j.log.push({ ms: time(j), type: 'shorter', length: r.moves.length }); }
      if (t.kind === 'prove' && !r.moves) {
        j.open.set(t.length, j.open.get(t.length) - 1);
        while (j.open.get(j.ruledOut + 1) === 0) { j.ruledOut++; j.log.push({ ms: time(j), type: 'ruledOut', length: j.ruledOut }); }
      }
      if (j.ruledOut >= j.best.length - 1) { j.proven = true; j.log.push({ ms: time(j), type: 'proven', length: j.best.length }); stop(); }
      onUpdate(view(j));
    }
    feed(me);
  }
  const time = (j) => Math.round(j.spent + (j.running ? performance.now() - j.since : 0));
  const view = (j) => ({ best: j.best, ruledOut: j.ruledOut, proven: j.proven, running: j.running, positions: j.positions, ms: time(j), log: j.log });

  /** views: from startOf(); first: a solution that is already known */
  function start(views, first) {
    const j = { views, best: first, ruledOut: -1, proven: false, positions: 0, open: new Map(), log: [{ ms: 0, type: 'first', length: first.length }], running: false, spent: 0, since: 0, turn: 0 };
    j.shorter = shorterTasks(j); j.prove = proveTasks(j); job = j;
    resume();
  }
  function stop() { if (job?.running) { job.spent = time(job); job.running = false; onUpdate(view(job)); } }
  function resume() { if (job && !job.running && !job.proven) { job.running = true; job.since = performance.now(); workers.forEach(feed); onUpdate(view(job)); } }
  function cancel() { job = null; }
  function close() { job = null; workers.forEach((x) => x.w.terminate()); }
  return { start, stop, resume, cancel, close };
}
