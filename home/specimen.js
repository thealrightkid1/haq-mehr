// specimen.js: one flower on black, growing. Used beside the setup screens and in the empty places.
const LIB = new URL(import.meta.url).pathname.includes('/home/') ? '../docs/' : './lib/';
let kit; const load = () => kit ||= Promise.all([import(LIB + 'flora.js'), import(LIB + 'grow.js')]);
const SET = { gulab: { h: 1.25, z: .74, tilt: .5, y: -1.2 }, nargis: { h: 1.3, z: .74, tilt: .3, y: -1.22 }, surajmukhi: { h: 1.24, z: .72, tilt: .16, y: -1.2 }, motia: { h: 1.45, z: .74, tilt: .4, y: -1.2 }, lala: { h: 1.2, z: .78, tilt: .42, y: -1.2 }, genda: { h: 1.2, z: .7, tilt: .55, y: -1.2 }, kanwal: { h: 1.05, z: .82, tilt: .42, y: -1.2 } };
const PRINT = { clean: 0, copy: 1, negative: 2, infrared: 3 };

export class Specimen {
  static async on(canvas, reduced) { const [F, { Garden }] = await load(); return new Specimen(canvas, reduced, F, Garden); }
  constructor(canvas, reduced, F, Garden) {
    this.F = F; this.reduced = reduced; const G = this.G = new Garden(canvas, { maxDpr: 1.5, code: 'yaad ' }); G.look = { ...G.look, g0: [.03, .03, .028], g1: [.075, .075, .068], bloom: .32, vig: .7 }; G.grain = .05; G.wear = .6; G.shadowEvery = 2; this.t0 = performance.now(); this.live = true; this.ro = new ResizeObserver(() => { G.resize(); this.once = 0; }); this.ro.observe(canvas); requestAnimationFrame(this.tick = this.tick.bind(this));
  }
  show(sp, print = 'clean', palette) { const { Bed, plant } = this.F, G = this.G, s = SET[sp], bed = new Bed(3); if (this.B) (this.old && G.remove(this.old), this.old = this.B, this.oldT = performance.now()); plant(bed, { species: sp, x: 0, y: s.y, h: s.h, size: s.z, seed: 4, lean: 0, yaw: .1, tilt: s.tilt, palette, heads: 7 }); this.B = G.plantBed(bed); this.B.bloom = this.B.reveal = this.reduced ? 1 : 0; this.t1 = performance.now(); G.print = PRINT[print] || 0; this.once = 0; if (this.reduced && this.old) { G.remove(this.old); this.old = null; } }
  tick(now) {
    if (!this.live) return; requestAnimationFrame(this.tick); const G = this.G; if (!this.B || document.hidden || !G.cv.clientWidth) return; if (this.reduced) { if (this.once++ < 3) G.draw(2); return; }
    const asp = G.cv.clientWidth / G.cv.clientHeight; G.eye[2] = asp < .78 ? 5.2 * .78 / asp : 5.2;
    if (this.old) { const k = Math.min(1, (now - this.oldT) / 420); this.old.reveal = 1 - k; if (k === 1) { G.remove(this.old); this.old = null; } } const k = Math.min(1, Math.max(0, now - this.t1 - (this.old ? 260 : 60)) / 1700), e = 1 - (1 - k) ** 3; this.B.reveal = Math.min(1, e * 1.25); this.B.bloom = e; G.draw((now - this.t0) / 1000);
  }
  destroy() { this.live = false; this.ro.disconnect(); this.G.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
