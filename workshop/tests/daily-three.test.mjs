import {core, ok, eq, near, done} from './lib.mjs';
const C = core('daily-three'), {GW, GH, R} = C;
const inside = (H, x, y) => { let c = false; for (const L of H.loops) for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const [a, b] = L[i], [d, e] = L[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const inPoly = (L, x, y) => { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const [a, b] = L[i], [d, e] = L[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const rnd = C.rng(4242); let longest = 0, worst = 0; const best = {};
for (let d = 0; d < 24; d++) { const seed = 20261228 + d;
  for (let l = 0; l < 3; l++) { const t0 = performance.now(), H = C.run(C.hole(seed, l)), n = `day ${seed} hole ${l + 1}`; worst = Math.max(worst, performance.now() - t0); if (!H) { ok(false, n + ' has no hole'); continue; }
    best[H.best] = (best[H.best] || 0) + 1; ok(inside(H, ...H.tee) && inside(H, ...H.cup), n + ' tee and cup on the course'); eq(H.par, Math.max(2, H.best + 1), n + ' par'); eq(H.shots.length, H.best, n + ' shots');
    // the computer's round really goes in, played again from the tee
    let x = H.tee[0], y = H.tee[1], e = 0; for (const s of H.shots) { const r = C.shoot(H, x, y, ...s); x = r.x; y = r.y; e = r.end; } eq(e, 6, n + ' replays into the cup');
    // same day, same hole
    if (d < 6) { const J = C.run(C.hole(seed, l)); eq(JSON.stringify([J.loops, J.shots, J.cup, J.bumpers]), JSON.stringify([H.loops, H.shots, H.cup, H.bumpers]), n + ' is the same every time'); }
    // hit it anywhere: it stays on the felt, out of the blocks, and always stops
    let out = 0, inBlock = 0; x = H.tee[0]; y = H.tee[1]; for (let k = 0; k < 40; k++) { const a = rnd() * 6.283, v = 95 + rnd() * 725, b = C.ball(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd() * C.PERIOD); let ev = 0, m = 0; while (ev < 4 && m++ < 6000) { ev = C.step(H, b); if (ev < 5 && !inside(H, b.x, b.y)) out++; if (H.solids.some(s => inPoly(s, b.x, b.y))) inBlock++; } longest = Math.max(longest, m); if (m >= 6000) ok(false, n + ' never stops'); C.settle(H, b); if (ev === 4) { if (!inside(H, b.x, b.y)) out++; x = b.x; y = b.y; } else { x = H.tee[0]; y = H.tee[1]; } } eq([out, inBlock], [0, 0], n + ' keeps the ball in'); } }
ok(longest * C.DT < 14, 'the longest roll stops in ' + (longest * C.DT).toFixed(1) + ' s'); console.log('  best rounds', best, 'slowest hole', worst.toFixed(0) + ' ms, longest roll', (longest * C.DT).toFixed(1) + ' s');
{ // plain table: rolls v²/2a, bounces square, slows in sand, falls in the cup only if slow enough
  const H = C.prepare({loops: [[[0, 0], [800, 0], [800, 500], [0, 500]]], solids: [], sand: [], water: [], slopes: [], bumpers: [], gates: [], pipe: null, cells: [...Array(40).keys()], tee: [50, 250], cup: [700, 60]});
  const a = C.shoot(H, 50, 250, 400, 0); near(a.x - 50, 400 * 400 / 2 / C.FR, 3, 'rolls the right distance'); near(a.y, 250, 1e-6, 'rolls straight'); const w = C.shoot(H, 700, 250, 400, 0); ok(w.x < 792 - 0 && w.x > 200, 'comes back off the wall'); near(w.y, 250, 1e-6, 'square bounce');
  H.sand = [[200, 250, 60]]; ok(C.shoot(H, 50, 250, 500, 0).x < a.x, 'sand holds it up'); H.sand = []; H.slopes = [[100, 200, 300, 100, 0, 1]]; ok(C.shoot(H, 50, 250, 400, 0).y > 260, 'slope pulls it'); H.slopes = []; H.water = [[200, 250, 30]]; eq(C.shoot(H, 50, 250, 400, 0).end, 5, 'water'); H.water = [];
  H.pipe = {x: 200, y: 250, ex: 500, ey: 100, dx: 0, dy: 1, r: 14}; const p = C.shoot(H, 50, 250, 400, 0); near(p.x, 500, 1e-6, 'pipe'); ok(p.y > 150, 'comes out rolling'); H.pipe = null;
  eq(C.shoot(H, 500, 60, 330, 0).end, 6, 'in the cup'); let v = 0; { const b = C.ball(600, 60, 800, 0); let e = 0; for (let i = 0; i < 30 && e < 4; i++) e = C.step(H, b); v = e; } ok(v !== 6, 'too fast skips over');
  H.bumpers = [[300, 250, 15]]; H.solids = [[[380, 150], [400, 150], [400, 350], [380, 350]]]; C.prepare(H); let m = 0; const b = C.ball(330, 250, -500, 0); while (m++ < 9000 && C.step(H, b) < 4); ok(m < 2400, 'bumpers run out of kick'); }
eq([C.dayNo(2026, 12, 28) - C.dayNo(2026, 12, 27), C.dayNo(2027, 1, 1) - C.dayNo(2026, 12, 31), C.dayNo(2027, 3, 15) - C.dayNo(2027, 3, 14)], [1, 1, 1], 'days count up'); eq([C.rel(0), C.rel(-2), C.rel(3)], ['level par', '2 under par', '3 over par'], 'words');
for (const [c, s] of C.DIRS(72)) near(c * c + s * s, 1, 1e-12, 'unit'); eq(new Set(C.DIRS(72).map(q => q.map(v => v.toFixed(6)).join())).size, 72, '72 directions');
done('daily three');
