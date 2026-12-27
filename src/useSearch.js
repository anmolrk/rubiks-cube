// The live search for the shortest solution, around src/solver/pool.js.
//   start(cube, views, first, firstPositions)  begin for a new cube (first = the quick solution)
//   stop()     stop by hand (also used when the editor opens)
//   keep()     "Keep searching": continue from the same point for 30 s more
//   cancel()   the cube changed or the solution was cleared: forget this search
// A hidden tab pauses the search and a visible one continues it. The pool is created once,
// after the solver is ready. Every new best solution is played on a copy of the cube first.

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPool } from './solver/pool.js';
import { onSolverStatus, solverPoolData, solverStatus } from './solver/client.js';
import { checkSolution } from './cube/solve.js';
import { searchStatus } from './solver/status.js';

export const FIRST_BUDGET = 10000;
export const MORE_BUDGET = 30000;
const FLUSH_MS = 120; // at most about 8 screen updates a second

export function workerCount() {
  const cores = navigator.hardwareConcurrency || 2;
  const phone = navigator.userAgentData?.mobile
    ?? (window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
  return Math.max(1, Math.min(phone ? 3 : 8, cores - 1));
}

const IDLE = { status: 'idle' };

export function useSearch() {
  const [search, setSearch] = useState(IDLE);
  const poolRef = useRef(null); // the pool, 'failed', or null before the solver is ready
  const jobRef = useRef(null); // { cube, best, firstPositions, budget, reason, hidden, workers }
  const latest = useRef(null); // the pool's last update for this job
  const flushTimer = useRef(0);
  const budgetTimer = useRef(0);

  const pool = () => (poolRef.current && poolRef.current !== 'failed' ? poolRef.current : null);

  const publish = useCallback(() => {
    flushTimer.current = 0;
    const job = jobRef.current;
    const v = latest.current;
    if (!job || !v) return;
    const status = searchStatus(v, job);
    setSearch({
      status,
      cube: job.cube,
      best: job.best,
      first: job.first,
      ruledOut: v.ruledOut,
      positions: job.firstPositions + v.positions,
      ms: v.ms,
      log: v.log.slice(),
      workers: job.workers,
    });
  }, []);

  const onUpdate = useCallback((v) => {
    const job = jobRef.current;
    if (!job) return;
    // only solutions that really solve this cube are shown
    if (v.best.length < job.best.length && checkSolution(job.cube, v.best)) job.best = v.best.slice();
    latest.current = v;
    if (v.proven || !v.running) {
      clearTimeout(budgetTimer.current);
      clearTimeout(flushTimer.current);
      publish();
    } else if (!flushTimer.current) {
      flushTimer.current = setTimeout(publish, FLUSH_MS);
    }
  }, [publish]);

  const fail = useCallback(() => {
    clearTimeout(budgetTimer.current);
    clearTimeout(flushTimer.current);
    flushTimer.current = 0;
    pool()?.close();
    poolRef.current = 'failed';
    const job = jobRef.current;
    jobRef.current = null;
    latest.current = null;
    setSearch(job ? { status: 'failed', cube: job.cube, best: job.best, first: job.first } : IDLE);
  }, []);

  // the pool: once, after the solver is ready; again only after one failed
  const make = useCallback(() => {
    const data = solverPoolData();
    if ((poolRef.current && poolRef.current !== 'failed') || !data) return;
    try {
      poolRef.current = createPool({
        ...data,
        count: workerCount(),
        url: `${import.meta.env.BASE_URL}solver/finder-worker.js`,
        onUpdate,
        onError: fail,
      });
    } catch {
      poolRef.current = 'failed';
    }
  }, [onUpdate, fail]);

  useEffect(() => {
    if (solverStatus() === 'ready') make();
    const off = onSolverStatus((s) => { if (s === 'ready') make(); });
    return () => {
      off();
      clearTimeout(budgetTimer.current);
      clearTimeout(flushTimer.current);
      pool()?.close();
      poolRef.current = null;
    };
  }, [make]);

  const armBudget = useCallback(() => {
    clearTimeout(budgetTimer.current);
    const job = jobRef.current;
    if (!job) return;
    const spent = latest.current?.ms || 0;
    budgetTimer.current = setTimeout(() => {
      if (jobRef.current !== job) return;
      job.reason = 'timeup';
      pool()?.stop();
    }, Math.max(0, job.budget - spent));
  }, []);

  const start = useCallback((cube, views, first, firstPositions = 0) => {
    clearTimeout(flushTimer.current);
    flushTimer.current = 0;
    latest.current = null;
    if (poolRef.current === 'failed') make(); // a worker crashed last time: try a new pool
    const p = pool();
    if (!p) {
      jobRef.current = null;
      setSearch({ status: 'failed', cube, best: first, first });
      return;
    }
    const job = { cube, best: first.slice(), first, firstPositions, budget: FIRST_BUDGET, reason: null, hidden: false, workers: workerCount() };
    jobRef.current = job;
    // shown at once, so a change of cube in the first moments still ends this search
    setSearch({ status: 'running', cube, best: job.best, first, ruledOut: -1, positions: firstPositions, ms: 0, log: [], workers: job.workers });
    p.start(views, first.slice());
    armBudget();
  }, [armBudget, make]);

  const stop = useCallback(() => {
    const job = jobRef.current;
    if (!job || !latest.current?.running) return;
    clearTimeout(budgetTimer.current);
    job.reason = 'stopped';
    pool()?.stop();
  }, []);

  const keep = useCallback(() => {
    const job = jobRef.current;
    const v = latest.current;
    if (!job || !v || v.running || v.proven) return;
    job.budget = v.ms + MORE_BUDGET;
    job.reason = null;
    job.hidden = false;
    pool()?.resume();
    armBudget();
  }, [armBudget]);

  const cancel = useCallback(() => {
    clearTimeout(budgetTimer.current);
    clearTimeout(flushTimer.current);
    flushTimer.current = 0;
    if (jobRef.current) pool()?.cancel();
    jobRef.current = null;
    latest.current = null;
    setSearch((s) => (s.status === 'idle' ? s : IDLE));
  }, []);

  // a hidden tab pauses the search, a visible one continues it
  useEffect(() => {
    const onVisibility = () => {
      const job = jobRef.current;
      if (!job) return;
      if (document.visibilityState === 'hidden' && latest.current?.running) {
        clearTimeout(budgetTimer.current);
        job.reason = 'hidden';
        job.hidden = true;
        pool()?.stop();
      } else if (document.visibilityState === 'visible' && job.hidden) {
        job.hidden = false;
        job.reason = null;
        pool()?.resume();
        armBudget();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [armBudget]);

  return { search, start, stop, keep, cancel };
}
