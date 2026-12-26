// Draws the icons: seeds in a sunflower spiral, each turned 137.5 degrees from the last. No libraries: pixels in, PNG out.
import fs from 'node:fs';
import zlib from 'node:zlib';

const clamp = (v) => Math.max(0, Math.min(1, v));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const BLACK = hex('#0B0B0A'), BONE = hex('#E9E5DA'), ACID = hex('#DFFF1B');
const TURN = Math.PI * (3 - Math.sqrt(5));

/** `count` seeds filling a disc of radius `reach`; every eighth one, following one arm out, is the loud ink. */
const seeds = (count, reach, fat) => Array.from({ length: count }, (_, i) => {
  const t = Math.sqrt((i + 0.6) / count), a = i * TURN;
  return [Math.cos(a) * t * reach, Math.sin(a) * t * reach, (reach / Math.sqrt(count)) * fat * (0.5 + 0.5 * t), i % 8 === 0];
});

/** Colour and cover at a point, in icon units from the centre. `plate`: a rounded black square, a black disc or nothing. */
const painter = ({ dots, plate, ink = BONE, loud = ACID }) => (x, y, px) => {
  let color = [0, 0, 0], alpha = 0;
  const over = (c, a) => { if (a <= 0) return; const out = a + alpha * (1 - a); color = color.map((v, i) => (c[i] * a + v * alpha * (1 - a)) / out); alpha = out; };
  if (plate === 'square') {
    const d = (Math.abs(x) ** 5 + Math.abs(y) ** 5) ** 0.2;
    over(BONE, clamp((0.415 - d) / px + 0.5));
    over(BLACK, clamp((0.407 - d) / px + 0.5));
  } else if (plate === 'disc') over(BLACK, clamp((0.5 - Math.hypot(x, y)) / px));
  for (const [sx, sy, r, bright] of dots) over(bright ? loud : ink, clamp((r - Math.hypot(x - sx, y - sy)) / px + 0.5));
  return [color[0], color[1], color[2], alpha * 255];
};

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => (b.reduce((c, x) => crcTable[(c ^ x) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

function png(size, shade) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const [r, g, b, a] = shade((x + ox) / size - 0.5, (y + oy) / size - 0.5, 1 / size);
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

const save = (name, size, look) => fs.writeFileSync(new URL(name, import.meta.url), png(size, painter(look)));
save('icon.png', 1024, { plate: 'square', dots: seeds(144, 0.325, 0.92) });
save('tray.png', 64, { plate: 'disc', dots: seeds(21, 0.38, 0.95) });
save('tray-mac.png', 72, { dots: seeds(21, 0.42, 0.95), ink: [0, 0, 0], loud: [0, 0, 0] });
