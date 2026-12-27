// Generated pictures of cube sides for the colour-reading tests. Each picture is
// { width, height, data } like canvas ImageData: a dark background, the black cube body
// where the camera grid is, and 9 stickers with a small random variation per sticker.
import { gridRegion } from '../src/scan/color.js';

// Roughly what a phone camera sees of real stickers in neutral light (test data only)
export const PHYSICAL = {
  U: [205, 208, 212], R: [178, 28, 38], F: [24, 148, 78],
  D: [214, 198, 40], L: [232, 104, 30], B: [28, 78, 172],
};

export const LIGHTS = {
  neutral: (c) => c,
  warm: ([r, g, b]) => [r * 1.12, g * 0.96, b * 0.68],
  cool: ([r, g, b]) => [r * 0.82, g * 0.98, b * 1.18],
  dark: ([r, g, b]) => [r * 0.32, g * 0.32, b * 0.32],
};

export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// vary: each side gets its own brightness and tint, as when the cube is turned in a room
export function makeSide(letters, { light = 'neutral', blur = 0, shine = false, size = 240, seed = 1, vary = 0 } = {}) {
  const random = rng(seed);
  const side = [1 + (random() - 0.5) * vary, 1 + (random() - 0.5) * vary * 0.6, 1 + (random() - 0.5) * vary];
  const bright = 1 - random() * vary * 0.8;
  const width = Math.round(size * 1.33);
  const height = size;
  const data = new Uint8ClampedArray(width * height * 4);
  const put = (x, y, [r, g, b]) => {
    const i = (y * width + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  };
  const lit = (c) => LIGHTS[light](c).map((v, i) => Math.max(0, Math.min(255, v * side[i] * bright)));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, lit([70, 66, 60]));
  const { x: gx, y: gy, size: gs } = gridRegion(width, height);
  const cell = gs / 3;
  for (let y = gy; y < gy + gs; y++) for (let x = gx; x < gx + gs; x++) put(x, y, lit([22, 22, 24]));
  [...letters].forEach((l, k) => {
    const r = Math.floor(k / 3);
    const c = k % 3;
    const jitter = PHYSICAL[l].map((v) => v + (random() - 0.5) * 16);
    const inset = cell * 0.08;
    for (let y = Math.ceil(gy + r * cell + inset); y < gy + (r + 1) * cell - inset; y++) {
      for (let x = Math.ceil(gx + c * cell + inset); x < gx + (c + 1) * cell - inset; x++) {
        // a little sensor noise
        put(x, y, lit(jitter.map((v) => v + (random() - 0.5) * 10)));
      }
    }
    if (shine && k % 2 === 0) {
      // a bright reflection over a corner of every other sticker
      const sx = gx + c * cell + cell * 0.2;
      const sy = gy + r * cell + cell * 0.2;
      for (let y = Math.round(sy); y < sy + cell * 0.3; y++) for (let x = Math.round(sx); x < sx + cell * 0.3; x++) put(x, y, [250, 250, 250]);
    }
  });
  return { width, height, data: blur ? boxBlur(data, width, height, blur) : data };
}

function boxBlur(src, width, height, radius) {
  const out = new Uint8ClampedArray(src.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = Math.min(width - 1, Math.max(0, x + dx));
          const yy = Math.min(height - 1, Math.max(0, y + dy));
          const i = (yy * width + xx) * 4;
          sum[0] += src[i]; sum[1] += src[i + 1]; sum[2] += src[i + 2]; n++;
        }
      }
      const i = (y * width + x) * 4;
      out[i] = sum[0] / n; out[i + 1] = sum[1] / n; out[i + 2] = sum[2] / n; out[i + 3] = 255;
    }
  }
  return out;
}
