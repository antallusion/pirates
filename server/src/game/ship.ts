// Server-side ship entity: the authoritative state of every vessel (player or NPC) at sea.

import { regattaSail } from '../../../shared/src/data/regatta.ts';
import { NPC_HP_MUL, NPC_OWNED_HP_MUL, NPC_VOLLEYS } from '../../../shared/src/data/seabalance.ts';
import { TORN_RIGGING, tornRiggingMul } from '../../../shared/src/data/seaskill.ts';
import type { NemesisCause } from '../../../shared/src/data/nemesis.ts';
import type { Item } from '../../../shared/src/data/items.ts';
import type { InvaderTag } from './invasions.ts';
import { combatLevelOf, onLadder, shipLevelOf } from '../../../shared/src/data/shiplevel.ts';
import type { CaptainId } from '../../../shared/src/data/captains.ts';
import type { BoardTactic } from '../../../shared/src/data/boarding.ts';
import type { FactionId } from '../../../shared/src/data/factions.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import type { AmmoId, ChaserEnd } from '../../../shared/src/data/ships.ts';
import { emptyAmmo } from '../../../shared/src/data/ships.ts';
import { SHIP_CLASSES } from '../../../shared/src/data/ships.ts';
import { armyAdd, armyFit, armyMen, armyRemove, armyShot, armySlots, armyTidy, stackKey } from '../../../shared/src/data/army.ts';
import type { ArmyStack, UnitId } from '../../../shared/src/data/army.ts';
import { rosterKind } from '../../../shared/src/data/factionunits.ts';
import { rosterOf } from './army.ts';
import type { Flag, ModifierSource, StatMods } from '../../../shared/src/data/stats.ts';
import type { TalentRanks } from '../../../shared/src/data/talents.ts';
import type { Aggression, ShipInfo, Side, Station } from '../../../shared/src/protocol.ts';
import { SF, curseStage } from '../../../shared/src/protocol.ts';
import type { SailInput, SailParams, SailState } from '../../../shared/src/sim/sailing.ts';
import type { AmmoStock, Cargo, ShipLoadout, ShipStats, TrophyHistory } from '../../../shared/src/sim/shipstats.ts';
import { computeShipStats, crewFactor, handsSpeedMul, loadFactor, sailTalents } from '../../../shared/src/sim/shipstats.ts';
import type { RegionId } from '../../../shared/src/world/regions.ts';
import type { Landing } from './exploration.ts';
import type { Tether } from './mounts.ts';
import type { SanityState } from './mind.ts';
import type { Formation } from './fleet.ts';
import type { TacBattle } from './tacbattle.ts';
import type { Rng } from '../../../shared/src/rng.ts';
import { holdSpeedMul } from '../../../shared/src/data/overload.ts'; // forum 2026-10-30: «ПЕРЕГРУЗ»

/** A captain's sea abilities at work on her ship (docs/25 items 13–41): what the next broadsides carry and when. */
export interface KitState {
  /** Double Shot: broadsides left, the bonus each, until when; its facets (canvas, fire). */
  ds: { left: number; bonus: number; until: number; sails: boolean; fire: boolean };
  /** Hard Over's rake: until when, broadsides left, the bonus, men more. */
  rake: { until: number; left: number; bonus: number; men: number; readyAt: number };
  /** The Spotter's Eye: until when, the critical's chance a broadside, and on what. */
  spot: { until: number; crit: number; on: 'any' | 'mast' | 'rudder' };
  /** The Smuggler's ambush: armed (smoke, the dark, the fog) and ready again at. */
  ambush: { armed: boolean; readyAt: number };
  /** The knife in the fog: broadsides left, until when, the bonus and the armour it goes through. */
  knife: { left: number; until: number; bonus: number; pierce: number };
  /** The star fix: until when, the bonus, the combo's broadside still to come. */
  star: { until: number; bonus: number; combo: boolean; sure: boolean };
  /** The grapeshot frenzy: her army's share the first grape broadside takes; its facets. */
  frenzy: { army: number; sails: boolean; morale: number };
  /** When each of her abilities was last cast (the combos, item 41). */
  cast: Record<string, number>;
}

export function newKit(): KitState {
  return {
    ds: { left: 0, bonus: 0, until: 0, sails: false, fire: false },
    rake: { until: 0, left: 0, bonus: 0, men: 0, readyAt: 0 },
    spot: { until: 0, crit: 0, on: 'any' },
    ambush: { armed: false, readyAt: 0 },
    knife: { left: 0, until: 0, bonus: 0, pierce: 0 },
    star: { until: 0, bonus: 0, combo: false, sure: false },
    frenzy: { army: 0, sails: false, morale: 0 },
    cast: {},
  };
}

export interface StatusEffect {
  id: string;
  until: number; // world time
  mods?: StatMods;
  flags?: Flag[];
  source?: number; // entity id that applied it
}

export interface BoardingState {
  with: number;
  attacker: boolean;
  aggression: Aggression;
  startedAt: number;
  nextRound: number;
  rounds: number;
  startCrew: number;
  enemyStartCrew: number;
  killed: number;
  lost: number;
  /** Jolly Boat Raid: the attacker's ship is not alongside; only `party` fights. */
  remote?: boolean;
  party?: number;
  railChecked?: boolean;
  healed?: number; // Blood and Salt: hull mended this boarding
  /** Boarding 2.0: the fight both sides share, this side's pick for the round (null: not yet), its momentum. */
  fight: BoardFight;
  pick: BoardTactic | null;
  lastPick: BoardTactic | null;
  momentum: number;
  won: number;
  lostRounds: number;
  moves: number;
}

/** A deck fight, shared by both sides' boarding states. */
export interface BoardFight {
  round: number;
  /** When this round's choice opened, and when it resolves at the latest. */
  opened: number;
  deadline: number;
  log: { code: string; by: number; n?: number }[];
  last: { ta: BoardTactic; tb: BoardTactic; ka: number; kb: number; edge: 1 | 0 | -1 } | null;
  /** Grenade rounds set fires on deck: more of her cargo burns. */
  fires: number;
  duel: BoardDuel | null;
  duelDone: boolean;
  /** Set when the fight is decided but held a moment so both captains see how (the duel's last blow). */
  endsAt: number | null;
  winner: number | null;
  /** The turn-based battle (docs/16 P4) when this boarding is fought on the hexes, and the fallen already taken
   *  off each crew. */
  tac?: TacBattle;
  tacSync?: [number, number];
  /** The battle's own dice, each stack's men as last taken off the ship's army, the experience each captain learnt,
   *  the silver a ransom cost (docs/17 H1). */
  tacRng?: Rng;
  tacSeen?: Map<number, number>;
  tacXp?: [number, number];
  tacPaid?: number;
  /** Owner, 2026-10-16 («Повтор»): each side's captain's kept record of the battle (its id among her last twenty). */
  tacReplay?: [string | null, string | null];
  /** The beaten who came over to each side's captain after the battle (owner, 2026-10-08; crew.ts beatenJoin). */
  tacJoined?: [{ u: UnitId; n: number }[], { u: UnitId; n: number }[]];
  /** docs/25 block Е: the allied captains of both sides (`slot` once aboard: the battle's TacAlly), and the mates of the
   *  group offered to come aboard. */
  tacAllies?: BoardAlly[];
  tacOffered?: Set<number>;
  tacScanAt?: number;
}

/** docs/25 block Е: an allied captain in a boarding — her account and ship, her side, her slot on the field (none: she
 *  comes aboard as the next round opens), her crew as she came, the men she lost, what the fight paid her. */
export interface BoardAlly {
  acc: number;
  ship: number;
  side: 0 | 1;
  slot?: number;
  name: string;
  startCrew: number;
  lost: number;
  xp?: number;
  silver?: number;
  share?: number;
}

export interface BoardDuel {
  by: number;
  state: 'offered' | 'running' | 'done';
  answerBy: number;
  exchange: number;
  opens: number;
  closes: number;
  sweet: number;
  a: number[];
  b: number[];
  struckA: number | null;
  struckB: number | null;
  winner: number | null;
}

export type NpcRole = 'merchant' | 'patrol' | 'pirate' | 'hunter' | 'fisher' | 'ghost' | 'escort' | 'boss' | 'beast';

/** A ship is under fire this many seconds after another ship's fire last struck her. */
export const UNDER_FIRE_SEC = 6;

export class ShipEntity {
  readonly id: number;
  name: string;
  captainName: string;
  captain: CaptainId;
  faction: FactionId | 'player';
  accountId: number | null; // set for player ships
  npcRole: NpcRole | null = null;
  level = 1;

  loadout: ShipLoadout;
  talents: TalentRanks;
  stats!: ShipStats;
  effects: StatusEffect[] = [];

  state: SailState;
  input: SailInput = { rudder: 0, sailTarget: 0.5 };
  lastInputSeq = 0;

  hull = 0;
  sails = 0;
  rudderHp = 1;
  /** The fighting men aboard as stacks (docs/17 H1); `crew`, the head count the rest of the game reads, is their sum. */
  private _army: ArmyStack[] = [];
  private _men = 0;
  /** The next man's wounds from the guns (docs/24 B3): the hit points of a shot that did not kill him, carried. */
  shotWound = 0;
  /** A fire's toll on the men, carried from second to second until a whole man falls. */
  burnMen = 0;
  warnedBoarder?:number;
  closingBoard?:{target:number;until:number};
  morale = 80;
  failedActions:{why:string;at:number}[]=[];
  spirits:{why:string;n:number}[]=[];
  noteFail(why:string,at:number){
    if(this.failedActions[0]?.why===why&&at-this.failedActions[0].at<900)return;
    this.failedActions=[{why,at},...this.failedActions].slice(0,3);
  }
  noteSpirits(before:number,why:string){
    const n=Math.round(this.morale)-Math.round(before);
    if(n)this.spirits=[{why,n},...this.spirits].slice(0,3);
  }
  cargo: Cargo = {};
  ammo: AmmoStock = emptyAmmo();
  chaserReload: Record<ChaserEnd, number> = { bow: 0, stern: 0 };
  ammoSel: AmmoId = 'round';
  purse = 0; // NPC coin chest, looted on boarding
  reload: Record<Side, number> = { port: 0, starboard: 0 };
  lastReloadTotal: Record<Side, number> = { port: 1, starboard: 1 };
  /** Dynamic combat: when each broadside's order began to be held (−1: not held), and when the next dash is ready. */
  aimStart: Record<Side, number> = { port: -1, starboard: -1 };
  dashReadyAt = 0;
  gunsDisabled: Record<Side, number> = { port: 0, starboard: 0 };

  region: RegionId = 'black_coast';
  docked: string | null = null;
  sinkingUntil = 0;
  surrendered = false;
  /** A ceasefire bought from her holds until (the white flag, ceasefire.ts; the latest of her truces). */
  truceUntil = 0;
  boarding: BoardingState | null = null;
  /** docs/25 item 64: she fights another's boarding as an ally of her group — the ship that grappled (the fight's key). */
  boardAlly: number | null = null;
  lastCombat = -999;
  /** The last time another ship's fire (not a beast's, not her own, not the sea's) struck her (owner, 2026-10-07: «я
   *  должен со всем взаимодействовать, ошибок типа "не под огнём" быть не должно абсолютно»). */
  lastHitAt = -999;
  /** The last time her own guns (a broadside, the chasers, a mount) fired: with another's blow, a fight under way — the
   *  sea's own harm (a reef, a storm, a fire) is none (autosail.ts, owner 2026-10-19). */
  gunsAt = -999;
  attackers = new Map<number, number>(); // entity id -> last hit time
  /** What each ship has done to her (struck.ts: a surrender only after a real fight): its first blow, the hull it took off
   *  her, the men it killed. */
  foeDealt = new Map<number, { first: number; hull: number; men: number }>();
  repairing = false;
  /** The carpenters' tally since «Ремонт» (owner, 2026-10-19: «нажимая ремонт … ниче не происходит»): the hull and sails
   *  mended and the planks and sailcloth used, said when they stop; the «+N» shown over her every two seconds. */
  repairTally: { hull: number; sails: number; planks: number; cloth: number; shown: number; at: number } | null = null;
  landing: Landing | null = null;
  /** Riding at anchor for the work at a spot (spotwork.ts): no way on her, sails furled, nothing moves her. */
  spotHold = false;
  /** Her way when the hold began (she glides to a stop over SPOT_BRAKE_SEC, spotwork.ts). */
  spotBrake: number | null = null;
  curse = 0; // the sea's claim on the ship, 0..100
  water = 0; // tonnes of seawater in the hold
  /** Admin god mode (GRAVETIDE_ADMIN=1 only): no damage lands, the hull is kept whole. */
  god = false;
  leaks = 0;
  lastPlug = 0;
  station: Station = 'balanced';
  mountReload = 0;
  fuseAt = 0; // fireship charges
  spoilAcc: Partial<Record<GoodId, number>> = {};
  tether: Tether | null = null;
  /** The grapples thrown (owner 2026-10-30, grapple.ts): the two ships hauled alongside until `until`, then the battle. */
  grapple: { with: number; attacker: boolean; from: number; until: number; side: 1 | -1; aggression: 'careful' | 'standard' | 'brutal' } | null = null;
  unsinkableReadyAt = 0;
  lastStandUntil = 0;
  doubleShotArmed = false;
  /** Her captain's sea abilities at work (docs/25 items 13–41, server/src/game/seaskill.ts). */
  kit: KitState = newKit();
  /** The balance benches' captain without her kit (abilities and passive): the plain table. */
  kitOff = false;
  lootLockedFor: number | null = null; // boarding winner may loot
  protectedUntil = 0;
  /** A boarding just lost (owner, 2026-10-05): no grapples bite her again until then. */
  boardShieldUntil = 0;
  /** Owner, 2026-10-22 («если я сражаюсь с кем-то, то делай корабль неактивным для окружения вообще»): a short while
   *  after a battle of hers ends she is still out of the sea's reach (inbattle.ts) — until then (game seconds). */
  battleGraceUntil = 0;
  /** ...and while the battle's reckoning is still on her screen (from its end: a cap, inbattle.ts BATTLE_CARD_MAX). */
  battleCardAt = 0;
  removeAt = 0; // for escorts/despawn timers
  ownerId: number | null = null; // escort owner entity id
  /** A ship of the sea hired at sea as a guard (seahire.ts, owner 2026-10-25): the captain's account and her station. */
  hiredBy?: number;
  hireSlot = 0;
  wantedCache = 0;
  guildTag: string | null = null;
  /** A captain under the city flag (docs/24 D1): the city whose colours she flies (colours.ts syncColours). */
  city: FactionId | null = null;
  /** Under the pirate flag (forum 46, colours.ts syncColours): her level and ⚓ kept from the world's eyes (info). */
  masked = false;
  /** Her skulls as her name card last told them (forum 46: a skulled captain's name goes bold red — told anew). */
  shownWanted = 0;
  /** A read-only mirror of a ship another zone simulates (zones/zone.ts). */
  ghost = false;
  ghostZone = '';
  ghostFlags = 0;
  distanceLog = 0;
  // Talent state (server/src/game/talentfx.ts).
  heat: Record<Side, number> = { port: 0, starboard: 0 }; // Red-Hot Barrels
  loadedSince: Record<Side, number> = { port: 0, starboard: 0 };
  rollingFire = false;
  pivot: { until: number; rate: number } | null = null; // Anchor Pivot
  talentReady: Record<string, number> = {}; // internal cooldowns (Second Wind, Crossfire, swivels)
  spotter: { target: number; count: number } = { target: 0, count: 0 };
  recentHits: { t: number; dir: number; shooter: number }[] = []; // for Crossfire
  swapBonus = false; // Quick Swap: next volley reloads faster
  gloryStacks = 0; // Warlord
  transferUntil = 0; // moving plunder across: the ship lies alongside
  ramUntil = 0; // Hull to Hull: grapples bite after a ram
  ramTarget = 0;
  sinkAt = 0; // No Quarter: the taken ship goes down
  prize = false; // a captured NPC sailing under a prize crew for her captor
  /** docs/23 item 81: one of a novice's first three fights, with this captain's ship (entity id): softened. */
  softFor?: number;
  caravanOf: number | null = null; // Counting House: the account this merchant trades for
  caravanFrom: string | null = null;
  pendingDump: { good: GoodId; qty: number; at: number } | null = null; // cargo going over the side
  voyageStart = 0; // world time she left port (0 = in port / NPC)
  wounded = 0; // Ship's Surgeon: back on deck after the fight
  woundedKinds: Record<string, number> = {}; // …the kinds they were (forum 57; crewlife.ts woundedBack)
  woundedTally = 0; // a captain's ship: men wounded (not killed) since her last fight was logged (docs/16 #20)
  woundCarry = 0; // a captain's ship: the fraction of a wounded man carried to the next blow (docs/16 #19)
  planking = 0; // Double Planking buffer
  scuttleAt = 0; // Scuttle Charges fuse
  // Minds (server/src/game/mind.ts).
  resolve = 0; // Ultimate charge
  dread = 0; // The Drowned Captain's Dread
  dreadSpent = 0; // toward the next point of morale
  killTally = 0; // enemy crew killed toward the next +5
  sanity = 100; // the crew's nerve on a long voyage
  havenOf: number | null = null; // the secret harbour she lies in (havens.ts)
  sanityState: SanityState = 'clear';
  seizedHelm: { until: number; x: number; y: number } | null = null; // madness: the crew steers
  crewDeaths = 0; // men killed since the company last counted them
  companyKey = ''; // last applied crew modifiers
  fleetId: string | null = null; // a hired escort's record in her commander's fleet
  escortIndex = 0; // her station in the formation
  /** Her own merchant, fisher or scout from the island's yard (forum 70, Эдуард): she keeps close by her captain, inside
   *  the warships' cover, and goes for nobody — the warships fight for her. `auxSlot`: her side of her captain. */
  escortAux = false;
  auxSlot = 0;
  formation: Formation = 'line'; // a flagship's current signal
  // Abyssal (server/src/game/abyssfx.ts).
  seaRot: { stacks: number; until: number; by: number } | null = null;
  abyssStepAt = 0;
  drownedCrew: { n: number; until: number }[] = [];
  risingQueue: { n: number; at: number }[] = [];
  risingFrac = 0;
  abyssSpawn = false;
  towed = false; // Salvage King: a raised hull on the tow line
  // World bosses (bosses.ts): the fight this entity belongs to (its body's id) and what part of it she is.
  bossOf = 0;
  bossPart = '';
  /** A zone boss (zonebosses.ts, docs/21): her sea, her slot of the calendar and when she leaves (wall ms). */
  zoneBoss: { region: RegionId; slot: number; endsAt: number } | null = null;
  /** A squadron of a world event (events.ts): the Armada, a blockade. */
  eventOf = 0;
  /** Depth pressure in the Abyss, 0..100 (abyss.ts). */
  pressure = 0;
  /** A captain's chosen title and pennant colour (seasons.ts). */
  title: string | null = null;
  pennant: string | null = null;
  /** Looking for company (docs/16 #31): the posting's goal and levels, flown over the ship ("hunt:4-9"). */
  lfg: string | null = null;
  /** Her look, encoded (docs/12 P10 #12). */
  look: string | null = null;
  /** What she wears that others see (docs/32 §12, cosmetics.ts encodeCos), or null. */
  cos: string | null = null;
  /** The Graveyard Captain of this graveyard (expeditions.ts). */
  yardOf = '';
  /** An elite ⚔ built for a company (group contracts, barons): hull ×2.5, guns ×1.5 (canon D12). */
  elite = false;
  /** A named pirate (docs/12 P5): her id on the roster; one of her lieutenants; the hull at which she runs (0: never). */
  named?: string;
  namedMate?: string;
  /** Of the garrison of a named pirate's lair (docs/16 #7): the lair's id. She goes for any captain at the lair. */
  lairGuard?: string;
  /** The Flying Dutchman himself (docs/12 P10 #10). */
  dutchman?: boolean;
  /** A prize to be kept as a trophy (docs/16 #5): her story, and she goes to a berth instead of the prize court. */
  trophy?: TrophyHistory;
  /** How a player last hurt this named pirate: the scar he carries off if he gets away (docs/12 P10 #1). */
  scar?: NemesisCause;
  fleeAt?: number;
  /** The raider's trade (docs/12 P6): a League convoy's ships, an escort's charge, the port she sailed from, and a
   *  merchant sailing under a friend's guns. */
  convoyId?: number;
  escortOf?: number;
  originPort?: string;
  guardedUntil = 0;
  /** One of a captain's own caravans (docs/12 P8). */
  caravanId?: string;
  /** The captain's own gear (docs/12 P1; the ship's is in her loadout). */
  worn: Item[] = [];
  /** The captain as a hero (docs/17 H2): her skills' sea lines (server/src/game/hero.ts). */
  hero: ModifierSource | null = null;
  /** The sea's own ship to the broadside table (docs/25 item 7, shared/src/data/seabalance.ts npcSeaScale): her hull
   *  and her guns (into the hull of a ship of the table) × over her class at her level — a common one as a captain in
   *  half gear sinking in 30% fewer broadsides, an elite as a captain in full gear. Null for a captain's ship. */
  seaScale: { hull: number; guns: number } | null = null;
  /** Owner 2026-10-26: NPC HP ×0.5 (NPC_HP_MUL) — false only for a balance sim's scripted captain sailing a sea hull. */
  npcHalved = true;
  /** A trading house's convoy merchantman (empires.ts): whose, and bound where. */
  convoyOf: { guild: number; to: string } | null = null;
  /** A neutral guard of the adventure map (docs/17 H4): its id there. It stands where it is put and never moves. */
  guardOf?: string;
  /** docs/19 E16: a ship of the Choir's invasion (its wave) or of the black tide's patrols. */
  invader?: InvaderTag;

  constructor(opts: {
    id: number; name: string; captainName: string; captain: CaptainId; faction: FactionId | 'player'; accountId: number | null;
    loadout: ShipLoadout; talents: TalentRanks; x: number; y: number; heading: number;
  }) {
    this.id = opts.id;
    this.name = opts.name;
    this.captainName = opts.captainName;
    this.captain = opts.captain;
    this.faction = opts.faction;
    this.accountId = opts.accountId;
    this.loadout = opts.loadout;
    this.talents = opts.talents;
    this.state = { x: opts.x, y: opts.y, heading: opts.heading, speed: 0, sail: 0, rudder: 0 };
    this.recompute(0);
    this.hull = this.stats.hullMax;
    this.sails = this.stats.sailHpMax;
  }

  /** The head count: every man of every stack. Setting it takes men off the stacks by their exposure (the weaker
   *  and the less armoured first) or signs new hands on as deckhands. */
  get crew(): number {
    return this._men;
  }

  set crew(v: number) {
    const n = Math.max(0, Math.round(Number.isFinite(v) ? v : 0));
    const d = n - this._men;
    if (d < 0) armyRemove(this._army, -d);
    // New hands sign on as her roster's (a Crown ship's powder monkeys, a pirate's deckhands).
    else if (d > 0) armyAdd(this._army, d, this.armySlots, rosterKind(rosterOf(this), 'deckhand'));
    this._men = armyMen(this._army);
  }

  /** Her stacks, the strongest first. */
  get army(): readonly ArmyStack[] {
    return this._army;
  }

  /** Stacks her class carries. */
  get armySlots(): number {
    return armySlots(this.cls.tier);
  }

  /** Put a whole army aboard (a save, the sea's spawn, a battle's survivors). */
  setArmy(a: readonly ArmyStack[]): void {
    this._army = armyTidy(a);
    armyFit(this._army, this.armySlots);
    this._men = armyMen(this._army);
    this.shotWound = 0;
  }

  /** Men of a kind signed on (into their stack, or the lowest one when the slots are full). */
  addMen(u: UnitId, n: number): void {
    armyAdd(this._army, n, this.armySlots, u);
    this._men = armyMen(this._army);
  }

  /** `n` men fall from the stacks by exposure; what each stack lost. */
  loseMen(n: number): ArmyStack[] {
    const lost = armyRemove(this._army, Math.min(n, this._men));
    this._men = armyMen(this._army);
    return lost;
  }

  /** The guns' dead (docs/24 B3, owner 2026-10-07): a hit worth `k` men of her as she stands falls on the stack with the
   *  fewest hit points a man, then the next, and up (HoMM3's rolling damage), no more than `cap` men; what each lost. */
  shotMen(k: number, cap = Infinity): ArmyStack[] {
    const r = armyShot(this._army, k, this.shotWound, Math.min(cap, this._men));
    this.shotWound = r.wound;
    this._men = armyMen(this._army);
    return r.lost;
  }

  /** `n` men fall from one stack (the boarding battle knows whose: `key`, shared/src/data/army.ts stackKey; else the
   *  plain stack of the kind first, then a gift's); what could not come off it is not taken. */
  loseFrom(u: UnitId, n: number, key?: string): number {
    const s = (key !== undefined ? this._army.find((x) => stackKey(x) === key) : undefined) ?? this._army.find((x) => x.u === u && !x.g) ?? this._army.find((x) => x.u === u);
    const k = Math.max(0, Math.min(Math.floor(n), s?.n ?? 0));
    if (!s || !k) return 0;
    s.n -= k;
    if (s.n <= 0) this._army.splice(this._army.indexOf(s), 1);
    this._men = armyMen(this._army);
    return k;
  }

  get isPlayer(): boolean {
    return this.accountId !== null;
  }

  get cls() {
    return SHIP_CLASSES[this.loadout.classId];
  }

  /** Her level ⚓1–⚓10 (canon D12). */
  get shipLevel(): number {
    return shipLevelOf(this.loadout);
  }

  /** On the ladder of strength at all (bosses, their parts and wreck hulks are raids of their own). */
  get onLadder(): boolean {
    return onLadder(this.loadout.classId) && (!this.cls.monster || this.npcRole === 'beast') && this.npcRole !== 'boss' && !this.bossOf && !this.bossPart && !this.yardOf;
  }

  /** The level she fights at: a merchant two below her own, a fisher one. */
  get combatLevel(): number {
    return combatLevelOf(this.loadout.classId, this.shipLevel);
  }

  /** Locked alongside another ship (a jolly-boat raid leaves the mother ship free; docs/25 item 64: an ally lies to
   *  beside the boarding she fights in). */
  get grappled(): boolean {
    return (!!this.boarding && !this.boarding.remote) || this.boardAlly !== null;
  }

  get alive(): boolean {
    return this.sinkingUntil === 0;
  }

  /** Recompute derived stats after talents/loadout/effects change. Clamps pools to the new maxima. */
  recompute(now: number): void {
    this.effects = this.effects.filter((e) => e.until > now);
    this.stats = computeShipStats(this.loadout, this.captain, this.talents, this.effects, this.worn, this.hero);
    // (Her guns' share strikes the hull of a ship of the table only: combat.ts resolveHit. Her canvas shot, her chasers'
    // weight and her strength as others reckon it stay her class's.)
    // A captain's own escort or prize sails as hers: no discount of the sea's ships on her hull (docs/25 item 7).
    if (this.seaScale) this.stats.hullMax = Math.round(this.stats.hullMax * this.seaScale.hull * (this.ownerId !== null && !this.elite ? 1 / NPC_VOLLEYS : 1));
    // Owner 2026-10-26 («режь всем нпс прям на 50% хп»): every ship the server sails — of every role, the beasts, the
    // bosses and their parts, a hired escort and a captain's own island ship too — half her hull and half her canvas.
    // (owner 2026-10-30: +25 % to the sea's own, ×0.625; a captain's own ship keeps ×0.5)
    if (this.npcRole !== null && !this.isPlayer && this.npcHalved) {
      const mul = this.ownerId !== null ? NPC_OWNED_HP_MUL : NPC_HP_MUL;
      this.stats.hullMax = Math.max(1, Math.round(this.stats.hullMax * mul));
      this.stats.sailHpMax = Math.max(1, Math.round(this.stats.sailHpMax * mul));
    }
    if (this.hull > this.stats.hullMax) this.hull = this.stats.hullMax;
    if (this.sails > this.stats.sailHpMax) this.sails = this.stats.sailHpMax;
    if (this.crew > this.stats.crewMax) this.crew = this.stats.crewMax;
    if (this._army.length > this.armySlots) this.setArmy(this._army);
  }

  addEffect(e: StatusEffect, now: number): void {
    this.effects = this.effects.filter((x) => x.id !== e.id);
    this.effects.push(e);
    this.recompute(now);
  }

  hasEffect(id: string): boolean {
    return this.effects.some((e) => e.id === id);
  }

  rank(id: string): number {
    return this.talents[id] ?? 0;
  }

  hasFlag(f: Flag): boolean {
    return this.stats.flags.has(f);
  }

  sailParams(night: boolean, now = -Infinity): SailParams {
    const st = this.stats;
    const p: SailParams = {
      rig: st.rig,
      maxSpeed: st.maxSpeed,
      accel: st.accel,
      turnRate: st.turnRate,
      noGoDeg: st.noGoDeg,
      sailChangeRate: st.sailChangeRate,
      currentMul: st.currentMul,
      sailHealth: this.sails / Math.max(1, st.sailHpMax),
      rudderHealth: this.rudderHp,
      crewFactor: crewFactor(st, this.crew),
      loadFactor: loadFactor(this.loadout, st, this.cargo, this.ammo) * (1 - 0.4 * Math.min(1, this.water / (st.holdWeight * 0.5 + st.length * 2))),
      // (torn rigging, the Reaver's ram: a multiplier on top of every buff of her speed — owner, 2026-10-29)
      speedMul: (night ? 1 + st.nightSpeed : 1) * (this.hull < st.hullMax * 0.3 ? 0.85 : 1) * tornRiggingMul(this.effects, now) * this.overloadMul() * (this.isPlayer ? handsSpeedMul(st, this.crew) : 1), // forum post 45: hands on the sails
      personalWind: st.flags.has('personal_wind'),
      weatherly: this.cls.passive.id === 'weatherly',
      sweeps: this.cls.passive.id === 'sweeps',
      talent: sailTalents(st),
    };
    // Equal waters (docs/12 P10 #5): a racer sails with the handling the regatta lends everyone.
    return st.flags.has('regatta_equal') ? regattaSail(p) : p;
  }

  /** A captain's hold filled to her hull's line slows her (shared/src/data/overload.ts); the sea's own ships sail as loaded. */
  overloadMul(): number {
    return this.isPlayer ? holdSpeedMul(this.loadout.classId, this.cargo, this.stats) : 1;
  }

  inCombat(now: number): boolean {
    return now - this.lastCombat < 20;
  }

  /** Under fire: struck by another ship's fire within UNDER_FIRE_SEC — never by her own shots, nor a beast she has marked
   *  or that bites her, nor a storm (the captain's every order to the land, the lairs, the marks and the harbour waits
   *  on this, and on nothing else of the fight). */
  underFire(now: number): boolean {
    return now - this.lastHitAt < UNDER_FIRE_SEC;
  }

  flagsFor(viewerId: number | null, hostile: boolean, now: number): number {
    if (this.ghost) return (this.ghostFlags & ~SF.HOSTILE) | (hostile ? SF.HOSTILE : 0);
    let f = 0;
    if (this.sinkingUntil) f |= SF.SINKING;
    if (this.boarding || this.boardAlly !== null) f |= SF.BOARDING;
    if (this.hasFlag('hidden')) f |= SF.HIDDEN;
    if (this.hasEffect('marked')) f |= SF.MARKED;
    if (this.surrendered) f |= SF.SURRENDERED;
    if (this.truceUntil > now) f |= SF.TRUCE;
    if (this.docked) f |= SF.DOCKED;
    if (hostile) f |= SF.HOSTILE;
    if (this.repairing) f |= SF.REPAIRING;
    if (this.hasEffect('tangled')) f |= SF.TANGLED;
    if (this.protectedUntil > now) f |= SF.PROTECTED;
    if (this.hasFlag('dark_running')) f |= SF.LANTERNS_OUT;
    if (this.hasEffect('undertow') || this.hasEffect('maw_slow') || this.hasEffect(TORN_RIGGING.id)) f |= SF.SLOWED;
    if (this.hasEffect('fire')) f |= SF.FIRE;
    if (this.hasEffect('submerged')) f |= SF.SUBMERGED;
    if (this.guardedUntil > now) f |= SF.GUARDED;
    if (this.hasEffect('grabbed')) f |= SF.GRABBED;
    if (this.hasEffect('swallowed')) f |= SF.SWALLOWED;
    const stage = curseStage(this.curse);
    if (stage & 1) f |= SF.CURSE_LOW;
    if (stage & 2) f |= SF.CURSE_HIGH;
    void viewerId;
    return f;
  }

  info(): ShipInfo {
    // False Colors: a nameless merchant under a borrowed flag.
    if (this.hasFlag('false_colors')) {
      return { id: this.id, kind: 'ship', name: 'Unknown Merchant', classId: this.loadout.classId, faction: 'league', captainName: '', npcRole: 'merchant', isPlayer: false, level: 1, wanted: 0, shipLevel: this.shipLevel };
    }
    // Under the pirate flag (forum 46): only what the eye sees — no level, no ⚓, no army, no armour to reckon by.
    if (this.masked) {
      return {
        id: this.id, kind: 'ship', name: this.name, classId: this.loadout.classId, faction: this.faction, masked: true,
        captainName: this.captainName, captainId: this.isPlayer ? this.captain : undefined, isPlayer: this.isPlayer, wanted: this.wantedCache, guild: this.guildTag ?? undefined,
        title: this.title ?? undefined, pennant: this.pennant ?? undefined, look: this.look ?? undefined, lfg: this.lfg ?? undefined, cos: this.cos ?? undefined,
      };
    }
    return {
      id: this.id, kind: 'ship', name: this.name, classId: this.loadout.classId, faction: this.faction,
      captainName: this.captainName, captainId: this.isPlayer ? this.captain : undefined, npcRole: this.npcRole ?? undefined,
      isPlayer: this.isPlayer, level: this.level, wanted: this.wantedCache, guild: this.guildTag ?? undefined, city: this.city ?? undefined, shipLevel: this.onLadder ? this.shipLevel : undefined, elite: this.elite || undefined, named: this.named ?? this.namedMate,
      title: this.title ?? undefined, pennant: this.pennant ?? undefined, look: this.look ?? undefined, lfg: this.lfg ?? undefined, cos: this.cos ?? undefined,
      ...(this.cls.monster || this.npcRole === 'beast' ? {} : { crewMax: this.guardOf ? Math.max(this.stats.crewMax, this._men) : this.stats.crewMax, units: this._army.map((s) => s.u) }),
      // The broadside table's ship (docs/25 item 12): what the target card's «≈ N залпов» is reckoned from.
      ...(this.onLadder && this.npcRole !== 'beast' && !this.zoneBoss && !this.cls.monster ? { hullMax: this.stats.hullMax, armor: Math.round(this.stats.armor * 1000) / 1000, inc: Math.round(this.stats.incomingDamageMul * 1000) / 1000 } : {}),
    };
  }
}
