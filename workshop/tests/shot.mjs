// node shot.mjs <tool> <out-prefix> [js to run] : screenshots at desktop and phone, light and dark, and reports errors
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
import {toolPath} from './lib.mjs';
const [tool, out, js, only] = process.argv.slice(2);
const b = await chromium.launch();
for (const [n, w, h, scheme] of [['desk', 1280, 860, 'light'], ['phone', 390, 844, 'dark'], ['mid', 720, 900, 'light']]) {
  if (only && !only.includes(n)) continue;
  const c = await b.newContext({viewport: {width: w, height: h}, colorScheme: scheme, hasTouch: n === 'phone'});
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && errs.push(m.text()));
  await p.goto('file://' + toolPath(tool)); await p.waitForTimeout(900);
  if (js) { const r = await p.evaluate(js); if (r !== undefined) console.log(n, JSON.stringify(r)); await p.waitForTimeout(500); }
  const over = await p.evaluate(() => { const W = document.documentElement.clientWidth; return document.documentElement.scrollWidth > W ? [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1 && !e.closest('.scroll,.cols')).slice(0, 5).map(e => e.tagName + '.' + e.className + '#' + e.id) : [] });
  await p.screenshot({path: `${out}-${n}.png`, fullPage: !process.env.VIEW});
  console.log(n, 'errors:', errs.length ? errs : 'none', 'overflow:', over.length ? over : 'none');
  await c.close();
}
await b.close();
