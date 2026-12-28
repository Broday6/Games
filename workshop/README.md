# Workshop

Small tools that run in a browser with no build step and no account: open a folder's `index.html`.
Nothing you load or type leaves your computer. All sample data is made up.

| Folder | What it does |
| --- | --- |
| `marble-machine/` | Pick a tune, play one, or open a MIDI file. It works out a wall of chimes so a bouncing marble hits every note on the beat. |
| `daily-three/` | Three new mini golf holes a day, the same for everyone. Par comes from a solver that has already played them. |
| `preflight/` | Compare a before and after CSV before you import it. It flags the changes that look like mistakes. |
| `wasted-words/` | Finds the words in a search terms report that cost money and never sell, and drafts the negatives. |
| `wall-planner/` | Lays out wall moulding around outlets, windows and furniture, then gives a cut list, marks and a job quote. |
| `offer-check/` | Works out what a mineral or royalty offer is worth, when it pays back, and where it stops making sense. |
| `stone-quote/` | Take a photo of a wall, tap its corners, and see it in stone at true scale, in the photo's own light. Lists and draws every part, plans every cut, shows what goes to waste and what it costs, compares textures on the same wall, and makes the quote PDF and a cart file. Products come from `products.js` (made-up samples here; swap in your own). |

## Credits

`stone-quote/` uses stone scans from [Poly Haven](https://polyhaven.com) (CC0) and sample photos from Pexels (277667, 1866149, 221540; free license).

## Tests

`tests/<tool>.test.mjs` checks the maths in Node. `tests/<tool>.e2e.mjs` drives the page in a browser and needs Playwright.

```
node tests/marble-machine.test.mjs
node tests/marble-machine.e2e.mjs
```
