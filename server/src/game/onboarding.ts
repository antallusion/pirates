// Onboarding (docs/07 §13, rewritten for the phone by docs/23 item 79): the First Watch — five steps, one action each,
// the game's own loop (sail; «Атаковать»; «Огонь»; «На абордаж» and the hex battle; «В порт»), the HUD revealed a block
// at a time, a ship that cannot be lost in it (the Crown tows her home), contextual hints that come back on mistakes,
// the Captain's Goals afterwards, the funnel metrics of §13.3 — and the first quarter of an hour kept plain (docs/23
// item 83: tattoos, dice, the auction and the guilds open after it).
// Every text lives on the client under the ids sent from here, so the words can be localized.

import { trackEvent } from './liveops.ts'; // docs/34: the funnel
import { funnelMark, PLAY_MARKS } from './funnel.ts'; // retention, 2026-10-25: the newcomers' funnel (telemetry)
import { XP_UNITS, lumpXp, tutorialStageXp } from '../../../shared/src/data/xpcurve.ts'; // docs/26
import { CAPTAINS } from '../../../shared/src/data/captains.ts';
import type { CaptainId } from '../../../shared/src/data/captains.ts';
import { GOODS } from '../../../shared/src/data/goods.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { DEG, closestOnPolygon, dist, headingVec } from '../../../shared/src/math.ts';
import type { HudBlock, OnboardingView } from '../../../shared/src/protocol.ts';
import { relWindDeg } from '../../../shared/src/sim/sailing.ts';
import { REGIONS } from '../../../shared/src/world/regions.ts';
import { islandsNear } from '../../../shared/src/world/worldgen.ts';
import { midPrice } from './economy.ts';
import { ladderLocked } from '../../../shared/src/data/ladder.ts';
import { campaignNext } from './campaign.ts';
import { armyForLevel, armyMen } from '../../../shared/src/data/army.ts';
import type { ArmyStack } from '../../../shared/src/data/army.ts';
import type { Game } from './Game.ts';
import { addXp } from './player.ts';
import type { PlayerSession, Profile } from './player.ts';
import type { ShipEntity } from './ship.ts';
import { pursuitOf, startPursuit } from './pursuit.ts';
import { autosailOf, dropPaused, pausedCourse, startAutosail, stopAutosail } from './autosail.ts';

export interface Tutorial {
  voyageRewards?: {start:number;paid:number;items:{silver:number;xp:number;key:string}[]};
  on: boolean; // walking the First Watch
  stage: number; // index into STAGES; STAGES.length = done
  at: number; // wall time the stage began
  skipped: boolean; // "I know the sea", or skipped part-way
  base: number; // the stage's starting mark (sales so far, and the like)
  hits: number; // broadsides that found a hull (the first fight)
  hints: Record<string, number>; // hint → times shown
  hintAt: Record<string, number>; // hint → wall time last shown
  tip: { good: GoodId; port: string; hours: number } | null;
  edgeSeen: boolean;
  goals: { active: string[]; done: string[]; base: Record<string, number>; hidden: boolean };
  /** The watch's version (WATCH_V). */
  v?: number;
  /** docs/23 item 81: how many of the first fights are behind her (the first FIRST_FIGHTS are short and winnable). */
  easy?: number;
  /** docs/23 item 83: seconds aboard so far, up to FRESH_SECS (the optional things open after it). */
  played?: number;
  /** Seconds aboard up to ABOARD_SECS, for the funnel's 5/15/30 minutes (a captain made before it: unset, not counted). */
  aboard?: number;
  /** VK 4.2.4 (2026-11-05): a captain made since meets the game a rung at a time (shared/src/data/ladder.ts); a captain
   *  made before has everything open (unset). */
  ladder?: boolean;
  /** VK 4.2.4: the sea school inside the watch's first step — the lesson under way (an index into LESSONS); unset for a
   *  captain made before it (her «Плывите» as it was). */
  lesson?: number;
  /** The island the lessons «Курс» and «К острову» sail to (its index in the world). */
  lessonIsle?: number;
}

/** The funnel counts the first half hour aboard. */
export const ABOARD_SECS = 1800;

export function newTutorial(on: boolean, now: number): Tutorial {
  return { on, stage: on ? 0 : STAGES.length, at: now, skipped: !on, base: 0, hits: 0, hints: {}, hintAt: {}, tip: null, edgeSeen: false, goals: { active: [], done: [], base: {}, hidden: false }, v: WATCH_V, easy: on ? 0 : FIRST_FIGHTS, played: on ? 0 : FRESH_SECS, aboard: 0 };
}

/** An old profile, made before the First Watch: an old hand, all the HUD, goals only if still young. */
export function sanitizeTutorial(p: Profile): void {
  if (!p.tutorial) p.tutorial = { ...newTutorial(false, 0), skipped: false };
  const t = p.tutorial;
  t.hints ??= {};
  t.hits ??= 0;
  t.hintAt ??= {};
  t.goals ??= { active: [], done: [], base: {}, hidden: false };
  t.goals.base ??= {};
  // Saved before the first quarter of an hour was counted: an old hand, everything open and no easy fights.
  t.played ??= FRESH_SECS;
  t.easy ??= FIRST_FIGHTS;
  if (t.v !== WATCH_V) {
    // The nine steps of before (cast_off, gunnery, board, battle, recruit, skill, visit, lair, rescue) onto the five.
    // Past the old «recruit» (skill, visit, lair, rescue) she had been to port already: the watch is behind her — the
    // «В порт» step sent her back to a quay, the optional things shut and the HUD half hidden till then (docs/23 item 96).
    if (t.on && t.stage >= 5) {
      t.on = false;
      t.stage = STAGES.length;
    } else if (t.on) t.stage = [0, 1, 3, 3, 4][t.stage] ?? STAGES.length;
    t.v = WATCH_V;
  }
  if (t.stage > STAGES.length) t.stage = STAGES.length;
}

/** docs/23 item 81: this many of a captain's first fights are short and winnable (firstfights.ts). */
export const FIRST_FIGHTS = 3;
/** docs/23 item 83: the first quarter of an hour aboard, kept to the loop; the optional things open after it. */
export const FRESH_SECS = 900;
export type Optional = 'tattoos' | 'dice' | 'auction' | 'guilds';
export const OPTIONAL: Optional[] = ['tattoos', 'dice', 'auction', 'guilds'];

/** Still in the first quarter of an hour: the optional things are shut (the First Watch, then 15 minutes aboard). A
 *  level was no measure of it: the newcomer's run was at level 4 in a minute and forty seconds. */
/** She is walking the First Watch now. */
export function inWatch(p: Profile | null | undefined): boolean {
  const t = p?.tutorial;
  return !!t && t.on && t.stage < STAGES.length;
}

export function fresh(p: Profile | null | undefined): boolean {
  if (!p?.tutorial) return false;
  const t = p.tutorial;
  if (t.on && t.stage < STAGES.length) return true;
  return (t.played ?? FRESH_SECS) < FRESH_SECS;
}

/** The server's word when a fresh captain reaches for one of them anyway (a stale button, a typed command). */
export const FRESH_REFUSAL = 'Opens after your first quarter of an hour at sea';

// ------------------------------------------------------------------ the First Watch

interface Stage {
  id: string;
  /** HUD blocks this step brings in. */
  reveal: HudBlock[];
  done(game: Game, s: PlayerSession, ship: ShipEntity, p: Profile): boolean;
  /** The step's starting mark. */
  mark?(p: Profile): number;
  begin?(game: Game, s: PlayerSession, ship: ShipEntity): void;
  /** Every second while the step is open: keep what it needs in the world (a restart or a stray broadside must not
   * leave a captain with nothing to do). */
  keep?(game: Game, s: PlayerSession, ship: ShipEntity): void;
}

const START_BLOCKS: HudBlock[] = ['ship', 'nav'];
export const ALL_BLOCKS: HudBlock[] = ['ship', 'nav', 'cargo', 'feed', 'target', 'guns', 'abilities', 'map', 'talents', 'wanted', 'captain', 'minimap'];

/** The watch's version: 2 is the phone's five steps (docs/23 item 79); a profile saved in the old nine is moved over. */
export const WATCH_V = 2;

// docs/23 item 79 (owner 2026-10-06: «mobile first… всё должно быть идеально просто»): five steps, one action each, the
// very loop of the game — sail, «Атаковать», «Огонь», «На абордаж» (and the hex battle), «В порт». A finger over the
// button says what to press; the words are a title of two or three.
export const STAGES: Stage[] = [
  {
    // The stick: off the quay and under way.
    id: 'sail',
    reveal: [],
    done: (_g, _s, ship) => !ship.docked && ship.state.speed > 2.5 && ship.state.sail > 0.2,
  },
  {
    // «Атаковать»: a raider comes; one tap and the helmsman closes on her.
    id: 'attack',
    reveal: ['target', 'feed', 'minimap'],
    // (Boarded already — alongside before «Атаковать», the grapples thrown — the steps up to the battle are done: the
    // newcomer's run did just that, and the watch then waited for an «Атаковать» that would never come.)
    done: (game, s, ship) => {
      const run = pursuitOf(ship);
      return (!!run && !!game.ships.get(run.target)?.npcRole) || !!ship.boarding || !!watchOf(s).fought;
    },
    begin: (game, s, ship) => practiceRaider(game, s, ship),
    keep: (game, s, ship) => keepRaider(game, s, ship),
  },
  {
    // «Огонь»: one broadside by her own hand (a tap that lays the guns on her counts: the volley follows as she bears);
    // the grapples thrown first end it too — no step may hold a captain who already did the next thing.
    id: 'fire',
    reveal: ['guns'],
    mark: (p) => p.tutorial.hits,
    // (retention, 2026-10-25: her press of «Огонь» is the lesson — a hit, or FIRE_GRACE seconds after it, ends the step;
    // waiting for a hit held a newcomer 20 s tapping «Огонь» with the raider nose-on and no gun bearing)
    done: (game, s, ship, p) => {
      const w = watchOf(s);
      if (w.fired && w.firedAt === undefined) w.firedAt = game.now;
      return (w.fired && (p.tutorial.hits > p.tutorial.base || game.now - (w.firedAt ?? game.now) >= FIRE_GRACE)) || p.tutorial.hits > p.tutorial.base + 2 || !!ship.boarding || !!w.fought;
    },
    begin: (game, s, ship) => {
      watchOf(s).fired = false;
      watchOf(s).firedAt = undefined;
      // The helmsman lays her broadside on the raider for the lesson (closing nose-on, no gun of hers bore: a desk's Q
      // and E answered «not on your beam» and the step waited, QA 2026-10-07); «На абордаж» turns him in again.
      const run = pursuitOf(ship);
      if (run && run.roam === undefined && run.mode === 'board') startPursuit(game, s, run.target, 'guns');
    },
    keep: (game, s, ship) => keepRaider(game, s, ship),
  },
  {
    // «На абордаж», and the battle on the hexes fought to its end.
    id: 'board',
    reveal: [],
    done: (_g, s, ship) => {
      const w = watchOf(s);
      if (ship.boarding) w.fought = true;
      return !!w.fought && !ship.boarding;
    },
    begin: (game, s, ship) => {
      const w = watchOf(s);
      w.fought = !!w.fought || !!ship.boarding; // a battle fought in an earlier step counts
      // «Огонь» laid her broadside on (the pursuit «Бортами»): the helmsman closes in again for the grapples, so the
      // step is the one tap of «На абордаж» and not «Сблизиться» first.
      const run = pursuitOf(ship);
      if (run && run.roam === undefined && run.mode === 'guns') startPursuit(game, s, run.target, 'board');
    },
    keep: (game, s, ship) => {
      const w = watchOf(s);
      if (ship.boarding || w.fought) return;
      keepRaider(game, s, ship);
      // Nothing is lost in the First Watch: men lost to a stray boarding come back before the lesson's (the newcomer's
      // run boarded with a third of her men and had a 0 % chance).
      if (w.army && ship.crew < armyMen(w.army) * 0.6) ship.setArmy(w.army);
    },
  },
  {
    // «В порт»: home, the prize sold and the men to be signed on.
    id: 'port',
    reveal: ['cargo', 'captain', 'map'],
    done: (_g, _s, ship) => !!ship.docked,
    begin: (game, s, ship) => {
      // The lesson's raider, ransomed or let go, sails off and leaves her be: she no longer struck her colours to the
      // pupil on the way home (a second card of choices over the last step, QA 2026-10-07).
      const id = raiders.get(s);
      const b = id !== undefined ? game.npcs.get(id) : undefined;
      if (b) {
        b.practice = undefined;
        b.practiceFloor = undefined;
        b.chase = null;
        b.target = null;
        b.struck = true;
        b.spared.set(ship.id, game.now + 900);
      }
      watchOf(s).raiderAt = game.now;
    },
    keep: (game, s, ship) => {
      const id = raiders.get(s);
      const r = id !== undefined ? game.ships.get(id) : undefined;
      // A Crown pilot takes her in (retention, 2026-10-25): her «В порт» (the helmsman's course for a harbour) ends the
      // watch at once — the run home was 40–50 s of sea with nothing to do, and the helmsman gave her the wheel back
      // halfway («Автоплавание выключено»), the step's longest wait.
      const home = pilotPort(game, ship);
      if (home && !s.pendingBoarding && !ship.boarding && !(r?.alive && r.prize)) {
        game.pilotIn(s, home);
        return;
      }
      // …and once her reckoning is settled she is gone into the haze: a hostile sail beside her stopped the helmsman
      // taking her home («В порт» by autosail, QA 2026-10-07: three minutes and not home).
      if (!r || !r.alive || r.prize || s.pendingBoarding) return;
      if (Math.hypot(r.state.x - ship.state.x, r.state.y - ship.state.y) > 400 || game.now - watchOf(s).raiderAt > 12) {
        game.removeShip(r.id);
        raiders.delete(s);
      }
    },
  },
];

/** Seconds after her press of «Огонь» that end the «Огонь» step without a hit. */
export const FIRE_GRACE = 3;

/** The harbour the helmsman is taking her to (her «В порт»: an autosail whose mark is a port), or null. */
function pilotPort(game: Game, ship: ShipEntity) {
  // (her course as set, or held back by the fight just over — «paused: the course goes on after the fight», which kept
  // her lying still after the lesson's battle)
  const run = autosailOf(ship) ?? pausedCourse(ship);
  if (!run || ship.docked) return null;
  const port = game.nearestPort(run.x, run.y);
  return port && Math.hypot(port.x - run.x, port.y - run.y) < 400 ? port : null;
}

/** The practice raider is gone (sunk by another hand, lost in a restart, left far behind): another comes. */
function keepRaider(game: Game, s: PlayerSession, ship: ShipEntity): void {
  if (ship.docked || ship.boarding) return;
  const id = raiders.get(s);
  const r = id !== undefined ? game.ships.get(id) : undefined;
  if (r && r.alive && Math.hypot(r.state.x - ship.state.x, r.state.y - ship.state.y) < 3500) {
    // She keeps coming for as long as the lesson lasts.
    const b = game.npcs.get(r.id);
    if (b) {
      b.practice = ship.id;
      b.chase = { id: ship.id, until: game.now + 300 };
    }
    return;
  }
  // One already about (a raider that outlived a restart): she is the one.
  for (const x of game.ships.values()) {
    if (x.alive && x.name === 'Red Novice' && Math.hypot(x.state.x - ship.state.x, x.state.y - ship.state.y) < 3500) {
      raiders.set(s, x.id);
      const b = game.npcs.get(x.id);
      if (b) b.practiceFloor ??= Math.ceil(x.crew * PRACTICE_FLOOR);
      return;
    }
  }
  const w = watchOf(s);
  if (game.now < w.raiderAt) return;
  w.raiderAt = game.now + 45;
  practiceRaider(game, s, ship);
}

/** The tavern note: the dearest safe-water port for something in the hold (or the port's cheapest staple). */
export function tradeTip(game: Game, s: PlayerSession): Tutorial['tip'] {
  const ship = s.ship!;
  const here = game.portById(s.profile!.lastPort);
  const goods = Object.keys(ship.cargo).filter((g) => (ship.cargo[g as GoodId] ?? 0) > 0) as GoodId[];
  let best: Tutorial['tip'] = null, bestP = 0;
  for (const port of game.world.ports) {
    if (port.id === here?.id || REGIONS[port.region].safety !== 'safe') continue;
    const m = game.markets.get(port.id);
    if (!m) continue;
    for (const g of goods) {
      const gm = m.goods[g];
      if (!gm || GOODS[g].contraband) continue;
      const p = midPrice(g, gm) / GOODS[g].basePrice;
      if (p > bestP) {
        bestP = p;
        best = { good: g, port: port.id, hours: 1 + (s.accountId % 4) };
      }
    }
  }
  return best;
}

/** A lone Confederacy sloop that comes for the novice in safe water — where the Crown's patrols are near. */
/** The share of the practice raider's men the lesson's guns leave her. */
export const PRACTICE_FLOOR = 0.7;
/** …and the share of her hull they leave her: she is there to be boarded, not sunk (docs/23 item 79). */
export const PRACTICE_HULL = 0.3;
/** …and the share of her pupil's hull the raider's guns leave: the lesson tows no one home. */
export const PUPIL_HULL = 0.75;
/** Each novice's practice raider (entity id). */
const raiders = new WeakMap<PlayerSession, number>();

/** How far off the First Watch's raider is put out (upwind of her). */
export const WATCH_RAIDER_OFF = 600;

function practiceRaider(game: Game, s: PlayerSession, ship: ShipEntity): void {
  const wind = game.windFor(ship);
  for (const off of [0, 0.8, -0.8, 1.6, -1.6]) {
    const a = wind.dir + Math.PI + off;
    // (600 m, not 900: the newcomer sailed 40–50 s before the raider was near enough to see — the run of 2026-10-23)
    const x = ship.state.x + Math.sin(a) * WATCH_RAIDER_OFF, y = ship.state.y - Math.cos(a) * WATCH_RAIDER_OFF;
    if (coastLand(game, x, y)) continue;
    const r = game.spawnNpcShip('pirate', 'sloop', 'confederacy', x, y, a + Math.PI, { ship: 'Red Novice', captain: 'Jory Slack' });
    game.setNpcLevel(r, 1); // the first fight is an even one
    r.purse = 120;
    r.cargo = { rum: 4 };
    // A lesson, not a massacre: round shot only (no grape to cut down a novice's crew), and she never boards.
    for (const a of Object.keys(r.ammo) as (keyof typeof r.ammo)[]) r.ammo[a] = a === 'round' ? 400 : 0;
    // A crew thin enough for a novice's first boarding (docs/17 H5): two thirds of her level's.
    r.setArmy(armyForLevel(1, Math.max(6, Math.round(r.crew * 0.65)), r.armySlots, 'pirate'));
    const brain = game.npcs.get(r.id)!;
    brain.area = { x: ship.state.x, y: ship.state.y, r: 3000 };
    brain.chase = { id: ship.id, until: game.now + 300 };
    brain.target = ship.id;
    brain.practice = ship.id;
    brain.struck = true; // she fights the lesson out: no colours struck, no card of terms over it
    // The guns take at most three tenths of her: ten of fourteen are left for «the battle, turn by turn» — three or
    // four rounds a side (a pupil's 24 deckhands win it every time), not the one blow it was.
    brain.practiceFloor = Math.ceil(r.crew * PRACTICE_FLOOR);
    raiders.set(s, r.id);
    return;
  }
}

function coastLand(game: Game, x: number, y: number): boolean {
  for (const id of islandsNear(game.world, x, y)) {
    const is = game.world.islands[id];
    if (Math.sqrt(closestOnPolygon(x, y, is.poly).d2) < 200) return true;
  }
  return false;
}

// ------------------------------------------------------------------ the sea school (VK 4.2.4, 2026-11-05)
//
// Owner: «надо прям полностью провести человека, скрывать часть интерфейса, потихонечку показывать эту часть
// интерфейса, которая нужна… расписывать каждый шаг: ускорение, как штурвалом руководить, как заезжать на острова…
// сразу интерфейс в лицо пихать не надо». Inside the watch's first step («Плывите») a captain made since meets the sea a
// control at a time, each with its own words, its finger and its one piece of the HUD:
//  cast   — the quay, one gold «В море» (nothing else on the screen);
//  sails  — the wheel and «+» come: raise the canvas to three quarters (she leaves the quay under a quarter);
//  helm   — turn the wheel: a quarter of a circle by her own hand;
//  dash   — the dash: a double tap on the wheel (Shift);
//  course — the chart comes; a gold beacon on the nearest island: tap the water by it, the helmsman takes her;
//  isle   — come in to its shore: the action bar comes (a landing, a search, later a town of her own).
// Then the watch goes on as it was: «Атаковать», «Огонь», «На абордаж», «В порт», each bringing its own piece.

interface Lesson {
  id: string;
  /** HUD blocks this lesson brings in. */
  reveal: HudBlock[];
  done(game: Game, s: PlayerSession, ship: ShipEntity, p: Profile): boolean;
  begin?(game: Game, s: PlayerSession, ship: ShipEntity, p: Profile): void;
}

/** The school for the captains made now (the tests of the watch's own steps walk it the old way: tests/helpers.ts). */
export const SCHOOL = { on: true };

/** Sails she leaves the quay under in the school (a quarter: the lesson raises them). */
export const SCHOOL_SAIL = 0.25;
/** The canvas the «Паруса» lesson asks for. */
export const SCHOOL_SAIL_DONE = 0.74;
/** The turn by her own hand the «Штурвал» lesson asks for (radians: ~70°). */
export const SCHOOL_TURN = 1.2;
/** How near the island's shore «К острову» is done (metres). */
export const SCHOOL_SHORE = 320;

export const LESSONS: Lesson[] = [
  { id: 'cast', reveal: [], done: (_g, _s, ship) => !ship.docked },
  {
    id: 'sails',
    reveal: ['nav'],
    begin: (_g, _s, ship) => {
      // she leaves the quay under a quarter of her canvas: the lesson is hers to raise it
      ship.input.sailTarget = Math.min(ship.input.sailTarget, SCHOOL_SAIL);
    },
    done: (_g, _s, ship) => !ship.docked && ship.input.sailTarget >= SCHOOL_SAIL_DONE,
  },
  {
    id: 'helm',
    reveal: ['nav'],
    begin: (_g, s, ship) => {
      const w = watchOf(s);
      w.turn = 0;
      w.head = ship.state.heading;
    },
    done: (_g, s, ship) => {
      const w = watchOf(s);
      const h = ship.state.heading;
      if (w.head !== undefined) {
        let d = h - w.head;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        w.turn = (w.turn ?? 0) + Math.abs(d);
      }
      w.head = h;
      return (w.turn ?? 0) >= SCHOOL_TURN;
    },
  },
  { id: 'dash', reveal: ['dash'], done: (_g, _s, ship) => ship.effects.some((e) => e.id === 'dash') },
  {
    id: 'course',
    reveal: ['minimap'],
    begin: (game, s, ship, p) => {
      p.tutorial.lessonIsle = schoolIsle(game, ship.state.x, ship.state.y) ?? undefined;
    },
    // the helmsman took her (a tap on the water, the beacon, the chart): the course is set — or she is there already
    done: (game, _s, ship, p) => !!autosailOf(ship) || shoreGap(game, p, ship) < SCHOOL_SHORE,
  },
  {
    id: 'isle',
    reveal: ['act'],
    done: (game, _s, ship, p) => shoreGap(game, p, ship) < SCHOOL_SHORE,
  },
];

/** What the school has revealed once it is over (the watch's later steps keep it). */
const LESSONS_ALL: HudBlock[] = ['nav', 'dash', 'minimap', 'act'];
/** The watch's own steps in the school: what each adds to it (the captain's plate with her hull for the fight, the
 *  cabin's menu at the end). */
const SCHOOL_REVEAL: Record<string, HudBlock[]> = { attack: ['captain'], port: ['menu', 'map'] };

/** She walks the school (a captain made since, in the First Watch, its lessons not all behind her). */
export function schooled(t: Tutorial): boolean {
  return t.lesson !== undefined && t.on && t.stage < STAGES.length;
}
function inLessons(t: Tutorial): boolean {
  return schooled(t) && t.stage === 0 && (t.lesson ?? LESSONS.length) < LESSONS.length;
}

/** The nearest island off her port fit for the lesson: at least 600 m of open water to its shore, at most 6 km (the
 *  start's own neighbour lies 2–3 km out: a minute or two under the helmsman). */
export function schoolIsle(game: Game, x: number, y: number): number | null {
  let best: number | null = null, bd = Infinity;
  const here = game.nearestPort(x, y);
  for (let i = 0; i < game.world.islands.length; i++) {
    const is = game.world.islands[i];
    if (Math.abs(is.x - x) > 8000 || Math.abs(is.y - y) > 8000) continue;
    if (here && here.islandId === i) continue;
    const d = Math.sqrt(closestOnPolygon(x, y, is.poly).d2);
    if (d < 600 || d > 6000) continue;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function shoreGap(game: Game, p: Profile, ship: ShipEntity): number {
  const i = p.tutorial.lessonIsle;
  const is = i !== undefined ? game.world.islands[i] : null;
  return is ? Math.sqrt(closestOnPolygon(ship.state.x, ship.state.y, is.poly).d2) : Infinity;
}

function stepLesson(game: Game, s: PlayerSession, ship: ShipEntity, p: Profile): boolean {
  const t = p.tutorial;
  const l = LESSONS[t.lesson!];
  // «Курс»/«К острову» without an island in reach (a far quay): nothing to sail to, the lesson passes
  if ((l.id === 'course' || l.id === 'isle') && t.lessonIsle === undefined) {
    p.tutorial.lessonIsle = schoolIsle(game, ship.state.x, ship.state.y) ?? undefined;
    if (t.lessonIsle === undefined) {
      nextLesson(game, s, 'skip');
      return true;
    }
  }
  if (!l.done(game, s, ship, p)) return false;
  nextLesson(game, s, 'done');
  return true;
}

/** A lesson done or skipped: the next one begins; the last one done ends the watch's first step. */
function nextLesson(game: Game, s: PlayerSession, how: 'done' | 'skip'): void {
  const p = s.profile!, ship = s.ship!, t = p.tutorial;
  const l = LESSONS[t.lesson!];
  game.sendTo(s, { t: 'onb', kind: how === 'done' ? 'lesson' : 'skip', id: l.id });
  trackEvent(game, s.accountId, `fw_l_${l.id}${how === 'skip' ? '_skip' : ''}`); // docs/34: the funnel
  if (how === 'done') {
    p.gold += 10; // a coin for each lesson (the watch's own steps pay 50 and their experience)
    game.db.ledger(s.accountId, 'tutorial', 10, `lesson:${l.id}`);
  }
  if (l.id === 'helm' && autosailOf(ship)) stopAutosail(game, s, 'manual'); // (his turn made: «Курс» is a course of hers)
  t.lesson = (t.lesson ?? 0) + 1;
  t.at = game.wallNow();
  if (t.lesson >= LESSONS.length) {
    advance(game, s, how); // «Плывите» is done: «Атаковать» comes
    return;
  }
  LESSONS[t.lesson].begin?.(game, s, ship, p);
}

// ------------------------------------------------------------------ the Captain's Goals (§13.4)

interface GoalDef {
  id: string;
  metric(p: Profile): number;
}

const G = (id: string, metric: (p: Profile) => number): GoalDef => ({ id, metric });
const talentsSpent = (p: Profile) => Object.values(p.talents).reduce((a, b) => a + (b ?? 0), 0);

export const GOALS: Record<string, GoalDef> = Object.fromEntries(
  [
    G('g_fog_run', (p) => p.stats.fogContraband),
    G('g_first_board', (p) => p.stats.boarded),
    G('g_first_island', (p) => p.discovered.length),
    G('g_duel', (p) => p.pvp.duelWins),
    G('g_first_dive', (p) => Object.keys(p.explore.dived).length),
    G('g_first_prize', (p) => p.stats.boarded + p.stats.sunk),
    G('g_talent', talentsSpent),
    G('g_contract', (p) => p.contracts.length + (p.stats.harpoonContracts ?? 0)),
    G('g_module', (p) => Object.keys(p.loadout.modules).length),
    G('g_insure', (p) => (p.policy ? 1 : 0)),
    G('g_sink', (p) => p.stats.sunk),
    G('g_level5', (p) => (p.level >= 5 ? 1 : 0)),
    G('g_profit', (p) => (p.stats.tradeProfit >= 1000 ? 1 : 0)),
  ].map((g) => [g.id, g]),
);

/** Each captain's list, their calling first. */
export const GOAL_ORDER: Record<CaptainId, string[]> = {
  smuggler: ['g_fog_run', 'g_talent', 'g_contract', 'g_profit', 'g_module', 'g_insure', 'g_level5'],
  reaver: ['g_first_board', 'g_talent', 'g_sink', 'g_module', 'g_contract', 'g_insure', 'g_level5'],
  navigator: ['g_first_island', 'g_talent', 'g_contract', 'g_profit', 'g_module', 'g_insure', 'g_level5'],
  corsair: ['g_duel', 'g_talent', 'g_sink', 'g_module', 'g_contract', 'g_insure', 'g_level5'],
  drowned: ['g_first_dive', 'g_talent', 'g_sink', 'g_contract', 'g_module', 'g_insure', 'g_level5'],
  admiral: ['g_first_prize', 'g_talent', 'g_contract', 'g_module', 'g_sink', 'g_insure', 'g_level5'],
};

function fillGoals(p: Profile): void {
  const g = p.tutorial.goals;
  const order = GOAL_ORDER[p.captain] ?? GOAL_ORDER.corsair;
  for (const id of order) {
    if (g.active.length >= 3) break;
    if (g.active.includes(id) || g.done.includes(id)) continue;
    g.active.push(id);
    // Measured from now: what was done before does not count — except the flags (level, a policy, profit) and a fitting
    // (owner, 2026-10-21: every goal double-checked — with every slot already fitted, «fit a module» could never be done).
    g.base[id] = /^g_(level5|insure|profit|module)$/.test(id) ? 0 : GOALS[id].metric(p);
  }
}

function stepGoals(game: Game, s: PlayerSession, p: Profile): boolean {
  const g = p.tutorial.goals;
  if (g.hidden) return false;
  if (!g.active.length && !g.done.length) fillGoals(p);
  let changed = false;
  for (const id of [...g.active]) {
    const def = GOALS[id];
    if (!def || def.metric(p) <= (id === 'g_module' ? 0 : g.base[id] ?? 0)) continue; // (a fitting already aboard: done)
    g.active = g.active.filter((x) => x !== id);
    g.done.push(id);
    const lv = addXp(p, lumpXp(p.level, XP_UNITS.tutorialGoal));
    s.ship && (s.ship.level = p.level);
    game.sendTo(s, { t: 'onb', kind: 'goal', id });
    if (lv) game.sendTo(s, { t: 'toast', msg: `Level ${p.level}!`, kind: 'xp' });
    changed = true;
  }
  if (changed) fillGoals(p);
  return changed;
}

// ------------------------------------------------------------------ the step, once a second

/** Seconds in irons, missed volleys in a row, seconds of neglected damage — per session, never saved. */
const watch = new WeakMap<PlayerSession, { irons: number; misses: number; hurt: number; view: string; raiderAt: number; fought?: boolean; fired?: boolean; firedAt?: number; army?: ArmyStack[] | null; turn?: number; head?: number }>();

export function onboardingSecond(game: Game, s: PlayerSession): void {
  const p = s.profile, ship = s.ship;
  if (!p || !ship) return;
  const t = p.tutorial;
  let changed = false;
  const rewards=t.voyageRewards;
  if(!t.on&&rewards&&rewards.paid<rewards.items.length){
    const earned=Math.min(rewards.items.length,Math.floor((p.stats.distance-rewards.start)/500));
    while(rewards.paid<earned){
      const r=rewards.items[rewards.paid++];
      p.gold+=r.silver;
      if(r.xp&&addXp(p,r.xp))game.sendTo(s,{t:'toast',msg:'Level '+p.level+'!',kind:'xp'});
      ship.level=p.level;
      game.db.ledger(s.accountId,'tutorial',r.silver,r.key);
      game.sendTo(s,{t:'toast',kind:'gold',msg:'Морская практика '+rewards.paid+'/'+rewards.items.length+' · +'+r.silver+' серебра'+(r.xp?' · +'+r.xp+' опыта':'')});
      changed=true;
    }
    if(rewards.paid===rewards.items.length)delete t.voyageRewards;
  }
  // The first quarter of an hour (docs/23 item 83): when it is over, the optional things open, told once.
  const wasFresh = fresh(p);
  if ((t.played ?? FRESH_SECS) < FRESH_SECS) t.played = (t.played ?? 0) + 1;
  // the funnel (telemetry): minutes aboard, and the first chapter's step she stands at
  if (t.aboard !== undefined && t.aboard < ABOARD_SECS) {
    t.aboard++;
    for (const m of PLAY_MARKS) if (t.aboard === m * 60) funnelMark(s.accountId, `play${m}`, game.wallNow());
  }
  // (the chapter's steps counted once the watch is behind her: its quest is hers from the start, step 1 under the lesson)
  if (t.aboard !== undefined && !(t.on && t.stage < STAGES.length)) for (const q of p.quests.active) if (q.id.startsWith('c01_')) for (let i = 0; i <= q.step; i++) funnelMark(s.accountId, `${q.id}:${i}`, game.wallNow());
  if (t.on && t.stage < STAGES.length) {
    // Her men as they stood in port: a tow home gives back those the lesson's guns took (see onboardingRescue).
    if (ship.docked) watchOf(s).army = ship.army.map((x) => ({ ...x }));
    // A battle on the hexes in any step before «На абордаж» is that step's battle (the grapples thrown early).
    if (ship.boarding && STAGES[t.stage]?.id !== 'port') watchOf(s).fought = true;
    const st = STAGES[t.stage];
    if (inLessons(t)) changed = stepLesson(game, s, ship, p) || changed;
    else if (st.done(game, s, ship, p)) {
      advance(game, s, 'done');
      changed = true;
    } else st.keep?.(game, s, ship);
  } else if (!t.on || t.stage >= STAGES.length) changed = stepGoals(game, s, p) || changed;
  // The edge of safe waters: once, for every captain.
  if (!t.edgeSeen && REGIONS[ship.region].safety !== 'safe' && !ship.docked) {
    t.edgeSeen = true;
    game.sendTo(s, { t: 'onb', kind: 'edge', id: ship.region });
  }
  contextHints(game, s, ship, p);
  if (wasFresh && !fresh(p)) {
    // (on the ladder these open at their own rung, each told then: not «открыты татуировки» at level 4)
    if (!t.ladder) game.sendTo(s, { t: 'onb', kind: 'unlock', id: OPTIONAL.join(',') });
    changed = true;
  }
  const view = JSON.stringify(onboardingView(p, game));
  const w = watchOf(s);
  if (changed || view !== w.view) {
    w.view = view;
    game.sendTo(s, { t: 'onboarding', view: onboardingView(p, game) });
  }
}

function watchOf(s: PlayerSession) {
  let w = watch.get(s);
  if (!w) watch.set(s, (w = { irons: 0, misses: 0, hurt: 0, view: '', raiderAt: 0, army: null }));
  return w;
}

function advance(game: Game, s: PlayerSession, how: 'done' | 'skip'): void {
  const p = s.profile!, ship = s.ship!;
  const t = p.tutorial;
  const secs = Math.max(0, (game.wallNow() - t.at) / 1000);
  const m = metrics(game);
  m.stageSecs[t.stage] = (m.stageSecs[t.stage] ?? 0) + secs;
  m.stageDone[t.stage] = (m.stageDone[t.stage] ?? 0) + 1;
  if (how === 'skip') m.stageSkipped[t.stage] = (m.stageSkipped[t.stage] ?? 0) + 1;
  if (how === 'done') {
    const lv = addXp(p, tutorialStageXp(p.level, t.stage)); // docs/26 §11
    ship.level = p.level;
    p.gold += 50;
    game.db.ledger(s.accountId, 'tutorial', 50, STAGES[t.stage].id);
    if (lv) game.sendTo(s, { t: 'toast', msg: `Level ${p.level}!`, kind: 'xp' });
  }
  game.sendTo(s, { t: 'onb', kind: how === 'done' ? 'stage' : 'skip', id: STAGES[t.stage].id });
  trackEvent(game, s.accountId, how === 'done' ? `fw_${STAGES[t.stage].id}` : 'fw_skip'); // docs/34: the funnel
  t.stage++;
  t.at = game.wallNow();
  if (t.stage >= STAGES.length) {
    t.on = false;
    m.finished++;
    trackEvent(game, s.accountId, 'fw_done');
    if (!skippingAll) funnelMark(s.accountId, 'fw_done', game.wallNow());
    fillGoals(p);
    // VK 4.2.4: the campaign waits for the watch (its «Портовые лавки» on the quay the watch's «В порт» brought her to)
    campaignNext(game, s);
  } else {
    if (!skippingAll) funnelMark(s.accountId, `fw${t.stage}`, game.wallNow());
    t.base = STAGES[t.stage].mark?.(p) ?? 0;
    STAGES[t.stage].begin?.(game, s, ship);
  }
  saveMetrics(game, m);
}

/** «Пропустить обучение» under way: its steps passed over are no steps reached (the funnel). */
let skippingAll = false;



/** The school card's own gold button (owner, 2026-11-07: «нету кнопки в окошке плыть к острову … сделай начало
 *  максимально подробным с автопогружением и автопутями»): what the lesson asks, done for her by the helmsman —
 *  «Штурвал»: he puts her about (a turn of 100° off her heading, 600 m on); «Курс» and «К острову»: he takes her to the
 *  lesson island's shore nearest her, SCHOOL_OFFSHORE off the beach (within SCHOOL_SHORE of it). The sails and the dash
 *  are the client's own (its sail step, its «dash»). */
export const SCHOOL_OFFSHORE = 150;
function lessonDo(game: Game, s: PlayerSession): void {
  const p = s.profile!, ship = s.ship!, t = p.tutorial;
  const l = t.on && inLessons(t) ? LESSONS[t.lesson!] : null;
  if (!l || ship.docked) return;
  if (l.id === 'helm') {
    for (const side of [1, -1]) {
      const h = ship.state.heading + side * 100 * DEG;
      const v = headingVec(h);
      if (!startAutosail(game, s, ship.state.x + v.x * 600, ship.state.y + v.y * 600, undefined, 60)) return;
    }
    return;
  }
  const is = (l.id === 'course' || l.id === 'isle') && t.lessonIsle !== undefined ? game.world.islands[t.lessonIsle] : null;
  if (!is) return;
  const e = closestOnPolygon(ship.state.x, ship.state.y, is.poly);
  const d = Math.max(1, Math.sqrt(e.d2));
  const k = Math.min(1, SCHOOL_OFFSHORE / d);
  startAutosail(game, s, e.x + (ship.state.x - e.x) * k, e.y + (ship.state.y - e.y) * k, undefined, 40);
}

/** A client's choice: skip a step, skip the whole watch, hide or show the goals. */
export function onboardingAction(game: Game, s: PlayerSession, action: 'skip_stage' | 'skip_all' | 'hide_goals' | 'lesson_do'): void {
  const p = s.profile;
  if (!p || !s.ship) return;
  const t = p.tutorial;
  if (action === 'lesson_do') {
    lessonDo(game, s);
    return;
  }
  if (action === 'skip_stage' && t.on && inLessons(t)) nextLesson(game, s, 'skip');
  else if (action === 'skip_stage' && t.on && t.stage < STAGES.length) advance(game, s, 'skip');
  else if (action === 'skip_all' && t.on) {
    if(!t.voyageRewards&&t.stage<STAGES.length){
      const items=[] as {silver:number;xp:number;key:string}[];
      if(t.stage===0&&t.lesson!==undefined)for(const l of LESSONS.slice(t.lesson))items.push({silver:10,xp:0,key:'lesson:'+l.id});
      for(let i=t.stage;i<STAGES.length;i++)items.push({silver:50,xp:tutorialStageXp(p.level,i),key:STAGES[i].id});
      t.voyageRewards={start:p.stats.distance+Math.max(0,s.ship?.distanceLog||0),paid:0,items};
      game.sendTo(s,{t:'toast',kind:'good',msg:'Оставшиеся награды обучения · по одной за каждые 500 м пути. Всего '+items.length+'.'});
    }
    funnelMark(s.accountId, 'fw_skip', game.wallNow());
    skippingAll = true;
    try {
      while (t.on && t.stage < STAGES.length) advance(game, s, 'skip');
    } finally {
      skippingAll = false;
    }
    t.skipped = true;
    const m = metrics(game);
    m.skippedMidway++;
    const c = m.cohort[s.accountId];
    if (c) c.skipped = true;
    saveMetrics(game, m);
  } else if (action === 'hide_goals') t.goals.hidden = true;
  game.sendTo(s, { t: 'onboarding', view: onboardingView(p, game) });
}

export function onboardingView(p: Profile, game?: Game): OnboardingView {
  const t = p.tutorial;
  const on = t.on && t.stage < STAGES.length;
  const school = schooled(t);
  const lesson = inLessons(t) ? LESSONS[t.lesson!] : null;
  const blocks = new Set<HudBlock>(school ? [] : START_BLOCKS);
  if (school) {
    for (let i = 0; i <= Math.min(t.lesson ?? LESSONS.length, LESSONS.length - 1); i++) for (const b of LESSONS[i].reveal) blocks.add(b);
    if (t.stage > 0) for (const b of LESSONS_ALL) blocks.add(b);
    for (let i = 1; i <= t.stage && i < STAGES.length; i++) for (const b of SCHOOL_REVEAL[STAGES[i].id] ?? []) blocks.add(b);
  }
  if (on) for (let i = 0; i <= t.stage; i++) for (const b of STAGES[i].reveal) blocks.add(b);
  const extra = school ? LESSONS.length - 1 : 0;
  const isle = lesson && t.lessonIsle !== undefined && game ? game.world.islands[t.lessonIsle] : null;
  return {
    stage: on ? STAGES[t.stage].id : null,
    index: Math.min(t.stage === 0 && school ? (t.lesson ?? 0) : t.stage + extra, STAGES.length + extra),
    of: STAGES.length + extra,
    ...(lesson ? { lesson: lesson.id } : {}),
    ...(school ? { school: true } : {}),
    ...(isle && (lesson!.id === 'course' || lesson!.id === 'isle') ? { goal: { x: Math.round(isle.x), y: Math.round(isle.y), name: isle.name } } : {}),
    hud: on ? [...blocks] : null,
    tip: null,
    goals: !on && !t.goals.hidden ? t.goals.active : null,
    goalsDone: t.goals.done.length,
    hints: Object.keys(t.hints),
    locked: [...new Set<string>([...(fresh(p) ? OPTIONAL : []), ...(t.ladder ? ladderLocked(p.level) : [])])],
    ...(t.ladder ? { ladder: true } : {}),
  };
}

// ------------------------------------------------------------------ contextual hints (§13.1)

/** The hints and how often at most (seconds). */
export const HINTS: Record<string, number> = { irons: 240, lead: 180, repair: 300, docking: 600, daily: 1e9, journal: 1e9, social: 1e9, tasks: 1e9 };

/** News for every captain, old hand or new (docs/11 P6), told once: the day's orders and the common cause on the
 *  first put-in, the journal and the gold pointer on the first quest taken. */
export function newsHint(game: Game, s: PlayerSession, id: 'daily' | 'journal' | 'social' | 'tasks'): void {
  if (!s.profile || (s.profile.tutorial.hints[id] ?? 0) > 0) return;
  // Not a First Watch hint: kept out of the watch's hint tally.
  s.profile.tutorial.hints[id] = 1;
  s.profile.tutorial.hintAt[id] = game.wallNow();
  game.sendTo(s, { t: 'onb', kind: 'hint', id });
}

function hint(game: Game, s: PlayerSession, id: string): void {
  const t = s.profile!.tutorial;
  const now = game.wallNow();
  if (now - (t.hintAt[id] ?? -Infinity) < HINTS[id] * 1000) return;
  t.hintAt[id] = now;
  t.hints[id] = (t.hints[id] ?? 0) + 1;
  const m = metrics(game);
  m.hints[id] = (m.hints[id] ?? 0) + 1;
  saveMetrics(game, m);
  game.sendTo(s, { t: 'onb', kind: 'hint', id });
}

function contextHints(game: Game, s: PlayerSession, ship: ShipEntity, p: Profile): void {
  if (p.tutorial.skipped && !p.tutorial.on) return; // an old hand hears none of it
  const w = watchOf(s);
  if (ship.docked || ship.sinkingUntil) {
    w.irons = w.hurt = 0;
    return;
  }
  // Ten seconds in irons: the wind.
  const inIrons = ship.state.sail > 0.3 && ship.state.speed < ship.stats.maxSpeed * 0.35 && relWindDeg(ship.state.heading, game.windFor(ship)) < ship.sailParams(false).noGoDeg;
  w.irons = inIrons ? w.irons + 1 : 0;
  if (w.irons >= 10) {
    hint(game, s, 'irons');
    w.irons = 0;
  }
  // Damage left to fester out of a fight: the carpenters.
  const hurt = ship.hull < ship.stats.hullMax * 0.5 && !ship.repairing && !ship.inCombat(game.now);
  w.hurt = hurt ? w.hurt + 1 : 0;
  if (w.hurt >= 12) {
    hint(game, s, 'repair');
    w.hurt = 0;
  }
  // Near a port with nobody at the quay: how to come in.
  if (p.tutorial.on) {
    const port = game.nearestPort(ship.state.x, ship.state.y);
    if (port && dist(port.x, port.y, ship.state.x, ship.state.y) < 450 && ship.state.speed < 1.2) hint(game, s, 'docking');
  }
}

/** The captain's own hand on the guns (a broadside by key, «Огонь», or «Огонь» laying the guns on a mark that does not
 *  bear yet): the First Watch's «Огонь» step waits for it. */
export function onboardingFire(s: PlayerSession | null | undefined): void {
  if (s?.profile?.tutorial.on) watchOf(s).fired = true;
}

/** A broadside has come down: three in a row into the sea — the lead. */
export function onboardingVolley(game: Game, owner: ShipEntity, hits: number): void {
  const s = game.sessionOf(owner);
  if (!s?.profile) return;
  const t = s.profile.tutorial;
  const w = watchOf(s);
  if (hits > 0) {
    w.misses = 0;
    t.hits++;
    return;
  }
  if (t.skipped && !t.on) return;
  if (++w.misses >= 3) {
    hint(game, s, 'lead');
    w.misses = 0;
  }
}

// ------------------------------------------------------------------ chapter one: no ship is lost

/** Whether this captain is still in the First Watch, where nothing can be lost. */
export function onboardingProtected(s: PlayerSession | null): boolean {
  const t = s?.profile?.tutorial;
  return !!t && t.on && t.stage < STAGES.length;
}

/** In the First Watch a sunk ship is towed home by a Crown patrol: the soft loss screen, nothing taken. */
export function onboardingRescue(game: Game, s: PlayerSession): boolean {
  if (!onboardingProtected(s)) return false;
  // «Nothing taken» means her men too: the ones the lesson's guns cut down come back with the tow (a novice was
  // towed home with 3 of her 24, and a long 9 wants four hands to fire).
  const army = watchOf(s).army;
  if (s.ship && army && armyMen(army) > s.ship.crew) s.ship.setArmy(army);
  const m = metrics(game);
  m.rescues++;
  saveMetrics(game, m);
  return true;
}

// ------------------------------------------------------------------ metrics (§13.3)

export interface OnboardingMetrics {
  started: number; // took the First Watch
  knewTheSea: number; // skipped it at the start
  skippedMidway: number;
  finished: number;
  stageDone: number[];
  stageSkipped: number[];
  stageSecs: number[];
  hints: Record<string, number>;
  rescues: number;
  cohort: Record<number, { created: number; last: number; skipped: boolean }>;
}

/** The funnel's store: the five steps' own (the nine steps' counts stay under 'onboarding', and were reported under the
 *  five's names, docs/23 item 96). */
const METRICS_KV = 'onboarding5';

function metrics(game: Game): OnboardingMetrics {
  const m = game.db.getKv<OnboardingMetrics>(METRICS_KV) ?? { started: 0, knewTheSea: 0, skippedMidway: 0, finished: 0, stageDone: [], stageSkipped: [], stageSecs: [], hints: {}, rescues: 0, cohort: {} };
  m.cohort ??= {};
  return m;
}

function saveMetrics(game: Game, m: OnboardingMetrics): void {
  game.db.setKv(METRICS_KV, m);
}

/** A captain is made: with the First Watch, or "I know the sea". */
export function onboardingStart(game: Game, s: PlayerSession, tutorial: boolean): void {
  const p = s.profile!;
  p.tutorial = newTutorial(tutorial, game.wallNow());
  p.tutorial.ladder = true; // VK 4.2.4: the ladder of features (ladder.ts) for every captain made from now on
  if (tutorial && SCHOOL.on) p.tutorial.lesson = 0; // …and the sea school before the first fight (LESSONS)
  const m = metrics(game);
  if (tutorial) m.started++;
  else m.knewTheSea++;
  m.cohort[s.accountId] = { created: game.wallNow(), last: game.wallNow(), skipped: !tutorial };
  saveMetrics(game, m);
  if (!tutorial) fillGoals(p);
  if (!tutorial) trackEvent(game, s.accountId, 'fw_skip'); // docs/34: «I know the sea»
  funnelMark(s.accountId, 'captain', game.wallNow());
  funnelMark(s.accountId, tutorial ? 'fw0' : 'fw_skip', game.wallNow());
}

/** A captain comes aboard: the retention record. */
export function onboardingSeen(game: Game, s: PlayerSession): void {
  const m = metrics(game);
  const c = m.cohort[s.accountId];
  if (!c) return;
  c.last = game.wallNow();
  saveMetrics(game, m);
}

/** The funnel for GET /onboarding. */
export function onboardingReport(game: Game) {
  const m = metrics(game);
  const now = game.wallNow();
  const DAY = 86400_000;
  const retained = (skipped: boolean) => {
    const old = Object.values(m.cohort).filter((c) => c.skipped === skipped && now - c.created >= DAY);
    return { captains: old.length, day1: old.length ? Math.round((old.filter((c) => c.last - c.created >= DAY).length / old.length) * 100) / 100 : null };
  };
  return {
    started: m.started,
    knewTheSea: m.knewTheSea,
    skippedMidway: m.skippedMidway,
    finished: m.finished,
    skipShare: m.started + m.knewTheSea ? Math.round(((m.knewTheSea + m.skippedMidway) / (m.started + m.knewTheSea)) * 100) / 100 : 0,
    funnel: STAGES.map((st, i) => ({
      stage: st.id,
      passed: m.stageDone[i] ?? 0,
      skipped: m.stageSkipped[i] ?? 0,
      avgSecs: m.stageDone[i] ? Math.round((m.stageSecs[i] ?? 0) / m.stageDone[i]) : null,
    })),
    hints: Object.entries(m.hints).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n })),
    rescues: m.rescues,
    retention: { firstWatch: retained(false), skipped: retained(true) },
    captains: Object.keys(CAPTAINS).length,
  };
}
