// The new 3D GRAVETIDE's captains on this forum (forum post 201, Эдуард, 2026-12-08: «не возможно попасть на наш форум
// пока не зайдёшь в классическую игру! Вход (3D - 2D) игнорируется»). The forum is this server's, the 3D game has its
// own server and database (gravetide-nd, GAME_EDITION=3d); its token (localStorage 'gravetide3d.token', the same origin)
// is looked up here in that database, read-only (G3D_DB_PATH). A 3D captain who brought her classic account along
// (legacy_link) is that account on the forum — her posts, her name, her rank as before; one who began in 3D is a forum
// member of her own, numbered past every classic account (G3D_ID_BASE + her 3D id), so the two never meet.

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { GameLink } from './service.ts';

/** The forum ids of the 3D game's own captains begin here (the classic accounts are far below). */
export const G3D_ID_BASE = 1_000_000_000;

export interface G3dResume {
  resume(token: string): { accountId: number; name: string } | null;
  /** A 3D account's forum id and name (forum 212: who of the 3D game is online). */
  member(g3dId: number): { id: number; name: string } | null;
}

/** The reader of the 3D game's tokens; null when there is no such database here. `classicName` gives a linked
 *  account's classic name. */
export function g3dAuth(path: string | undefined, classicName: (id: number) => string | null): G3dResume | null {
  if (!path || !existsSync(path)) return null;
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(path, { readOnly: true });
  } catch (e) {
    console.warn('[forum] the 3D game database cannot be opened:', (e as Error).message);
    return null;
  }
  return fromDb(db, classicName);
}

/** (tests: any database with the 3D game's accounts and legacy_link tables) */
export function fromDb(db: DatabaseSync, classicName: (id: number) => string | null): G3dResume {
  const byToken = db.prepare('SELECT id, name FROM accounts WHERE token_hash = ?');
  const byId = db.prepare('SELECT id, name FROM accounts WHERE id = ?');
  let linkOf: ReturnType<DatabaseSync['prepare']> | null = null;
  try {
    linkOf = db.prepare('SELECT old_account FROM legacy_link WHERE new_account = ?');
  } catch {
    /* a 3D database before the classic accounts were brought along */
  }
  const asMember = (row: { id: number; name: string }): { accountId: number; name: string } => {
    const old = linkOf?.get(row.id) as { old_account: number } | undefined;
    if (old) return { accountId: old.old_account, name: classicName(old.old_account) ?? row.name };
    return { accountId: G3D_ID_BASE + row.id, name: row.name };
  };
  return {
    member(g3dId: number) {
      try {
        const row = byId.get(g3dId) as { id: number; name: string } | undefined;
        if (!row) return null;
        const m = asMember(row);
        return { id: m.accountId, name: m.name };
      } catch {
        return null;
      }
    },
    resume(token: string) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 128) return null;
      let row: { id: number; name: string } | undefined;
      try {
        row = byToken.get(createHash('sha256').update(token).digest('hex')) as typeof row;
      } catch {
        return null; // (the 3D server's database busy or moved: she is a reader for this request)
      }
      if (!row) return null;
      return asMember(row);
    },
  };
}

/** Who of the 3D game is aboard now (forum 212, Эдуард: «на форуме не ведётся статистика игроков онлайн для 2D и 3D»):
 *  the 3D server's own «в сети» with its accounts, asked on this machine every half minute (never on a forum request),
 *  as forum members (`member`). Empty until the first answer and when the 3D server is down. */
export interface G3dPresence {
  ids(): number[];
  has(id: number): boolean;
  name(id: number): string | null;
  stop(): void;
}

export function g3dPresence(url: string, auth: G3dResume, every = 30_000): G3dPresence {
  let ids: number[] = [];
  let names = new Map<number, string>();
  let busy = false;
  const poll = async (): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const d = (await r.json()) as { accs?: unknown };
      if (r.ok && Array.isArray(d.accs)) {
        const next = new Map<number, string>();
        for (const a of d.accs) if (Number.isInteger(a)) { const m = auth.member(a as number); if (m) next.set(m.id, m.name); }
        names = next;
        ids = [...next.keys()];
      }
    } catch {
      ids = [];
      names = new Map();
    } finally {
      busy = false;
    }
  };
  void poll();
  const timer = setInterval(() => void poll(), every);
  timer.unref?.();
  return { ids: () => ids, has: (id) => names.has(id), name: (id) => names.get(id) ?? null, stop: () => clearInterval(timer) };
}

/** The forum's view of the game with the 3D game's captains aboard added: the online dot, «кто в сети», the count. */
export function withG3d(link: GameLink, on: Pick<G3dPresence, 'ids' | 'has' | 'name'> | null): GameLink {
  if (!on) return link;
  const all = (): number[] => [...new Set([...(link.onlineIds?.() ?? []), ...on.ids()])];
  return {
    ...link,
    online: (id) => link.online(id) || on.has(id),
    inGame: () => all().length,
    onlineIds: all,
    accountName: (id) => link.accountName(id) ?? on.name(id),
  };
}
