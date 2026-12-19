// The first three fights (docs/23 item 81): short and winnable. A new captain's (one who took the First Watch; «I know
// the sea» is an old hand's word) first FIRST_FIGHTS fights with one of the
// sea's ships of about her level are softened the moment they begin — «Атаковать», the grapples, or the first ball
// either way: her hull is cut to a share (the guns finish her in a few broadsides, or she strikes), her men thinned
// (the hex battle is won in a few rounds), and what she fires at the novice hurts less. The fight counts as one of the
// three when she is gone — sunk, struck, taken. No dice of its own: the same fight softens the same way.

import { levelScale } from '../../../shared/src/data/shiplevel.ts';
import { campaignActive } from './campaign.ts';
import type { ArmyStack } from '../../../shared/src/data/army.ts';
import { closestOnPolygon } from '../../../shared/src/math.ts';
import { islandsNear } from '../../../shared/src/world/worldgen.ts';
import { autosailOf } from './autosail.ts';
import type { Game } from './Game.ts';
import { FIRST_FIGHTS, FRESH_SECS, fresh, inWatch, onboardingProtected } from './onboarding.ts';
import { pursuitOf } from './pursuit.ts';
import type { PlayerSession } from './player.ts';
import type { ShipEntity } from './ship.ts';

/** Her hull is cut to this share of its most when a first fight begins. */
export const SOFT_HULL = 0.5;
/** Her men: this share of each stack stays. */
export const SOFT_MEN = 0.55;
/** What she deals to the novice: this share of it. */
export const SOFT_DEALT = 0.4;
/** A first fight is with a ship at most this many levels above the captain's. */
export const SOFT_LEVELS = 1;

/** The ship of the sea each novice is fighting her easy fight with (entity id), per captain's ship — her ship, not her
 *  session: a reconnect takes the same ship over in a new session, and a map keyed by the session forgot the fight (it
 *  never counted, so the softening never ran out; docs/23 item 94). */
const foes = new WeakMap<ShipEntity, number>();

/** Whether this ship of the sea may be a novice's easy fight: one on the ladder near her level, no boss, no legend. */
// Equal-rank, ordinary PvE only. Compress sustained bonuses, preserving a
// strictly increasing output and leaving negative modifiers intact.
export function seaCurve(rank: number, rate: number, endurance: number, outgoing: boolean): number {
  const ramp = Math.min(1, Math.max(0, (rank - 2) / 4));
  if (!ramp) return 1;
  if (outgoing) {
    const base = [1,1,1,1.17,1.36,1.34,1.63,2.61,2.74,3.6,3.61][rank] ?? 1;
    return base / Math.pow(Math.max(1,rate), 0.93 * ramp);
  }
  return (1 - 0.11 * ramp) * Math.pow(Math.max(1,endurance), 0.9 * ramp);
}
// Sustainable tempo for a regular rival. Brace against a fast opening;
// stance decays on the clock and cannot stack across ships or re-roll on reconnect.
const opening = new WeakMap<ShipEntity,WeakMap<ShipEntity,{at:number,hp:number,last:number,lead:number}>>();
export function brace(rank:number, elapsed:number, loss:number): number {
  const pace = [0,0,0,62,82,90,112,136,145,151,156][rank];
  if (!pace || elapsed<0) return 1;
  const lead = Math.max(0, loss - elapsed/pace - .09);
  return 1 - Math.min(.46, lead*1.8);
}
export function ordinaryHull(game: Game, a: ShipEntity, b: ShipEntity): number {
  const [me, foe] = a.isPlayer ? [a,b] : [b,a];
  if (!me.isPlayer || !me.onLadder || me.combatLevel < 3 || me.combatLevel !== foe.combatLevel ||
      !softenable(me,foe,true) || foe.softFor !== undefined || game.npcs.get(foe.id)?.practice !== undefined) return 1;

  const s = game.sessionOf(me);
  if (!s?.profile || tutored(s) || inWatch(s.profile)) return 1;
  let pairs=opening.get(foe);
  if(!pairs)opening.set(foe,pairs=new WeakMap());
  let start=pairs.get(me);
  if(!start || game.now-start.last>35){
    start={at:game.now,hp:foe.hull,last:game.now,lead:0};pairs.set(me,start);
  }
  start.last=game.now;
  // Leave the first exchange unchanged. A previously damaged NPC gets no free guard.
  if (me.hull >= me.stats.hullMax*.985 || foe.hull >= foe.stats.hullMax*.985) return 1;
  const lv = levelScale(me.loadout.classId, me.shipLevel), st = me.stats;
  const elapsed = game.now - start.at;
  const response = brace(me.combatLevel, elapsed, (start.hp-foe.hull)/foe.stats.hullMax);
  // Short-lived counter during a rush. A drawn-out exchange wears down
  // ordinary ships instead. Neither effect applies to crew, sails or players in PvP.
  const overtime = Math.max(0, Math.min(.8, (elapsed-103)/57));
  // A rival trailing badly fights back, easing off once the race is close.
  // Smooth response, no equipment checks or penalties for taking a new item.
  const gap = me.hull/st.hullMax - foe.hull/foe.stats.hullMax;
  const pressure = Math.max(0, Math.min(1, (gap-.12)/.43));
  const guard = me===a ? response*(1+overtime) : 1+(1-response)*(.32+2.45*pressure);
  const factor = guard * seaCurve(me.combatLevel, st.gunDamageMul / (lv.guns * st.reloadMul),
    st.hullMax / (me.cls.hull * lv.hull) * (1-me.cls.armor) / Math.max(.25,1-st.armor) / Math.max(.55,st.incomingDamageMul), me === a);
  // A convoy flagship already has escorts. Limit burst against her, without
  // changing opening volleys or the escorts.
  if (foe.elite) {
    // Only the flagship, never escorts. No retaliation boost during the opening exchange.
    const veteran = Math.max(0, Math.min(1, (me.combatLevel - 3) / 4));
    if (me === a) return Math.min(1,Math.max(.55,factor));
    const buildup = Math.max(0, Math.min(1, (elapsed - 10) / 22));
    // The flagship is dangerous in a long exchange. Break contact or
    // wear her down below a quarter to end the pressure.
    const advantage = Math.min(1, foe.hull / (.25 * foe.stats.hullMax));
    // Only captains who pulled ahead see a counterattack. It fades
    // once the flagship retakes the lead and resets after disengagement.
    start.lead = Math.max(start.lead,gap);
    const openingLead = Math.min(1,start.lead/.13) * Math.min(1,Math.max(0,(gap+.1)/.1));
    return 1 + veteran * buildup * advantage * openingLead * 1.04;
  }
  return factor;
}
function softenable(ship: ShipEntity, foe: ShipEntity, allowElite=false): boolean {
  if (!foe.npcRole || foe.isPlayer || !foe.alive || foe.sinkingUntil || foe.surrendered || foe.prize) return false;
  if (!foe.onLadder || foe.npcRole === 'beast' || foe.cls.monster || foe.zoneBoss || foe.bossOf || foe.bossPart || foe.named || foe.namedMate || foe.dutchman || foe.caravanId) return false;
  // Nor a group contract's elite, nor another captain's own escort (docs/23 item 94).
  if ((foe.elite && !allowElite) || foe.ownerId !== null) return false;
  return foe.combatLevel <= ship.combatLevel + SOFT_LEVELS;
}

/** How many easy fights she has left (0 for an old hand). */
export function easyLeft(s: PlayerSession | null | undefined): number {
  const t = s?.profile?.tutorial;
  return t ? Math.max(0, FIRST_FIGHTS - (t.easy ?? FIRST_FIGHTS)) : 0;
}

/** VK 4.1.6.4 (2026-11-18: «после обучения первый уровень довольно сложный, его не получается пройти с первого раза»):
 *  a captain made on the ladder (VK 4.2.4) has her battles tutored up to this level — the first chapter of the campaign. */
export const TUTOR_LEVEL = 4;

/** Her battles are tutored (tacbattle.ts TacBattle.tutor): the quick battle free, and a turn she lets run out played by
 *  her crew — while her easy fights last, in her first quarter of an hour, and on the ladder up to TUTOR_LEVEL. Not in
 *  the First Watch (its fight is the lesson's own), never an old hand's. */
export function tutored(s: PlayerSession | null | undefined): boolean {
  const p = s?.profile;
  if (!p?.tutorial || inWatch(p)) return false;
  return easyLeft(s) > 0 || fresh(p) || (!!p.tutorial.ladder && p.level <= TUTOR_LEVEL);
}

/** A fight begins between a captain's ship and one of the sea's (either order): within her first three, the foe is
 *  softened. `army: false` leaves her men as they are (the First Watch's raider has her own). */
export function softenFoe(game: Game, a: ShipEntity, b: ShipEntity, opts: { army?: boolean } = {}): void {
  const [me, foe] = a.isPlayer && !b.isPlayer ? [a, b] : b.isPlayer && !a.isPlayer ? [b, a] : [null, null];
  if (!me || !foe) return;
  const s = game.sessionOf(me);
  if (!s || easyLeft(s) <= 0 || !softenable(me, foe)) return;
  // Softened for another novice still at sea (one gone from the sea leaves her free).
  if (foe.softFor !== undefined && game.ships.get(foe.softFor)?.alive) return;
  // One at a time: a second ship that joins in fights as she is.
  const cur = foes.get(me);
  if (cur !== undefined && cur !== foe.id && game.ships.get(cur)?.alive) return;
  foe.softFor = me.id;
  foes.set(me, foe.id);
  // The First Watch's raider is a lesson in boarding, kept for it (her own floor of men, round shot only): cut to half
  // her hull, the gun crews and the bump of the run-in sank her before the grapples could bite.
  if (game.npcs.get(foe.id)?.practice !== undefined) return;
  foe.hull = Math.min(foe.hull, foe.stats.hullMax * SOFT_HULL);
  if (opts.army !== false) {
    const thin: ArmyStack[] = foe.army.map((x) => ({ ...x, n: Math.max(1, Math.round(x.n * SOFT_MEN)) }));
    foe.setArmy(thin);
  }
}

/** Incoming damage multiplier for the first fights and the transition out of training. */
export function softDealt(game: Game, source: ShipEntity | null, target: ShipEntity): number {
  if (!source?.npcRole || !target.isPlayer) return 1;
  if (source.softFor === target.id) return SOFT_DEALT;
  // The training wheels come off over playing time. No other player's escort, monster or elite.
  if (target.shipLevel > 2 || !softenable(target, source)) return 1;
  const p = game.profileOf(target);
  if (!p?.tutorial?.ladder || p.tutorial.skipped || p.level > TUTOR_LEVEL || inWatch(p)) return 1;
  const played = Math.max(0, p.tutorial.played ?? FRESH_SECS);
  if (played >= FRESH_SECS) return 1;
  return 1 - 0.36 * (1 - played / FRESH_SECS);
}

/** A first fight with no shot either way this long (s), and no boarding or pursuit of her, is over. */
export const FIGHT_QUIET = 20;
/** A captain in her first quarter of an hour, at sea with nothing to fight this many seconds: a pirate comes for her
 *  (docs/23 item 82: after the First Watch the newcomer's run sailed about with no mark and no button to press — the
 *  game is to close on a ship and board her, so the first fights come to her). */
export const FOE_IDLE = 25;
/** Seconds idle, and the pirate brought last (entity id), per captain's ship (see `foes`). */
const idle = new WeakMap<ShipEntity, { secs: number; foe: number | null }>();
/** A pirate brought to an idle novice leaves the sea this long after, once no captain is near (npc.ts expiresAt): they
 *  were never struck off, a novice who outsailed them got another every 25 s, each kept for good against the world's
 *  pirate quota (docs/23 item 96). */
export const FOE_BROUGHT_LIFE = 600;

/** Once a second for each captain: her easy foe gone (sunk, struck, taken) is one of the three behind her; lost far
 *  astern, she is let go and does not count. Idle with none, one is brought. */
export function firstFightsSecond(game: Game, s: PlayerSession): void {
  const p = s.profile, ship = s.ship;
  if (!p || !ship) return;
  const id = foes.get(ship);
  if (id === undefined) return void bringFoe(game, s);
  const foe = game.ships.get(id);
  // Over: sunk, struck, taken — or let go (ransomed, released: she sails on, the fight done). A fight that has gone
  // quiet for FIGHT_QUIET seconds, with no boarding and no «Атаковать» on her, is over too (the 2026-10-06 newcomer's
  // run: the lesson's raider, ransomed, sailed on beside her and kept the next two fights from being softened).
  const quiet = !!foe && game.now - Math.max(foe.lastCombat, ship.lastCombat) > FIGHT_QUIET && !ship.boarding && !s.pendingBoarding && pursuitOf(ship)?.target !== foe.id;
  const over = !foe || !foe.alive || !!foe.sinkingUntil || foe.surrendered || foe.prize || quiet;
  if (over) {
    foes.delete(ship);
    if (foe) foe.softFor = undefined;
    p.tutorial.easy = Math.min(FIRST_FIGHTS, (p.tutorial.easy ?? FIRST_FIGHTS) + 1);
    return;
  }
  if (!ship.boarding && Math.hypot(foe.state.x - ship.state.x, foe.state.y - ship.state.y) > 3500) {
    foes.delete(ship);
    foe.softFor = undefined;
  }
}

function bringFoe(game: Game, s: PlayerSession): void {
  const ship = s.ship;
  if (!ship || !s.profile) return;
  let w = idle.get(ship);
  if (!w) idle.set(ship, (w = { secs: 0, foe: null }));
  // Only in a captain's first quarter of an hour, out at sea, free, and not in the First Watch (its raider is the
  // lesson's). The first three are softened when they begin; after them, one a level below hers.
  if (!fresh(s.profile) || onboardingProtected(s) ||
      campaignActive(s.profile) || ship.hull < 0.75 * ship.stats.hullMax || ship.docked || ship.boarding || ship.grappled || s.pendingBoarding || autosailOf(ship) || ship.inCombat(game.now) || !ship.alive) {
    w.secs = 0;
    return;
  }
  // The one brought before still about: she is the mark.
  const prev = w.foe !== null ? game.ships.get(w.foe) : undefined;
  if (prev?.alive && Math.hypot(prev.state.x - ship.state.x, prev.state.y - ship.state.y) < 3500) return;
  let near = false;
  game.forShipsNear(ship.state.x, ship.state.y, 2000, (o) => {
    if (!near && o.id !== ship.id && o.alive && o.npcRole && game.isHostile(o, ship)) near = true;
  });
  if (near) {
    w.secs = 0;
    return;
  }
  if (++w.secs < FOE_IDLE) return;
  w.secs = 0;
  for (const off of [0.6, -0.6, 1.4, -1.4, 0]) {
    const a = ship.state.heading + off;
    const x = ship.state.x + Math.sin(a) * 1000, y = ship.state.y - Math.cos(a) * 1000;
    if (coast(game, x, y)) continue;
    const foe = game.spawnNpcShip('pirate', ship.loadout.classId, 'confederacy', x, y, a + Math.PI);
    // Her own level while her easy fights last (softened when it starts), then one below.
    game.setNpcLevel(foe, Math.max(1, ship.shipLevel - (easyLeft(s) > 0 ? 0 : 1)));
    const brain = game.npcs.get(foe.id);
    if (brain) {
      brain.expiresAt = game.now + FOE_BROUGHT_LIFE;
      brain.huntFor = ship.id;
      brain.area = { x: ship.state.x, y: ship.state.y, r: 3000 };
      brain.chase = { id: ship.id, until: game.now + 120 };
      brain.target = ship.id;
    }
    w.foe = foe.id;
    return;
  }
}

function coast(game: Game, x: number, y: number): boolean {
  for (const id of islandsNear(game.world, x, y)) {
    const is = game.world.islands[id];
    if (Math.sqrt(closestOnPolygon(x, y, is.poly).d2) < 250) return true;
  }
  return false;
}
