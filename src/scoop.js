// The scoop. Scrolling tips it, its contents slide out, and the next ones drop in.
// p counts sections: 0 to 1 is nuts, 1 to 2 is dried fruits, and so on. Scrolling back runs it backwards.
// On phones the scoop is held much closer, with its handle running off the screen, and p moves from one full
// scoop to the next by itself (main.js).
import { Stage, SIZE, piece, lies, distant, dice, clamp, smooth, mix, isSmall, loadImage } from './sprites.js';
import HEAPS, { EDGE } from './heaps.js';

const RATIO = 798 / 1500;
// On the 1500 px drawing: everything except the front wall of the scoop, which hides what lies behind it.
const OPEN = [[-9000, 9000], [-9000, -9000], [9000, -9000], [9000, 250], ...EDGE, [130, 9000]];
const SPAN = 0.8; // how much of a section each changeover takes
const LEADERS = 26; // pieces that take their time falling in; the others drop quicker, between them

export class Scoop extends Stage {
  constructor(canvas, worlds, still) {
    super(canvas, isSmall() ? 2.5 : 2);
    this.still = still;
    this.p = null;
    this.worlds = worlds.map((w, i) => this.prepare(w, i));
    this.scatter();
  }

  async load() {
    this.empty = await loadImage('assets/img/scoop-empty.webp');
    this.dirty = true;
  }

  // Every piece is a whole nut with a place of its own. Later ones lie on top of earlier ones.
  prepare(w, i) {
    const r = dice(100 + i);
    const { kinds, pieces } = HEAPS[w.name];
    const every = Math.max(1, pieces.length / LEADERS);
    const heap = pieces.map(([type, k, px, py, size, rot, top], j) => {
      const x = px / 1500 - 0.5;
      const y = (py - 399) / 1500;
      const lands = j / (pieces.length - 1);
      return {
        type: kinds[type], k, x, y, size: size / 1500, rot, top, lands, drop: Math.floor(j / every) !== Math.floor((j - 1) / every) ? 0.2 : 0.12,
        spin: (r() - 0.5) * 5, dx: r() - 0.5, lip: [-0.425 + r() * 0.035, 0.165 + r() * 0.012],
        // The top ones by the handle leave first.
        pourKey: -x - lands * 0.45 + (r() - 0.5) * 0.12,
      };
    });
    [...heap].sort((a, b) => a.pourKey - b.pourKey).forEach((n, j) => { n.leaves = j / (heap.length - 1); });
    return { ...w, heap, kinds };
  }

  // Pieces falling behind the scoop, out of focus. The further back, the smaller, softer and slower.
  scatter() {
    const r = dice(77);
    const n = isSmall() ? 13 : 26;
    this.behind = Array.from({ length: n }, (_, i) => {
      const z = i / (n - 1); // 0 is furthest
      return {
        z, x: (i * 0.618 + 0.11) % 1, phase: r(), laps: mix(0.62, 1.15, z) * mix(0.92, 1.08, r()), size: mix(0.5, 0.98, z),
        rot: r() * 6.3, spin: (r() - 0.5) * 5, pick: r(), drift: (r() - 0.5) * 0.06,
      };
    });
  }

  back(p) {
    const { g, dpr, w, h } = this;
    const last = this.worlds.length - 1;
    for (const n of this.behind) {
      const f = n.phase + (p + 1) * n.laps;
      const lap = Math.floor(f);
      const t = f - lap;
      // Each one belongs to whatever was being served when it set off, so the kinds change over one by one.
      const world = this.worlds[clamp(Math.floor((lap - n.phase) / n.laps - 1 + 0.2), 0, last)];
      const type = world.kinds[Math.floor(n.pick * 97 + lap * 5) % world.kinds.length];
      const s = this.unit * SIZE[type] * world.scale * n.size;
      const x = w * (n.x + n.drift * (t - 0.5));
      const y = mix(-s, h + s, t);
      // Keep the words easy to read: pieces passing behind them are faint.
      const clear = this.from === null ? smooth(0.3, 0.46, x / w) : smooth(this.from - 40, this.from + 50, y);
      g.globalAlpha = mix(0.5, 0.85, n.z) * mix(0.2, 1, clear);
      distant(g, dpr, type, Math.floor(n.pick * 12), x, y, s, n.rot + n.spin * t, n.z > 0.5 ? 0.07 : 0.12);
    }
    g.globalAlpha = 1;
  }

  resize() {
    super.resize();
    this.kept = [];
    const small = isSmall();
    this.small = small;
    // On phones the words are above the scoop, so pieces appear just below them.
    const top = this.canvas.getBoundingClientRect().top;
    this.from = small ? Math.max(...[...document.querySelectorAll('.notes p')].map((e) => e.getBoundingClientRect().bottom)) - top : null;
    const room = this.h - this.from;
    this.W = small ? Math.min(this.w * 1.26, room * 1.12) : Math.min(this.w * 0.52, this.h * 0.95, 900);
    this.cx = small ? this.w * 0.035 + this.W * 0.455 : this.w * 0.7;
    this.cy = small ? this.from + room * 0.52 : this.h * 0.52;
    this.unit = small ? this.w * 0.058 : this.W * 0.067;
  }

  // u runs 0 to 1 across a changeover.
  pose(u) {
    const t = smooth(0.06, 0.3, u) - smooth(0.46, 0.64, u);
    if (this.small) return { a: -0.05 - t * 0.66, x: this.cx + t * this.W * 0.02, y: this.cy - t * this.W * 0.1 };
    return { a: -0.05 - t * 0.92, x: this.cx + t * this.W * 0.04, y: this.cy - t * this.W * 0.05 };
  }

  place(pose, x, y) {
    const c = Math.cos(pose.a) * this.W;
    const s = Math.sin(pose.a) * this.W;
    return [pose.x + x * c - y * s, pose.y + x * s + y * c];
  }

  scoop(pose) {
    const { g, dpr, W } = this;
    const c = Math.cos(pose.a) * dpr;
    const s = Math.sin(pose.a) * dpr;
    g.setTransform(c, s, -s, c, pose.x * dpr, pose.y * dpr);
    g.drawImage(this.empty, -W / 2, (-W * RATIO) / 2, W, W * RATIO);
  }

  // Keeps pieces from showing through the front wall of the scoop.
  inside(pose) {
    const { g, dpr, W } = this;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.beginPath();
    for (const [x, y] of OPEN) g.lineTo(...this.place(pose, x / 1500 - 0.5, (y - 399) / 1500));
    g.clip();
  }

  // A piece at rest in the scoop, or moved by (dx, dy).
  lay(n, pose, dx = 0, dy = 0) {
    const [x, y] = this.place(pose, n.x + dx, n.y + dy);
    lies(this.g, this.dpr, n.type, n.k, x, y, n.size * this.W, n.rot + pose.a, n.top);
  }

  // Contents on their way out: along the bowl, over the lip, then down.
  pour(w, u, pose, air) {
    this.inside(pose);
    for (const n of w.heap) {
      const go = 0.12 + n.leaves * 0.28;
      const slide = clamp((u - go) / 0.07);
      if (slide < 1) {
        const e = slide * slide;
        this.lay(n, pose, (n.lip[0] - n.x) * e, (n.lip[1] - n.y) * e);
      } else {
        const out = go + 0.07;
        const t = (u - out) / 0.2;
        const at = this.pose(out);
        const s = n.size * this.W;
        const [x, y] = this.place(at, ...n.lip);
        const yy = y + this.h * (0.2 * t + 0.8 * t * t);
        if (yy < this.h + s) air.push([n.type, n.k, x + n.dx * this.W * 0.14 * t, yy, s, n.rot + at.a + n.spin * 0.6 * t]);
      }
    }
    this.g.restore();
  }

  // The next contents dropping in. The piece that falls is the piece that stays.
  fill(w, u, pose) {
    const { g, dpr } = this;
    const air = [];
    this.inside(pose);
    for (const n of w.heap) {
      const land = 0.62 + n.lands * 0.34;
      if (u >= land) { this.lay(n, pose); continue; }
      const t = (u - land + n.drop) / n.drop;
      if (t <= 0) continue;
      const at = this.pose(land);
      const s = n.size * this.W;
      const [x, y] = this.place(at, n.x, n.y);
      air.push([n.type, n.k, x + n.dx * this.W * 0.2 * (1 - t), mix(this.from === null ? -s : this.from + s * 0.7, y, t ** 1.6), s, n.rot + at.a + n.spin * (t - 1), this.from === null ? 1 : clamp(t * 6)]);
    }
    for (const [type, k, x, y, s, rot, alpha] of air) {
      g.globalAlpha = alpha;
      piece(g, dpr, type, k, x, y, s, rot);
    }
    g.restore();
  }

  // Draw the full scoops ahead of time, one per pause, so scrolling never waits for them.
  prepareAll() {
    const next = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    const step = (i) => { if (i < this.worlds.length) next(() => { this.full(i); step(i + 1); }); };
    step(0);
  }

  // A full scoop stands still, so it is drawn once and kept.
  full(i) {
    let c = this.kept[i];
    const { dpr, W } = this;
    const left = Math.round((this.cx - W * 0.56) * dpr);
    const top = Math.round((this.cy - W * 0.36) * dpr);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(W * 1.12 * dpr);
      c.height = Math.ceil(W * 0.78 * dpr);
      const { g } = this;
      this.g = c.getContext('2d');
      const rest = this.pose(1);
      const pose = { ...rest, x: rest.x - left / dpr, y: rest.y - top / dpr };
      this.scoop(pose);
      this.inside(pose);
      for (const n of this.worlds[i].heap) this.lay(n, pose);
      this.g = g;
      this.kept[i] = c;
    }
    return [c, left, top];
  }

  show(i) {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.drawImage(...this.full(i));
  }

  // drift: what moves the pieces behind the scoop.
  tick(dt, p, drift = p) {
    if (!this.empty || (p === this.p && drift === this.drift && !this.dirty)) return;
    this.p = p;
    this.drift = drift;
    this.dirty = false;
    this.clean();
    const { g, dpr } = this;
    const last = this.worlds.length - 1;

    if (this.still) {
      this.back(clamp(Math.floor(p), 0, last) + 0.5);
      this.show(clamp(Math.floor(p), 0, last));
      return;
    }

    const b = clamp(Math.round(p), 0, last);
    // The first filling starts early, while the section is still scrolling in.
    const u = clamp((p - b + (b ? 0 : 0.22)) / SPAN + 0.5);
    // The first time round there is nothing to tip out.
    const pose = this.pose(b === 0 ? 1 : u);
    const air = [];
    this.back(drift);
    if (u > 0.965) { this.show(b); return; }
    this.scoop(pose);
    if (b > 0) this.pour(this.worlds[b - 1], u, pose, air);
    this.fill(this.worlds[b], u, pose);
    for (const a of air) piece(g, dpr, ...a);
  }
}
