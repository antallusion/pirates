// GRAVETIDE website: the reveal on scroll, the phone menu and the bestiary's filters. No libraries.

/** A face in its ring for the pages' scripts (the rating, the shop): the same markup as the game's and the built pages'
 *  (shared/src/data/portraitfit.ts avatarHtml; owner, 2026-10-26: «все лица должны находиться четко во фрейме»). `fit`
 *  the face's background size and position (the page's data: tools/site/build.ts avatarData), `ring` the ring's place in
 *  the box ({ url, hole, w, h, left, top }: shares of the box's side), `size` the box's side (a CSS length). */
window.gtAvatar = ({ src, fit, ring, size, cls = '', attrs = '' }) => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pct = (v) => `${Math.round(v * 10000) / 100}%`;
  const hole = ring ? ring.hole : 1;
  const inset = pct((1 - hole) / 2);
  const bg = src ? `;background-image:url('${esc(src).replace(/'/g, '%27')}');background-size:${fit ? fit.size : 'cover'};background-position:${fit ? fit.pos : '50% 20%'}` : '';
  const face = `<span class="pav-face" style="left:${inset};top:${inset};width:${pct(hole)};height:${pct(hole)}${bg}"></span>`;
  const r = ring && ring.url ? `<img class="pav-ring" src="${esc(ring.url)}" alt="" loading="lazy" decoding="async" style="left:${pct(ring.left)};top:${pct(ring.top)};width:${pct(ring.w)};height:${pct(ring.h)}">` : '';
  return `<span class="pav${ring ? (ring.url ? '' : ' pav-rim') : ' pav-bare'}${cls ? ` ${cls}` : ''}"${size ? ` style="--pav:${esc(size)}"` : ''}${attrs ? ` ${attrs}` : ''}>${face}${r}</span>`;
};

(() => {
  const d = document;
  // An old link into the game at the root (a reset, a verified address, a login token, Telegram's data) goes on to /play.
  if ((location.pathname === '/' || location.pathname === '/site/') && location.hash.length > 1) { location.replace('/play' + location.search + location.hash); return; }
  d.documentElement.classList.add('js');

  // Blocks rise into view as they are scrolled to (the stylesheet keeps them still under reduced motion).
  const items = d.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach((el) => io.observe(el));
  } else items.forEach((el) => el.classList.add('in'));

  // The home page's trailer over its poster (tools/site/trailer.mjs): never for reduced motion, Save-Data or a slow line
  // (the poster stays); the cut that fits the screen (upright phones: the tall crop; small screens: the lighter one);
  // shown once it plays, held still while off-screen or in a hidden tab.
  const film = d.querySelector('.hero-vid');
  const net = navigator.connection;
  if (film && !matchMedia('(prefers-reduced-motion: reduce)').matches && !(net && (net.saveData || /(^|-)2g$|^3g$/.test(net.effectiveType || '')))) {
    const cut = matchMedia(film.dataset.tall).matches ? 'v' : matchMedia('(max-width: 1000px)').matches ? '960' : '1280';
    for (const [ext, type] of [['webm', 'video/webm; codecs="vp9"'], ['mp4', 'video/mp4']]) {
      const s = d.createElement('source');
      s.src = `${film.dataset.film}-${cut}.${ext}`;
      s.type = type;
      film.append(s);
    }
    film.muted = true;
    film.addEventListener('playing', () => film.classList.add('on'), { once: true });
    let seen = true;
    const go = () => { if (seen && !d.hidden) film.play().catch(() => {}); else film.pause(); };
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }).observe(film);
    d.addEventListener('visibilitychange', go);
    film.load();
    go();
  }

  // «Играть» (owner, 2026-12-11): a signed-in captain (the 3D game's token here) goes straight into the 3D game; signed
  // out, the account page first (it sends her on once she is in). Another tab's sign-in or sign-out marks this page too.
  const signedIn = () => { try { return !!localStorage.getItem('gravetide3d.token'); } catch { return false; } };
  const markAcct = () => {
    const on = signedIn();
    d.documentElement.classList.toggle('acct-in', on);
    d.querySelectorAll('a[data-play]').forEach((a) => {
      if (!a.dataset.out) a.dataset.out = a.getAttribute('href');
      a.setAttribute('href', on ? '/__version/new' : a.dataset.out);
    });
  };
  markAcct();
  addEventListener('storage', (e) => { if (e.key === 'gravetide3d.token' || e.key === null) markAcct(); });
  d.addEventListener('acct:change', markAcct);

  // «Play with VK»: on the web VK ID signs in and opens the game; inside VK's own webview the Mini App opens instead.
  if (/VKApp|VKAndroidApp|vkclient/i.test(navigator.userAgent) || /(^|[?&])vk_[a-z_]+=/.test(location.search))
    d.querySelectorAll('a[data-vk]').forEach((a) => { a.href = 'https://vk.com/app54838627'; });

  // The header's links, priority+: on a wide screen the links that do not fit leave the bar one by one (the lowest
  // data-pri first, the page's own never) and wait in the burger's drawer; on a phone (≤900 px) the drawer holds all.
  // Re-fitted on a resize, when the fonts land and when the end of the row changes (the forum's member button).
  const hdr = d.querySelector('.hdr');
  const burger = d.querySelector('.hdr-burger');
  const nav = d.getElementById('nav');
  const setOpen = (open) => {
    hdr.classList.toggle('open', open);
    burger?.setAttribute('aria-expanded', String(open));
    if (open) d.dispatchEvent(new CustomEvent('hdr:open'));
  };
  burger?.addEventListener('click', () => setOpen(!hdr.classList.contains('open')));
  d.addEventListener('click', (e) => { if (hdr?.classList.contains('open') && !e.target.closest('.hdr-burger, .hdr-drawer')) setOpen(false); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hdr?.classList.contains('open')) { setOpen(false); burger?.focus(); } });
  d.addEventListener('hdr:close', () => setOpen(false));
  if (hdr && nav) {
    const bar = [...nav.children];
    const drawer = [...d.querySelectorAll('.hdr-drawer nav a')];
    // The groups' drop-downs (Мир игры: the bestiary, the captains, the fleet): open on a hover with a mouse, on a tap
    // or Enter always; one at a time, shut by a click elsewhere or Escape.
    const dds = [...nav.querySelectorAll('.hdr-dd')];
    const shut = (except) => dds.forEach((dd) => { if (dd !== except) { dd.classList.remove('open'); dd.querySelector('.hdr-dd-btn')?.setAttribute('aria-expanded', 'false'); } });
    dds.forEach((dd) => {
      const btn = dd.querySelector('.hdr-dd-btn');
      btn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !dd.classList.contains('open');
        shut(dd);
        dd.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });
    d.addEventListener('click', (e) => { if (!e.target.closest('.hdr-dd')) shut(null); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(null); });
    const order = bar.map((a, i) => i).filter((i) => !bar[i].classList.contains('on')).sort((a, b) => bar[a].dataset.pri - bar[b].dataset.pri);
    const phone = matchMedia('(max-width: 900px)');
    const need = () => {
      const shown = bar.filter((a) => !a.classList.contains('off'));
      return shown.reduce((s, a) => s + a.offsetWidth, 0) + Math.max(0, shown.length - 1) * (parseFloat(getComputedStyle(nav).columnGap) || 0);
    };
    const fit = () => {
      bar.forEach((a) => a.classList.remove('off'));
      hdr.classList.remove('more');
      if (!phone.matches) {
        for (const i of order) {
          if (need() <= nav.clientWidth) break;
          bar[i].classList.add('off');
          hdr.classList.add('more');
        }
      }
      const offK = new Set(bar.filter((b) => b.classList.contains('off')).map((b) => b.dataset.k));
      drawer.forEach((a) => a.classList.toggle('more', offK.has(a.dataset.k)));
      if (!phone.matches && !hdr.classList.contains('more') && hdr.classList.contains('open')) setOpen(false);
    };
    let queued = false;
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fit(); }); } };
    fit();
    addEventListener('resize', ask);
    d.fonts?.ready.then(ask);
    if ('ResizeObserver' in window) new ResizeObserver(ask).observe(d.querySelector('.hdr-end'));
  }

  // The features' banners: each one sticks to the top and the next slides over it; the one beneath sinks back
  // (--p: how far the next has come over it) and a banner's art settles as it rises into view (--e).
  const bnrs = [...d.querySelectorAll('.bnr')];
  if (bnrs.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const cards = bnrs.map((b) => b.querySelector('.bnr-card'));
    let queued = false;
    const frame = () => {
      queued = false;
      const h = innerHeight;
      bnrs.forEach((b, i) => {
        const top = b.getBoundingClientRect().top;
        const e = Math.min(1, Math.max(0, 1 - top / h));
        const next = bnrs[i + 1];
        const p = next ? Math.min(1, Math.max(0, 1 - next.getBoundingClientRect().top / h)) : 0;
        cards[i].style.setProperty('--p', p.toFixed(3));
        cards[i].style.setProperty('--e', e.toFixed(3));
      });
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    frame();
  }

  // The creature strips turn by themselves, a card every few seconds, back to the first after the last; a hand on
  // them (a hover, a touch, a scroll of their own) holds them a while. Swiping stays the browser's own.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const s of d.querySelectorAll('.strip[data-auto]')) {
      let holdUntil = 0;
      const hold = (ms) => { holdUntil = Date.now() + ms; };
      s.addEventListener('pointerenter', () => hold(1e9));
      s.addEventListener('pointerleave', () => hold(2500));
      s.addEventListener('touchstart', () => hold(6000), { passive: true });
      s.addEventListener('wheel', () => hold(6000), { passive: true });
      s.addEventListener('focusin', () => hold(1e9));
      s.addEventListener('focusout', () => hold(2500));
      setInterval(() => {
        if (Date.now() < holdUntil || d.hidden) return;
        const r = s.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const card = s.firstElementChild;
        const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(s).columnGap || '0') : s.clientWidth;
        const atEnd = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4;
        s.scrollTo({ left: atEnd ? 0 : s.scrollLeft + step, behavior: 'smooth' });
      }, 3200);
    }
  }

  // The bestiary: a group chip, a name and any tiers pressed.
  const grid = d.getElementById('cgrid');
  if (grid) {
    const cards = [...grid.children];
    const chips = [...d.querySelectorAll('.chip')];
    const coins = [...d.querySelectorAll('.coinbtn')];
    const input = d.querySelector('.search input');
    const empty = d.querySelector('.empty');
    let group = new URLSearchParams(location.search).get('g') || '';
    const apply = () => {
      const q = (input.value || '').trim().toLowerCase();
      const tiers = coins.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.t);
      let shown = 0;
      for (const c of cards) {
        const ok = (!group || c.dataset.group === group) && (!q || c.dataset.name.includes(q)) && (!tiers.length || tiers.includes(c.dataset.tier));
        c.hidden = !ok;
        if (ok) { shown++; c.classList.add('in'); }
      }
      empty.hidden = shown > 0;
      chips.forEach((ch) => ch.classList.toggle('on', ch.dataset.g === group));
    };
    chips.forEach((ch) => ch.addEventListener('click', () => { group = ch.dataset.g; apply(); }));
    coins.forEach((c) => c.addEventListener('click', () => { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); apply(); }));
    input.addEventListener('input', apply);
    if (group) apply();
  }

  // The fleet (forum post 28): a list chip shows one list; a sort chip orders each list's cards by rank, hold or speed.
  const fleet = [...d.querySelectorAll('.fleet-sec')];
  if (fleet.length) {
    const fl = [...d.querySelectorAll('[data-fl]')];
    const so = [...d.querySelectorAll('[data-sort]')];
    fl.forEach((ch) => ch.addEventListener('click', () => {
      fl.forEach((x) => x.classList.toggle('on', x === ch));
      for (const s of fleet) s.hidden = !!ch.dataset.fl && s.dataset.list !== ch.dataset.fl;
    }));
    so.forEach((ch) => ch.addEventListener('click', () => {
      so.forEach((x) => x.classList.toggle('on', x === ch));
      const k = ch.dataset.sort;
      for (const s of fleet) {
        const box = s.querySelector('.ships');
        const cards = [...box.children];
        cards.sort((a, b) => (k === 'rank' ? a.dataset.rank - b.dataset.rank : b.dataset[k] - a.dataset[k]));
        for (const c of cards) { c.classList.add('in'); box.appendChild(c); }
      }
    }));
  }
})();
