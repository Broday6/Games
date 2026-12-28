import {open, download} from './browser.mjs';
import {ok, eq, near, done, toolPath} from './lib.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stone-')), src = fs.readFileSync(path.join(path.dirname(toolPath('stone-quote')), 'assets.js'), 'utf8');
const shot = path.join(dir, 'house.jpg'); fs.writeFileSync(shot, Buffer.from(src.match(/"garage":"data:image\/jpeg;base64,([^"]+)"/)[1], 'base64'));
const drawn = (p, n) => p.waitForFunction(k => __stone.R.drawn >= k, n, {timeout: 40000});
const at = async (p, x, y) => p.evaluate(([x, y]) => { const r = document.getElementById('view').getBoundingClientRect(); return [r.left + x / __stone.R.w * r.width, r.top + y / __stone.R.h * r.height]; }, [x, y]);
const dragPx = async (p, a, b) => { const A = await at(p, ...a), B = await at(p, ...b); await p.mouse.move(...A); await p.mouse.down(); await p.mouse.move((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); await p.mouse.move(...B, {steps: 4}); await p.mouse.up(); };
const next = async (p, f) => { const n = await p.evaluate(() => __stone.R.drawn || 0); await f(); await drawn(p, n + 1); };
const px = (p, x, y) => p.evaluate(([x, y]) => [...document.getElementById('after').getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3), [x, y]);

const mine = async () => { // a customer's own photo, start to finish
  const p = await open('stone-quote'); await drawn(p, 1);
  await p.setInputFiles('#file', shot); await p.waitForFunction(() => __stone.S.name === 'house.jpg' && document.getElementById('hint').style.display === 'flex');
  for (const q of [[336, 489], [1541, 478], [1545, 945], [334, 907]]) await p.mouse.click(...await at(p, ...q));
  await drawn(p, 1); eq(await p.evaluate(() => __stone.S.walls.length), 1, 'four taps make a wall'); ok(await p.locator('.note.w').isVisible(), 'warns that the size is a guess');
  await next(p, async () => { await p.selectOption('#kk', 'w'); }); await next(p, async () => { await p.fill('#kv', '24 ft'); await p.keyboard.press('Enter'); });
  const g = await p.evaluate(() => { const g = __stone.R.G[0]; return [g.W, g.H]; }); near(g[0], 288, .01, 'typed width'); near(g[1], 107, 8, 'height read from the photo'); eq(await p.locator('.note.w').count(), 0, 'warning goes once a size is typed');
  await p.click('[data-m=open]'); await next(p, () => dragPx(p, [480, 545], [1385, 925]));
  const o = await p.evaluate(() => { const g = __stone.R.G[0]; return {...g.ops[0], H: g.H, p: __stone.S.walls[0].ops[0].p}; }); near(o.p[0], 497, 3, 'door left edge snaps to the trim'); near(o.p[2], 1367, 4, 'right edge too'); near(o.w, 208, 4, 'door width'); ok(o.v + o.h >= o.H, 'door reaches the ground');
  // pull a peak up out of the top edge
  await next(p, () => dragPx(p, [938, 483], [912, 112])); eq(await p.evaluate(() => __stone.S.walls[0].pts.length), 5, 'plus handle adds a peak');
  const same = (x, y) => p.evaluate(([x, y]) => { const g = i => document.getElementById(i).getContext('2d').getImageData(x, y, 1, 1).data, a = g('before'), b = g('after'); return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }, [x, y]);
  ok(await same(1470, 800) > 20, 'stone runs over the bush before it is marked'); await next(p, () => p.click('#find')); const nf = await p.evaluate(() => __stone.S.front.length); ok(nf >= 2, 'finds things in front by itself: ' + nf); eq([await same(1470, 800), await same(415, 780)], [0, 0], 'both bushes stay in front'); ok(await same(700, 520) > 20, 'wall between them is stone');
  await next(p, () => p.click('#undo')); eq(await p.evaluate(() => __stone.S.front.length), 0, 'one undo takes them all back'); await p.click('[data-m=front]'); await next(p, () => dragPx(p, [1386, 638], [1562, 954])); eq(await same(1470, 800), 0, 'boxing one by hand works too');
  const wall = await px(p, 700, 520); await p.click('[data-m=brushOff]'); await next(p, () => dragPx(p, [660, 520], [740, 520])); const w2 = await px(p, 700, 520); ok(wall.join() !== w2.join(), 'brush takes stone off'); await p.click('#hintX');
  await next(p, () => p.click('#undo')); eq((await px(p, 700, 520)).join(), wall.join(), 'undo puts it back exactly');
  await p.click('#t-stone'); await next(p, () => p.click('[data-v=part]')); ok(await p.evaluate(() => __stone.T.sills > 0), 'part-way stone gets a cap'); await next(p, () => p.click('#upto [data-v=full]'));
  await next(p, () => p.click('#looks [data-v=brick]')); ok((await px(p, 700, 520)).join() !== wall.join(), 'picking a stone changes the wall');
  await p.click('#t-quote'); await p.fill('#who', 'Pat Example'); await p.fill('[data-pr=panel]', '110'); await p.keyboard.press('Tab'); await p.waitForTimeout(80);
  const q = await p.evaluate(() => ({t: __stone.Q.total, n: __stone.T.order, l: __stone.Q.lines, e: document.activeElement.dataset.pr})); eq(q.l[0].sum, q.n * 110, 'new price used'); eq(q.e, 'glue', 'Tab goes on to the next price');
  const c = await download(p, () => p.click('#csv')); eq(c.name, 'pat-example-cart.csv', 'csv name'); ok(c.text.includes(`${q.n},110,${q.n * 110}`), 'csv holds the order'); ok(c.text.includes('Old red brick'), 'and the stone');
  const f = await download(p, () => p.click('#pdf')); ok(f.text.startsWith('%PDF-1.4'), 'pdf'); ok(f.text.includes('(Pat Example)') && f.text.includes('(Cut plan)'), 'quote has the customer and the cut plan');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#job')]); const job = path.join(dir, 'a.stonejob.json'); await d.saveAs(job);
  await p.click('#eg [data-v=room]'); await p.waitForFunction(() => __stone.S.eg === 'room' && __stone.R.drawn > 0, null, {timeout: 40000}); await p.setInputFiles('#file', job); await p.waitForFunction(() => __stone.S.job.who === 'Pat Example' && __stone.R.drawn > 0, null, {timeout: 40000});
  eq(await p.evaluate(() => [__stone.T.order, __stone.Q.total]), [q.n, q.t], 'a saved job opens to the same quote'); await p.finish();
};
const small = async () => { // phone: no sideways scroll, big targets, keyboard and compare handle
  for (const width of [360, 700]) { const p = await open('stone-quote', {viewport: {width, height: 800}, hasTouch: true}); await drawn(p, 1);
    for (const t of ['stone', 'wall', 'quote']) { await p.click('#t-' + t); await p.waitForTimeout(150); eq(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}px ${t} no sideways scroll`);
      const r = await p.evaluate(() => ({s: [...document.querySelectorAll('button,input:not([type=checkbox]):not(#file),select')].filter(e => e.offsetParent && !e.closest('svg')).filter(e => { const b = e.getBoundingClientRect(); return b.height < 43.5 || b.width < 43.5; }).map(e => e.id || e.className || e.textContent), t: [...document.querySelectorAll('aside *,header *')].filter(e => e.offsetParent && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).length})); eq(r, {s: [], t: 0}, `${width}px ${t} targets and text`); }
    await p.finish(); }
};
const stones = async () => { // every stone, on every example, must cover the same wall: nothing half drawn
  const p = await open('stone-quote'); await drawn(p, 1); const cover = () => p.evaluate(() => { const g = i => document.getElementById(i).getContext('2d').getImageData(0, 0, __stone.R.w, __stone.R.h).data, a = g('before'), b = g('after'); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n * 4 / a.length; });
  const want = await p.evaluate(() => { const o = __stone.R.covs[0].cover; let n = 0; for (const v of o) if (v > 128) n++; return n / o.length; });
  for (const l of await p.$$eval('#looks [data-v]', e => e.map(x => x.dataset.v))) { if (await p.evaluate(() => __stone.S.look) !== l) await next(p, () => p.click(`#looks [data-v=${l}]`)); near(await cover() / want, .96, .08, l + ' covers the whole wall'); }
  for (const e of ['room', 'side']) { await p.click(`#eg [data-v=${e}]`); await p.waitForFunction(k => __stone.S.eg === k && __stone.R.drawn > 0, e, {timeout: 40000}); await p.waitForTimeout(400); const a = await cover(); await next(p, () => p.click('#looks [data-v=brick]')); ok(a > .05 && Math.abs(await cover() / a - 1) < .08, e + ' stays covered when the stone changes'); } await p.finish(); };
const wheel = async () => { // everything in the side panel can be reached with a mouse wheel, and the photo stays put
  for (const [width, height] of [[1200, 609], [1440, 900], [900, 700]]) { const p = await open('stone-quote', {viewport: {width, height}}); await drawn(p, 1);
    for (const t of ['stone', 'wall', 'quote']) { await p.click('#t-' + t); await p.mouse.move(width - 120, height - 80); for (let i = 0; i < 12; i++) await p.mouse.wheel(0, 400); await p.waitForTimeout(250); const r = await p.evaluate(t => { const e = document.getElementById('p-' + t), l = [...e.children].filter(x => x.offsetHeight).pop().getBoundingClientRect(); return {last: l.bottom <= innerHeight + 1, stage: Math.round(document.getElementById('stage').getBoundingClientRect().top) >= 50, y: scrollY}; }, t); eq(r, {last: true, stage: true, y: 0}, `${width}x${height} ${t} scrolls to its end`); } await p.finish(); } };
const keys = async () => { const p = await open('stone-quote'); await drawn(p, 1); await p.focus('#cmp'); const a = await p.evaluate(() => document.getElementById('cmp').style.left); await p.keyboard.press('ArrowRight'); ok(a !== await p.evaluate(() => document.getElementById('cmp').style.left), 'arrow keys move the compare line');
  await p.click('#t-wall'); await p.focus('[data-h="pt:0"]'); const x = await p.evaluate(() => __stone.S.walls[0].pts[0].x); await next(p, async () => { await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(60); await p.keyboard.press('ArrowLeft'); }); near(await p.evaluate(() => __stone.S.walls[0].pts[0].x), x - 2, .01, 'arrow keys nudge a corner'); ok(await p.evaluate(() => document.activeElement?.dataset?.h === 'pt:0'), 'focus stays on the corner');
  await p.click('#t-quote'); await p.click('#spare [data-v="10"]'); eq(await p.evaluate(() => __stone.T.order), await p.evaluate(() => __stone.T.panels + Math.ceil(__stone.T.panels * .1)), 'spare panels added'); await p.finish(); };
await Promise.all([mine(), small(), stones(), wheel(), keys()]); fs.rmSync(dir, {recursive: true}); done('stone-quote e2e');
