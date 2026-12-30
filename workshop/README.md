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
| `drawing-press/` | Pick a product and a size, get a dimensioned shop drawing: views, section, cut plan, parts and waste, as PDF, DXF and SVG. Batch mode does a whole list. Products come from `products.js`. |
| `plan-takeoff/` | For sales reps. Drop in a whole blueprint set. It finds every product the designer already called for, in the designer's own words, puts it on the drawing, and shows what else could be supplied for the house. Each product goes only on a page that can show it. Inside trim is a thin line along the walls of the floor plan, and a wall view shows every wall of the room straight on, with its windows, doors and fireplace. Brackets and vents go on the outside views. Nothing goes on a cut through the house, a detail or a framing page. Click anything on the drawing to change, move or remove it. Picking and changing a product works like a store: categories, filters with counts, a page for each product with its size and finish buttons, and one button to add it or swap it. Or type it the way you say it (`6x8 beam`, `gable bracket 8/12`). Then click the drawing: beams fill the room, a gable bracket takes the roof pitch, a shutter pair fits the window. Your own products can be typed in or pasted from a spreadsheet. It checks the scale, counts parts and waste, and makes a fillable PDF form for the builder or architect, a quote and an order spreadsheet. A scan or a photo gives rooms and trim only. Products come from `products.js`. |
| `search-rescue/` | Load a store's search report and product list. It finds the searches that end in nothing though the product is there, writes the fixes, and tests each fix on every search before you accept it. |

## Credits

`stone-quote/` uses stone scans from [Poly Haven](https://polyhaven.com) (CC0) and sample photos from Pexels (277667, 1866149, 221540; free license).
`drawing-press/` draws its lettering with "Press Lettering", a cut-down and renamed copy of [Routed Gothic](https://webonastick.com/fonts/routed-gothic/). Copyright (c) 2017 Darren Embry, with Reserved Font Name Routed Gothic. Licensed under the [SIL Open Font License 1.1](https://openfontlicense.org); the full license text is inside the font in the page.

## Tests

`tests/<tool>.test.mjs` checks the maths in Node. `tests/<tool>.e2e.mjs` drives the page in a browser and needs Playwright. `plan-set` is the second pair for `plan-takeoff/`: it reads a whole blueprint set. `plan-set.json` holds the words and lines of the made-up sample set.

```
node tests/marble-machine.test.mjs
node tests/marble-machine.e2e.mjs
```
