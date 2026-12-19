// Photo cut-outs. Each sheet in assets/img/cut holds twelve real pieces, 4 across and 3 down.
// Files ending in -s are half size, for phones. fall.webp is the opening's own sharp set, see hero.js.
const CELL = 240;
const PAD = 1.3; // room around a piece for its contact shadow

// Longest side, relative to a pistachio.
export const SIZE = {
  pistachio: 1, almond: 1.1, cashew: 1.2, walnut: 1.4, pecan: 1.35, hazelnut: 0.95,
  apricot: 1.45, kiwi: 1.6, cranberry: 0.95, chocolate: 1.3, coffee: 0.75,
};

const sheets = {};
const cache = new Map();
const axes = new Map();

export const isSmall = () => window.innerWidth <= 760;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

// Follow the scroll smoothly, but never faster than `top` per second, so a hard flick still plays instead of skipping.
export function glide(now, target, dt, top) {
  const d = target - now;
  if (Math.abs(d) < 0.0003) return target;
  const step = d * (1 - Math.exp(-dt / 130));
  const most = (top * dt) / 1000;
  return now + clamp(step, -most, most);
}

// Same numbers on every visit, so scrolling back retraces the same path.
export function dice(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A weak connection can drop a picture, and one missing picture would stop the whole animation, so it is tried again.
export const loadImage = async (src, tries = 4) => {
  for (let n = 1; ; n++) {
    const i = new Image();
    i.src = n > 1 ? `${src}?${n}` : src;
    try {
      await i.decode();
      return i;
    } catch (err) {
      if (n === tries) throw err;
      await new Promise((r) => { setTimeout(r, 400 * n); });
    }
  }
};

export const loadSprites = () => Promise.all([...Object.keys(SIZE), 'fall'].map(async (t) => { sheets[t] = await loadImage(`assets/img/cut/${t}${isSmall() && t !== 'fall' ? '-s' : ''}.webp`); }));

// Ready-made copies at a few sizes keep small pieces sharp and drawing cheap.
function stamp(type, k, px, soft) {
  const size = px <= 44 ? 44 : px <= 88 ? 88 : px <= 150 ? 150 : CELL;
  const key = `${type}${k}/${size}${soft}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.round(size * PAD);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (soft === true) { g.shadowColor = 'rgba(46,22,6,.5)'; g.shadowBlur = size * 0.07; g.shadowOffsetY = size * 0.02; }
    const o = (c.width - size) / 2;
    const cell = sheets[type].naturalWidth / 4;
    g.drawImage(sheets[type], (k % 4) * cell, Math.floor(k / 4) * cell, cell, cell, o, o, size, size);
    if (soft === 'under') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,18,6,.1)'; g.fillRect(0, 0, c.width, c.height); }
    cache.set(key, c);
  }
  return c;
}

// s: longest side in CSS pixels. soft: adds the shadow pieces cast on each other in a heap.
export function piece(g, dpr, type, k, x, y, s, rot, soft = false) {
  const c = stamp(type, k, s * dpr, soft);
  const cos = Math.cos(rot) * dpr;
  const sin = Math.sin(rot) * dpr;
  const w = s * PAD;
  g.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
  g.drawImage(c, -w / 2, -w / 2, w, w);
}

// A piece lying in a heap. Its shadow only falls on what is already drawn, the brass and other pieces, never on the wall.
const shades = new Map();
export function lies(g, dpr, type, k, x, y, s, rot, top) {
  const size = s * dpr > 110 ? 96 : 56;
  const key = `${type}${k}/${size}`;
  let c = shades.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size * 2;
    const h = c.getContext('2d');
    const cell = sheets[type].naturalWidth / 4;
    h.shadowOffsetX = size * 4; // draws the shadow alone
    for (const [blur, dark] of [[0.36, 0.5], [0.12, 0.8]]) {
      h.shadowBlur = size * blur;
      h.shadowColor = `rgba(18,7,2,${dark})`;
      h.drawImage(sheets[type], (k % 4) * cell, Math.floor(k / 4) * cell, cell, cell, size / 2 - size * 4, size / 2, size, size);
    }
    shades.set(key, c);
  }
  const cos = Math.cos(rot) * dpr;
  const sin = Math.sin(rot) * dpr;
  g.globalCompositeOperation = 'source-atop';
  g.setTransform(cos, sin, -sin, cos, x * dpr, (y + s * 0.035) * dpr);
  g.drawImage(c, -s, -s, s * 2, s * 2);
  g.globalCompositeOperation = 'source-over';
  piece(g, dpr, type, k, x, y, s, rot, top ? '' : 'under');
}

// A copy thrown out of focus, for pieces far behind. Averages shifted copies, since Safari has no canvas blur.
const far = new Map();
export function distant(g, dpr, type, k, x, y, s, rot, blur) {
  const size = s * dpr > 70 ? 120 : 64;
  const key = `${type}${k}/${size}/${blur}`;
  let c = far.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.round(size * 1.5);
    const h = c.getContext('2d');
    const cell = sheets[type].naturalWidth / 4;
    const o = (c.width - size) / 2;
    const n = 30;
    h.imageSmoothingQuality = 'high';
    h.globalCompositeOperation = 'lighter';
    h.globalAlpha = 1 / n;
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt((i + 0.5) / n) * blur * size;
      h.drawImage(sheets[type], (k % 4) * cell, Math.floor(k / 4) * cell, cell, cell, o + Math.cos(i * 2.4) * r, o + Math.sin(i * 2.4) * r, size, size);
    }
    far.set(key, c);
  }
  const cos = Math.cos(rot) * dpr;
  const sin = Math.sin(rot) * dpr;
  const w = s * 1.5;
  g.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
  g.drawImage(c, -w / 2, -w / 2, w, w);
}

// How far a piece has to turn to lie on its side, and how tall it is when it does.
export function lying(type, k) {
  const key = type + k;
  if (!axes.has(key)) {
    const c = stamp(type, k, 44, false);
    const n = c.width;
    const d = c.getContext('2d').getImageData(0, 0, n, n).data;
    let m = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 128) { m++; mx += x; my += y; xx += x * x; yy += y * y; xy += x * y; }
    mx /= m; my /= m;
    const a = 0.5 * Math.atan2(2 * (xy / m - mx * my), xx / m - mx * mx - (yy / m - my * my));
    let low = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 128) low = Math.max(low, Math.cos(-a) * (y - n / 2) + Math.sin(-a) * (x - n / 2));
    axes.set(key, { turn: -a, base: low / 44 });
  }
  return axes.get(key);
}

export class Stage {
  // finest: most pixels drawn per CSS pixel.
  constructor(canvas, finest = 2) {
    this.canvas = canvas;
    this.finest = finest;
    this.g = canvas.getContext('2d');
    this.visible = false;
    this.resize();
  }

  resize() {
    this.w = Math.max(1, this.canvas.clientWidth);
    this.h = Math.max(1, this.canvas.clientHeight);
    // Very large sharp screens get slightly fewer pixels, which keeps the motion smooth.
    this.dpr = Math.min(window.devicePixelRatio || 1, this.finest, Math.max(1, Math.sqrt(4.5e6 / (this.w * this.h))));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.dirty = true;
  }

  clean() {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

// Where a point in an object-fit: cover photo lands on screen.
export function cover(img, natW, natH) {
  const W = img.clientWidth;
  const H = img.clientHeight;
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
  const k = Math.max(W / natW, H / natH);
  return { at: (fx, fy) => [(W - natW * k) * px + fx * natW * k, (H - natH * k) * py + fy * natH * k], w: natW * k, h: natH * k };
}
