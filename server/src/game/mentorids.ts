// Who the «Наставники» are (mentors.ts), for the tables (owner, 2026-11-28; a captain on the forum: «Мэй» stands in the
// ratings and spoils them for the real players). The three sail as ordinary sessions and their saves are kept like any
// captain's, so every board, table, hall and «first on the seas» asks here and leaves them out.
//  - by account: the ids they sign in under (written by mentors.ts at each welcome, kv `mentors:accounts`), or, before
//    that, the accounts holding their names;
//  - by name: their names now and the names they were made under (a record that keeps only a name).
// A leaf module (no game imports) so that any table may ask without a cycle.

import type { Game } from './Game.ts';

/** Their names, and the names their accounts were made under (mentors.ts MENTORS takes them from here). */
export const MENTOR_IDS = [
  { name: 'Сильвер', was: 'Наставник Сильвер' },
  { name: 'Мэй', was: 'Наставница Мэй' },
  { name: 'Гром', was: 'Наставник Гром' },
] as const;

const NAMES = new Set<string>(MENTOR_IDS.flatMap((m) => [m.name, m.was]));
export const MENTOR_ACCOUNTS_KEY = 'mentors:accounts';
/** How long the accounts read are trusted (wall ms). */
const TTL = 60_000;

/** A mentor's name (now or as made). */
export function isMentorName(name: string | null | undefined): boolean {
  return typeof name === 'string' && NAMES.has(name.trim());
}

const cache = new WeakMap<Game, { at: number; set: Set<number> }>();

/** The mentors' accounts: those they signed in under, else whoever holds the name. */
export function mentorAccounts(game: Game): Set<number> {
  const now = Date.now();
  const c = cache.get(game);
  if (c && now - c.at < TTL) return c.set;
  const set = new Set<number>();
  const known = game.db.getKv<Record<string, number>>(MENTOR_ACCOUNTS_KEY) ?? {};
  for (const m of MENTOR_IDS) {
    const id = known[m.name];
    if (typeof id === 'number' && id > 0) set.add(id);
    else {
      const row = game.db.accountByName(m.name);
      if (row) set.add(row.id);
    }
  }
  cache.set(game, { at: now, set });
  return set;
}

/** Read the accounts afresh (a mentor has just signed in). */
export const forgetMentorAccounts = (game: Game): void => void cache.delete(game);

/** A mentor's account. */
export function isMentorAccount(game: Game, acc: number | string): boolean {
  return mentorAccounts(game).has(Number(acc));
}

/** A mentor by either: the one check every table makes (`name` where the record keeps one). */
export function isMentor(game: Game, acc: number | string | null | undefined, name?: string | null): boolean {
  return (acc !== null && acc !== undefined && isMentorAccount(game, acc)) || isMentorName(name);
}
