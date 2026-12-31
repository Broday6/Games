import {open, download} from './browser.mjs';
import {ok, eq, near, done} from './lib.mjs';
const p = await open('wall-planner'); const t = s => p.textContent(s), clip = () => p.evaluate(() => navigator.clipboard.readText()), st = () => p.evaluate(() => JSON.parse(JSON.stringify(__wall.S))), clashes = () => p.evaluate(() => new Set(__wall.L.clash.map(c => c.id)).size);
const mid = async s => { const b = await p.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, k = await p.evaluate(() => __wall.G.k);
async function drag(sel, dx, dy) { const [x, y] = await mid(sel); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, {steps: 4}); await p.mouse.move(x + dx, y + dy, {steps: 4}); await p.mouse.up(); }
ok(/^\d+ sticks make \d+ boxes$/.test(await t('#head')), 'opens with a plan: ' + await t('#head')); eq(await clashes(), 0, 'sample is clean');
// drag an outlet onto the moulding, then let it fix itself
const x0 = (await st()).objs[2].x; await drag('[data-o="3"]', (39.5 - x0) * k, 0); near((await st()).objs[2].x, 39.5, .6, 'outlet follows the pointer'); eq(await clashes(), 1, 'clash is noticed'); ok(await p.locator('[data-act=fix]').isVisible(), 'offers a fix');
await p.click('[data-act=fix]'); eq(await clashes(), 0, 'fix clears it'); near((await st()).objs[2].x, 39.5, .6, 'the outlet stayed put'); ok((await t('#toast')).startsWith('All clear:'), await t('#toast'));
await p.click('#undo'); eq(await clashes(), 1, 'undo'); await p.click('#undo'); near((await st()).objs[2].x, x0, .01, 'undo twice'); await p.click('#redo'); eq(await clashes(), 1, 'redo'); await p.click('#undo');
// change how many boxes fit in one stretch
const [zx, zy] = await mid('[data-z="0"]'); await p.mouse.click(zx - 20, zy - 60); ok((await t('#tb')).includes('This stretch'), 'tap picks a stretch'); const n = await p.evaluate(() => __wall.L.zones[0].n); await p.click('[data-act=more]'); eq(await p.evaluate(() => __wall.L.zones[0].n), n + 1, 'one more box'); await p.click('[data-act=auto]'); eq(await p.evaluate(() => __wall.L.zones[0].n), n, 'back to automatic'); await p.click('[data-act=done]');
// rail drag, keyboard
const c0 = (await st()).chair; { const g = await p.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(), G = __wall.G; return {x: r.left + G.ox + 8 * G.k, y: r.top + G.T + (96 - __wall.S.chair - 1) * G.k}; }); await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x, g.y - 4 * k, {steps: 5}); await p.mouse.up(); } near((await st()).chair, c0 + 4, .6, 'chair rail drags up'); await p.click('#undo');
await p.focus('[data-o="4"]'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); near((await st()).objs[3].x, 116, .01, 'arrow keys move it, focus stays'); 
// typed sizes
const field = async (f, v) => { await p.fill(`[data-f="${f}"]`, v); await p.keyboard.press('Enter'); };
await field('W', "12' 6 1/2\""); eq((await st()).W, 150.5, 'feet and fractions'); ok((await st()).objs.every(o => o.x + o.w <= 150.5), 'everything stays on the shorter wall'); await field('W', 'banana'); eq((await st()).W, 150.5, 'nonsense is refused'); ok((await t('#toast')).includes('can’t read'), 'and says so'); await field('W', '14'); eq((await st()).W, 168, 'a bare 14 is feet'); await field('gap', '99'); eq((await st()).gap, 3, 'out of range refused');
for (const s of ['one', 'batten', 'grid', 'slat', 'two']) { await p.click(`[data-style=${s}]`); ok(/sticks? makes? \d/.test(await t('#head')), s + ': ' + await t('#head')); }
for (const a of ['door', 'window', 'outlet', 'switch']) { await p.click('#tb [data-act=done]').catch(() => {}); if (await p.locator(`[data-add=${a}]`).count()) await p.click(`[data-add=${a}]`); } ok((await st()).objs.length >= 5, 'adds things');
await p.locator('.stick').first().click(); eq(await p.locator('.stick').first().getAttribute('aria-pressed'), 'true', 'tick off a stick');
await p.click('#cp'); const plan = await clip(); ok(/BUY[\s\S]*CUT[\s\S]*PENCIL MARKS/.test(plan), 'plan text'); await p.click('#cq'); const q = await clip(); ok(/Total: \$[\d,]+/.test(q) && q.includes(await t('#total')), 'quote matches the page');
const f = await download(p, () => p.click('#pic')); eq(f.name, 'wall-plan.png', 'picture'); ok(f.text.length > 40000, 'picture has something in it');
await p.click('[data-paint="#a8573d"]'); await p.reload(); await p.waitForTimeout(500); eq((await st()).paint, '#a8573d', 'remembers the wall');
await p.finish();
// touch: a finger can drag an outlet on a phone
{ const q = await open('wall-planner', {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}); const b = await q.locator('[data-o="4"]').boundingBox(); ok(b.width >= 38 && b.height >= 38, 'outlet is big enough to touch: ' + Math.round(b.width)); const cdp = await q.context().newCDPSession(q), X = b.x + b.width / 2, Y = b.y + b.height / 2, ev = (type, x) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y: Y}]}); const a = await q.evaluate(() => __wall.S.objs[3].x); await ev('touchStart', X); for (let i = 1; i < 6; i++) await ev('touchMove', X - i * 5); await ev('touchEnd'); ok(await q.evaluate(() => __wall.S.objs[3].x) < a - 8, 'touch drag'); await q.finish(); }
done('wall planner in the browser');
