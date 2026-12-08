// The new 3D GRAVETIDE's captains on this forum (forum post 201, Эдуард, 2026-12-08: «не возможно попасть на наш форум
// пока не зайдёшь в классическую игру! Вход (3D - 2D) игнорируется»). The forum is this server's, the 3D game has its
// own server and database (gravetide-nd, GAME_EDITION=3d); its token (localStorage 'gravetide3d.token', the same origin)
// is looked up here in that database, read-only (G3D_DB_PATH). A 3D captain who brought her classic account along
// (legacy_link) is that account on the forum — her posts, her name, her rank as before; one who began in 3D is a forum
// member of her own, numbered past every classic account (G3D_ID_BASE + her 3D id), so the two never meet.

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/** The forum ids of the 3D game's own captains begin here (the classic accounts are far below). */
export const G3D_ID_BASE = 1_000_000_000;

export interface G3dResume {
  resume(token: string): { accountId: number; name: string } | null;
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
  let linkOf: ReturnType<DatabaseSync['prepare']> | null = null;
  try {
    linkOf = db.prepare('SELECT old_account FROM legacy_link WHERE new_account = ?');
  } catch {
    /* a 3D database before the classic accounts were brought along */
  }
  return {
    resume(token: string) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 128) return null;
      let row: { id: number; name: string } | undefined;
      try {
        row = byToken.get(createHash('sha256').update(token).digest('hex')) as typeof row;
      } catch {
        return null; // (the 3D server's database busy or moved: she is a reader for this request)
      }
      if (!row) return null;
      const old = linkOf?.get(row.id) as { old_account: number } | undefined;
      if (old) return { accountId: old.old_account, name: classicName(old.old_account) ?? row.name };
      return { accountId: G3D_ID_BASE + row.id, name: row.name };
    },
  };
}
