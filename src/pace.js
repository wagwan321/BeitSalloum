// Mouse wheel and trackpad scrolling that adapts. A normal scroll moves the page exactly as far as usual.
// Scrolling hard, many times in a row, is eased down, so the animations stay watchable.
// In the scoop section one scroll is one product, see steps.js.
// Touch, the scroll bar and links are left alone.
import { clamp } from './sprites.js';

const WINDOW = 700; // ms of scrolling that count as "in a row"
const EASE = 95; // ms the page takes to glide after the wheel
const PAUSE = 180; // ms without movement that end a scroll

// comfy(): pixels per second that still pass untouched. plain: no gliding, for visitors who turn off motion.
export function pace(comfy, steps, plain) {
  let on = false;
  let pos = 0;
  let goal = 0;
  let set = 0;
  let recent = 0; // pixels asked for lately, fading over WINDOW
  let way = 0;
  let last = 0;
  // The scroll going on now: how far, its strongest push, the weakest since then, and whether it already moved one product.
  let sum = 0;
  let peak = 0;
  let low = Infinity;
  let spent = false;

  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.shiftKey || e.defaultPrevented || !e.cancelable || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!px) return;
    const size = Math.abs(px);
    const turned = Math.sign(px) !== way;
    // A trackpad keeps rolling after the fingers lift, weaker and weaker. Stronger again means a new scroll.
    if (turned || e.timeStamp - last > PAUSE || size > low * 2.5 + 12) { sum = 0; peak = 0; low = Infinity; spent = false; }
    sum += size;
    if (size >= peak) peak = low = size; // still speeding up
    low = Math.min(low, size);
    if (turned) { way = Math.sign(px); recent = 0; if (on) goal = pos; }
    recent = recent * Math.exp(-(e.timeStamp - last) / WINDOW) + size;
    last = e.timeStamp;

    const y = window.scrollY;
    if (steps.inside(y)) {
      const fading = size < peak * 0.6;
      const went = fading || sum < 24 ? 'wait' : steps.move(way, spent ? steps.GOING : steps.AGAIN);
      if (went !== 'out') {
        e.preventDefault();
        on = false;
        if (went === 'go') spent = true;
        return;
      }
    }
    if (plain) {
      const stop = steps.gate(y, y + px);
      if (stop !== null) { e.preventDefault(); spent = true; steps.arrive(); window.scrollTo({ top: stop, behavior: 'instant' }); }
      return;
    }
    e.preventDefault();
    const speed = (recent / WINDOW) * 1000;
    const soft = Math.min(1, (comfy() / speed) ** 0.75);
    if (!on) { on = true; pos = goal = set = y; }
    goal = clamp(goal + px * soft, 0, document.documentElement.scrollHeight - window.innerHeight);
    const stop = steps.gate(y, goal);
    if (stop !== null) { goal = stop; spent = true; }
  }, { passive: false });
  for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, () => { on = false; }, { passive: true });

  return (dt) => {
    if (!on) return;
    if (Math.abs(window.scrollY - set) > 3) { on = false; return; } // something else moved the page
    const out = !steps.inside(pos);
    pos += (goal - pos) * (1 - Math.exp(-dt / EASE));
    if (Math.abs(goal - pos) < 0.5) { pos = goal; on = false; }
    window.scrollTo({ top: pos, behavior: 'instant' });
    set = window.scrollY;
    if (out && steps.inside(pos)) steps.arrive();
  };
}
