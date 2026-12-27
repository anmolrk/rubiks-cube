// What the rest of the page needs to know about the timer for the keyboard:
//   running   the clock is counting (space stops it, turning keys are ignored)
//   inView()  at least half of the clock is on screen right now (only then does space start it)
// Written by Timer.jsx, read by the key handlers in App.jsx at key press time.
export const timerPresence = {
  running: false,
  clock: null,
  inView() {
    const el = this.clock;
    if (!el?.isConnected) return false;
    const r = el.getBoundingClientRect();
    const h = window.innerHeight || document.documentElement.clientHeight;
    const visible = Math.min(r.bottom, h) - Math.max(r.top, 0);
    return r.height > 0 && visible >= r.height / 2;
  },
};
