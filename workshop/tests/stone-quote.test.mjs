import {core, ok, eq, near, done, toolPath} from './lib.mjs';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const C = core('stone-quote'), P = {w: 43.5, h: 23.5};
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// a virtual camera: a wall of known size, photographed from known places, must come back at its true size
const W = 1800, H = 1200;
const cam = (ry, rx, f, w, h) => ([u, v]) => { const X = u - w / 2, Y = v - h / 2; let x = X * Math.cos(ry), z = -X * Math.sin(ry), y = Y * Math.cos(rx) - z * Math.sin(rx); z = Y * Math.sin(rx) + z * Math.cos(rx) + 520; return [f * x / z + W / 2, f * y / z + H / 2]; };
for (const [ry, rx, f] of [[.5, .2, 1500], [.3, .15, 1500], [-.8, .1, 1500], [-.8, .25, 1300], [.6, -.3, 2400], [-.45, -.2, 1900]]) {
  const c = cam(ry, rx, f, 240, 100), q = [[0, 0], [240, 0], [240, 100], [0, 100]].map(c);
  const g = C.solve({pts: q.map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'w', val: 240}}, W, H);
  near(g.H, 100, .05, `height from width, camera ${ry},${rx}`); eq(g.how, 'solved', 'lens solved'); near(g.f * W, f, 2, 'lens length');
  const mid = C.proj(g.Mi, ...c([77, 31])); near(mid[0], 77, .01, 'point across'); near(mid[1], 31, .01, 'point down');
  // the same wall sized by one door height drawn on it
  const a = c([60, 20]), b = c([60, 100]), g2 = C.solve({pts: q.map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'line', val: 80, x1: a[0], y1: a[1], x2: b[0], y2: b[1]}}, W, H);
  near(g2.W, 240, .1, 'width from an 80 in door'); 
  // corners a pixel or so out still give a sane size
  const j = q.map(p => ({x: p[0] + (rnd() - .5) * 2, y: p[1] + (rnd() - .5) * 2, c: 1})); { const s = C.solve({pts: j, known: {kind: 'w', val: 240}}, W, H); near(s.H, 100, Math.max(3, s.spread * 100), 'shaky corners stay inside the stated error'); ok(s.spread < .25, 'stated error is useful: ' + s.spread.toFixed(3)); }
  // things 1.25 in off the wall move toward the camera, never through it
  const o = g.out(120, 50, 1.25), s = C.proj(g.M, 120, 50); ok(Math.hypot(o[0] - s[0], o[1] - s[1]) < 6, 'thickness offset is small');
}
{ const c = cam(0, 0, 1500, 240, 100), q = [[0, 0], [240, 0], [240, 100], [0, 100]].map(c), g = C.solve({pts: q.map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'h', val: 100}}, W, H); near(g.W, 240, .01, 'flat-on photo'); }
{ const c = cam(.5, 0, 1500, 240, 100), q = [[0, 0], [240, 0], [240, 100], [0, 100]].map(c), g = C.solve({pts: q.map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'w', val: 240}}, W, H, 1500 / 1800); near(g.H, 100, .05, 'lens length from the photo file fills the gap'); eq(g.how, 'photo', 'says so'); }
eq(C.solve({pts: [[0, 0], [10, 0], [2, 1], [0, 10]].map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'w', val: 100}}, W, H), null, 'dented shape refused');

// lengths
for (const [s, v] of [["12' 6\"", 150], ['12-6', 150], ['12 ft 6 in', 150], ['12.5 ft', 150], ['150', 150], ['150 in', 150], ['5 1/2', 5.5], ['5½ in', 5.5], ['3.8 m', 149.606], ['80"', 80], ["8'", 96], ['8 feet', 96], ['2 ft 3 1/2 in', 27.5]]) near(C.parseLen(s), v, .01, 'length ' + s);
ok(isNaN(C.parseLen('wide')), 'words are not lengths'); eq(C.ftIn(150), '12 ft 6 in', 'ft in'); eq(C.ftIn(5.5), '5½ in', 'half'); eq(C.ftIn(96), '8 ft', 'even feet'); eq(C.ftIn(11.9), '1 ft', 'rounds up a foot'); eq(C.ftIn(C.parseLen(C.ftIn(137.5))), C.ftIn(137.5), 'round trip');

// cut plans: every plan covers the wall exactly, and every offcut really fits in its panel
const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
const check = (n, poly, ops) => {
  const L = C.layout(poly, ops, P), net = C.netArea(poly, ops), sum = L.pieces.reduce((s, p) => s + p.a, 0);
  near(sum / net, 1, .02, n + ': pieces cover the wall'); near(L.area, net, .01, n + ': area');
  ok(L.panels >= net / (P.w * P.h) - .01, n + ': never fewer panels than the area'); ok(L.panels <= L.pieces.length, n + ': never more panels than pieces');
  let bad = 0, moved = 0, clash = 0; const seen = new Set();
  for (const s of L.sheets) for (const p of s.p) { seen.add(p); if (p.px < -.02 || p.py < -.02 || p.px + p.w > P.w + .02 || p.py + p.h > P.h + .02) bad++; if (p.L && p.px > .02 || p.R && p.px + p.w < P.w - .52 || p.T && p.py > .02 || p.B && p.py + p.h < P.h - .52) moved++; for (const q of s.p) if (q !== p && p.px < q.px + q.w - .01 && q.px < p.px + p.w - .01 && p.py < q.py + q.h - .01 && q.py < p.py + p.h - .01) clash++; }
  eq([bad, moved, clash, seen.size], [0, 0, 0, L.pieces.length], n + ': offcuts fit, keep their joining edges and do not overlap'); return L;
};
const plain = check('plain', rect(240, 94), []); eq(plain.panels >= 23 && plain.panels <= 26, true, 'plain wall count ' + plain.panels);
eq(C.layout(rect(435, 23.5), [], P).panels, 10, 'ten whole panels need ten'); eq(C.layout(rect(435, 23.5), [], P).cuts, 0, 'and no cuts');
check('gable', [[0, 96], [144, 0], [288, 96]], []); check('gable house', [[0, 100], [144, 0], [288, 100], [288, 200], [0, 200]], [{u: 48, v: 116, w: 192, h: 90}]);
check('two windows', rect(276, 123), [{u: 46, v: 15, w: 56, h: 91}, {u: 174, v: 14, w: 52, h: 91}]); check('knee wall', rect(360, 36), [{u: 100, v: -40, w: 36, h: 90}]);
for (let i = 0; i < 12; i++) { const w = 90 + rnd() * 300, h = 40 + rnd() * 110; check('random ' + i, rect(w, h), [{u: rnd() * w * .5, v: rnd() * h * .4, w: 20 + rnd() * 60, h: 20 + rnd() * 60}]); }
near(C.netArea(rect(100, 100), [{u: 10, v: 10, w: 20, h: 20}, {u: 20, v: 20, w: 20, h: 20}]), 10000 - 700, .001, 'overlapping openings counted once');

// the sample catalogue, the parts list, the cutting and the waste
const page = fs.readFileSync(toolPath('stone-quote'), 'utf8').match(/<script id="core">([\s\S]*?)<\/script>/)[1], {Shop: B, Synth} = vm.runInNewContext(page + ';({Shop,Synth})'), box = {window: {}};
vm.runInNewContext(fs.readFileSync(path.join(path.dirname(toolPath('stone-quote')), 'products.js'), 'utf8'), box); const cat = box.window.CATALOG;
for (const t of cat.tex) { ok(t.lw <= t.w && t.lh <= t.h, t.id + ' covers no more than its size'); for (const k in t.acc) ok(cat.acc[t.acc[k]], `${t.id} ${k} exists`); for (const f of t.fins) ok(f.e[1] && f.e[2] > 0 && f.lab.length === 3, `${t.id} ${f.e[0]} is complete`); }
const geo = (w, h, poly = rect(w, h)) => ({poly, W: w, H: h}), tex = cat.tex[0], fin = tex.fins[1], win = {u: 60, v: 20, w: 36, h: 40, kind: 'window'};
{ const J = B.job([{geo: geo(240, 94), ops: [win], top: 0, left: 'out', right: 'in'}], tex, cat, {spare: 10, windowSills: true}), L = B.parts(J, cat, tex, fin, {covers: 2, samples: 1}), by = Object.fromEntries(L.map(l => [l.id, l]));
  eq([J.out.qty, J.in.qty, J.sill.qty], [2, 2, 1], '94 in of corner takes two 48 in lengths, the window sill one'); eq(J.spare, Math.ceil(J.panels * .1), 'spare'); eq([by.panel.qty, by.panel.each, by.panel.sum], [J.order, 108, J.order * 108], 'panels at the finish price');
  eq([by.out.sku, by.cover.qty, by.sample.sku], ['SMP-OC-BUF', 2, 'SMP-LED-BUF-S'], 'parts follow the finish'); eq(by.glue.qty, Math.ceil(J.order / 4), 'glue'); eq(by.screws.qty, Math.ceil(J.order * 6 / 40), 'screws'); near(J.edge, 2 * (240 + 94) + 2 * (36 + 40), .01, 'edges to caulk');
  eq([by.varnish.miss, by.varnish.sum], ['price', 0], 'a missing price is flagged, not guessed'); const q = B.total(L, {labor: 9, ship: 75, tax: 6}, J.sqft); near(q.total, q.goods + Math.round(J.sqft) * 9 + 75 + q.tax, .011, 'quote adds up'); near(q.tax, (q.goods + 75) * .06, .006, 'tax on goods and delivery'); eq(q.missing.map(l => l.id), ['varnish', 'touch'], 'and listed');
  const L2 = B.parts(J, cat, tex, fin, {over: {[by.panel.sku]: 90, varnish: 25}, off: {glue: 1}}); eq([L2[0].each, L2.find(l => l.id === 'varnish').sum, L2.some(l => l.id === 'glue')], [90, 25, false], 'typed prices and left-out parts'); }
{ const J = B.job([{geo: geo(240, 94), ops: [{u: 60, v: 40, w: 36, h: 60, kind: 'door'}], top: 36, left: 'out', right: ''}], tex, cat); near(J.sqft, (240 - 36) * 36 / 144, .01, 'stone part way up'); eq(J.runs.sill.map(r => r.len), [60, 144], 'the cap stops at the door and starts again'); eq(J.sill.qty, 5, 'and is cut from 48 in lengths: 144 is three, 60 is one and a bit'); eq(J.out.qty, 1, 'shorter corner'); }
{ const t = cat.tex.find(t => !t.acc.in), J = B.job([{geo: geo(120, 90), ops: [], top: 0, left: 'in', right: ''}], t, cat), l = B.parts(J, cat, t, t.fins[0]).find(l => l.id === 'in'); eq([l.miss, l.sum], ['part', 0], 'a part nobody makes is said out loud'); }
// long parts: nothing lost, nothing too long, never more than one length over the least possible
for (let i = 0; i < 40; i++) { const runs = Array.from({length: 1 + rnd() * 7 | 0}, () => ({len: 5 + rnd() * 150})), b = B.bars(runs, 48); near(b.bars.reduce((s, x) => s + x.p.reduce((q, p) => q + p.len, 0), 0), b.need, .4, 'every run covered'); ok(b.bars.every(x => x.p.reduce((s, p) => s + p.len, 0) + x.left <= 48.06 && x.left >= 0), 'fits the length'); ok(b.qty >= Math.ceil(b.need / 48 - .01) && b.qty <= Math.ceil(b.need / 48 * 1.7) + 1, 'sensible count'); }
// waste: used + kept + scrap is exactly what was bought, and an offcut never overlaps stone that is on the wall
for (let i = 0; i < 25; i++) { const w = 90 + rnd() * 300, h = 40 + rnd() * 110, gable = i % 3 === 0 ? [[0, 50], [w / 2, 0], [w, 50], [w, h + 50], [0, h + 50]] : rect(w, h), ops = [{u: rnd() * w * .5, v: 50 + rnd() * h * .4, w: 20 + rnd() * 60, h: 20 + rnd() * 60, kind: 'door'}], J = B.job([{geo: geo(w, gable === 0 ? h : h + 50, gable), ops, top: 0}], cat.tex[i % 8], cat), W1 = B.waste(J, 100); near(W1.used + W1.kept + W1.scrap, W1.bought, .5, 'adds up'); ok(W1.check < .03, 'pieces and wall agree: ' + W1.check.toFixed(4)); near(W1.cost, W1.pct * J.panels * 100, .01, 'waste priced');
  let bad = 0; for (const s of W1.offcuts) for (const p of s.p) for (let k = 0; k < 30; k++) { const x = s.free.x + rnd() * s.free.w, y = s.free.y + rnd() * s.free.h; if (x < p.px || y < p.py || x > p.px + p.w || y > p.py + p.h) continue; const X = x - p.px + p.x, Y = y - p.py + p.y; if (C.inside(gable, X, Y) && !ops.some(o => X > o.u && X < o.u + o.w && Y > o.v && Y < o.v + o.h)) bad++; } eq(bad, 0, 'offcuts are clear of the stone'); ok(W1.offcuts.every(s => s.free.w >= 12 && s.free.h >= 8 && s.free.x + s.free.w <= J.P.w && s.free.y + s.free.h <= J.P.h), 'and big enough to keep'); }
{ const J = B.job([{geo: geo(435, 23.5), ops: [], top: 0}], tex, cat), w = B.waste(J, 100); eq([w.whole, Math.round(w.pct * 1000)], [10, 0], 'ten whole panels waste nothing'); }
// colors
near(B.dE([50, 10, 10], [50, 10, 10]), 0, 1e-9, 'same color'); ok(B.dE([50, 10, 10], [54, 10, 10]) < B.dE([50, 10, 10], [50, 10, -20]), 'a little lighter is closer than another hue'); near(B.lab(255, 255, 255)[0], 100, .1, 'white'); eq(B.nearest(cat, fin.lab)[0].fin, fin, 'its own color comes back first');
{ const r = B.rival([{geo: geo(240, 94), ops: [win], top: 0}], cat, cat.tex[6], fin, {}); ok(r.goods > 0 && r.panels > 20, 'priced in another stone'); const s = B.stops({geo: geo(240, 94), ops: [], top: 0}, tex, cat); eq(s.map(x => x.rows), [1, 2, 3, 0], 'whole rows, then the top'); }
// a wall grown from one picture: tiles without a seam, and only uses what is in the picture
{ const n = 150, d = new Uint8ClampedArray(n * 130 * 4); for (let y = 0; y < 130; y++) for (let x = 0; x < n; x++) { const e = (y * n + x) * 4, k = 60 + 120 * ((Math.sin(x / 7) * Math.cos(y / 5) + 1) / 2) + rnd() * 20; d[e] = k; d[e + 1] = k * .8; d[e + 2] = k * .6; d[e + 3] = 255; } const o = Synth.quilt([{d, w: n, h: 130}], 256, 128, {bw: 84, bh: 76, ov: 22}), at = (x, y) => o[(y * 256 + x) * 4]; const step = x => { let s = 0; for (let y = 0; y < 128; y++) s += Math.abs(at(x, y) - at((x + 1) % 256, y)); return s; }, all = Array.from({length: 255}, (_, x) => step(x)).sort((a, b) => a - b); ok(step(255) <= all[240] * 1.3, `edges meet (${step(255) | 0}, inside up to ${all[240] | 0})`); let zero = 0; for (let i = 3; i < o.length; i += 4) zero += !o[i - 1]; eq(zero, 0, 'no holes'); }
{ const d = new Uint8ClampedArray(740 * 798 * 4).fill(150); B.joints(d, 740, 798, {w: .1}, 43.5); const v = (x, y) => d[(y * 740 + x) * 4]; ok(v(370, 200) < 90 && v(200, 200) === 150, 'upper row joint sits mid panel'); ok(v(0, 600) < 90 && v(370, 600) === 150, 'lower row joint sits at the edge'); ok(v(200, 0) < 90, 'and rows have a joint between them'); }
eq(C.csv([['a,b', '=1+1', 'x"y', -5]]), '"a,b",\'=1+1,"x""y",-5', 'csv is safe to open');

// light: a painted wall with a shadow and siding lines. The shadow must survive, the lines must not
{ const w = 400, h = 300, px = new Uint8ClampedArray(w * h * 4); const q = [[20, 20], [380, 20], [380, 280], [20, 280]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sh = x < 200 ? .3 : 1, line = y % 12 === 0 ? .5 : 1, e = (y * w + x) * 4; [.6, .5, .35].forEach((c, k) => px[e + k] = C.SR[Math.round(c * sh * line * 4096)]); px[e + 3] = 255; }
  const g = C.solve({pts: q.map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'w', val: 180}}, w, h), L = C.readLight(px, w, h, g, g.poly, [], null), at = (u, v) => L.rgb[((v - L.y0) * L.s | 0) * L.gw * 3 + ((u - L.x0) * L.s | 0) * 3 + 1];
  near(at(30, 60) / at(150, 60), .3, .06, 'shadow keeps its depth'); let lo = 9, hi = 0; for (let v = 20; v < 110; v += .7) { lo = Math.min(lo, at(150, v)); hi = Math.max(hi, at(150, v)); } ok(lo / hi > .9, `siding lines removed (${(lo / hi).toFixed(2)})`); ok(L.rgb.every(v => v > 0 && v < 2), 'no gaps in the light');
  // stone goes only where it should
  const n = 64, tex = new Uint8Array(n * n * 4).fill(150), T2 = C.makeTile(tex, tex, n, 40), out = new Uint8ClampedArray(px), op = [{u: 60, v: 40, w: 40, h: 40}], cv = C.coverage(g, g.poly, op, null, w, h); C.coverage(g, g.poly, op, null, 40, 30, .1); C.render(out, w, h, g, T2, L, cv); const ch = (x, y) => out[(y * w + x) * 4] !== px[(y * w + x) * 4] || out[(y * w + x) * 4 + 2] !== px[(y * w + x) * 4 + 2];
  ok(!ch(10, 10) && !ch(390, 150), 'nothing outside the wall'); ok(ch(40, 40) && ch(350, 250), 'stone on the wall'); const c = C.proj(g.M, 80, 60).map(Math.round); ok(!ch(...c), 'window left alone'); const m = new Uint8Array(w * h).fill(255); eq(C.coverage(g, g.poly, [], m, w, h).cover.some(v => v > 0), false, 'mask keeps stone off'); }

// cutting out: a green disc on a brown wall
{ const w = 120, h = 100, rgb = new Uint8Array(w * h * 3), wall2 = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - 60, y - 50) < 26, e = (y * w + x) * 3, k = (rnd() - .5) * 26; (d ? [60, 110, 40] : [180, 120, 80]).forEach((c, i) => rgb[e + i] = c + k); if (!d && x < 25) wall2.push(rgb[e], rgb[e + 1], rgb[e + 2]); }
  for (const s of [null, wall2]) { const a = C.cutout(rgb, w, h, [28, 18, 92, 82], 4, s); let miss = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) miss += a[y * w + x] !== (Math.hypot(x - 60, y - 50) < 26 ? 1 : 0); ok(miss < 60, `outline found, ${miss} of ${w * h} pixels off`); } }
// the cut is the cheapest one: compare with trying every answer on tiny grids
{ const D = [[1, 0], [0, 1], [1, 1], [-1, 1]]; let bad = 0; for (let r = 0; r < 12; r++) { const g = new C.Cut(4, 3), t = [], e = []; for (let i = 0; i < 12; i++) { t.push([rnd() * 10, rnd() * 10]); g.t(i, ...t[i]); } for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) D.forEach(([a, b], k) => { const X = x + a, Y = y + b; if (X < 0 || X > 3 || Y > 2) return; const c = rnd() * 4; e.push([y * 4 + x, Y * 4 + X, c]); g.n(y * 4 + x, k, Y * 4 + X, c); }); const cost = m => t.reduce((s, [a, b], i) => s + (m[i] ? b : a), 0) + e.reduce((s, [i, j, c]) => s + (m[i] !== m[j] ? c : 0), 0); let best = 1e9; for (let q = 0; q < 4096; q++) best = Math.min(best, cost([...Array(12)].map((_, i) => q >> i & 1))); if (cost([...g.solve()]) > best + 1e-3) bad++; } eq(bad, 0, 'cheapest cut every time'); }
// lens length out of a photo file
{ const b = new Uint8Array(80), d = new DataView(b.buffer); d.setUint16(0, 0xFFD8); d.setUint16(2, 0xFFE1); d.setUint16(4, 70); d.setUint32(6, 0x45786966); const t = 12; d.setUint16(t, 0x4949); d.setUint16(t + 2, 42, true); d.setUint32(t + 4, 8, true); d.setUint16(t + 8, 1, true); d.setUint16(t + 10, 0x8769, true); d.setUint32(t + 18, 26, true); d.setUint16(t + 26, 1, true); d.setUint16(t + 28, 0xA405, true); d.setUint16(t + 36, 26, true); near(C.lensFrom(b.buffer), 26 / 36, 1e-6, '26 mm phone lens'); eq(C.lensFrom(new ArrayBuffer(9)), null, 'no data, no guess'); }
// panels are not copies of each other: stones change shade from panel to panel, and blocks take different pieces of the surface
{ const w = 120, h = 40, px = new Uint8Array(w * h * 4), lab = new Uint8Array(w * h), tone = [0, 90, 120, 150, 180, 110, 140];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = x % 20 === 0 || y < 2 ? 0 : 1 + (x / 20 | 0), e = (y * w + x) * 4; lab[y * w + x] = l; px[e] = tone[l] + 10; px[e + 1] = tone[l]; px[e + 2] = tone[l] - 10; px[e + 3] = 255; }
  const s = C.shades(px, lab), n = s.G.length / 3 / (s.N + 1); eq(s.N, 6, 'six stones found'); ok(s.G.slice(0, n * 3).every(v => v === 1), 'joints keep their color');
  let lo = 9, hi = 0, spread = 9; for (let l = 1; l <= 6; l++) { let a = 9, b = 0; for (let v = 0; v < n; v++) { const g = s.G[(l * n + v) * 3 + 1], z = g * C.LIN[tone[l]]; lo = Math.min(lo, z); hi = Math.max(hi, z); a = Math.min(a, g); b = Math.max(b, g); } spread = Math.min(spread, b / a); }
  ok(spread > 1.8, 'every stone gets a real range of shades'); ok(lo > C.LIN[90] * .85 && hi < C.LIN[180] * 1.15, 'no shade the finish does not have'); eq([...C.shades(px, lab).G].join(), [...s.G].join(), 'the same wall every time it is drawn');
  const N = 256, sk = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = 110 + rnd() * 60; sk[i * 4] = sk[i * 4 + 1] = sk[i * 4 + 2] = v; sk[i * 4 + 3] = 255; }
  const T = C.makeFlat(sk, N, N, {iw: 64, ih: 64, W: N, H: N, blk: {w: 40, h: 20, shift: .5, gap: .1, bevel: .3, dark: .2, spread: .05}}), W2 = 480, H2 = 240, o = new Uint8ClampedArray(W2 * H2 * 4).fill(200), g = C.solve({pts: [[0, 0], [W2, 0], [W2, H2], [0, H2]].map(p => ({x: p[0], y: p[1], c: 1})), known: {kind: 'w', val: 120}}, W2, H2);
  C.render(o, W2, H2, g, T, {E: 1, s: 1, gw: 130, gh: 70, x0: -2, y0: -2, rgb: new Float32Array(130 * 70 * 3).fill(1)}, C.coverage(g, g.poly, [], null, W2, H2));
  const at = (x, y) => o[(y * W2 + x) * 4], cut = (cx, cy) => { const r = []; for (let y = 8; y < 72; y++) for (let x = 8; x < 152; x++) r.push(at(cx * 160 + x + (cy & 1 ? 0 : -80), cy * 80 + y)); return r; };
  const cor = (a, b) => { const m = v => v.reduce((x, y) => x + y) / v.length, p = m(a), q = m(b); let x = 0, y = 0, z = 0; a.forEach((v, i) => { x += (v - p) * (b[i] - q); y += (v - p) ** 2; z += (b[i] - q) ** 2; }); return x / Math.sqrt(y * z); };
  const B = [cut(1, 0), cut(2, 0), cut(0, 1), cut(1, 1), cut(2, 1), cut(1, 2), cut(2, 2)]; let worst = 0; B.forEach((a, i) => B.forEach((b, j) => { if (j > i) worst = Math.max(worst, Math.abs(cor(a, b))); })); ok(worst < .3, `no two panels the same (${worst.toFixed(2)})`);
  const row = y => { let t = 0; for (let x = 20; x < 460; x++) t += at(x, y); return t / 440; }; ok(Math.min(row(79), row(80)) < row(60) * .93 && Math.min(row(159), row(160)) < row(140) * .93, 'a joint every 20 in up the wall'); }
done('stone-quote');
