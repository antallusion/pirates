// The «Наставники» stand on no table (owner, 2026-11-28; a captain on the forum: «Мэй» in the ratings spoils them for the
// real players; server/src/game/mentorids.ts). Three mentors with the best numbers on the server — one by her name now,
// one by the name she was made under, one known only by the account mentors.ts wrote — and one real captain: every
// board, table, hall and first shows the captain alone.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MENTOR_ACCOUNTS_KEY, forgetMentorAccounts, isMentor, isMentorName } from '../server/src/game/mentorids.ts';
import { MENTORS } from '../server/src/game/mentors.ts';
import { BOARDS, SiteRating } from '../server/src/game/siterating.ts';
import type { GuildRow, RatingRow } from '../server/src/game/siterating.ts';
import { monthOf } from '../shared/src/data/pvprank.ts';
import { buildSeason, forgetPvpRank, monthTable, pvpRankView, rankOf } from '../server/src/game/pvprank.ts';
import { weekNumber } from '../shared/src/data/renown.ts';
import { weeklyView } from '../server/src/game/renown.ts';
import { STAT_NAMES } from '../shared/src/data/seasons.ts';
import { closeSeason, seasonId, seasonView } from '../server/src/game/seasons.ts';
import { arenaView, forgetArena } from '../server/src/game/arena.ts';
import { BOSSES } from '../shared/src/data/bosses.ts';
import { legendsView } from '../server/src/game/legends.ts';
import { weekBoard as diceBoard } from '../server/src/game/dice.ts';
import { fishRecords } from '../server/src/game/fishing.ts';
import { join, makeGame } from './helpers.ts';

const MENTOR_NAMES = ['Мэй', 'Наставник Сильвер', 'Капитан 77'];
const noMentor = (names: readonly string[], where: string) => {
  for (const n of names) assert.ok(!MENTOR_NAMES.includes(n), `${where}: ${n} is a mentor`);
};

function world() {
  const g = makeGame();
  const { game, db } = g;
  forgetPvpRank(game);
  const m = monthOf(game.wallNow());
  const tally = (pts: number) => ({ pts, kills: 50, sunk: 50, boarded: 0, deaths: 0, duels: 0, assists: 0 });
  const save = (name: string, captain: string) => {
    const id = db.createAccount(name, `h-${name}`);
    db.saveCaptain(id, {
      captain, level: 70, xp: 1e6, throne: { rank: 30, xp: 5 }, stats: { boarded: 500 }, campaign: { at: 40 },
      pvpr: { m, season: tally(900), all: tally(900), streak: 0, best: 0, recent: [] },
    }, 0, 0, 0);
    return id;
  };
  const may = save('Мэй', 'navigator');
  const silver = save('Наставник Сильвер', 'corsair'); // (the name she was made under: a rename not yet made)
  const grom = save('Капитан 77', 'reaver'); // (known only by the account mentors.ts wrote at her welcome)
  db.setKv(MENTOR_ACCOUNTS_KEY, { Гром: grom });
  forgetMentorAccounts(game);
  join(game, 'Honest Gull');
  const s = game.sessionByName('Honest Gull')!;
  const p = s.profile!;
  p.level = 61;
  p.stats.boarded = 5;
  p.campaign = { ...(p.campaign ?? {}), at: 3 } as typeof p.campaign;
  rankOf(game, p).season.pts = 50;
  game.saveSession(s);
  return { ...g, s, may, silver, grom };
}

test('mentorids: the three by name (now and as made) and by account; a captain is not one', () => {
  const { game, s, may, silver, grom } = world();
  for (const m of MENTORS) assert.ok(isMentorName(m.name) && isMentorName(m.was), `${m.name} is known`);
  assert.ok(isMentor(game, may) && isMentor(game, grom) && isMentor(game, silver, 'Наставник Сильвер'));
  assert.ok(!isMentor(game, s.accountId, s.name));
  assert.ok(!isMentorName('Honest Gull') && !isMentorName(''));
});

test('the site: no mentor on any board, in the guilds, in «Мощь» or found by name', () => {
  const { game, db, s, may, grom } = world();
  const st = game.guilds.store(game);
  const member = (account: number, name: string) => ({ account, name, rank: 'sailor' as const, joined: 0, out: { day: 0, value: 0 } });
  st.guilds[1] = { id: 1, name: 'Школа наставников', tag: 'ШН', created: 0, members: [member(may, 'Мэй'), member(grom, 'Капитан 77')] } as never;
  st.guilds[2] = { id: 2, name: 'Salt Wolves', tag: 'SW', created: 0, members: [member(s.accountId, 'Honest Gull'), member(may, 'Мэй')] } as never;
  game.guilds.drop();
  db.setKv('guilds', st);
  const r = new SiteRating(game);
  for (const b of BOARDS) {
    if (b === 'guilds') {
      const rows = r.board(b).rows as GuildRow[];
      assert.deepEqual(rows.map((x) => [x.tag, x.members, x.value]), [['SW', 1, 61]], 'the mentors’ levels and their own guild count for nothing');
      continue;
    }
    noMentor((r.board(b).rows as RatingRow[]).map((x) => x.name), b);
  }
  assert.equal((r.board('level').rows as RatingRow[])[0]?.name, 'Honest Gull');
  assert.equal((r.board('pvp').rows as RatingRow[])[0]?.name, 'Honest Gull');
  const pw = r.powerBoard(s.accountId);
  noMentor(pw.top.map((x) => x.name), '«Мощь»');
  assert.equal(pw.ranks.power, 1);
  assert.equal(pw.ranked, 1);
  assert.ok(Object.values(r.find('Мэй')?.ranks ?? {}).every((x) => x === null), 'her card has no place');
  assert.equal(r.pvpOf(may)?.pts, 900, '(her own card still reads)');
});

test('the PvP month: no mentor in the table, the view, the season’s top, its payments or its news', () => {
  const { game, s } = world();
  noMentor(monthTable(game).map((e) => e.name), 'the month');
  const v = pvpRankView(game, s);
  assert.equal(v.rank, 1);
  noMentor(v.top.map((x) => x.name), 'the view');
  const se = buildSeason(game, monthOf(game.wallNow()));
  noMentor(se.top.map((x) => x.name), 'the season');
  noMentor((se.pay ?? []).map((x) => x.name), 'the payments');
});

test('the week’s challenges, the season’s tables, the Pantheon and the Colosseum: no mentor', () => {
  const { game, db, s, may, grom } = world();
  const week = weekNumber(game.wallNow());
  db.setKv(`weekly_board:${week}`, { [may]: { name: 'Мэй', v: [99, 99, 99] }, [grom]: { name: 'Капитан 77', v: [98, 98, 98] }, [s.accountId]: { name: 'Honest Gull', v: [1, 1, 1] } });
  for (const c of weeklyView(game, s).challenges) {
    noMentor(c.top.map((x) => x.name), 'the week');
    assert.equal(c.place, 1);
  }
  const id = seasonId(game);
  const all = (n: number) => Object.fromEntries(Object.keys(STAT_NAMES).map((k) => [k, n]));
  db.setKv(`season_board:${id}`, { [may]: { name: 'Мэй', stats: all(99) }, [grom]: { name: 'Капитан 77', stats: all(98) }, [s.accountId]: { name: 'Honest Gull', stats: all(1) } });
  db.setKv('arena', {
    v: 1, season: id, pairs: { day: 0, n: {} }, owed: {},
    rows: { [may]: { name: 'Мэй', path: 'navigator', r: 2000, n: 20, w: 20, best: 2000, at: 0 }, [s.accountId]: { name: 'Honest Gull', path: 'corsair', r: 1500, n: 12, w: 6, best: 1500, at: 0 } },
    hall: [{ acc: may, name: 'Мэй', season: 0, rating: 2000 }], champion: { acc: may, name: 'Мэй', season: 0, rating: 2000 },
  });
  forgetArena(game);
  const v = seasonView(game, s);
  for (const t of v.tables) noMentor(t.rows.map((x) => x.name), t.stat);
  for (const h of v.halls) noMentor(h.members.map((x) => x.name), h.hall);
  const a = arenaView(game, s)!;
  noMentor(a.table.map((x) => x.name), 'the Colosseum');
  assert.equal(a.place, 1);
  assert.equal((a as { champion?: unknown }).champion, undefined);
  closeSeason(game, id);
  const pantheon = db.getKv<{ account: number; name: string }[]>('pantheon') ?? [];
  noMentor(pantheon.map((x) => x.name), 'the Pantheon');
  assert.ok(pantheon.some((x) => x.name === 'Honest Gull'));
  const hist = db.getKv<{ tables: Record<string, { name: string }[]> }[]>('season_history') ?? [];
  for (const rows of Object.values(hist.at(-1)?.tables ?? {})) noMentor(rows.map((x) => x.name), 'the season’s book');
});

test('the firsts and the records: no mentor first on the seas, at the dice or on the line', () => {
  const { game, db, s } = world();
  const [b1, b2] = Object.keys(BOSSES);
  db.setKv('boss_firsts', { [b1]: { names: ['Мэй'], at: 1 }, [b2]: { names: ['Мэй', 'Honest Gull'], at: 2 } });
  const firsts = legendsView(game, s).firsts;
  assert.equal(firsts.length, 1, 'a first of the mentors alone is no first');
  assert.deepEqual(firsts[0].names, ['Honest Gull']);
  db.setKv('dice_week', { week: 0, wins: { Мэй: 9, 'Honest Gull': 1 } });
  assert.deepEqual(diceBoard(game).map((x) => x.name), ['Honest Gull']);
  db.setKv('fish_records', { cod: { name: 'Мэй', kg: 9 }, eel: { name: 'Honest Gull', kg: 2 } });
  assert.deepEqual(Object.keys(fishRecords(game)), ['eel']);
});
