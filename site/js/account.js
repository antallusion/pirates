// GRAVETIDE website: the account page, /site/account/ (owner, 2026-12-11: «на сайте вместо играть в 3d или классика должна
// быть регистрация и личный кабинет игрока, через который он уже попадает в игру. может писать в личном кабинете на
// форуме там, линковать свой вк, телегу, почту и так далее. управление полной акком»).
// The account is the 3D game's (its server gravetide-nd, under /api/g3d/ on this origin — nginx sends the prefix there):
//   signed out — «Вход» by e-mail (a classic captain's e-mail and password bring her over: legacy.ts legacyLogin), VK ID,
//     Telegram (the bot's code); «Регистрация» by e-mail; a forgotten password; the letters' links come back here
//     (#reset=…, #verified, #token=… from VK ID);
//   signed in — her captain, «Играть» (/__version/new: the 3D client reads the same token, gravetide3d.token), the doors
//     in (the e-mail and its confirmation, the password, VK, Telegram — link and unlink), the forum (its own API with
//     the same token: the profile, the notices, the messages), the purchases.
// ?play — once she is in, straight into the game; ?back=/site/… — back to that page; ?reg — the sign-up first;
// ?via=vk — VK ID at once. No libraries; the words are the page's own (#acct-data: tools/site/build.ts ACCT_T).
(() => {
  const d = document;
  const root = d.getElementById('acct');
  const data = JSON.parse(d.getElementById('acct-data')?.textContent || 'null');
  if (!root || !data) return;
  const RU = data.lang === 'ru';
  const KEY = 'gravetide3d.token', OLD_KEY = 'gravetide.token', AFTER = 'gravetide.acct.after';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const t = (k, v) => String(data.t[k] ?? k).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? v[x] : m));
  const errText = (m) => (m && data.err[m]) || (RU ? t('anyErr') : m || t('anyErr'));
  const L = (tr) => (Array.isArray(tr) ? (RU ? tr[1] : tr[0]) : String(tr ?? ''));
  const NB = ' ';
  const num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const date = (ms) => new Date(ms).toLocaleDateString(RU ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const K = (p) => `/site/img/${p}.webp`;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* private mode */ } },
  };
  const session = {
    get: () => { try { return sessionStorage.getItem(AFTER); } catch { return null; } },
    set: (v) => { try { sessionStorage.setItem(AFTER, v); } catch { /* none */ } },
    del: () => { try { sessionStorage.removeItem(AFTER); } catch { /* none */ } },
  };
  const shownAt = performance.now();
  const VK_MARK = '<svg class="vk-mark" viewBox="3.4 3.4 17.2 17.2" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M19.376 17.123h-1.744c-.66 0-.864-.525-2.05-1.727-1.033-1-1.49-1.135-1.744-1.135-.356 0-.458.102-.458.593v1.575c0 .424-.135.678-1.253.678-1.846 0-3.896-1.118-5.335-3.202C4.624 10.857 4.03 8.57 4.03 8.096c0-.254.102-.491.593-.491h1.744c.44 0 .61.203.78.677.863 2.49 2.303 4.675 2.896 4.675.22 0 .322-.102.322-.66V9.721c-.068-1.186-.695-1.287-.695-1.71 0-.204.17-.407.44-.407h2.744c.373 0 .508.203.508.643v3.473c0 .372.17.508.271.508.22 0 .407-.136.813-.542 1.254-1.406 2.151-3.574 2.151-3.574.119-.254.322-.491.763-.491h1.744c.525 0 .644.27.525.643-.22 1.017-2.354 4.031-2.354 4.031-.186.305-.254.44 0 .78.186.254.796.779 1.203 1.253.745.847 1.32 1.558 1.473 2.05.17.49-.085.744-.576.744z"/></svg>';
  const TG_MARK = '<svg class="tg-mark" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.2 1.8 11.7c-1-.3-1-1 .2-1.5L20.5 3c.9-.3 1.6.2 1.4 1.3z"/></svg>';
  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  const corners = '<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>';

  // ---------------------------------------------------------------------------------------------- the server

  /** The 3D game's server: { ok, status, ...json } or { ok: false, error } (never throws). */
  async function api(path, { body, auth, method } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) headers.Authorization = `Bearer ${auth}`;
    try {
      const r = await fetch(`/api/g3d${path}`, { method: method || (body === undefined ? 'GET' : 'POST'), headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const j = await r.json().catch(() => ({}));
      return r.ok && !j.error ? { ok: true, status: r.status, ...j } : { ok: false, status: r.status, error: errText(j.error) };
    } catch {
      return { ok: false, status: 0, error: t('netErr') };
    }
  }
  /** The letter-sending forms carry the honeypot and the time they were up (gravetide-nd mailguard.ts). */
  const guard = () => ({ website: '', t: String(Math.round(performance.now() - shownAt)), lang: data.lang });

  // ---------------------------------------------------------------------------------------------- where she goes next

  const q = new URLSearchParams(location.search);
  const backOk = (v) => typeof v === 'string' && /^\/site\/[\w\-./?=&%]*$/.test(v) && !v.startsWith('//') ? v : null;
  if (q.has('play')) session.set('play');
  else if (backOk(q.get('back'))) session.set(backOk(q.get('back')));
  /** Once she is in: into the game (?play), back to the page she came from (?back=), else the cabin here. */
  function onward() {
    const to = session.get();
    session.del();
    if (to === 'play') { location.href = data.play; return true; }
    if (to && backOk(to)) { location.href = to; return true; }
    return false;
  }
  const mark = () => { d.documentElement.classList.toggle('acct-in', !!store.get(KEY)); d.dispatchEvent(new CustomEvent('acct:change')); };

  // ---------------------------------------------------------------------------------------------- the frame

  let note = null; // { text, kind } shown once at the top of the next view
  const say = (text, kind = 'ok') => { note = { text, kind }; };
  const noteHtml = () => {
    if (!note) return '';
    const h = `<p class="acct-note-msg ${note.kind === 'err' ? 'err' : 'ok'}" role="${note.kind === 'err' ? 'alert' : 'status'}">${esc(note.text)}</p>`;
    note = null;
    return h;
  };
  /** A new view drawn from below (a button low on a phone): its top brought back under the header. */
  const toTop = () => { const r = root.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * 0.6) scrollTo({ top: Math.max(0, scrollY + r.top - 80), behavior: 'instant' }); };
  const busy = (btn, on) => { if (btn) { btn.disabled = on; btn.classList.toggle('busy', on); } };
  const fieldErr = (form, text) => {
    const e = form.querySelector('.acct-err');
    if (!e) return;
    e.textContent = text || '';
    e.hidden = !text;
  };
  const field = (name, type, label, extra = '') => {
    const pw = type === 'password';
    const input = `<input name="${name}" type="${type}" ${extra}>`;
    return `<label class="acct-field"><span class="acct-lbl">${esc(label)}</span>${pw ? `<span class="acct-pw">${input}<button type="button" class="acct-eye" aria-label="${esc(t('show'))}" aria-pressed="false">${EYE}</button></span>` : input}</label>`;
  };
  root.addEventListener('click', (e) => {
    const eye = e.target.closest('.acct-eye');
    if (!eye) return;
    const inp = eye.parentElement.querySelector('input');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(show));
  });

  // ---------------------------------------------------------------------------------------------- signed out: the gate

  let offers = null; // { vk, tg } from the servers' configs
  async function loadOffers() {
    if (offers) return offers;
    const [vk, tg] = await Promise.all([api('/auth/vkid/config'), api('/auth/tg/config')]);
    offers = { vk: !!(vk.ok && vk.enabled), tg: !!(tg.ok && tg.enabled) };
    return offers;
  }

  async function gate(tab = 'login') {
    const o = await loadOffers();
    const alt = o.vk || o.tg
      ? `<div class="acct-or"><span>${esc(t('or'))}</span></div><div class="acct-alt">${o.vk ? `<button type="button" class="btn-oak acct-vk">${VK_MARK}<span>${esc(t('viaVk'))}</span></button>` : ''}${o.tg ? `<button type="button" class="btn-oak acct-tg">${TG_MARK}<span>${esc(t('viaTg'))}</span></button>` : ''}</div>`
      : '';
    const consent = t('consent', { terms: `<a href="${esc(data.docs.terms)}" target="_blank" rel="noopener">${esc(t('termsLink'))}</a>`, consent: `<a href="${esc(data.docs.consent)}" target="_blank" rel="noopener">${esc(t('consentLink'))}</a>` });
    const login = `<form class="acct-form" data-form="login" novalidate>
${field('email', 'email', t('email'), 'autocomplete="email" inputmode="email" required maxlength="254"')}
${field('password', 'password', t('password'), 'autocomplete="current-password" required maxlength="200"')}
<p class="acct-err" role="alert" hidden></p>
<button class="btn-gold acct-submit" type="submit">${esc(t('loginBtn'))}</button>
<button type="button" class="acct-link" data-go="forgot">${esc(t('forgot'))}</button></form>`;
    const reg = `<form class="acct-form" data-form="reg" novalidate>
${field('name', 'text', t('name'), 'autocomplete="nickname" required minlength="3" maxlength="20" spellcheck="false"')}<p class="acct-hint">${esc(t('nameHint'))}</p>
${field('email', 'email', t('email'), 'autocomplete="email" inputmode="email" required maxlength="254"')}
${field('password', 'password', t('password'), 'autocomplete="new-password" required minlength="8" maxlength="200"')}<p class="acct-hint">${esc(t('passHint'))}</p>
<p class="acct-err" role="alert" hidden></p>
<button class="btn-gold acct-submit" type="submit">${esc(t('regBtn'))}</button>
<p class="acct-consent">${consent}</p></form>`;
    root.innerHTML = `${noteHtml()}<section class="panel acct-box">${corners}
<div class="acct-tabs" role="tablist"><button type="button" role="tab" id="acct-t-login" aria-controls="acct-p" aria-selected="${tab === 'login'}" data-tab="login">${esc(t('tabLogin'))}</button><button type="button" role="tab" id="acct-t-reg" aria-controls="acct-p" aria-selected="${tab === 'reg'}" data-tab="reg">${esc(t('tabReg'))}</button></div>
<div id="acct-p" role="tabpanel" aria-labelledby="acct-t-${tab}">${tab === 'reg' ? reg : login}</div>
${alt}
<p class="acct-classic"><img src="${K('ico/anchor')}" alt="" width="22" height="22">${esc(t('classicNote'))}</p></section>`;
    if (note) toTop();
    root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab !== tab) gate(b.dataset.tab); }));
    root.querySelector('[data-go=forgot]')?.addEventListener('click', () => forgot());
    root.querySelector('.acct-vk')?.addEventListener('click', () => vkStart());
    root.querySelector('.acct-tg')?.addEventListener('click', () => tgFlow(null));
    const form = root.querySelector('.acct-form');
    form.addEventListener('submit', (e) => { e.preventDefault(); tab === 'reg' ? doReg(form) : doLogin(form); });
    form.querySelector('input')?.focus({ preventScroll: true });
  }

  const val = (form, n) => (form.elements.namedItem(n)?.value ?? '');
  async function doLogin(form) {
    const email = val(form, 'email').trim(), password = val(form, 'password');
    if (!email || !password) return fieldErr(form, errText('Wrong e-mail or password.'));
    const btn = form.querySelector('.acct-submit');
    busy(btn, true);
    fieldErr(form, '');
    const r = await api('/auth/login', { body: { email, password } });
    busy(btn, false);
    if (!r.ok || !r.token) return fieldErr(form, r.error || t('anyErr'));
    signedIn(r.token);
  }
  async function doReg(form) {
    const name = val(form, 'name').trim(), email = val(form, 'email').trim(), password = val(form, 'password');
    if (name.length < 3) return fieldErr(form, errText('Name must be 3–20 letters, digits, spaces, apostrophes or dashes.'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fieldErr(form, errText('That does not look like an e-mail address.'));
    if (password.length < 8) return fieldErr(form, errText('A password needs at least 8 characters.'));
    const btn = form.querySelector('.acct-submit');
    busy(btn, true);
    fieldErr(form, '');
    const r = await api('/auth/register', { body: { name, email, password, ...guard() } });
    busy(btn, false);
    if (!r.ok || !r.token) return fieldErr(form, r.error || t('anyErr'));
    signedIn(r.token);
  }
  function signedIn(token) {
    if (!store.set(KEY, token)) { say(t('storageErr'), 'err'); return gate(); }
    mark();
    if (onward()) return;
    void cabin();
  }

  function forgot() {
    root.innerHTML = `${noteHtml()}<section class="panel acct-box">${corners}<h2 class="acct-h">${esc(t('forgotTitle'))}</h2><p class="acct-text">${esc(t('forgotText'))}</p>
<form class="acct-form" novalidate>${field('email', 'email', t('email'), 'autocomplete="email" inputmode="email" required maxlength="254"')}<p class="acct-err" role="alert" hidden></p>
<button class="btn-gold acct-submit" type="submit">${esc(t('forgotBtn'))}</button><button type="button" class="acct-link" data-go="back">${esc(t('back'))}</button></form></section>`;
    toTop();
    root.querySelector('[data-go=back]').addEventListener('click', () => gate());
    const form = root.querySelector('form');
    form.querySelector('input').focus({ preventScroll: true });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = val(form, 'email').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fieldErr(form, errText('That does not look like an e-mail address.'));
      const btn = form.querySelector('.acct-submit');
      busy(btn, true);
      const r = await api('/auth/forgot', { body: { email, ...guard() } });
      busy(btn, false);
      if (!r.ok) return fieldErr(form, r.error);
      say(t('forgotSent'));
      gate();
    });
  }

  function reset(code) {
    root.innerHTML = `${noteHtml()}<section class="panel acct-box">${corners}<h2 class="acct-h">${esc(t('resetTitle'))}</h2>
<form class="acct-form" novalidate>${field('password', 'password', t('newPass'), 'autocomplete="new-password" required minlength="8" maxlength="200"')}<p class="acct-hint">${esc(t('passHint'))}</p><p class="acct-err" role="alert" hidden></p>
<button class="btn-gold acct-submit" type="submit">${esc(t('resetBtn'))}</button><button type="button" class="acct-link" data-go="back">${esc(t('back'))}</button></form></section>`;
    toTop();
    root.querySelector('[data-go=back]').addEventListener('click', () => gate());
    const form = root.querySelector('form');
    form.querySelector('input').focus({ preventScroll: true });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = val(form, 'password');
      if (password.length < 8) return fieldErr(form, errText('A password needs at least 8 characters.'));
      const btn = form.querySelector('.acct-submit');
      busy(btn, true);
      const r = await api('/auth/reset', { body: { token: code, password } });
      busy(btn, false);
      if (!r.ok || !r.token) return fieldErr(form, r.error);
      signedIn(r.token);
    });
  }

  // ---------------------------------------------------------------------------------------------- VK ID and Telegram

  const back = RU ? 'site' : 'site-en';
  function vkStart() {
    location.href = `/api/g3d/auth/vkid/start?to=${back}&lang=${data.lang}`;
  }
  async function vkLink(token) {
    const r = await api('/auth/vkid/link', { body: { token, to: back } });
    if (!r.ok || !r.url) { say(r.error || t('anyErr'), 'err'); return cabin(); }
    location.href = r.url;
  }

  let tgTimer = 0;
  /** «Войти через Telegram» (token null) or «Привязать Telegram»: the bot's link and the code to pick there, then the page
   *  asks every two seconds until the bot has seen it. */
  async function tgFlow(token) {
    clearTimeout(tgTimer);
    const r = await api('/auth/tg/start', { body: token ? { token } : {} });
    if (!r.ok || !r.nonce) { say(r.error || t('anyErr'), 'err'); return token ? cabin() : gate(); }
    root.innerHTML = `<section class="panel acct-box acct-tgbox">${corners}<h2 class="acct-h">${TG_MARK}${esc(t(token ? 'tgLinkTitle' : 'tgTitle'))}</h2>
<p class="acct-text">${t('tgStep', { code: `<b class="acct-code">${esc(r.code)}</b>` })}</p>
<a class="btn-gold acct-submit" href="${esc(r.link)}" target="_blank" rel="noopener">${esc(t('tgOpen'))}</a>
<p class="acct-wait" role="status"><span class="acct-spin" aria-hidden="true"></span>${esc(t('tgWait'))}</p>
<button type="button" class="acct-link" data-go="back">${esc(t('cancel'))}</button></section>`;
    toTop();
    let live = true;
    const stop = () => { live = false; clearTimeout(tgTimer); };
    root.querySelector('[data-go=back]').addEventListener('click', () => { stop(); token ? cabin() : gate(); });
    const until = Number(r.expires) || Date.now() + 5 * 60_000;
    const poll = async () => {
      if (!live) return;
      if (Date.now() > until) { stop(); say(t('tgExpired'), 'err'); return token ? cabin() : gate(); }
      const p = await api(`/auth/tg/poll?nonce=${encodeURIComponent(r.nonce)}`);
      if (!live) return;
      const st = p.ok ? p.status : null;
      if (st === 'done' && p.token) { stop(); return signedIn(p.token); }
      if (st === 'linked') { stop(); say(t('tgLinked')); return cabin(); }
      if (st === 'expired' || st === 'mismatch' || st === 'taken') { stop(); say(t(st === 'expired' ? 'tgExpired' : st === 'mismatch' ? 'tgMismatch' : 'tgTaken'), 'err'); return token ? cabin() : gate(); }
      tgTimer = setTimeout(poll, document.hidden ? 4000 : 2000);
    };
    tgTimer = setTimeout(poll, 2500);
  }

  // ---------------------------------------------------------------------------------------------- signed in: the cabin

  const forumBase = RU ? '/site/forum/' : '/site/en/forum/';
  async function cabin() {
    const token = store.get(KEY);
    if (!token) return gate();
    const r = await api('/account/me', { auth: token });
    if (!r.ok) {
      if (r.status === 401) { store.del(KEY); mark(); say(t('expired'), 'err'); return gate(); }
      root.innerHTML = `${noteHtml()}<p class="acct-note-msg err" role="alert">${esc(r.error)}</p>`;
      return;
    }
    const me = r;
    const c = me.captain;
    const linked = (p) => me.links.includes(p);
    const row = (ico, label, value, actions, extra = '') => `<div class="acct-row">${ico.startsWith('<') ? `<span class="acct-row-ico">${ico}</span>` : `<img class="acct-row-ico" src="${K(ico)}" alt="" width="28" height="28" loading="lazy">`}<div class="acct-row-t"><b>${esc(label)}</b><span>${value}</span></div><div class="acct-row-a">${actions}</div>${extra}</div>`;
    const state = (ok, yes, no) => `<i class="acct-st ${ok ? 'on' : 'off'}">${esc(ok ? yes : no)}</i>`;
    const mailVal = me.email ? `${esc(me.email)} ${state(me.emailVerified, t('mailOk'), t('mailNo'))}` : state(false, '', t('mailNone'));
    const mailAct = `${me.email && !me.emailVerified ? `<button type="button" class="btn-oak sm" data-act="resend">${esc(t('mailResend'))}</button>` : ''}<button type="button" class="btn-oak sm" data-act="mail">${esc(t(me.email ? 'mailChange' : 'mailAdd'))}</button>`;
    const mailForm = `<form class="acct-form acct-inline" data-form="mail" hidden novalidate><p class="acct-text">${esc(t('mailAddText'))}</p>${field('email', 'email', t('email'), 'autocomplete="email" inputmode="email" required maxlength="254"')}${field('password', 'password', t('password'), 'autocomplete="new-password" required minlength="8" maxlength="200"')}<p class="acct-hint">${esc(t('passHint'))}</p><p class="acct-err" role="alert" hidden></p><button class="btn-gold sm acct-submit" type="submit">${esc(t('mailSave'))}</button></form>`;
    const passForm = `<form class="acct-form acct-inline" data-form="pass" hidden novalidate>${me.hasPassword ? field('old', 'password', t('passOld'), 'autocomplete="current-password" required maxlength="200"') : ''}${field('password', 'password', t('newPass'), 'autocomplete="new-password" required minlength="8" maxlength="200"')}<p class="acct-hint">${esc(t('passHint'))}</p><p class="acct-err" role="alert" hidden></p><button class="btn-gold sm acct-submit" type="submit">${esc(t('mailSave'))}</button></form>`;
    const door = (p, ico, name, offered) => (linked(p) || offered)
      ? row(ico, name, state(linked(p), t('linked'), t('unlinked')), linked(p) ? `<button type="button" class="btn-oak sm" data-unlink="${p}">${esc(t('unlink'))}</button>` : `<button type="button" class="btn-gold sm" data-link="${p}">${esc(t('link'))}</button>`,
        `<div class="acct-confirm" data-confirm="${p}" hidden><p>${esc(t('unlinkAsk', { what: name }))}</p><button type="button" class="btn-oak sm" data-unlink-yes="${p}">${esc(t('unlink'))}</button><button type="button" class="acct-link" data-unlink-no="${p}">${esc(t('cancel'))}</button></div>`)
      : '';
    const ship = c?.ship ? `<div class="acct-ship">${c.ship.art ? `<img src="${esc(c.ship.art)}" alt="" width="120" height="80" loading="lazy">` : ''}<span><small>${esc(t('ship'))}</small><b>${esc(c.ship.name || L(c.ship.clsName))}</b><em>${esc(L(c.ship.clsName))}</em></span></div>` : '';
    const legacy = me.legacy ? `<p class="acct-legacy"><img src="${K('ico/chest')}" alt="" width="22" height="22">${esc(t('legacy', { name: me.legacy.name }))} · ${esc(t(me.legacy.granted ? 'legacyDone' : 'legacyWait'))}</p>` : '';
    const dates = [me.created ? t('since', { d: date(me.created) }) : '', me.seen && c ? t('seen', { d: date(me.seen) }) : ''].filter(Boolean).map(esc).join(' · ');
    const orders = me.orders.length
      ? `<ul class="acct-orders">${me.orders.map((o) => `<li><span class="acct-o-d">${esc(date(o.at))}</span><b>${esc(L(o.item))}</b><span class="acct-o-r">${num(o.rub)}${NB}${esc(t('rub'))}</span><i class="acct-st ${o.status === 'done' || o.status === 'paid' ? 'on' : o.status === 'pending' ? 'wait' : 'off'}">${esc(t(`st_${o.status}`))}</i></li>`).join('')}</ul>`
      : `<p class="acct-text">${esc(t('ordersNone'))}</p>`;
    root.innerHTML = `${noteHtml()}<div class="acct-cab">
<section class="panel acct-hero">${corners}
<div class="acct-face">${c ? `<img class="acct-face-img" src="${esc(c.portrait)}" alt="" width="160" height="160">` : `<img class="acct-face-img none" src="${K('ico/captains')}" alt="" width="96" height="96">`}<img class="acct-face-ring" src="${K('ui/ring_round')}" alt="" width="200" height="200"></div>
<div class="acct-who">${c ? `<p class="kicker">${esc(`${L(c.name)} · ${L(c.archetype)}`)}${me.online ? ` <i class="acct-st on">${esc(t('online'))}</i>` : ''}</p>` : ''}<h2 class="acct-name">${esc(me.name)}</h2>
${c ? `<div class="acct-chips"><span class="acct-chip"><img src="${K('ico/star')}" alt="" width="20" height="20">${esc(t('level', { n: c.level }))}</span>${c.glory ? `<span class="acct-chip"><img src="${K('ico/achievements')}" alt="" width="20" height="20">${esc(t('glory', { n: c.glory }))}</span>` : ''}<span class="acct-chip"><img src="${K('ico/doubloon')}" alt="" width="20" height="20">${esc(t('doubloons'))}: ${num(me.doubloons)}</span></div>${ship}` : `<p class="acct-text">${esc(t('noCaptain'))}</p>`}
${legacy}${dates ? `<p class="acct-dates">${dates}</p>` : ''}</div>
<div class="acct-go"><a class="btn-gold lg acct-play" href="${esc(data.play)}">${esc(t('play'))}</a><button type="button" class="btn-oak sm acct-out-btn">${esc(t('logout'))}</button></div></section>
<div class="acct-grid">
<section class="panel acct-sec"><h3><img src="${K('ico/locked')}" alt="" width="26" height="26">${esc(t('doors'))}</h3>
${row('ico/messages', t('mail'), mailVal, mailAct, mailForm)}
${me.email ? row('ico/scroll', t('pass'), state(me.hasPassword, t('passSet'), t('passNone')), `<button type="button" class="btn-oak sm" data-act="pass">${esc(t('passChange'))}</button>`, passForm) : ''}
${door('vk', VK_MARK, t('vk'), me.offers.vkid)}${door('telegram', TG_MARK, t('tg'), me.offers.telegram)}</section>
<section class="panel acct-sec acct-forum"><h3><img src="${K('ico/forum')}" alt="" width="26" height="26">${esc(t('forum'))}</h3><div class="acct-forum-in"><p class="acct-text">…</p></div></section>
<section class="panel acct-sec acct-buys"><h3><img src="${K('ico/doubloon')}" alt="" width="26" height="26">${esc(t('orders'))}</h3>${orders}<p><a class="btn-oak sm" href="${esc(data.root)}shop/">${esc(t('shop'))}</a></p></section>
</div></div>`;
    wire(token, me);
    void forum();
  }

  function wire(token, me) {
    root.querySelector('.acct-out-btn').addEventListener('click', () => {
      // (signed out of the site entirely: the forum reads the classic token first — client/src/forum/core.ts)
      store.del(KEY);
      store.del(OLD_KEY);
      mark();
      say(t('signedOut'));
      gate();
    });
    const toggle = (name) => {
      const f = root.querySelector(`[data-form=${name}]`);
      f.hidden = !f.hidden;
      if (!f.hidden) f.querySelector('input')?.focus();
    };
    root.querySelector('[data-act=mail]')?.addEventListener('click', () => toggle('mail'));
    root.querySelector('[data-act=pass]')?.addEventListener('click', () => toggle('pass'));
    root.querySelector('[data-act=resend]')?.addEventListener('click', async (e) => {
      busy(e.currentTarget, true);
      const r = await api('/account/verify', { auth: token, body: { lang: data.lang } });
      say(r.ok ? t('mailSent') : r.error, r.ok ? 'ok' : 'err');
      cabin();
    });
    const mf = root.querySelector('[data-form=mail]');
    mf?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = val(mf, 'email').trim(), password = val(mf, 'password');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fieldErr(mf, errText('That does not look like an e-mail address.'));
      if (password.length < 8) return fieldErr(mf, errText('A password needs at least 8 characters.'));
      const btn = mf.querySelector('.acct-submit');
      busy(btn, true);
      const r = await api('/auth/claim', { body: { token, email, password, ...guard() } });
      busy(btn, false);
      if (!r.ok) return fieldErr(mf, r.error);
      say(t('mailSaved'));
      cabin();
    });
    const pf = root.querySelector('[data-form=pass]');
    pf?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = val(pf, 'password');
      if (password.length < 8) return fieldErr(pf, errText('A password needs at least 8 characters.'));
      const btn = pf.querySelector('.acct-submit');
      busy(btn, true);
      const r = await api('/account/password', { auth: token, body: { old: val(pf, 'old'), password } });
      busy(btn, false);
      if (!r.ok) return fieldErr(pf, r.error);
      say(t('passSaved'));
      cabin();
    });
    root.querySelectorAll('[data-link]').forEach((b) => b.addEventListener('click', () => (b.dataset.link === 'vk' ? vkLink(token) : tgFlow(token))));
    root.querySelectorAll('[data-unlink]').forEach((b) => b.addEventListener('click', () => {
      const box = root.querySelector(`[data-confirm=${b.dataset.unlink}]`);
      box.hidden = false;
      box.querySelector('button')?.focus();
    }));
    root.querySelectorAll('[data-unlink-no]').forEach((b) => b.addEventListener('click', () => { root.querySelector(`[data-confirm=${b.dataset.unlinkNo}]`).hidden = true; }));
    root.querySelectorAll('[data-unlink-yes]').forEach((b) => b.addEventListener('click', async () => {
      busy(b, true);
      const r = await api('/account/unlink', { auth: token, body: { provider: b.dataset.unlinkYes } });
      say(r.ok ? t('unlinked2') : r.error, r.ok ? 'ok' : 'err');
      cabin();
    }));
    void me;
  }

  /** The forum's own view of her (client/src/forum/core.ts reads the classic token first, then this one). */
  async function forum() {
    const box = root.querySelector('.acct-forum-in');
    if (!box) return;
    const tok = store.get(OLD_KEY) || store.get(KEY);
    let me = null;
    try {
      const r = await fetch(`/api/forum/me?lang=${data.lang}`, { headers: { Authorization: `Bearer ${tok}` } });
      me = r.ok ? await r.json() : null;
    } catch { me = null; }
    if (!me?.user) { box.innerHTML = `<p class="acct-text">${esc(t('forumOff'))}</p><p><a class="btn-oak sm" href="${forumBase}">${esc(t('forum'))}</a></p>`; return; }
    const n = me.unread || { notifications: 0, messages: 0 };
    const badge = (x) => (x ? `<i class="acct-count">${x > 99 ? '99+' : x}</i>` : '');
    const link = (href, ico, label, count = 0) => `<a class="acct-flink" href="${href}"><img src="${K(ico)}" alt="" width="22" height="22"><span>${esc(label)}</span>${badge(count)}</a>`;
    box.innerHTML = `<p class="acct-text">${esc(t('forumAs', { name: me.user.name }))}</p><div class="acct-flinks">${link(`${forumBase}u/${me.user.id}`, 'ico/captains', t('forumProfile'))}${link(`${forumBase}n`, 'ico/bell', t('forumNotes'), n.notifications)}${link(`${forumBase}m`, 'ico/messages', t('forumPm'), n.messages)}${link(`${forumBase}new`, 'ico/new', t('forumNew'))}</div>`;
  }

  // ---------------------------------------------------------------------------------------------- the start

  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { mark(); if (!root.querySelector('.acct-tgbox')) store.get(KEY) ? cabin() : gate(); } });
  const h = new URLSearchParams(location.hash.slice(1));
  if (location.hash.length > 1) history.replaceState(null, '', location.pathname + location.search);
  if (h.get('verified') !== null) say(t('verified'));
  if (h.get('verify-failed') !== null) say(t('verifyFailed'), 'err');
  if (h.get('vkid') === 'linked') say(t('vkLinked'));
  if (h.get('vkid-error')) say(errText(h.get('vkid-error')), 'err');
  const fresh = h.get('token');
  if (fresh && fresh.length >= 20 && fresh.length <= 128) { signedIn(fresh); return; }
  if (h.get('reset')) { reset(h.get('reset')); return; }
  if (store.get(KEY)) { if (!onward()) void cabin(); return; }
  if (q.get('via') === 'vk') {
    void loadOffers().then((o) => (o.vk ? vkStart() : gate()));
    return;
  }
  void gate(q.has('reg') ? 'reg' : 'login');
})();
