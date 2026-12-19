# Beit Salloum website

A single static page. Upload `index.html` and `assets/` to any host.
On Vercel, every push to `main` deploys by itself, using `vercel.json`.

## See it locally

    python -m http.server 5180

Then open http://localhost:5180

## Change the shop details

At the top of `src/main.js`: phone, opening hours, market dates, products,
`BAG_LIMIT` (grams one bag holds, now 2000) and `MAX_BAGS` (bags per order, now 6).
Hours and phone also appear as text in `index.html`. After editing anything in `src/`, run:

    npm install
    npm run build

## How the falling nuts work

Everything that falls is a cut-out photo, not a 3D model.

- `src/entrance.js`: how the opening builds itself: empty counter, bag, words, and no nuts yet. The flower shows only while a slow connection loads the photos. `empty-*.webp` is the counter without the bag and `bag-*.webp` the bag's outline, both matching `room-*.webp`.
- `src/hero.js`: the opening. No nuts until the visitor scrolls; then they fall into the bag, a few bounce off its rim onto the counter, and they rise again if you scroll back.
- `src/scoop.js`: the brass scoop for nuts, dried fruits, chocolates and coffee. One scroll is one product, and every pour plays to the end. On phones the scoop is larger. `scatter()` sets the soft pieces falling behind it: how many, how big, how fast.
- `src/steps.js`: makes every scroll, swipe or arrow key in the scoop section move exactly one product, however hard it was.
- `src/heaps.js`: which nut lies where in each full scoop. Every piece in `assets/img/cut` is a whole cut-out photo, and the one that falls is the one that stays.
- `src/pile.js`: physics for the coffee dispensers and the bag.
- `src/sprites.js`: loads the cut-outs and draws them. `cut/fall.webp` is the sharper set used only by the opening.

Pace: the heights of `.hero`, `.worlds`, `.coffee::after` and `.gift` in `assets/css/style.css` set how much scrolling each animation takes. Taller is slower. In `.worlds` that only counts for the fade before the first product. `src/pace.js` leaves a normal mouse or trackpad scroll alone and slows down hard scrolling; `WINDOW` and the speeds at the end of `src/main.js` tune it.
`glide()` in `src/sprites.js` sets how closely they follow a fast flick.

Image files ending in `-s` are half size, for phones.
Visitors who turn off motion get still scenes.

## Photos

Every picture was generated with Higgsfield, using the shop's Instagram posts as reference.
Swap in real photography by replacing files in `assets/img` with the same names and sizes.
