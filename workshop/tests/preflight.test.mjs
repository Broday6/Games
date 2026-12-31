import {core, ok, eq, done} from './lib.mjs';
const C = core('preflight');
const T = s => C.parse(s);
const ids = r => r.findings.map(f => f.id);
const find = (r, id) => r.findings.find(f => f.id === id);

// CSV reading
eq(T('a,b\r\n1,"x, ""y""\nz"\r\n').rows, [['1', 'x, "y"\nz']], 'quotes, commas and line breaks');
eq(T('\uFEFFa;b\n1;2').head, ['a', 'b'], 'BOM and semicolons');
eq(T('a\tb\n1\t2\n\n').rows.length, 1, 'tabs and blank last line');
eq(T(C.toCSV(['a', 'b'], [['x"y', ' z']])).rows, [['x"y', ' z']], 'round trip');

// barcodes
ok(C.gtinOk('036000291452'), 'real UPC'); ok(!C.gtinOk('036000291453'), 'bad check digit'); ok(C.gtinOk('4006381333931'), 'real EAN');

// text repair
eq(C.unmoji('CafÃ© â€“ 3/4â€'), 'Café – 3/4â€', 'partial repair leaves what it cannot fix');
eq(C.unmoji('CafÃ©'), 'Café', 'e acute'); eq(C.unmoji('Café'), 'Café', 'good text is left alone'); ok(!C.moji('Café – “ok” 3/4″'), 'good text is not flagged');

// size format and spelling
eq(C.shape('5 1/2"W x 8.5"H'), '#"W x #"H', 'shape'); ok(C.loose('5 1/2') !== C.loose('51/2'), 'digits stay apart');
eq(C.loose('Matte-Black'), C.loose('matte black'), 'loose match');

const live = 'Internal ID,SKU,UPC,Size,Price,Weight,Desc\n1,A,036000291452,3/4,10.00,2.5,hello\n2,B,036000291452,1/2,20.00,3.5,there\n3,C,,5/8,30.00,4.5,friend\n';
const next = 'Internal ID,SKU,UPC,Size,Price,Weight,Desc\n1,A,36000291452,4-Mar,10,2.50,\n2,B,3.6E+10,1/2,21.00,35,there\n3,C,,5/8,30.00,4.5,friend\n9,Z,,1/4,5,1,new\n';
let r = C.check(T(live), T(next), {}, []);
eq(r.key, 'Internal ID', 'key guess');
eq(r.verdict, 'stop', 'verdict');
for (const id of ['zeros', 'dates', 'sci', 'prot', 'wipe', 'fresh', 'jump']) ok(ids(r).includes(id), 'finds ' + id);
eq(find(r, 'prot').count, 1, '10.00 to 10 is not a price change, 20 to 21 is');
eq(find(r, 'prot').items[0].note, '+5.0%', 'price change percent');
eq(r.skipped, 1, 'row 3 is unchanged'); eq(r.created, 1, 'one new item');

const all = ['zeros', 'dates', 'sci', 'prot', 'wipe', 'fresh'];
r = C.check(T(live), T(next), {}, all);
eq(r.changes.map(c => [c.key, c.col, c.after]), [['2', 'Weight', '35']], 'after fixes only the weight change is left');
eq(r.done.map(d => d.id).sort(), all.slice().sort(), 'every fix is reported');
let b = C.build(r, {onlyRows: true, onlyCols: true, lim2: 24000});
eq([b.head, b.rows], [['Internal ID', 'Weight'], [['2', '35']]], 'export is the smallest file');
eq([b.undoHead, b.undoRows], [['Internal ID', 'Weight'], [['2', '3.5']]], 'undo file has live values');

// a new item must not drag its price column into the update file
r = C.check(T(live), T(next), {}, ['zeros', 'dates', 'sci', 'prot', 'wipe']); b = C.build(r, {onlyRows: true, onlyCols: true, lim2: 24000});
eq(b.head, ['Internal ID', 'Weight'], 'update file has no price column'); eq(b.newRows.map(x => x[1]), ['Z'], 'new item is in its own file');

// undo really undoes: applying next then undo gives the live values back
r = C.check(T(live), T(next), {}, []); b = C.build(r, {onlyRows: true, onlyCols: true, lim2: 24000});
const back = C.check(T(live), {head: b.undoHead, rows: b.undoRows}, {}, []);
eq(back.changes.length, 0, 'undo file matches live');

// never changes a protected column without saying so, whatever the header looks like
for (const h of ['Base Price', 'MSRP', 'Unit Cost', 'price_level_1', 'Prices']) { const x = C.check(T(`ID,${h}\n1,5\n2,6\n`), T(`ID,${h}\n1,7\n2,6\n`), {}, []); ok(ids(x).includes('prot'), 'protects ' + h); }
ok(!ids(C.check(T('ID,Costume\n1,a\n'), T('ID,Costume\n1,b\n'), {}, [])).includes('prot'), 'Costume is not a cost');

// duplicates, ragged rows, missing ids
r = C.check(null, T('SKU,Color\nA,Red\nA,Red\nB,Red\nB,Blue\n,Red\nC\n'), {}, []);
for (const id of ['dupes', 'clash', 'nokey', 'ragged']) ok(ids(r).includes(id), 'finds ' + id);
r = C.check(null, T('SKU,Color\nA,Red\nA,Red\n,Red\nC,Red\n'), {}, ['dupes', 'nokey']); eq(r.total, 2, 'fixes drop the right rows');

// spelling and size formats
const rows = Array.from({length: 12}, (_, i) => `${i},${i === 3 ? 'matte black' : 'Matte Black'},${i === 5 ? '12 in' : '12"'}`).join('\n');
r = C.check(null, T('ID,Color,Size\n' + rows), {}, []); eq(find(r, 'vary').count, 1, 'one odd spelling'); eq(find(r, 'shape').items[0].after, '12 in', 'odd size format');
r = C.check(null, T('ID,Color,Size\n' + rows), {}, ['vary']); ok(!ids(r).includes('vary'), 'spelling fixed');

// splitting and speed
const big = 'ID,Stock\n' + Array.from({length: 60000}, (_, i) => `${i + 1},${i % 7}`).join('\n'), big2 = 'ID,Stock\n' + Array.from({length: 60000}, (_, i) => `${i + 1},${i % 5}`).join('\n');
const t0 = Date.now(); r = C.check(T(big), T(big2), {}, []); b = C.build(r, {onlyRows: false, onlyCols: true, lim2: 24000}); const ms = Date.now() - t0;
eq(b.parts.map(p => p.length), [24000, 24000, 12000], 'splits at the limit'); ok(ms < 4000, 'sixty thousand rows took ' + ms + ' ms');
r = C.check(T(live), T(live), {}, []); eq(r.verdict, 'same', 'identical files');
r = C.check(T(live), T('Internal ID,SKU\n'), {}, []); eq(r.verdict, 'empty', 'header only');
r = C.check(T('ID,A\n1,x\n'), T('Code,B\n5,y\n'), {}, []); ok(ids(r).includes('nokeycol'), 'no shared id');
done('preflight');
