// The website's account page (owner, 2026-12-11: «на сайте вместо играть в 3d или классика должна быть регистрация и
// личный кабинет игрока … пушим 3d везде, классику можно там где-то внизу показывать и на главной поменяй видос»):
// the page in both tongues, never indexed nor in the map; the header and the home page lead to the account and the 3D
// game, the classic only at the foot; the new trailer; the Russian words without Latin; the classic server hands the 3D
// server's «Войти через Телеграм» on (the bot's one receiver).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TelegramService, fakeBotApi, loginTag } from '../server/src/telegram.ts';
import type { FetchFn, TgUpdate } from '../server/src/telegram.ts';
import { makeGame } from './helpers.ts';

const SITE = join(import.meta.dirname, '..', 'site');
const read = (p: string) => readFileSync(join(SITE, p), 'utf8');

test('the account page in both tongues: noindex, out of the sitemap, its words in the page', () => {
  for (const p of ['account/index.html', 'en/account/index.html']) {
    assert.ok(existsSync(join(SITE, p)), p);
    const h = read(p);
    assert.match(h, /<meta name="robots" content="noindex, follow">/, p);
    assert.match(h, /id="acct-data"/);
    assert.match(h, /\/site\/js\/account\.js/);
  }
  assert.doesNotMatch(read('sitemap.xml'), /\/account\//);
  const data = JSON.parse(/<script type="application\/json" id="acct-data">(.*?)<\/script>/s.exec(read('account/index.html'))![1]) as { t: Record<string, string>; err: Record<string, string>; play: string };
  assert.equal(data.play, '/__version/new');
  const allowed = /GRAVETIDE|VK|Telegram|3D|2D/g;
  for (const [k, v] of [...Object.entries(data.t), ...Object.entries(data.err)]) assert.doesNotMatch(v.replace(allowed, '').replace(/\{\w+\}/g, ''), /[A-Za-z]/, `RU ${k}: ${v}`);
  const en = JSON.parse(/<script type="application\/json" id="acct-data">(.*?)<\/script>/s.exec(read('en/account/index.html'))![1]) as { t: Record<string, string> };
  assert.deepEqual(Object.keys(en.t).sort(), Object.keys(data.t).sort(), 'RU and EN have the same words');
});

test('the header and the home page: sign in or up, then the 3D game; the classic at the foot; the new trailer', () => {
  for (const [p, lang] of [['index.html', 'ru'], ['en/index.html', 'en'], ['creatures/index.html', 'ru']] as const) {
    const h = read(p);
    const head = /<header class="hdr">.*?<\/header>/s.exec(h)![0];
    const acct = lang === 'ru' ? '/site/account/' : '/site/en/account/';
    assert.ok(head.includes(`href="${acct}"`), `${p}: the account`);
    assert.ok(head.includes('href="/__version/new"'), `${p}: the 3D game when signed in`);
    assert.ok(!head.includes('/__version/old'), `${p}: no classic in the header`);
    assert.ok(!head.includes('/auth/vkid/start'), `${p}: VK signs in to the 3D game on the account page`);
    const foot = /<footer class="ftr">.*?<\/footer>/s.exec(h)![0];
    assert.ok(foot.includes('href="/__version/old"'), `${p}: the classic at the foot`);
    assert.match(h, /localStorage\.getItem\('gravetide3d\.token'\)/, `${p}: marked before it paints`);
  }
  const home = read('index.html');
  assert.match(home, /youtube-nocookie\.com\/embed\/nQ_FhgUIZow/);
  assert.match(/<div class="hero-cta">.*?<\/div>/s.exec(home)![0], /\/site\/account\/\?reg&amp;play/);
});

test('the classic server hands the 3D server\'s «Войти через Телеграм» on: /start login_g3d-… and its code', async () => {
  const anne = { id: 4242, first_name: 'Anne', language_code: 'ru' };
  const nonce = 'g3d-AbCdEfGhIjKlMnOpQrStUvWx';
  assert.equal(loginTag({ message: { from: anne, chat: { id: 1, type: 'private' }, text: `/start login_${nonce}` } }), 'g3d');
  assert.equal(loginTag({ callback_query: { id: 'c', from: anne, data: `tgc:${nonce}:123` } } as TgUpdate), 'g3d');
  assert.equal(loginTag({ message: { from: anne, chat: { id: 1, type: 'private' }, text: '/start login_AbCdEfGhIjKlMnOpQrStUvWx' } }), null);
  const { game, db } = makeGame();
  const sent: string[] = [];
  const forwardFetch: FetchFn = async (_u, init) => {
    sent.push(init.body);
    return { ok: true, status: 200, json: async () => ({ ok: true }) } as unknown as { json(): Promise<unknown> };
  };
  const calls: { method: string; params: Record<string, unknown> }[] = [];
  const tg = new TelegramService({ db, auth: game.auth, game, token: '123456:TEST-token_for-the-fake-bot', fetch: fakeBotApi(calls), publicUrl: 'https://gravetidegame.com', webappUrl: 'https://tg.gravetidegame.com', forward: { g3d: 'http://127.0.0.1:58541/' }, forwardFetch, log: () => {} });
  await tg.handleUpdate({ message: { from: anne, chat: { id: anne.id, type: 'private' }, text: `/start login_${nonce}` } });
  assert.equal(sent.length, 1, 'handed on');
  assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 0, 'not answered here');
  // its own sign-in stays its own
  const own = tg.start('1.2.3.4');
  assert.ok(!('error' in own));
  if (!('error' in own)) {
    await tg.handleUpdate({ message: { from: anne, chat: { id: anne.id, type: 'private' }, text: `/start login_${own.nonce}` } });
    assert.equal(sent.length, 1);
    assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 1);
  }
});
