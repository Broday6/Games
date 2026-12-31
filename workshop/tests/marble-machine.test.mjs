import {core, ok, eq, near, done} from './lib.mjs';
const C = core('marble-machine'), G = C.G;
eq([C.pitch('c4'), C.pitch('a4'), C.pitch('f#5'), C.pitch('bb3')], [60, 69, 78, 58], 'pitches');
eq(C.line('c4:1 d4 r:.5 e4:2').notes.map(n => [n.b, n.d, n.p[0]]), [[0, 1, 60], [1, 1, 62], [2.5, 2, 64]], 'melody line');
for (const t of C.TUNES) { let bad = 0; for (const [m, b] of t.parts) { const M = C.line(m); for (const n of [...M.notes, ...(b ? C.line(b).notes : [])]) if (n.p.some(x => !(x >= 24 && x <= 100))) bad++; if (b && C.line(b).len > M.len + 1e-6) bad++; } eq(bad, 0, t.name + ' reads cleanly'); const s = C.score(t); ok(s.every((n, i) => !i || n.t > s[i - 1].t) && s.every(n => n.p[0] === Math.max(...n.p)), t.name + ' runs forward, tune on top'); const beats = t.parts.reduce((a, [m]) => a + C.line(m).len, 0); ok(Math.abs(beats * 2 - Math.round(beats * 2)) < 1e-9, t.name + ' has whole bars: ' + beats); }
// the machine obeys gravity, lands on time, bounces like a real bounce, and never passes through a bar
function check(m, notes, name) {
  let late = 0, jump = 0, mirror = 0, gain = 0, through = 0, under = 0, clash = 0; const H = m.hits, real = H.filter(h => !h.wood); if (real.length !== notes.length) late = 99;
  real.forEach((h, i) => { if (Math.abs(h.t - notes[i].t) > 1e-9) late++; });
  H.forEach((h, i) => { const [x, y] = C.where(m, h.t); if (Math.hypot(x - h.x, y - h.y) > .01) jump++; const [a, b] = C.where(m, h.t - 1e-7); if (Math.hypot(a - h.x, b - h.y) > .01) jump++;
    const dvx = h.vx - h.ix, dvy = h.vy - h.iy, along = dvx * -h.ny + dvy * h.nx; if (Math.abs(along) > 1e-6 * Math.hypot(dvx, dvy) + 1e-6) mirror++; const vin = h.ix * h.nx + h.iy * h.ny, vout = h.vx * h.nx + h.vy * h.ny; if (!(vin < 0 && vout > 0) || -vout / vin > 1.03) gain++;
    near(C.far(h.x, h.y, h.bar), C.R, .05, name + ' touches bar ' + i); for (let j = 0; j < i; j++) if (C.overlap(h.bar, H[j].bar, 0)) clash++; });
  for (let t = H[0].t - m.lead; t < m.end; t += .004) { const [x, y] = C.where(m, t); for (const h of H) { if (Math.abs(h.bar.x - x) > 130 || Math.abs(h.bar.y - y) > 130) continue; if (C.far(x, y, h.bar) < C.R - 1.2) through++; } }
  eq([late, jump, mirror, gain, through, clash], [0, 0, 0, 0, 0, 0], name + ' (late, jumps, crooked bounce, free energy, through a bar, bars overlap)');
}
for (const t of C.TUNES) for (const [sp, asp] of [[1, 1.9], [.7, .8], [1.3, 1.2]]) { const n = C.score(t, sp), m = C.build(n, {aspect: asp, seed: 3}); ok(m, `${t.name} ×${sp} builds`); if (m) check(m, n, `${t.name} ×${sp}`); }
// tunes nobody planned for
{ let seed = 99; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647; let fail = 0, slow = 0, tot = 0; for (let k = 0; k < 60; k++) { let t = 0; const raw = []; for (let i = 0; i < 20 + R() * 150; i++) { raw.push({t, p: 48 + Math.floor(R() * 40)}); if (R() < .15) raw.push({t: t + .01, p: 40 + Math.floor(R() * 20)}); t += k % 3 === 0 ? .1 + R() * .25 : k % 3 === 1 ? .12 + R() ** 3 * 2.5 : [.125, .25, .25, .5, 1][Math.floor(R() * 5)]; } const n = C.tidy(raw), q = performance.now(), m = C.build(n, {seed: k + 1, aspect: .7 + R() * 1.6}); const d = performance.now() - q; slow = Math.max(slow, d); tot += d; if (!m) fail++; else if (k < 6) check(m, n, 'random ' + k); } eq(fail, 0, 'random tunes all build'); console.log(`  60 random tunes: average ${(tot / 60).toFixed(0)} ms, slowest ${slow.toFixed(0)} ms`); }
eq(C.build([{t: 0, p: [60]}])?.hits.length, 1, 'one note'); eq(C.build([]), null, 'no notes');
// typing and playing
eq(C.typed('C C G G A A G - F').notes.map(n => n.p[0]), [60, 60, 67, 67, 69, 69, 67, 65], 'letters'); near(C.typed('C - D', .5).notes[1].t, 1, 1e-9, 'a dash holds'); eq(C.typed('E5 D# e d#').notes.map(n => n.p[0]), [76, 75, 76, 75], 'octave sticks'); eq(C.typed('ccgg').notes.length, 4, 'no spaces needed'); eq(C.typed('C H').error, 'H', 'says which letter it did not know'); eq(C.typed('<b>').error, '<', 'odd input');
eq(C.tidy([{t: 5, p: 60}, {t: 5.02, p: 67}, {t: 5.06, p: 50}, {t: 6, p: 62}]).map(n => [n.t, n.p]).length, 2, 'chords gather'); 
// a small MIDI file made by hand: tempo 120, tune on one channel, drums on another
{ const v = n => n < 128 ? [n] : [128 | n >> 7, n & 127], b = []; const ev = (d, ...x) => b.push(...v(d), ...x); ev(0, 255, 81, 3, 7, 161, 32); for (const [p, d] of [[60, 480], [64, 480], [67, 960]]) { ev(0, 144, p, 90); ev(0, 153, 36, 90); ev(d, 128, p, 0); } ev(0, 144, 72, 80); ev(240, 72, 0); ev(0, 255, 47, 0); const file = Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 1, 224, 77, 84, 114, 107, 0, 0, b.length >> 8, b.length & 255, ...b]); const r = C.midi(file.buffer); eq(r.notes.map(n => [Math.round(n.t * 100) / 100, n.p[0]]), [[0, 60], [.5, 64], [1, 67], [2, 72]], 'MIDI file'); ok(C.midi(new Uint8Array([1, 2, 3]).buffer).error, 'not a MIDI file'); ok(C.midi(file.slice(0, 40).buffer), 'a cut-off file does not crash'); }
done('marble machine');
