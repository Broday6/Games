// You: your life side (check-ins, to-dos, people, habits, bills, goals, journal) with settings underneath.
import { S } from './store.js';
import * as life from './life.js';
import * as more from './more.js';
import { icon } from './util.js';
import './recap.js';

export function view() {
  if (S.ui.lifeSec) return life.view();
  if (S.ui.moreTab) return more.view();
  return `<div class="list panel"><button type="button" class="row" data-act="recap"><span class="row-ico">${icon('chart')}</span><span class="row-main"><span class="row-title">Your week</span><span class="row-sub">Training, body, work and life in one recap</span></span>${icon('chevR')}</button></div>${life.view()}<section class="group"><header class="group-head"><h3>Settings</h3></header></section>${more.view()}`;
}
