// Physics for pieces that land in something the visitor fills: the coffee containers and the bag.
import Matter from 'matter-js';
import { Stage, SIZE, piece } from './sprites.js';

const { Engine, Bodies, Body, Composite } = Matter;
const WALL = 0x0001;
const lane = (l) => 0x1000 << l;
const STEP = 1000 / 60;

export const box = (x, y, w, h) => Bodies.rectangle(x + w / 2, y + h / 2, w, h, {
  isStatic: true, friction: 0.8, collisionFilter: { category: WALL },
});

export class Pile extends Stage {
  constructor(canvas, { max = 160 } = {}) {
    super(canvas);
    this.max = max;
    this.unit = 30;
    this.engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
    this.nuts = [];
    this.statics = [];
    this.queue = [];
    this.time = 0;
    this.acc = 0;
    this.idle = 0;
  }

  setStatics(list) {
    if (this.statics.length) Composite.remove(this.engine.world, this.statics);
    this.statics = list;
    Composite.add(this.engine.world, list);
    this.wake();
  }

  wake() { this.idle = 0; }

  // Two layers that pass each other, which gives the heap some depth.
  drop(type, x, y, { delay = 0, vx = 0, vy = 0 } = {}) {
    this.queue.push({ type, x, y, vx, vy, l: (Math.random() * 2) | 0, at: this.time + delay });
    this.wake();
  }

  add({ type, x, y, vx, vy, l }) {
    if (this.nuts.length >= this.max) this.remove(this.nuts[0]);
    const s = this.unit * SIZE[type] * (0.93 + Math.random() * 0.14);
    const body = Bodies.circle(x, y, s * 0.37, {
      friction: 0.6, frictionAir: 0.012, restitution: 0.12, density: 0.001, slop: 0.4,
      collisionFilter: { category: lane(l), mask: WALL | lane(l) },
    });
    Body.setVelocity(body, { x: vx, y: vy });
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.12);
    Composite.add(this.engine.world, body);
    this.nuts.push({ type, body, s, l, k: (Math.random() * 12) | 0, r: Math.random() * 6.3 });
  }

  remove(n) {
    Composite.remove(this.engine.world, n.body);
    this.nuts.splice(this.nuts.indexOf(n), 1);
  }

  clear() {
    this.nuts.slice().forEach((n) => this.remove(n));
    this.queue.length = 0;
    this.wake();
  }

  step() {
    this.time += STEP;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i].at <= this.time) this.add(this.queue.splice(i, 1)[0]);
    }
    Engine.update(this.engine, STEP);
    let moving = this.queue.length > 0;
    for (let i = this.nuts.length - 1; i >= 0; i--) {
      const { position: p, velocity: v } = this.nuts[i].body;
      if (p.y > this.h + 160) this.remove(this.nuts[i]);
      else if (Math.hypot(v.x, v.y) > 0.18) moving = true;
    }
    this.idle = moving ? 0 : this.idle + 1;
  }

  draw() {
    this.clean();
    for (const l of [0, 1]) {
      for (const n of this.nuts) if (n.l === l) piece(this.g, this.dpr, n.type, n.k, n.body.position.x, n.body.position.y, n.s, n.r + n.body.angle, true);
    }
  }

  tick(dt) {
    if (this.idle > 40) return;
    this.acc = Math.min(this.acc + dt, STEP * 3);
    while (this.acc >= STEP) { this.step(); this.acc -= STEP; }
    this.draw();
  }

  // Run ahead without showing it.
  settle(frames = 700) {
    for (let i = 0; i < frames; i++) this.step();
    this.draw();
    this.idle = 99;
  }
}
