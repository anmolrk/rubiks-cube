/** The state of the live search for the page, from the pool's update v and the page's job.
    'proven' only when the solution the page shows (job.best, checked on a copy of the cube)
    has the length the pool proved. Otherwise a proof is never claimed. */
export function searchStatus(v, job) {
  if (v.proven) return job.best.length === v.best.length ? 'proven' : 'stopped';
  return v.running ? 'running' : job.reason || 'stopped';
}
