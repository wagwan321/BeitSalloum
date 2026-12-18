// Mouse wheel and trackpad scrolling that adapts. A normal scroll moves the page exactly as far as usual.
// Scrolling hard, many times in a row, is eased down, so the animations stay watchable.
// Touch, keyboard, the scroll bar and links are left alone.
import { clamp } from './sprites.js';

const WINDOW = 700; // ms of scrolling that count as "in a row"
const EASE = 95; // ms the page takes to glide after the wheel

// comfy(): pixels per second that still pass untouched.
export function pace(comfy) {
  let on = false;
  let pos = 0;
  let goal = 0;
  let set = 0;
  let recent = 0; // pixels asked for lately, fading over WINDOW
  let way = 0;
  let last = 0;

  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.shiftKey || e.defaultPrevented || !e.cancelable || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!px) return;
    if (Math.sign(px) !== way) { way = Math.sign(px); recent = 0; if (on) goal = pos; }
    recent = recent * Math.exp(-(e.timeStamp - last) / WINDOW) + Math.abs(px);
    last = e.timeStamp;
    const speed = (recent / WINDOW) * 1000;
    const soft = Math.min(1, (comfy() / speed) ** 0.75);
    if (!on) { on = true; pos = goal = set = window.scrollY; }
    goal = clamp(goal + px * soft, 0, document.documentElement.scrollHeight - window.innerHeight);
  }, { passive: false });
  for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, () => { on = false; }, { passive: true });

  return (dt) => {
    if (!on) return;
    if (Math.abs(window.scrollY - set) > 3) { on = false; return; } // something else moved the page
    pos += (goal - pos) * (1 - Math.exp(-dt / EASE));
    if (Math.abs(goal - pos) < 0.5) { pos = goal; on = false; }
    window.scrollTo({ top: pos, behavior: 'instant' });
    set = window.scrollY;
  };
}
