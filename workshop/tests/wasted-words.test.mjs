import {core, ok, eq, near, done} from './lib.mjs';
const C = core('wasted-words');
const O = {n: 1, camp: '', prot: '', have: '', cap: 7.5, sure: 90, min: 0, stem: true};
// a Google export: title lines, thousands separators, dashes, total rows
const g = 'Search terms report\n"November 1, 2026 - November 30, 2026"\nSearch term,Match type,Added/Excluded,Campaign,Ad group,Clicks,Impr.,CTR,Currency code,Avg. CPC,Cost,Conv. rate,Conversions,Cost / conv.,Conv. value\n"oak shelf, 36 inch",Broad,None,C1,G,"1,200","20,000",6%,USD,1,"1,250.50",2%,24.00,52,"30,000.00"\nshelf plans,Broad,None,C1,G,150,900,1%,USD,1,180.00,0%,0.00, --, --\nTotal: Search terms,,,,,1350,,,,,1430.5,,24,,30000\n';
let r = C.read(g);
eq(r.rows.length, 2, 'skips title and total rows'); eq(r.rows[0].cost, 1250.5, 'thousands separator'); eq(r.rows[1].value, 0, 'dashes are zero'); ok(r.period.includes('2026'), 'keeps the dates');
ok(C.read('a,b\n1,2').error, 'says what is missing');
eq(C.read('Search term\tSpend\tClicks\tConversions\tRevenue\nx y\t5\t3\t1\t50\n').rows[0].value, 50, 'Microsoft Ads tabs');

eq(C.toks('+Oak "shelf" [3/4"] 12-inch!'), ['oak', 'shelf', '3/4', '12-inch'], 'words'); eq(C.stem('shelves'), 'shelf', 'shelves'); eq(C.stem('boxes'), 'box', 'boxes'); eq(C.stem('glass'), 'glass', 'glass'); eq(C.stem('beds'), 'bed', 'beds');

const row = (term, clicks, cost, conv, value = conv * 100, x = {}) => ({term, camp: 'C1', group: '', status: 'None', clicks, impr: 0, cost, conv, value, ...x});
const data = [row('oak shelf', 500, 500, 25, 10000), row('oak shelf plans', 80, 90, 0), row('shelf plans free', 60, 70, 0), row('oak shelves', 100, 100, 5, 2000), row('gold shelf', 4, 8, 0), row('used shelf', 90, 120, 1, 60), row('odd one', 3, 3, 459, 0), row('rental shelf', 50, 60, 0, 0, {status: 'Excluded'})];
let a = C.analyse(data, O); const k = n => a.grams.find(x => x.key === n);
near(a.cvr, 31 / 834, 1e-9, 'average rate leaves out the odd row and the excluded row'); eq(a.odd.length, 1, 'odd row caught'); eq(a.excluded, 1, 'excluded row counted');
eq(k('plan').kind, 'waste', 'plans is waste'); eq(k('gold').kind, 'early', 'four clicks is too early'); eq(k('used').kind, 'dear', 'one order at 200% of sales is dear, not waste'); eq(k('oak').kind, 'good', 'oak is fine');
near(k('shelf').cost, 888, 1e-9, 'a search counts once per word, and shelf is not double counted'); near(k('plan').luck, Math.pow(1 - 31 / 834, 140), 1e-12, 'chance of bad luck');
a = C.analyse([row('bed bed bed', 10, 10, 1)], O); eq(a.grams[0].cost, 10, 'a repeated word in one search counts once');

// suggestions never block an order, never touch protected words, and respect what you have
ok(!C.suggest(data, O).some(x => !x.includes(' ')), 'one-word negatives are held back by default');
O.single = true; let s = C.suggest(data, O); ok(s.includes('plans') || s.includes('shelf plans'), 'suggests plans: ' + s);
const use = C.analyse(data, O).use; eq(C.effect(use, s).conv, 0, 'no orders blocked');
ok(!C.suggest(data, {...O, prot: 'plans'}).some(x => x.includes('plans')), 'protected word is left alone'); ok(!C.suggest(data, {...O, have: 'plans'}).some(x => x.includes('plans')), 'no repeats of live negatives');
near(C.effect(use, ['plans']).cost, 160, 1e-9, 'savings'); near(C.effect(use, ['plans', 'shelf plans']).cost, 160, 1e-9, 'overlap is not counted twice');
eq(C.effect(use, ['[oak shelf]']).terms, 1, 'exact matches the whole search only'); eq(C.effect(use, ['oak shelf']).terms, 2, 'phrase needs the words in order'); eq(C.effect(use, ['shelf oak']).terms, 0, 'wrong order does not match');
// a phrase form that also appears inside a converting search must not be suggested
const tricky = [row('garden bench', 900, 900, 40, 20000), row('bench ideas', 100, 100, 0), row('bench ideas gift', 3, 3, 1, 200)]; ok(!C.suggest(tricky, O).some(x => C.effect(C.analyse(tricky, O).use, [x]).conv > 0), 'never blocks a sale');
// harvest
const h = C.harvest([row('a b', 9, 9, 3, 900), row('c', 9, 9, 3, 900, {status: 'Added'}), row('d', 9, 200, 2, 300), row('e', 9, 1, 1, 100)], O, {value: 1}); eq(h.map(x => x.term), ['a b'], 'only cheap repeat sellers that are not keywords');
// no value column
a = C.analyse([row('x y', 100, 100, 10, 0), row('z', 100, 900, 2, 0)], O); eq(a.grams.find(x => x.key === 'z').kind, 'dear', 'falls back to cost per order');
const big = Array.from({length: 30000}, (_, i) => row(`w${i % 900} shelf t${i % 1700} k${i % 37}`, i % 9, i % 7, i % 50 === 0 ? 1 : 0)); const t = Date.now(); C.suggest(big, {...O, min: 20}); const ms = Date.now() - t; ok(ms < 6000, 'thirty thousand searches took ' + ms);
console.log('  30k searches:', ms, 'ms');
done('wasted words');
