import { loadSprites, clamp, smooth, glide, isSmall, cover } from './sprites.js';
import { Hero } from './hero.js';
import { Scoop } from './scoop.js';
import { Pile, box } from './pile.js';
import { pace } from './pace.js';
import { entrance } from './entrance.js';

/* ---------- Shop details: edit here ---------- */
const PHONE = '96171023624';
const HOURS = { weekday: [9, 21], sunday: [9, 17] };
const MARKET = { from: '2026-12-16T00:00:00+02:00', to: '2026-12-20T16:00:00+02:00' };
const BAG_LIMIT = 2000; // grams that fit in one bag
const MAX_BAGS = 6; // bags in one order
const PRODUCTS = [
  ['pistachio', 'Pistachios'], ['cashew', 'Cashews'], ['almond', 'Almonds'],
  ['walnut', 'Walnuts'], ['pecan', 'Pecans'], ['hazelnut', 'Hazelnuts'],
  ['apricot', 'Dried apricots'], ['kiwi', 'Dried kiwi'], ['chocolate', 'Hazelnut chocolates'],
];
// scale: size of the pieces falling behind the scoop. The ones in it are in src/heaps.js.
const WORLDS = [
  { name: 'nuts', scale: 1.1 }, { name: 'fruit', scale: 1.15 }, { name: 'chocolate', scale: 1.15 }, { name: 'coffee', scale: 1.5 },
];
/* --------------------------------------------- */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wa = (text) => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;

$$('[data-wa]').forEach((a) => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });

const now = Date.now();
$('.market').hidden = !(now >= Date.parse(MARKET.from) && now <= Date.parse(MARKET.to));

function openStatus() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Beirut', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  const t = (+parts.hour % 24) + +parts.minute / 60;
  const hoursFor = (i) => (i % 7 === 0 ? HOURS.sunday : HOURS.weekday);
  const say = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  const [a, b] = hoursFor(d);
  if (t >= a && t < b) return `Open now, until ${say(b)}`;
  if (t < a) return `Closed now, opens at ${say(a)}`;
  return `Closed now, opens tomorrow at ${say(hoursFor(d + 1)[0])}`;
}
$('.status').textContent = openStatus();
setInterval(() => { $('.status').textContent = openStatus(); }, 60000);

/* ---------- Bags ---------- */

const bags = [new Map()];
let active = 0;
let bagStage = null;
const grams = (g) => (g >= 1000 ? `${(g / 1000).toFixed(g % 1000 ? 1 : 0)} kg` : `${g} g`);
const weigh = (bag) => [...bag.values()].reduce((a, b) => a + b, 0);
const linesOf = (bag) => PRODUCTS.filter(([id]) => bag.get(id)).map(([id, n]) => [n, grams(bag.get(id))]);

$('.trays').innerHTML = PRODUCTS.map(([id, name]) => {
  const n = name.toLowerCase();
  return `
  <li class="tray" data-id="${id}">
    <button class="pan" data-act="add" aria-label="Scoop 100 grams of ${n}"><img src="assets/img/tray-${id}.webp" width="480" height="600" loading="lazy" alt=""></button>
    <h3>${name}</h3>
    <div class="amount">
      <button data-act="less" aria-label="Take out 100 grams of ${n}" disabled>&minus;</button>
      <output>0 g</output>
      <button data-act="add" aria-label="Add 100 grams of ${n}">+</button>
    </div>
  </li>`;
}).join('');

function message() {
  const filled = bags.filter(weigh);
  const list = (bag) => linesOf(bag).map(([n, g]) => `- ${n}, ${g}`).join('\n');
  if (filled.length === 1) return `Hello Beit Salloum, I'd like a bag with:\n${list(filled[0])}\nTotal ${grams(weigh(filled[0]))}`;
  return `Hello Beit Salloum, I'd like ${filled.length} bags.\n\n${filled.map((b, i) => `Bag ${i + 1}, ${grams(weigh(b))}:\n${list(b)}`).join('\n\n')}\n\nTotal ${grams(filled.reduce((s, b) => s + weigh(b), 0))}`;
}

function renderOrder() {
  const bag = bags[active];
  const total = weigh(bag);
  const full = total >= BAG_LIMIT;
  const filled = bags.filter(weigh).length;
  const more = bags.length < MAX_BAGS;
  const mine = bags.length > 1 ? `Bag ${active + 1}` : 'Your bag';

  $('.slip-total').textContent = !total ? `${mine} is empty` : full ? `${mine} is full` : `${grams(total)} of ${grams(BAG_LIMIT)}`;
  $('.slip-hint').textContent = !total ? `It holds ${grams(BAG_LIMIT)}.`
    : !full ? `Room for ${grams(BAG_LIMIT - total)} more.`
      : more ? 'Start a new bag to keep going.' : 'That is the most we take in one order online. Message us for more.';
  $('.slip-list').textContent = total ? linesOf(bag).map((l) => l.join(' ')).join(', ') : 'Start with the pistachios. Most people do.';

  const row = $('.bags');
  row.hidden = !total && bags.length === 1;
  row.innerHTML = bags.map((b, i) => {
    const g = weigh(b);
    const strips = PRODUCTS.filter(([id]) => b.get(id)).map(([id]) => `<i style="flex:${b.get(id)};background-image:url(assets/img/tray-${id}.webp)"></i>`).join('');
    return `<li><button class="thumb" data-bag="${i}" aria-label="Bag ${i + 1}, ${grams(g)}"${i === active ? ' aria-current="true"' : ''}><span class="mini"><span class="mini-fill" style="height:${(g / BAG_LIMIT) * 100}%">${strips}</span><img src="assets/img/bag.webp" width="976" height="1500" alt=""></span><span>${grams(g)}</span></button></li>`;
  }).join('') + (more && total ? `<li><button class="thumb new${full ? ' ready' : ''}" data-bag="new"><span class="mini" aria-hidden="true">+</span><span>New bag</span></button></li>` : '');

  const send = $('#send');
  send.setAttribute('aria-disabled', String(!filled));
  send.textContent = filled > 1 ? `Send ${filled} bags on WhatsApp` : 'Send on WhatsApp';
  if (filled) { send.href = wa(message()); send.target = '_blank'; send.rel = 'noopener'; } else send.removeAttribute('href');
  const drop = $('#empty');
  drop.hidden = !total && bags.length === 1;
  drop.textContent = bags.length > 1 ? 'Remove this bag' : 'Empty the bag';

  $('.trays').classList.toggle('full', full);
  PRODUCTS.forEach(([id]) => {
    const li = $(`.tray[data-id="${id}"]`);
    $('output', li).textContent = grams(bag.get(id) || 0);
    $('[data-act=less]', li).disabled = !bag.get(id);
    $('.amount [data-act=add]', li).disabled = full;
  });
}

function show(i) {
  active = i;
  bagStage?.refill();
  renderOrder();
}

$('.trays').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  const { id } = e.target.closest('.tray').dataset;
  const bag = bags[active];
  if (act === 'less') {
    bag.set(id, Math.max(0, (bag.get(id) || 0) - 100));
    bagStage?.takeOut(id);
  } else {
    if (weigh(bag) >= BAG_LIMIT) {
      if (!calm) $('.slip-total').animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 260 });
      return;
    }
    bag.set(id, (bag.get(id) || 0) + 100);
    bagStage?.scoop(id);
    if (!calm) $('.bag').animate([{ transform: 'none' }, { transform: 'scale(1.012,.985)' }, { transform: 'none' }], { duration: 380, delay: 420, easing: 'ease-out' });
  }
  renderOrder();
});
$('.bags').addEventListener('click', (e) => {
  const b = e.target.closest('[data-bag]');
  if (!b) return;
  if (b.dataset.bag === 'new') { bags.push(new Map()); show(bags.length - 1); } else show(+b.dataset.bag);
  $('.bags [aria-current]')?.focus({ preventScroll: true });
});
$('#empty').addEventListener('click', () => {
  if (bags.length > 1) { bags.splice(active, 1); show(Math.min(active, bags.length - 1)); } else { bags[0].clear(); show(0); }
});
renderOrder();

/* ---------- Scroll-linked pieces ---------- */

const UNITS = WORLDS.length - 0.4; // the last one needs no changeover after it
const FULL = 0.42; // where in each product the scoop stands full
const heroEl = $('.hero');
const heroCopy = $('.hero-copy');
const worldsEl = $('.worlds');
const names = $$('.names li');
const notes = $$('.notes p');
const giftEl = $('.gift');
const lid = $('.box-lid');
let lidP = null;
const header = $('.top');
const worldsPin = $('.worlds-pin');
const shelf = $('.shelf');
const scoopCanvas = $('[data-stage="worlds"]');
let enter = null;
document.documentElement.classList.add('flow');

// 0 when the section reaches the top, 1 when it lets go.
const through = (el) => {
  const r = el.getBoundingClientRect();
  return { p: -r.top / Math.max(1, r.height - window.innerHeight), seen: r.bottom > 0 && r.top < window.innerHeight };
};

// The opening and the scoop share the screen for a while: the first dissolves into the second without the page sliding.
// run: scroll the opening takes. lead: scroll the dissolve takes. rest: scroll for the four products.
// After that the full coffee scoop stays for 0.4 of a screen.
const handover = () => {
  const run = worldsEl.offsetTop - heroEl.offsetTop;
  const lead = Math.max(1, heroEl.offsetHeight - run - window.innerHeight);
  return { run, lead, rest: worldsEl.offsetHeight - window.innerHeight * 1.4 - lead };
};

names.forEach((li, i) => $('button', li).addEventListener('click', () => {
  const { lead, rest } = handover();
  const at = isSmall() ? (i + 0.5) / WORLDS.length : (i + 0.5) / UNITS;
  window.scrollTo({ top: worldsEl.offsetTop + lead + at * rest, behavior: calm ? 'auto' : 'smooth' });
}));
// On phones a sideways swipe also goes to the next or previous one.
let touch = null;
worldsEl.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
worldsEl.addEventListener('touchend', (e) => {
  if (!touch || !isSmall()) return;
  const dx = e.changedTouches[0].clientX - touch[0];
  const dy = e.changedTouches[0].clientY - touch[1];
  touch = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) names[current - Math.sign(dx)]?.firstElementChild.click();
}, { passive: true });

let lastY = window.scrollY;
let worldP = null;
let drift = 0; // follows the scroll directly, for the pieces behind the scoop
let behind = 0; // products the scoop still has to show before it catches up with the scroll
let heroQ = 0;
let current = -1;
let scoopReady = false;

function scrollPieces(dt) {
  const y = window.scrollY;
  const { run, lead, rest } = handover();
  heroQ = clamp((y - heroEl.offsetTop) / run);
  // On phones the words scroll off as usual, clearing the way for the nuts.
  const lift = isSmall() && !calm ? heroQ : 0;
  heroCopy.style.transform = lift ? `translateY(${-lift * run}px)` : '';
  const copy = lift ? 1 - smooth(0.08, 0.28, (lift * run) / window.innerHeight) : 1 - smooth(0.88, 1, heroQ);
  heroCopy.style.opacity = copy;
  heroCopy.style.visibility = copy ? '' : 'hidden';
  header.classList.toggle('solid', y > worldsEl.offsetTop + lead * 0.6);
  if (y > lastY + 4 && y > (isSmall() ? 60 : 500)) header.classList.add('away');
  else if (y < lastY - 4 || y < (isSmall() ? 40 : 200)) header.classList.remove('away');
  lastY = y;

  const w = through(worldsEl);
  const into = y - worldsEl.offsetTop;
  const k = clamp(into / lead);
  enter = enter === null || calm || !w.seen ? k : glide(enter, k, dt, 1.5);
  // The wall comes first, then the scoop, then the words.
  worldsPin.style.visibility = enter ? '' : 'hidden';
  worldsPin.style.opacity = smooth(0, 0.52, enter);
  const scene = smooth(0.34, 0.88, enter);
  scoopCanvas.style.opacity = scene;
  scoopCanvas.style.transform = scene < 1 ? `translateY(${(1 - scene) * 7}%)` : '';
  shelf.style.opacity = smooth(0.5, 0.95, enter);
  worldsEl.classList.toggle('in', enter > 0.6);
  const small = isSmall();
  const last = WORLDS.length - 1;
  let target = clamp(((into - lead) / rest) * UNITS, -1, UNITS - 0.001);
  // Phones: every stretch of scrolling belongs to one product, and the scoop plays from full to full at its own pace.
  // It never stops half poured, wherever the finger stops.
  if (small) target = enter < 0.5 ? -0.62 : clamp(Math.floor(((into - lead) / rest) * WORLDS.length), 0, last) + FULL;
  // Each product gets well over a second, however hard you scroll. Further behind, or already past the section, it catches up quicker.
  let speed = 0.72 * Math.max(1, (target - worldP) ** 2);
  if (small) {
    const f = worldP - Math.floor(worldP);
    // Nothing moves between a full scoop and the next pour, so that stretch is skipped quickly.
    speed = (worldP < 0.2 ? 0.4 : f > FULL - 0.02 && f < 0.64 ? 3 : 0.5) * Math.max(1, Math.abs(target - worldP) * 1.3);
  }
  worldP = worldP === null || calm || !w.seen ? target : glide(worldP, target, dt, speed * (w.p > 1 ? 3 : 1));
  const flow = clamp((into - lead) / rest, -0.4, 1.2) * UNITS;
  drift = small ? (calm ? target : glide(drift, flow, dt, 1.6)) : worldP;
  behind = into > lead && w.p < 1 ? Math.abs(target - worldP) : 0;
  // On phones the name changes as the pour begins.
  const i = clamp(Math.floor(small ? worldP + 0.32 : worldP), 0, last);
  if (i !== current) {
    current = i;
    names.forEach((el, k) => el.classList.toggle('on', k === i));
    notes.forEach((el, k) => el.classList.toggle('on', k === i));
    if (!scoopReady) $('.fallback').src = `assets/img/scoop-${WORLDS[i].name}.webp`;
  }

  const g = through(giftEl);
  if (!g.seen) lidP = null;
  else {
    const at = clamp(g.p);
    lidP = lidP === null || calm ? at : glide(lidP, at, dt, 0.5);
    const k = smooth(0.1, 0.85, lidP);
    const small = isSmall();
    lid.style.transform = `translate(${k * (small ? 18 : 46)}%, ${-k * (small ? 230 : 150)}%) rotate(${k * 16}deg) scale(${1.012 + k * 0.16})`;
    lid.style.setProperty('--lift', `${3 + k * 70}px`);
    lid.style.setProperty('--blur', `${5 + k * 50}px`);
  }
}

/* ---------- Stages ---------- */

const stages = [];
const canvasOf = (n) => $(`[data-stage="${n}"]`);

// The wall holds still while the beans pour with the scroll, and they stop when the visitor stops. A tap pours more.
function coffeeStage() {
  const s = new Pile(canvasOf('coffee'), { max: 640 });
  const photo = $('.wall img');
  const section = $('.coffee');
  const pin = $('.coffee-pin');
  let q = 0;
  // Measured on the photo: spout centre, then the inside of the container below it.
  const spots = [[0.143, 0.092, 0.199], [0.323, 0.276, 0.38], [0.4955, 0.452, 0.5525], [0.67, 0.627, 0.7305], [0.849, 0.8025, 0.911]];
  const amounts = [84, 58, 72, 50, 66];
  const holder = $('.pulls');
  holder.innerHTML = spots.map((_, i) => `<button class="pull" aria-label="Pour beans from dispenser ${i + 1} of 5"></button>`).join('');
  const btns = $$('.pull', holder);
  let poured = spots.map(() => 0);
  let scrolled = spots.map(() => 0);
  let map;
  const emptyOut = (i) => {
    const [l] = map.at(spots[i][1], 0);
    const [r] = map.at(spots[i][2], 0);
    s.nuts.filter((b) => b.body.position.x > l && b.body.position.x < r).forEach((b) => s.remove(b));
    poured[i] = 0;
  };
  s.build = () => {
    // Hold it centred, or by its lower edge when it is taller than the screen.
    const spare = window.innerHeight - pin.offsetHeight;
    pin.style.top = `${spare < 0 ? spare : spare / 2}px`;
    map = cover(photo, 2400, 1357);
    s.unit = map.w * 0.0185;
    const list = [];
    spots.forEach(([x, l, r], i) => {
      const [lx, top] = map.at(l, 0.768);
      const [rx, bottom] = map.at(r, 0.936);
      list.push(box(lx - 30, top - 400, 30, bottom - top + 400), box(rx, top - 400, 30, bottom - top + 400));
      list.push(box(lx - 10, bottom, rx - lx + 20, 40));
      const [bx, by] = map.at(x - 0.05, 0.07);
      const [ex, ey] = map.at(x + 0.075, 0.74);
      Object.assign(btns[i].style, { left: `${bx}px`, top: `${by}px`, width: `${ex - bx}px`, height: `${ey - by}px` });
      btns[i].hidden = ex < 20 || bx > s.w - 20;
    });
    s.setStatics(list);
  };
  s.pour = (i, n, gap = 34) => {
    // Once a container is full it empties before the next pour.
    if (poured[i] + n > 125) emptyOut(i);
    poured[i] += n;
    const [x, y] = map.at(spots[i][0], 0.672);
    for (let k = 0; k < n; k++) s.drop('coffee', x + (Math.random() - 0.5) * s.unit, y, { delay: k * gap, vy: 2.2, vx: (Math.random() - 0.5) * 0.9 });
  };
  s.scrolled = (dt) => {
    // Starts just before the wall stops moving, ends just before it lets go.
    const left = section.getBoundingClientRect().bottom - pin.getBoundingClientRect().bottom;
    const run = parseFloat(getComputedStyle(section, '::after').height) || 1;
    const held = run - left;
    const near = pin.getBoundingClientRect().bottom - window.innerHeight; // still below the screen
    const want = clamp((held - Math.max(0, near) + window.innerHeight * 0.12) / (run * 0.85 + window.innerHeight * 0.12));
    q = calm ? +(near < window.innerHeight * 0.3) : glide(q, want, dt, 0.3);
    amounts.forEach((n, i) => {
      const want = Math.round(n * clamp(q * 1.35 - i * 0.07));
      if (want > scrolled[i]) { s.pour(i, want - scrolled[i], 26); scrolled[i] = want; }
    });
    if (calm && s.queue.length) s.settle();
  };
  s.reset = () => { q = 0; poured = spots.map(() => 0); scrolled = spots.map(() => 0); };
  btns.forEach((b, i) => b.addEventListener('click', () => {
    s.pour(i, 34);
    if (calm) s.settle(400);
  }));
  s.build();
  return s;
}

function bagMaker() {
  const FULL = 120; // pieces drawn in a full bag
  const handful = Math.round(FULL / (BAG_LIMIT / 100)); // pieces per 100 grams
  const c = canvasOf('bag');
  const img = $('.bag');
  const s = new Pile(c, { max: FULL });
  s.build = () => {
    const o = c.getBoundingClientRect();
    const b = img.getBoundingClientRect();
    s.b = { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height };
    s.unit = b.width * 0.1;
    const { x, y, w, h } = s.b;
    s.setStatics([
      box(x - 60 + w * 0.075, y - 900, 60, h + 900), box(x + w * 0.925, y - 900, 60, h + 900),
      box(x, y + h * 0.808, w, 60),
    ]);
  };
  s.scoop = (id, n = handful) => {
    const { x, w } = s.b;
    for (let i = 0; i < n; i++) s.drop(id, x + w * (0.25 + Math.random() * 0.5), -20 - Math.random() * 30, { delay: i * 45, vy: 3 });
  };
  s.takeOut = (id) => { s.nuts.filter((n) => n.type === id).slice(-handful).forEach((n) => s.remove(n)); s.wake(); };
  // Put the chosen bag's contents back, already settled.
  s.refill = () => {
    s.clear();
    const { x, w, h } = s.b;
    let y = h * 0.7;
    const all = [];
    bags[active].forEach((g, id) => { for (let i = 0; i < (g / 100) * handful; i++) all.push(id); });
    all.sort(() => Math.random() - 0.5).forEach((id) => { s.drop(id, x + w * (0.15 + Math.random() * 0.7), y); y -= s.unit * 0.12; });
    s.settle(240);
  };
  s.build();
  if (weigh(bags[active])) s.refill();
  return s;
}

function watch(stage) {
  stages.push(stage);
  new IntersectionObserver((all) => {
    const e = all.at(-1); // the latest news, when a busy phone delivers several at once
    stage.visible = e.isIntersecting;
    if (e.isIntersecting) stage.wake?.();
  }, { rootMargin: '8% 0px' }).observe(stage.canvas);
  return stage;
}

async function start() {
  let hero = null;
  let scoop = null;
  let coffee = null;
  try {
    const photo = $('.room');
    let landed;
    await Promise.race([new Promise((shown) => { landed = entrance(photo, shown); }), new Promise((r) => { setTimeout(r, 6000); })]);
    await Promise.all([loadSprites(), photo.decode().catch(() => {})]);
    hero = watch(new Hero(canvasOf('hero'), photo, calm));
    landed.then(() => { hero.open = true; });
    photo.addEventListener('load', () => hero.build());
    const sc = new Scoop(canvasOf('worlds'), WORLDS, calm);
    await sc.load();
    scoop = watch(sc);
    scoopReady = true;
    sc.prepareAll();
    document.documentElement.classList.add('ready');
    coffee = watch(coffeeStage());
    bagStage = watch(bagMaker());
  } catch (err) {
    console.warn('Cut-outs unavailable, showing photos instead.', err);
  }

  let width = window.innerWidth;
  let timer;
  window.addEventListener('resize', () => {
    // Phone address bars change height while scrolling; piles only need a rebuild for a new width.
    clearTimeout(timer);
    timer = setTimeout(() => {
      const changed = window.innerWidth !== width;
      width = window.innerWidth;
      hero?.resize();
      hero?.build();
      scoop?.resize();
      scoop?.prepareAll();
      if (!changed && isSmall()) return;
      if (coffee) { coffee.resize(); coffee.clear(); coffee.reset(); coffee.build(); }
      if (bagStage) { bagStage.resize(); bagStage.build(); bagStage.refill(); }
    }, 160);
  });

  // Scenes that play with the scroll keep hard scrolling in check; the rest of the page may go twice as fast.
  const scenes = [heroEl, worldsEl, $('.coffee'), giftEl];
  const steer = calm ? () => {} : pace(() => {
    const mid = window.innerHeight / 2;
    const playing = scenes.some((e) => { const r = e.getBoundingClientRect(); return r.top < mid && r.bottom > mid; });
    // The scoop section is short: scroll freely, and the page only waits when the scoop falls behind.
    const r = worldsEl.getBoundingClientRect();
    if (r.top < -handover().lead && r.bottom > mid) return window.innerHeight * clamp(2 - behind * 2, 0.25, 1.9);
    return window.innerHeight * (playing ? 0.95 : 1.9);
  });

  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(t - last, 100);
    last = t;
    steer(dt);
    scrollPieces(dt);
    if (hero?.visible) hero.tick(dt, heroQ);
    if (scoop?.visible) scoop.tick(dt, worldP, drift);
    if (coffee?.visible) { coffee.scrolled(dt); coffee.tick(dt); }
    if (bagStage?.visible) bagStage.tick(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start();
