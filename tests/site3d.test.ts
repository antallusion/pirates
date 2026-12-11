// The website is the 3D game's (owner, 2026-12-11: «так же надо все вкладки сайта обновить, всех существ, корабли вообще
// все должно быть 3д и энциклопедия тоже. больше никакого 2д. и магазин должен быть тоже ток для 3д»): the content pages
// are built from the 3D game's tables (tools/site/g3d.ts) and show the 3D client's pictures alone (/g3d-assets/…, the
// site's own kit and its photographs of the 3D client), the encyclopedia opens with «Как играть в 3D» and words the
// book's hints for the 3D client, the shop asks the 3D server (/api/g3d/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDE_3D, g3dImg } from '../tools/site/guide3d.ts';
import { searchIndex, to3d } from '../tools/site/guide.ts';
import { CAPTAIN_IDS, SHIP_CLASSES, UNITS, art3d, captainFace3d, shipPhoto3d, unitFace3d } from '../tools/site/g3d.ts';

const SITE = join(import.meta.dirname, '..', 'site');
const read = (p: string) => readFileSync(join(SITE, p), 'utf8');
const main = (p: string) => read(p).match(/<main>([\s\S]*)<\/main>/)?.[1] ?? '';
const CONTENT = ['creatures/index.html', 'creatures/crab.html', 'creatures/kraken_spawn.html', 'captains/index.html', 'ships/index.html', 'pass/index.html', 'shop/index.html', 'guide/index.html', 'guide/sea-sailing.html', 'guide/g3d-ring.html', 'guide/reference/creature.html', 'guide/reference/ship.html', 'guide/reference/item.html', 'guide/reference/building.html', 'guide/reference/good.html'];
const BOTH = CONTENT.flatMap((p) => [p, `en/${p}`]).filter((p) => existsSync(join(SITE, p)));

test('the content pages show no picture of the top-down game: the 3D client’s, the site kit’s, its 3D photographs', () => {
  assert.ok(BOTH.length >= 28);
  for (const p of BOTH) {
    const m = main(p);
    assert.doesNotMatch(m, /(?:src="|url\(')\/assets\//, `${p}: an old game's picture`);
    assert.doesNotMatch(m, /"\/assets\/(?:units|ships|guide|portraits)\//, `${p}: an old game's picture in its data`);
  }
  // each creature its figure's photograph, each listed hull her own at sea, each captain her figure's face
  const best = main('creatures/index.html');
  for (const id of Object.keys(UNITS)) assert.ok(best.includes(unitFace3d(id)), id);
  const fleet = main('ships/index.html');
  const listed = (Object.values(SHIP_CLASSES) as unknown as { id: string; list?: string }[]).filter((s) => s.list);
  assert.ok(listed.length > 80);
  for (const s of listed) assert.ok(shipPhoto3d(s.id) && fleet.includes(shipPhoto3d(s.id)!), s.id);
  const caps = main('captains/index.html');
  for (const id of CAPTAIN_IDS) assert.ok(caps.includes(captainFace3d(id)), id);
  // the pictures named are the 3D client's files
  const client = join(import.meta.dirname, '..', '..', 'gravetide-3d', 'assets');
  if (existsSync(client)) for (const m of new Set([...best.matchAll(/\/g3d-assets\/([\w/.-]+)/g)].map((x) => x[1]))) assert.ok(existsSync(join(client, m)), m);
});

test('art3d: a unit is its figure, a ship her photograph, an icon the client’s copy — never the old file', () => {
  assert.equal(art3d('unit.crab'), unitFace3d('crab'));
  assert.equal(art3d('unit.crab_atk'), null, 'one photograph a figure: no second pose');
  assert.match(art3d('ship.brig') ?? '', /^\/g3d-assets\/ui\/ships3d\/brig\.webp$/);
  assert.match(art3d('portrait.corsair') ?? '', /^\/g3d-assets\/ui\/avatars\/cap_/);
  assert.match(art3d('icon.ui_hourglass') ?? '', /^\/g3d-assets\/ui\/old\/(?:icons|sea)\//);
  assert.equal(art3d('bg.deck_man_o_war'), null, 'the 2D game’s deck: none');
});

test('the shop sells the 3D game’s goods through its server: /api/g3d/', () => {
  for (const p of ['shop/index.html', 'en/shop/index.html']) {
    const data = JSON.parse(read(p).match(/<script type="application\/json" id="shop-data">([\s\S]*?)<\/script>/)![1]) as { api: string; cos: { portraits: Record<string, string> }; art: Record<string, string | null>; sea: { tex: unknown; hulls: { src: string }[] } };
    assert.equal(data.api, '/api/g3d/');
    for (const id of CAPTAIN_IDS) assert.equal(data.cos.portraits[id], captainFace3d(id));
    for (const v of Object.values(data.art)) if (v) assert.ok(v.startsWith('/g3d-assets/') || v.startsWith('/site/'), v);
    assert.equal(data.sea.tex, null);
    for (const h of data.sea.hulls) assert.ok(h.src.startsWith('/g3d-assets/ui/old/ships/'), h.src);
  }
  const js = readFileSync(join(SITE, 'js', 'shop.js'), 'utf8');
  assert.match(js, /const API = data\.api \|\| '\/api\/site\/'/);
  assert.match(js, /path\.replace\(\/\^\\\/api\\\/site\\\/\/, API\)/);
});

test('the encyclopedia opens with «Как играть в 3D»: its articles in both tongues, each step a photograph of the 3D client', () => {
  assert.ok(GUIDE_3D.length >= 8);
  for (const lang of ['ru', 'en'] as const) {
    const ix = read(`${lang === 'en' ? 'en/' : ''}guide/index.html`);
    assert.ok(ix.indexOf('id="g3d"') > 0 && ix.indexOf('id="g3d"') < ix.indexOf('id="sea"'), `${lang}: the 3D section first`);
    const titles = new Set(searchIndex(lang).a.map((a) => a.t));
    for (const a of GUIDE_3D) {
      const html = read(`${lang === 'en' ? 'en/' : ''}guide/${a.id}.html`);
      assert.ok(html.includes(lang === 'ru' ? a.title[1] : a.title[0]), a.id);
      assert.equal((html.match(/class="slide"/g) ?? []).length, a.slides.length, a.id);
      assert.ok(titles.has(lang === 'ru' ? a.title[1] : a.title[0]), `${lang} search: ${a.id}`);
      for (const s of a.slides) assert.ok(html.includes(g3dImg(s.img)), `${a.id}: ${s.img}`);
    }
  }
  for (const a of GUIDE_3D) for (const s of a.slides) {
    assert.ok(existsSync(join(SITE, 'img', 'g3d', `${s.img}.webp`)), s.img);
    assert.doesNotMatch(s.text[1].replace(/\b(?:Enter|Esc)\b/g, ''), /[a-z]{3}/, `${a.id}: Latin in the Russian`); // (the keys' own names aside)
  }
  assert.match(read('sitemap.xml'), /<loc>https:\/\/gravetidegame\.com\/site\/guide\/g3d-ring\.html<\/loc>/);
});

test('the book’s hints worded for the 3D client: the ring of actions, no keys of the 2D client', () => {
  assert.equal(to3d('У логова тварей панель действий предложит «Штурм» (клавиша L): бой на гексах.'), 'У логова тварей круг действий предложит «Штурм»: бой на гексах.');
  assert.equal(to3d('Near a feature of an island the action bar offers «Land» (key L).'), 'Near a feature of an island the ring of actions offers «Land».');
  assert.equal(to3d('Откройте «Команду» (клавиша O, в море — «⋯» → «Армия»).'), 'Откройте окно «Капитан».');
  for (const p of ['guide/explore-dig.html', 'guide/army-stacks.html', 'guide/sea-helm.html', 'en/guide/army-stacks.html']) {
    if (!existsSync(join(SITE, p))) continue;
    const m = main(p);
    assert.doesNotMatch(m, /\((?:клавиша|key) [A-Z]/, p);
    assert.doesNotMatch(m, /панел[ьи] действий|action bar|«Команд[аеуы]»|«The Company»/, p);
  }
});

test('no «2D» and no «classic» in the content of the site’s pages', () => {
  for (const p of BOTH) assert.doesNotMatch(main(p).replace(/<[^>]+>/g, ' '), /\b(?:2D|2Д)\b|классическ|\bclassic\b/i, p);
});
