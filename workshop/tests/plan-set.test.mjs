// The blueprint reader: a whole made-up set, page by page, against an answer key written by hand from the drawings. Then the hard cases one at a time.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
import {core, toolPath, ok, eq, near, done} from './lib.mjs';
const C = core('plan-takeoff'), J = JSON.parse(fs.readFileSync(new URL('./plan-set.json', import.meta.url), 'utf8')), copy = v => JSON.parse(JSON.stringify(v));
const pages = () => J.pages.map(p => ({...p, words: p.words.map(([s, x, y, w, h, a]) => ({s, x, y, w, h, a}))}));
const strokes = Object.entries(J.strokes).map(([n, S]) => ({n: +n, S}));
const read = P => C.plainSet(C.readSet(P));
const ctx = {window: {}}; vm.runInNewContext(fs.readFileSync(path.join(path.dirname(toolPath('plan-takeoff')), 'products.js'), 'utf8'), ctx); const K = C.catalog(ctx.window.CATALOG);
const job = (set, ans = {}, on = {}) => C.job({v: 1, sheets: set.pages.map((p, i) => ({id: i + 1, name: p.title, kind: 'file', W: p.W, H: p.H, ppi: p.ppi || 1, ang: 0, lines: [], words: [], page: p.n})), rooms: [], openings: [], marks: [], goods: {ans, on}, rates: {...copy(C.RATES), markup: 0, tax: 0, min: 0, lab: Object.fromEntries(Object.keys(C.RATES.lab).map(k => [k, 0]))}, def: copy(C.DEF), trades: {mill: 1, trim: 0, paint: 0, floor: 0}, set}, K);
const hard = o => o.asks.filter(a => !a.soft), get = (E, re) => E.goods.places.find(o => re.test(o.name));
/* a page of our own: rows of [text, x, y, size] */
const page = (n, rows, {W = 3400, H = 2200, dpi = 100} = {}) => ({n, W, H, dpi, words: rows.map(([s, x, y, h = 20]) => ({s, x, y, h, w: s.length * h * .55, a: 0}))});

/* ---------- the made-up set, whole ---------- */
const R = read(pages());
eq(R.pages.map(p => p.kind), ['cover', 'floor', 'elevation', 'elevation', 'foundation', 'framing'], 'what every page is');
eq(R.pages.map(p => p.title), ['Cover sheet', 'Floor plan', 'Front and rear elevations', 'Left and right elevations', 'Foundation plan', 'Ceiling framing plan'], 'and what it is called');
for (const i of [1, 4]) { eq(R.pages[i].scale, 'dims', R.pages[i].title + ' scale is checked against its own dimensions'); near(R.pages[i].ppi * 48, R.pages[i].dpi, .6, 'and is a quarter inch to the foot'); }
eq([Math.round(R.pages[1].sizes[0] / 12), Math.round(R.pages[1].sizes[1] / 12)], [50, 51], 'the house is 50 feet by nearly 51');
const by = k => R.found.filter(f => f.k === k), one = k => by(k)[0];
eq([one('column').qty, one('column').core, one('column').out], [4, 5.5, 1], 'four porch posts round a 6x6, which is really 5 1/2');
eq([by('column')[1].qty, by('column')[1].pole], [3, 3.5], 'three steel posts in the basement, kept apart');
eq([one('bracket').qty, one('bracket').h, one('bracket').d], [8, 10, 5.25], 'eight corbels, 10 by 5 1/4');
eq([one('beam').w, one('beam').h], [8, 8], 'two false beams, 8 by 8'); eq([one('medallion').qty, one('medallion').w], [1, 24], 'one 24 inch medallion'); eq([one('vent').qty, one('vent').w, one('vent').h], [1, 24, 24], 'one 24 inch gable vent');
eq([one('crown').h, one('crown').out], [5.25, 1], '5 1/4 crown at the eaves'); eq(one('base').h, 5.5, '5 1/2 baseboard, off the notes on the cover'); eq(one('mantel').qty, 1, 'one mantel');
{ const f = one('casing'), n = {}; for (const o of f.open) n[o.w] = (n[o.w] || 0) + 1; eq(n, {36: 2, 42: 1, 72: 2}, 'five cased openings, each at its own width'); eq(f.h, 3.5, 'and the casing size from the notes'); ok(f.quotes.some(q => /CASING 3 1\/2/.test(q.t) && q.page === 1), 'with the page it came from'); }
eq([R.win.listed, R.win.seen, R.win.bad.length], [11, 11, 0], 'the window schedule agrees with the tags on the drawings');
ok(R.left.some(f => /beam/i.test(f.name)), 'real beams are left to the engineer'); ok(R.found.every(f => f.spots.every(s => s.x > 0 && s.x < 1 && s.y > 0 && s.y < 1 && R.pages.some(p => p.n === s.page))), 'every find has a place on a page');
ok(R.found.filter(f => !f.idea).every(f => f.quotes.length), 'and the words it was read from');
/* heads drawn over the front windows */
const drawn = copy(R); eq(C.useHeads(drawn, strokes), 3, 'three heads are drawn: two windows and the door');
{ const f = drawn.found.find(f => f.k === 'crosshead'); eq(f.units.map(u => [u.label, u.qty, !!u.drawn]), [['Window J', 1, false], ['Window K', 1, false], ['The front door', 1, true]], 'the door is added, marked as measured off the drawing'); ok(/3 heads drawn on page 3/.test(f.counted), f.counted); }

/* ---------- what is priced, and what is asked ---------- */
{ const E = job(drawn), posts = get(E, /Porch posts/), heads = get(E, /Crossheads/), mantel = get(E, /Mantel/), cased = get(E, /Cased openings/), corbels = get(E, /Corbels/);
  eq(hard(posts).map(a => a.f), ['h'], 'posts wait for a height'); eq(hard(mantel).map(a => a.f), ['bw', 'bh'], 'a mantel waits for the firebox'); eq(hard(cased).length, 0, 'cased openings need nothing more'); eq(hard(corbels).length, 0, 'nor do corbels');
  eq(hard(heads).map(a => a.f), ['dw0'], 'only the door width, measured off the drawing, is asked'); ok(heads.products.reduce((a, p) => a + p.qty, 0) === 2, 'the two window heads are priced already');
  near(cased.qty, 2 * [36, 36, 42, 72, 72].reduce((a, w) => a + 2 * (80 + 3.75) + w + 7.5, 0) / 12, .05, 'feet of casing: both sides of five openings, legs and heads cut to a miter'); ok(cased.products.length && cased.products.every(p => p.qty * 96 >= 0), 'on whole sticks');
  const sum = E.goods.places.filter(o => o.on).reduce((a, o) => a + o.cents, 0); near(sum, E.total, 1, 'the total is the sum of the lines'); ok(E.goods.places.filter(o => o.on && hard(o).length && !o.products.length).every(o => o.cents === 0), 'nothing waiting for an answer is in it');
  const A = job(drawn, {[posts.key]: {h: 102}, [mantel.key]: {bw: 36, bh: 30}, [heads.key]: {dw0: 74}}), p2 = get(A, /Porch posts/); eq(hard(p2).length, 0, 'answered'); eq(p2.products.reduce((a, p) => a + p.qty, 0) >= 4, true, 'four wraps to buy'); ok(p2.units[0].m.pick.h >= 102 && p2.units[0].m.pick.dim.iw >= 5.5, 'tall enough, and they go round the post'); ok(A.total > E.total, 'and the total goes up'); eq(hard(get(A, /Mantel/)).length, 0, 'the mantel question is settled'); eq(get(A, /Crossheads/).products.reduce((a, p) => a + p.qty, 0), 3, 'three heads');
  ok(E.goods.places.filter(o => o.idea).every(o => !o.on), 'our own ideas are never in the price until they are added'); }

/* ---------- saved, tampered with, and read back ---------- */
{ const back = C.setOf(copy(drawn)); const a = job(drawn), b = job(back); eq([b.total, b.goods.places.length], [a.total, a.goods.places.length], 'a saved set prices the same'); eq(b.goods.places.map(o => o.asks.map(q => q.f || q.q)), a.goods.places.map(o => o.asks.map(q => q.f || q.q)), 'and asks the same questions');
  eq([C.setOf(null), C.setOf({}), C.setOf({pages: 1, found: []})], [null, null, null], 'junk is not a set'); const bad = C.setOf({pages: [{n: 1, W: 'x', H: -5, kind: {}, title: '<b>'}], found: [{k: 'column', qty: 1e99, spots: [{page: 1, x: 9, y: 'a'}], units: [{win: 'NaN'}]}, {k: 'nonsense'}, null, 7], also: 'x', left: {}}); ok(bad.found.length === 1 && bad.found[0].qty <= 9999 && bad.found[0].spots.length === 0, 'only what makes sense is kept'); ok(isFinite(job(bad).total), 'and it can still be priced'); }

/* ---------- pages with awkward names ---------- */
{ const rooms = [['LIVING ROOM', 700, 500], ['KITCHEN', 1500, 500], ['DINING', 2300, 600], ['BEDROOM 1', 700, 1200], ['BATH', 1400, 1300], ['GARAGE', 2500, 1300]];
  eq(read([page(1, [...rooms, ['WINDOW SCHEDULE', 2900, 300, 30], ['A', 2800, 360], ['3040', 2900, 360]])]).pages[0].kind, 'floor', 'rooms all over the page make it a floor plan, whatever table is on it');
  eq(read([page(1, [['ROOM FINISH SCHEDULE', 900, 200, 34], ...rooms.map(([s], i) => [s, 600, 300 + i * 60])])]).pages[0].kind, 'schedule', 'room names in one column are a finish schedule'); }

/* ---------- words that must not become products ---------- */
{ const L = (rows, i = 0) => { const S = read([page(1, [['MAIN FLOOR PLAN', 1700, 2050, 44], ['LIVING ROOM', 900, 700, 24], ['PORCH', 900, 1800, 24], ...rows])]); return {found: S.found.map(f => f.k), left: S.left.length, S}; };
  eq(L([['W10X33 STEEL BEAM ABOVE', 1500, 900]]).found.includes('beam'), false, 'a steel beam is not a ceiling beam'); eq(L([['(3) 2X12 HEADER', 1500, 900]]).found, [], 'nor is a header a crosshead'); eq(L([['WALL MOUNTED HAND RAIL', 1500, 900]]).found, [], 'a hand rail is not a chair rail');
  eq(L([['RIDGE VENT', 1500, 900], ['DRYER VENT', 1700, 1000], ['RANGE HOOD VENTED TO EXTERIOR', 1500, 1200]]).found, [], 'other vents are not gable vents'); ok(L([['FAUX WOOD BEAMS 6X8', 900, 800]]).found.includes('beam'), 'a false beam is'); ok(L([['CROWN MOULDING 4 1/2"', 900, 800]]).found.includes('crown'), 'crown by name');
  eq(L([]).found, [], 'an empty plan suggests nothing'); eq(read([page(1, [])]).found, [], 'a page with no words too'); eq(read([]).pages, [], 'and no pages at all'); }

/* ---------- strokes: heads and posts, drawn here to known sizes ---------- */
{ const ppi = 4, S = [], line = (x, y, w) => S.push([x - w / 2 * ppi, y, x + w / 2 * ppi, y]), win = (x, y, w, head) => { line(x, y - 36 * ppi, w + 7); if (head) line(x, y - 42 * ppi, w + 11); }; win(400, 900, 36, 1); win(1000, 900, 48, 1); win(1600, 900, 36, 0);
  const H = C.headsOn(S, ppi, [{x: 400, y: 900, win: 36}, {x: 1000, y: 900, win: 48}, {x: 1600, y: 900, win: 36}]); eq(H.windows.map(w => !!w.over), [true, true, false], 'a head is only counted where one is drawn'); near(H.windows[1].drawn, 55, .3, 'its trim measured'); 
  for (let i = 0; i < 30; i++) line(1600, 900 - (38 + i * 4) * ppi, 47); eq(C.headsOn(S, ppi, [{x: 400, y: 900, win: 36}, {x: 1600, y: 900, win: 36}]).windows.map(w => !!w.over), [true, false], 'rows of siding are not a head'); }
{ const ppi = 4, S = [], post = (x, top, h, w, panel) => { const X = x * ppi, l = w / 2 * ppi, t = top * ppi, b = (top + h) * ppi; S.push([X - l, t + 4 * ppi, X - l, b - 6 * ppi], [X + l, t + 4 * ppi, X + l, b - 6 * ppi], [X - l - 1.5 * ppi, t, X + l + 1.5 * ppi, t], [X - l - 1.5 * ppi, b, X + l + 1.5 * ppi, b]); if (panel) S.push([X - l / 2, t + 9 * ppi, X + l / 2, t + 9 * ppi], [X - l / 2, b - 11 * ppi, X + l / 2, b - 11 * ppi]); };
  for (const x of [100, 187, 274]) post(x, 60, 98, 8, 1); const P = C.postsOn(S, ppi, [87, 87]); eq([P?.n, !!P?.panel], [3, true], 'three posts 87 inches apart, with a panel'); near(P.h, 98, .6, 'and their height, cap to base'); eq(C.postsOn(S, ppi, [60, 60]), null, 'not when they stand somewhere else'); eq(C.postsOn(S, 0, [87]), null, 'and never without a scale'); }

/* ---------- a fat pole, trim with a crown on top, garage doors, and walls measured by hand ---------- */
{ const S = read([page(1, [['BASEMENT PLAN', 1500, 2050, 40], ['5 1/2" LALLY COLUMN TYP', 900, 900], ['5 1/2" LALLY COLUMN TYP', 1500, 900], ['SCALE: 1/4" = 1\'-0"', 1500, 2100]]), page(2, [['FRONT ELEVATION', 1500, 2050, 40], ['OUTSIDE CORNERS - 1X8 + CROWN MOLDING CAP', 900, 300], ['INSIDE CORNERS - 1X1', 900, 340], ['WINDOWS & DOORS - 1X4 + HEAD CROWN MOLDING', 900, 380], ['GARAGE DOOR', 2200, 1500], ['GARAGE DOOR', 2600, 1500]])]), T = S.also.find(f => f.k === 'trimboard'), G = S.also.find(f => f.k === 'garage');
  ok(T?.list.some(t => /^Outside corners: 1x8/.test(t)) && T.list.some(t => /^Inside corners/.test(t)) && T.list.some(t => /^Windows/.test(t)), 'boards with a crown on top are still in the board list'); ok(/2 garage doors/.test(G?.name || ''), 'two garage doors, and a word to look at what goes over them');
  const f = S.found.find(f => f.pole), none = {...K, fams: {...K.fams, column: K.fams.column.filter(f => f.shape !== 'round')}}, go = (k, h) => { const s = copy(S), E = C.job({v: 1, sheets: s.pages.map((p, i) => ({id: i + 1, name: p.title, kind: 'file', W: p.W, H: p.H, ppi: p.ppi || 1, ang: 0, lines: [], words: [], page: p.n})), rooms: [], openings: [], marks: [], goods: {ans: {[f.id]: {h, qty: 4}}}, rates: copy(C.RATES), def: copy(C.DEF), trades: {mill: 1, trim: 0, paint: 0, floor: 0}, set: s}, k); return E.goods.places.find(o => o.ak === f.id); };
  eq(go(K, 90).units[0].m.pick.shape, 'round', 'a round pole takes a round cover'); { const o = go(none, 90), q = o.units[0].m.pick; ok(q.shape !== 'round' && q.dim.iw >= 5.7, 'with none that fits, a square wrap that does'); ok(o.why.some(t => /square wrap/.test(t)), 'and it says why'); near(o.pieces[0].len, 90, .3, 'cut to the height'); } }
{ const S = read(pages()), base = S.found.find(f => f.k === 'base'), st = s => ({v: 1, sheets: s.pages.map((p, i) => ({id: i + 1, name: p.title, kind: 'file', W: p.W, H: p.H, ppi: p.n === 2 ? 4 : p.ppi || 1, ang: 0, lines: [], words: [], page: p.n})), rooms: [], openings: [], marks: [], goods: {ans: {[base.id]: {ft: 1, h: 5.25}}, runs: {[base.id]: [{s: 2, p: [0, 0, 480, 0, 480, 576]}, {s: 2, p: [600, 0, 1080, 0]}, {s: 99, p: [0, 0, 9, 9]}]}}, rates: copy(C.RATES), def: copy(C.DEF), trades: {mill: 1, trim: 0, paint: 0, floor: 0}, set: s}), J1 = st(S), o = C.job(J1, K).goods.places.find(o => o.ak === base.id);
  near(o.qty, 32, 1e-6, 'walls clicked on the plan: 10, 12 and 10 feet'); eq(o.runs.map(r => Math.round(r.len)), [120, 144, 120], 'each one cut on its own'); ok(o.asks.some(a => /1 corner/.test(a.q)), 'the corner between them is pointed out'); ok(!o.open && o.cents > 0, 'and it is priced');
  const back = C.clean({...J1, job: {}}); eq(back?.goods.runs[base.id]?.map(r => r.p.length), [6, 4], 'they are kept with the job, and a line on a page that is gone is not'); eq(C.clean({...J1, goods: {runs: {x: [{s: 2, p: ['a', 1]}, 7], __proto__: 1}}, job: {}})?.goods.runs, {}, 'junk is dropped'); }

/* ---------- what comes back from Claude is checked before it is used ---------- */
{ const o = C.fromEye({title: 'x'.repeat(500), lines: [{t: 'FLOOR PLAN', pic: 1, x: 50, y: 50, big: 1}, {t: 'FLOOR PLAN', pic: 1, x: 50, y: 50, big: 1}, {t: 'off the page', pic: 1, x: 500, y: 5}, {t: 9}, null], seen: [{what: 'post', count: 4, pic: 1, x: 10, y: 10, sure: true, holds: false}, {what: 'post', count: 9, holds: true}, {what: 'shutter', count: 2, sure: false}, {what: 'constructor', count: 3}, {what: 'vent', count: 1e9, pic: 1, x: 5, y: 5}]}, [[0, 0, 1, 1]], 2, 1000, 800);
  eq([o.title.length, o.lines.length, o.seen.map(q => [q.k, q.qty])], [60, 1, [['column', 4], ['vent', null]]], 'only sound values are kept, and nothing that carries weight'); eq(C.fromEye('nope', [], 1, 10, 10).lines, [], 'and nonsense gives nothing');
  const S = copy(R), n0 = S.found.length, seen = [{what: 'post', k: 'column', name: 'Porch posts', out: 1, qty: 6, where: 'front', said: '', page: 3, x: .5, y: .5}, {what: 'coffer', k: 'coffer', name: 'Coffered ceiling', out: 0, qty: 1, where: 'Den', said: '', page: 2, x: .5, y: .5}]; C.mergeEye(S, [{n: 3, lines: [], seen}]); const f = S.found.find(f => f.k === 'column'), c = S.found.find(f => f.k === 'coffer');
  eq([f.qty, f.again.n], [4, 6], 'a count from a picture never replaces the one on the plan'); eq([S.found.length, c.idea, c.by], [n0 + 1, 1, 'claude'], 'something new is an idea, marked as such'); eq(get(job(S), /Coffer/).on, false, 'and is never priced by itself'); }

/* ---------- a set of 200 pages reads in good time ---------- */
{ const P = []; for (let i = 0; i < 34; i++) P.push(...pages().map(p => ({...p, n: i * 6 + p.n}))); const t = performance.now(), S = read(P), ms = performance.now() - t; eq(S.pages.length, 204, 'all pages'); ok(ms < 8000, 'read in ' + Math.round(ms) + ' ms'); }
done('plan-set');
