// Loads the <script id="core"> block of a tool so its logic can be tested without a browser.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const toolPath = name => path.join(here, '..', name, 'index.html');
export function core(name, exp = 'Core') {
  const html = fs.readFileSync(toolPath(name), 'utf8');
  const m = html.match(/<script id="core">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no core script in ' + name);
  const ctx = {TextDecoder, atob, console, Math, performance};
  vm.createContext(ctx);
  vm.runInContext(m[1] + `\n;globalThis.__x=${exp}`, ctx);
  return ctx.__x;
}
let n = 0, bad = 0;
export const ok = (c, msg) => { n++; if (!c) { bad++; console.log('  FAIL', msg); } };
export const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
export const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} ±${tol}`);
export const done = name => { console.log(`${name}: ${n - bad}/${n} passed`); if (bad) process.exitCode = 1; };
/* a long browser suite in parts: with no part named, each runs in its own process, a few at a time, and the counts are added up */
export const parts = async (url, name, list, at = 3) => {
  const one = process.argv[2]; if (one) return k => k === one;
  const {spawn} = await import('node:child_process'), file = fileURLToPath(url), left = [...list]; let good = 0, all = 0, broke = 0;
  const next = async () => { for (let k; (k = left.shift());) await new Promise(res => { let out = ''; const c = spawn(process.execPath, [file, k]); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', code => { const m = out.match(/: (\d+)\/(\d+) passed/); if (m) { good += +m[1]; all += +m[2]; } if (code || !m) broke++; console.log(out.trimEnd().replace(/^/gm, `[${k}] `)); res(); }); }); };
  await Promise.all(Array.from({length: at}, next)); console.log(`${name}: ${good}/${all} passed`); process.exit(broke ? 1 : 0);
};
