// Timer maths and storage. Times are whole milliseconds.

/** Average of the last 5: drop the best and the worst, average the other 3. Null under 5. */
export function averageOf5(times) {
  if (times.length < 5) return null;
  const last = times.slice(-5).sort((a, b) => a - b);
  return Math.round((last[1] + last[2] + last[3]) / 3);
}

/** 83456 -> "1:23.45", 9012 -> "9.01" */
export function formatTime(ms) {
  if (ms == null) return '-';
  const cs = Math.floor(ms / 10);
  const min = Math.floor(cs / 6000);
  const sec = Math.floor((cs % 6000) / 100);
  const rest = String(cs % 100).padStart(2, '0');
  return min ? `${min}:${String(sec).padStart(2, '0')}.${rest}` : `${sec}.${rest}`;
}

/** localStorage that keeps working in memory if storage is blocked (private mode, iframes) or full.
    Storage is read again each time, so two tabs see each other's changes; update() reads,
    changes and writes in one step, so one tab never overwrites what the other just saved. */
export function makeStore(key, getStorage = () => globalThis.localStorage) {
  let memory = null;
  let storage = null;
  let ahead = false; // the last write did not reach storage: memory is newer
  try {
    storage = getStorage();
    const probe = `${key}:probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
  } catch {
    storage = null;
  }
  const store = {
    persistent: Boolean(storage),
    read(fallback) {
      if (storage && !ahead) {
        try {
          const raw = storage.getItem(key);
          if (raw) return (memory = JSON.parse(raw));
        } catch { /* ignore broken or blocked storage */ }
      }
      return memory ?? fallback;
    },
    write(value) {
      memory = value;
      try {
        if (storage) { storage.setItem(key, JSON.stringify(value)); ahead = false; }
      } catch {
        ahead = true; // full: keep it in memory
      }
    },
    update(change, fallback = []) {
      const next = change(store.read(fallback));
      store.write(next);
      return next;
    },
  };
  return store;
}

const DAY = 24 * 60 * 60 * 1000;

/** A real solve: a positive number of milliseconds under 24 hours. */
export function isRealisticTime(t) {
  return typeof t === 'number' && Number.isFinite(t) && t > 0 && t < DAY;
}

/** Times as stored: an array of realistic times, anything else dropped (damaged storage, 1e99). */
export function cleanTimes(value) {
  return Array.isArray(value) ? value.filter(isRealisticTime).slice(-50) : [];
}
