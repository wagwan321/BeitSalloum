// The opening builds itself once: empty counter, the bag drops onto it, the words land. No nuts yet: those wait for the scroll (hero.js).
// The flower only shows while a slow connection is still bringing the photos.
// index.html decides whether it plays (class "enter"); without it, or if anything fails, the page is simply there.
import { cover, loadImage } from './sprites.js';

const AFTER = 1300; // ms the words still need once the bag has landed

// The fonts load without holding up the page, so the words wait for them a moment.
async function fonts() {
  const link = document.querySelector('.fonts');
  if (link.media !== 'all') await new Promise((r) => { link.addEventListener('load', r, { once: true }); });
  await Promise.all(['400 1em Marcellus', '300 1em Alexandria', '400 1em Alexandria', '500 1em Alexandria'].map((f) => document.fonts.load(f)));
}

// shown() runs when the photos are in, so the rest of the page loads after them.
// Resolves once the bag stands on the counter.
export async function entrance(photo, shown) {
  const root = document.documentElement;
  if (!root.classList.contains('enter')) { shown(); return; }
  const finish = () => { root.classList.remove('enter', 'go'); layers.forEach((l) => l.remove()); };
  const layers = [];
  // Reloaded further down the page, or tired of waiting: no show.
  if (window.scrollY > window.innerHeight * 0.15) { finish(); shown(); return; }
  try {
    const kind = photo.currentSrc.includes('tall') ? 'tall' : 'wide';
    const size = kind === 'tall' ? [1080, 1910] : [2400, 1357];
    const foot = kind === 'tall' ? [0.63, 0.697] : [0.752, 0.741]; // where the bag touches the counter
    const [empty] = await Promise.all([
      loadImage(`assets/img/empty-${kind}.webp`), loadImage(`assets/img/bag-${kind}.webp`), photo.decode(),
      Promise.race([
        fonts().catch(() => {}),
        new Promise((r) => { setTimeout(r, 900); }),
      ]),
    ]);
    if (!root.classList.contains('enter')) { shown(); return; } // the page gave up waiting
    empty.className = 'room enter-empty';
    empty.alt = '';
    const bag = new Image();
    bag.src = photo.currentSrc;
    bag.alt = '';
    bag.className = 'room enter-bag';
    const mask = `url(${new URL(`assets/img/bag-${kind}.webp`, document.baseURI)})`;
    bag.style.webkitMaskImage = mask;
    bag.style.maskImage = mask;
    const framing = getComputedStyle(photo).objectPosition; // differs by screen shape
    bag.style.webkitMaskPosition = framing;
    bag.style.maskPosition = framing;
    const [x, y] = cover(photo, ...size).at(...foot);
    bag.style.transformOrigin = `${x}px ${y}px`;
    await bag.decode();
    photo.parentElement.before(empty);
    photo.parentElement.after(bag);
    layers.push(empty, bag);
    root.classList.add('go');
    shown();
    // The full photo, with the bag's shadow, starts to show at the moment of landing.
    await new Promise((r) => { photo.addEventListener('animationstart', r, { once: true }); setTimeout(r, 3000); });
    setTimeout(finish, AFTER);
  } catch (err) {
    finish();
    shown();
  }
}
