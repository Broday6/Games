// Today: one thing up next, then the day's short list, then a glance at the body numbers.
// Everything else lives one tap away (the + button, Work, Train, You), so this screen stays short.
import { esc, num, acts, icon, today, addDays, fmtDate, fmtTime, relDay, daysBetween, sum } from './util.js';
import { S, commit, replaceState, fresh, set } from './store.js';
import { sampleData } from './seed.js';
import { timerCard, eventRow, eventsOn, openWork } from './work.js';
import { nextTemplate, workoutPlannedOn, staleActive, lastWorkout } from './gym.js';
import { taskRow, dueTasks, timedToday } from './life.js';
import { habitChips } from './habits.js';
import { dueCheckins, streak } from './checkin.js';
import { isFocus } from './tasks.js';
import { dueToday as followups, personRow } from './people.js';
import * as bills from './bills.js';
import * as fit from './fitness.js';
import { weightSheet, foodSheet, stepsSheet } from './capture.js';
import { todayCard as recapCard } from './recap.js';

function welcome() {
  return `<section class="welcome">
    <h2>Your work, training and day in one place</h2>
    <p>See what's next, log anything with the + button, and let the rest stay out of your way.</p>
    <div class="row-actions wrap"><button type="button" class="btn primary" data-act="sample">Look around with sample data</button><button type="button" class="btn" data-act="start-fresh">Start with my own</button></div>
  </section>`;
}
acts.sample = () => { sampleData(S); commit(); };
acts['start-fresh'] = () => { S.welcomed = true; commit(); };
acts['clear-sample'] = () => { const ui = S.ui; replaceState(fresh()); S.welcomed = true; S.ui = { ...ui, lastJob: '' }; commit(); };
acts['go-fuel'] = () => foodSheet();
acts['go-life'] = el => { S.ui.lifeSec = el.dataset.v; S.ui.moreTab = ''; if (location.hash === '#you') commit(); else location.hash = 'you'; };
acts['go-work'] = el => { openWork(el.dataset.v); location.hash = 'work'; };
acts['cap-weight'] = () => weightSheet();
acts['cap-food'] = () => foodSheet();
acts['cap-steps'] = () => stepsSheet();

const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const addMin = (hm, m) => { const [h, mm] = hm.split(':').map(Number); const t = Math.min(23 * 60 + 59, h * 60 + mm + m); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

// The single most useful thing to do now.
function upNext() {
  const t = today(), now = nowHM();
  if (S.active && !staleActive()) {
    const n = sum(S.active.items, it => it.sets.filter(s => s.done).length);
    return { tone: 'live', eyebrow: 'Workout in progress', title: S.active.name, sub: `<span data-since="${S.active.start}">0:00</span> · ${n} set${n === 1 ? '' : 's'} logged`, actions: '<a class="btn primary lg" href="#gym">Resume</a>' };
  }
  if (staleActive()) {
    return { tone: 'warn', eyebrow: 'Unfinished workout', title: `${S.active.name} from ${fmtDate(S.active.date, { weekday: 'long', month: 'short', day: 'numeric' })}`, sub: 'Save the sets you logged, or clear it to start fresh.',
      actions: `<button type="button" class="btn primary" data-act="wo-finish">Save it</button><button type="button" class="btn" data-act="wo-discard">Clear it</button>` };
  }
  const plan = workoutPlannedOn(t);
  const trained = S.workouts.some(w => w.date === t);
  const tpl = nextTemplate();
  if (plan && !trained && (!plan.start || now <= addMin(plan.end || plan.start, 90))) {
    const last = lastWorkout();
    return { tone: 'go', eyebrow: `Workout${plan.start ? ' · ' + fmtTime(plan.start) : ' today'}`, title: tpl ? tpl.name : 'Workout',
      sub: tpl ? tpl.items.slice(0, 4).map(i => S.exercises.find(e => e.id === i.exId)?.name).filter(Boolean).join(' · ') + (tpl.items.length > 4 ? ` +${tpl.items.length - 4}` : '') : last ? `Last: ${last.name}, ${relDay(last.date).toLowerCase()}` : '',
      actions: `<button type="button" class="btn primary lg" data-act="wo-next">${icon('play')} Start workout</button>` };
  }
  const ci = dueCheckins();
  const st = streak();
  if (ci.includes('morning')) return { tone: 'calm', eyebrow: `Morning check-in${st > 1 ? ` · ${st}-day streak` : ''}`, title: 'How did you sleep?', sub: 'Thirty seconds: sleep, energy, and the one thing that matters today.', actions: '<button type="button" class="btn primary lg" data-act="checkin" data-kind="morning">Check in</button>' };
  const evs = eventsOn(t).filter(e => !e.done && e.start && !e.gym);
  const nowOn = evs.find(e => e.start <= now && e.end && now < e.end);
  if (nowOn) return { tone: 'calm', eyebrow: `Now · until ${fmtTime(nowOn.end)}`, title: nowOn.title || 'Appointment', sub: '', actions: '' };
  const next = [...evs.filter(e => e.start >= now).map(e => ({ time: e.start, title: e.title || 'Appointment' })),
    ...timedToday().filter(x => x.time >= now).map(x => ({ time: x.time, title: x.title }))].sort((a, b) => a.time.localeCompare(b.time))[0];
  const nextCard = next && { tone: 'calm', eyebrow: `Next · ${fmtTime(next.time)}`, title: next.title, sub: `In ${untilText(now, next.time)}`, actions: '' };
  // Something starting within two hours beats a review that can wait.
  if (nextCard && next.time <= addMin(now, 120)) return nextCard;
  if (ci.includes('weekly')) return { tone: 'calm', eyebrow: 'Weekly review', title: 'Look back, then set next week', sub: 'Five minutes on what worked and the one priority for next week.', actions: '<button type="button" class="btn primary lg" data-act="checkin" data-kind="weekly">Start review</button>' };
  if (nextCard) return nextCard;
  if (ci.includes('evening')) return { tone: 'calm', eyebrow: `Evening check-in${st > 1 ? ` · ${st}-day streak` : ''}`, title: 'How did today go?', sub: 'Mood, wins, and what carries over to tomorrow.', actions: '<button type="button" class="btn primary lg" data-act="checkin" data-kind="evening">Check in</button>' };
  const tm = eventsOn(addDays(t, 1));
  return { tone: 'calm', eyebrow: 'All clear', title: 'Nothing else on the clock today', sub: tm.length ? `Tomorrow: ${tm.slice(0, 3).map(e => `${e.title || 'Appointment'}${e.start ? ' ' + fmtTime(e.start) : ''}`).join(', ')}` : 'Tomorrow is open.', actions: '' };
}
const untilText = (a, b) => { const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); const d = h2 * 60 + m2 - (h1 * 60 + m1); return d >= 60 ? `${Math.floor(d / 60)} h ${d % 60 ? (d % 60) + ' min' : ''}`.trim() : `${d} min`; };

function hero() {
  const h = upNext();
  return `<section class="hero ${h.tone}"><span class="hero-eyebrow">${esc(h.eyebrow)}</span><h2 class="hero-title">${esc(h.title)}</h2>${h.sub ? `<p class="hero-sub">${h.sub}</p>` : ''}${h.actions ? `<div class="hero-actions">${h.actions}</div>` : ''}</section>`;
}

function agenda() {
  const t = today();
  // While the workout is the thing up next (or under way), it isn't repeated in the schedule.
  const workoutUp = !!S.active || (!!workoutPlannedOn(t) && !S.workouts.some(w => w.date === t));
  const timed = [...eventsOn(t).filter(e => !(e.gym && workoutUp)).map(e => [e.start || '99:99', eventRow(e)]), ...timedToday().map(x => [x.time, taskRow(x)])].sort((a, b) => a[0].localeCompare(b[0]));
  const todo = dueTasks().filter(x => !(x.due === t && x.time));
  const focus = S.tasks.filter(x => !x.done && isFocus(x) && !todo.includes(x));
  const ppl = followups();
  const shownPpl = ppl.slice(0, 3);
  const due = bills.dueSoon();
  const rows = [...focus, ...todo].map(x => taskRow(x)).concat(shownPpl.map(p => personRow(p, { quick: true })), due.map(bills.billRow));
  const more = ppl.length - shownPpl.length;
  const someday = S.tasks.filter(x => !x.done && !x.due).length;
  return `${timed.length ? `<section class="group"><header class="group-head"><h3>Schedule</h3><button type="button" class="icon-btn sm" data-act="ev-new" data-date="${t}" aria-label="Add to schedule">${icon('plus')}</button></header><div class="list panel">${timed.map(i => i[1]).join('')}</div></section>` : ''}
    <section class="group"><header class="group-head"><h3>To do</h3>${someday ? `<button type="button" class="btn ghost sm" data-act="go-life" data-v="todo">${someday} someday</button>` : ''}</header>
      ${rows.length ? `<div class="list panel">${rows.join('')}${more > 0 ? `<button type="button" class="row more-row" data-act="go-life" data-v="people"><span class="row-main"><span class="row-title">${more} more to follow up with</span></span>${icon('chevR')}</button>` : ''}</div>` : '<p class="quiet">Nothing due. Tap + to add something.</p>'}
    </section>`;
}

function bodyStrip() {
  const t = today();
  const last = [...S.body].filter(b => num(b.weight)).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const tg = fit.targets(), x = fit.intake(t);
  const steps = fit.stepsOn(t), goal = tg?.steps || num(S.cut?.steps) || 0;
  const wSub = !last ? 'Not logged yet' : last.date === t ? 'Today' : `${relDay(last.date)}`;
  const tile = (act, label, value, sub, pct, warn) => `<button type="button" class="stat-tile${warn ? ' warn' : ''}" data-act="${act}"><span class="st-label">${label}</span><strong class="st-value">${value}</strong><span class="st-sub">${sub}</span>${pct !== null ? `<i class="st-bar"><b style="width:${Math.round(Math.min(1, pct) * 100)}%"></b></i>` : ''}</button>`;
  return `<section class="stat-row" aria-label="Body">
    ${tile('cap-weight', 'Weight', last ? `${esc(last.weight)}<small> ${esc(set('units'))}</small>` : '—', esc(last?.date === t ? 'Logged today' : wSub), null, !last || daysBetween(last.date, t) > 3)}
    ${tile('cap-food', 'Food', tg ? `${Math.max(0, tg.kcal - x.kcal).toLocaleString()}<small> left</small>` : `${x.kcal.toLocaleString()}<small> kcal</small>`, tg ? `${x.p}/${tg.p}g protein` : `${x.p}g protein`, tg ? x.kcal / tg.kcal : null)}
    ${tile('cap-steps', 'Steps', steps ? steps.toLocaleString() : '—', goal ? `of ${goal.toLocaleString()}` : 'Tap to log', goal ? steps / goal : null)}
  </section>`;
}

export function view() {
  if (!S.welcomed) return welcome();
  const h = habitChips();
  return `${hero()}${S.timer ? timerCard() : ''}${recapCard()}${agenda()}${bodyStrip()}
    ${h ? `<section class="group"><header class="group-head"><h3>Habits</h3><button type="button" class="btn ghost sm" data-act="go-life" data-v="habits">All</button></header>${h}</section>` : ''}`;
}

export const greeting = () => { const h = new Date().getHours(); const n = String(S.settings.name || '').split(' ')[0]; return `${h < 5 ? 'Up early' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}${n ? ', ' + n : ''}`; };
export const title = () => fmtDate(today(), { weekday: 'long', month: 'long', day: 'numeric' });
