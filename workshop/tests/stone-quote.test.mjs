import {core, ok, eq, near, done} from './lib.mjs';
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

// parts and price
const prod = {w: 43.5, h: 23.5, cornerH: 23.5, sillL: 48, perTube: 4, perPanel: 6, shift: .5, windowSills: true}, wall = {geo: {poly: rect(240, 94), W: 240, H: 94}, ops: [{u: 60, v: 20, w: 36, h: 40, kind: 'window'}], top: 0, left: true};
const T = C.takeoff([wall], prod, 10); eq(T.corners, 4, '94 in of corner in 23.5 in pieces'); eq(T.spare, Math.ceil(T.panels * .1), 'spare'); eq(T.sill, 36, 'sill under the window'); eq(T.sills, 1, 'one sill'); eq(T.glue, Math.ceil(T.order / 4), 'glue');
const half = C.takeoff([{...wall, top: 36, ops: [{u: 60, v: 40, w: 36, h: 60, kind: 'door'}]}], prod, 0); near(half.sqft, (240 - 36) * 36 / 144, .01, 'stone part way up'); eq(half.sill, 204, 'cap runs the wall less the door'); eq(half.corners, 2, 'shorter corner');
const Q = C.quote(T, {panel: 100, corner: 50, sill: 30, glue: 8.5, screws: 14, labor: 9, ship: 75}); near(Q.total, Q.lines.reduce((s, l) => s + l.qty * l.each, 0) + Math.round(T.sqft) * 9 + 75, .01, 'quote adds up');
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
done('stone-quote');
