// You: your life side (check-ins, to-dos, people, habits, bills, goals, journal) with settings underneath.
import { S } from './store.js';
import * as life from './life.js';
import * as more from './more.js';

export function view() {
  if (S.ui.lifeSec) return life.view();
  if (S.ui.moreTab) return more.view();
  return `${life.view()}<section class="group"><header class="group-head"><h3>Settings</h3></header></section>${more.view()}`;
}
