// Forum post 201 (Эдуард, 2026-12-08: «не возможно попасть на наш форум пока не зайдёшь в классическую игру! Вход (3D -
// 2D) игнорируется»): the 3D game's token signs its captain in to the forum (server/src/forum/g3dauth.ts) — a captain
// who brought her classic account along as that account, one who began in 3D as a member of her own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fromDb, G3D_ID_BASE } from '../server/src/forum/g3dauth.ts';

const h = (t: string) => createHash('sha256').update(t).digest('hex');

function g3dDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, token_hash TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL);
    CREATE TABLE legacy_link (new_account INTEGER PRIMARY KEY, old_account INTEGER NOT NULL UNIQUE, old_name TEXT NOT NULL, linked_at INTEGER NOT NULL, granted_at INTEGER);`);
  db.prepare('INSERT INTO accounts (id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, 0, 0)').run(7, 'Эдуард3D', h('tok-of-the-linked-captain-1234'));
  db.prepare('INSERT INTO accounts (id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, 0, 0)').run(9, 'Новичок', h('tok-of-a-new-3d-captain-56789'));
  db.prepare('INSERT INTO legacy_link (new_account, old_account, old_name, linked_at) VALUES (7, 161, ?, 0)').run('Эдуард');
  return db;
}

test('forum 201: a 3D captain linked to her classic account is that account on the forum', () => {
  const a = fromDb(g3dDb(), (id) => (id === 161 ? 'Эдуард' : null));
  assert.deepEqual(a.resume('tok-of-the-linked-captain-1234'), { accountId: 161, name: 'Эдуард' });
});

test('forum 201: a captain who began in 3D is a member of her own, past every classic id', () => {
  const a = fromDb(g3dDb(), () => null);
  assert.deepEqual(a.resume('tok-of-a-new-3d-captain-56789'), { accountId: G3D_ID_BASE + 9, name: 'Новичок' });
});

test('forum 201: an unknown or malformed token is nobody', () => {
  const a = fromDb(g3dDb(), () => null);
  assert.equal(a.resume('no-such-token-at-all-000000'), null);
  assert.equal(a.resume('short'), null);
  assert.equal(a.resume(undefined as unknown as string), null);
});

test('forum 212: the 3D game’s captains aboard count on the forum — the dot, the list, the number, no one twice', async () => {
  const { withG3d } = await import('../server/src/forum/g3dauth.ts');
  const { NO_GAME } = await import('../server/src/forum/service.ts');
  const classic = { ...NO_GAME, online: (id: number) => id === 5, onlineIds: () => [5, 161], inGame: () => 2, accountName: (id: number) => (id === 5 ? 'Пять' : null) };
  const on = { ids: () => [161, G3D_ID_BASE + 9], has: (id: number) => id === 161 || id === G3D_ID_BASE + 9, name: (id: number) => (id === G3D_ID_BASE + 9 ? 'Новичок' : null) };
  const l = withG3d(classic, on);
  assert.equal(l.inGame(), 3);
  assert.deepEqual(l.onlineIds!().sort(), [5, 161, G3D_ID_BASE + 9].sort());
  assert.equal(l.online(G3D_ID_BASE + 9), true);
  assert.equal(l.online(7), false);
  assert.equal(l.accountName(G3D_ID_BASE + 9), 'Новичок');
  assert.equal(withG3d(classic, null), classic);
});

test('forum 212: a 3D account read as a forum member', () => {
  const a = fromDb(g3dDb(), (id) => (id === 161 ? 'Эдуард' : null));
  assert.deepEqual(a.member(7), { id: 161, name: 'Эдуард' });
  assert.deepEqual(a.member(9), { id: G3D_ID_BASE + 9, name: 'Новичок' });
  assert.equal(a.member(404), null);
});
