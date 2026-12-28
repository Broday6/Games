// App shell: tab routing, header, render loop, live clocks, service worker.
import { $, $$, acts, bus, icon, refreshSheets, clock, uid, today as todayISO, addDays, parseDate, toast } from './util.js';
import { S, load, save, replaceState, fresh } from './store.js';
import { firstOn } from './tasks.js';
import * as today from './today.js';
import * as work from './work.js';
import * as gym from './gym.js';
import * as you from './you.js';
import * as more from './more.js';
import './checkin.js';
import './capture.js';
import './estimates.js';
import { startSync, status as syncStatus } from './sync.js';
import { startAssistant, available as askAvailable } from './assistant.js';
import { applyTheme, watchMode } from './theme.js';
import { runAutopay } from './bills.js';

const TABS = [
  ['today', 'Today', today, 'today'],
  ['work', 'Work', work, 'work'],
  ['gym', 'Train', gym, 'gym'],
  ['you', 'You', you, 'user'],
];
const MOD = Object.fromEntries(TABS.map(t => [t[0], t]));
// Old links (#life, #more, #fitness) land on their new homes.
const ALIAS = { life: 'you', more: 'you', fitness: 'gym', train: 'gym' };
const current = () => { const h = location.hash.slice(1); return MOD[h] ? h : MOD[ALIAS[h]] ? ALIAS[h] : 'today'; };

function render() {
  applyTheme();
  // An abandoned workout with nothing logged is cleared quietly instead of nagging.
  if (gym.staleActive() && !S.active.items.some(it => it.sets.some(x => x.done))) { S.active = null; save({ quiet: true }); }
  const tab = current();
  const [, label, mod] = MOD[tab];
  const main = $('#main');
  document.body.classList.toggle('focus-mode', tab === 'gym' && gym.focusMode());
  $('#page-title').textContent = tab === 'today' ? today.title() : label;
  $('#page-eyebrow').textContent = tab === 'today' ? today.greeting() : '';
  const banner = S.sample ? `<div class="banner">Sample data. Nothing here is real. <button type="button" class="link" data-act="clear-sample">Clear and start fresh</button></div>`
    : syncStatus.state !== 'on' && more.backupDue() && tab === 'today' ? `<div class="banner">It has been a while since your last backup. <button type="button" class="link" data-act="go-backup">Back up now</button></div>` : '';
  main.innerHTML = banner + mod.view();
  $$('#nav [data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  $('#nav [data-tab=gym]').classList.toggle('live', !!S.active);
  $('#nav [data-tab=work]').classList.toggle('live', !!S.timer);
  const ask = $('#ask-btn');
  if (ask) { ask.hidden = !askAvailable(); ask.innerHTML = `${icon('bolt')}<span>Ask</span>`; ask.setAttribute('aria-label', 'Ask Claude'); }
  document.body.classList.toggle('synced', syncStatus.state === 'on');
  mod.after?.();
  gym.tickRest();
  tick();
  refreshSheets();
}
bus.render = render;

let lastTab = null;
window.addEventListener('hashchange', () => {
  const t = current();
  render();
  if (t !== lastTab) { const m = $('#main'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); }
  if (t !== lastTab) window.scrollTo(0, 0);
  lastTab = t;
});

function tick() {
  const now = Date.now();
  $$('[data-since]').forEach(el => { el.textContent = clock(now - +el.dataset.since); });
  gym.tickRest();
}

// A starter pack (window.DAYBOOK_PACK, set by the page that loads Daybook) adds a person's own routines and to-dos
// once per device. Sample data is cleared first; anything already entered is kept.
function applyPack(pack) {
  if (!pack?.id) return;
  let done = [];
  try { done = JSON.parse(localStorage.getItem('daybook.packs') || '[]'); } catch { /* storage blocked */ }
  if (done.includes(pack.id)) return;
  if (S.sample || !S.welcomed) { const ui = S.ui; replaceState(fresh()); S.ui = { ...ui, lastJob: '' }; }
  S.welcomed = true;
  const t = todayISO();
  const workday = () => { let d = t; while ([0, 6].includes(parseDate(d).getDay())) d = addDays(d, 1); return d; };
  const due = x => x.repeat === 'days' ? firstOn(x.repeatDays, t) : x.due === 'today' ? t : x.due === 'workday' ? workday() : x.due || '';
  for (const e of pack.events || []) S.events.push({ id: uid(), date: t, jobId: '', notes: '', done: false, doneDates: [], skip: [], until: '', ...e });
  for (const x of pack.tasks || []) S.tasks.push({ id: uid(), cat: 'personal', jobId: '', notes: '', focus: '', repeat: '', repeatDays: [], done: false, ...x, due: due(x) });
  save();
  try { localStorage.setItem('daybook.packs', JSON.stringify([...done, pack.id])); } catch { /* storage blocked */ }
  setTimeout(() => toast(`Added your ${(pack.events || []).length + (pack.tasks || []).length} items`), 300);
}

function boot() {
  load();
  applyTheme();
  watchMode();
  applyPack(window.DAYBOOK_PACK);
  const tabLink = ([id, label, , ic]) => `<a href="#${id}" data-tab="${id}">${icon(ic)}<span>${label}</span></a>`;
  $('#nav').innerHTML = `${TABS.slice(0, 2).map(tabLink).join('')}<button type="button" class="nav-add" data-act="capture" aria-label="Add or log something">${icon('plus')}</button>${TABS.slice(2).map(tabLink).join('')}`;
  // Tapping the tab you are already on goes back to its main screen.
  $('#nav').addEventListener('click', e => {
    const a = e.target.closest('[data-tab]');
    if (!a) return;
    // Every tab opens on its main screen.
    if (a.dataset.tab === 'you') { S.ui.lifeSec = ''; S.ui.moreTab = ''; }
    if (a.dataset.tab === 'work') S.ui.workTab = '';
    if (a.dataset.tab === 'gym') S.ui.gymTab = '';
    if (a.dataset.tab !== current()) return;
    e.preventDefault();
    render(); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  lastTab = current();
  render();
  setInterval(tick, 500);
  startSync();
  startAssistant();
  // Autopay bills log themselves once their date passes (after sync has had a moment to load).
  setTimeout(() => { const n = runAutopay(); if (n) { save(); render(); toast(`Logged ${n} autopay bill${n > 1 ? 's' : ''}`); } }, 2500);
  // Re-render on return so "today", timers and overdue states are fresh after the phone sleeps.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); else save(); });
  window.addEventListener('pagehide', save);
  if ('serviceWorker' in navigator && window.top === window && /^https:|^http:\/\/localhost/.test(location.href)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
}
acts.noop = () => {};
// A light tap under the thumb for the actions you do most (Android; ignored where unsupported).
document.addEventListener('click', e => {
  if (e.target.closest('.tick:not(.on), .fx-step, [data-act=fx-log], .nav-add, .cap-tile, .act-btn, .chip[data-fav], .habit-chip')) { try { navigator.vibrate?.(8); } catch { /* unsupported */ } }
}, true);
acts['go-backup'] = () => { S.ui.lifeSec = ''; S.ui.moreTab = 'data'; location.hash = 'you'; };
boot();
