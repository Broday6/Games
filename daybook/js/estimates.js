// Estimates: quote a job before you do it. Line items, tax and a deposit; print, copy or email it; when the client
// says yes, one tap turns it into a job (fixed price = the estimate) and, if you ask for one, a deposit invoice.
import { $, $$, esc, uid, num, sum, round2, acts, icon, toast, sheet, formSheet, field, input, numInput, textarea, select,
  today, addDays, daysBetween, fmtDate, relDay, money, copyText, empty, pill } from './util.js';
import { S, commit, undoable, job, client, set } from './store.js';

export const estimates = () => S.estimates || (S.estimates = []);
export const estSubtotal = e => round2(sum(e.lines || [], l => num(l.qty) * num(l.rate)));
export const estTotal = e => round2(estSubtotal(e) * (1 + num(e.taxPct) / 100));
const deposit = e => round2(estTotal(e) * num(e.depositPct) / 100);
const who = e => client(e.clientId)?.name || e.clientName || 'No client';
const STATUS = { draft: ['Draft', 'muted'], sent: ['Sent', 'warn'], approved: ['Approved', 'good'], declined: ['Declined', 'muted'] };
export const waiting = () => estimates().filter(e => e.status === 'sent').sort((a, b) => (a.sentDate || a.date).localeCompare(b.sentDate || b.date));
// A sent estimate with no answer after 3 days is worth a nudge.
export const needsNudge = e => e.status === 'sent' && daysBetween(e.sentDate || e.date, today()) >= 3;
export const pipeline = () => sum(waiting(), estTotal);

export function estRow(e) {
  const [label, kind] = STATUS[e.status] || STATUS.draft;
  const sub = e.status === 'sent' ? `Sent ${relDay(e.sentDate || e.date).toLowerCase()}` : e.status === 'approved' ? `Approved ${relDay(e.decidedDate || e.date).toLowerCase()}` : fmtDate(e.date, { month: 'short', day: 'numeric' });
  return `<div class="row" data-act="est-open" data-id="${e.id}" role="button" tabindex="0">
    <div class="row-main"><div class="row-title">${esc(e.title || 'Estimate')} · ${esc(who(e))}</div><div class="row-sub">#${esc(e.no)} · ${esc(sub)}</div></div>
    <div class="row-end">${pill(label, kind)}<span class="row-num">${money(estTotal(e))}</span></div></div>`;
}

export function view() {
  const list = estimates();
  if (!list.length) return `${empty('No estimates yet', 'Quote a job with line items, tax and a deposit. When the client says yes, it becomes a job in one tap.', `<button type="button" class="btn primary" data-act="est-new">${icon('plus')} New estimate</button>`)}`;
  const groups = [['Waiting on the client', list.filter(e => e.status === 'sent')], ['Drafts', list.filter(e => e.status === 'draft')], ['Approved', list.filter(e => e.status === 'approved')], ['Declined', list.filter(e => e.status === 'declined')]].filter(g => g[1].length);
  const won = list.filter(e => e.status === 'approved'), decided = list.filter(e => ['approved', 'declined'].includes(e.status));
  return `<div class="stats three"><div><span>Out for approval</span><strong>${money(pipeline())}</strong></div><div><span>Won</span><strong>${money(sum(won, estTotal))}</strong></div><div><span>Win rate</span><strong>${decided.length ? Math.round(won.length / decided.length * 100) + '%' : '—'}</strong></div></div>
    <div class="row-actions"><span class="grow"></span><button type="button" class="btn primary sm" data-act="est-new">${icon('plus')} Estimate</button></div>
    ${groups.map(([l, g]) => `<section class="group"><header class="group-head"><h3>${l}</h3><span class="muted">${money(sum(g, estTotal))}</span></header><div class="list panel">${g.sort((a, b) => b.date.localeCompare(a.date)).map(estRow).join('')}</div></section>`).join('')}`;
}

export function estimateDoc(e) {
  const c = client(e.clientId), j = job(e.jobId), st = S.settings;
  const sub = estSubtotal(e), tax = sub * num(e.taxPct) / 100, dep = deposit(e);
  return `<article class="invoice-doc estimate-doc">
    <header class="inv-top"><div><h3>${esc(st.biz || st.name || 'Your business name')}</h3>
      <p>${[st.bizAddr, st.bizPhone, st.bizEmail].filter(Boolean).map(esc).join('<br>') || '<span class="muted">Add your business details in You → Settings → Invoices</span>'}</p></div>
      <div class="inv-meta"><h4>Estimate</h4><dl><dt>No.</dt><dd>${esc(e.no)}</dd><dt>Date</dt><dd>${esc(fmtDate(e.date, { month: 'short', day: 'numeric', year: 'numeric' }))}</dd><dt>Good until</dt><dd>${esc(fmtDate(e.valid, { month: 'short', day: 'numeric', year: 'numeric' }))}</dd></dl></div></header>
    <section class="inv-to"><span class="eyebrow">Prepared for</span><strong>${esc(c?.name || e.clientName || '')}</strong><p>${[c?.address || e.address, c?.email, c?.phone].filter(Boolean).map(esc).join('<br>')}</p>
      ${e.title ? `<p><b>${esc(e.title)}</b>${j?.address ? ', ' + esc(j.address) : ''}</p>` : ''}</section>
    <div class="table-wrap"><table><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead>
      <tbody>${e.lines.map(l => `<tr><td>${esc(l.desc)}</td><td class="n">${num(l.qty)}</td><td class="n">${money(num(l.rate))}</td><td class="n">${money(num(l.qty) * num(l.rate))}</td></tr>`).join('')}</tbody></table></div>
    <dl class="inv-totals"><dt>Subtotal</dt><dd>${money(sub)}</dd>${num(e.taxPct) ? `<dt>Tax ${num(e.taxPct)}%</dt><dd>${money(tax)}</dd>` : ''}
      <dt class="total">Estimate total</dt><dd class="total">${money(sub + tax)}</dd>${dep ? `<dt>Deposit to start (${num(e.depositPct)}%)</dt><dd>${money(dep)}</dd>` : ''}</dl>
    ${e.notes ? `<p class="inv-notes">${esc(e.notes)}</p>` : ''}
    <div class="sign-line"><span>Accepted by</span><i></i><span>Date</span><i></i></div>
  </article>`;
}
export function estimateText(e) {
  const st = S.settings;
  return [`ESTIMATE #${e.no} from ${st.biz || st.name || ''}`.trim(), e.title ? `For: ${e.title}` : '', `Prepared for: ${who(e)}`, `Good until: ${fmtDate(e.valid, { month: 'long', day: 'numeric', year: 'numeric' })}`, '',
    ...e.lines.map(l => `- ${l.desc}: ${num(l.qty)} × ${money(num(l.rate))} = ${money(num(l.qty) * num(l.rate))}`), '',
    num(e.taxPct) ? `Tax ${num(e.taxPct)}%` : '', `Total: ${money(estTotal(e))}`, deposit(e) ? `Deposit to start: ${money(deposit(e))}` : '', e.notes, st.bizPhone ? `Questions? ${st.bizPhone}` : ''].filter((x, i) => x || i === 4).join('\n');
}

function estimateView(id) {
  sheet({
    title: 'Estimate',
    cls: 'wide',
    render: () => {
      const e = estimates().find(x => x.id === id);
      if (!e) return null;
      const c = client(e.clientId);
      const j = job(e.jobId);
      const nudge = needsNudge(e);
      return `<div class="row-actions wrap">
          ${e.status === 'draft' ? `<button type="button" class="btn primary" data-act="est-status" data-id="${id}" data-s="sent">${icon('check')} Mark sent</button>` : ''}
          ${e.status === 'sent' ? `<button type="button" class="btn primary" data-act="est-approve" data-id="${id}">${icon('check')} Client approved</button><button type="button" class="btn" data-act="est-status" data-id="${id}" data-s="declined">Declined</button>` : ''}
          ${e.status === 'approved' && j ? `<button type="button" class="btn" data-act="job-open" data-id="${j.id}">${icon('work')} Open job</button>` : ''}
          ${e.status === 'declined' ? `<button type="button" class="btn ghost" data-act="est-status" data-id="${id}" data-s="sent">Reopen</button>` : ''}
          <button type="button" class="btn" data-act="est-edit" data-id="${id}">${icon('edit')} Edit</button>
          <button type="button" class="btn" data-act="est-print" data-id="${id}">${icon('print')} Print / PDF</button>
          <button type="button" class="btn" data-act="est-copy" data-id="${id}">${icon('copy')} Copy text</button>
          ${c?.email ? `<a class="btn" href="mailto:${esc(c.email)}?subject=${encodeURIComponent(`Estimate #${e.no}${e.title ? ': ' + e.title : ''}`)}&body=${encodeURIComponent(estimateText(e))}">${icon('mail')} Email</a>` : ''}
          ${c?.phone ? `<a class="btn" href="sms:${esc(c.phone.replace(/[^0-9+]/g, ''))}?body=${encodeURIComponent(`Hi ${c.name.split(' ')[0]}, here's the estimate for ${e.title || 'the job'}: ${money(estTotal(e))}. Let me know if you'd like to go ahead.`)}">${icon('phone')} Text</a>` : ''}
        </div>
        ${nudge ? `<p class="callout">Sent ${daysBetween(e.sentDate || e.date, today())} days ago with no answer. A short follow-up often closes it. <button type="button" class="btn sm" data-act="est-nudge" data-id="${id}">${icon('copy')} Copy a follow-up</button></p>` : ''}
        ${estimateDoc(e)}
        <div class="row-actions"><button type="button" class="btn ghost" data-act="est-dup" data-id="${id}">${icon('copy')} Duplicate</button><span class="grow"></span><button type="button" class="btn ghost danger-text" data-act="est-del" data-id="${id}">${icon('trash')} Delete</button></div>`;
    },
  });
}

acts['est-new'] = el => estimateForm({ jobId: el?.dataset?.job || '' });
acts['est-open'] = el => estimateView(el.dataset.id);
acts['est-edit'] = el => estimateForm(estimates().find(x => x.id === el.dataset.id));
acts['est-copy'] = el => { const e = estimates().find(x => x.id === el.dataset.id); if (e) copyText(estimateText(e), 'Estimate copied'); };
acts['est-nudge'] = el => {
  const e = estimates().find(x => x.id === el.dataset.id);
  if (e) copyText(`Hi ${who(e).split(' ')[0]}, just checking in on the estimate for ${e.title || 'the job'} (${money(estTotal(e))}). Happy to answer any questions, and I can get you on the schedule as soon as you're ready.`, 'Follow-up copied. Paste it into a text or email.');
};
acts['est-status'] = el => {
  const e = estimates().find(x => x.id === el.dataset.id);
  if (!e) return;
  e.status = el.dataset.s;
  if (e.status === 'sent' && !e.sentDate) e.sentDate = today();
  if (e.status === 'declined') e.decidedDate = today();
  commit();
  toast(e.status === 'sent' ? `#${e.no} marked sent. You'll get a nudge in 3 days if there's no answer.` : `#${e.no} ${e.status}`);
};
// Approved: the estimate becomes a fixed-price job, and a deposit invoice if you ask for one.
acts['est-approve'] = el => {
  const e = estimates().find(x => x.id === el.dataset.id);
  if (!e) return;
  const dep = deposit(e);
  const s = sheet({
    title: 'Client approved',
    body: `<p>${esc(e.title || 'This job')} for ${esc(who(e))} at <b>${money(estTotal(e))}</b>.</p>
      <p class="muted small">${job(e.jobId) ? 'The linked job is set to Scheduled with this price.' : 'A new fixed-price job is created with this price and the estimate\'s line items as its notes.'}</p>
      <div class="row-actions wrap">${dep ? `<button type="button" class="btn primary" data-go="dep">${icon('mail')} Approve + deposit invoice (${money(dep)})</button>` : ''}<button type="button" class="btn ${dep ? '' : 'primary'}" data-go="job">${icon('work')} Approve</button></div>`,
  });
  s.el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-go]');
    if (!b) return;
    let j = job(e.jobId);
    if (!j) {
      j = { id: uid(), title: e.title || `Job for ${who(e)}`, clientId: e.clientId || '', address: e.address || '', status: 'scheduled', billing: 'fixed', price: String(estSubtotal(e)), rate: '', start: '', due: '', notes: e.lines.map(l => `${l.desc}: ${num(l.qty)} × ${money(num(l.rate))}`).join('\n'), created: Date.now() };
      S.jobs.push(j);
      e.jobId = j.id;
    } else { j.status = ['lead', 'quoted'].includes(j.status) ? 'scheduled' : j.status; j.billing = 'fixed'; j.price = String(estSubtotal(e)); }
    e.status = 'approved'; e.decidedDate = today();
    if (b.dataset.go === 'dep') {
      S.invoices.push({ id: uid(), no: String(S.settings.nextInv), jobId: j.id, clientId: e.clientId || '', date: today(), due: today(), status: 'draft', paidDate: '', taxPct: '', notes: `Deposit to schedule ${e.title || 'the job'}, per estimate #${e.no}.`, lines: [{ desc: `Deposit (${num(e.depositPct)}%) · ${e.title || 'job'}`, qty: 1, rate: dep }] });
      S.settings.nextInv = num(S.settings.nextInv) + 1;
    }
    s.close();
    commit();
    toast(b.dataset.go === 'dep' ? `Approved. Job created and deposit invoice drafted.` : `Approved. ${j.title} is on your jobs list.`, { kind: 'good' });
  });
};
acts['est-dup'] = el => {
  const e = estimates().find(x => x.id === el.dataset.id);
  if (!e) return;
  const copy = { ...JSON.parse(JSON.stringify(e)), id: uid(), no: nextNo(), date: today(), valid: addDays(today(), 30), status: 'draft', sentDate: '', decidedDate: '', jobId: '' };
  estimates().push(copy);
  commit();
  estimateView(copy.id);
};
acts['est-del'] = el => undoable('Estimate deleted', () => { S.estimates = estimates().filter(x => x.id !== el.dataset.id); });
acts['est-print'] = el => {
  const e = estimates().find(x => x.id === el.dataset.id);
  if (!e) return;
  const root = $('#print-root');
  root.innerHTML = estimateDoc(e);
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { window.print(); } catch { /* blocked */ }
  setTimeout(() => { if (document.body.classList.contains('printing')) toast('If no print dialog opened, use Copy text instead.'); }, 1500);
};

const nextNo = () => { const n = num(set('nextEst')) || 1001; S.settings.nextEst = n + 1; return `E-${n}`; };
// Common lines a contractor reaches for; each fills in a sensible starting rate.
const QUICK = () => [['Labor', 'hrs', num(set('rate')) || 75], ['Materials', 'lot', ''], ['Disposal / haul-off', 'load', 150], ['Equipment rental', 'day', ''], ['Permit', 'each', ''], ['Travel', 'trip', '']];

export function addEstimate(data) {
  const e = { id: uid(), no: nextNo(), date: today(), valid: addDays(today(), 30), status: 'draft', sentDate: '', decidedDate: '', clientId: '', clientName: '', jobId: '', title: '', taxPct: '', depositPct: '', notes: set('estNote') || '', lines: [], ...data };
  estimates().push(e);
  return e;
}

function estimateForm(e = {}) {
  const isNew = !e.id;
  const lines = e.lines?.length ? e.lines : [{ desc: 'Labor', qty: '', rate: num(set('rate')) || '' }];
  const lineRow = (l = { desc: '', qty: 1, rate: '' }) => `<div class="line-row"><input name="ld" aria-label="Description" value="${esc(l.desc)}" placeholder="Description"><input name="lq" aria-label="Quantity" inputmode="decimal" value="${esc(l.qty)}" placeholder="1"><input name="lr" aria-label="Rate" inputmode="decimal" value="${esc(l.rate)}" placeholder="0.00"><span class="line-amt"></span><button type="button" class="icon-btn sm" data-rm aria-label="Remove line">${icon('x')}</button></div>`;
  const known = S.clients.map(c => [c.id, c.name]);
  formSheet({
    title: isNew ? 'New estimate' : `Edit estimate #${e.no}`,
    submit: isNew ? 'Save estimate' : 'Save',
    fields: `${field('What it is for', input('title', e.title || '', 'text', 'autofocus placeholder="Gutter replacement, back deck, tree removal"'))}
      <div class="grid2">${field('Client', select('clientId', [['', known.length ? 'Someone new' : 'Type a name below'], ...known], e.clientId || ''))}<div data-newname>${field('Client name', input('clientName', e.clientName || '', 'text', 'placeholder="Name"'))}</div></div>
      ${field('Job (optional)', select('jobId', [['', 'Create a job when approved'], ...S.jobs.filter(j => j.status !== 'archived').map(j => [j.id, j.title])], e.jobId || ''))}
      <div class="lines"><div class="line-row head"><span>Description</span><span>Qty</span><span>Rate</span><span>Amount</span><span></span></div><div data-lines>${lines.map(lineRow).join('')}</div>
        <div class="chips" data-quick>${QUICK().map(([d, , r]) => `<button type="button" class="chip" data-desc="${esc(d)}" data-rate="${r}">${icon('plus')} ${esc(d)}</button>`).join('')}</div></div>
      <div class="grid3">${field('Tax %', numInput('taxPct', e.taxPct || '', 'placeholder="0"'))}${field('Deposit %', numInput('depositPct', e.depositPct ?? '', 'placeholder="0"'))}${field('Good for (days)', numInput('days', e.valid ? Math.max(1, daysBetween(e.date, e.valid)) : 30))}</div>
      <div class="est-sum"><span>Total</span><strong data-total></strong><small data-dep></small></div>
      ${field('Note to the client', textarea('notes', e.notes ?? (set('estNote') || ''), 'rows="2" placeholder="What\'s included, what isn\'t, timing"'))}`,
    onMount: el => {
      const box = el.querySelector('[data-lines]');
      const sel = el.querySelector('[name=clientId]');
      const syncName = () => { el.querySelector('[data-newname]').hidden = !!sel.value; };
      sel.addEventListener('change', syncName); syncName();
      const recalc = () => {
        let t = 0;
        $$('.line-row', box).forEach(r => { const a = num(r.querySelector('[name=lq]').value || 1) * num(r.querySelector('[name=lr]').value); t += a; r.querySelector('.line-amt').textContent = money(a); });
        const total = t * (1 + num(el.querySelector('[name=taxPct]').value) / 100);
        el.querySelector('[data-total]').textContent = money(total);
        const d = num(el.querySelector('[name=depositPct]').value);
        el.querySelector('[data-dep]').textContent = d ? `${money(total * d / 100)} deposit` : '';
      };
      el.addEventListener('input', recalc);
      el.querySelector('[data-quick]').addEventListener('click', ev => {
        const b = ev.target.closest('[data-desc]');
        if (!b) return;
        box.insertAdjacentHTML('beforeend', lineRow({ desc: b.dataset.desc, qty: '', rate: b.dataset.rate }));
        recalc();
        box.lastElementChild.querySelector('[name=lq]').focus();
      });
      box.addEventListener('click', ev => { if (ev.target.closest('[data-rm]')) { ev.target.closest('.line-row').remove(); recalc(); } });
      recalc();
    },
    onSubmit: (d, form) => {
      const ls = $$('[data-lines] .line-row', form).map(r => ({ desc: r.querySelector('[name=ld]').value.trim(), qty: num(r.querySelector('[name=lq]').value) || 1, rate: num(r.querySelector('[name=lr]').value) })).filter(l => l.desc && l.rate);
      if (!ls.length) { toast('Add at least one line with a price.'); return false; }
      if (!d.clientId && !d.clientName.trim() && !d.title.trim()) { toast('Add who it is for or what the job is.'); return false; }
      const data = { title: d.title.trim(), clientId: d.clientId, clientName: d.clientId ? '' : d.clientName.trim(), jobId: d.jobId, taxPct: d.taxPct.trim(), depositPct: d.depositPct.trim(), notes: d.notes.trim(), lines: ls };
      let est;
      if (isNew) est = addEstimate({ ...data, valid: addDays(today(), num(d.days) || 30) });
      else { Object.assign(e, data, { valid: addDays(e.date, num(d.days) || 30) }); est = e; }
      // A typed-in name becomes a client so the job, invoice and follow-ups all line up.
      if (!est.clientId && est.clientName && !S.clients.some(c => c.name.toLowerCase() === est.clientName.toLowerCase())) {
        const c = { id: uid(), name: est.clientName, phone: '', email: '', address: '', notes: '', rate: '' };
        S.clients.push(c); est.clientId = c.id; est.clientName = '';
      } else if (!est.clientId && est.clientName) { est.clientId = S.clients.find(c => c.name.toLowerCase() === est.clientName.toLowerCase()).id; est.clientName = ''; }
      commit();
      if (isNew) setTimeout(() => estimateView(est.id), 220);
      else toast('Estimate saved');
    },
  });
}
