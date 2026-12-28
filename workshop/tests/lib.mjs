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
  const ctx = {TextDecoder, console, Math, performance};
  vm.createContext(ctx);
  vm.runInContext(m[1] + `\n;globalThis.__x=${exp}`, ctx);
  return ctx.__x;
}
let n = 0, bad = 0;
export const ok = (c, msg) => { n++; if (!c) { bad++; console.log('  FAIL', msg); } };
export const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
export const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, want ${b} ±${tol}`);
export const done = name => { console.log(`${name}: ${n - bad}/${n} passed`); if (bad) process.exitCode = 1; };
