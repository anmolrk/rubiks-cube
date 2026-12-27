// Reading sticker colours from pictures of the cube. Plain functions, no DOM, so the
// Node tests can feed them generated pictures.
//
//   1. sampleGrid: for each of the 9 squares, the median colour of its middle part
//      (black borders and reflections at the edges matter less).
//   2. assignColours: after all six sides, compare every sticker with the six centres in
//      Lab, then give each colour exactly 9 stickers with the best total match.
// No fixed colour values: the centres of this scan are the only references.

/** The square the grid covers in a w x h picture: centred, 62% of the shorter side. */
export const GRID_FRACTION = 0.62;
export function gridRegion(width, height) {
  const size = Math.round(Math.min(width, height) * GRID_FRACTION);
  return { x: Math.round((width - size) / 2), y: Math.round((height - size) / 2), size };
}

function median(values) {
  const v = values.slice().sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** 9 colours { r, g, b }, row by row, from img = { width, height, data } (RGBA bytes). */
export function sampleGrid(img, region = gridRegion(img.width, img.height)) {
  const { x, y, size } = region;
  const cell = size / 3;
  const out = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x0 = x + col * cell + cell * 0.25;
      const y0 = y + row * cell + cell * 0.25;
      const span = cell * 0.5;
      const step = Math.max(1, span / 14);
      const r = [];
      const g = [];
      const b = [];
      for (let yy = y0; yy < y0 + span; yy += step) {
        for (let xx = x0; xx < x0 + span; xx += step) {
          const px = Math.min(img.width - 1, Math.max(0, Math.round(xx)));
          const py = Math.min(img.height - 1, Math.max(0, Math.round(yy)));
          const i = (py * img.width + px) * 4;
          r.push(img.data[i]);
          g.push(img.data[i + 1]);
          b.push(img.data[i + 2]);
        }
      }
      out.push({ r: median(r), g: median(g), b: median(b) });
    }
  }
  return out;
}

// ── Lab (sRGB, D65) ──
function lin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export function toLab({ r, g, b }) {
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function deltaE(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Minimum-cost assignment (Hungarian method) for a square cost matrix: row -> column. */
export function assign(cost) {
  const n = cost.length;
  const u = new Array(n + 1).fill(0);
  const v = new Array(n + 1).fill(0);
  const p = new Array(n + 1).fill(0);
  const way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(n + 1).fill(Infinity);
    const used = new Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const rowToCol = new Array(n);
  for (let j = 1; j <= n; j++) if (p[j]) rowToCol[p[j] - 1] = j - 1;
  return rowToCol;
}

const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
const CENTRES = [4, 13, 22, 31, 40, 49];

/** Neutralise the light's tint with the white centre (sticker 4, the U side)... */
function whiteBalance(samples) {
  const w = samples[4];
  const mean = (w.r + w.g + w.b) / 3 || 1;
  const k = (c) => Math.min(2.5, Math.max(0.4, mean / Math.max(c, 1)));
  const kr = k(w.r);
  const kg = k(w.g);
  const kb = k(w.b);
  // and bring the white centre to about the same brightness, so dark pictures spread out
  const scale = Math.min(4, Math.max(0.8, 220 / mean));
  return samples.map(({ r, g, b }) => ({
    r: Math.min(255, r * kr * scale),
    g: Math.min(255, g * kg * scale),
    b: Math.min(255, b * kb * scale),
  }));
}

/**
 * 54 samples in facelet order (U R F D L B, 9 each) -> { letters, unsure }.
 * Each colour gets exactly 9 stickers; unsure lists stickers whose colour was a close call
 * or that did not get their nearest centre.
 */
export function assignColours(samples) {
  if (samples.length !== 54) throw new Error('need 54 samples');
  const lab = whiteBalance(samples).map(toLab);
  const refs = CENTRES.map((i) => lab[i]);
  const others = [];
  for (let i = 0; i < 54; i++) if (!CENTRES.includes(i)) others.push(i);

  const dist = others.map((i) => refs.map((ref) => deltaE(lab[i], ref)));
  // 48 stickers into 6 colours x 8 places
  const cost = dist.map((d) => FACES.flatMap((_, k) => new Array(8).fill(d[k])));
  const slot = assign(cost);

  const letters = new Array(54);
  CENTRES.forEach((i, k) => { letters[i] = FACES[k]; });
  const unsure = [];
  others.forEach((i, n) => {
    const k = Math.floor(slot[n] / 8);
    letters[i] = FACES[k];
    const sorted = dist[n].slice().sort((a, b) => a - b);
    const nearest = dist[n].indexOf(sorted[0]);
    const close = sorted[1] < sorted[0] * 1.35 + 2;
    if (nearest !== k || close) unsure.push(i);
  });
  return { letters: letters.join(''), unsure };
}

/** Which earlier centre (as a face letter) a new centre sample looks like, or null. */
export function looksLike(sample, earlier) {
  const a = toLab(sample);
  let best = null;
  let bestD = Infinity;
  for (const [face, s] of Object.entries(earlier)) {
    const d = deltaE(a, toLab(s));
    if (d < bestD) { bestD = d; best = face; }
  }
  return bestD < 10 ? best : null;
}
