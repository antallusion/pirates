// The classic game's daily invitation to the new GRAVETIDE (owner, 2026-12-01: «каждый день нужно приглашать людей
// перейти в 3D, чтобы они искали баги, активно играли там и так далее»). Once a day, at sea, a slim card in the top
// stack (not folded: it is the day's word) — «Играть в новом мире» (the version cookie set by /__version/new, the new
// game's page) or «Позже»; untouched it goes by itself after a minute, and the day counts as told. Never inside VK (no
// link out of it, docs/36), never over the First Watch's card, never while a window is open.

import { dict } from '../i18n.ts';
import { EN, RU } from '../lang/ui/newworld.ts';
import { esc } from './dom.ts';

const L = dict(EN, RU);
const KEY = 'gt.newWorldDay';
/** How long the card stays if she does nothing with it (ms). */
export const NEW_WORLD_SHOW_MS = 60_000;

const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
function toldToday(): boolean {
  try {
    return localStorage.getItem(KEY) === today();
  } catch {
    return true; // (no storage: never pressed on her every visit)
  }
}
function markTold(): void {
  try {
    localStorage.setItem(KEY, today());
  } catch {
    /* no storage */
  }
}

export interface NewWorldDeps {
  /** At sea in the game, nothing over the sea (no window, no battle, no First Watch card). */
  free(): boolean;
  inVk(): boolean;
}

/** Puts the card in the top stack once a day while she is free at sea (main.ts calls it once). */
export function initNewWorldInvite(d: NewWorldDeps): void {
  if (d.inVk()) return;
  let el: HTMLElement | null = null;
  let shownAt = 0;
  const hide = () => {
    el?.classList.add('hidden');
    markTold();
  };
  const show = () => {
    const stack = document.getElementById('hud-stack');
    if (!stack) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'hud-newworld';
      el.className = 'hud-block nw';
      el.setAttribute('role', 'status');
      stack.insertBefore(el, stack.querySelector('.hud-fold')?.nextSibling ?? stack.firstChild);
      el.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('[data-nw-later]')) hide();
        else if (t.closest('[data-nw-go]')) markTold();
      });
    }
    el.innerHTML = `<div class="nw-head"><b>${esc(L('title'))}</b></div><div class="nw-line">${esc(L('line'))}</div>
      <div class="nw-act"><a class="btn btn-small btn-primary" href="/__version/new" data-nw-go>${esc(L('play'))}</a><button type="button" class="btn btn-small btn-ghost" data-nw-later title="${esc(L('hint'))}">${esc(L('later'))}</button></div>`;
    el.classList.remove('hidden');
    shownAt = performance.now();
  };
  setInterval(() => {
    if (el && !el.classList.contains('hidden')) {
      if (performance.now() - shownAt > NEW_WORLD_SHOW_MS || !d.free()) hide();
      return;
    }
    if (!toldToday() && d.free()) show();
  }, 1000);
}
