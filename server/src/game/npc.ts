// NPC simulation with two levels of detail:
//  * abstract — far from every player: the ship slides along its cached route at cruise speed,
//    with statistical encounters (raids) instead of physics;
//  * active — near a player: full sailing physics, perception, tacking and combat AI.
// Every NPC has a purpose: merchants haul real cargo between real markets (docs/01 §5).

import { hiddenSpot } from './questspot.ts'; // forum post 55: a quest's quarry out of sight
import { patentHunted } from './patent.ts'; // «Каперский патент» (owner, 2026-11-02)
import { fleesFrom, honourSpares, peacefulNpc } from './flaglaw.ts'; // forum 34: the three flags and the sea's own ships
import { untouchable } from './inbattle.ts'; // owner, 2026-10-22
import { convoyFoe, raidEscort } from './raiding.ts';
import { joinedRaid } from './npcwars.ts';
import { BEASTS, beastOfClass } from '../../../shared/src/data/beasts.ts';
import { eliteShipLevel, hullsFor, npcSkill, shipLevelForCaptain, watersBand } from '../../../shared/src/data/shiplevel.ts';
import { seaPurse } from '../../../shared/src/data/silverpay.ts';
import { trafficHulls } from '../../../shared/src/data/traffichulls.ts';
import type { NpcSkill } from '../../../shared/src/data/shiplevel.ts';
import { NPC_ACTIVE_RADIUS, SPEED_SCALE, isNight } from '../../../shared/src/constants.ts';
import type { FactionId } from '../../../shared/src/data/factions.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { GOODS } from '../../../shared/src/data/goods.ts';
import type { AmmoId, Rig, ShipClassId } from '../../../shared/src/data/ships.ts';
import { CHASER_CONE, SHIP_CLASSES } from '../../../shared/src/data/ships.ts';
import { angleDiff, clamp, DEG, dist, headingOf, headingVec, wrapAngle } from '../../../shared/src/math.ts';
import { alongsidePoint, hullOf } from '../../../shared/src/data/reach.ts';
import { polarEfficiency, relWindDeg, sailFloor, windPush } from '../../../shared/src/sim/sailing.ts';
import { cargoVolume } from '../../../shared/src/sim/shipstats.ts';
import { REGIONS, REGION_IDS } from '../../../shared/src/world/regions.ts';
import type { RegionId } from '../../../shared/src/world/regions.ts';
import type { Port } from '../../../shared/src/world/worldgen.ts';
import { depthAt, harboursBeforeTowns, isLand, isTownPort, regionAt } from '../../../shared/src/world/worldgen.ts';
import { clearAt } from '../../../shared/src/world/solids.ts';
import { laneFoul } from './seaway.ts';
import { sectorAt } from '../../../shared/src/world/sectors.ts';
import { canBoard, startBoarding } from './boarding.ts';
import { npcWouldBoard } from './army.ts';
import { boardingOff, coloursOf, pirateDares, pirateSworn } from './colours.ts';
import { avoidPort } from './events.ts';
import { convoyArrived } from './empires.ts';
import { applyDamage, dash, effectiveRange, fireBroadside, fireChaser, igniteShip, sideHeading } from './combat.ts';
import { SURRENDER_WAIT, foughtClose, strikeColours, struck, surrenderClosed } from './struck.ts';
import { CHASE_GIVE_UP, HOLED_RUN } from '../../../shared/src/data/gunnery.ts';
import { caravanSold } from './tradefx.ts';
import { coveAt, loseTrail, signature } from './smugglefx.ts';
import { applyTrade, bestRoute } from './economy.ts';
import type { Game } from './Game.ts';
import { findPath, pathLength, pointAlong } from './nav.ts';
import { formationOffset } from './fleet.ts';
import { pursuitOf } from './pursuit.ts';
import { pactNeutral } from './abyssfx.ts';
import type { Path } from './nav.ts';
import type { NpcRole, ShipEntity } from './ship.ts';
import { holdGuard } from './advmap.ts';
import { campaignActive } from './campaign.ts';
import { fresh, onboardingProtected } from './onboarding.ts';
import { invaderHostile } from './invasions.ts'; // docs/19 E16

export interface NpcBrain {
  id: number;
  tolled?: number; // the last island whose lighthouse took its toll
  tolledNode?: number; // the last route node whose holder took its toll
  role: NpcRole;
  active: boolean;
  farSince: number;
  path: Path | null;
  traveled: number; // abstract progress along path
  length: number;
  wp: number; // active waypoint index
  destPort: string | null;
  area: { x: number; y: number; r: number } | null; // patrol / hunting ground
  target: number | null;
  fleeFrom: number | null;
  nextThink: number;
  tackSide: number;
  tackUntil: number;
  /** Beating to a mark (docs/16 P5): the last moment she was (a beat lapsed 3 s starts afresh on the better tack), and
   *  her last going about. */
  beatAt?: number;
  /** The way she has chosen to come round on a long turn (+1 starboard, −1 port), held until she is round (steer's
   *  sweep): re-chosen each tick she dithered, the rudder hard over one way and the other, and ran on at full way into
   *  the rock she was turning from (isle-collide «never run aground», 2026-10-30). */
  swingSign?: number;
  /** The hand she rounds a thing in her way on (steer's lead line), held while her course stays foul. */
  avoidSide?: number;
  tackAt?: number;
  surrenderedAt: number;
  /** She has struck her colours once in this life (docs/16 #3): having thought better of it, she fights on. */
  struck?: boolean;
  expiresAt: number;
  huntAccount: number | null;
  /** A ship put out for a captain to fight (a port quest's quarry, the admin's /foe): when no new leg is to be had
   *  (a harbour's water, a square above her) she lies to and looks again a little later, not struck off the sea. */
  keep?: boolean;
  holdUntil?: number;
  chase: { id: number; until: number } | null; // spotted from the crow's nest: pursue beyond detection range
  spared: Map<number, number>; // ship id -> until: plundered victims are left alone
  /** A ceasefire bought from her (ceasefire.ts): captain's ship id -> until. She does not take that captain for a foe. */
  truce?: Map<number, number>;
  /** …and turns away from her for a while after she agreed. */
  truceAway?: { id: number; until: number };
  stuckCheck: { x: number; y: number; t: number };
  /** The First Watch's practice raider: she comes for this one novice even in safe water. */
  practice?: number;
  /** A pirate brought to an idle captain in her first quarter of an hour (firstfights.ts): she comes for that captain,
   *  safe water or not (docs/23 item 98: in the Black Coast she sailed up and lay by, never hostile, never a mark —
   *  nothing on the screen for the newcomer to press). */
  huntFor?: number;
  /** docs/23 item 44: when she took her present prey, for the chase that never lands a hit. */
  preySince?: { id: number; t: number; best: number; closer: number };
  /** The practice raider's men the guns never cut below, so the turn-by-turn lesson after the boarding is a fight of a
   *  few turns and not one blow (the 2026-10-05 playthrough: the gunnery left her one man). */
  practiceFloor?: number;
  /** Dynamic combat (docs/11 P2): a pack member's side of approach (radians off the prey's heading), until when. */
  flank?: number;
  flankUntil?: number;
  /** The boarder's beam of her mark to come alongside on (alongsideSpot: her own side unless foul), held until when. */
  alongSide?: 1 | -1;
  alongSideUntil?: number;
  /** Metres she lay astern of that spot along her mark's course at the alongside helm's last look (+ astern of it). */
  alongLag?: number;
  /** A merchant's cargo thrown over the side to run lighter: how often, and when next. */
  dumped?: number;
  dumpAt?: number;
  /** A pirate lying in wait in fog or darkness. */
  ambushing?: boolean;
  /** A patrol's flagship and this ship's place in her line. */
  leader?: number;
  slot?: number;
  /** A fireship: the ship she steers for, burning, to lay herself alongside and blow up. */
  fireship?: number;
  /** Her captain's craft when it is not her level's (the balance sims' scripted captains, docs/12 §3.6). */
  skill?: NpcSkill;
  /** A pirate's mind about the neutral captains he has seen (docs/24 D1, colours.ts pirateDares): ship id → until when
   *  (world s), positive when he dares, negative when he lets her be. */
  dares?: Map<number, number>;
  /** A captain's helm, not the sea's own (the balance sims' scripted captains, docs/12 §3.6): her guns are not held to
   *  NPC_OPEN_FIRE, nor her helm to its band. */
  captain?: boolean;
  /** The fight she has joined (NPC_OPEN_FIRE): her mark and when her guns last spoke at her. */
  opened?: { id: number; t: number };
}

/** The sea's own ships open fire on a mark only this near her (metres, centre to centre) — owner, 2026-10-22: «нпс
 *  пусть начинают атаковать на расстоянии 150»: on a phone held sideways (±281 m across, ±130 m up and down of her) both
 *  ships are on the screen when the first gun speaks. They close to it, and their fighting helm holds its band inside it
 *  (FIGHT_NEAR–FIGHT_HOLD of it) whatever their guns' reach. */
export const NPC_OPEN_FIRE = 250;
/** …and the band their fighting helm holds stays where it was (owner 2026-10-30: the guns +100 m, so the sea's own open
 *  fire from 250 m, was 150 — but they still close to 105–140 m and fight there, on her screen). */
export const NPC_HELM_REACH = 150;
/** Once the fight is joined — she has fired on her mark, or her mark has struck her, within this many seconds — she
 *  fights with her guns' own reach (a captain who opens out to her long gun's 250 m is answered, not kited). */
export const NPC_JOINED_SEC = 20;
/** The sea's own ships see a captain at this share of their sight (ships.ts `detection`, the captain's own view of the
 *  sea untouched): the owner's «в два раза сокращай дальность всего остального» for their aggro. */
export const NPC_SIGHT = 0.5;
/** The sea's own come round to present a side to their mark from this far (m), and close on her in the spiral of their
 *  fighting helm (the band NPC_OPEN_FIRE·FIGHT_NEAR–FIGHT_HOLD), not bow on. */
export const NPC_PRESENT_FROM = 400;
/** …and from this near (m) they are well round, their side half presented (the easy turn in of their fighting helm): a
 *  captain running in for the grapples finds her mark's beam, not her bow (seafight.test: about 13 s from 700 m). */
export const NPC_EASY_FROM = 250;

/** Whether `ship` may let her guns go at `target` `d` metres off: a captain's always (to her guns' reach); the sea's own
 *  only within NPC_OPEN_FIRE, or in a fight already joined. */
export function npcMayFire(game: Game, ship: ShipEntity, brain: NpcBrain, target: ShipEntity, d: number): boolean {
  if (brain.captain || ship.isPlayer || d <= NPC_OPEN_FIRE) return true;
  const now = game.now;
  if (brain.opened && brain.opened.id === target.id && now - brain.opened.t < NPC_JOINED_SEC) return true;
  return (ship.attackers.get(target.id) ?? -Infinity) > now - NPC_JOINED_SEC;
}

/** The reach her fighting helm works to: her guns' own for a captain, NPC_HELM_REACH at most for the sea's own. */
function helmReach(ship: ShipEntity, brain: NpcBrain, range: number): number {
  return brain.captain || ship.isPlayer ? range : Math.min(range, NPC_HELM_REACH);
}

const SHIP_NAMES = [
  'Saint Agnes', 'Grey Widow', 'Mercy of Hollowmere', 'Lantern Bride', 'Salt Psalm', 'Black Heron', 'Cold Comfort', 'Old Tithe',
  'Drowned Lamb', 'Gallows Rose', 'Iron Magpie', 'Bell of Gravesend', 'Quiet Ledger', 'Pale Regent', 'Sorrowful Dove', 'Brass Oath',
  'Rook', 'Veiled Hen', 'Covenant', 'Night Ferry', 'Blessed Anchor', 'Crooked Psalter', 'Wick and Tallow', 'Harrow Maid',
  'Last Supper', 'Ninth Bell', 'Hungry Tide', 'Fair Warning', 'Mourning Star', 'Ash Maiden', 'Red Shrike', 'Merrow', 'Silt Queen',
];
const CAPTAIN_NAMES = [
  'Aldous Crane', 'Bess Marlow', 'Cato Wrenfield', 'Dagny Holt', 'Esme Varga', 'Fenwick Pryce', 'Gideon Salt', 'Hester Lamb',
  'Ivo Maddox', 'Juno Blackwood', 'Kestrel Moor', 'Leda Frost', 'Magnus Tarrow', 'Nell Grimsby', 'Osric Vale', 'Petra Hale',
  'Quill Hawthorne', 'Rurik Ash', 'Silas Morrow', 'Tamsin Reed', 'Ulric Vane', 'Vesper Doyle', 'Wynn Carrow', 'Yara Stroud',
];

function pick<T>(game: Game, arr: T[]): T {
  return arr[Math.floor(game.rng.float() * arr.length)];
}

export function npcName(game: Game): { ship: string; captain: string } {
  return { ship: pick(game, SHIP_NAMES), captain: pick(game, CAPTAIN_NAMES) };
}

// ------------------------------------------------------------------ spawning

export function newBrain(id: number, role: NpcRole, now: number): NpcBrain {
  return {
    id, role, active: false, farSince: now, path: null, traveled: 0, length: 0, wp: 1, destPort: null, area: null, target: null,
    fleeFrom: null, nextThink: now, tackSide: 1, tackUntil: 0, surrenderedAt: 0, expiresAt: 0, huntAccount: null, chase: null, spared: new Map(),
    stuckCheck: { x: 0, y: 0, t: now },
  };
}

function cruiseSpeed(ship: ShipEntity): number {
  return ship.stats.maxSpeed * 0.62;
}

/** Load a merchant at `from` with the best-paying cargo for some destination. */
export function planMerchantVoyage(game: Game, ship: ShipEntity, brain: NpcBrain, from: Port): boolean {
  // Counting House caravans trade only between ports their owner has visited.
  const owner = ship.caravanOf !== null ? game.sessionByAccount(ship.caravanOf) : null;
  // (docs/29: the sea's merchants trade between the harbours before step 9; a captain's caravan between those she has seen)
  const ports = (owner?.profile ? game.world.ports.filter((p) => owner.profile!.regionsSeen.includes(`visited:${p.id}`)) : harboursBeforeTowns(game.world)).filter((p) => game.inZone(p.x, p.y) && !avoidPort(game, p.id));
  const route = bestRoute(from, game.markets, ports, () => game.rng.float(), 38000);
  ship.caravanFrom = ship.caravanOf !== null ? from.id : null;
  ship.originPort = from.id;
  let dest: Port | undefined;
  if (route) {
    dest = game.portById(route.to);
    const market = game.markets.get(from.id)!;
    const gm = market.goods[route.good];
    if (gm && dest) {
      const room = ship.stats.holdVolume * 0.9 - cargoVolume(ship.cargo);
      const qty = Math.max(0, Math.floor(Math.min(room / GOODS[route.good].volume, gm.stock * 0.45)));
      if (qty > 0) {
        ship.cargo[route.good] = (ship.cargo[route.good] ?? 0) + qty;
        applyTrade(market, route.good, -qty);
      }
    }
  }
  if (!dest) {
    // No profitable route: sail in ballast to a random port nearby.
    const near = harboursBeforeTowns(game.world).filter((p) => p.id !== from.id && Math.hypot(p.x - from.x, p.y - from.y) < 30000 && game.inZone(p.x, p.y) && !avoidPort(game, p.id));
    if (!near.length) return false;
    dest = pick(game, near);
  }
  const path = game.routes.between(from, dest);
  if (!path) return false;
  setPath(brain, path);
  brain.destPort = dest.id;
  return true;
}

export function setPath(brain: NpcBrain, path: Path): void {
  brain.path = path;
  brain.traveled = 0;
  brain.length = pathLength(path);
  brain.wp = 1;
}

/** Open water for a ship to be put in or sent to: not land, and clear of every coast's shore band and every solid
 *  thing by a hull's length (2026-10-08: one put out 30 m off a coast, her head to it, struck it in her first second). */
export const openSea = (game: Game, x: number, y: number): boolean => !isLand(game.world, x, y) && clearAt(game.world, x, y, 60);

function randomPointIn(game: Game, area: { x: number; y: number; r: number }, level = 0): [number, number] | null {
  for (let i = 0; i < 12; i++) {
    const a = game.rng.float() * Math.PI * 2, r = Math.sqrt(game.rng.float()) * area.r;
    const x = area.x + Math.sin(a) * r, y = area.y - Math.cos(a) * r;
    if (x < 3000 || y < 3000 || x > 93000 || y > 93000) continue;
    // (Not land; near a coast is fine — she is there within 260 m of it, npc.ts followPath, her lead line keeps her off.)
    if (isLand(game.world, x, y)) continue;
    if (level > 0 && !squareFor(game, x, y, level)) continue;
    return [x, y];
  }
  return null;
}

/** Playthrough C: a rover of `level` lingers only in a square whose ships she belongs among — one level over its band at
 *  most, as an ambush is (levelNear). A pirate of a ⚓8–9 square, her 6 km beat about where she put out, sailed into the
 *  calm under a friendly harbour next door (⚓3–4): 10 of the 54 pirates in such squares stood 3–5 levels over them. */
export function squareFor(game: Game, x: number, y: number, level: number): boolean {
  return level <= sectorAt(game.world, x, y).band[1] + 1;
}

export function planWander(game: Game, ship: ShipEntity, brain: NpcBrain): boolean {
  if (!brain.area) return false;
  // (a pirate sent after a captain — the campaign's fight, a band after her cargo — sails where she is, whatever the square:
  // the epilogue's ⚓10 guard over Saltmarrow's bell found no ⚓1–3 water to wander and was gone the second it put out —
  // QA 2026-10-23)
  const p = randomPointIn(game, brain.area, ship.npcRole === 'pirate' && (brain.huntAccount ?? null) === null ? ship.shipLevel : 0);
  if (!p) return false;
  const path = findPath(game.world, ship.state.x, ship.state.y, p[0], p[1], 20000);
  if (!path) return false;
  setPath(brain, path);
  brain.destPort = null;
  return true;
}

// ------------------------------------------------------------------ hostility

export function npcHostileTo(game: Game, npc: ShipEntity, other: ShipEntity): boolean {
  if (npc.id === other.id || !other.alive || other.docked) return false;
  // Owner, 2026-10-22: a captain in a battle (or just out of one) is nobody's prey (inbattle.ts).
  if (other.accountId !== null && untouchable(game, other)) return false;
  // A ceasefire bought from her (owner, 2026-10-18): that captain is no foe of hers until it lapses or she fires.
  if (npc.truceUntil > game.now && (game.npcs.get(npc.id)?.truce?.get(other.id) ?? 0) > game.now) return false;
  // The adventure map's guards (docs/17 H4): they bar a captain's way; the sea's own ships leave them be.
  if (npc.guardOf || other.guardOf) return !!npc.guardOf && other.isPlayer;
  // The First Watch's raider is her pupil's lesson, and a ship boarded and being looted is her captor's: the sea's
  // other ships leave them be (QA 2026-10-09: a Crown patrol off the harbour shot the raider from 100 % to nothing
  // before «На абордаж» twice, and sank her under the card of spoils — «Приз ускользнул», the ransom lost).
  // So is a ship sent after a captain (the campaign's fight, huntAccount): a Crown patrol sank the opening's struck tender
  // under her card, the kill was the patrol's and «Первый залп» stood still (QA 2026-10-22).
  if (!other.isPlayer && (other.lootLockedFor !== null || game.npcs.get(other.id)?.practice !== undefined || (game.npcs.get(other.id)?.huntAccount ?? null) !== null)) return false;
  const role = npc.npcRole;
  // docs/19 E16: the Choir's invaders go for every captain and the sea's ships; the law's patrols go for them.
  const inv = npc.invader || other.invader ? invaderHostile(npc, other) : null;
  if (inv !== null) return inv;
  // VK 4.1.6.4 (2026-11-18): no ambush in a newcomer's first quarter of an hour — a predator of the sea, or a pirate of
  // the sea above her own level, leaves her be until she fires on it (the fights sent to her — the lesson's raider, the
  // campaign's, the idle novice's pirate of her level, firstfights.ts — come all the same).
  if (other.isPlayer && (role === 'beast' || role === 'pirate') && noviceSpared(game, npc, other)) return false;
  // The beasts of the sea (docs/12 P4): the predators hunt captains; the sea's ships and the beasts leave each other be.
  if (role === 'beast') return other.isPlayer && (beastPredator(npc, other) || (npc.attackers.get(other.id) ?? -999) > game.now - 120);
  // The Harpoon's whalers and the hunters go for the beasts they see (docs/16 P1).
  if (other.npcRole === 'beast') return (role === 'hunter' || npc.faction === 'harpoon') && npc.ownerId === null && !other.hasEffect('submerged');
  // A convoy's escort answers whoever fires on any of its ships; a merchant's escort, whoever fires on her.
  if (npc.convoyId !== undefined && convoyFoe(game, npc.convoyId, other)) return true;
  if (npc.escortOf !== undefined && ((game.ships.get(npc.escortOf)?.attackers.get(other.id) ?? -999) > game.now - 120)) return true;
  // ...and goes for a raider bearing down on her before the first shot (docs/16 P1).
  if (npc.escortOf !== undefined && !other.isPlayer && game.npcs.get(other.id)?.target === npc.escortOf) return true;
  // A caravan's escort answers whoever fires on any ship of it.
  if (npc.caravanId !== undefined && npc.npcRole === 'patrol') {
    for (const o of game.ships.values()) if (o.caravanId === npc.caravanId && (o.attackers.get(other.id) ?? -999) > game.now - 120) return true;
    return false;
  }
  // A hidden cove is neutral water for those who know it.
  if (other.isPlayer && other.hasFlag('cove_knowledge') && coveAt(game, other)) return false;
  // False Colors: law and bounty hunters see a merchant.
  if (other.hasFlag('false_colors') && (role === 'patrol' || role === 'hunter') && !(npc.attackers.get(other.id) ?? 0)) return false;
  if (npc.ownerId !== null) {
    // Escort: hostile to whoever is hostile to its owner.
    if (other.id === npc.ownerId || other.ownerId === npc.ownerId) return false;
    const owner = game.ships.get(npc.ownerId);
    // (forum 2026-10-30, Нефигугум: «сопровождение нападает на них» — her squadron by the guards' rule too: it answers
    // whoever fired on her or on it, joins her own mark, and starts nothing with a ship at peace; the old rule took any
    // ship that ever traded a blow with her, a bump included, for a foe for good)
    // (forum 70, Эдуард: «боевой корабль из моего конвоя … постоянно агрился на патруль» — every guard of a captain's,
    // the Admiral's hired escort too, by that rule: a patrol her patent sets on her is answered, never fired on first)
    if (npc.hiredBy !== undefined || npc.fleetId || owner?.isPlayer) return !!owner && hiredFoe(game, npc, owner, other);
    const lately = (m: Map<number, number>, id: number) => (m.get(id) ?? -999) > game.now - 120;
    return !!owner && (game.isHostile(other, owner) || lately(owner.attackers, other.id) || lately(other.attackers, owner.id));
  }
  if (game.npcs.get(npc.id)?.practice === other.id) return true;
  if (other.isPlayer && game.npcs.get(npc.id)?.huntFor === other.id) return true;
  // A ship sent after her (the campaign's fight, a band after her cargo, a bounty hunter): her foe in any water — in
  // Saltmarrow's safe water the opening's tender was no foe of hers, so the target frame took a shark beside it and the
  // finger's «Атаковать» went for the shark; «Первый залп» could not be done (QA 2026-10-22).
  if (other.isPlayer && other.accountId !== null && game.npcs.get(npc.id)?.huntAccount === other.accountId && !other.surrendered) return true;
  if (other.attackers.has(npc.id) && game.now - (npc.attackers.get(other.id) ?? -999) < 120) return true;
  if ((npc.attackers.get(other.id) ?? -999) > game.now - 120) return true;
  const safety = REGIONS[other.region].safety;
  if (other.isPlayer) {
    const p = game.profileOf(other);
    const wanted = other.wantedCache;
    // «Каперский патент» (patent.ts): the patent's enemies' patrols and hunters come for a privateer in their waters.
    if ((role === 'patrol' || role === 'hunter') && patentHunted(game, npc, other)) return true;
    switch (role) {
      case 'patrol':
        if (other.hasEffect('bribe_signal') && npc.faction !== 'harpoon') return false;
        // (the Bribe Signal's ranks and facets reach the pirates and the hunters too: docs/25 item 29, abilities.ts)
        // The pirate flag (docs/24 D1: «на вас напасть могут все»): the Crown's and the League's patrols come for her.
        if (coloursOf(p) === 'pirate' && (npc.faction === 'crown' || npc.faction === 'league')) return true;
        // …and with a skull on her the Harpoon's too (forum 34: the law hunts a skulled pirate harder — flaglaw.ts).
        if (coloursOf(p) === 'pirate' && wanted >= 1 && npc.faction === 'harpoon') return true;
        return wanted >= 2 && (npc.faction === 'crown' || (npc.faction === 'league' && wanted >= 3) || (npc.faction === 'harpoon' && wanted >= 4));
      case 'hunter':
        if (other.hasEffect('bribe_signal') && (other.talentReady.bribeReach ?? 0) >= 2) return false;
        return wanted >= 3;
      case 'pirate':
        // The Smuggler's bribe from its third rank (docs/25 item 29): the sea's pirates take her money too.
        if (other.hasEffect('bribe_signal') && (other.talentReady.bribeReach ?? 0) >= 1 && !npc.lairGuard) return false;
        // Sworn to the Code: the Brethren do not fire first.
        if (p?.oath === 'code') return false;
        // A lair's garrison (docs/16 #7) goes for any captain who comes to its island.
        if (npc.lairGuard && !other.surrendered) return true;
        // The Brethren's honour (forum 34): a captain under the pirate flag is one of them — let be unless she wronged
        // one of them lately (flaglaw.ts honourSpares; a ship she fired on answers her whatever, above).
        if (honourSpares(game, npc, other)) return false;
        // A captain who joined them on their prey sails with them for a while (docs/16 P1).
        if (joinedRaid(game, npc, other)) return false;
        // Under a friend's guns (docs/12 P6): only a pirate well above her dares.
        if (other.guardedUntil > game.now && npc.shipLevel < other.shipLevel + 2) return false;
        // Gold Fever: a hoard in the hold draws pirates even into safe water.
        if (safety === 'safe' && !p?.explore.hoardAboard) return false;
        if (p && (p.reputation.confederacy ?? 0) >= 30) return false;
        // Neutral colours (docs/24 D1): «на нейтральный флаг только пираты NPC могут нападать иногда, очень редко» — but
        // not in lawless water, where a neutral captain is anyone's (owner, 2026-10-09: «правил вообще нет»).
        if (p && coloursOf(p) === 'neutral' && safety !== 'lawless' && !pirateDares(game, game.npcs.get(npc.id), other)) return false;
        return !other.surrendered;
      case 'ghost':
        if (other.hasFlag('tattoo_dutchman') || other.hasFlag('fh_dutchman')) return false; // the Flying Dutchman's mark (docs/12 P9)
        // The Crown's safe water (mid-game QA 2026-10-22): in the Tide of the Dead the drowned sail every sea, but in the
        // starter's they pass a captain by, as the pirates do — a ⚓7 ghost ship came for a ⚓4 newcomer by Saltmarrow.
        if (safety === 'safe') return false;
        return !pactNeutral(other, npc, game.now);
      case 'boss':
        return true;
      default:
        return false;
    }
  }
  // NPC vs NPC.
  const oRole = other.npcRole;
  switch (role) {
    case 'pirate':
      return (oRole === 'merchant' || oRole === 'fisher') && safety !== 'safe' && !other.surrendered;
    case 'patrol':
    case 'hunter':
      return oRole === 'pirate' || oRole === 'ghost';
    case 'ghost':
      return oRole !== 'ghost' && oRole !== 'boss';
    case 'boss':
      return oRole !== 'ghost' && oRole !== 'boss';
    default:
      return false;
  }
}

/** A ship hired at sea (seahire.ts, owner 2026-10-25) answers for her captain, and starts nothing herself: whoever fired
 *  on her captain or on her, or her captain's own mark once she fired on it or ordered the attack (the pursuit); out of the
 *  Crown's safe water also a ship bearing down on her captain. Never a captain in safe water, whatever the quarrel (the
 *  colours and the duels rule the rest: combat.ts damageBlocked, pvp.ts — her captain's own). */
export function hiredFoe(game: Game, npc: ShipEntity, owner: ShipEntity, other: ShipEntity): boolean {
  if (!other.alive || other.docked || other.surrendered || other.id === owner.id || other.ownerId === owner.id) return false;
  const now = game.now;
  // (a guard, not a hunter: she lets a foe go once it is this far from her captain and comes back to her — QA 2026-10-25,
  // she ran a beaten rover down a kilometre off)
  if (dist(other.state.x, other.state.y, owner.state.x, owner.state.y) > HIRE_LEASH) return false;
  const safe = REGIONS[other.region]?.safety === 'safe';
  if (other.isPlayer && safe) return false;
  const lately = (m: Map<number, number>, id: number) => (m.get(id) ?? -999) > now - 120;
  if (lately(owner.attackers, other.id) || lately(npc.attackers, other.id) || lately(other.attackers, owner.id)) return true;
  // (forum 70: whoever fires on a ship of her squadron — her merchant above all — is the squadron's foe)
  const wards = wardsOf(game, owner);
  for (const w of wards) if (w !== npc && lately(w.attackers, other.id)) return true;
  const run = pursuitOf(owner);
  if (run && run.target === other.id) return true;
  // A raider bearing down on her or on a ship of her squadron is gone for before the first shot — never a patrol, a
  // hunter, an escort or a peaceful ship of any flag: one her patent (or her flag) sets on her is answered when it fires,
  // not fired on first (forum 70).
  if (!safe && !other.isPlayer && !LAW_ROLES.has(other.npcRole as NpcRole) && !peacefulNpc(game, other)) {
    const t = game.npcs.get(other.id)?.target;
    if (t === owner.id && npcHostileTo(game, other, owner)) return true;
    if (t !== null && t !== undefined && wards.some((k) => k.id === t)) return true;
  }
  return false;
}

/** The roles a captain's guard never fires on first, whoever they sail for (forum 70). */
const LAW_ROLES = new Set<NpcRole>(['patrol', 'hunter', 'escort', 'merchant', 'fisher']);

/** Her squadron's ships at sea (her own, hired, the Admiral's escort, her guards hired at sea), once a tick. */
const wardCache = new WeakMap<ShipEntity, { tick: number; list: ShipEntity[] }>();
export function wardsOf(game: Game, owner: ShipEntity): ShipEntity[] {
  const c = wardCache.get(owner);
  if (c && c.tick === game.tick) return c.list;
  const list: ShipEntity[] = [];
  game.forShipsNear(owner.state.x, owner.state.y, HIRE_LEASH, (o) => {
    if (o.ownerId === owner.id && o.alive && !o.prize) list.push(o);
  });
  wardCache.set(owner, { tick: game.tick, list });
  return list;
}

/** Whether `o` is on her or on a ship of her squadron: fired on one of them lately, or her brain's mark is one. */
function onWard(game: Game, owner: ShipEntity, o: ShipEntity): boolean {
  const t = game.npcs.get(o.id)?.target;
  const lately = (m: Map<number, number>) => (m.get(o.id) ?? -999) > game.now - 30;
  if (t === owner.id || lately(owner.attackers)) return true;
  for (const w of wardsOf(game, owner)) if (t === w.id || lately(w.attackers)) return true;
  return false;
}

/** A guard's choice of foe: one on her captain or her squadron counts as this much nearer (forum 70: the warship
 *  goes to the merchant's help rather than for the nearest sail). */
export const WARD_PULL = 400;

/** Her own merchant's, fisher's or scout's station: close abeam of her captain, a little forward, one on each side
 *  (inside the warships' formation, forum 70). */
export function auxStation(slot: number): { x: number; y: number } {
  return slot % 2 ? { x: -48, y: 12 } : { x: 48, y: 12 };
}

/** A hired ship's station off her captain's beam (the first to starboard, the second to port), metres (x across, y along). */
export function hireStation(slot: number): { x: number; y: number } {
  return slot % 2 ? { x: -95, y: -25 } : { x: 95, y: -25 };
}

/** A hired guard breaks off the fight below this share of her hull. */
export const HIRE_BREAK_OFF = 0.5;

/** How far from her captain a hired guard still fights (metres). */
export const HIRE_LEASH = 650;

/** Lying off a harbour while her captain is in port: this far from its quays (metres). */
export const HIRE_WAIT_R = 520;

/** Back to her own course after a contract (seahire.ts): her road to her port again, or a new leg. */
export function resumeCourse(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  brain.target = null;
  brain.chase = null;
  brain.fleeFrom = null;
  brain.preySince = undefined;
  const dest = brain.destPort ? game.portById(brain.destPort) : null;
  const path = dest ? findPath(game.world, ship.state.x, ship.state.y, dest.x, dest.y, 40000) : null;
  if (path) setPath(brain, path);
  else if (!replan(game, ship, brain)) brain.path = null;
}

function detectionRange(game: Game, npc: ShipEntity, other: ShipEntity): number {
  let r = npc.stats.detection * NPC_SIGHT * signature(other);
  if (other.hasFlag('hidden') || other.hasFlag('sheltered')) return 115; // (a shelter hides her from the sea's ships: forum 45)
  if (other.hasFlag('dark_running')) r *= other.talentReady.darkSeen || 0.4; // her Dark Running's facet (docs/25 item 38)
  if (other.hasFlag('lamplighter') && npc.npcRole === 'ghost') r *= 2; // the Lamplighter's lights draw the dead
  const w = game.weatherOf(other);
  if (w === 'fog') r *= 0.55;
  else if (w === 'rain' || w === 'storm') r *= 0.75;
  if (isNight(game.now)) r *= 0.8;
  return r;
}

// ------------------------------------------------------------------ per-tick update

export function updateNpc(game: Game, ship: ShipEntity, brain: NpcBrain, dt: number, nearestPlayerDist: number): void {
  const now = game.now;
  if (!ship.alive) return;
  if (ship.guardOf) return holdGuard(game, ship); // a guard of the adventure map stands where it is (docs/17 H4)
  if (brain.expiresAt && now > brain.expiresAt && nearestPlayerDist > 2500) {
    game.removeShip(ship.id);
    return;
  }
  if (ship.ownerId !== null && ship.removeAt && now > ship.removeAt) {
    game.toastShip(game.ships.get(ship.ownerId) ?? null, `${ship.name} signals farewell and bears away.`, 'info');
    game.removeShip(ship.id);
    return;
  }

  // LOD transitions.
  const wantActive = nearestPlayerDist < NPC_ACTIVE_RADIUS || ship.ownerId !== null;
  if (wantActive && !brain.active) promote(game, ship, brain);
  else if (!wantActive && brain.active) {
    if (nearestPlayerDist > NPC_ACTIVE_RADIUS * 1.25 && !ship.inCombat(now) && !ship.boarding) {
      if (now - brain.farSince > 8) demote(game, ship, brain);
    } else brain.farSince = now;
  } else if (wantActive) brain.farSince = now;

  if (!brain.active) {
    abstractStep(game, ship, brain, dt);
    return;
  }
  if (ship.boarding) return;
  if (ship.surrendered) {
    ship.input = { rudder: 0, sailTarget: 0 };
    if (!brain.surrenderedAt) brain.surrenderedAt = now;
    if (now - brain.surrenderedAt > SURRENDER_WAIT && !ship.lootLockedFor) {
      ship.surrendered = false;
      brain.surrenderedAt = 0;
      brain.fleeFrom = null;
      surrenderClosed(game, ship); // she thinks better of it: the card goes
    }
    return;
  }
  if (now >= brain.nextThink) {
    brain.nextThink = now + 0.25 + game.rng.float() * 0.1;
    think(game, ship, brain);
    // docs/19 D6: a merchant or a fisher on her way with nothing to run from looks about her half as often; a fighter
    // with no prey in sight a little less often.
    if (!ship.inCombat(now)) {
      // ...and out of the near water of every captain (beyond a kilometre) every one of them a little less often too.
      if (nearestPlayerDist > 1000 && nearestPlayerDist < Infinity && ship.ownerId === null) brain.nextThink += 0.2;
      if ((brain.role === 'merchant' || brain.role === 'fisher') && brain.fleeFrom === null) brain.nextThink += 0.3;
      else if (brain.target === null && !brain.chase && ship.ownerId === null && brain.leader === undefined) brain.nextThink += 0.3;
    }
  }
}

function promote(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  brain.active = true;
  if (brain.path) {
    const p = pointAlong(brain.path, brain.traveled);
    ship.state.x = p.x;
    ship.state.y = p.y;
    ship.state.heading = p.heading;
    brain.wp = p.index;
  }
  ship.state.speed = cruiseSpeed(ship) * 0.8;
  ship.state.sail = 0.75;
  ship.input = { rudder: 0, sailTarget: 1 };
  game.grid.upsert(ship.id, ship.state.x, ship.state.y);
}

function demote(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  brain.active = false;
  brain.target = null;
  brain.fleeFrom = null;
  const dest = brain.destPort ? game.portById(brain.destPort) : null;
  const path = dest ? findPath(game.world, ship.state.x, ship.state.y, dest.x, dest.y, 40000) : null;
  if (path) setPath(brain, path);
  else if (!planWander(game, ship, brain)) brain.path = null;
  game.grid.remove(ship.id);
}

function abstractStep(game: Game, ship: ShipEntity, brain: NpcBrain, dt: number): void {
  // Out of sight but on someone's trail (a gold trail, a hunt): steer the voyage toward them.
  if (brain.chase) {
    const c = game.ships.get(brain.chase.id);
    if (!c || !c.alive || c.docked || game.now > brain.chase.until) brain.chase = null;
    else if (game.now >= brain.nextThink) {
      brain.nextThink = game.now + 5;
      const path = findPath(game.world, ship.state.x, ship.state.y, c.state.x, c.state.y, 20000);
      if (path) setPath(brain, path);
    }
  }
  if (!brain.path) {
    if (!replan(game, ship, brain)) game.removeShip(ship.id);
    return;
  }
  brain.traveled += cruiseSpeed(ship) * SPEED_SCALE * dt;
  const p = pointAlong(brain.path, brain.traveled);
  ship.state.x = p.x;
  ship.state.y = p.y;
  ship.state.heading = p.heading;
  ship.state.speed = cruiseSpeed(ship);
  if (brain.traveled >= brain.length) arrive(game, ship, brain);
}

/** Arrival at the end of a path: merchants trade and re-plan, others pick a new leg. */
function arrive(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  if (ship.caravanId) return; // a captain's caravan keeps its own route (caravans.ts)
  if (brain.keep && (brain.holdUntil ?? 0) > game.now) return; // lying to a while
  if (ship.convoyOf && brain.destPort === ship.convoyOf.to) return convoyArrived(game, ship);
  if (brain.destPort) {
    const port = game.portById(brain.destPort);
    const market = port ? game.markets.get(port.id) : undefined;
    if (port && market && ship.npcRole === 'merchant') {
      const from = ship.caravanFrom ? game.portById(ship.caravanFrom) : undefined;
      for (const id in ship.cargo) {
        const g = id as GoodId;
        const n = ship.cargo[g] ?? 0;
        if (n > 0 && from && market.goods[g]) caravanSold(game, ship, from, port, g, n);
        if (n > 0 && market.goods[g]) applyTrade(market, g, n);
        delete ship.cargo[g];
      }
      ship.purse = Math.min(2 * seaPurse('merchant', ship.shipLevel, 0.5), ship.purse + Math.round(seaPurse('merchant', ship.shipLevel, game.rng.float()) * 0.3)); // docs/31 §9
      ship.hull = ship.stats.hullMax;
      ship.sails = ship.stats.sailHpMax;
      ship.crew = Math.max(ship.crew, Math.round(ship.stats.crewMax * 0.6));
      ship.surrendered = false;
      if (planMerchantVoyage(game, ship, brain, port)) return;
    }
  }
  if (replan(game, ship, brain)) return;
  if (!brain.keep) return game.removeShip(ship.id);
  brain.holdUntil = game.now + 6;
  ship.input = { rudder: 0, sailTarget: 0.15 };
}

function replan(game: Game, ship: ShipEntity, brain: NpcBrain): boolean {
  if (ship.npcRole === 'merchant' || ship.npcRole === 'fisher') {
    const port = game.nearestPort(ship.state.x, ship.state.y);
    if (!port) return false;
    if (ship.npcRole === 'merchant') return planMerchantVoyage(game, ship, brain, port);
  }
  return planWander(game, ship, brain);
}

// ------------------------------------------------------------------ active AI

/** How far a merchant or a fisher looks for danger (she runs from what is within 1.4 km). */
const CALM_LOOK = 700;

function think(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  const now = game.now;
  const role = brain.role;
  // Perception. docs/19 D6: a merchant or a fisher looks only for danger, and only as far as she would run from it
  // (1.4 km) — with the sea's ships twice as many, a look over the whole of her sight cost four times as much.
  const calm = role === 'merchant' || role === 'fisher';
  let threat: ShipEntity | null = null;
  let threatD = Infinity;
  let prey: ShipEntity | null = null;
  let preyD = Infinity;
  let preyScore = Infinity;
  const guarded = ship.ownerId !== null && !ship.prize ? game.ships.get(ship.ownerId) : undefined;
  const ward = guarded?.isPlayer ? guarded : undefined;
  game.forShipsNear(ship.state.x, ship.state.y, calm ? Math.min(ship.stats.detection * NPC_SIGHT, CALM_LOOK) : ship.stats.detection * NPC_SIGHT, (o) => {
    if (o.id === ship.id || !o.alive || o.docked) return;
    if ((brain.spared.get(o.id) ?? 0) > now) return;
    const d = dist(ship.state.x, ship.state.y, o.state.x, o.state.y);
    if (d > detectionRange(game, ship, o)) return;
    if (!calm && !ship.escortAux && npcHostileTo(game, ship, o)) {
      const score = ward && onWard(game, ward, o) ? d - WARD_PULL : d;
      if (score < preyScore) {
        preyScore = score;
        preyD = d;
        prey = o;
      }
    }
    // (a merchant or a fisher runs from a black flag before the first shot: forum 34, flaglaw.ts)
    if ((game.isHostile(o, ship) || (calm && fleesFrom(game, ship, o, d))) && d < threatD) {
      threatD = d;
      threat = o;
    }
  });
  if (brain.huntAccount !== null) {
    const hunted = game.shipOfAccount(brain.huntAccount);
    if (hunted && loseTrail(game, ship, hunted)) {
      brain.huntAccount = null; // the wake went cold
      brain.expiresAt = now + 60;
    } else if (hunted && hunted.alive && !hunted.docked) {
      prey = hunted;
      preyD = dist(ship.state.x, ship.state.y, hunted.state.x, hunted.state.y);
    }
  }
  // The First Watch's raider has one pupil: a merchantman passing nearer does not lure her off the lesson.
  if (brain.practice !== undefined) {
    const p = game.ships.get(brain.practice);
    if (p && p.alive && !p.docked && !p.hasFlag('hidden') && !p.hasFlag('sheltered')) {
      prey = p;
      preyD = dist(ship.state.x, ship.state.y, p.state.x, p.state.y);
    }
  }
  // A fighter at work on one of the sea's ships keeps to her (docs/16 P1): a captain sailing nearer does not lure her
  // off it, unless that captain fires on her.
  {
    const focusId = brain.target ?? brain.chase?.id ?? null;
    const f = focusId !== null && focusId !== (prey as ShipEntity | null)?.id ? game.ships.get(focusId) : undefined;
    const p = prey as ShipEntity | null;
    if (f && p && !f.isPlayer && f.alive && !f.docked && npcHostileTo(game, ship, f) && (ship.attackers.get(p.id) ?? -999) < now - 60) {
      const fd = dist(ship.state.x, ship.state.y, f.state.x, f.state.y);
      if (fd < ship.stats.detection * NPC_SIGHT * 1.3) {
        prey = f;
        preyD = fd;
      }
    }
  }
  if (!prey && brain.chase) {
    const c = game.ships.get(brain.chase.id);
    if (!c || !c.alive || c.docked || now > brain.chase.until || !npcHostileTo(game, ship, c) || c.hasFlag('hidden') || c.hasFlag('sheltered')) brain.chase = null;
    else {
      prey = c;
      preyD = dist(ship.state.x, ship.state.y, c.state.x, c.state.y);
    }
  }

  // Ships lashed in a boarding are out of the fight until it is over: no one hunts them or flees from them.
  if (prey && (prey as ShipEntity).grappled && ship.boarding?.with !== (prey as ShipEntity).id) prey = null;
  // A captain in a battle of hers (a stack's, a lair's, a boarding) or in its grace: dropped, whatever brought her
  // (a hunt, the lesson, a chase) — owner, 2026-10-22 (a pirate grappled her as the gulls' fight ended).
  if (prey && untouchable(game, prey as ShipEntity)) {
    if (brain.target === (prey as ShipEntity).id) brain.target = null;
    prey = null;
  }
  if (threat && untouchable(game, threat as ShipEntity)) threat = null;
  // Under a white flag to her (ceasefire.ts): never her prey, whatever brought her (a hunt, a chase, a pack's call).
  if (prey && ship.truceUntil > now && (brain.truce?.get((prey as ShipEntity).id) ?? 0) > now) prey = null;
  if (threat && (threat as ShipEntity).grappled) threat = null;
  // A hired guard battered to half her hull breaks off and keeps by her captain (seahire.ts): she is paid to guard, not
  // to sink with her (owner, 2026-10-25: «заметно легче, но не прогулка» — at full fight she won an elite's battle alone).
  if (ship.hiredBy !== undefined && ship.hull < ship.stats.hullMax * HIRE_BREAK_OFF) prey = null;
  // Her own merchant, fisher or scout goes for nobody: she keeps her station by her captain (forum 70).
  if (ship.escortAux) prey = null;

  if (brain.fireship !== undefined) {
    fireshipThink(game, ship, brain);
    return;
  }
  // A prize under a prize crew keeps station astern of her captor and never fights.
  if (ship.prize) {
    const owner = ship.ownerId !== null ? game.ships.get(ship.ownerId) : undefined;
    if (owner) {
      const d = dist(ship.state.x, ship.state.y, owner.state.x, owner.state.y);
      const behind = headingVec(owner.state.heading + Math.PI);
      const px = owner.state.x + behind.x * 220, py = owner.state.y + behind.y * 220;
      steer(game, ship, brain, headingOf(px - ship.state.x, py - ship.state.y), d > 400 ? 1 : d > 250 ? 0.75 : 0.25);
    }
    return;
  }
  // A ceasefire just agreed: she turns away from the captain who paid, before she goes her own way.
  if (brain.truceAway && brain.truceAway.until > now) {
    const o = game.ships.get(brain.truceAway.id);
    if (o && o.alive && !o.docked) {
      brain.target = null;
      steer(game, ship, brain, headingOf(ship.state.x - o.state.x, ship.state.y - o.state.y), 0.8);
      return;
    }
    brain.truceAway = undefined;
  }
  const peaceful = role === 'merchant' || role === 'fisher';
  if (peaceful) {
    const danger = (threat ?? (brain.fleeFrom !== null ? game.ships.get(brain.fleeFrom) ?? null : null)) as ShipEntity | null;
    if (danger && dist(ship.state.x, ship.state.y, danger.state.x, danger.state.y) < CALM_LOOK) {
      const beaten = ship.hull < ship.stats.hullMax * 0.35 || ship.crew < ship.stats.crewMax * 0.3 || ship.sails < ship.stats.sailHpMax * 0.25;
      // (to the one who beat her, close by: mid-game QA 2026-10-23 — battered by the sea's pirates, she struck to a captain
      // who had fired one ball at her 1200 m off)
      if (beaten && ship.inCombat(now) && foughtClose(game, ship, danger)) {
        struck(game, ship, brain, danger); // the card to the captain on her (docs/16 #3)
        return;
      }
      const away = headingOf(ship.state.x - danger.state.x, ship.state.y - danger.state.y);
      if (role === 'merchant') runLighter(game, ship, brain, danger);
      steer(game, ship, brain, away, 1);
      return;
    }
    brain.fleeFrom = null;
    followPath(game, ship, brain);
    return;
  }

  // Fighters. Battered past bearing and outgunned by a captain on her, she strikes her colours (docs/16 #3).
  if (strikeColours(game, ship, brain, (prey ?? threat) as ShipEntity | null)) return;
  const lowHull = ship.hull < ship.stats.hullMax * (ship.fleeAt ?? 0.22); // a named coward runs sooner, a brute never
  // (a foe softened for a fresh captain's first fights — the opening's tender — fights it out: since the reaches were
  // halved, owner 2026-10-22, a pirate running at 22 % outran a long 9-pounder's 205 m and the lesson was never done)
  if (role === 'pirate' && lowHull && prey && ship.softFor === undefined) {
    // (holed, she runs low in the water — forum 2026-10-30: a small pirate at 22 % outsailed a ⚓4 captain for ever)
    if (!ship.hasEffect('holed_run')) ship.addEffect({ id: 'holed_run', until: now + 4, mods: { maxSpeed: -HOLED_RUN } }, now);
    else { const e = ship.effects.find((x) => x.id === 'holed_run'); if (e) e.until = now + 4; }
    const away = headingOf(ship.state.x - (prey as ShipEntity).state.x, ship.state.y - (prey as ShipEntity).state.y);
    steer(game, ship, brain, away, 1);
    return;
  }
  if (prey) {
    const p = prey as ShipEntity;
    // Out of the fog: the first broadside from hiding is the ambush's (Shadow Strike); then she shows herself.
    if (brain.ambushing) {
      brain.ambushing = false;
      ship.effects = ship.effects.filter((e) => e.id !== 'ambush');
      ship.addEffect({ id: 'ambush', until: now + 8, flags: ['shadow_strike'] }, now);
    }
    // (no wolf pack round the First Watch's lesson, nor round a captain still in it)
    // (nor round a captain's first quarter of an hour, nor round a foe brought or sent for her — the campaign's softened
    // tender, a fresh captain's own-level pirate: QA 2026-10-22, a newcomer of ⚓3 off a safe harbour had three crews on
    // her at each cast-off and sank three times on «Свой берег»)
    if (role === 'pirate' && brain.target !== p.id && p.isPlayer && brain.practice === undefined && brain.huntFor === undefined && brain.huntAccount === null && ship.softFor === undefined && !inFirstWatch(game, p) && !fresh(game.profileOf(p))) rallyPack(game, ship, p);
    // No endless chases (docs/23 item 44): forty seconds after a captain and not a hit either way, and no nearer to her
    // for the last ten, she gives it up (a pack still beating up to her keeps coming).
    if (brain.preySince?.id !== p.id) brain.preySince = { id: p.id, t: now, best: preyD, closer: now };
    const ps = brain.preySince;
    if (preyD < ps.best - 30) {
      ps.best = preyD;
      ps.closer = now;
    }
    const lastHit = Math.max(ps.t, p.attackers.get(ship.id) ?? -Infinity, ship.attackers.get(p.id) ?? -Infinity);
    if (p.isPlayer && brain.practice === undefined && now - lastHit > CHASE_GIVE_UP && now - ps.closer > 10) {
      brain.spared.set(p.id, now + 120);
      brain.target = null;
      brain.chase = null;
      brain.preySince = undefined;
      return;
    }
    brain.target = p.id;
    if (ship.ownerId !== null) keepUp(game, ship, false); // (her station's haste is not for the fight)
    engage(game, ship, brain, p, preyD);
    return;
  }
  brain.target = null;
  brain.flank = undefined;
  // In fog or darkness a pirate lies low and waits for a sail to come to her.
  if (role === 'pirate' && !ship.prize && (game.weatherOf(ship) === 'fog' || isNight(now))) {
    if (!brain.ambushing) {
      brain.ambushing = true;
      ship.addEffect({ id: 'ambush', until: now + 900, flags: ['dark_running', 'shadow_strike'] }, now);
    }
    const path = brain.path;
    const [wx, wy] = path && brain.wp < path.length ? path[brain.wp] : [ship.state.x, ship.state.y];
    steer(game, ship, brain, headingOf(wx - ship.state.x, wy - ship.state.y), 0.15);
    return;
  }
  if (brain.ambushing) {
    brain.ambushing = false;
    ship.effects = ship.effects.filter((e) => e.id !== 'ambush');
    ship.recompute(now);
  }
  // A patrol keeps her place in the flagship's line.
  if (brain.leader !== undefined) {
    const lead = game.ships.get(brain.leader);
    if (lead && lead.alive && !lead.docked) {
      const side = (brain.slot ?? 1) % 2 ? -1 : 1;
      const f = headingVec(lead.state.heading), r = headingVec(lead.state.heading + Math.PI / 2);
      const back = 170 * Math.ceil((brain.slot ?? 1) / 2), across = 110 * side;
      const tx = lead.state.x - f.x * back + r.x * across, ty = lead.state.y - f.y * back + r.y * across;
      const d = dist(ship.state.x, ship.state.y, tx, ty);
      steer(game, ship, brain, d > 60 ? headingOf(tx - ship.state.x, ty - ship.state.y) : lead.state.heading, d > 300 ? 1 : d > 120 ? 0.8 : Math.max(0.3, lead.state.sail));
      return;
    }
    brain.leader = undefined;
  }
  if (ship.ownerId !== null) {
    const owner = game.ships.get(ship.ownerId);
    // A ship hired at sea does not follow her captain into port (seahire.ts): she lies off the harbour, the clock running.
    if (owner && owner.docked && ship.hiredBy !== undefined) return waitOffHarbour(game, ship, brain, owner);
    if (owner) {
      // Keep station in the flagship's formation (hired escorts), off her beam (hired at sea), or astern of her.
      const off = ship.escortAux ? auxStation(ship.auxSlot) : ship.fleetId ? formationOffset(owner.formation, ship.escortIndex) : ship.hiredBy !== undefined ? hireStation(ship.hireSlot) : { x: 0, y: -70 };
      const f = headingVec(owner.state.heading), r = headingVec(owner.state.heading + Math.PI / 2);
      const tx = owner.state.x + f.x * off.y + r.x * off.x, ty = owner.state.y + f.y * off.y + r.y * off.x;
      const d = dist(ship.state.x, ship.state.y, tx, ty);
      // Close up fast when out of station; match the flagship's heading once there.
      // (forum 2026-10-30, Нефигугум: the escorts fell astern and strayed — a ship of hers out of station by a cable
      // gets every hand to the braces until she is back: KEEP_UP's way, the wind no matter)
      keepUp(game, ship, d > KEEP_UP_FROM || (d > KEEP_UP_TO && ship.hasEffect(KEEP_UP_ID)));
      if (ship.hiredBy !== undefined || ship.fleetId) {
        // (a hired guard keeps abreast of her: she presses on while astern of her station and eases off ahead of it —
        // at the fleet's 0.8 she trailed a captain under full sail by a cable, QA 2026-10-25)
        const ahead = (ship.state.x - tx) * f.x + (ship.state.y - ty) * f.y;
        const want = d > 40 ? headingOf(tx - ship.state.x + f.x * 40, ty - ship.state.y + f.y * 40) : owner.state.heading;
        const sail = ahead > 25 ? Math.max(0.1, owner.state.sail - 0.35) : d > 120 ? 1 : d > 30 ? Math.min(1, owner.state.sail + 0.3) : Math.max(0.15, owner.state.sail);
        steer(game, ship, brain, want, sail);
        return;
      }
      const want = d > 60 ? headingOf(tx - ship.state.x, ty - ship.state.y) : owner.state.heading;
      steer(game, ship, brain, want, d > 300 ? 1 : d > 120 ? 0.8 : Math.max(0.3, owner.state.sail));
      return;
    }
  }
  followPath(game, ship, brain);
}

/** A ship of a captain's squadron this far from her station presses on with KEEP_UP (forum 2026-10-30), until she is
 *  this near it again. */
export const KEEP_UP_FROM = 160;
export const KEEP_UP_TO = 50;
export const KEEP_UP_ID = 'keep_station';
export const KEEP_UP = { maxSpeed: 0.8, accel: 3, turnRate: 0.5 } as const;

/** Her squadron's «keep station» on or off. */
export function keepUp(game: Game, ship: ShipEntity, on: boolean): void {
  if (on === ship.hasEffect(KEEP_UP_ID)) return;
  if (on) ship.addEffect({ id: KEEP_UP_ID, until: game.now + 1e9, mods: { ...KEEP_UP }, flags: ['personal_wind'] }, game.now);
  else {
    ship.effects = ship.effects.filter((e) => e.id !== KEEP_UP_ID);
    ship.recompute(game.now);
  }
}

/** Her captain in port: she stands off to HIRE_WAIT_R from the harbour on her own side of it and lies to there. */
function waitOffHarbour(game: Game, ship: ShipEntity, brain: NpcBrain, owner: ShipEntity): void {
  const port = game.nearestPort(owner.state.x, owner.state.y);
  if (!port) {
    ship.input = { rudder: 0, sailTarget: 0 };
    return;
  }
  const d0 = dist(ship.state.x, ship.state.y, port.x, port.y);
  const ux = d0 > 1 ? (ship.state.x - port.x) / d0 : 0, uy = d0 > 1 ? (ship.state.y - port.y) / d0 : 1;
  const tx = port.x + ux * HIRE_WAIT_R, ty = port.y + uy * HIRE_WAIT_R;
  const d = dist(ship.state.x, ship.state.y, tx, ty);
  if (d0 >= HIRE_WAIT_R - 40 || d < 50) {
    ship.input = { rudder: 0, sailTarget: 0 };
    return;
  }
  steer(game, ship, brain, headingOf(tx - ship.state.x, ty - ship.state.y), d > 200 ? 0.8 : 0.4);
}

function followPath(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  const path = brain.path;
  if (!path || brain.wp >= path.length) {
    arrive(game, ship, brain);
    return;
  }
  const [wx, wy] = path[brain.wp];
  const d = dist(ship.state.x, ship.state.y, wx, wy);
  if (d < 260) {
    brain.wp++;
    if (brain.wp >= path.length) {
      arrive(game, ship, brain);
      return;
    }
  }
  // Keep abstract progress roughly in sync for a clean demotion.
  brain.traveled = Math.min(brain.length, brain.traveled + ship.state.speed * SPEED_SCALE * 0.3);
  steer(game, ship, brain, headingOf(wx - ship.state.x, wy - ship.state.y), 1);
}

/** A pirate's chain shot on a captain's ship stops once her canvas is down to this share (owner 2026-10-30), and she
 *  counts as beaten down for the grapples there (was 45 % and 40 %: the pirate stripped her rigging to run her down). */
export const NPC_CHAIN_TO_CAPTAIN = 0.8;
function captainSail(t: ShipEntity): boolean {
  return t.isPlayer || t.ownerId !== null;
}

function chooseAmmo(ship: ShipEntity, target: ShipEntity, d: number, wantsBoard: boolean, boardingNow = wantsBoard): AmmoId {
  const has = (a: AmmoId) => ship.ammo[a] > 0;
  const inRange = (a: AmmoId) => d < Math.max(effectiveRange(ship, 'port', a), effectiveRange(ship, 'starboard', a)) * 0.95;
  if (boardingNow && has('grape') && inRange('grape') && target.crew > target.stats.crewMax * 0.35) return 'grape';
  // (owner 2026-10-30, «паруса очень быстро выходят из строя, буквально после одного-двух нападений»: a pirate's chain
  // takes a captain's canvas down to four fifths, enough to slow her, not the 45 % that left it in rags every fight)
  if (wantsBoard && has('chain') && inRange('chain') && target.sails > target.stats.sailHpMax * (captainSail(target) ? NPC_CHAIN_TO_CAPTAIN : 0.45)) return 'chain';
  if (has('round')) return 'round';
  return has('chain') ? 'chain' : 'grape';
}

export function engage(game: Game, ship: ShipEntity, brain: NpcBrain, target: ShipEntity, d: number): void {
  // Pirates want the cargo, so they cripple and board; everyone else fights to sink. A ship with boarding off (docs/24
  // C1) is fought with the guns to the end.
  const wantsBoard = brain.role === 'pirate' && !boardingOff(game, target);
  // (grape only once she runs in for the grapples — her mark beaten down, or a captain's boarding run on her: since the
  // reaches were halved, owner 2026-10-22, her rigging band of 70–100 m lay inside grape's reach and she swept a fresh
  // captain's deck from the first broadside — the opening's crew lost before its first stack, QA 2026-10-23)
  const boardingNow = wantsBoard && (target.surrendered || target.sails < target.stats.sailHpMax * (captainSail(target) ? NPC_CHAIN_TO_CAPTAIN + 0.01 : 0.4) || target.crew < target.stats.crewMax * 0.5 || target.hull < target.stats.hullMax * 0.55 || target.hasEffect('board_run'));
  ship.ammoSel = chooseAmmo(ship, target, d, wantsBoard, boardingNow);
  // The First Watch's raider is a lesson, not a massacre: she closes as a pirate does (the pupil's grapples must reach
  // her) but never throws her own (she boarded, won and robbed a novice every 90 s, the lesson's gunnery never done).
  // (nor does a foe softened for a fresh captain's first fights, firstfights.ts: she comes alongside for the captain's
  // grapples since the reaches were halved, and is to be boarded, not to board a newcomer and win — QA 2026-10-23)
  if (wantsBoard && brain.practice === undefined && ship.softFor === undefined && canBoard(game, ship, target) === null && npcWouldBoard(game, ship, target)) {
    startBoarding(game, ship, target, 'standard');
    return;
  }
  // Her craft by her level (docs/12 §3.3): how much of the lead she allows, how wide she lets fly, her tricks.
  const sk = brain.skill ?? npcSkill(ship.shipLevel);
  // (A captain running in on her for the grapples, pursuit.ts board_run: a boarder meets her alongside — circling her at
  // her chain shot's hundred metres, since the reaches were halved (owner, 2026-10-22), the two never came together.)
  const weakened = target.surrendered || target.sails < target.stats.sailHpMax * (captainSail(target) ? NPC_CHAIN_TO_CAPTAIN + 0.01 : 0.4) || target.crew < target.stats.crewMax * 0.5 || target.hull < target.stats.hullMax * 0.55;
  ship.closingBoard=boardingNow&&brain.practice===undefined&&ship.softFor===undefined&&target.isPlayer&&d<=550?{target:target.id,until:game.now+1.5}:undefined;
  const { px, py, leadD, leadBearing } = engageHelm(game, ship, brain, target, d, wantsBoard ? (weakened || target.hasEffect('board_run') ? 'board' : 'rig') : 'guns', sk.lead);
  const rangeOf = (side: 'port' | 'starboard') => effectiveRange(ship, side, ship.ammoSel);
  // The sea's own hold their fire till they are within NPC_OPEN_FIRE of her, or the fight is joined.
  if (!npcMayFire(game, ship, brain, target, d)) return;
  const opened = () => (brain.opened = { id: target.id, t: game.now });
  for (const side of ['port', 'starboard'] as const) {
    if (ship.reload[side] > 0) continue;
    const off = Math.abs(angleDiff(sideHeading(ship, side), leadBearing));
    if (off < sk.arcDeg * DEG && leadD < rangeOf(side) * 0.98) {
      // Laid on her lead (docs/23 item 34), as far off in range as her craft allows; the sea's own gunners know their
      // wind and allow for it.
      const err = 1 + (game.rng.float() * 2 - 1) * sk.rangeErr;
      if (!fireBroadside(game, ship, side, leadD * err, { x: ship.state.x + (px - ship.state.x) * err, y: ship.state.y + (py - ship.state.y) * err }, 1, {})) opened();
    }
  }
  // A seasoned captain dashes out of a broadside held on her.
  if (sk.dash && d < 350 && (target.aimStart.port >= 0 || target.aimStart.starboard >= 0) && game.rng.chance(0.2)) dash(game, ship);
  // Chasers: pursuers fire from the bow, the pursued from the stern.
  const chaseRange = effectiveRange(ship, 'port', 'round') * 1.2;
  if (leadD < chaseRange) {
    const offBow = Math.abs(angleDiff(ship.state.heading, leadBearing));
    if (offBow < CHASER_CONE && ship.chaserReload.bow <= 0 && ship.cls.bowChasers) {
      if (!fireChaser(game, ship, 'bow', px, py, 1)) opened();
    } else if (Math.PI - offBow < CHASER_CONE && ship.chaserReload.stern <= 0 && ship.cls.sternChasers) {
      if (!fireChaser(game, ship, 'stern', px, py, 1)) opened();
    }
  }
}

/** How a fighter's helm works her foe: `guns` holds the best range for her broadsides and presents them, `rig` the
 *  same at chain-shot range (a boarder stripping the rigging), `close` runs straight in on her lead, `board` runs in on
 *  her lead and, within ALONGSIDE_FROM, comes alongside her (reach.ts: her beam, a parallel course, her way matched) —
 *  the only place the grapples fly from (owner, 2026-10-22). */
export type HelmMode = 'guns' | 'rig' | 'close' | 'board';
/** The boarder leaves the run in on the lead for the alongside helm this near her mark (metres, centre to centre). */
export const ALONGSIDE_FROM = 260;
/** What a broadside's course into the wind's eye costs her in the choice of side (as an angle to turn, radians). */
export const WIND_EYE_COST = 1.5;
/** Her broadside fight is held inside her guns' reach (docs/23 item 47): the hard turn in (0.85 rad, her guns well
 *  off her mark) only beyond this share of it, the easy one (0.4 rad, still within her gun captains' arc) down to
 *  FIGHT_NEAR of it. At the very edge of it two ships used to circle just out of range, firing nothing but the chasers. */
export const FIGHT_HOLD = 0.92;
export const FIGHT_NEAR = 0.7;
/** …and before her hull is this near a great one's (a zone boss, a monster, a boss: m, over half their lengths) — a third
 *  of a 12-pounder's reach was 130 m of water once, and is 60 m since the reaches were halved (owner, 2026-10-22): under
 *  a great ship's bow she sailed through her. */
export const CLEAR_HULLS = 30;
/** What a broadside's course onto something she would strike costs her in the choice of side (more than any other). */
export const FOUL_COST = 4;

/** The fighting helm (the sea's ships, and a captain's under «Атаковать», docs/23 item 33): steers, and says where her
 *  foe will be when a ball arrives (`lead`: the share of the true lead her gunners allow). `hold`: a captain's close
 *  fight (pursuit.ts, owner 2026-10-07) — the band she closes to and lies broadside on in, instead of the sea's own
 *  70–92% of her reach (the ladder of levels is tuned on that, tests/balance/). */
export function engageHelm(game: Game, ship: ShipEntity, brain: NpcBrain, target: ShipEntity, d: number, mode: HelmMode, lead: number, hold?: { best: number; near: number; far: number }): { px: number; py: number; leadD: number; leadBearing: number } {
  // (the sea's own work to NPC_OPEN_FIRE at most: they close to it and hold their band inside it)
  const rangeOf = (side: 'port' | 'starboard') => helmReach(ship, brain, effectiveRange(ship, side, ship.ammoSel));
  const maxRange = Math.max(rangeOf('port'), rangeOf('starboard'));
  const bearing = headingOf(target.state.x - ship.state.x, target.state.y - ship.state.y);
  // Lead the target by the ball's flight time (a green gunner allows only part of it).
  // (The shot and the ship both go SPEED_SCALE times as fast across the world, so the lead is as it was.)
  const flight = (d / 180) * lead;
  const tv = headingVec(target.state.heading);
  const px = target.state.x + tv.x * target.state.speed * flight;
  const py = target.state.y + tv.y * target.state.speed * flight;
  const leadD = dist(ship.state.x, ship.state.y, px, py);
  const leadBearing = headingOf(px - ship.state.x, py - ship.state.y);
  const out = { px, py, leadD, leadBearing };

  // A pack member comes round to her own side of the prey before she opens fire.
  if (brain.flank !== undefined && (brain.flankUntil ?? 0) > game.now && d > maxRange * 0.7) {
    const side = headingVec(target.state.heading + brain.flank);
    const fx = target.state.x + side.x * maxRange * 0.75, fy = target.state.y + side.y * maxRange * 0.75;
    // Her quarter dead to windward (docs/16 P5): beating round to it would cost more than it wins, so she goes
    // straight in.
    if (relWindDeg(headingOf(fx - ship.state.x, fy - ship.state.y), game.windFor(ship)) < FLANK_UPWIND_DEG) brain.flank = undefined;
    else if (dist(ship.state.x, ship.state.y, fx, fy) > 180) {
      steer(game, ship, brain, headingOf(fx - ship.state.x, fy - ship.state.y), 1);
      return out;
    }
  }
  // (The close fight runs straight at a mark past half as far again as the band's far edge: one running from her gained
  // on her all the way out to 1.5 × her reach, her bow 50° off it.)
  // (The sea's own, their band held inside NPC_OPEN_FIRE: they come round to present a side from NPC_PRESENT_FROM, not
  // run bow on at their mark to 1.5 × the band and spin there — owner 2026-10-22, the reaches halved; a captain coming
  // alongside found her mark weaving across her bow.)
  const own = brain.captain || ship.isPlayer;
  const runIn = hold ? hold.far * 1.5 : own ? maxRange * 1.5 : Math.max(maxRange * 1.5, NPC_PRESENT_FROM);
  // (…and they are well round, their side half presented, from NPC_EASY_FROM in: the easy turn in to their band)
  // (only for a captain running in on her for the grapples, board_run: against a ship lying still or fighting with her
  // guns the easy turn from 250 m closed 0.4 of her way a second, never came within her 150 m in the chase's forty
  // seconds and gave her up — game.test «NPC pirates hunt», 2026-10-23)
  const easyFrom = own || !target.hasEffect('board_run') ? 0 : NPC_EASY_FROM;
  if (d > runIn) {
    steer(game, ship, brain, bearing, 1, false, d);
  } else if (mode === 'board' && d < ALONGSIDE_FROM) {
    alongsideHelm(game, ship, brain, target);
  } else if (mode === 'close' || mode === 'board') {
    steer(game, ship, brain, leadBearing, d < 250 ? 0.75 : 1, false, leadD); // close for the grapple
  } else {
    // Present a loaded broadside, spiralling in or out to hold the ideal distance.
    const hPort = wrapAngle(bearing + Math.PI / 2); // target on our port beam
    const hStar = wrapAngle(bearing - Math.PI / 2);
    // The course that presents a side, turned in or out to hold her distance.
    const great = !!target.zoneBoss || target.cls.monster === true || target.npcRole === 'boss';
    const course = (side: 'port' | 'starboard'): number => {
      const inward = side === 'port' ? -1 : 1; // rotation that turns the bow toward the target
      const h = side === 'port' ? hPort : hStar;
      if (hold) {
        // The close fight: in at 29° off her beam (inside the gun captains' 36°: a broadside on her mark while she
        // closes) down to a little past the band's best, square on it there, out below its inside edge.
        if (d > hold.best * 1.15) return wrapAngle(h + inward * 0.5);
        // (a ship pressing in on her, forum 40: she bears away harder the nearer it comes, out of the grapples' reach —
        // a beast or a great one has no grapples, and is fought in the close band as it was)
        const grapples = target.npcRole !== 'beast' && !great && !target.bossOf && !target.bossPart;
        if (grapples && d < hold.near * 0.85) return wrapAngle(h - inward * 0.75);
        if (d < hold.near) return wrapAngle(h - inward * (grapples ? 0.45 : 0.35));
        return h;
      }
      // Boarders fight at chain-shot range to strip the rigging; others at their gun's comfortable range.
      const range = mode === 'rig' ? Math.min(rangeOf(side), effectiveRange(ship, side, 'chain')) : rangeOf(side);
      if (d > Math.max(range * FIGHT_HOLD, easyFrom)) return wrapAngle(h + inward * 0.85);
      if (d > range * FIGHT_NEAR) return wrapAngle(h + inward * 0.4);
      if (d < (great ? Math.max(range * 0.35, (ship.stats.length + target.stats.length) / 2 + CLEAR_HULLS) : range * 0.35) && mode === 'guns') return wrapAngle(h - inward * 0.35);
      return h;
    };
    // The quick sea fight (docs/23 item 47): a side whose course lies in the wind's eye cannot be held (she would sit at
    // the no-go edge for a whole tack, her guns 40–50° off her mark), and the other beam's course always can.
    const eye = ship.stats.noGoDeg + 6;
    // (2026-10-09: and a side whose course runs her onto a reef, a coast or a wreck close aboard is the other's:
    // circling her mark she ran her broadside's course over the reef the mark had skated across, and lost her hull on
    // it. Close aboard: a few lengths and her way's next seconds — a coast a cable off is the lead line's to round.)
    const look = ship.stats.length * 2 + 40 + ship.state.speed * 3;
    const score = (side: 'port' | 'starboard', h: number) =>
      Math.abs(angleDiff(ship.state.heading, h)) + (ship.reload[side] > 0 ? 1.2 : 0) + (rangeOf(side) < d * 0.9 ? 0.8 : 0) +
      (relWindDeg(course(side), game.windFor(ship)) < eye ? WIND_EYE_COST : 0) + (courseFoul(game, ship, course(side), look) ? FOUL_COST : 0);
    const side = score('port', hPort) <= score('starboard', hStar) ? 'port' : 'starboard';
    steer(game, ship, brain, course(side), 1, true);
  }
  return out;
}

/** How long the side she has chosen to come alongside on is held before it is looked at again (seconds); a side
 *  given up for the other one (foul: a skerry, a coast, a hulk, a reef in the water off that beam) held longer, so she
 *  crosses her mark's wake to it and does not swing back half-way. */
export const ALONGSIDE_SIDE_HOLD = 1;
export const ALONGSIDE_SIDE_SWAP_HOLD = 4;

/** Whether the water off her mark's `side` beam — where she would lie alongside, from a length astern of it to her
 *  mark's next three seconds ahead of it — has anything her hull or keel would strike (seaway.ts laneFoul). */
export function alongsideFoul(game: Game, ship: ShipEntity, t: ShipEntity, side: 1 | -1): boolean {
  const P = alongsidePoint(hullOf(ship), hullOf(t), side);
  const f = headingVec(t.state.heading);
  const back = ship.stats.length, ahead = ship.stats.length + Math.abs(t.state.speed) * SPEED_SCALE * 3;
  return laneFoul(game, ship, P.x - f.x * back, P.y - f.y * back, P.x + f.x * ahead, P.y + f.y * ahead, ship.stats.beam * 0.5 + 4);
}

/** The spot the boarder makes for alongside her mark (owner, 2026-10-22: the beam, ±35°, the gap ≤ 12 m — reach.ts):
 *  her mark's beam on the side she is on, unless the water there is foul (a skerry, a coast, a hulk, a reef her mark
 *  skirts) and the other beam's is clear — then the other, held a few seconds while she crosses. Both foul: her own
 *  side (the water opens as her mark sails on). `f`: the course to lie on (a mark with no way on her: either course, the
 *  one nearer her own head); `along`: metres the spot lies ahead of her along it. */
export function alongsideSpot(game: Game, ship: ShipEntity, brain: NpcBrain, t: ShipEntity): { P: { x: number; y: number; side: 1 | -1 }; f: { x: number; y: number }; dx: number; dy: number; dP: number; along: number } {
  const a = hullOf(ship), b = hullOf(t);
  if (brain.alongSide === undefined || game.now >= (brain.alongSideUntil ?? 0)) {
    const mine = alongsidePoint(a, b).side;
    let side = mine;
    let hold = ALONGSIDE_SIDE_HOLD;
    if (alongsideFoul(game, ship, t, mine) && !alongsideFoul(game, ship, t, -mine as 1 | -1)) {
      side = -mine as 1 | -1;
      hold = ALONGSIDE_SIDE_SWAP_HOLD;
    }
    brain.alongSide = side;
    brain.alongSideUntil = game.now + hold;
  }
  const P = alongsidePoint(a, b, brain.alongSide);
  let f = headingVec(t.state.heading);
  const own = headingVec(ship.state.heading);
  if (Math.abs(t.state.speed) < 1.5 && f.x * own.x + f.y * own.y < 0) f = { x: -f.x, y: -f.y };
  const dx = P.x - ship.state.x, dy = P.y - ship.state.y;
  return { P, f, dx, dy, dP: Math.hypot(dx, dy), along: dx * f.x + dy * f.y };
}

/** The boarder's helm alongside (owner, 2026-10-22: «абордаж вообще только когда поровняюсь с кораблем»): she makes
 *  for the water off her mark's beam on the side she is on, or the other when hers is foul (alongsideSpot), on a line that runs into it along
 *  her mark's course from astern, and matches her mark's way there — a little more while astern of the spot, less once
 *  past it. A mark lying still (struck, hove to, a hulk) is come alongside on whichever course she already holds. */
export function alongsideHelm(game: Game, ship: ShipEntity, brain: NpcBrain, t: ShipEntity): void {
  const { P, f, dx, dy, dP, along } = alongsideSpot(game, ship, brain, t);
  brain.alongLag = along;
  const lateral = Math.abs(dx * f.y - dy * f.x);
  const lead = clamp(dP * 0.6, 30, 120);
  // (far off she makes for her mark's quarter — the spot a little astern of her beam — and runs up along her side)
  const aft = dP > 60 ? Math.min(40, dP * 0.25) : 0;
  const qx = P.x + f.x * (lead - aft), qy = P.y + f.y * (lead - aft);
  // (as a fighter steers: off the no-go edge only — a beat's tack would lay her 50° off her mark's course — and on the
  // edge nearer her course each time, no tack held for half a minute)
  brain.tackUntil = 0;
  steer(game, ship, brain, headingOf(qx - ship.state.x, qy - ship.state.y), 1, true, dP + lead);
  // (far from the spot she comes up hand over fist; near it she matches her mark's way, a little more astern of it —
  // and keeps steerage way while she is still off to the side of it)
  // (the spot astern of her — she has run past it — she eases and lets her mark come up)
  const far = along > -15 ? clamp(dP * 0.1, 2, 14) : -2;
  const want = Math.max(lateral > 10 ? 4 : 0, Math.abs(t.state.speed) + (dP > 40 ? far : clamp(along * 0.15, -4, 4) + (lateral > 10 ? 2.5 : 0)));
  const v = ship.state.speed;
  ship.input.sailTarget = v > want + 0.6 ? (v > want + 3 ? 0 : 0.25) : v < want - 0.6 ? 1 : clamp(ship.input.sailTarget, 0.35, 0.75);
}

/** The helm to a point (a captain's run on a creature stack, docs/19 D7: tacking to windward and clear of islands, as
 *  the sea's own ships steer). */
export function helmTo(game: Game, ship: ShipEntity, brain: NpcBrain, x: number, y: number, sail = 1): void {
  steer(game, ship, brain, headingOf(x - ship.state.x, y - ship.state.y), sail);
}

/** The best angle off the wind to beat at (degrees from where it blows), by rig, no-go edge and wind: the heading that
 *  makes the most ground to windward. The sea's floor under the polar (no heading is dead, sailing.ts) and the head
 *  wind's push make it narrower than the no-go edge: a ship pinches up well inside it rather than reaching off along
 *  the edge (docs/16 P5). Cached; 0 means straight at it. */
const beatCache = new Map<string, number>();
export function beatAngle(rig: Rig, noGoDeg: number, weatherly: boolean, strength: number): number {
  const key = `${rig}|${Math.round(noGoDeg)}|${weatherly ? 1 : 0}|${Math.round(strength * 20)}`;
  let best = beatCache.get(key);
  if (best !== undefined) return best;
  let bv = -Infinity;
  best = 0;
  for (let rel = 0; rel <= 90; rel += 2) {
    const eff = Math.max(sailFloor(rel), polarEfficiency(rig, rel, noGoDeg, weatherly));
    const vmg = eff * windPush(rel, strength) * Math.cos(rel * DEG);
    if (vmg > bv + 1e-9) {
      bv = vmg;
      best = rel;
    }
  }
  beatCache.set(key, best);
  return best;
}

/** The courses she tries round what lies ahead, nearest first: radians off the one she wants. */
const AVOID = [0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4];

/** Her lead line on a course (seaway.ts laneFoul): whether anything her hull or her keel would strike lies within
 *  `len` metres of her middle that way — as wide as she is and 8 m. */
export function courseFoul(game: Game, ship: ShipEntity, h: number, len: number): boolean {
  const v = headingVec(h);
  return laneFoul(game, ship, ship.state.x, ship.state.y, ship.state.x + v.x * len, ship.state.y + v.y * len, ship.stats.beam * 0.5 + 8);
}

/** Steering with tacking and island avoidance. To windward (docs/16 P5): on the tack that points nearer her mark,
 *  held until the other tack points clearly nearer (the mark has crossed the wind's eye), then about. `upTo`: her
 *  mark's distance in a chase (what lies beyond it is not in her way). */
function steer(game: Game, ship: ShipEntity, brain: NpcBrain, desired: number, sail: number, fight = false, upTo = Infinity): void {
  const now = game.now;
  const wind = game.windFor(ship);
  const rel = relWindDeg(desired, wind);
  const from = wrapAngle(wind.dir + Math.PI);
  if (fight) {
    // Holding a broadside on her foe: she keeps off the no-go edge and zig-zags as she always did (the ladder of
    // levels is tuned on this, tests/balance/).
    const noGo = ship.stats.noGoDeg + 6;
    if (rel < noGo) {
      if (now > brain.tackUntil) {
        const a = wrapAngle(from + noGo * DEG), b = wrapAngle(from - noGo * DEG);
        const stillBeating = now - brain.tackUntil < 3;
        brain.tackSide = stillBeating ? -brain.tackSide : Math.abs(angleDiff(a, desired)) < Math.abs(angleDiff(b, desired)) ? 1 : -1;
        brain.tackUntil = now + 22 + game.rng.float() * 10;
      }
      desired = wrapAngle(from + brain.tackSide * noGo * DEG);
    }
  } else {
    // Going somewhere (docs/16 P5): a mark inside her best beat is made good on the tack that points nearer it,
    // held until the other tack points clearly nearer (the mark has crossed the wind's eye), then about.
    const beat = beatAngle(ship.cls.rig, ship.stats.noGoDeg, ship.cls.passive.id === 'weatherly', wind.strength);
    if (beat > 0 && rel < beat) {
      const a = wrapAngle(from + beat * DEG), b = wrapAngle(from - beat * DEG);
      const offA = Math.abs(angleDiff(a, desired)), offB = Math.abs(angleDiff(b, desired));
      const better = offA <= offB ? 1 : -1;
      // A fresh beat (none within 3 s) starts on the better tack; one under way comes about only when the other tack
      // points 12° nearer, and not within 6 s of the last time (her way must come back first).
      const fresh = now - (brain.beatAt ?? -Infinity) > 3;
      if (fresh) brain.tackSide = better;
      else if (better !== brain.tackSide && Math.abs(offA - offB) > 12 * DEG && now - (brain.tackAt ?? -Infinity) > 6) {
        brain.tackSide = better;
        brain.tackAt = now;
      }
      brain.beatAt = now;
      desired = brain.tackSide > 0 ? a : b;
    }
  }
  // The lead line (seaway.ts, 2026-10-09): the whole of her look sounded — the coast's band and the solid things her
  // hull would strike (2026-10-08: a wreck, a skerry, a pier, that a shallow keel's sounding never found), the reefs her
  // keel drags on along the whole run (two soundings missed a reef between them, or nearer than the first), the bared
  // banks. In a chase she looks no farther than her mark (`upTo`): a coast behind her mark is not in her way.
  const look = Math.min(180 + ship.state.speed * 7, Math.max(upTo + ship.stats.length * 0.5, ship.stats.length * 2 + 40));
  const foul = courseFoul(game, ship, desired, look);
  if (!foul) brain.avoidSide = undefined;
  if (foul) {
    // Round it: the nearest clear course either way, the starboard hand first as she always did (the sea's fights are
    // tuned on it, tests/balance/); none at her look, the same at a short one (a thing close aboard); boxed in, the
    // way out under easy canvas.
    const short = ship.stats.length * 1.5 + 40 + ship.state.speed * 2;
    let found: number | null = null;
    // (the hand she rounds it on, once chosen, first while it stays foul: a merchant re-chose it every think, port then
    // starboard, and circled a rock for half a minute until she struck it — isle-collide, 2026-10-30)
    const side = brain.avoidSide;
    const offs = side === undefined ? AVOID : [...AVOID.filter((o) => Math.sign(o) === side), ...AVOID.filter((o) => Math.sign(o) !== side)];
    let took = 0;
    for (const l of short < look - 20 ? [look, short] : [look]) {
      for (const off of offs) {
        if (!courseFoul(game, ship, desired + off, l)) {
          found = wrapAngle(desired + off);
          took = off;
          break;
        }
      }
      if (found !== null) break;
    }
    brain.avoidSide = found !== null ? Math.sign(took) : undefined;
    if (found !== null) desired = found;
    else {
      // Boxed in (a pocket of a reef, a pier's slip): the open water nearest her head at a hull's length, slowly; none
      // at all, she holds her head under bare steerage and her hull slides her along what she touches.
      let best: number | null = null, bd = Infinity;
      for (let k = 0; k < 16; k++) {
        const h = ship.state.heading + (k / 16) * Math.PI * 2;
        const off = Math.abs(angleDiff(desired, h));
        if (off < bd && !courseFoul(game, ship, h, ship.stats.length + 20)) {
          bd = off;
          best = h;
        }
      }
      desired = wrapAngle(best ?? ship.state.heading);
      sail = Math.min(sail, best === null ? 0.15 : 0.35);
    }
  }
  // The turn itself (2026-10-08): the headings she swings through on the way, a short look each, so her hull does not
  // sweep a buoy or a rock beside her bow on the way round — the other way round when that way is clear.
  const swing = angleDiff(ship.state.heading, desired);
  if (Math.abs(swing) > 0.3) {
    const reach = 50 + ship.state.speed * 5;
    // (the long way round sweeps the rest of the circle: 2π less the short way)
    const sweep = (sign: number) => {
      const arc = Math.sign(swing) === sign ? Math.abs(swing) : Math.PI * 2 - Math.abs(swing);
      for (let a = 0.3; a < arc + 0.01; a += 0.3) if (courseFoul(game, ship, ship.state.heading + sign * a, reach)) return false;
      return true;
    };
    // The short way, unless something lies on it: then the long way, and that held until she is round (or it fouls in
    // turn) — before, the short way cleared as she started the long one, she swung back, and dithered onto the rock.
    const short = Math.sign(swing);
    let sign = brain.swingSign !== undefined && sweep(brain.swingSign) ? brain.swingSign : short;
    if (sign === short && !sweep(short) && sweep(-short)) sign = -short;
    brain.swingSign = sign === short ? undefined : sign;
    if (sign !== short) desired = wrapAngle(ship.state.heading + sign * 0.8);
    // Her bow on something close aboard while she comes round: way off her, so she turns inside it, not over it.
    if (!fight && courseFoul(game, ship, ship.state.heading, ship.stats.length + 20 + ship.state.speed * 4)) sail = Math.min(sail, 0.35);
  } else brain.swingSign = undefined;
  // Stuck detection: if we barely moved in 20 s, reverse a bit and replan.
  if (now - brain.stuckCheck.t > 20) {
    const moved = dist(ship.state.x, ship.state.y, brain.stuckCheck.x, brain.stuckCheck.y);
    brain.stuckCheck = { x: ship.state.x, y: ship.state.y, t: now };
    if (moved < 40 && !ship.surrendered && brain.target === null) {
      ship.state.heading = wrapAngle(ship.state.heading + Math.PI * 0.6);
      if (brain.destPort) {
        const dest = game.portById(brain.destPort);
        const path = dest ? findPath(game.world, ship.state.x, ship.state.y, dest.x, dest.y, 40000) : null;
        if (path) setPath(brain, path);
      } else planWander(game, ship, brain);
    }
  }
  const diff = angleDiff(ship.state.heading, desired);
  ship.input = { rudder: clamp(diff * 2.2, -1, 1), sailTarget: sail };
}

/** A captain still in the First Watch (docs/07 §13): the lesson's own raider only. */
function inFirstWatch(game: Game, ship: ShipEntity): boolean {
  return onboardingProtected(game.sessionOf(ship) ?? null);
}

/** A pack member's swing round to her quarter of the prey lasts this long at most (then she goes straight in), and
 *  is not tried at all for a quarter this near the wind's eye (docs/16 P5). */
export const FLANK_SEC = 60;
export const FLANK_UPWIND_DEG = 45;

/** A captain is run down by one wolf pack at a time (QA playthrough B, docs/30): the packs were made for a sea of 8–10
 *  ships about her (docs/16 P5); since docs/19 D3 there are 36–40, two thirds of them pirates in lawless water, and every
 *  pirate that came for her called two more — 91 packs and 35 fireships in 65 fights of a frigate ⚓6 in the Ashen Isles
 *  and Gravewater, every boarding three crews to her one. Now a pack (and its fireship) once in PACK_EVERY seconds. */
export const PACK_EVERY = 300;
/** How far a pirate's call for her pack carries (m): 3 km before the reaches were halved (owner, 2026-10-22). */
export const PACK_CALL = 1500;
const packAt = new WeakMap<Game, Map<number, number>>();

/** A wolf pack: a pirate that goes for a captain calls up to two idle pirates within 1.5 km (3 km before the reaches were halved, 2026-10-22); they come round to
 *  her quarters from either side while the first closes from where she is. */
export function rallyPack(game: Game, ship: ShipEntity, prey: ShipEntity): number {
  const now = game.now;
  let last = packAt.get(game);
  if (!last) packAt.set(game, (last = new Map()));
  if (now - (last.get(prey.id) ?? -Infinity) < PACK_EVERY) return 0;
  const sides = [1.9, -1.9];
  let n = 0;
  game.forShipsNear(ship.state.x, ship.state.y, PACK_CALL, (o) => {
    if (n >= sides.length || o.id === ship.id || !o.alive || o.docked || o.prize || o.surrendered) return;
    if (dist(o.state.x, o.state.y, ship.state.x, ship.state.y) > PACK_CALL) return;
    const b = game.npcs.get(o.id);
    if (!b || b.role !== 'pirate' || b.target !== null || o.hull < o.stats.hullMax * 0.4) return;
    b.active = true;
    b.target = prey.id;
    b.chase = { id: prey.id, until: now + 120 };
    b.flank = sides[n];
    b.flankUntil = now + FLANK_SEC;
    b.ambushing = false;
    pirateSworn(game, b, prey); // a pack called on a neutral captain comes with its leader (docs/24 D1)
    n++;
  });
  if (n > 0) game.toastShip(prey, 'A pirate pack closes in — sails on both quarters!', 'bad');
  // Outside safe water a pack may send a fireship ahead of it.
  if (n > 0 && REGIONS[prey.region].safety !== 'safe' && game.rng.chance(0.3)) spawnFireship(game, prey);
  if (n > 0) last.set(prey.id, now);
  return n;
}

/** A fireship: a small hull packed with powder and set alight, steered at a captain to lay herself alongside and
 *  blow up. Sink her before she arrives. */
export function spawnFireship(game: Game, prey: ShipEntity): ShipEntity | null {
  // From windward, as fireships always came: she runs down on her mark before the wind.
  const from = wrapAngle(game.windFor(prey).dir + Math.PI);
  for (let i = 0; i < 8; i++) {
    const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35;
    // Far enough off that a captain at the pace of the sea still has time to sink her.
    const x = prey.state.x + Math.sin(a) * 2000, y = prey.state.y - Math.cos(a) * 2000;
    if (depthAt(game.world, x, y) < 6) continue;
    const ship = game.spawnNpcShip('pirate', 'sloop', 'free', x, y, headingOf(prey.state.x - x, prey.state.y - y), { ship: 'Fireship', captain: 'No One' });
    const brain = game.npcs.get(ship.id)!;
    brain.active = true;
    brain.fireship = prey.id;
    brain.chase = { id: prey.id, until: game.now + 150 };
    ship.cargo = { gunpowder: 20 };
    ship.crew = Math.max(ship.stats.crewMin, Math.round(ship.crew * 0.6)); // a skeleton crew to steer her in and take to the boats
    igniteShip(game, ship, 150, null);
    // Her boats tow her on and the blaze makes its own draught: she keeps her way whatever the wind.
    ship.addEffect({ id: 'fireship', until: game.now + 1e9, flags: ['personal_wind'] }, game.now);
    game.grid.upsert(ship.id, x, y);
    game.toastShip(prey, 'A fireship bears down on you — sink her before she strikes!', 'bad');
    return ship;
  }
  return null;
}

/** The fireship steers for her mark; alongside, she blows up. With her mark gone she burns out and sinks. */
function fireshipThink(game: Game, ship: ShipEntity, brain: NpcBrain): void {
  const mark = game.ships.get(brain.fireship!);
  if (!mark || !mark.alive || mark.docked) {
    ship.hull = 0;
    game.beginSinking(ship);
    return;
  }
  const d = dist(ship.state.x, ship.state.y, mark.state.x, mark.state.y);
  if (d < (ship.stats.beam + mark.stats.beam) / 2 + 16) {
    fireshipBlows(game, ship);
    return;
  }
  // Lead her mark a little, and never strike sail.
  const tv = headingVec(mark.state.heading);
  const t = Math.min(6, d / (Math.max(3, ship.state.speed + 1) * SPEED_SCALE));
  steer(game, ship, brain, headingOf(mark.state.x + tv.x * mark.state.speed * SPEED_SCALE * t - ship.state.x, mark.state.y + tv.y * mark.state.speed * SPEED_SCALE * t - ship.state.y), 1);
}

/** The powder goes up: every hull within 80 m is holed, set alight and loses men; the fireship is gone. */
export function fireshipBlows(game: Game, ship: ShipEntity): void {
  game.emit({ k: 'fx', fx: 'explosion', x: Math.round(ship.state.x), y: Math.round(ship.state.y), r: 70 }, ship.state.x, ship.state.y);
  game.forShipsNear(ship.state.x, ship.state.y, 80, (o) => {
    if (o.id === ship.id || !o.alive || o.docked) return;
    if (dist(o.state.x, o.state.y, ship.state.x, ship.state.y) > 80) return;
    applyDamage(game, o, { hull: o.stats.hullMax * 0.14, sails: o.stats.sailHpMax * 0.2, crew: Math.round(o.crew * 0.06), morale: 10 }, ship, { x: ship.state.x, y: ship.state.y });
    igniteShip(game, o, 10, ship);
  });
  ship.hull = 0;
  game.beginSinking(ship);
}

/** A merchant run down throws a third of her hold over the side (up to three times) to run lighter: a trail of
 *  crates for the chaser to choose between. */
export function runLighter(game: Game, ship: ShipEntity, brain: NpcBrain, danger: ShipEntity): boolean {
  const now = game.now;
  if ((brain.dumped ?? 0) >= 3 || now < (brain.dumpAt ?? 0) || ship.surrendered) return false;
  if (dist(ship.state.x, ship.state.y, danger.state.x, danger.state.y) > 450) return false;
  const cargo: Partial<Record<GoodId, number>> = {};
  let any = false;
  for (const [g, n] of Object.entries(ship.cargo) as [GoodId, number][]) {
    const k = Math.floor(n / 3);
    if (k <= 0) continue;
    cargo[g] = k;
    ship.cargo[g] = n - k;
    any = true;
  }
  if (!any) return false;
  brain.dumped = (brain.dumped ?? 0) + 1;
  brain.dumpAt = now + 20;
  const back = headingVec(ship.state.heading + Math.PI);
  game.dropCrate(ship.state.x + back.x * 40, ship.state.y + back.y * 40, cargo);
  ship.recompute(now);
  // Only her chaser hears of it (the crates are his to choose): told to every captain for miles, a pirate's chase of a
  // merchant on the horizon filled the toasts five times a ship (QA playthrough B).
  game.toastShip(danger, `${ship.name} throws cargo over the side to run lighter!`);
  return true;
}

// ------------------------------------------------------------------ director: keeps the ocean alive

export interface NpcQuota {
  merchants: number;
  pirates: number;
  fishers: number;
  ghosts: number;
}

// docs/19 D3: twice the 140/68/40/3 the sea kept.
export const QUOTA: NpcQuota = { merchants: 280, pirates: 136, fishers: 80, ghosts: 6 };

/** The zone's harbours before step 9 (docs/29: the harbour towns take no part in the sea's traffic). */
function oldZonePorts(game: Game): Port[] {
  const old = harboursBeforeTowns(game.world);
  return game.zone ? old.filter((p) => game.zone!.regions.has(p.region)) : old;
}

export function spawnMerchant(game: Game, region?: RegionId): void {
  let ports = oldZonePorts(game); // (docs/29: put out from the harbours before step 9, as the sea's traffic was weighed)
  // (owner, 2026-10-18, density.ts: the director's top-up goes to the region furthest under its share)
  if (region) {
    const here = ports.filter((p) => p.region === region);
    if (here.length) ports = here;
  }
  const weights = ports.map((p) => [p, p.size * p.size] as const);
  const port = game.rng.weighted(weights);
  // Her level (canon D12) by the port's square of the sea (docs/16 P2), leaning low; the hull to match, flutes most of all.
  const level = sectorLevel(game, port.x, port.y, true);
  const hulls = hullsFor('merchant', level);
  // Between a fluyt's top and a galleon's first (⚓6) she sails the galleon: no merchant below her square.
  const cls: ShipClassId = level >= 6 && hulls.includes('galleon') ? 'galleon' : hulls.includes('fluyt') && game.rng.chance(0.55) ? 'fluyt' : game.rng.pick(hulls);
  const faction: FactionId = port.faction === 'crown' ? 'league' : port.faction === 'choir' ? 'free' : port.faction === 'confederacy' ? 'free' : port.faction;
  const ship = game.spawnNpcShip('merchant', cls, faction, port.x, port.y, game.rng.range(0, Math.PI * 2));
  game.setNpcLevel(ship, level);
  ship.purse = seaPurse('merchant', ship.shipLevel, game.rng.float()); // docs/31 §9: by her waters
  const brain = game.npcs.get(ship.id)!;
  if (!planMerchantVoyage(game, ship, brain, port)) game.removeShip(ship.id);
  else {
    brain.traveled = game.rng.float() * brain.length * 0.8; // spread across the ocean at boot
    raidEscort(game, ship, port.region); // hot lanes: a League escort (docs/12 P6)
  }
}

const PIRATE_REGIONS: RegionId[] = ['gravewater', 'whispering', 'ashen_isles', 'dead_mans_expanse', 'leviathan_reach', 'drowned_crown'];

export function spawnPirate(game: Game, near?: ShipEntity, only?: RegionId): ShipEntity | null {
  let x: number, y: number, region: RegionId;
  if (near) {
    // Just beyond the horizon of interest and to windward — attackers want the weather gauge.
    const wind = game.windFor(near);
    // A few bearings tried: an islet to windward must not leave a sent ambush («К бою!») with no sail at all.
    for (let k = 0; ; k++) {
      const a = wind.dir + Math.PI + game.rng.range(-1.1, 1.1);
      x = near.state.x + Math.sin(a) * 2350;
      y = near.state.y - Math.cos(a) * 2350;
      if (k >= 5 || openSea(game, x, y)) break;
    }
    region = game.regionAt(x, y);
  } else {
    const regions = game.zone ? PIRATE_REGIONS.filter((r) => game.zone!.regions.has(r)) : PIRATE_REGIONS;
    if (!regions.length) return null;
    region = only && regions.includes(only) ? only : game.rng.pick(regions); // (density.ts: the region under its share)
    [x, y] = REGIONS[region].center;
    x += game.rng.range(-9000, 9000);
    y += game.rng.range(-9000, 9000);
  }
  if (REGIONS[region].safety === 'safe' || !openSea(game, x, y) || x < 3500 || y < 3500 || x > 92500 || y > 92500 || !game.inZone(x, y)) return null;
  // Her level (canon D12): an ambusher is sized to her prey within the square's band; a rover to the square's band.
  const level = near ? levelNear(game, near, region, x, y) : sectorLevel(game, x, y);
  const cls: ShipClassId = game.rng.pick(hullsFor('pirate', level));
  const ship = game.spawnNpcShip('pirate', cls, 'confederacy', x, y, game.rng.range(0, Math.PI * 2));
  game.setNpcLevel(ship, level);
  ship.purse = seaPurse('pirate', ship.shipLevel, game.rng.float()); // docs/31 §9: by her waters
  const loot: GoodId[] = ['rum', 'gunpowder', 'weapons', 'tobacco', 'spices', 'dreamleaf'];
  ship.cargo[game.rng.pick(loot)] = game.rng.int(2, 3 + ship.cls.tier * 2); // a rover's plunder, not a trader's hold (docs/31 §9: was 3 … 8 + 4 a tier)
  const brain = game.npcs.get(ship.id)!;
  brain.area = { x, y, r: 7000 };
  if (near) {
    // Ambush: the lookout has spotted the captain; pursue for a few minutes.
    const path = findPath(game.world, x, y, near.state.x, near.state.y, 20000);
    if (path) {
      setPath(brain, path);
      brain.area = { x: near.state.x, y: near.state.y, r: 3000 };
      brain.chase = { id: near.id, until: game.now + 240 };
      return ship;
    }
  }
  if (!planWander(game, ship, brain)) {
    game.removeShip(ship.id);
    return null;
  }
  return ship;
}

/** A level in the band of the square of the sea at a point (docs/16 P2; merchants and fishers lean low). */
export function sectorLevel(game: Game, x: number, y: number, low = false): number {
  const band = sectorAt(game.world, x, y).band;
  const roll = game.rng.int(band[0], band[1]);
  return low ? Math.min(roll, game.rng.int(band[0], band[1])) : roll;
}

/** A level in the band of a region's waters (merchants and fishers lean low): for what has no place of its own. */
export function bandLevel(game: Game, region: RegionId, low = false): number {
  const band = watersBand(REGIONS[region].safety, region === 'the_abyss');
  const roll = game.rng.int(band[0], band[1]);
  return low ? Math.min(roll, game.rng.int(band[0], band[1])) : roll;
}

/** A ship put out after a captain (an ambush, raiders, a hunter's pack): sized to her level, higher in wild waters —
 *  but of the square she puts out in (docs/16 P2): a veteran in the Crown's shallows meets its own small fry, a
 *  novice in the deep its own terrors, one level over the square's band at most. */
export function levelNear(game: Game, prey: ShipEntity, region: RegionId, x = prey.state.x, y = prey.state.y): number {
  const safety = REGIONS[region].safety;
  const r = game.rng.float();
  const d = safety === 'lawless' ? (r < 0.5 ? 0 : r < 0.85 ? 1 : 2) : safety === 'contested' ? (r < 0.25 ? -1 : r < 0.75 ? 0 : 1) : r < 0.5 ? -1 : 0;
  const [lo, hi] = sectorAt(game.world, x, y).band;
  return Math.max(1, Math.min(10, Math.max(lo, Math.min(hi + 1, prey.combatLevel + d))));
}

export function spawnFisher(game: Game, region?: RegionId): void {
  let ports = oldZonePorts(game).filter((p) => REGIONS[p.region].safety !== 'lawless');
  if (region && ports.some((p) => p.region === region)) ports = ports.filter((p) => p.region === region); // (density.ts)
  if (!ports.length) return;
  const port = game.rng.pick(ports);
  const ship = game.spawnNpcShip('fisher', 'cutter', port.faction === 'crown' ? 'crown' : 'free', port.x, port.y, game.rng.range(0, 6.28));
  game.setNpcLevel(ship, sectorLevel(game, port.x, port.y, true));
  ship.cargo = { provisions: game.rng.int(4, 12), salt: game.rng.int(0, 5) };
  ship.purse = seaPurse('fisher', ship.shipLevel, game.rng.float()); // docs/31 §9
  const brain = game.npcs.get(ship.id)!;
  brain.area = { x: port.x, y: port.y, r: 4500 };
  if (!planWander(game, ship, brain)) game.removeShip(ship.id);
}

/** The goods a passing merchant might carry (the local traffic's). */
const TRAFFIC_GOODS: GoodId[] = ['provisions', 'rum', 'sugar', 'tobacco', 'timber', 'cloth', 'spices', 'salt', 'sailcloth', 'iron', 'medicine'];

/**
 * One ship of the local traffic about a captain (traffic.ts): put out a little beyond her sight, of her waters' level,
 * sailing the sea's own ways — a merchant crossing her track toward the far side, a fisher working the water, a patrol
 * on its beat, a rover looking for prey. Null when the spot is land or the role has no place here.
 */
export function spawnTraffic(game: Game, role: 'merchant' | 'fisher' | 'patrol' | 'pirate' | 'hunter', x: number, y: number, past: { x: number; y: number }, law?: FactionId): ShipEntity | null {
  if (!openSea(game, x, y) || x < 3500 || y < 3500 || x > 92500 || y > 92500 || !game.inZone(x, y)) return null;
  const region = regionAt(game.world, x, y);
  const safety = REGIONS[region].safety;
  const port = game.nearestPort(x, y, (p) => !isTownPort(game.world, p)); // (docs/29: the sea's traffic by the harbours before step 9)
  let faction: FactionId;
  if (role === 'merchant') faction = !port || port.faction === 'crown' ? 'league' : port.faction === 'choir' || port.faction === 'confederacy' ? 'free' : port.faction;
  else if (role === 'fisher') faction = port?.faction === 'crown' ? 'crown' : 'free';
  else if (role === 'patrol') {
    // (`law`: a patrol put back where one was beaten, density.ts — her own flag when no law's harbour is nearest)
    const lawful = !!port && (port.faction === 'crown' || port.faction === 'league' || port.faction === 'harpoon');
    if (safety === 'lawless' || (!lawful && !law)) return null;
    faction = lawful ? port!.faction : law!;
  } else if (role === 'hunter') {
    // The Harpoon's whalers work the wild waters for the beasts (docs/16 P1).
    if (safety === 'safe') return null;
    faction = 'harpoon';
  } else {
    if (safety === 'safe') return null;
    faction = 'confederacy';
  }
  // Her level by the square she puts out in (docs/16 P2); the law a level above it.
  const level = role === 'patrol' ? Math.min(10, sectorLevel(game, x, y) + 1) : sectorLevel(game, x, y, role !== 'pirate');
  // (2026-10-16: the fleet's other hulls too, by the role, the level and the waters — shared/src/data/traffichulls.ts)
  const cls: ShipClassId = game.rng.weighted(trafficHulls(role, level, region));
  const h = headingOf(past.x - x, past.y - y);
  const ship = game.spawnNpcShip(role, cls, faction, x, y, h);
  game.setNpcLevel(ship, level);
  game.grid.upsert(ship.id, x, y); // counted about her at once, not a tick later
  const brain = game.npcs.get(ship.id)!;
  if (role === 'merchant') {
    ship.purse = seaPurse('merchant', ship.shipLevel, game.rng.float()); // docs/31 §9: by her waters
    ship.cargo[game.rng.pick(TRAFFIC_GOODS)] = game.rng.int(6, 12 + ship.cls.tier * 6);
    // Across her track: to a point as far beyond her as the merchant is before her, a little to one side.
    const dx = past.x - x, dy = past.y - y, l = Math.hypot(dx, dy) || 1;
    const side = game.rng.range(-900, 900);
    const tx = past.x + (dx / l) * game.rng.range(1500, 3000) - (dy / l) * side, ty = past.y + (dy / l) * game.rng.range(1500, 3000) + (dx / l) * side;
    const path = isLand(game.world, tx, ty) ? null : findPath(game.world, x, y, tx, ty, 20000);
    if (!path) {
      game.removeShip(ship.id);
      return null;
    }
    setPath(brain, path);
    brain.destPort = null;
    return ship;
  }
  if (role === 'fisher') {
    ship.cargo = { provisions: game.rng.int(4, 12), fish: game.rng.int(2, 10) };
    ship.purse = seaPurse('fisher', ship.shipLevel, game.rng.float()); // docs/31 §9
    brain.area = { x, y, r: 2500 };
  } else if (role === 'patrol') {
    ship.purse = seaPurse('patrol', ship.shipLevel, game.rng.float()); // docs/31 §9
    brain.area = { x: past.x, y: past.y, r: 5000 };
  } else if (role === 'hunter') {
    ship.purse = seaPurse('hunter', ship.shipLevel, game.rng.float()); // docs/31 §9
    ship.cargo = { whale_oil: game.rng.int(2, 8) };
    brain.area = { x, y, r: 5000 };
  } else {
    ship.purse = seaPurse('pirate', ship.shipLevel, game.rng.float()); // docs/31 §9: by her waters
    const loot: GoodId[] = ['rum', 'gunpowder', 'weapons', 'tobacco', 'spices'];
    ship.cargo[game.rng.pick(loot)] = game.rng.int(2, 3 + ship.cls.tier * 2); // a rover's plunder, not a trader's hold (docs/31 §9: was 3 … 8 + 4 a tier)
    brain.area = { x, y, r: 6000 };
  }
  if (!planWander(game, ship, brain)) {
    game.removeShip(ship.id);
    return null;
  }
  return ship;
}

export function spawnPatrols(game: Game): void {
  for (const port of game.zonePorts()) {
    if (!port.key) continue;
    if (port.faction !== 'crown' && port.faction !== 'league' && port.faction !== 'harpoon') continue;
    const n = port.size >= 3 ? 3 : 2;
    let leader: number | null = null;
    for (let i = 0; i < n; i++) {
      const cls: ShipClassId = port.size >= 3 && i === 0 ? 'frigate' : i === 1 ? 'brig' : 'brigantine';
      const ship = game.spawnNpcShip('patrol', cls, port.faction, port.x, port.y, game.rng.range(0, 6.28));
      game.setNpcLevel(ship, Math.min(10, sectorLevel(game, port.x, port.y) + 1)); // the law sails a level above the waters
      ship.purse = seaPurse('patrol', ship.shipLevel, game.rng.float()); // docs/31 §9
      const brain = game.npcs.get(ship.id)!;
      brain.area = { x: port.x, y: port.y, r: port.size >= 3 ? 11000 : 8000 };
      brain.destPort = null;
      // The first sails the beat; the rest keep station in her line.
      if (leader !== null) {
        brain.leader = leader;
        brain.slot = i;
      }
      if (!planWander(game, ship, brain)) game.removeShip(ship.id);
      else if (leader === null) leader = ship.id;
    }
  }
}

export function spawnGhost(game: Game, everywhere = false): void {
  // The Tide of the Dead: in that season the drowned sail every sea.
  const regions: RegionId[] = (everywhere ? REGION_IDS : (['drowned_crown', 'dead_mans_expanse', 'the_abyss'] as RegionId[])).filter((r) => !game.zone || game.zone.regions.has(r));
  if (!regions.length) return;
  const region = game.rng.pick(regions);
  const [cx, cy] = REGIONS[region].center;
  const x = cx + game.rng.range(-6000, 6000), y = cy + game.rng.range(-6000, 6000);
  if (!openSea(game, x, y)) return;
  // (her hull of her waters' level: the great ghost ship sails at ⚓7 at the least — in the Tide of the Dead she came to
  // the starter's ⚓1–4 sea at that; the largest of the drowned's hulls that fits, no draw of the sea's dice for it)
  const h = game.rng.range(0, 6.28), lv = sectorLevel(game, x, y);
  const ship = game.spawnNpcShip('ghost', hullsFor('ghost', lv).at(-1)!, 'choir', x, y, h, { ship: 'The Hollow Psalm', captain: 'Something Wearing a Captain' });
  game.setNpcLevel(ship, lv);
  ship.cargo = { cursed_relics: game.rng.int(3, 8), pearls: game.rng.int(2, 6), abyssal_ore: game.rng.int(1, 4) };
  ship.purse = 1500 + game.rng.int(0, 1500);
  const brain = game.npcs.get(ship.id)!;
  brain.area = { x: cx, y: cy, r: 12000 };
  if (!planWander(game, ship, brain)) game.removeShip(ship.id);
}

export function spawnHunter(game: Game, prey: ShipEntity, accountId: number): void {
  const a = game.rng.float() * Math.PI * 2;
  const x = prey.state.x + Math.sin(a) * 3600, y = prey.state.y - Math.cos(a) * 3600;
  if (!openSea(game, x, y)) return;
  // A bounty hunter sails one level above her quarry (canon D12).
  const level = Math.min(10, prey.combatLevel + 1);
  const ship = game.spawnNpcShip('hunter', game.rng.pick(hullsFor('hunter', level)), 'crown', x, y, headingOf(prey.state.x - x, prey.state.y - y), {
    ship: 'HMS ' + pick(game, ['Relentless', 'Verdict', 'Long Arm', 'Gallows Oath', 'Writ of Iron']), captain: 'Bounty Hunter ' + pick(game, CAPTAIN_NAMES),
  });
  game.setNpcLevel(ship, level);
  ship.purse = 400;
  const brain = game.npcs.get(ship.id)!;
  brain.huntAccount = accountId;
  brain.area = { x: prey.state.x, y: prey.state.y, r: 6000 };
  brain.expiresAt = game.now + 600;
  planWander(game, ship, brain);
  game.toastShip(prey, `A Crown bounty hunter has picked up your trail: ${ship.name}.`, 'bad');
}

/** Pirates who got word of a courier's cargo (docs/11 P6): n raiders a little over the horizon, closing on her,
 *  giving up after ten minutes or when the wake goes cold. Returns how many put out. */
export function spawnCargoAmbush(game: Game, prey: ShipEntity, accountId: number, n: number): number {
  let made = 0;
  for (let i = 0; i < n; i++) {
    const a = game.rng.float() * Math.PI * 2;
    const x = prey.state.x + Math.sin(a) * 2400, y = prey.state.y - Math.cos(a) * 2400;
    if (!openSea(game, x, y)) continue;
    const level = levelNear(game, prey, game.regionAt(x, y), x, y);
    const ship = game.spawnNpcShip('pirate', game.rng.pick(hullsFor('pirate', level)), 'confederacy', x, y, headingOf(prey.state.x - x, prey.state.y - y));
    game.setNpcLevel(ship, level);
    const brain = game.npcs.get(ship.id)!;
    brain.huntAccount = accountId;
    brain.area = { x: prey.state.x, y: prey.state.y, r: 6000 };
    brain.expiresAt = game.now + 600;
    planWander(game, ship, brain);
    made++;
  }
  return made;
}

/** The campaign's fight comes to her (docs/36): a ship of the quest's ⚓ — a raider, or a ghost of the drowned seas —
 *  put out a couple of kilometres off and set on her, for a quarter of an hour. The Crown's quiet waters have no pirates
 *  of their own (traffic.ts MIX), so the campaign's boardings of the Black Coast would have nothing to board. Null when
 *  no open water was found. */
/** The flag a chapter's patrols and hunters fly against her: the Crown's, or the League's for a captain in the Crown's
 *  own service (forum 118, Эдуард: a Commodore of the Crown sent to sink the Crown's patrols lost his letter for it). */
export function campaignNavy(game: Game, accountId: number): 'crown' | 'league' {
  return game.sessionByAccount(accountId)?.profile?.service?.id === 'crown' ? 'league' : 'crown';
}

export function spawnCampaignFoe(game: Game, prey: ShipEntity, accountId: number, level: number, kind: 'pirate' | 'ghost' | 'hunter' | 'patrol', at?: { x: number; y: number; r: number }, within?: { x: number; y: number; r: number }): ShipEntity | null {
  // in the location's waters (docs/36: its fights are fought there), else a couple of kilometres off her — and out of every
  // captain's sight (forum post 55, questspot.ts): it sails in over the horizon, never pops up on her screen
  const c0 = at ?? { x: prey.state.x, y: prey.state.y, r: 0 };
  const spot = hiddenSpot(game, c0, at ? at.r * 0.3 : 1900, at ? at.r * 0.9 : 2300, (x, y) => (!within || Math.hypot(x - within.x, y - within.y) <= within.r) && openSea(game, x, y) && x >= 3500 && y >= 3500 && x <= 92500 && y <= 92500 && game.inZone(x, y));
  for (let k = 0; k < 1 && spot; k++) {
    const { x, y } = spot;
    const lv = Math.max(1, Math.min(10, Math.round(level)));
    const h = headingOf(prey.state.x - x, prey.state.y - y);
    // (the hunters on her trail and the Crown's patrols of a chapter's story are sent after her as its pirates are: the sea's
    // own were of their waters' level, under the step's ⚓, and the step could not be done — QA 2026-10-23)
    const ship = kind === 'ghost' ? game.spawnNpcShip('ghost', game.rng.pick(hullsFor('pirate', lv)), 'choir', x, y, h)
      : kind === 'hunter' || kind === 'patrol' ? game.spawnNpcShip(kind, game.rng.pick(hullsFor(kind, lv)), campaignNavy(game, accountId), x, y, h)
      : game.spawnNpcShip('pirate', game.rng.pick(hullsFor('pirate', lv)), 'confederacy', x, y, h);
    game.setNpcLevel(ship, lv);
    const brain = game.npcs.get(ship.id);
    if (brain) {
      brain.huntAccount = accountId;
      brain.area = { x: prey.state.x, y: prey.state.y, r: 7000 };
      brain.expiresAt = game.now + 900;
      planWander(game, ship, brain);
    }
    return ship;
  }
  return null;
}

/** A hunt's quarry (docs/11 P6): the band's leader, a named captain on a heavier ship somewhere in the region's open
 *  water, roaming it for an hour. Null when no open water was found. */
export function spawnPackLeader(game: Game, region: RegionId, level: number, near?: { x: number; y: number; r: number }): ShipEntity | null {
  // A port's hunt (owner, 2026-10-18: «все что берется в портах, должно делаться недалеко от них»): about its port.
  const [cx, cy] = near ? [near.x, near.y] : REGIONS[region].center;
  // (forum post 55: out of every captain's sight — questspot.ts)
  const spot = hiddenSpot(game, { x: cx, y: cy }, near ? near.r * 0.35 : 1500, near ? near.r * 0.85 : 7500, (x, y) => openSea(game, x, y) && regionAt(game.world, x, y) === region && game.inZone(x, y));
  for (let k = 0; k < 1 && spot; k++) {
    const { x, y } = spot;
    // The leader sails a level above the captains the hunt is written for (canon D12).
    const lv = Math.min(10, shipLevelForCaptain(level) + 1);
    const ship = game.spawnNpcShip('pirate', game.rng.pick(hullsFor('pirate', lv)), 'confederacy', x, y, game.rng.float() * Math.PI * 2);
    game.setNpcLevel(ship, lv);
    const brain = game.npcs.get(ship.id)!;
    brain.area = { x: cx, y: cy, r: near ? near.r : 8000 };
    if (near) brain.keep = true; // (off a harbour: she lies to when no leg is to be had)
    brain.expiresAt = game.now + 3600;
    ship.purse = (ship.purse ?? 0) + 300 + level * 20;
    planWander(game, ship, brain);
    return ship;
  }
  return null;
}

/** A port-taken quest's quarry (owner, 2026-10-18: «все что берется в портах, должно делаться недалеко от них, в районе
 *  1,5км максимум»): a raider — a ghost of the drowned seas, a merchantman for a tribute — put out on open water 500 m to
 *  `r` × 0.85 off the port and kept within `r` of it for a quarter of an hour. Of the quest's ⚓ (`level`), a hull of
 *  `minTier` or above when the step asks it. Null when no open water was found. */
export function spawnQuestFoe(game: Game, at: { x: number; y: number }, role: 'pirate' | 'ghost' | 'merchant', level: number, r: number, minTier = 0, region?: RegionId): ShipEntity | null {
  // (forum post 55: out of every captain's sight — about the port if it can be, else beyond, sailing in: questspot.ts)
  const spot = hiddenSpot(game, at, 500, Math.max(600, r * 0.95), (x, y) => openSea(game, x, y) && game.inZone(x, y) && x >= 3500 && y >= 3500 && x <= 92500 && y <= 92500 && (!region || regionAt(game.world, x, y) === region));
  for (let k = 0; k < 1 && spot; k++) {
    const { x, y } = spot;
    const lv = Math.max(1, Math.min(10, Math.round(level)));
    let hulls = hullsFor(role === 'ghost' ? 'pirate' : role, lv);
    if (minTier) {
      const big = hulls.filter((c) => SHIP_CLASSES[c].tier >= minTier);
      // (none of her ⚓: the least of the role's hulls of that rate, from the levels above)
      for (let up = lv + 1; !big.length && up <= 10; up++) big.push(...hullsFor(role === 'ghost' ? 'pirate' : role, up).filter((c) => SHIP_CLASSES[c].tier >= minTier));
      if (big.length) hulls = big;
    }
    const h = game.rng.float() * Math.PI * 2;
    const ship = role === 'ghost' ? game.spawnNpcShip('ghost', game.rng.pick(hulls), 'choir', x, y, h)
      : role === 'merchant' ? game.spawnNpcShip('merchant', game.rng.pick(hulls), 'league', x, y, h)
      : game.spawnNpcShip('pirate', game.rng.pick(hulls), 'confederacy', x, y, h);
    game.setNpcLevel(ship, lv);
    const brain = game.npcs.get(ship.id);
    if (brain) {
      brain.area = { x: at.x, y: at.y, r };
      brain.expiresAt = game.now + 900;
      brain.keep = true;
      planWander(game, ship, brain);
    }
    return ship;
  }
  return null;
}

/** A group contract's quarry (docs/11 P6): a raiders' flagship — a frigate, a galleon in contested waters, a man
 *  o' war in lawless ones — with two escorts at her side, a fat purse, out for two hours in the region. */
export function spawnElite(game: Game, region: RegionId, level: number): ShipEntity | null {
  const [cx, cy] = REGIONS[region].center;
  for (let k = 0; k < 30; k++) {
    const a = game.rng.float() * Math.PI * 2, r = 2500 + game.rng.float() * 6000;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (!openSea(game, x, y) || regionAt(game.world, x, y) !== region || !game.inZone(x, y)) continue;
    const h = game.rng.float() * Math.PI * 2;
    // An elite near the top of the waters' band, built for a company; her escorts a level below (canon D12).
    const lv = eliteShipLevel(REGIONS[region].safety);
    const flag = game.spawnNpcShip('pirate', hullsFor('pirate', lv).at(-1)!, 'confederacy', x, y, h); // the heaviest hull of her level
    flag.elite = true;
    game.setNpcLevel(flag, lv);
    const brain = game.npcs.get(flag.id)!;
    brain.area = { x: cx, y: cy, r: 9000 };
    brain.expiresAt = game.now + 7200;
    flag.purse = (flag.purse ?? 0) + 800 + level * 40;
    planWander(game, flag, brain);
    for (const side of [-1, 1]) {
      const ex = x + Math.cos(h + side * 2.2) * 220, ey = y + Math.sin(h + side * 2.2) * 220;
      if (!openSea(game, ex, ey)) continue;
      const esc = game.spawnNpcShip('pirate', game.rng.pick(hullsFor('pirate', Math.max(1, lv - 1))), 'confederacy', ex, ey, h);
      game.setNpcLevel(esc, lv - 1);
      const eb = game.npcs.get(esc.id)!;
      eb.area = { x: cx, y: cy, r: 9000 };
      eb.expiresAt = game.now + 7200;
      planWander(game, esc, eb);
    }
    return flag;
  }
  return null;
}

/** Abstract (off-screen) encounters: pirates raid merchants statistically. Creates shortages and rumours. */
export function abstractEncounters(game: Game): void {
  const pirates: ShipEntity[] = [];
  for (const [id, b] of game.npcs) if (!b.active && b.role === 'pirate') pirates.push(game.ships.get(id)!);
  for (const [id, b] of game.npcs) {
    if (b.active || b.role !== 'merchant') continue;
    const m = game.ships.get(id);
    if (!m) continue;
    const safety = REGIONS[game.regionAt(m.state.x, m.state.y)].safety;
    if (safety === 'safe') continue;
    for (const p of pirates) {
      if (dist(p.state.x, p.state.y, m.state.x, m.state.y) > 2500) continue;
      if (game.rng.float() > (safety === 'lawless' ? 0.25 : 0.12)) continue;
      const goods = Object.entries(m.cargo).filter(([, n]) => (n ?? 0) > 0);
      if (goods.length) {
        const [g, n] = goods[0];
        game.addRumor(m.state.x, m.state.y, `The ${m.cls.name.toLowerCase()} ${m.name} was taken by pirates near ${game.nearestIslandName(m.state.x, m.state.y)} — ${n} ${GOODS[g as GoodId].name.toLowerCase()} never arrived at ${b.destPort ? game.portById(b.destPort)?.name ?? 'port' : 'port'}.`);
      }
      game.removeShip(m.id);
      break;
    }
  }
  // The law's own wars out of sight (docs/16 P1): a patrol that falls in with a rover off-screen now and then sinks her.
  for (const [id, b] of game.npcs) {
    if (b.active || b.role !== 'patrol' || b.leader !== undefined) continue;
    const pa = game.ships.get(id);
    if (!pa) continue;
    for (const p of pirates) {
      if (!p.alive || !game.ships.has(p.id) || dist(p.state.x, p.state.y, pa.state.x, pa.state.y) > 2000) continue;
      if (game.rng.float() > 0.08) continue;
      game.addRumor(p.state.x, p.state.y, `The patrol ${pa.name} ran down the rover ${p.name} near ${game.nearestIslandName(p.state.x, p.state.y)}.`);
      game.removeShip(p.id);
      break;
    }
  }
}

/** A predator of the sea shows hostile to a captain (the orcas spare the White Orca's figure). */
/** A newcomer in her first quarter of an hour is spared by this ship of the sea (npcHostileTo): a beast, or a pirate above
 *  her level, of the sea's own (not sent after her), that she has not fired on in the last two minutes. */
export function noviceSpared(game: Game, npc: ShipEntity, other: ShipEntity): boolean {
  const pupil = game.profileOf(other);
  if (!pupil) return false;
  const opening = other.shipLevel <= 2 && pupil.level <= 4 && pupil.tutorial?.ladder && (pupil.tutorial.aboard ?? 900) < 900 &&
    /^c01_0[1-5]$/.test(campaignActive(pupil)?.id ?? '');
  if (!fresh(pupil) && !opening) return false;
  const brain = game.npcs.get(npc.id);
  if (brain && (brain.practice !== undefined || brain.huntFor !== undefined || brain.huntAccount !== null)) return false;
  if (npc.softFor === other.id || npc.ownerId !== null) return false;
  if ((npc.attackers.get(other.id) ?? -999) > game.now - 120) return false;
  // Keep a second roaming pirate out of a newcomer's fight and leave room for repairs.
  if (other.inCombat(game.now) || other.hull < 0.75 * other.stats.hullMax || campaignActive(pupil)) return true;
  return npc.npcRole === 'beast' || npc.combatLevel > other.combatLevel;
}

function beastPredator(npc: ShipEntity, other: ShipEntity): boolean {
  const id = beastOfClass(npc.loadout.classId);
  if (!id || !BEASTS[id].predator) return false;
  return !(BEASTS[id].group === 'orca' && id === 'orca' && other.hasFlag('fh_white_orca'));
}
