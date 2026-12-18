// The scoop. Scrolling tips it, its contents slide out, and the next ones drop in.
// p counts sections: 0 to 1 is nuts, 1 to 2 is dried fruits, and so on. Scrolling back runs it backwards.
import { Stage, SIZE, piece, distant, dice, clamp, smooth, mix, isSmall, loadImage } from './sprites.js';
import PIECES from './pieces.js';

const RATIO = 798 / 1500;
const SPAN = 0.8; // how much of a section each changeover takes
const LEADERS = 26; // pieces seen in the air per changeover

export class Scoop extends Stage {
  constructor(canvas, worlds, still) {
    super(canvas);
    this.still = still;
    this.p = null;
    this.worlds = worlds.map((w, i) => this.prepare(w, i));
    this.scatter();
  }

  async load() {
    const size = isSmall() ? '-s' : '';
    this.empty = await loadImage(`assets/img/scoop-empty${size}.webp`);
    await Promise.all(this.worlds.map(async (w) => {
      w.sheet = await loadImage(`assets/img/pieces-${w.name}${size}.webp`);
    }));
    this.dirty = true;
  }

  prepare(w, i) {
    const r = dice(100 + i);
    const heap = PIECES[w.name].pieces.map(([sx, sy, sw, sh, px, py, type]) => {
      const x = (px + sw / 2) / 1500 - 0.5;
      const y = (py + sh / 2 - 399) / 1500;
      return {
        cut: [sx, sy, sw, sh], x, y, type, k: (r() * 12) | 0, rot: r() * 6.3, grow: mix(0.9, 1.1, r()),
        spin: (r() - 0.5) * 5, dx: r() - 0.5, lip: [-0.45 + r() * 0.07, 0.13 + r() * 0.07],
        fillKey: -y + (r() - 0.5) * 0.12, pourKey: -x + y * 0.5 + (r() - 0.5) * 0.12,
      };
    });
    // Bottom fills first; the end by the handle empties first.
    const every = Math.max(1, heap.length / LEADERS);
    for (const [key, rank, lead] of [['fillKey', 'lands', 'falls'], ['pourKey', 'leaves', 'pours']]) {
      [...heap].sort((a, b) => a[key] - b[key]).forEach((n, j) => {
        n[rank] = j / (heap.length - 1);
        n[lead] = Math.floor(j / every) !== Math.floor((j - 1) / every);
      });
    }
    const gaps = PIECES[w.name].gaps.map(([sx, sy, sw, sh, px, py, ...by]) => ({
      cut: [sx, sy, sw, sh], x: (px + sw / 2) / 1500 - 0.5, y: (py + sh / 2 - 399) / 1500,
      lands: Math.max(...by.map((i) => heap[i].lands)), leaves: Math.min(...by.map((i) => heap[i].leaves)),
    }));
    heap.sort((a, b) => b.leaves - a.leaves);
    return { ...w, heap, gaps, kinds: [...new Set(heap.map((n) => n.type))] };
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
    const small = isSmall();
    this.W = small ? Math.min(this.w * 0.86, this.h * 0.4) : Math.min(this.w * 0.52, this.h * 0.95, 900);
    this.cx = this.w * (small ? 0.53 : 0.7);
    this.cy = this.h * (small ? 0.67 : 0.52);
    this.unit = this.W * 0.067;
    // On phones the words are above the scoop, so pieces appear just below them.
    const top = this.canvas.getBoundingClientRect().top;
    this.from = small ? Math.max(...[...document.querySelectorAll('.notes p')].map((e) => e.getBoundingClientRect().bottom)) - top : null;
  }

  // u runs 0 to 1 across a changeover.
  pose(u) {
    const t = smooth(0.06, 0.3, u) - smooth(0.46, 0.64, u);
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

  // One piece of the photo, where it belongs in the scoop or moved by (dx, dy).
  cut(w, n, pose, dx = 0, dy = 0) {
    const { g, dpr, W } = this;
    const c = Math.cos(pose.a) * dpr;
    const s = Math.sin(pose.a) * dpr;
    const [sx, sy, sw, sh] = n.cut;
    const k = w.sheet.naturalWidth / 1500;
    g.setTransform(c, s, -s, c, pose.x * dpr, pose.y * dpr);
    g.drawImage(w.sheet, sx * k, sy * k, sw * k, sh * k, (n.x + dx - sw / 3000) * W, (n.y + dy - sh / 3000) * W, (sw / 1500) * W, (sh / 1500) * W);
  }

  // Everything in place: the photo, put back together.
  rest(w, pose) {
    for (const n of w.gaps) this.cut(w, n, pose);
    for (const n of w.heap) this.cut(w, n, pose);
  }

  // Contents on their way out: along the bowl, over the lip, then down.
  pour(w, u, pose, air) {
    const { g } = this;
    for (const n of w.gaps) {
      g.globalAlpha = 1 - clamp((u - 0.12 - n.leaves * 0.28) / 0.03);
      if (g.globalAlpha) this.cut(w, n, pose);
    }
    g.globalAlpha = 1;
    for (const n of w.heap) {
      const go = 0.12 + n.leaves * 0.28;
      const slide = clamp((u - go) / 0.07);
      if (slide < 1) {
        const e = slide * slide * (n.pours ? 1 : 0.6);
        if (!n.pours) g.globalAlpha = 1 - smooth(0.6, 1, slide);
        this.cut(w, n, pose, (n.lip[0] - n.x) * e, (n.lip[1] - n.y) * e);
        g.globalAlpha = 1;
      } else if (n.pours) {
        const out = go + 0.07;
        const t = (u - out) / 0.2;
        const at = this.pose(out);
        const s = this.unit * SIZE[n.type] * w.scale * n.grow;
        const [x, y] = this.place(at, ...n.lip);
        const yy = y + this.h * (0.2 * t + 0.8 * t * t);
        if (yy < this.h + s) air.push([n.type, n.k, x + n.dx * this.W * 0.3 * t, yy, s, n.rot + at.a + n.spin * (0.2 + t)]);
      }
    }
  }

  // The next contents dropping in. Each lands exactly where it sits in the photo.
  fill(w, u, pose, air) {
    const { g } = this;
    for (const n of w.gaps) {
      g.globalAlpha = clamp((u - 0.62 - n.lands * 0.34) / 0.015);
      if (g.globalAlpha) this.cut(w, n, pose);
    }
    g.globalAlpha = 1;
    for (const n of w.heap) {
      const land = 0.62 + n.lands * 0.34;
      if (u >= land || (!n.falls && u > land - 0.015)) {
        g.globalAlpha = n.falls ? 1 : clamp((u - land + 0.015) / 0.015);
        this.cut(w, n, pose);
        g.globalAlpha = 1;
      } else if (n.falls) {
        const t = (u - land + 0.2) / 0.2;
        if (t <= 0) continue;
        const at = this.pose(land);
        const s = this.unit * SIZE[n.type] * w.scale * n.grow;
        const [x, y] = this.place(at, n.x, n.y);
        air.push([n.type, n.k, x + n.dx * this.W * 0.2 * (1 - t), mix(this.from === null ? -s : this.from + s * 0.7, y, t ** 1.6), s, n.rot + at.a + n.spin * (t - 1), this.from === null ? 1 : clamp(t * 4)]);
      }
    }
  }

  tick(dt, p) {
    if (!this.empty || (p === this.p && !this.dirty)) return;
    this.p = p;
    this.dirty = false;
    this.clean();
    const { g, dpr } = this;
    const last = this.worlds.length - 1;

    if (this.still) {
      const pose = this.pose(0);
      this.back(clamp(Math.floor(p), 0, last) + 0.5);
      this.scoop(pose);
      this.rest(this.worlds[clamp(Math.floor(p), 0, last)], pose);
      return;
    }

    const b = clamp(Math.round(p), 0, last);
    // The first filling starts early, while the section is still scrolling in.
    const u = clamp((p - b + (b ? 0 : 0.22)) / SPAN + 0.5);
    // The first time round there is nothing to tip out.
    const pose = this.pose(b === 0 ? 1 : u);
    const air = [];
    this.back(p);
    this.scoop(pose);
    if (b > 0) this.pour(this.worlds[b - 1], u, pose, air);
    if (u > 0.98) this.rest(this.worlds[b], pose);
    else this.fill(this.worlds[b], u, pose, air);
    for (const [type, k, x, y, s, rot, alpha = 1] of air) {
      g.globalAlpha = alpha;
      piece(g, dpr, type, k, x, y, s, rot);
    }
    g.globalAlpha = 1;
  }
}
