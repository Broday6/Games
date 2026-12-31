import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {toolPath, ok} from './lib.mjs';
const {chromium} = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
export async function open(tool, opts = {}) {
  const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
  const c = await b.newContext({viewport: {width: 1280, height: 860}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...opts});
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && errs.push(m.text()));
  if (opts.before) await opts.before(p);
  await p.goto('file://' + toolPath(tool)); await p.waitForTimeout(600);
  p.finish = async () => { ok(!errs.length, 'page errors: ' + errs.join(' | ')); await b.close(); };
  return p;
}
export async function download(p, click) { const [d] = await Promise.all([p.waitForEvent('download'), click()]); const fs = await import('node:fs'); return {name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8')}; }
