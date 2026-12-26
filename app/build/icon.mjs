// Draws the icon: one flower head seen from above. No libraries: pixels in, PNG out.
import fs from 'node:fs';
import zlib from 'node:zlib';

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const PLATE = hex('#2b3a31'), PLATE_HI = hex('#3d5145');
const RINGS = [ // count, length, half width, turn, inner colour, outer colour
  [11, 0.405, 0.108, 0, '#a8275a', '#f07f9f'],
  [9, 0.305, 0.096, 0.31, '#c43a68', '#f7a8b8'],
  [7, 0.205, 0.08, 0.12, '#d9577a', '#fbcad0'],
];

/** A petal along +x from the centre: how far inside it (>0) the point is, in icon units. */
function petal(u, v, length, width) {
  const t = u / length;
  if (t <= 0 || t >= 1.02) return -1;
  const half = width * Math.sin(Math.PI * Math.min(1, t ** 0.85)) ** 0.62 * (1 - 0.12 * smooth(0.9, 1, t) * Math.max(0, 1 - Math.abs(v) / (width * 0.25)));
  return half - Math.abs(v);
}

function shade(x, y, px, plate) {
  let color = [0, 0, 0], alpha = 0;
  const over = (c, a) => { if (a <= 0) return; const out = a + alpha * (1 - a); color = color.map((v, i) => (c[i] * a + v * alpha * (1 - a)) / out); alpha = out; };
  if (plate) {
    const n = 4.6, d = (Math.abs(x) ** n + Math.abs(y) ** n) ** (1 / n);
    over(mix(PLATE_HI, PLATE, clamp(Math.hypot(x + 0.15, y + 0.2) / 0.62)), clamp((0.415 - d) / px + 0.5));
  }
  const scale = plate ? 0.84 : 1.16;
  for (const [count, length, width, turn, inner, outer] of RINGS) {
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2;
      const u = (x * Math.cos(a) + y * Math.sin(a)) / scale, v = (-x * Math.sin(a) + y * Math.cos(a)) / scale;
      const inside = petal(u, v, length, width) * scale;
      const shadow = petal(u, v - 0.014, length, width) * scale;
      if (shadow > -0.02) over([40, 8, 20], 0.3 * smooth(-0.02, 0.012, shadow));
      if (inside < -px) continue;
      const t = clamp(u / length);
      let c = mix(hex(inner), hex(outer), smooth(0.12, 0.95, t));
      c = mix(c, [255, 244, 240], 0.3 * smooth(0, width, v) * smooth(0.3, 0.8, t)); // light falls on one side
      c = mix(c, hex(inner), 0.35 * Math.max(0, 1 - Math.abs(v) / 0.006) * smooth(0.95, 0.3, t)); // vein
      over(c, clamp(inside / px + 0.5));
    }
  }
  const r = Math.hypot(x, y) / scale;
  over(mix(hex('#e0861f'), hex('#6d3410'), clamp(r / 0.092)), clamp((0.092 - r) * scale / px + 0.5));
  for (let i = 1; i <= 46; i++) { // seeds in a sunflower spiral
    const a = i * 2.39996, d = 0.0128 * Math.sqrt(i);
    const q = Math.hypot(x / scale - Math.cos(a) * d, y / scale - Math.sin(a) * d);
    over(mix(hex('#ffdb6e'), hex('#f2a93b'), i / 46), clamp((0.0085 - q) * scale / px + 0.5));
  }
  return [color[0], color[1], color[2], alpha * 255];
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => (b.reduce((c, x) => crcTable[(c ^ x) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

export function png(size, plate = true) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const [r, g, b, a] = shade((x + ox) / size - 0.5, (y + oy) / size - 0.5, 1 / size, plate);
        sum[0] += r * a; sum[1] += g * a; sum[2] += b * a; sum[3] += a;
      }
      const at = y * (size * 4 + 1) + 1 + x * 4;
      if (sum[3]) for (let i = 0; i < 3; i++) raw[at + i] = Math.round(sum[i] / sum[3]);
      raw[at + 3] = Math.round(sum[3] / 4);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

fs.writeFileSync(new URL('icon.png', import.meta.url), png(1024, true));
fs.writeFileSync(new URL('tray.png', import.meta.url), png(32, false));
