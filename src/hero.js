// The opening. It starts without a single nut. As the visitor scrolls, nuts fall into the shopping bag,
// and a few bounce off its rim and land on the counter. Every position comes from the scroll.
import { Stage, SIZE, piece, lying, dice, clamp, mix, cover, glide, isSmall, loadImage } from './sprites.js';

const TYPES = ['pistachio', 'almond', 'cashew', 'walnut', 'pistachio', 'pecan', 'hazelnut', 'cashew', 'almond', 'pistachio', 'walnut'];
// Where each kind sits in assets/img/cut/fall.webp.
const SET = { pistachio: [0, 1, 2, 3, 4], almond: [5, 6, 7, 8], cashew: [9, 10, 11], walnut: [12, 13, 14], pecan: [15, 16, 17], hazelnut: [18, 19] };
// Measured on the two room photos: the bag's top edge, its handle, and spots on the counter.
const ROOM = {
  wide: { size: [2400, 1357], unit: 0.029, edge: [[0.638, 0.3262], [0.867, 0.3312]], mouth: [0.675, 0.81], handle: [0.69, 0.14, 0.815, 0.3397],
    rest: [[0.5, 0.776], [0.537, 0.742], [0.455, 0.748], [0.572, 0.772], [0.6, 0.738], [0.53, 0.787]] },
  tall: { size: [1080, 1910], unit: 0.069, edge: [[0.398, 0.44], [0.866, 0.4394]], mouth: [0.47, 0.8], handle: [0.5296, 0.3199, 0.7398, 0.455],
    rest: [[0.2, 0.709], [0.3, 0.692], [0.33, 0.722], [0.15, 0.694]] },
};

export class Hero extends Stage {
  constructor(canvas, photo, still) {
    super(canvas, 3); // these nuts pass right in front of a sharp photo, so they use every pixel of a phone
    this.photo = photo;
    this.still = still;
    this.q = 0;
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
    const used = {};
    this.falling = Array.from({ length: n }, (_, i) => {
      const type = TYPES[i % TYPES.length];
      const s = this.unit * SIZE[type] * mix(0.86, 1.16, r());
      used[type] = (used[type] ?? -1) + 1;
      const x = mix(...spec.mouth, (i * 0.618 + 0.2) % 1);
      const [tx] = c.at(x, 0);
      return {
        s, k: SET[type][used[type] % SET[type].length], tx, ty: c.at(0, spec.edge[0][1])[1] + s * 0.9,
        sx: tx + (r() - 0.5) * c.w * (small ? 0.1 : 0.12), rot: r() * 6.3, spin: (r() - 0.5) * 3.2,
        // One after another from the first bit of scrolling. On phones they hold back until the words are moving off.
        from: mix(small ? -0.12 : 0.1, -0.95, i / (n - 1)),
      };
    });
    this.landing = spec.rest.map(([fx, fy], i) => {
      const type = ['almond', 'pistachio', 'cashew', 'pistachio', 'pecan', 'hazelnut'][i];
      const k = [5, 0, 10, 3, 17, 18][i];
      const s = this.unit * SIZE[type];
      const { turn, base } = lying('fall', k);
      const [x, y] = c.at(fx, fy);
      const [rx, ry] = c.at(spec.mouth[0] + 0.02 + (i % 3) * 0.012, spec.edge[0][1]);
      return { k, s, x, rim: [rx, ry - s * 0.4], y: y - base * s, floor: y, turn: turn + (r() - 0.5) * 0.3, spin: (r() - 0.5) * 4, from: -0.1 - (i * 0.75) / (spec.rest.length - 1) };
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
    if (!this.open || this.still) return;
    const now = glide(this.q, target, dt, 0.55);
    if (now === this.q && !this.dirty) return;
    this.q = now;
    this.dirty = false;
    const { g, dpr, c, q } = this;
    const spec = ROOM[this.kind];
    this.clean();
    if (!q) return;

    this.landing.forEach((p) => {
      const f = p.from + q * 2;
      if (f <= 0) return;
      const t = Math.min(f, 1);
      const hop = f > 1 && f < 1.3 ? Math.sin(((f - 1) / 0.3) * Math.PI) * p.s * 0.45 : 0;
      // Down to the rim of the bag, then off it in a small arc. That also keeps them clear of the words.
      const u = (t - 0.55) / 0.45;
      const x = u < 0 ? p.rim[0] : mix(p.rim[0], p.x, u);
      const y = u < 0 ? mix(-p.s, p.rim[1], (t / 0.55) ** 1.6) : p.rim[1] + (p.y - p.rim[1]) * u * (1.5 * u - 0.5) - hop;
      this.shadow(p, clamp(1 - (p.y - y) / (p.s * 5)));
      piece(g, dpr, 'fall', p.k, x, y, p.s, p.turn + p.spin * (1 - clamp(f / 1.3)));
    });

    // Everything bound for the bag disappears behind its front edge.
    const [[lx, ly], [rx, ry]] = spec.edge.map((e) => c.at(...e));
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.beginPath();
    g.moveTo(-9, -999); g.lineTo(this.w + 9, -999); g.lineTo(this.w + 9, ry); g.lineTo(rx, ry); g.lineTo(lx, ly); g.lineTo(-9, ly);
    g.clip();
    for (const p of this.falling) {
      const f = p.from + q * 2.05;
      if (f <= 0 || f >= 1) continue;
      piece(g, dpr, 'fall', p.k, mix(p.sx, p.tx, f), mix(-p.s, p.ty, f ** 1.6), p.s, p.rot + p.spin * f);
    }
    const h = this.handles[this.kind];
    if (h) {
      const [x0, y0] = c.at(spec.handle[0], spec.handle[1]);
      const [x1, y1] = c.at(spec.handle[2], spec.handle[3]);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.drawImage(h, x0, y0, x1 - x0, y1 - y0);
    }
    g.restore();
  }
}
