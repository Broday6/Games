import {open, download} from './browser.mjs';
import {ok, eq, done} from './lib.mjs';
const p = await open('wasted-words'); const t = s => p.textContent(s), clip = () => p.evaluate(() => navigator.clipboard.readText());
ok(/^\$[\d,]+ went to words that never sold$/.test(await t('#head')), 'opens with a finding');
eq(new Set(await p.$$eval('#map button', b => b.map(x => x.className.split(' ')[0]))).size, 4, 'sample shows all four colours');
ok((await t('#basket')).includes('no orders blocked'), 'starter list blocks nothing');
await p.click('#map button[data-k=diy]'); await p.click('#add'); ok((await t('#basket')).includes('“diy”'), 'adds the word'); ok(await p.isDisabled('#add'), 'cannot add twice');
await p.click('#cp'); ok((await clip()).split('\n').includes('"diy"'), 'copies phrase match');
let f = await download(p, () => p.click('#sv')); ok(f.text.startsWith('Campaign,Negative keyword,Match type') && /,Phrase,/.test(f.text), 'review file');
await p.click('#clr'); ok((await t('#basket')).includes('$0'), 'cleared'); await p.click('#sug'); ok(await p.locator('.neg').count() > 3, 'suggests a list');
await p.click('[data-n="2"]'); ok((await p.$$eval('#map button', b => b[0].dataset.k)).includes(' '), 'two word view');
await p.click('#hc'); ok(/^\[.*\]$/m.test(await clip()), 'copies exact match keywords');
await p.selectOption('#camp', {index: 2}); ok(await p.locator('#map button').count() > 0, 'campaign filter');
// a UTF-16 tab file, the way Google's "Excel .csv" export arrives, with hostile text
const txt = 'Search terms report\r\nNovember 2026\r\nSearch term\tCampaign\tClicks\tCost\tConversions\tConv. value\r\n<b>oak</b> shelf\tA\t400\t400\t20\t9000\r\nshelf plans\tA\t200\t210.5\t0\t0\r\n';
await p.setInputFiles('#file', {name: 'terms.csv', mimeType: 'text/csv', buffer: Buffer.concat([Buffer.from([255, 254]), Buffer.from(txt, 'utf16le')])}); await p.waitForTimeout(300);
ok((await t('#head')).startsWith('$211 went'), 'reads UTF-16: ' + await t('#head')); ok(await p.locator('#side table b').count() === 0, 'no markup from the file');
await p.setInputFiles('#file', {name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2')}); await p.waitForTimeout(200); ok((await t('#toast')).includes('Search term'), 'explains a wrong file');
await p.finish(); done('wasted words in the browser');
