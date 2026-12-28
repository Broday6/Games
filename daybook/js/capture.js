// Capture: the + button. One box that understands what you type ("138.4", "$45 gas", "40 miles to the yard",
// "chicken and rice 650 cal 45g", "called Sam", "Call Sam tomorrow 9am") plus one-tap forms for each kind of log.
import { esc, uid, num, sum, round2, extractJSON, acts, icon, toast, sheet, field, input, numInput, today, money } from './util.js';
import { S, commit, set } from './store.js';
import { addTask } from './life.js';
import { parseTask, describe } from './parse.js';
import { cats, catLabel } from './tasks.js';
import { logContact, KINDS as CONTACT } from './people.js';
import * as fit from './fitness.js';
import { available as askAvailable, openChat, claudeSample, canSeeImages } from './assistant.js';
import { openCheckin, dueCheckins } from './checkin.js';

const people = () => S.people || [];
const U = () => set('units') || 'lb';
const EXP_KIND = [[/\b(gas|fuel|diesel)\b/i, 'fuel'], [/\b(permit|fee|license|inspection)\b/i, 'permits'], [/\b(sub|subcontract\w*|labor|helper)\b/i, 'sub'], [/\b(tool|tools|saw|drill|computer|laptop|phone|software|subscription|claude|app)\b/i, 'tools']];
const strip = s => s.replace(/\s{2,}/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').trim();

// What a line of text means. Each result says what it will do (label) and does it (save).
export function interpret(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  let m;
  // Body weight: a lone number in a sensible range, or "weight 138.4"
  if ((m = s.match(/^(?:weight|weighed|wt|bw|scale)?\s*(?:in\s+at\s+|at\s+)?(\d{2,3}(?:\.\d{1,2})?)\s*(lb|lbs|kg)?$/i)) && num(m[1]) >= 60 && num(m[1]) <= 500) {
    const w = num(m[1]);
    return { kind: 'weight', icon: 'scale', label: `Weight ${w} ${U()} for today`, save: () => logWeight(w) };
  }
  if ((m = s.match(/^([\d,]{3,6})\s*steps?$/i)) || (m = s.match(/^steps?\s*([\d,]{3,6})$/i))) {
    const n = num(m[1].replace(/,/g, ''));
    return { kind: 'steps', icon: 'bolt', label: `${n.toLocaleString()} steps today`, save: () => { S.steps = { ...(S.steps || {}), [today()]: n }; commit(); toast(`${n.toLocaleString()} steps logged`); } };
  }
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:mi|mile|miles)\b/i))) {
    const miles = num(m[1]);
    const desc = strip(strip(s.replace(m[0], ' ')).replace(/^(?:drove|drive|to|for)\s+/i, '').replace(/\b(?:drove|round ?trip)\b/gi, ''));
    const amt = round2(miles * num(set('mileRate')));
    return { kind: 'miles', icon: 'pin', label: `Mileage ${miles} mi · ${money(amt)}${desc ? ` · ${desc}` : ''}`, save: () => addExpense({ kind: 'mileage', miles, amount: amt, desc }) };
  }
  // Food: needs calories ("650 cal") so a dollar amount or a to-do is never mistaken for a meal.
  if ((m = s.match(/(\d{2,4})\s*(?:cal|cals|kcal|calories)\b/i))) {
    const kcal = num(m[1]);
    let rest = s.replace(m[0], ' ');
    const pm = rest.match(/(\d{1,3})\s*g?\s*(?:protein|prot|p)\b/i) || rest.match(/(\d{1,3})\s*g\b/i);
    const p = pm ? num(pm[1]) : 0;
    if (pm) rest = rest.replace(pm[0], ' ');
    const name = strip(rest.replace(/^(?:ate|had|food|meal|lunch:|dinner:|breakfast:)\s+/i, '')) || 'Food';
    return { kind: 'food', icon: 'heart', label: `Food · ${name} · ${kcal} kcal${p ? ` · ${p} g protein` : ''}`, save: () => { fit.addFood([{ name, kcal, p }]); commit(); toast(`Logged ${name}`); } };
  }
  if ((m = s.match(/\$\s?(\d+(?:[.,]\d{1,2})?)/)) || (m = s.match(/^(?:spent|paid|bought)\s+(\d+(?:\.\d{1,2})?)\b/i))) {
    const amount = num(m[1].replace(',', '.'));
    const desc = strip(s.replace(m[0], ' ').replace(/^(?:spent|paid|bought)\s+/i, '').replace(/^(?:on|for|at)\s+/i, ''));
    const kind = (EXP_KIND.find(([re]) => re.test(desc)) || [, 'materials'])[1];
    return { kind: 'expense', icon: 'receipt', label: `Expense ${money(amount)}${desc ? ` · ${desc}` : ''}`, save: () => addExpense({ kind, amount, desc }) };
  }
  // Past tense logs a follow-up ("called Sam"); "call Sam" stays a to-do.
  if ((m = s.match(/^(called|texted|met with|met|saw|emailed|talked to|talked with|spoke to|spoke with)\s+(.+)$/i))) {
    const who = m[2].trim().toLowerCase();
    const p = people().find(x => who.startsWith(x.name.toLowerCase()));
    if (p) {
      const kind = /text/i.test(m[1]) ? 'text' : /met|saw/i.test(m[1]) ? 'meet' : /email/i.test(m[1]) ? 'email' : 'call';
      const note = strip(m[2].slice(p.name.length).trim().replace(/^(?:about|re:?)\s+/i, ''));
      return { kind: 'contact', icon: 'user', label: `${CONTACT.find(k => k[0] === kind)[1]} ${p.name}${note ? ` · ${note}` : ''}`, save: () => { logContact(p, kind, note); commit(); toast(`Logged. Next follow-up ${p.next ? 'set' : 'not set'}.`); } };
    }
  }
  const t = parseTask(s, cats().map(c => c[0]));
  if (!t.title) return null;
  const bits = describe({ ...t, due: t.due || today() }, catLabel);
  return { kind: 'todo', icon: 'check', label: `To-do · ${t.title}${bits.length ? ` · ${bits.join(' · ')}` : ''}`, save: () => addTask(s, { defaultDue: today() }) };
}

function addExpense({ kind, amount, miles = '', desc }) {
  S.expenses.push({ id: uid(), invoiceId: '', kind, date: today(), jobId: '', desc, amount: round2(amount).toFixed(2), miles: miles ? String(miles) : '', billable: false });
  commit();
  toast(`Added ${money(amount)}${desc ? ` · ${desc}` : ''}`, { action: { label: 'Add to a job', fn: () => acts['exp-edit']?.({ dataset: { id: S.expenses[S.expenses.length - 1].id } }) } });
}

export function logWeight(w, date = today()) {
  const e = S.body.find(b => b.date === date);
  if (e) e.weight = String(w); else S.body.push({ date, weight: String(w) });
  commit();
  toast(`Weight ${w} ${U()} logged`);
}

const TILES = [
  ['weight', 'scale', 'Weight'], ['food', 'heart', 'Food'], ['todo', 'check', 'To-do'], ['estimate', 'edit', 'Estimate'],
  ['expense', 'receipt', 'Expense'], ['miles', 'pin', 'Miles'], ['hours', 'clock', 'Hours'], ['contact', 'user', 'Follow-up'],
  ['job', 'work', 'Job'], ['invoice', 'mail', 'Invoice'], ['bill', 'cal', 'Bill'], ['checkin', 'sun', 'Check-in'],
];

acts.capture = () => {
  const s = sheet({
    title: 'Add',
    cls: 'capture',
    body: `<form class="cap-form" data-cap-form autocomplete="off">
        <label class="sr-only" for="cap-in">Type anything</label>
        <input id="cap-in" class="cap-in" autofocus enterkeyhint="done" placeholder="138.4 · $45 gas · 40 miles · call Sam tomorrow 9am">
        <p class="cap-read" data-read aria-live="polite"><span class="muted">Type a weight, a cost, miles, a meal with calories, “called Sam”, or a to-do.</span></p>
        <div class="cap-go"><button type="submit" class="btn primary lg" data-save disabled>Save</button>${askAvailable() ? `<button type="button" class="btn lg" data-ask>${icon('bolt')} Ask Claude</button>` : ''}</div>
      </form>
      <div class="cap-grid">${TILES.map(([k, ic, l]) => `<button type="button" class="cap-tile" data-tile="${k}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>`,
    onMount: el => {
      const inp = el.querySelector('#cap-in'), read = el.querySelector('[data-read]'), go = el.querySelector('[data-save]');
      let cur = null;
      inp.addEventListener('input', () => {
        cur = interpret(inp.value);
        go.disabled = !cur;
        read.innerHTML = cur ? `${icon(cur.icon)}<span>${esc(cur.label)}</span>` : inp.value.trim() ? '<span class="muted">Keep typing…</span>' : '<span class="muted">Type a weight, a cost, miles, a meal with calories, “called Sam”, or a to-do.</span>';
      });
      el.querySelector('[data-cap-form]').addEventListener('submit', e => { e.preventDefault(); if (!cur) return; s.close(); cur.save(); });
      el.querySelector('[data-ask]')?.addEventListener('click', () => { const v = inp.value.trim(); s.close(); openChat(v); });
      el.querySelector('.cap-grid').addEventListener('click', e => { const t = e.target.closest('[data-tile]'); if (t) { s.close(); setTimeout(() => TILE[t.dataset.tile](), 60); } });
    },
  });
};

const TILE = {
  weight: () => weightSheet(),
  food: () => foodSheet(),
  steps: () => stepsSheet(),
  estimate: () => acts['est-new'](),
  todo: () => numberless(),
  expense: () => acts['exp-new']({ dataset: {} }),
  miles: () => acts['exp-new']({ dataset: { kind: 'mileage' } }),
  hours: () => acts['time-new']({ dataset: {} }),
  contact: () => contactSheet(),
  job: () => acts['job-new']({ dataset: {} }),
  invoice: () => acts['inv-new'](),
  bill: () => acts['bill-new']({ dataset: {} }),
  checkin: () => openCheckin(dueCheckins()[0] || (new Date().getHours() < 14 ? 'morning' : 'evening')),
};

function numberSheet(title, name, val, onSave, hint = '') {
  const s = sheet({
    title,
    body: `<form class="form" data-num>${field(title, numInput(name, val, 'autofocus'), hint)}<div class="row-actions"><span class="grow"></span><button type="submit" class="btn primary">Save</button></div></form>`,
    onMount: el => el.querySelector('[data-num]').addEventListener('submit', e => { e.preventDefault(); const v = num(el.querySelector(`[name=${name}]`).value); if (!v) return toast('Enter a number.'); s.close(); onSave(v); }),
  });
}
export function stepsSheet() {
  numberSheet('Steps today', 'steps', num((S.steps || {})[today()]) || '', v => { S.steps = { ...(S.steps || {}), [today()]: Math.round(v) }; commit(); toast(`${Math.round(v).toLocaleString()} steps logged`); }, 'From your phone or watch step count.');
}
export function weightSheet() {
  const last = [...S.body].filter(b => num(b.weight)).sort((a, b) => a.date.localeCompare(b.date)).pop();
  numberSheet(`Weight (${U()})`, 'weight', S.body.find(b => b.date === today())?.weight || '', v => logWeight(v), last ? `Last: ${last.weight} ${U()}. Weigh in after waking, before eating.` : 'Weigh in after waking, before eating.');
}
function numberless() {
  const s = sheet({
    title: 'To-do',
    body: `<form class="form" data-todo><input id="todo-in" class="cap-in" autofocus placeholder="Call Sam tomorrow 9am #work" autocomplete="off"><p class="cap-read" data-read></p><div class="row-actions"><span class="grow"></span><button type="submit" class="btn primary">Add</button></div></form>`,
    onMount: el => {
      const inp = el.querySelector('#todo-in');
      inp.addEventListener('input', () => { const p = parseTask(inp.value, cats().map(c => c[0])); const b = describe(p, catLabel); el.querySelector('[data-read]').textContent = p.title ? `${p.title}${b.length ? ' · ' + b.join(' · ') : ''}` : ''; });
      el.querySelector('[data-todo]').addEventListener('submit', e => { e.preventDefault(); if (addTask(inp.value, { defaultDue: today() })) s.close(); });
    },
  });
}
export function foodSheet() {
  const favs = fit.favs();
  const s = sheet({
    title: 'Log food',
    body: `${canSeeImages() ? `<button type="button" class="snap" data-snap>${icon('camera')}<span><b>Snap your meal</b><small>Claude estimates calories and protein from a photo</small></span></button><input type="file" accept="image/*" capture="environment" data-photo hidden>` : ''}
      <div class="chips">${favs.map((f, i) => `<button type="button" class="chip" data-fav="${i}">${esc(f.name)} <small>${f.kcal} · ${f.p}g</small></button>`).join('')}</div>
      <form class="form" data-food><div class="grid3">${field('Food', input('fname', '', 'text', 'placeholder="Chicken and rice"'))}${field('Calories', numInput('fkcal', ''))}${field('Protein (g)', numInput('fp', ''))}</div>
      <div class="row-actions"><span class="muted small grow">Saved foods become one-tap buttons.</span><button type="submit" class="btn primary">Add</button></div></form>`,
    onMount: el => {
      el.addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (!b) return; const f = favs[+b.dataset.fav]; fit.addFood([f]); commit(); toast(`Added ${f.name}`); b.classList.add('on'); });
      const photo = el.querySelector('[data-photo]');
      el.querySelector('[data-snap]')?.addEventListener('click', () => photo.click());
      photo?.addEventListener('change', () => { const file = photo.files?.[0]; if (file) { s.close(); mealPhoto(file); } });
      el.querySelector('[data-food]').addEventListener('submit', e => {
        e.preventDefault();
        const name = el.querySelector('[name=fname]').value.trim(), kcal = num(el.querySelector('[name=fkcal]').value), p = num(el.querySelector('[name=fp]').value);
        if (!name || !kcal) return toast('Add a name and calories.');
        fit.addFood([{ name, kcal, p }]);
        S.foods = [{ name, kcal, p, c: 0, f: 0 }, ...(S.foods || []).filter(x => x.name !== name)].slice(0, 20);
        commit(); s.close(); toast(`Logged ${name}`);
      });
    },
  });
}
// Meal photo: Claude names each food, estimates portions, and you confirm or fix the list before it's logged.
function mealPhoto(file) {
  const url = URL.createObjectURL(file);
  let items = [], ctl = null;
  const s = sheet({
    title: 'Your meal',
    onClose: () => { ctl?.abort(); URL.revokeObjectURL(url); },
    body: `<div class="meal-photo"><img src="${url}" alt="Your meal"></div>
      <div class="field"><label class="lbl" for="meal-note">Anything the photo doesn't show? (optional)</label><input id="meal-note" placeholder="About 8 oz chicken, cooked in butter" autocomplete="off"></div>
      <div data-out><button type="button" class="btn primary lg block" data-go>${icon('bolt')} Estimate</button></div>`,
    onMount: el => {
      const out = el.querySelector('[data-out]');
      const draw = () => {
        const tk = sum(items, i => num(i.kcal)), tp = sum(items, i => num(i.p));
        out.innerHTML = items.length ? `<div class="meal-items">${items.map((it, k) => `<div class="meal-item"><input value="${esc(it.name)}" data-k="${k}" data-f="name" aria-label="Food">
            <label><input value="${esc(it.kcal)}" data-k="${k}" data-f="kcal" inputmode="numeric" aria-label="Calories"><small>kcal</small></label>
            <label><input value="${esc(it.p)}" data-k="${k}" data-f="p" inputmode="numeric" aria-label="Protein grams"><small>g P</small></label>
            <button type="button" class="icon-btn sm" data-rm="${k}" aria-label="Remove">${icon('x')}</button></div>`).join('')}</div>
          <p class="muted small">Estimates from a photo can be off by 20% or more. Fix anything that looks wrong.</p>
          <button type="button" class="btn primary lg block" data-log>${icon('check')} Log ${tk.toLocaleString()} kcal · ${tp} g protein</button>` : '<p class="muted">No foods left. Close and log it by hand.</p>';
      };
      out.addEventListener('input', e => { const i = e.target.dataset; if (i.k !== undefined) { items[+i.k][i.f] = i.f === 'name' ? e.target.value : num(e.target.value); const b = out.querySelector('[data-log]'); if (b) b.innerHTML = `${icon('check')} Log ${sum(items, x => num(x.kcal)).toLocaleString()} kcal · ${sum(items, x => num(x.p))} g protein`; } });
      out.addEventListener('click', async e => {
        if (e.target.closest('[data-rm]')) { items.splice(+e.target.closest('[data-rm]').dataset.rm, 1); draw(); return; }
        if (e.target.closest('[data-log]')) { fit.addFood(items.map(i => ({ ...i, est: true }))); commit(); s.close(); toast(`Logged ${items.length} item${items.length === 1 ? '' : 's'}: ${sum(items, i => num(i.kcal)).toLocaleString()} kcal`); return; }
        if (!e.target.closest('[data-go]')) return;
        const sample = claudeSample();
        if (!sample) return toast('Meal photos need Daybook open inside Claude.');
        out.innerHTML = `<div class="thinking-row"><span class="spin"></span>Looking at your meal…</div>`;
        ctl = new AbortController();
        try {
          const note = el.querySelector('#meal-note').value.trim();
          const { text } = await sample(`You estimate nutrition from a photo of a meal. List each separate food you can see with a realistic portion for what is on the plate, as typically prepared in the US.${note ? ` The person adds: "${note}".` : ''} Reply with only a JSON array, one object per food: {"name": string (short, with the portion, e.g. "Grilled chicken, 6 oz"), "kcal": number, "p": protein grams, "c": carb grams, "f": fat grams}. If there is no food in the photo, reply [].`, { images: [file], modelTier: 'default', cache: false, signal: ctl.signal });
          const got = extractJSON(text);
          items = (Array.isArray(got) ? got : []).filter(x => x && x.name && num(x.kcal) > 0).map(x => ({ name: String(x.name).slice(0, 60), kcal: Math.round(num(x.kcal)), p: Math.round(num(x.p)), c: Math.round(num(x.c)), f: Math.round(num(x.f)) }));
          if (!items.length) { out.innerHTML = '<p class="callout">Couldn\'t find food in that photo. Try again closer, or log it by hand.</p>'; return; }
          draw();
        } catch (err) {
          if (err?.code === 'cancelled') return;
          out.innerHTML = `<p class="callout">${err?.code === 'not_granted' ? 'Claude isn\'t allowed for this page yet. Allow it in the page\'s Permissions menu.' : err?.code === 'images_unavailable' ? 'This view can\'t send photos to Claude.' : err?.code === 'rate_limited' ? 'Usage limit reached. Try again in a few minutes.' : 'Couldn\'t read that photo. Try again or log it by hand.'}</p><button type="button" class="btn block" data-go>Try again</button>`;
        }
      });
    },
  });
}

function contactSheet() {
  const list = people();
  if (!list.length) return acts['person-new']?.();
  sheet({
    title: 'Who did you follow up with?',
    body: `<div class="list panel">${list.map(p => `<button type="button" class="row" data-act="person-log" data-id="${p.id}"><span class="avatar">${esc(p.name[0])}</span><span class="row-main"><span class="row-title">${esc(p.name)}</span></span>${icon('chevR')}</button>`).join('')}</div>`,
  });
}
