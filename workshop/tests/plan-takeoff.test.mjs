// Plan takeoff: every number is checked against plans whose true sizes are known, or against sums worked by hand.
import fs from 'node:fs'; import vm from 'node:vm';
import {core, toolPath, ok, eq, near, done} from './lib.mjs';
const C = core('plan-takeoff');
const S0 = () => ({sheets: [{id: 1, ppi: 1}], rooms: [], openings: [], rates: JSON.parse(JSON.stringify(C.RATES)), def: JSON.parse(JSON.stringify(C.DEF)), trades: {trim: 1, paint: 1, floor: 1}});
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;

/* ---------- a small software printer, so the plans reach the detector as plain grey pixels ---------- */
function raster(D) {
  const {W, H} = D, g = new Float32Array(W * H).fill(255), Q = 4;
  const fill = (r, v) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
    const w = x1 - x0 + 1; if (w <= 0) return; const cov = new Float32Array(w + 1);
    for (let y = y0; y <= y1; y++) {
      cov.fill(0);
      for (let s = 0; s < Q; s++) {
        const Y = y + (s + .5) / Q, xs = [];
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i]; if ((a[1] > Y) !== (b[1] > Y)) xs.push([(b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0], b[1] > a[1] ? 1 : -1]); }
        xs.sort((a, b) => a[0] - b[0]); let wn = 0;
        for (let k = 0; k + 1 < xs.length; k++) {
          wn += xs[k][1]; if (!wn) continue; const a = Math.max(xs[k][0] - x0, 0), b = Math.min(xs[k + 1][0] - x0, w); if (b <= a) continue;
          const ia = Math.floor(a), ib = Math.floor(b);
          if (ia === ib) cov[ia] += (b - a) / Q; else { cov[ia] += (ia + 1 - a) / Q; for (let q = ia + 1; q < ib; q++) cov[q] += 1 / Q; if (ib < w) cov[ib] += (b - ib) / Q; }
        }
      }
      for (let x = 0; x < w; x++) if (cov[x] > 0) { const i = y * W + x + x0, c = Math.min(1, cov[x]); g[i] = g[i] * (1 - c) + v * c; }
    }
  };
  for (const p of D.prims) {
    if (p.fill !== undefined) { fill(p.pts, p.fill); continue; }
    const h = p.w / 2; let segs = []; for (let i = 1; i < p.pts.length; i++) segs.push([p.pts[i - 1], p.pts[i]]);
    if (p.dash) { const o = []; let on = true, left = p.dash[0], k = 0; for (const [a, b] of segs) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = 0; while (t < L - 1e-9) { const s = Math.min(left, L - t), at = u => [a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L]; if (on) o.push([at(t), at(t + s)]); t += s; left -= s; if (left < 1e-9) { k++; on = !on; left = p.dash[k % p.dash.length]; } } } segs = o; }
    for (const [a, b] of segs) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; const u = (b[0] - a[0]) / L, v = (b[1] - a[1]) / L, e = p.dash ? 0 : h * .6; fill([[a[0] - u * e - v * h, a[1] - v * e + u * h], [b[0] + u * e - v * h, b[1] + v * e + u * h], [b[0] + u * e + v * h, b[1] + v * e - u * h], [a[0] - u * e + v * h, a[1] - v * e - u * h]], p.ink); }
  }
  return Uint8Array.from(g, v => Math.round(v));
}
const scaled = (D, z) => ({...D, W: Math.round(D.W * z), H: Math.round(D.H * z), ppi: D.ppi * z, prims: D.prims.map(p => ({...p, w: p.w && p.w * z, dash: p.dash && p.dash.map(v => v * z), pts: p.pts.map(([x, y]) => [x * z, y * z])})), rooms: D.rooms.map(r => ({...r, ring: r.ring.map(([x, y]) => [x * z, y * z])}))});
/* walls drawn as two lines instead of solid black, plain or hatched */
const hollow = (D, hatch) => {
  const f = raster({...D, prims: D.prims.filter(p => p.fill !== undefined)}), {W, H} = D, o = f.slice();
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let all = 1; for (let b = -2; b <= 2 && all; b++) for (let a = -2; a <= 2; a++) if (f[(y + b) * W + x + a] > 128) { all = 0; break; } if (all) o[y * W + x] = hatch && (x + y) % 8 < 2 ? 40 : 255; }
  const l = raster({...D, prims: D.prims.filter(p => p.fill === undefined)}); for (let i = 0; i < o.length; i++) o[i] = Math.min(o[i], l[i]); return o;
};
const worst = {};
/* every true room must be found exactly once, with its area and its distance round within tol */
function check(name, D, g, W, H, map, tol, not = []) {
  const A = C.look(g, W, H, {ppi: D.ppi}), R = C.allRooms(A); let a = 0, p = 0;
  for (const r of D.rooms) {
    const inv = r.ring.map(map), m = R.filter(q => C.inside(inv, q.label.x, q.label.y)); ok(m.length === 1, `${name}: ${r.name} found ${m.length} times`); if (m.length !== 1) continue;
    if (not.includes(r.name)) continue;
    const ea = Math.abs(C.roomArea(m[0]) / C.area(r.ring) - 1), ep = Math.abs(C.roomPerim(m[0]) / C.perim(r.ring) - 1); a = Math.max(a, ea); p = Math.max(p, ep);
    ok(ea <= tol, `${name}: ${r.name} area off ${(ea * 100).toFixed(2)}%`); ok(ep <= tol, `${name}: ${r.name} distance round off ${(ep * 100).toFixed(2)}%`);
  }
  worst[name] = `${D.rooms.length} rooms, area within ${(a * 100).toFixed(2)}%, round within ${(p * 100).toFixed(2)}%`; return {A, R};
}
const same = p => p;

/* ---------- 1. lengths ---------- */
for (const [s, v] of [["12' 6\"", 150], ['12-6', 150], ['12.5', 150], ['150"', 150], ['3.81m', 150], ['381 cm', 150], ['3810mm', 150], ["12’ 6”", 150], ["12' 6 1/2\"", 150.5], ["2'8", 32], ['6½"', 6.5], ["1,200'", 14400], ['12 ft 6 in', 150], ["12'-6\"", 150]]) near(C.parse(s), v, 1e-9, 'length ' + s);
for (const s of ['', 'junk', '-4', null, undefined, '12-13', "'", '1/0"', '💥', 'NaN', '6 7 8']) ok(Number.isNaN(C.parse(s)), 'not a length: ' + s);
eq([C.ft(150), C.ft(150.5, 2), C.ft(6), C.ft(0), C.ft(11.99, 2), C.ft(NaN)], ["12' 6\"", "12' 6 1/2\"", '6"', '0"', "1'", '?'], 'lengths written out');
{ const r = rnd(5); for (let i = 0; i < 300; i++) { const v = Math.round(r() * 9000) / 16; near(C.parse(C.ft(v, 16)), v, 1e-9, 'length there and back ' + v); } }

/* ---------- 2. true against measured ---------- */
const house = C.drawHouse(), HG = raster(house), H = check('house print', house, HG, house.W, house.H, same, .005);
const sketch = C.drawSketch(), SG = raster(sketch); check('thin single lines', sketch, SG, sketch.W, sketch.H, same, .01);
const photoOf = (D, g, o) => {
  const p = C.photo(g, D.W, D.H, o), a = C.skew(p.g, p.W, p.H), r = C.turn(p.g, p.W, p.H, -a), t = o.deg * Math.PI / 180; near(a, t, .0009, `tilt of a photo turned ${o.deg} degrees`);
  const rot = (x, y, q, w, h, W, H) => { const c = Math.cos(q), s = Math.sin(q), u = x - w / 2, v = y - h / 2; return [u * c - v * s + W / 2, u * s + v * c + H / 2]; };
  return {g: r.g, W: r.W, H: r.H, map: ([x, y]) => { const q = rot(x, y, t, D.W, D.H, p.W, p.H); return rot(q[0], q[1], -a, p.W, p.H, r.W, r.H); }};
};
const flat = C.drawFlat(), FG = raster(flat);
{ const q = photoOf(flat, FG, {deg: 2.2, seed: 5}); check('phone photo, tilted, shaded, grainy', flat, q.g, q.W, q.H, q.map, .01); }
{ const q = photoOf(flat, FG, {deg: -4, seed: 9, grain: 34, soft: 2}); check('worse phone photo', flat, q.g, q.W, q.H, q.map, .01); }
{ const q = photoOf(house, HG, {deg: 1.4, seed: 3}); check('photo of the house print', house, q.g, q.W, q.H, q.map, .01); }
{ const D = scaled(house, .5); check('house at half size', D, raster(D), D.W, D.H, same, .015); }
check('house with grey walls', house, raster({...house, prims: house.prims.map(p => p.fill === 0 ? {...p, fill: 150} : p)}), house.W, house.H, same, .01);
// a fireplace drawn as an open box is read as part of the wall in this style, so the living room is only checked for being found
check('house with two-line walls', house, hollow(house), house.W, house.H, same, .01, ['Living']);
check('house with hatched walls', house, hollow(house, true), house.W, house.H, same, .01);

/* ---------- 3. rooms never share floor, and never add up to more than the house ---------- */
{ const seen = new Uint8Array(house.W * house.H); let twice = 0, n = 0; for (const R of H.R) { const b = C.bbox(R.ring); for (let y = Math.floor(b[1]); y <= b[3]; y++) for (let x = Math.floor(b[0]); x <= b[2]; x++) if (C.inRoom(R, x + .5, y + .5)) { const i = y * house.W + x; if (seen[i]) twice++; seen[i] = 1; n++; } }
  eq(twice, 0, 'square inches counted in two rooms'); near(n, H.R.reduce((a, R) => a + C.roomArea(R), 0), n * .002, 'area by counting pixels'); let dark = 0; for (let i = 0; i < seen.length; i++) if (seen[i] && HG[i] === 0 && H.A.wall[i]) dark++; ok(dark < n * .004, 'rooms stay off the walls: ' + dark); }
{ let same2 = 0; for (const R of H.R) { const p = C.roomAt(H.A, R.label.x, R.label.y); if (p.ok && Math.abs(C.roomArea(p) - C.roomArea(R)) < 1e-6) same2++; } eq(same2, 16, 'clicking a room gives the same answer as finding them all'); }

/* ---------- 4. doors, windows, names, scale ---------- */
const job = (D, A, R, words) => { const S = S0(); S.sheets[0].ppi = D.ppi; let id = 1; const used = new Set(); for (const r of R) { const n = C.unique(C.readName(words, r) || 'Room', S.rooms.map(q => q.name)); S.rooms.push({id: ++id, sheet: 1, name: n, ring: r.ring, holes: r.holes, set: C.preset(n)}); for (const i of r.gaps) if (!used.has(i)) { used.add(i); S.openings.push(C.opening(A.gaps[i], 1, D.ppi, 1000 + i)); } } return S; };
const HS = job(house, H.A, H.R, house.words), HE = C.estimate(HS);
eq(HE.count, {door: 13, cased: 5, window: 11, garage: 1}, 'openings on the house');
{ let miss = 0; for (const t of house.open) { const w = Math.hypot(t.x1 - t.x0, 0) > Math.abs(t.y1 - t.y0) ? Math.abs(t.x1 - t.x0) : Math.abs(t.y1 - t.y0), x = (t.x0 + t.x1) / 2, y = (t.y0 + t.y1) / 2, o = HS.openings.find(o => Math.hypot((o.x0 + o.x1) / 2 - x, (o.y0 + o.y1) / 2 - y) < 6); if (!o || o.type !== (t.kind === 'bifold' ? 'door' : t.kind) || Math.abs(o.w - w / house.ppi) > .51) { miss++; console.log('   opening', t.kind, w / house.ppi, o && [o.type, o.w]); } } eq(miss, 0, 'every opening has its true kind and width'); }
{ const sides = HE.Ms.reduce((a, M) => a + M.doors + M.cased, 0), outside = HS.openings.filter(o => (o.type === 'door' || o.type === 'cased') && HE.Ms.filter(M => M.ops.some(p => p.o === o)).length === 1).length; eq(sides, 2 * 18 - outside, 'a shared door is cased on both sides'); eq(outside, 2, 'front and back doors are cased inside only'); }
eq(HE.Ms.map(M => M.R.name).sort(), ['Bath', 'Bath 2', 'Bedroom 2', 'Bedroom 3', 'Closet', 'Closet 2', 'Dining', 'Entry', 'Garage', 'Hall', 'Kitchen', 'Laundry', 'Linen closet', 'Living room', 'Primary bedroom', 'Walk-in closet'], 'names read off the sheet');
near(H.A.guess.ppi, 3, .06, 'scale worked out from the doors alone'); { const A = C.look(FG, flat.W, flat.H, {}); near(A.guess.ppi / flat.ppi, 1, .03, 'same on the flat'); eq(C.allRooms(A).length, 6, 'rooms are found before any scale is set'); }
eq(C.scaleFromDoors([], 5), null, 'no doors, no scale');
near(C.readScale(house.words).ratio, 48, 1e-9, 'printed scale'); for (const [t, r] of [['1/8" = 1\'-0"', 96], ['SCALE 3/16"=1\'', 64], ['1 1/2" = 1\'-0"', 8], ['1" = 20\'', 240], ['Scale 1:50', 50]]) near(C.readScale([{s: t}])?.ratio, r, 1e-9, 'scale ' + t);
eq([C.readScale([{s: '1/4" = 1\'-0"'}, {s: '1/8" = 1\'-0"'}]), C.readScale([{s: 'NOT TO SCALE'}]), C.readScale([]), C.readScale([{s: '1/0" = 1\''}])], [null, null, null, null], 'two scales, or none, is no scale');
eq([C.unique('Bath', ['Bath', 'Bath 2']), C.unique('Bedroom 2', ['Bedroom 2']), C.snapW(31.8, 'door'), C.snapW(35.8, 'window'), C.snapW(191.2, 'garage')], ['Bath 3', 'Bedroom 3', 32, 36, 192], 'names and widths tidy up');

/* ---------- 5. a hole in the wall: say so, show where, and close it ---------- */
{ const g = HG.slice(), r = house.rooms.find(r => r.name === 'Garage').ring, b = C.bbox(r), x0 = Math.round(b[0] - 30), x1 = Math.round(b[0] - 1), y0 = Math.round(b[3] - 210), y1 = Math.round(b[3] - 90);
  // the whole lower right side of the garage wall is rubbed out for ten feet
  for (let y = Math.round(b[1] + 150); y < Math.round(b[1] + 510); y++) for (let x = Math.round(b[2]) - 2; x < b[2] + 26; x++) g[y * house.W + x] = 255;
  const A = C.look(g, house.W, house.H, {ppi: 3}), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, f = C.roomAt(A, cx, cy); ok(!f.ok && f.why === 'leak', 'a ten foot hole is reported, not guessed at');
  ok(f.line && Math.abs(f.line[0] - b[2]) < 40 && Math.abs(f.line[2] - b[2]) < 40, 'the line offered sits at the hole ' + JSON.stringify(f.line)); near(f.width / 3, 120, 14, 'width of the hole, inches');
  A.lines = [f.line]; C.settle(A); const n = C.roomAt(A, cx, cy); ok(n.ok, 'closed'); near(n.ok ? C.roomArea(n) / C.area(r) : 0, 1, .02, 'and the area is right again');
  eq(C.roomAt(H.A, 5, 5).ok, false, 'outside is not a room'); const w = C.roomAt(H.A, b[0] - 3, cy + 200); near(w.ok ? C.roomArea(w) : 0, C.area(r), 3000, 'a click on the wall line takes the room beside it'); }

/* ---------- 6. split and join ---------- */
{ const R = {ring: [[0, 0], [100, 0], [100, 80], [0, 80]]}, [a, b] = C.splitRing(R.ring, [40, -10], [40, 90]); near(C.area(a) + C.area(b), 8000, 1e-6, 'split keeps the area'); eq([C.area(a), C.area(b)].sort((x, y) => x - y).map(Math.round), [3200, 4800], 'split sizes'); eq(C.splitRing(R.ring, [200, 0], [200, 9]), null, 'a line that misses');
  const w = C.carry([{ring: R.ring, holes: [], skip: ['A'], open: []}], {ring: a, holes: []}, [[[40, 0], [40, 80]]]); eq([w.skip.length, w.open.length], [1, 1], 'the cut edge is open, the marked wall stays marked');
  const r = rnd(11); for (let k = 0; k < 200; k++) { const n = 3 + r() * 6 | 0, ring = Array.from({length: n}, (_, i) => { const t = i / n * 6.283, q = 30 + r() * 70; return [Math.cos(t) * q, Math.sin(t) * q]; }), t = r() * 6.28, s = C.splitRing(ring, [Math.cos(t) * 200, Math.sin(t) * 200], [-Math.cos(t) * 200, -Math.sin(t) * 200]); if (s) near(C.area(s[0]) + C.area(s[1]), C.area(ring), 1e-6, 'random split keeps the area'); }
  const [K, D] = ['Kitchen', 'Dining'].map(n => HS.rooms.find(q => q.name === n)), J = C.fuse(H.A, [K, D], []); ok(J.ok, 'kitchen and dining join'); const wall = 156 * 4.5 * 9; near(C.roomArea(J), C.roomArea(K) + C.roomArea(D) + wall, wall * .15, 'joined area is both rooms and the wall between'); eq(C.fuse(H.A, [HS.rooms.find(q => q.name === 'Garage'), HS.rooms.find(q => q.name === 'Primary bedroom')], []).ok, false, 'rooms that do not touch will not join'); }

/* ---------- 7. one room by hand: 12 by 10 ft, 8 ft high, one 32 x 80 door, one 36 x 48 window with its sill at 32 ---------- */
const box = () => { const S = S0(); S.rooms.push({id: 2, sheet: 1, name: 'Den', ring: [[0, 0], [144, 0], [144, 120], [0, 120]], holes: [], set: {items: {crown: 1, chair: 1}}}); S.openings.push({id: 3, sheet: 1, type: 'door', w: 32, h: 80, x0: 40, y0: -2, x1: 72, y1: -2, t: 4.5}, {id: 4, sheet: 1, type: 'window', w: 36, h: 48, sill: 32, x0: 50, y0: 123, x1: 86, y1: 123, t: 6}); return S; };
{ const S = box(), E = C.estimate(S), M = E.Ms[0], m = M.m, L = k => E.lines.find(l => l.k === k);
  near(M.sf, 120, 1e-9, 'floor'); near(M.pf, 44, 1e-9, 'round'); near(m.base, 44 - 39 / 12, 1e-9, 'baseboard stops at the casing: 32 + 2 x 3 1/2'); near(m.crown, 44, 1e-9, 'crown goes all round'); near(m.chair, 44 - 39 / 12 - 43 / 12, 1e-9, 'chair rail also stops at the window');
  near(m.casing, (39 + 83.5 * 2 + 43 * 2 + 55 * 2) / 12, 1e-9, 'casing: a door head and two legs, four sides of a window'); near(m.wall, 44 * 8 - 20 - 15, 1e-9, 'wall paint less 20 for a door and 15 for a window'); near(m.ceil, 120, 1e-9, 'ceiling');
  const face = (40.75 * 5.25 + 44 * 4.5 + m.chair * 2.5 + m.casing * 3.25) / 12 + 32 * 80 / 144; near(m.trimPaint, face, 1e-9, 'trim paint: boards times their height, and one side of the door');
  eq([L('wall').buy, L('ceil').buy, L('trimPaint').buy, L('plank').buy, L('under').buy], ['2 gallons', '1 gallon', '1 gallon', '6 boxes', '2 rolls'], '317x2/375, 120/375, 2 coats of trim, 132/23.8, 126/100');
  // pieces: baseboard 144+1, 120+1, 120+1 and the door wall in two, 36 1/2 and 68 1/2 plus 1
  eq(E.P.base.map(p => p.len).sort((a, b) => a - b), [37.5, 69.5, 121, 121, 145], 'baseboard pieces'); eq(E.P.crown.map(p => p.len).sort((a, b) => a - b), [121, 121, 145, 145], 'crown pieces'); eq(E.P.casing.map(p => p.len).sort((a, b) => a - b), [39.5, 43.5, 43.5, 55.5, 55.5, 84, 84], 'casing pieces');
  eq([E.cuts.base.feet, E.cuts.crown.feet, E.cuts.casing.feet, E.cuts.chair.feet], [44, 56, 36, 40], 'feet to buy: 16+16+12, 16+16+12+12, 12+12+12, 16+16+8'); ok(E.cuts.base.proven && E.cuts.crown.proven, 'small jobs are solved outright');
  const mat = E.cuts.base.feet * 145 + E.cuts.crown.feet * 235 + E.cuts.chair.feet * 170 + E.cuts.casing.feet * 125 + 2 * 4400 + 3400 + 5800 + Math.round(6 * 23.8 * 335) + Math.round(200 * 42);
  const lab = Math.round(40.75 * 190) + Math.round(44 * 360) + Math.round(m.chair * 210) + 3400 + 4200 + Math.round(317 * 2 * 42) + Math.round(120 * 50) + Math.round((40.75 + 44 + m.chair + m.casing) * 95 + 2800) + Math.round(120 * 260) + Math.round(120 * 30);
  eq([E.mat, E.lab, E.cost], [mat, lab, mat + lab], 'materials and labour, to the cent'); eq(E.sub, Math.round((mat + lab) * 1.35), '35 percent markup'); eq(E.tax, Math.round(Math.round(mat * 1.35) * .07), 'tax on materials'); eq(E.total, E.sub + E.tax, 'total'); eq(E.profit, E.sub - E.cost, 'profit is price less cost');
  S.rates.rule = 'exact'; near(C.estimate(S).Ms[0].m.wall, 352 - 32 * 80 / 144 - 36 * 48 / 144, 1e-9, 'or take off the real sizes'); S.rates.rule = 'big'; near(C.estimate(S).Ms[0].m.wall, 352, 1e-9, 'or only openings over 100 sq ft');
  S.rooms[0].skip = ['B']; near(C.estimate(S).Ms[0].m.base, 40.75 - 10, 1e-9, 'cabinets: no baseboard there'); near(C.estimate(S).Ms[0].m.wall, 352, 1e-9, 'but the wall is still painted'); S.rooms[0].skip = []; S.rooms[0].open = ['B']; near(C.estimate(S).Ms[0].m.wall, 352 - 80, 1e-9, 'no wall: nothing to paint'); near(C.estimate(S).Ms[0].m.crown, 34, 1e-9, 'and no crown'); }
{ const S = box(); S.openings = []; S.rooms[0].ring = [[0, 0], [144, 0], [144, 60], [84, 60], [84, 120], [0, 120]]; const M = C.estimate(S).Ms[0]; eq(M.corners, {inside: 5, outside: 1}, 'an L has five inside corners and one outside'); near(M.sf, 95, 1e-9, 'L floor'); near(M.m.base, 44, 1e-9, 'L round'); eq(C.estimate(S).P.base.map(p => p.len).sort((a, b) => a - b), [61, 62, 62, 85, 121, 145], 'pieces that meet an outside corner are longer'); eq(C.estimate(S).P.base.filter(p => p.ends.includes('mitre')).length, 2, 'two mitred ends'); }
{ const f = (d) => C.floorRows({ring: [[0, 0], [150, 0], [150, 120], [0, 120]]}, 1, d, 7); eq([f('long').n, f('long').last, f('v').n, f('v').last], [18, 1, 22, 3], 'rows of plank: 120 / 7 and 150 / 7'); eq([f('long').thin, f('long').even], [true, 4], 'a sliver is shared between the first and last rows'); }

/* ---------- 8. cut lists: every piece once, no stick overfull, never below what is possible ---------- */
const whole = (P, c, q, name) => { const n = new Array(P.length).fill(0); let feet = 0; for (const s of c.sticks) { ok(q.sticks.includes(s.len), name + ' stick length'); let u = -q.kerf; for (const i of s.cuts) { n[i]++; u += P[i].len + q.kerf; } ok(u <= s.len + 1e-6, `${name}: ${u} from a ${s.len}`); feet += s.len / 12; } c.long.forEach(i => n[i]++); ok(n.every(v => v === 1), name + ': each piece cut once'); near(c.feet, feet, 1e-9, name + ' feet'); ok(c.bound <= c.feet + 1e-9, name + ' bound'); };
/* the true best, by trying every way to fill sticks */
const best = (L, q) => { const n = L.length, full = (1 << n) - 1, cost = new Float64Array(1 << n).fill(1 / 0); for (let m = 1; m <= full; m++) { let u = -q.kerf; for (let i = 0; i < n; i++) if (m >> i & 1) u += L[i] + q.kerf; const s = q.sticks.find(s => s >= u - 1e-9); if (s) cost[m] = s; } const f = new Float64Array(1 << n).fill(1 / 0); f[0] = 0; for (let m = 1; m <= full; m++) { const low = m & -m; for (let s = m; s; s = (s - 1) & m) if (s & low && cost[s] + f[m ^ s] < f[m]) f[m] = cost[s] + f[m ^ s]; } return f[full] / 12; };
{ const r = rnd(77); let hit = 0, N = 120; for (let k = 0; k < N; k++) { const q = {kerf: .125, sticks: [[96, 144, 192], [192], [96, 192], [144]][k % 4]}, mx = Math.max(...q.sticks), P = Array.from({length: 1 + r() * 9 | 0}, () => ({len: Math.round((4 + r() * (mx - 4)) * 2) / 2})), c = C.cutPlan(P, q), b = best(P.map(p => p.len), q); whole(P, c, q, 'random ' + k); ok(c.bound <= b + 1e-9, 'bound is never above the true best'); ok(!c.proven || Math.abs(c.feet - b) < 1e-9, 'what it calls proven is the true best'); if (Math.abs(c.feet - b) < 1e-9) hit++; } eq(hit, N, 'matches the true best on every small job'); }
{ const r = rnd(9); for (let k = 0; k < 12; k++) { const q = {kerf: .125, sticks: [96, 144, 192]}, P = Array.from({length: 40 + r() * 80 | 0}, () => ({len: Math.round((3 + r() * r() * 185) * 2) / 2})), t = performance.now(), c = C.cutPlan(P, q); whole(P, c, q, 'house size ' + k); ok(c.feet <= c.bound * 1.03 + 1e-9, `big job within 3% of the floor: ${c.feet} against ${c.bound}`); ok(performance.now() - t < 2500, 'and quickly'); } }
{ const q = {kerf: .125, sticks: [96, 144, 192]}; eq(C.cutPlan([], q).feet, 0, 'nothing to cut'); eq(C.cutPlan([{len: 95}, {len: 95}], q).sticks.length, 1, 'two 95s come from one 16'); eq(C.cutPlan([{len: 96}, {len: 96}], q).sticks.map(s => s.len), [96, 96], 'two 96s need two sticks, because the saw eats an eighth'); eq(C.cutPlan([{len: 500}], q).long, [0], 'too long is reported'); }
{ // five 100 inch pieces: 500 in and 10 percent is 46 ft of stick, but only one piece comes out of each
  const q = {kerf: .125, sticks: [192]}, c = C.cutPlan(Array(5).fill({len: 100}), q), T = C.tenPercent(c, q.sticks); eq([c.feet, T.feet], [80, 48], 'adding ten percent can leave you short'); }
for (const [k, c] of Object.entries(HE.cuts)) whole(HE.P[k], c, HS.rates, 'house ' + k);

/* ---------- 9. money adds up to the cent, whatever is thrown at it ---------- */
const adds = (E, n) => { const s = a => a.reduce((x, y) => x + y, 0); eq(s(E.roomPrice), E.sub, n + ': rooms add to the price'); eq(s(Object.values(E.tradePrice)), E.sub, n + ': trades add to the price'); eq(s(E.Ms.map(M => M.cost)), E.cost, n + ': room costs add to the cost'); eq(E.sub + E.adj + E.tax, E.total, n + ': total'); ok([E.mat, E.lab, E.cost, E.sub, E.tax, E.total, ...E.roomPrice].every(v => Number.isInteger(v) && v >= 0), n + ': whole cents'); };
adds(HE, 'house');
{ const r = rnd(31); for (let k = 0; k < 60; k++) { const S = S0(), n = r() * 6 | 0; for (let i = 0; i < n; i++) { const w = 20 + r() * 300, h = 20 + r() * 300, x = i * 400; S.rooms.push({id: 10 + i, sheet: 1, name: 'R' + i, ring: [[x, 0], [x + w, 0], [x + w, h], [x, h]], holes: [], set: {h: 48 + r() * 200, items: {crown: r() < .5, chair: r() < .5, base: r() < .7, floor: r() < .7}, kind: r() < .5 ? 'tile' : 'plank', waste: r() * 30}}); if (r() < .7) S.openings.push({id: 100 + i, sheet: 1, type: ['door', 'window', 'cased', 'garage'][r() * 4 | 0], w: 18 + r() * 100, h: 20 + r() * 80, sill: 30, x0: x + 5, y0: -2, x1: x + 40, y1: -2, t: 4}); } S.rates.markup = r() * 80; S.rates.tax = r() * 12; S.rates.taxOn = ['materials', 'all', 'none'][k % 3]; S.rates.min = r() < .3 ? 5000 : 0; S.trades = {trim: r() < .8, paint: r() < .8, floor: r() < .8}; const E = C.estimate(S); adds(E, 'random ' + k); ok(E.Ms.every(M => Object.values(M.m).every(v => typeof v !== 'number' || (v >= 0 && isFinite(v)))), 'no negative amounts'); if (n && E.sub) ok(E.before >= 100 * S.rates.min - 1, 'never under the minimum'); } }
{ const E = C.estimate(S0()); eq([E.total, E.lines.length, E.sub], [0, 0, 0], 'no rooms costs nothing, not the minimum'); }
eq([C.split(100, [1, 1, 1]), C.split(5, [0, 0]), C.split(7, []), C.split(0, [1, 2])], [[34, 33, 33], [5, 0], [], [0, 0]], 'cents are shared out whole');

/* ---------- 10. files from strangers ---------- */
{ const good = {v: 1, sheets: [{id: 1, ppi: 3, kind: 'house', W: 2236, H: 2440}], rooms: HS.rooms, openings: HS.openings, rates: C.RATES, def: C.DEF, trades: {trim: 1, paint: 1, floor: 1}}, J = C.clean(JSON.parse(JSON.stringify(good))); eq(C.estimate(J).total, HE.total, 'a saved job reopens at the same price');
  for (const bad of [null, 5, 'x', {}, {v: 1}, {v: 2, sheets: [{id: 1}], rooms: [], openings: []}, {v: 1, sheets: [], rooms: [], openings: []}, {v: 1, sheets: [{id: 1}, {id: 1}], rooms: [], openings: []}]) eq(C.clean(bad), null, 'not a job: ' + JSON.stringify(bad));
  const evil = C.clean({v: 1, sheets: [{id: 1, name: '<img src=x>', ppi: 'NaN', W: '1e99'}], rooms: [{id: '2"><script>', sheet: 1, color: '"onload=', name: 7, ring: [[0, 0], ['a', null], [1e99, 5]], set: {h: 'x', items: {base: '<b>', nope: 1}}, skip: ['<i>', 'A']}, {id: 9, sheet: 44, ring: [[0, 0], [1, 1], [2, 0]]}], openings: [{id: 3, sheet: 1, type: 'constructor', w: -5}], rates: {mat: {base: '"><script>'}, sticks: [1, 'x']}, job: {exclude: 5}});
  const deep = o => typeof o === 'object' && o ? Object.values(o).every(deep) : typeof o !== 'number' || isFinite(o); ok(deep(evil), 'every number is a number'); eq([evil.rooms.length, evil.rooms[0].id, evil.rooms[0].color, evil.rooms[0].skip, evil.openings[0].type, evil.rates.mat.base, evil.rates.sticks], [1, 2, 0, ['A'], 'door', 1.45, [96, 144, 192]], 'nothing but expected kinds of value gets through'); C.estimate(evil); }
eq(C.csv([['a,b', 'say "hi"', '=1+1', -5, '-x', 'é']]), '"a,b","say ""hi""",\'=1+1,-5,\'-x,é\r\n', 'CSV is quoted and cannot run formulas');

/* ---------- 11. a 12 million pixel sheet ---------- */
{ const z = 4000 / house.H, D = scaled(house, z), g = raster(D), t = performance.now(), {R} = check(`big sheet, ${D.W} by ${D.H}`, D, g, D.W, D.H, same, .005), ms = performance.now() - t; eq(R.length, 16, 'all rooms on a big sheet'); ok(ms < 6000, 'big sheet read in ' + Math.round(ms) + ' ms'); console.log('   big sheet read in', Math.round(ms), 'ms'); }
{ const blank = new Uint8Array(300 * 200).fill(255), A = C.look(blank, 300, 200, {}); eq(C.allRooms(A).length, 0, 'a blank page has no rooms'); eq(C.roomAt(A, 100, 100).ok, false, 'clicking a blank page is not a room'); const black = new Uint8Array(300 * 200); eq(C.allRooms(C.look(black, 300, 200, {})).length, 0, 'nor has a black one'); const r = rnd(3), noise = Uint8Array.from({length: 300 * 200}, () => r() * 255); C.allRooms(C.look(noise, 300, 200, {})); ok(true, 'static does not crash it'); C.look(new Uint8Array([255]), 1, 1, {}); ok(true, 'nor a single pixel'); }
/* ---------- 12. products: the plan's own notes, places, sizes, parts and waste (all products here are made up) ---------- */
const raw = () => { const x = {window: {}}; vm.runInNewContext(fs.readFileSync(toolPath('plan-takeoff').replace('index.html', 'products.js'), 'utf8'), x); return x.window.CATALOG; };
const K = C.catalog(raw()), copy = o => JSON.parse(JSON.stringify(o)), sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0), usd = v => Math.round(v * 100 + 1e-6);
{ // notes as people letter them
  const one = s => C.readNotes([{s, x: 300, y: 20, h: 12}])[0], pickK = (o, ...k) => k.map(q => o?.[q]);
  eq(pickK(one('2. PORCH POSTS, (4) 10" SQ X 8\'-0"'), 'k', 'w', 'd', 'h', 'qty', 'note'), ['column', 10, 10, 96, 4, 2], 'posts'); eq(pickK(one('Living room beams, 8" wide x 6" deep'), 'k', 'w', 'd', 'rooms'), ['beam', 8, 6, ['Living room']], 'beams');
  eq(pickK(one('DECORATIVE BEAM 6X8'), 'k', 'w', 'd', 'bare'), ['beam', 6, 8, true], 'a bare 6X8 is taken as inches and marked'); eq(pickK(one('Crown 4½” in living room'), 'k', 'face'), ['crown', 4.5], 'curly marks and half signs');
  eq(C.readNotes([{s: 'BASE 5 1/4", CASING 3 1/2"', x: 300, y: 20, h: 12}]).map(n => [n.k, n.face]), [['base', 5.25], ['casing', 3.5]], 'two things in one note'); eq(pickK(one('GABLE VENTS, (2) 18" X 24"'), 'k', 'w', 'h', 'qty'), ['vent', 18, 24, 2], 'vents');
  eq(pickK(one('STRUCTURAL BEAM 4X10 LVL'), 'k', 'holds'), ['beam', true], 'a beam that carries load is known as one'); eq(one('NON-BEARING BEAM 4X10').holds, undefined, 'non-bearing is not'); eq(pickK(one('CLG. 9\'-0" IN LIVING'), 'k', 'h', 'rooms'), ['ceiling', 108, ['Living room']], 'ceiling height');
  eq(C.readNotes([]), [], 'no words'); for (const junk of ['VERIFY IN FIELD', '1. ALL WORK TO CODE', 'BASE CABINETS', 'CEILING FAN', '((((', '"""', '0/0" CROWN', '9999999"']) { const n = C.readNotes([{s: junk, x: 9, y: 9, h: 9}]); ok(!n.some(q => q.w || q.face || q.h || q.qty), 'nothing is read into ' + junk); }
  eq(C.readSchedule(house.words).map(r => [r.mark, r.w, r.h]).filter(r => /[JK]/.test(r[0])), [['J', 36, 54], ['K', 48, 54]], 'the window schedule'); }
/* the sheet as the page would hold it */
const sheet = edit => { const S = {v: 1, sheets: [{id: 1, ppi: 3, W: house.W, H: house.H, words: copy(house.words), name: 'Plan'}], rooms: [], openings: [], marks: [], goods: {}, rates: copy(C.RATES), def: copy(C.DEF), trades: {trim: 1, paint: 1, floor: 1, mill: 1}}, A = H.A, used = new Set(); let id = 1;
  for (const r of C.allRooms(A)) { const n = C.unique(C.readName(house.words, r) || 'Room', S.rooms.map(q => q.name)); S.rooms.push({id: ++id, sheet: 1, name: n, ring: r.ring, holes: r.holes, label: r.label, color: 0, set: C.preset(n)}); for (const i of r.gaps) if (!used.has(i)) { used.add(i); S.openings.push(C.opening(A.gaps[i], 1, 3, 1000 + i)); } }
  for (const m of C.marksOf(C.finds(A), S.sheets[0])) S.marks.push({id: 3000 + S.marks.length, ...m}); C.readSheet(S, S.sheets[0]); edit?.(S); return S; };
const G0 = sheet(), GE = C.job(G0, K), at = (E, k) => E.goods.places.find(o => o.key === k || o.role === k), partOf = (o, re) => o.parts.find(p => re.test(p.name));
{ // what is on the plan, found without being told
  const F = C.finds(H.A); eq([F.posts.length, F.beams.length, F.lights.length], [4, 6, 3], 'four posts, six dashed beams, three lights'); for (const b of F.posts) near(b.w, 10, .5, 'a post is 10 inches');
  const box = n => { const b = C.bbox(house.rooms.find(r => r.name === n).ring); return [(b[2] - b[0]) / 3, (b[3] - b[1]) / 3]; }, round = n => C.perimeter ? C.perimeter(house.rooms.find(r => r.name === n).ring) / 3 : sum(house.rooms.find(r => r.name === n).ring, (p, i, a) => 0), rim = n => { const r = house.rooms.find(r => r.name === n).ring; let s = 0; for (let i = 0; i < r.length; i++) s += Math.hypot(r[i][0] - r[(i + 1) % r.length][0], r[i][1] - r[(i + 1) % r.length][1]); return s / 3; };
  const [dw, dh] = box('Dining'); eq(at(GE, 'column').qty, 4, 'posts'); near(at(GE, 'coffer').qty, (2 * dw + 2 * dh - 4 * 6) / 12, .35, 'grid: two beams each way, less one beam width at each of four crossings');
  near(at(GE, 'crown').qty, (rim('Living') + rim('Entry')) / 12, .5, 'crown runs round the living room and entry'); near(at(GE, 'medallion').units.find(u => u.label === 'Dining').need.w, dw / 12 * dh / 12 / 7, .15, 'medallion: 12.x by 12.x ft over 7');
  eq(at(GE, 'crosshead').units.map(u => [u.need.w, u.qty]), [[43, 2], [55, 1]], 'crossheads: 36 and 48 with 3 1/2 of trim each side'); eq(at(GE, 'shutter').units.map(u => u.need.h), [61, 61], 'shutters as tall as 54 with trim'); near(at(GE, 'shutter').units[0].need.w[0], 43 * .25, 1e-9, 'a quarter'); near(at(GE, 'shutter').units[0].need.w[1], 43 * .33, 1e-9, 'to a third');
  for (const o of GE.goods.places) if (o.check?.b) near(o.check.a[1], o.check.b[1], Math.max(.11, o.check.a[1] * .003), o.name + ' counted two ways'); eq(at(GE, 'mantel').open, true, 'a mantel with no length is a question'); ok(/How long/.test(at(GE, 'mantel').asks[0].q), 'and it is asked'); eq(at(GE, 'mantel').products, [], 'nothing is bought for it'); }
{ // parts by hand
  const c = at(GE, 'column'); eq([partOf(c, /Blocking/).qty, partOf(c, /glue/).qty, partOf(c, /stainless/).qty, partOf(c, /stainless/).price], [12, 5, 1, null], 'posts: 3 rings each, 4 joints x 8 ft x 4 = 128 ft at 30 a tube, 32 screws in a box of 50 with no price');
  const b = at(GE, 'beam'), each = Math.ceil((b.runs[0].len) / 32 - 1e-9) + 1; eq([each, partOf(b, /Mounting/).qty, partOf(b, /trim screws/).qty, partOf(b, /glue/).qty, partOf(b, /Wall plate/).qty, partOf(b, /Wall plate/).on], [7, 14, 2, 3, 4, false], 'beams: ends and every 32 in, 4 screws a block, two beads, plates left off'); near(b.runs[0].len, 190.3, 1.2, 'each living room beam is wall to wall');
  const k = at(GE, 'casing'), doors = G0.openings.filter(o => o.type === 'door' || o.type === 'cased'); ok(partOf(k, /Plinth/).qty < 2 * partOf(k, /nails/).raw * 14 * 2 && partOf(k, /Plinth/).qty % 2 === 0, 'plinth blocks go under door legs only'); const sides = GE.Ms.reduce((a, M) => a + M.ops.filter(p => p.o.type !== 'window' && p.o.type !== 'garage').length, 0); ok(partOf(k, /Plinth/).qty <= sides * 2, 'never more than two for each side of a doorway'); ok(doors.length > 5, 'the house has doors'); }
/* every rule about money and wood, on any job */
const sound = (E, S, name) => { const g = E.goods, items = g.items, live = g.places.filter(o => o.live);
  for (const e of items) eq(e.cents, e.price === null ? null : usd(e.price * e.qty), `${name}: ${e.name} is quantity times price`); eq(g.products + g.parts, sum(items, e => e.cents || 0), name + ': products and parts add up'); eq(sum(live, o => o.cents), g.products + g.parts, name + ': so do the places'); eq(items.filter(e => e.price === null).map(e => e.name).sort(), g.missing.map(e => e.name).sort(), name + ': everything without a price is listed, and nothing else');
  for (const o of live) { for (const x of o.products) ok(K.sku.has(x.sku) && x.price === K.sku.get(x.sku).price, `${name}: ${x.sku} is really in the list at that price`); for (const x of o.parts) ok(!x.sku || K.sku.has(x.sku), name + ': part ' + x.sku + ' is in the list');
    if (o.cut && o.pieces) { const n = Array(o.pieces.length).fill(0); let bought = 0, used = 0; for (const s of o.cut.sticks) { const f = o.units.map(u => u.m?.pick).filter(Boolean); ok(f.some(f => f.items.some(i => i.len === s.len || f.h === s.len)), `${name}: ${o.name} is sold ${s.len} long`); let u = o.waste.each ? 0 : -S.rates.kerf; for (const i of s.cuts) { n[i]++; u += o.pieces[i].len + (o.waste.each ? 0 : S.rates.kerf); used += o.pieces[i].len; } ok(u <= s.len + 1e-6, `${name}: ${o.name} stick not overfull`); bought += s.len; } ok(n.every(v => v === 1), `${name}: every ${o.name} piece is cut once`); near(o.waste.pct, 1 - used / bought, 1e-9, `${name}: ${o.name} waste is what was bought and not used`);
      if (!o.waste.each) { eq(sum(o.products, x => x.qty), o.cut.sticks.length, name + ': sticks bought are sticks cut'); const w = o.waste.ten; eq(w.n, Math.ceil(sum(o.pieces, p => p.len) * 1.1 / w.len - 1e-9), name + ': length plus ten percent'); } if (o.waste.cents !== null && !o.waste.each) { const lost = sum(o.cut.sticks, s => { const p = o.units[0].m.pick.items.find(i => i.len === s.len).price; return p * (1 - sum(s.cuts, i => o.pieces[i].len) / s.len); }); near(o.waste.cents, lost * 100, 1, `${name}: ${o.name} waste in dollars`); } } }
  eq(sum(Object.values(E.tradePrice)), E.sub, name + ': trades add to the price'); eq(sum(E.roomPrice) + (E.outPrice || 0), E.sub, name + ': rooms and the outside add to the price'); eq(E.total, Math.max(E.sub, Math.round(S.rates.min * 100)) + E.tax, name + ': total, or the smallest charge'); };
sound(GE, G0, 'house');
{ const E = C.job(sheet(S => { S.goods.ans = {mantel: {w: 60}}; S.goods.kit = {}; }), K), m = at(E, 'mantel'); sound(E, G0, 'answered'); ok(E.total >= GE.total, 'answers only add'); if (!m.open) eq(m.products[0].name.slice(0, 16), 'Beam mantel, 60"', 'a 60 inch mantel'); }
{ const none = C.job(sheet(S => { S.trades.mill = 0; }), K); eq(none.goods.places.filter(o => o.live && !o.trim).length, 0, 'products off'); sound(none, G0, 'products off'); const typed = C.job(sheet(S => { const x = GE.goods.missing[0]; S.goods.price = {[x.sku]: 12.34}; }), K); eq(typed.goods.missing.length, GE.goods.missing.length - 1, 'a typed price fills the gap'); eq(typed.goods.products + typed.goods.parts - GE.goods.products - GE.goods.parts, 1234 * GE.goods.missing[0].qty, 'and is added once for each'); C.job(G0, K); eq(K.sku.get(GE.goods.missing[0].sku).price, null, 'and does not stick to the list'); }
{ // the plan says structural: never offered as the answer
  const E = C.job(sheet(S => { for (const w of S.sheets[0].words) if (/LIVING ROOM BEAMS/i.test(w.s)) w.s = w.s.replace(/BEAMS/i, 'STRUCTURAL BEAMS'); }), K); ok(/structural part/.test(at(E, 'beam').flags[0]) && /engineer/.test(at(E, 'beam').flags[0]), 'a structural beam goes to the engineer'); ok(!E.goods.places.some(o => o.flags.some(f => /^Sold as load bearing/.test(f))), 'nothing here is called load bearing'); }
{ // sizes: exact, near, or a question. Never a made-up one
  const m = (r, n) => C.match(K, r, n); eq(m('column', {w: 10, h: 96, round: false}).pick.items[0].sku, 'PW10-96', 'the exact wrap'); { const q = m('column', {w: 11.2, h: 96, round: false}); eq([q.fit, q.pick.w, q.diff.length > 0], ['near', 12, true], 'a close one is called close, with the difference'); } eq(m('column', {w: 16, h: 96, round: false}).pick, null, 'nothing close enough is a question'); ok(m('column', {w: 16, h: 96, round: false}).near.length >= 2, 'with the closest sizes'); eq(m('column', {w: 10, h: 130, round: false}).pick, null, 'a post taller than the tallest wrap is a question');
  eq(m('crosshead', {w: 43}).pick.w, 44, 'a crosshead may be wider'); for (let w = 20; w < 110; w += 1.5) { const q = m('crosshead', {w}).pick; ok(!q || q.w >= w - .01, `never narrower than ${w}: ${q?.w}`); } eq(m('mantel', {w: null}).pick, null, 'no size, no pick'); eq(C.match(C.catalog({lines: [], products: []}) || K, 'nothing', {}).pick, null, 'an unknown place'); eq([C.catalog(null), C.catalog({}), C.catalog({lines: 5, products: []})], [null, null, null], 'a broken list is no list');
  eq(new Set(at(GE, 'shutter').units.map(u => u.m.pick.style)).size, 1, 'shutters on one house match'); }
{ // long runs from short stock
  eq(C.chop(100, 192), [100], 'fits'); eq(C.chop(400, 192, 0, 24).length, 3, 'three pieces'); const r = rnd(5); for (let k = 0; k < 400; k++) { const L = 1 + r() * 900, mx = [94.5, 96, 144, 192][k % 4], lose = k % 3 ? 1 : 0, a = C.chop(L, mx, lose, 24); near(sum(a) - (a.length - 1) * lose, L, 1e-6, 'pieces cover the run'); ok(a.every(v => v <= mx + 1e-9) && (a.length < 2 || a.every(v => v >= 24 - 1e-9)), 'none too long, none a sliver'); }
  const f = K.fams.beam[0], c = C.buyPlan(Array(5).fill(0).map(() => ({len: 60})), f, .125); near(sum(c.sticks, s => usd(f.items.find(i => i.len === s.len).price)), c.cents, .5, 'the plan costs what its sticks cost'); }
{ // between the worker and the page
  const E = C.job(G0, K), was = JSON.stringify(E.goods.places.map(o => [o.key, o.units.map(u => u.m?.pick?.id), o.products.map(x => x.p.sku), o.cents])), back = C.unpack(JSON.parse(JSON.stringify(C.pack(C.job(G0, K)))), K); eq(JSON.stringify(back.goods.places.map(o => [o.key, o.units.map(u => u.m?.pick?.id), o.products.map(x => x.p.sku), o.cents])), was, 'a trip through the worker changes nothing'); }
{ // drawings: one true scale in each view, and an honest label
  const S = sheet(S => { S.goods.ans = {mantel: {w: 60}}; }), E = C.job(S, K), seen = []; const views = {column: 2, beam: 2, coffer: 2, casing: 2};
  for (const o of E.goods.places) { const D = C.drawing(o); if (!D) { ok(o.open, o.name + ' has no drawing only when it has no size'); continue; } seen.push(o.role); ok(D.ops.some(q => q.s === C.NOPIC), o.name + ' says it is an outline'); const R = []; D.ops.forEach((q, i) => { if (q.t === 'l' && q.c === 'red' && q.w === .8) { const t = D.ops[i + 3], v = t?.t === 't' && C.parse(t.s.match(/^[\d' \/"-]+/)?.[0].trim() || ''); if (v) R.push(Math.hypot(q.p[1][0] - q.p[0][0], q.p[1][1] - q.p[0][1]) / v); } });
    const G = []; for (const v of R) if (!G.some(g => Math.abs(g / v - 1) < .02)) G.push(v); ok(R.length && G.length <= (views[o.role] || 1), `${o.name}: ${R.length} sizes drawn at ${G.length} scale(s)`); for (const q of D.ops) for (const [x, y] of q.p || [[q.x, q.y]]) ok(isFinite(x) && isFinite(y) && x > -30 && x < D.W + 30 && y > -5 && y < D.H + 5, o.name + ' stays on its paper'); }
  ok(seen.length >= 11, 'drawn: ' + seen.join(', ')); }
{ // marks and answers from a stranger's file
  const J = C.clean({...copy(G0), sheets: [{...copy(G0.sheets[0]), kind: 'house'}], marks: [{id: 9001, kind: 'post', sheet: 1, x0: 5, y0: 5, x1: 5, y1: 5, w: 'x'}, {id: 9002, kind: '<b>', sheet: 1}, null, 7], goods: {ans: {'<img>': {w: '<script>', h: 1e99}}, off: {beam: 1}, price: {a: 'free', b: -4, c: 3}, pick: {x: {y: 1}}, kit: 5}}); ok(J, 'opens'); const bad = JSON.stringify(J.goods) + JSON.stringify(J.marks); ok(!/<script>|<b>|1e\+?99|free|-4/.test(bad), 'only sound values are kept: ' + bad.slice(0, 200)); const E = C.job(J, K); ok(isFinite(E.total) && E.total > 0, 'and it still prices'); }
{ // any mix of switches still adds up
  const r = rnd(83), roles = C.ROLES.map(x => x[0]); for (let k = 0; k < 25; k++) { const S = sheet(S => { S.goods.off = Object.fromEntries(roles.filter(() => r() < .3).map(x => [x, 1])); S.rates.markup = Math.round(r() * 90); S.rates.tax = Math.round(r() * 100) / 10; S.rates.min = r() < .3 ? 6e6 / 100 : 450; S.trades = {trim: +(r() < .8), paint: +(r() < .8), floor: +(r() < .8), mill: +(r() < .9)}; S.rooms = S.rooms.filter(() => r() < .8); S.marks = S.marks.filter(() => r() < .8); }), E = C.job(S, K); if (E.goods) sound(E, S, 'mix ' + k); } }
/* a typed note stands in for the printed one about the same thing, and leaves the others alone */
{ const say = t => sheet(S => { S.sheets[0].typed = t; C.readSheet(S, S.sheets[0]); }), was = C.facts(G0.sheets[0]);
  { const S = say('PORCH COLUMNS (4) 10" ROUND X 8\'-0"'), F = C.facts(S.sheets[0]), E = C.job(S, K), o = at(E, 'column'); eq(F.notes.filter(n => n.k === 'column').length, 1, 'one note about posts'); eq(F.over.length, 1, 'the printed one is set aside'); eq(F.notes.length, was.notes.length, 'the rest stay'); eq(o.units[0].m.pick.shape, 'round', 'round posts'); eq(o.check.b[0], 'Your note says', 'and it says whose note'); ok(o.asks.some(a => /drawn square/.test(a.q)), 'the difference is asked about'); sound(E, S, 'typed'); }
  { const F = C.facts(say('CROWN 7 1/4" IN KITCHEN').sheets[0]); eq(F.over.length, 0, 'a note about another room replaces nothing'); eq(F.notes.filter(n => n.k === 'crown').length, was.notes.filter(n => n.k === 'crown').length + 1, 'it adds'); }
  { const F = C.facts(say('CROWN 6" IN LIVING ROOM').sheets[0]); eq(F.notes.filter(n => n.k === 'crown')[0].face, 6, 'a note about one of two rooms comes first'); eq(F.over.length, 0, 'and the other room keeps its note'); }
  { const o = at(C.job(say('GABLE VENTS (2) 24" ROUND'), K), 'vent'); eq([o.units[0].need.w, o.units[0].need.h, o.units[0].need.shape], [24, 24, 'round'], 'a round vent is as tall as it is wide'); ok(!o.asks.some(a => !a.soft && /tall/.test(a.q)), 'so its height is not asked for'); } }
/* a column that carries load is never drawn as a wrap, and a wrap shows only the post it is listed for */
{ const R = raw(); R.products = R.products.map(p => p.line === 'posts' ? {...p, bearing: true} : p); R.lines = R.lines.map(l => l.key === 'posts' ? {...l, bearing: null} : l); const w = o => C.drawing(o).ops.filter(q => q.t === 't').map(q => q.s), a = w(at(C.job(G0, C.catalog(R)), 'column')), b = w(at(GE, 'column')); ok(a.includes('load bearing') && !a.includes('post'), 'load bearing column: no post inside'); ok(b.includes('post') && !b.includes('load bearing'), 'wrap: a post inside');
  const S = raw(); S.products = S.products.map(p => p.line === 'posts' ? {...p, fits: undefined, dim: undefined} : p); ok(w(at(C.job(G0, C.catalog(S)), 'column')).includes('not listed'), 'no inside size is said, not guessed'); }
{ const E = C.job(G0, null); ok(E.total > 0 && !E.goods, 'without a product list the bid still works'); }
{ const text = fs.readFileSync(toolPath('plan-takeoff').replace('index.html', 'products.js'), 'utf8'), R = raw(); ok(R.made_up === true && /made up/i.test(text), 'the shared list says it is made up'); eq(new Set(R.products.map(p => p.sku)).size, R.products.length, 'no item number twice'); ok(R.products.every(p => !('rank' in p) && !('units' in p) && !('revenue' in p)), 'and carries no sales figures'); }
for (const [k, v] of Object.entries(worst)) console.log('  ', k + ':', v);
done('plan-takeoff');
