// One scroll, one product. Inside the scoop section every scroll, swipe or arrow key moves to the next product and
// no further, however hard it was. The section is pinned there, so the page can jump between its stops unseen.
// Scrolling on from the last product, or back from the first, carries on down or up the page as usual.

const AGAIN = 400; // ms before a new scroll counts, and the scoop has to be nearly done as well
const GOING = 1600; // ms before a scroll that never paused counts again
const jump = (top) => window.scrollTo({ top, behavior: 'instant' });

// stops(): the scroll position of each product. ready(): whether the scoop has caught up.
export function stepper(stops, areas, ready) {
  let since = 0; // when the last step or arrival happened
  let byTouch = false;
  let passing = false; // a link is carrying the page somewhere: let it through
  let hold = null; // where to stay while a finger is down or a flick runs out
  let down = false;
  let seen = window.scrollY;
  let moved = 0;

  const inside = (y) => { const s = stops(); return y >= s[0] - 2 && y <= s.at(-1) + 2; };
  const index = (y) => { const s = stops(); return s.reduce((a, v, i) => (Math.abs(v - y) < Math.abs(s[a] - y) ? i : a), 0); };
  const here = () => hold ?? window.scrollY;
  const arrive = () => { since = performance.now(); };
  const free = (rest) => performance.now() - since >= rest && ready();

  // Returns 'out' when the page should simply scroll on, 'wait' when this scroll is to be ignored, 'go' after a step.
  function move(dir, rest) {
    if (!free(rest)) return 'wait';
    const s = stops();
    const to = index(here()) + dir;
    if (to < 0 || to >= s.length) return 'out';
    arrive();
    if (hold !== null) hold = s[to];
    jump(s[to]);
    return 'go';
  }

  // The stop that scrolling from a to b would run past on its way in, if any.
  const gate = (a, b) => {
    const s = stops();
    if (a < s[0] - 2 && b >= s[0]) return s[0];
    if (a > s.at(-1) + 2 && b <= s.at(-1)) return s.at(-1);
    return null;
  };

  document.addEventListener('click', (e) => { if (e.target.closest?.('a[href^="#"]')) { passing = true; moved = performance.now(); hold = null; } });
  window.addEventListener('wheel', () => { byTouch = false; passing = false; hold = null; }, { passive: true });

  window.addEventListener('keydown', (e) => {
    const page = window.innerHeight * 0.9;
    const way = { ArrowDown: 40, PageDown: page, ' ': e.shiftKey ? -page : page, ArrowUp: -40, PageUp: -page }[e.key];
    if (!way || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || e.target.closest?.('input, textarea, select')) return;
    if (e.key === ' ' && e.target.closest?.('button, a')) return;
    byTouch = false;
    const y = window.scrollY;
    if (inside(y)) { if (move(Math.sign(way), e.repeat ? GOING : AGAIN) !== 'out') e.preventDefault(); return; }
    const stop = gate(y, y + way);
    if (stop !== null) { e.preventDefault(); arrive(); jump(stop); }
  });

  // Touch. The first movement decides: a step, or plain scrolling out of the section.
  let start = null;
  let mode = '';
  for (const el of areas) {
    el.addEventListener('touchstart', (e) => {
      mode = '';
      const on = e.touches.length === 1 && inside(here());
      start = on ? [e.touches[0].clientX, e.touches[0].clientY] : null;
      // The page may still be gliding from the last swipe, and then this touch cannot stop it. Holding does.
      hold = on ? stops()[index(here())] : null;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!start || mode === 'out' || e.touches.length > 1) return;
      const dx = e.touches[0].clientX - start[0];
      const dy = e.touches[0].clientY - start[1];
      if (!dx && !dy) return;
      const side = Math.abs(dx) > Math.abs(dy);
      const dir = -Math.sign(side ? dx : dy);
      if (!mode) {
        const to = index(here()) + dir;
        const leaving = !side && (to < 0 || to >= stops().length) && free(AGAIN);
        mode = leaving ? 'out' : 'step';
        if (leaving) { hold = null; return; }
      }
      if (e.cancelable) e.preventDefault();
      if (mode === 'step' && Math.max(Math.abs(dx), Math.abs(dy)) > 26) { mode = 'done'; move(dir, AGAIN); }
    }, { passive: false });
  }
  window.addEventListener('touchstart', () => { byTouch = true; passing = false; down = true; }, { passive: true });
  for (const t of ['touchend', 'touchcancel']) window.addEventListener(t, (e) => { down = e.touches.length > 0; moved = performance.now(); }, { passive: true });

  return {
    inside, gate, arrive, move, AGAIN, GOING,
    index: () => index(here()),
    to: (i) => { hold = null; jump(stops()[i]); },
    // Every frame: a flick that reaches the section stops at its first product, or at its last when coming back up.
    tick() {
      const now = performance.now();
      const y = window.scrollY;
      if (y !== seen) moved = now;
      if (byTouch && !passing && hold === null) {
        const stop = gate(seen, y);
        if (stop !== null) { hold = stop; arrive(); }
      }
      if (now - moved > 220 && !down) { hold = null; passing = false; }
      if (hold !== null && Math.abs(y - hold) > 1) jump(hold);
      seen = hold ?? y;
    },
  };
}
