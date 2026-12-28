// Weekly recap: one card for the whole week across work, training, body and life, with the week's best moment and
// one thing to aim at next. Shows on Today at the end of the week and the start of the next; any week from You.
import { esc, num, sum, acts, icon, sheet, today, addDays, weekStart, fmtDate, money, copyText } from './util.js';
import { S } from './store.js';
import { invTotal, entryMs } from './work.js';
import { workoutPlannedOn } from './gym.js';
import * as fit from './fitness.js';
import * as habits from './habits.js';
import { estimates, estTotal } from './estimates.js';

const inWeek = (d, ws) => d >= ws && d <= addDays(ws, 6);
const isoOfTs = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function weekData(ws) {
  const days = Array.from({ length: 7 }, (_, k) => addDays(ws, k)).filter(d => d <= today());
  const wk = S.workouts.filter(w => inWeek(w.date, ws));
  const planned = days.filter(d => workoutPlannedOn(d)).length;
  const prs = sum(wk, w => sum(w.items, it => it.sets.filter(s => s.pr).length));
  const sets = sum(wk, w => sum(w.items, it => it.sets.length));
  const weights = [...S.body].filter(b => num(b.weight) && inWeek(b.date, ws)).sort((a, b) => a.date.localeCompare(b.date));
  const tg = fit.targets();
  const ate = days.map(d => fit.intake(d)).filter(x => x.n);
  const proteinDays = tg ? ate.filter(x => x.p >= tg.p * 0.9).length : 0;
  const paid = S.invoices.filter(i => i.status === 'paid' && inWeek(i.paidDate || '', ws));
  const billed = S.invoices.filter(i => i.status !== 'draft' && inWeek(i.date, ws));
  const hoursMs = sum(S.time.filter(t => t.end && inWeek(isoOfTs(t.start), ws)), entryMs);
  const ests = estimates().filter(e => inWeek(e.sentDate || '', ws) || inWeek(e.decidedDate || '', ws));
  const won = estimates().filter(e => e.status === 'approved' && inWeek(e.decidedDate || '', ws));
  const todos = S.tasks.filter(t => t.done && t.doneAt && inWeek(isoOfTs(t.doneAt), ws)).length;
  const contacts = sum(S.people || [], p => (p.log || []).filter(l => inWeek(l.date, ws)).length);
  const hs = habits.active();
  let hDue = 0, hDone = 0;
  for (const d of days) for (const h of hs) if (habits.scheduledOn(h, d)) { hDue++; if (habits.isDone(h, d)) hDone++; }
  const checkins = S.checkins.filter(c => inWeek(c.date, ws)).length;
  return {
    ws, days: days.length, workouts: wk.length, planned, prs, sets,
    weightFrom: weights[0] ? num(weights[0].weight) : null, weightTo: weights.length ? num(weights[weights.length - 1].weight) : null, weighIns: weights.length,
    foodDays: ate.length, avgKcal: ate.length ? Math.round(sum(ate, x => x.kcal) / ate.length) : 0, kcalTarget: tg?.kcal || 0, proteinDays,
    collected: sum(paid, invTotal), invoiced: sum(billed, invTotal), hours: hoursMs / 36e5, estimatesSent: ests.filter(e => inWeek(e.sentDate || '', ws)).length, won: sum(won, estTotal),
    todos, contacts, habitPct: hDue ? Math.round(hDone / hDue * 100) : null, checkins,
  };
}

// The week's highlight and one thing to aim at, picked from what actually happened.
function story(r) {
  const wins = [];
  if (r.prs) wins.push(`${r.prs} personal record${r.prs > 1 ? 's' : ''} in the gym`);
  if (r.won) wins.push(`${money(r.won)} in approved estimates`);
  if (r.collected) wins.push(`${money(r.collected)} collected`);
  if (r.planned && r.workouts >= r.planned) wins.push(`every planned workout done (${r.workouts})`);
  if (r.weightFrom && r.weightTo && r.weightTo < r.weightFrom) wins.push(`down ${Math.round((r.weightFrom - r.weightTo) * 10) / 10} ${S.settings.units}`);
  if (r.habitPct >= 80) wins.push(`habits at ${r.habitPct}%`);
  const aims = [];
  if (r.planned && r.workouts < r.planned) aims.push(`Train ${r.planned} times: put the workouts on your calendar the night before.`);
  if (fit.cut() && r.weighIns < 3) aims.push('Weigh in at least 4 mornings so the coach can steer your calories.');
  if (fit.cut() && r.foodDays < 4) aims.push('Log food on 5 days, even roughly. The + button takes "chicken and rice 650 cal".');
  if ((S.people || []).some(p => p.next && p.next < today()) && r.contacts < 2) aims.push('Clear your follow-ups: one call or text a day.');
  if (S.invoices.some(i => i.status === 'sent' && i.due < today())) aims.push('Chase the overdue invoice early in the week.');
  if (r.habitPct !== null && r.habitPct < 50) aims.push('Pick one habit and never miss it twice.');
  return { win: wins[0] ? `Best: ${wins.slice(0, 2).join(' and ')}.` : r.workouts || r.todos || r.collected ? 'A steady week.' : 'A fresh week to build on.', aim: aims[0] || 'Keep the same rhythm next week.' };
}

const tile = (label, value, sub = '') => `<div><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
function recapBody(r) {
  const st = story(r);
  const wt = r.weightFrom && r.weightTo ? (r.weighIns > 1 ? `${r.weightFrom} → ${r.weightTo}` : `${r.weightTo}`) : '—';
  return `<div class="recap-hero"><span class="hero-eyebrow">${esc(fmtDate(r.ws, { month: 'short', day: 'numeric' }))} – ${esc(fmtDate(addDays(r.ws, 6), { month: 'short', day: 'numeric' }))}</span>
      <p class="recap-win">${esc(st.win)}</p><p class="recap-aim">${icon('flag')} <span><b>Next week:</b> ${esc(st.aim)}</span></p></div>
    <h4 class="sub-h">Training and body</h4>
    <div class="stats three">${tile('Workouts', `${r.workouts}${r.planned ? `<small> / ${r.planned}</small>` : ''}`, `${r.sets} sets${r.prs ? ` · ${r.prs} PR` : ''}`)}${tile(`Weight (${esc(S.settings.units)})`, wt, `${r.weighIns} weigh-in${r.weighIns === 1 ? '' : 's'}`)}${tile('Food', r.foodDays ? `${r.avgKcal.toLocaleString()}` : '—', r.foodDays ? `avg kcal · ${r.foodDays} days${r.kcalTarget ? ` · goal ${r.kcalTarget.toLocaleString()}` : ''}` : 'not logged')}</div>
    <h4 class="sub-h">Work</h4>
    <div class="stats three">${tile('Collected', money(r.collected))}${tile('Invoiced', money(r.invoiced))}${tile('Estimates', r.won ? money(r.won) : String(r.estimatesSent), r.won ? 'won' : 'sent')}</div>
    <h4 class="sub-h">Life</h4>
    <div class="stats three">${tile('To-dos done', r.todos)}${tile('Follow-ups', r.contacts)}${tile('Habits', r.habitPct === null ? '—' : r.habitPct + '%', `${r.checkins} check-in${r.checkins === 1 ? '' : 's'}`)}</div>`;
}
const recapText = r => { const st = story(r); return [`My week (${fmtDate(r.ws, { month: 'short', day: 'numeric' })})`, st.win, `Workouts ${r.workouts}${r.planned ? '/' + r.planned : ''}, ${r.sets} sets${r.prs ? `, ${r.prs} PRs` : ''}`, r.weightTo ? `Weight ${r.weightFrom !== r.weightTo ? `${r.weightFrom} → ` : ''}${r.weightTo}` : '', `Collected ${money(r.collected)}, invoiced ${money(r.invoiced)}`, `To-dos ${r.todos}, follow-ups ${r.contacts}`, `Next week: ${st.aim}`].filter(Boolean).join('\n'); };

export function openRecap(ws = recapWeek()) {
  let cur = ws;
  const s = sheet({
    title: 'Your week',
    render: () => `<div class="recap-nav"><button type="button" class="icon-btn" data-wk="-7" aria-label="Previous week">${icon('chevL')}</button><b>${cur === weekStart(today()) ? 'This week so far' : `Week of ${esc(fmtDate(cur, { month: 'long', day: 'numeric' }))}`}</b><button type="button" class="icon-btn" data-wk="7" aria-label="Next week"${cur >= weekStart(today()) ? ' disabled' : ''}>${icon('chevR')}</button></div>
      ${recapBody(weekData(cur))}
      <div class="row-actions"><button type="button" class="btn ghost" data-copy>${icon('copy')} Copy</button><span class="grow"></span><button type="button" class="btn primary" data-close>Done</button></div>`,
  });
  s.wrap.addEventListener('click', e => {
    const b = e.target.closest('[data-wk]');
    if (b) { cur = addDays(cur, +b.dataset.wk); s.el.innerHTML = s.render(); return; }
    if (e.target.closest('[data-copy]')) copyText(recapText(weekData(cur)), 'Recap copied');
  });
}
acts.recap = () => openRecap();

// Sunday shows this week; Monday and Tuesday look back at last week.
export const recapWeek = () => { const d = new Date().getDay(); return d >= 1 && d <= 2 ? addDays(weekStart(today()), -7) : weekStart(today()); };
export function todayCard() {
  const d = new Date().getDay();
  if (![0, 1, 2].includes(d)) return '';
  const r = weekData(recapWeek());
  const st = story(r);
  return `<button type="button" class="recap-card" data-act="recap"><span class="hero-eyebrow">${d === 0 ? 'Your week' : 'Last week'}</span><strong>${esc(st.win)}</strong><span class="muted">${r.workouts} workout${r.workouts === 1 ? '' : 's'} · ${money(r.collected)} collected · ${r.todos} to-dos done</span>${icon('chevR', 'chev')}</button>`;
}
