// The opening. Nuts hang in the air and fall into the shopping bag as the visitor scrolls.
// They drop in once when the page opens. After that, every position comes from the scroll.
import { Stage, SIZE, piece, lying, dice, clamp, mix, cover, glide, isSmall, loadImage } from './sprites.js';

const TYPES = ['pistachio', 'almond', 'cashew', 'walnut', 'pistachio', 'pecan', 'hazelnut', 'cashew', 'almond', 'pistachio', 'walnut'];
// Measured on the two room photos: the bag's top edge, its handle, and spots on the counter.
const ROOM = {
  wide: { size: [2400, 1357], unit: 0.029, edge: [[0.638, 0.3262], [0.867, 0.3312]], mouth: [0.675, 0.81], handle: [0.69, 0.14, 0.815, 0.3397],
    rest: [[0.5, 0.776], [0.537, 0.742], [0.455, 0.748], [0.572, 0.772], [0.6, 0.738], [0.53, 0.787]], ready: 3 },
  tall: { size: [1080, 1910], unit: 0.062, edge: [[0.398, 0.44], [0.866, 0.4394]], mouth: [0.47, 0.8], handle: [0.5296, 0.3199, 0.7398, 0.455],
    rest: [[0.2, 0.709], [0.3, 0.692], [0.33, 0.722], [0.15, 0.694]], ready: 2 },
};

export class Hero extends Stage {
  constructor(canvas, photo, still) {
    super(canvas);
    this.photo = photo;
    this.still = still;
    this.q = still ? 1 : 0;
    this.age = 0; // seconds since the nuts began to fall
    this.open = still; // true once the bag stands on the counter, see entrance.js
    this.handles = {};
    for (const n of ['wide', 'tall']) loadImage(`assets/img/handle-${n}.webp`).then((i) => { this.handles[n] = i; this.dirty = true; });
    this.build();
  }

  build() {
    const r = dice(11);
    this.kind = this.photo.currentSrc.includes('tall') ? 'tall' : 'wide';
    const spec = ROOM[this.kind];
    const small = isSmall();
    const c = cover(this.photo, ...spec.size);
    this.c = c;
    this.unit = c.w * spec.unit;
    const n = small ? 13 : 20;
    this.falling = Array.from({ length: n }, (_, i) => {
      const type = TYPES[i % TYPES.length];
      const s = this.unit * SIZE[type] * mix(0.82, 1.16, r());
      const x = mix(...spec.mouth, (i * 0.618 + 0.2) % 1);
      const [tx] = c.at(x, 0);
      return {
        type, s, k: (r() * 12) | 0, tx, ty: c.at(0, spec.edge[0][1])[1] + s * 0.9,
        sx: tx + (r() - 0.5) * c.w * (small ? 0.1 : 0.12), rot: r() * 6.3, spin: (r() - 0.5) * 3.2,
        // Where in its fall the piece starts: above zero means already in the air.
        // On phones a few wait by the handle and the rest hold back until the words have scrolled off.
        from: !small ? mix(0.66, -0.85, i / (n - 1)) : i < 3 ? 0.95 - i * 0.06 : mix(-0.35, -0.9, (i - 3) / (n - 4)),
      };
    });
    this.landing = spec.rest.map(([fx, fy], i) => {
      const type = ['almond', 'pistachio', 'cashew', 'pistachio', 'pecan', 'hazelnut'][i];
      const k = [0, 0, 5, 2, 1, 3][i];
      const s = this.unit * SIZE[type];
      const { turn, base } = lying(type, k);
      const [x, y] = c.at(fx, fy);
      return { type, k, s, x, y: y - base * s, floor: y, turn: turn + (r() - 0.5) * 0.3, spin: (r() - 0.5) * 4, from: i < spec.ready ? 2 : 0.15 - (i - spec.ready) * 0.28 };
    });
    this.dirty = true;
  }

  shadow(p, near) {
    const { g, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr * 0.24, (p.x + p.s * 0.1) * dpr, (p.floor - p.s * 0.03) * dpr);
    const r = p.s * mix(1.1, 0.62, near);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
    f.addColorStop(0, `rgba(70,40,14,${0.62 * near * near})`);
    f.addColorStop(0.5, `rgba(70,40,14,${0.34 * near * near})`);
    f.addColorStop(1, 'rgba(70,40,14,0)');
    g.fillStyle = f;
    g.fillRect(-r, -r, r * 2, r * 2);
  }

  tick(dt, target) {
    if (!this.open) return;
    // Someone who arrives further down the page has missed the entrance.
    if (this.still || (!this.age && target > 0.05)) this.age = 99;
    if (this.age < 4) { this.age += Math.min(dt, 34) / 1000; this.dirty = true; }
    if (!this.still) {
      const q = glide(this.q, target, dt, 0.55);
      if (q === this.q && !this.dirty) return;
      this.q = q;
    } else if (!this.dirty) return;
    this.dirty = false;
    const { g, dpr, c, q } = this;
    const spec = ROOM[this.kind];
    this.clean();

    this.landing.forEach((p, i) => {
      const f = Math.min(p.from + q * 2, (this.age - 0.15 - i * 0.22) / 0.75);
      if (f <= 0) return;
      const t = Math.min(f, 1);
      const hop = f > 1 && f < 1.3 ? Math.sin(((f - 1) / 0.3) * Math.PI) * p.s * 0.45 : 0;
      const y = mix(-p.s, p.y, t ** 1.7) - hop;
      this.shadow(p, clamp(1 - (p.y - y) / (p.s * 5)));
      piece(g, dpr, p.type, p.k, p.x, y, p.s, p.turn + p.spin * (1 - clamp(f / 1.3)));
    });

    // Everything bound for the bag disappears behind its front edge.
    const [[lx, ly], [rx, ry]] = spec.edge.map((e) => c.at(...e));
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.beginPath();
    g.moveTo(-9, -999); g.lineTo(this.w + 9, -999); g.lineTo(this.w + 9, ry); g.lineTo(rx, ry); g.lineTo(lx, ly); g.lineTo(-9, ly);
    g.clip();
    if (!this.still) {
      for (const p of this.falling) {
        const f = p.from + q * 2.05;
        if (f <= 0 || f >= 1) continue;
        // The entrance: the lowest come first, falling fast and slowing to a float.
        const e = clamp((this.age - 0.2 - (1 - f) * 0.9) / 1.5);
        if (!e) continue;
        const left = (1 - e) ** 3;
        const y = mix(-p.s, p.ty, f ** 1.6);
        piece(g, dpr, p.type, p.k, mix(p.sx, p.tx, f), y - left * (y + p.s * 2 + this.h * 0.25), p.s, p.rot + p.spin * f + left * (p.spin < 0 ? -4 : 4));
      }
      const h = this.handles[this.kind];
      if (h && this.age > 0.2) {
        const [x0, y0] = c.at(spec.handle[0], spec.handle[1]);
        const [x1, y1] = c.at(spec.handle[2], spec.handle[3]);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.drawImage(h, x0, y0, x1 - x0, y1 - y0);
      }
    }
    g.restore();
  }
}
