// Wire protocol (JSON over WebSocket, version-gated). The client only ever sends *intents*
// (inputs, requests). Every outcome — damage, gold, cargo, xp — is computed and pushed by the server.
// Snapshot entity rows are positional arrays to keep packets small; see docs/04_TECHNICAL_ARCHITECTURE.md
// for the planned binary encoding.

import type { WarrantView } from './data/warrant.ts';
import type { AwayCrewOut } from './data/crewaway.ts';
import type { OutcomeNums } from './data/outcome.ts';
import type { ArmyAdvice } from './data/armyadvice.ts';
import type { BuyFail, BuySeller } from './data/buyfail.ts';
import type { CeasefireView } from './data/ceasefire.ts';
import type { HireOffer, HireView } from './data/seahire.ts';
import type { HoldView } from './data/overload.ts';
import type { QuestKind } from './data/questclass.ts';
import type { RequestKind } from './data/fates.ts';
import type { OmenId } from './data/omens.ts';
import type { CareerId, SetId, WeeklyKind } from './data/renown.ts';
import type { GuildProject, LfgGoal, SignalKind, WorldGoalKind } from './data/social.ts';
import type { WonderKind } from './data/wonders.ts';
import type { AutosailStop } from './data/autosail.ts';
import type { VoyageEnd } from './data/passage.ts';
import type { HarnessId, PetId } from './data/companions.ts';
import type { NemesisCause } from './data/nemesis.ts';
import type { CaravanTask, OnAttack } from './data/caravans.ts';
import type { OutpostKind } from './data/estate.ts';
import type { OwnRole } from './data/baseships.ts';
import type { BeastId } from './data/beasts.ts';
import type { FishId, FishMethod } from './data/fishing.ts';
import type { HappeningKind } from './data/happenings.ts';
import type { EncounterId, SightKind } from './data/encounters.ts';
import type { MinigameId } from './data/minigames.ts';
import type { TrekPath } from './data/isles.ts';
import type { CaptainSlot, Item, Slot } from './data/items.ts';
import type { OrderKind, ServiceId } from './data/marque.ts';
import type { SkipperTrait } from './data/turncoats.ts';
import type { BoonId, CurrentId, DarkId, HostId } from './data/descent.ts';
import type { HolidayId } from './data/holidays.ts';
import type { SagaEntry } from './data/saga.ts';
import type { LogEntry } from './data/captainlog.ts';
import type { TalkEvent } from './data/crewtalk.ts';
import type { OfficerRole, Profession, TraitId } from './data/crew.ts';
import type { FigureheadId, PlanQuality, RareSlot, VariantId, WoodId } from './data/shipbuild.ts';
import type { SkillId } from './data/creatureskills.ts';
import type { ResearchView } from './data/research.ts';
import type { BuildingId, IslandSize } from './data/holdings.ts';
import type { CaptainId } from './data/captains.ts';
import type { BoardTactic } from './data/boarding.ts';
import type { TacKind, TacOrderId, TacSpellId } from './data/tactical.ts';
import type { LairLoot } from './lairproto.ts';
import type { ArmyStack, UnitId, UnitSpecial } from './data/army.ts';
import type { FactionId } from './data/factions.ts';
import type { Colours } from './data/colours.ts';
import type { GoodId } from './data/goods.ts';
import type { AmmoId, ChaserEnd, GunId, ModuleId, MountId, ShipClassId } from './data/ships.ts';
import type { TalentRanks } from './data/talents.ts';
import type { HeroPortView, HeroView } from './data/hero.ts';
import type { Flag, StatMods } from './data/stats.ts';
import type { Cargo, AmmoStock, ShipLoadout, TrophyHistory } from './sim/shipstats.ts';
import type { IslandFeature } from './world/worldgen.ts';
import type { IslandBiome, RegionId } from './world/regions.ts';
import type { DailyKind } from './data/dailies.ts';
import type { H3ClientMsg, H3ServerMsg, IsleJobView, RazeView, TownView } from './h3proto.ts';
import type { H4ClientMsg, H4ServerMsg } from './h4proto.ts';
import type { IsleClientMsg, IsleServerMsg } from './isleproto.ts';
import type { FogClientMsg, FogServerMsg } from './fogproto.ts';
import type { LairClientMsg, LairServerMsg } from './lairproto.ts';
import type { DriftClientMsg, DriftServerMsg } from './driftproto.ts';
import type { CitServerMsg, ThroneClientMsg } from './throneproto.ts'; // docs/19 E1–E3; E4: the citadels on the charts
import type { GloryView } from './data/throne.ts';
import type { FindClientMsg, FindServerMsg } from './findproto.ts';
import type { CastawayView, WreckView } from './data/wrecks.ts'; // seaux: her own wreckage and castaways
import type { AdriftView } from './data/adrift.ts'; // owner 2026-10-20: torn sails, the jury rig, scuttling home
import type { RoamClientMsg, RoamServerMsg } from './roamproto.ts'; // docs/19 D7
import type { PremiumClientMsg, PremiumServerMsg } from './premiumproto.ts'; // the premium shop (owner, 2026-10-03)
import type { PassClientMsg, PassServerMsg } from './spassproto.ts'; // «Сезонная карта» (owner, 2026-10-30)
import type { GuideClientMsg, GuideServerMsg } from './guideproto.ts'; // «Лоцманская книга» (2026-11-02)
import type { WayClientMsg, WayData, WayServerMsg } from './wayproto.ts'; // docs/35: the floating waystations, the resurrection
import type { CosClientMsg, CosServerMsg } from './cosproto.ts'; // docs/32 §12: the cosmetics
import type { BlightClientMsg, BlightServerMsg, BlightView } from './blightproto.ts'; // docs/40: the Blighted Sea
import type { PvpRankClientMsg, PvpRankServerMsg } from './pvprankproto.ts'; // the PvP points (owner, 2026-10-30)
import type { PowerClientMsg, PowerServerMsg } from './powerproto.ts'; // «Мощь» (owner, 2026-10-31)
import type { IsleType } from './world/archipelago.ts';
import type { CommonKind } from './data/commongoal.ts';
import type { InvasionView } from './data/invasions.ts';
import type { QuestAct } from './data/questact.ts';
import type { QuestPay } from './data/questpay.ts';
import type { TaskView } from './data/worldtasks.ts';
import type { GuildGoalKind } from './data/guildgoal.ts';
import type { HearsayKind, Reliability } from './data/dealings.ts';

export type Side = 'port' | 'starboard';
export type Station = 'balanced' | 'gunnery' | 'sailing' | 'damage_control';
export const STATIONS: Station[] = ['balanced', 'gunnery', 'sailing', 'damage_control'];
export type Aggression = 'careful' | 'standard' | 'brutal';
export type WeatherKind = 'calm' | 'breeze' | 'wind' | 'fog' | 'rain' | 'storm' | 'black_storm';

// ------------------------------------------------------------------ client -> server

export interface BasketLine {good:GoodId;qty:number;max:number;stock:number;cost:number;volume:number}
export type ClientMsg =
  | {t:'fleet_order';action:'drill';do:'ask'|'accept'|'move'|'leave';id?:string;to?:number;round?:number;move?:'wind'|'turn'|'hold'}
  | {t:'fleet_order';action:'thanks';to:number}
  | {t:'fleet_order';action:'mark';x:number;y:number}
  | {t:'fleet_order';action:'clear'|'check'}
  | {t:'fleet_order';action:'vote';yes:boolean;id:string}
  | {t:'basket';action:'quote';items:{good:GoodId;qty:number}[]}
  | {t:'basket';action:'pay';id:string}
  /** The captain as a hero (docs/17 H2): a skill chosen of two, an order learnt at a guild, a sea order, an artifact bought, the port's offer. */
  | { t: 'hero'; action: 'skill' | 'focus' | 'learn' | 'cast' | 'buy' | 'view'; pick?: number; id?: string; index?: number }
  | { t: 'hello'; v: number; token?: string; name?: string }
  | { t: 'create_captain'; captain: CaptainId; shipName: string; tutorial?: boolean } // tutorial: the First Watch (docs/07 §13)
  | { t: 'rename'; name: string } // forum post 66: her free rename (server/src/game/names.ts)
  /** The captains' choice (owner, 2026-10-19: premium captains cost money): `view` asks which she owns; `buy` buys a
   *  premium captain for doubloons before she takes command (the top-up, if short, by the shop's own `premium` stars). */
  | { t: 'captain_shop'; action: 'view' | 'buy'; captain?: CaptainId }
  | { t: 'onboarding'; action: 'skip_stage' | 'skip_all' | 'hide_goals' | 'lesson_do' }
  /** `helm`: the captain's own hand on the helm (the stick held, a key down) — under «Атаковать» it takes the wheel. */
  | { t: 'input'; seq: number; rudder: number; sail: number; helm?: boolean }
  /** «Прервать» on the countdown of the work at a spot (server/src/game/spotwork.ts). */
  | { t: 'spot'; action: 'abort' }
  | { t: 'fire'; side: Side; dist: number; x?: number; y?: number } // x, y: aim point (Improved Carriages)
  /** «Атаковать» (docs/23 item 33): the ship pursues `target` — `guns` holds her best range broadside-on, `board` runs in
   *  for the grapples; `stop` gives the wheel back. `roam` (docs/19 D7): «Атаковать» on a creature stack instead — the
   *  helmsman sails her in and her boats go a cable off it (the hex battle). */
  /** `close` (forum 40): «Сближение» — the helmsman closes, the grapples wait for her own «На абордаж» */
  | { t: 'attack'; target?: number; mode?: PursuitMode; stop?: boolean; roam?: number; close?: boolean }
  /** «Огонь» (docs/23 item 35): a broadside out of turn, laid tighter, from the side that bears best. */
  | { t: 'volley'; /** her mark (forum 34): the volley is at her, or refused — never at another ship */ target?: number }
  /** The captain's gunnery settings (docs/23 items 35, 42, 46): auto-fire, auto-battle against the weak, the expert's
   *  hand (held broadsides, the fire order and the chasers by hand). */
  | { t: 'gunnery'; auto?: boolean; weak?: boolean; expert?: boolean }
  /** The chance a boarding of `id` would be won (docs/23 item 49), for the target line. */
  | { t: 'board_odds'; id: number }
  /** The broadside's order is being held (dynamic combat): the charge runs from now until the fire. */
  | { t: 'aim'; side: Side }
  /** A hard turn with every hand on the braces: speed, a sharp helm and a moment of evasion. */
  | { t: 'dash' }
  /** Cut away a fallen mast's wreckage (the helm back, the shield gone). */
  | { t: 'cut_mast' }
  | { t: 'chase'; end: ChaserEnd; x: number; y: number }
  | { t: 'mount'; x: number; y: number }
  | { t: 'ammo'; ammo: AmmoId }
  | { t: 'ability'; id: string; x?: number; y?: number }
  /** docs/25 item 38: a facet of an ability at its rank (3 or 5) — free the first time, in a port for silver after. */
  | { t: 'facet'; id: string; rank: number; pick: 'a' | 'b' }
  /** `risk`: the captain has seen the odds and boards all the same («Рискнуть», docs/23 item 49). */
  | { t: 'board'; target: number; aggression: Aggression; risk?: boolean }
  | { t: 'loot_take'; take: Cargo; fate: 'sink' | 'release' | 'ransom' | 'prize' | 'trophy'; recruit?: number }
  /** A struck ship's surrender taken on the captain's terms (docs/16 #3): released for her ransom, her hold opened, or
   *  taken as a prize for the court — or as a trophy to keep (docs/16 #5). */
  | { t: 'surrender'; id: number; fate: SurrenderFate }
  | { t: 'ceasefire'; op: 'quote'; id?: number } | { t: 'ceasefire'; op: 'pay'; ids: number[]; pay: 'silver' | 'cargo'; goods?: GoodId[] } // a ceasefire bought (owner, 2026-10-18)
  | { t: 'seahire'; op: 'quote' | 'hire' | 'dismiss'; id?: number; minutes?: number } // a ship of the sea hired as a guard (owner, 2026-10-25)
  | { t: 'board_cut' }
  /** Boarding 2.0: this round's tactic; the captains' duel (challenge, answer, a strike at server time `at`). */
  | { t: 'board_tactic'; tactic: BoardTactic }
  | { t: 'board_duel'; action: 'challenge' | 'accept' | 'decline' | 'strike'; at?: number }
  /** The turn-based boarding battle (docs/16 P4): what the active stack (or the captain) does. */
  | { t: 'tac'; act: TacAction }
  /** Owner, 2026-10-16 («Повтор»): a fight of her last twenty played again (`id`), or the list of them (no id). */
  | { t: 'tac_replay'; id?: string }
  /** Owner, 2026-10-22: she put a battle's reckoning away (the grace after it runs its last seconds, inbattle.ts). */
  | { t: 'tac_done' }
  /** QA 2026-10-22: the page back from the background (or its watchdog) asks again for a boarding's spoils still waiting
   *  for her answer — the card comes again (or, none waiting, a stale one goes). */
  | { t: 'board_result' }
  /** «Хроника» (forum post 40): the whole chronicle, please. */
  | { t: 'chron' }
  /** The captain would rather fight boardings the old way, round by round (Boarding 2.0). */
  | { t: 'board_pref'; classic: boolean; /** Owner, 2026-10-16: set her stacks before round one (absent: as before, on) */ deploy?: boolean }
  /** docs/25 item 64: come aboard a group mate's boarding (`with`: the ship that grappled, BoardOffer.with) with the kinds of
   *  her army she chose (none: her strongest); `no`: let it be. */
  | { t: 'board_join'; with: number; bring?: string[]; no?: boolean }
  /** docs/25 item 64: whether she comes aboard her group's boardings at once, and the kinds she brings. */
  | { t: 'board_assist'; auto: boolean; bring?: string[] }
  | { t: 'scuttle' }
  /** owner 2026-10-20: «Затопить и вернуться в порт» — her own scuttling, out of the fight (shared/src/data/adrift.ts). */
  | { t: 'scuttle_home' }
  | { t: 'captive'; index: number; mode: 'ransom' | 'hand_over' | 'officer' | 'skipper' }
  | { t: 'repair'; on: boolean }
  | { t: 'dock'; bribe?: boolean; /** «Услуга контрабандиста» (forum post 92): her yes to the smuggler's boat */ smuggle?: boolean }
  | { t: 'jettison'; good: GoodId; qty: number }
  | { t: 'fence_sell'; good: GoodId; qty: number }
  | { t: 'treasure'; action: 'buy' | 'assemble' | 'merge'; tier?: number }
  | { t: 'undock' }
  /** Owner, 2026-10-16 («переходя на остров корабль должен останавливаться»): her island's screen is opened — sails
   *  down, way off, the helmsman's course and a goal's run dropped. */
  | { t: 'halt' }
  | { t: 'trade'; good: GoodId; qty: number }
  /** The advisor's «Продать и купить» (owner, 2026-10-21): sell here what makes room, then buy — all or nothing. */
  | { t: 'sellbuy'; good: GoodId; qty: number }
  | { t: 'buy_ammo'; ammo: AmmoId; qty: number }
  | { t: 'hire_crew'; qty: number; prof?: Profession; dregs?: boolean }
  | { t: 'officer'; action: 'hire' | 'dismiss' | 'order' | 'fulfil'; id: string }
  | { t: 'codex'; share: number }
  | { t: 'mutiny'; choice: 'pay' | 'suppress' | 'yield' | 'duel' }
  | { t: 'press_gang'; qty: number }
  | { t: 'escort'; action: 'hire' | 'dismiss'; classId?: ShipClassId; id?: string }
  | { t: 'formation'; formation: 'line' | 'wedge' | 'ring' }
  /** `pay`: how a job is to be paid, chosen on taking it (docs/11 P6). */
  | { t: 'quest'; action: 'accept' | 'abandon' | 'decline' | 'share' | 'skip_step' | 'here' | 'passage'; id: string; pay?: QuestPay }
  | { t: 'path'; to: CaptainId }
  | { t: 'oath'; oath: 'code' | 'marque' }
  | { t: 'build'; req: { classId: ShipClassId; name: string; frame: WoodId; plank: WoodId; rares: Partial<Record<RareSlot, GoodId>>; figurehead?: FigureheadId; planId?: string; master?: boolean } }
  | { t: 'build_launch'; id: string }
  | { t: 'berth'; action: 'swap' | 'sell'; index: number; /** «Пересесть»: the men over her hammocks told where they go — aboard the ship left at the berth (asked first; forum post 72). */ force?: boolean }
  /** «Перегнать сюда» (forum, Эдуард, post 70): a ship berthed in another harbour sailed round to this one. */
  | { t: 'berth'; action: 'move'; index: number }
  /** «Ваши люди на берегу» (forum post 72): her men waiting in this port come back aboard, free, as far as there is room. */
  | { t: 'crew_ashore' }
  | { t: 'berth'; action: 'buy' }
  /** The yard's tree of hulls (docs/20): learn a hull with her parents' experience and the free pool. */
  | { t: 'research'; classId: ShipClassId }
  | { t: 'plan_buy'; classId: ShipClassId }
  | { t: 'figurehead_buy'; id?: FigureheadId }
  | { t: 'shipyard'; action: 'repair' }
  | { t: 'shipyard'; action: 'repair_escorts' }
  | { t: 'shipyard'; action: 'module'; module: ModuleId }
  | { t: 'shipyard'; action: 'unfit'; module: ModuleId }
  | { t: 'shipyard'; action: 'keel' }
  | { t: 'craft'; recipe: CraftRecipe; n: number }
  | { t: 'shipyard'; action: 'guns'; side: Side; gun: GunId }
  | { t: 'shipyard'; action: 'buy_ship'; classId: ShipClassId; /** «Купить и оставить старый на причале». */ keep?: boolean; /** The men over her hammocks paid off (asked first). */ force?: boolean }
  | { t: 'shipyard'; action: 'mount'; mount: MountId }
  | { t: 'shipyard'; action: 'refit' }
  | { t: 'gear'; action: 'equip'; uid: number }
  | { t: 'gear'; action: 'unequip'; slot: Slot }
  | { t: 'gear'; action: 'sell'; uid: number }
  | { t: 'gear'; action: 'salvage'; uid: number }
  | { t: 'gear'; action: 'mend' }
  | { t: 'gear'; action: 'buy'; index: number }
  | { t: 'encounter'; id: number; choice: string }
  /** An island scene or mini-game (2026-09-30): a choice or an answer; `ms` for a timing game, `seq` for a call repeated. */
  | { t: 'minigame'; id: number; pick: string; ms?: number; seq?: number[] }
  /** Batch E of docs/16: a step of the walk across an island (a path, a choice, 'back' to the boats, 'close'); a captain's
   *  map offered to a captain alongside, and the answer to such an offer. */
  | { t: 'trek'; pick: string }
  | { t: 'mapsell'; map: string; to: number; price: number; copy?: boolean }
  | { t: 'mapdeal'; id: number; accept: boolean }
  | { t: 'fishing'; action: 'fight'; id: number; holds: [number, number][] }
  | { t: 'fishing'; action: 'trap' | 'haul' | 'deep' | 'salt' | 'cast' }
  /** The net hauled in (owner, 2026-09-30): the pulls, seconds from the cast, judged by replaying the floats. */
  | { t: 'fishing'; action: 'net'; id: number; pulls: number[] }
  /** The hunt (docs/12 P4): pay out the line, cut it, flense a carcass alongside. */
  | { t: 'hunt'; action: 'slack' | 'cut' }
  | { t: 'hunt'; action: 'flense'; id: number }
  /** The wanted (docs/12 P5): a tavern informant's word on a named pirate. */
  | { t: 'wanted'; action: 'informant'; id: string }
  /** The raider's trade (docs/12 P6): the glass on a ship, tribute from a merchant who has struck, the tavern's tips and clerk. */
  /** `quiet`: the target frame's own asking every few seconds — a refusal («too far for the glass») is not told. */
  | { t: 'appraise'; id: number; quiet?: boolean }
  | { t: 'tribute'; id: number }
  | { t: 'tip'; action: 'buy'; id: string }
  | { t: 'tip'; action: 'clerk' }
  /** docs/16 Batch C: a merchant's chained run (#12), the trophy auction (#13), the tavern's paid whispers (#14). */
  | { t: 'run'; action: 'accept' | 'abandon'; id: string }
  | { t: 'auction'; action: 'bid'; id: string; amount: number }
  | { t: 'auction'; action: 'sell'; uid: number; reserve: number }
  | { t: 'hearsay'; action: 'buy' | 'forget'; id: string }
  /** One's own island and outposts (docs/12 P7). */
  | { t: 'estate'; action: 'buy'; island: number; /** docs/29: a move's leave and its payment. */ move?: 'free' | 'silver' | 'doubloons' }
  | { t: 'estate'; action: 'level' | 'home' | 'hire' | 'view' | 'abandon' }
  | { t: 'estate'; action: 'rob_isle'; island: number }
  | { t: 'estate'; action: 'assign'; id: number; where: string }
  | { t: 'estate'; action: 'found'; kind: OutpostKind }
  | { t: 'estate'; action: 'outpost'; id: string; order: 'upgrade' | 'workers' | 'guard' | 'haul' | 'renew' | 'auto' | 'rob'; arg?: string }
  | { t: 'estate'; action: 'visit'; island: number }
  /** One's own island as a base (docs/15 items 1–3): plots, the builders' work, the yard. */
  | { t: 'base'; action: 'view' | 'collect' | 'barge' }
  /** Forum 2026-10-29: her silver into the island's treasury (anywhere), her hold into its yard (lying off; n 0: all that fits). */
  | { t: 'base'; action: 'deposit' | 'withdraw'; n: number }
  | { t: 'base'; action: 'unload'; good: GoodId; n: number }
  | { t: 'base'; action: 'build'; plot: number; what: string }
  | { t: 'base'; action: 'upgrade'; plot: number }
  | { t: 'base'; action: 'move'; plot: number; to: number }
  /** Pull a building down (owner, 2026-10-28): a plot's, or a town building's. */
  | { t: 'base'; action: 'raze'; plot?: number; town?: string }
  | { t: 'base'; action: 'speedup'; job: number; pay: 'token' }
  /** The island's shipyard (docs/15 item 4): her own ships built, raised, mended, taken to sea and sent home. */
  | { t: 'base'; action: 'ship_build'; role: OwnRole }
  | { t: 'base'; action: 'ship_launch' | 'ship_recall' | 'ship_repair' | 'ship_upgrade'; ship: string }
  /** Caravans (docs/12 P8). */
  | { t: 'caravan'; action: 'launch'; ships: number[]; task: CaravanTask; outposts?: string[]; port?: string; port2?: string; goods?: GoodId[]; minPrice?: number; escorts: number; insured: boolean; orders: { repeat: boolean; avoidLawless: boolean; nightInPort: boolean; onAttack: OnAttack } }
  | { t: 'caravan'; action: 'recall' | 'repeat'; id: string }
  /** Tattoos and a choice of rewards (docs/12 P9). */
  | { t: 'tattoo'; action: 'set'; slot: number; id: string | null }
  | { t: 'tattoo'; action: 'view' }
  | { t: 'choice'; index: number }
  /** The orca calf (docs/12 P10 #2): name it, have a harness made, put one on. */
  | { t: 'companion'; action: 'name' | 'craft' | 'wear'; arg: string | null }
  /** The ship's pets (docs/12 P10 #3): put one on deck, buy one from a tavern's pet seller. */
  | { t: 'pet'; action: 'deck' | 'buy'; pet: PetId | null }
  /** Dead Man's Dice (docs/12 P10 #4). */
  | { t: 'dice'; action: 'open'; stake: number; davy?: boolean }
  | { t: 'dice'; action: 'join'; id: number }
  | { t: 'dice'; action: 'start' | 'liar' | 'leave' }
  | { t: 'dice'; action: 'bid'; q: number; f: number }
  /** The Regatta of Equal Waters (docs/12 P10 #5). */
  | { t: 'regatta'; action: 'signup' }
  /** Bottle mail (docs/12 P10 #6): a note, and silver if she likes, into the sea. */
  | { t: 'bottle'; note: string; silver: number }
  /** Captains' treasure (docs/12 P10 #7): bury a chest; post, take down or buy a map on a port's board. */
  | { t: 'chest'; silver: number; riddle: string; good: GoodId | null; qty: number }
  | { t: 'mapboard'; action: 'post' | 'unpost' | 'buy'; id: string; price?: number; copy?: boolean }
  /** The atlas (docs/12 P10 #8): the first finder names a wonder. */
  | { t: 'wonder'; id: string; name: string }
  /** The omen of the day's old custom (docs/12 P10 #9). */
  | { t: 'omen'; action: 'coin' }
  /** A ship's look (docs/12 P10 #12). */
  | { t: 'look'; look: string }
  /** Guests on an island (docs/12 P10 #13). */
  | { t: 'guest'; action: 'call' | 'drink' | 'sign'; island: number; text?: string }
  | { t: 'guest'; action: 'invite' | 'uninvite'; name: string }
  /** Letters of marque (docs/12 P10 #15). */
  | { t: 'service'; action: 'enlist' | 'resign' | 'order' | 'livery' }
  | { t: 'service'; action: 'buy'; index: number }
  /** The Descent into the Abyss (docs/12 P10 #17). */
  | { t: 'descent'; action: 'choose'; pick: BoonId }
  | { t: 'descent'; action: 'leave' }
  /** The Floating Bazaar (docs/12 P10 #19). */
  | { t: 'bazaar'; action: 'open' | 'close' }
  | { t: 'bazaar'; action: 'add_good'; good: GoodId; qty: number; price: number }
  | { t: 'bazaar'; action: 'add_item'; uid: number; price: number }
  | { t: 'bazaar'; action: 'remove'; kind: 'good' | 'item'; index: number }
  | { t: 'bazaar'; action: 'buy'; owner: number; kind: 'good' | 'item'; index: number; qty: number }
  /** A captain's saga (docs/12 P10 #20): a chapter shared in the chat. */
  | { t: 'saga'; action: 'share'; id: number }
  | { t: 'gear'; action: 'temper'; uid: number }
  | { t: 'gear'; action: 'reforge'; uid: number; line: number }
  /** The Storm-Chaser set forged of hearts of the storm (docs/12 P10 #14). */
  | { t: 'gear'; action: 'storm'; slot: Slot }
  | { t: 'contract'; action: 'accept' | 'abandon'; id: string }
  | { t: 'learn_talent'; id: string }
  | { t: 'respec'; mode?: 'full' | 'forget' | 'token'; id?: string }
  | { t: 'loadout'; slot: number }
  | { t: 'talent_active'; id: string; x?: number; y?: number }
  | { t: 'fire_mode'; rolling: boolean }
  | { t: 'pardon' }
  | { t: 'insure'; tier?: InsuranceTier }
  | { t: 'forward'; id: string }
  | { t: 'option'; good: GoodId; qty: number }
  | { t: 'option_exercise'; index: number }
  | { t: 'order'; action: 'post'; good: GoodId; qty: number; price: number }
  | { t: 'order'; action: 'fill'; id: string; qty: number }
  | { t: 'order'; action: 'cancel'; id: string }
  | { t: 'bank'; action: 'deposit' | 'withdraw' | 'borrow' | 'repay'; amount: number }
  | { t: 'land' }
  | { t: 'dive_move'; dir: 'n' | 'e' | 's' | 'w' }
  | { t: 'dive_surface' }
  | { t: 'abyss'; action: 'ritual' }
  | { t: 'legends' }
  /** docs/16 Batch F: the careers, the week's challenges, the album and the titles; the welcome gift taken. */
  | { t: 'renown' }
  | { t: 'away'; action: 'take' | 'close' }
  | { t: 'empire'; action: 'view' | 'charter' | 'convoy' | 'cancel' | 'bid'; from?: string; to?: string; good?: string; qty?: number; every?: number; escorts?: number; id?: number; amount?: number; lot?: number }
  | { t: 'legendary'; action: 'deliver'; id: string }
  | { t: 'warrant' }
  | { t: 'season'; action: 'title' | 'pennant' | 'name'; value?: string; islandId?: number }
  | { t: 'map'; action: 'forge' | 'appraise' | 'seal' | 'give' | 'burn'; id?: string; to?: string }
  | { t: 'licence' }
  | { t: 'rights'; site: string }
  | { t: 'warehouse'; good: GoodId; qty: number }
  | { t: 'station'; station: Station }
  | { t: 'cleanse' }
  | { t: 'chart'; action: 'sell' }
  | { t: 'chart'; action: 'buy'; region: RegionId }
  // ---- docs/28, the chat (owner, 2026-10-11): a channel to speak in (none: the world, with the old commands), a
  // conversation's whole history, a conversation read, a report on a line.
  | { t: 'chat'; text: string; ch?: 'world' | 'local' | 'group' | 'guild' | 'dm'; to?: string }
  | { t: 'chat_hist'; peer?: string }
  | { t: 'chat_read'; peer: string }
  | { t: 'chat_report'; name: string; text?: string }
  // ---- (docs/28 ends)
  /** The list of friends (docs/11 P6); whispers go as chat: "/w Name words", "/r words". */
  | { t: 'friend'; action: 'add' | 'remove' | 'ignore' | 'unignore'; name: string }
  | { t: 'friend'; action: 'list' }
  /** Who is at sea (docs/11 P6): by a part of a name or a guild's tag, in all waters or only one's own. */
  | { t: 'who'; q: string; here: boolean; /** only the new captains (docs/11 P6) */ fresh?: boolean }
  /** Inspect a captain at sea (docs/11 P6). */
  | { t: 'inspect'; name: string }
  | { t: 'group'; action: 'invite' | 'kick' | 'lead'; name: string }
  | { t: 'group'; action: 'accept' | 'decline'; id: number }
  | { t: 'group'; action: 'leave' }
  | { t: 'group'; action: 'convoy'; on: boolean }
  | { t: 'group'; action: 'say'; text: string }
  /** Looking for company (docs/16 #31): the note, the goal and the levels asked; asking to join a posting. */
  | { t: 'group'; action: 'lfg'; note: string; goal?: LfgGoal; lo?: number; hi?: number }
  | { t: 'group'; action: 'lfg_clear' }
  | { t: 'group'; action: 'ask'; name: string }
  | { t: 'barter'; action: 'propose'; name: string }
  /** docs/16 #33: goods, silver and gear from the locker (by uid) on the table. */
  | { t: 'barter'; action: 'offer'; gold: number; cargo: Cargo; items?: number[]; /** docs/18 #42 */ beasts?: { u: UnitId; n: number }[] }
  /** Lock one's own offer; confirm (`rev`: the table as the captain saw it) once both are locked. */
  | { t: 'barter'; action: 'lock' | 'unlock' | 'cancel' }
  | { t: 'barter'; action: 'ready'; rev?: number }
  /** docs/16 #35: a signal flag to the group, at her own ship. */
  | { t: 'signal'; kind: SignalKind; intent?:'wait'|'retreat' }
  /** docs/16 #36: the helmsman takes her to a mark on the chart (with the sail she will carry), or gives the wheel back. */
  | { t: 'autosail'; x?: number; y?: number; sail?: number; stop?: boolean; near?: number; shore?: boolean }
  /** Route (owner 2026-10-15: «нажимая на цель из журнала я должен плыть к ближайшей точке выполнения»): a goal of hers
   *  by its key (goalroute.ts GOAL_KEYS) — the server finds the nearest place it is done and the helmsman takes her there,
   *  re-targeted as the sea moves, until the goal is met. One per tap; the pill's stop ends it. */
  | { t: 'goto'; key: string }
  /** The port card (owner, 2026-10-30): what a harbour sells and buys, as far as she knows it. */
  | { t: 'portInfo'; port: string }
  /** Owner, 2026-10-30 (server ferry.ts): «Переход» from the hub port she lies in to another hub. */
  | { t: 'ferry'; to: string }
  /** docs/16 #32: the sea's goals of the week. */
  | { t: 'wgoals' }
  /** docs/16 #34: the guild's shipyard on the leader's island. */
  | { t: 'gyard'; action: 'view' | 'start' | 'give' | 'cancel'; kind?: GuildProject; good?: GoodId; qty?: number; silver?: number }
  /** docs/17 H3: the week, the dwellings, the island's town, the mines. */
  | H3ClientMsg
  /** docs/17 H4: the adventure map's visits, the guards' offers, the Grail. */
  | H4ClientMsg
  /** docs/18 #32: the supply routes. */
  | IsleClientMsg
  /** The fog of war's scouts (owner, 2026-10-17). */
  | FogClientMsg
  | LairClientMsg
  | DriftClientMsg
  | ThroneClientMsg
  /** docs/19 D5: the sea's small things. */
  | FindClientMsg
  /** docs/19 D7: the creatures roaming the sea. */
  | RoamClientMsg
  /** The premium shop (owner, 2026-10-03): its view, a hull or a kind bought for doubloons. */
  | PremiumClientMsg
  | PassClientMsg
  | GuideClientMsg
  | CosClientMsg
  | PvpRankClientMsg
  | PowerClientMsg
  /** docs/35: the floating waystations and the resurrection of the fallen. */
  | WayClientMsg
  /** docs/40: her orders at the Raft of the Blight (the mooring, blackjack, the shop, the chapter, the contracts). */
  | BlightClientMsg
  /** The dense sea's marks (driftwood, wrecks, buoys…): work the one within reach, or leave off. */
  | { t: 'seamark'; action: 'work'; id: number }
  | { t: 'seamark'; action: 'cancel' }
  | { t: 'mail'; action: 'list' }
  /** Owner, 2026-10-28: her stacks by her own hand (server/src/game/armyops.ts) — `k`/`to` stack keys (army.ts stackKey). */
  | { t: 'army'; op: 'split'; k: string; n: number }
  | { t: 'army'; op: 'merge'; k: string; to: string }
  | { t: 'army'; op: 'dismiss'; k: string }
  | { t: 'mail'; action: 'send'; to: string; subject: string; body: string; gold: number }
  | { t: 'mail'; action: 'read' | 'take' | 'delete'; id: number }
  | { t: 'market'; action: 'list' }
  | { t: 'market'; action: 'sell' | 'buy_order'; good: GoodId; qty: number; price: number; from?: 'hold' | 'warehouse' }
  | { t: 'market'; action: 'auction'; good: GoodId; qty: number; price: number; buyout: number; hours: number; from?: 'hold' | 'warehouse' }
  | { t: 'market'; action: 'fill'; id: number; qty: number }
  | { t: 'market'; action: 'bid'; id: number; price: number }
  | { t: 'market'; action: 'cancel'; id: number }
  | { t: 'pvp'; action: 'black_flag'; on: boolean }
  /** docs/24 D1–D2: the colours ordered in port (they go up a while after), and «Абордаж: выкл» (C1, in port). */
  | { t: 'pvp'; action: 'colours'; flag: Colours }
  | { t: 'pvp'; action: 'no_board'; on: boolean }
  | { t: 'pvp'; action: 'patent'; /** her service's enemy's patent: she was warned and said yes (forum post 70) */ confirm?: boolean } // «Каперский патент» (owner, 2026-11-02): buy or renew in a lawful harbour
  | { t: 'pvp'; action: 'duel'; name: string; fleet: boolean }
  | { t: 'pvp'; action: 'duel_answer'; id: number; accept: boolean }
  | { t: 'pvp'; action: 'forfeit' }
  | { t: 'pvp'; action: 'bounty'; name: string; amount: number }
  | { t: 'pvp'; action: 'bounties' }
  | { t: 'isle'; action: 'list' }
  | { t: 'isle'; action: 'rent'; island: number; days: number }
  | { t: 'isle'; action: 'auto'; island: number; on: boolean }
  | { t: 'isle'; action: 'treasury'; island: number; amount: number }
  | { t: 'isle'; action: 'build'; island: number; building: BuildingId }
  | { t: 'isle'; action: 'demolish'; island: number; index: number }
  | { t: 'isle'; action: 'store'; island: number; good: GoodId; qty: number }
  | { t: 'isle'; action: 'service'; island: number; what: 'repair' | 'hire' | 'craft' | 'copy_map'; arg?: string | number }
  | { t: 'isle'; action: 'window'; island: number; hour: number }
  | { t: 'isle'; action: 'yard_order'; island: number; req: Extract<ClientMsg, { t: 'build' }>['req'] }
  | { t: 'isle'; action: 'yard_launch'; island: number; id: string }
  | { t: 'isle'; action: 'yard_berth'; island: number; index: number }
  | { t: 'isle'; action: 'siege' | 'fortify'; island: number }
  | { t: 'isle'; action: 'siege_choice'; island: number; choice: 'capture' | 'plunder' | 'raze' }
  | { t: 'guild'; action: 'view' }
  | { t: 'guild'; action: 'found'; name: string; tag: string }
  | { t: 'guild'; action: 'invite'; name: string }
  | { t: 'guild'; action: 'answer'; id: number; accept: boolean }
  /** The guild finder (docs/11 P6): a recruiting note (null closes it), a captain's request, an officer's answer. */
  | { t: 'guild'; action: 'recruit'; note: string | null }
  /** The guild's word of the day (docs/11 P6): heard by every member coming aboard. */
  | { t: 'guild'; action: 'motd'; text: string }
  | {t:'guild';action:'meet';at:number;kind:'trade'|'explore'|'hunt'|'cancel'}
  | { t: 'guild'; action: 'apply'; id: number; note: string }
  | { t: 'guild'; action: 'request'; account: number; accept: boolean }
  | { t: 'guild'; action: 'leave' | 'disband' | 'office' | 'return_ship' }
  | { t: 'guild'; action: 'kick'; account: number }
  | { t: 'guild'; action: 'rank'; account: number; rank: GuildRank }
  | { t: 'guild'; action: 'treasury'; amount: number }
  | { t: 'guild'; action: 'tax'; pct: number }
  | { t: 'guild'; action: 'store'; good: GoodId; qty: number }
  | { t: 'guild'; action: 'contract'; good: GoodId; qty: number; reward: number }
  | { t: 'guild'; action: 'drop_contract'; id: number }
  | { t: 'guild'; action: 'give_ship'; berth: number }
  | { t: 'guild'; action: 'borrow_ship'; id: number }
  | { t: 'guild'; action: 'flagship'; account: number | null }
  | { t: 'guild'; action: 'war' | 'alliance' | 'pact' | 'break_alliance' | 'break_pact'; tag: string }
  | { t: 'guild'; action: 'peace'; tag: string; tribute: number }
  | { t: 'guild'; action: 'toll'; island: number; pct: number }
  | { t: 'guild'; action: 'base'; island: number }
  | { t: 'guild'; action: 'lease'; island: number; days: number }
  | { t: 'guild'; action: 'say'; text: string }
  /** «Выход» (forum 45): in port at once; at sea a safe exit in SAFE_EXIT_SEC that any order of hers calls off
   *  (`cancel`: called off by her own hand). */
  | { t: 'logout'; cancel?: boolean }
  | { t: 'ping'; c: number };

// ------------------------------------------------------------------ server -> client

export interface IslandData {
  id: number;
  name: string;
  region: RegionId;
  biome: IslandBiome;
  x: number;
  y: number;
  r: number;
  poly: number[]; // rounded to meters
  features: IslandFeature[];
  portId?: string;
  /** docs/29 step 9: the harbour town on her coast (its port id) — the island itself stays wild (no `portId`). */
  town?: string;
  /** A sea stack of the dense sea (docs/16 P3). */
  minor?: boolean;
  /** A floating town's moored hulks (docs/16 P3). */
  raft?: boolean;
  /** docs/18 III: her level ⚓1–10 (her square's), her kind, and what step 6 made her (a small island, an atoll, a ridge). */
  lv?: number;
  ty?: IsleType;
  isle?: 'small' | 'atoll' | 'ridge';
  /** docs/18 #30: a hidden island not yet shown to this captain — a bank of mist, no name, no coast. */
  mist?: boolean;
  /** docs/18 #30: a hidden island this captain has found (a lookout, a map, an obelisk). */
  secret?: boolean;
}

/** A mark of the dense sea that is not land (docs/16 P3). */
export interface SeaMarkData {
  id: number;
  kind: 'wreck' | 'buoy' | 'lantern' | 'drift' | 'bones' | 'floe';
  x: number;
  y: number;
  r: number;
  rot: number;
  seed: number;
}

/** A square of the sea and its ship level (docs/16 P2): `l` the level, `p` a pocket (calm in the wild, wild in the calm). */
export interface SectorData {
  l: number;
  p?: 'calm' | 'wild';
}

export interface WhirlpoolData {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  strength: number;
  clockwise: boolean;
}

/** A storm front on a captain's course (docs/16 #10): it reaches her in `sec` seconds, coming from `bearing` (rad). */
export interface FrontWarn {
  id: number;
  kind: 'storm' | 'black_storm';
  sec: number;
  bearing: number;
}

/** A weather front: where it is, how big, and which way it drifts (everyone reads the clouds, docs/16 #10); `ttl`
 *  — how long it lasts — only for captains who can forecast (Navigator), who also read them further out. */
export interface FrontData {
  id: number;
  kind: 'storm' | 'black_storm' | 'fog' | 'rain';
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  ttl: number;
}

export interface ReefData {
  id: number;
  x: number;
  y: number;
  r: number;
  poly: number[];
  depth: number;
}

export interface ResourceSiteView {
  id: string;
  island: string;
  x: number;
  y: number;
  good: GoodId;
  rate: number; // units per economy hour (15 min)
  stock: number; // -1 unless you hold the rights
  capacity: number;
  cost: number;
  holder: string | null;
  until: number;
  mine: boolean;
}

/** Field Forge recipes. */
export type CraftRecipe = 'round' | 'chain' | 'grape' | 'planks';

export type InsuranceTier = 'hull' | 'cargo' | 'full';

export interface InsuranceQuote {
  tier: InsuranceTier;
  premium: number;
  declared: number; // cargo value covered
  deductible: number;
  cover: number; // share of the declared cargo paid out
  hull: boolean; // waives the salvage fee on sinking
}

export interface ForwardView {
  id: string;
  fromPort: string;
  fromName: string;
  toPort: string;
  toName: string;
  good: GoodId;
  qty: number;
  delivered: number;
  price: number;
  collateral: number;
  expiresAt: number;
}

export interface BuyOrderView {
  id: string;
  name: string;
  good: GoodId;
  qty: number;
  filled: number;
  price: number;
  expiresAt: number;
  mine: boolean;
}

export interface BankView {
  available: boolean;
  balance: number;
  loan: { owed: number; due: number; defaulted: boolean } | null;
  limit: number;
  interest: number;
  withdrawFee: number;
  term: number;
}

export interface PortPublic {
  id: string;
  name: string;
  region: RegionId;
  faction: FactionId;
  x: number;
  y: number;
  size: number;
  shipyardTier: number;
  blackMarket: boolean;
  description: string;
  /** A floating town (docs/16 P3). */
  raft?: boolean;
}

export interface CurrentData {
  id: string;
  name: string;
  points: [number, number][];
  width: number;
  strength: number;
}

export interface Contract {
  id: string;
  kind: 'delivery' | 'bounty' | 'courier';
  title: string;
  fromPort: string;
  toPort?: string;
  good?: GoodId;
  qty?: number;
  targetFaction?: FactionId;
  kills?: number;
  progress?: number;
  reward: number;
  /** Experience for the captain who sees it (at her level), and what it is worth in units of her own level's ship
   *  sunk (docs/26: a contract pays by the captain's level, not by the port's). */
  xp: number;
  units?: number;
  expiresAt: number; // world time sec
  description: string;
  /** On a port's board (owner, 2026-10-16): the ⚓ band it is for, and why she may not take it (her ship's band). */
  band?: [number, number];
  blocked?: string;
}

/** Where a quest's step points (docs/11 P6) and, ux2 (2026-10-11), what is done there on arrival: a place and how near
 *  is there (`r`), or a region's heart (there once inside it); `port` — a step done by putting in at that port
 *  (`act: 'dock'`); `island` — a party landed there (`act: 'land'`). */
export interface QuestTarget {
  x: number;
  y: number;
  r?: number;
  region?: RegionId;
  port?: string;
  island?: number;
  act?: 'dock' | 'land';
}

/** Route (2026-10-15): the place a goal leads to now — where, how near is there, what is done there, what it is (for
 *  the chip: `kind` and `name`, an English name or id the client translates), the way there by the water and the
 *  danger of its waters for her (`level` the square's ship level; `risk` 0 fine, 1 above her, 2 lawless for a newcomer). */
export interface RouteView {
  x: number;
  y: number;
  r: number;
  kind: 'port' | 'island' | 'ships' | 'region' | 'shoal' | 'lair' | 'wreck' | 'boss' | 'event' | 'place';
  name: string;
  act?: 'dock' | 'land';
  port?: string;
  island?: number;
  region?: RegionId;
  /** A thing that moves (a ship's id): the place follows it. */
  ship?: number;
  /** By the water, metres, from where she was when it was chosen. */
  dist: number;
  level: number;
  risk: 0 | 1 | 2;
  /** A line to show on arrival (the trade's: «slow down, cast the net»), English. */
  hint?: string;
  /** The way there by the water (whole metres) while no helmsman sails it yet (in port, a refusal): the line on the sea. */
  path?: [number, number][];
}

/** docs/36: a captain's place in the main campaign — the quests behind her of all, the chapter and the quest in it, the
 *  quest now (its ways at a branch; why it waits), the one under way, the next few, the ways chosen. */
export interface CampaignView {
  at: number;
  total: number;
  ch: number;
  k: number;
  size: number;
  started: boolean;
  done: boolean;
  /** Where it began for her (a migrated captain's chapter). */
  from: number;
  gate?: number;
  blocked?: string | null;
  ways?: { id: string; name: string; label?: string; summary: string; steps: string[]; xp: number; silver: number }[];
  active?: string;
  next: { name: string; gate: number; ch: number; k: number; size: number }[];
  picks: Record<string, 'a' | 'b'>;
  /** A passage due (server campaign.ts): a ship of the story takes her to this place — the client asks for it once she
   *  is at sea with no window open and no fight (owner, 2026-10-23: never mid-dialog nor in a fight). */
  passage?: { to: string };
}

/** Owner, 2026-10-28 (server/src/game/islefirst.ts): the island's first build, a step at a time. */
export interface IsleFirstView {
  step: number;
  of: number;
  id: 'dw2' | 'hire' | 'dw3';
  /** The building whose card the step's button opens (the bunkhouse before the barracks). */
  open: 'dw1' | 'dw2' | 'dw3';
  /** Its reward: silver to the purse, goods to the yard. */
  silver: number;
  goods: Partial<Record<GoodId, number>>;
  /** Its button may be pressed now (a building: affordable and allowed). */
  ready: boolean;
  /** Seconds the work the step waits on has left (the bunkhouse's for the barracks, the barracks' for the rest). */
  wait: number;
  /** Why the building may not be ordered yet (the server's English). */
  why?: string;
  /** The marines' step with no marine to be had (owner, 2026-10-29): no room even with the hands ashore, the army over
   *  the might cap, or no silver — a calm line, no finger. */
  stuck?: 'room' | 'might' | 'silver';
  /** Forum 45: the step's own building is ordered and rising (`wait`: its seconds left) — nothing to press yet. */
  own?: boolean;
}

export interface PrivateState {
  closingBoarder?:number;notesAtSea?:{misses:{why:string;at:number}[];spirits:{why:string;n:number}[]};
  sailReport?:{angle:number;wind:number;full:number;sails:number;load:number;talents:number;hull:number};
  /** Owner, 2026-10-28 (armyadvice.ts): her army against her level and the next step (the HUD's hint); from level 5. */
  advice?: ArmyAdvice | null;
  /** Owner, 2026-10-28 (islefirst.ts): the island's first build's step. */
  isleFirst?: IsleFirstView | null;
  /** Owner, 2026-10-29: nothing useful to hire anywhere (no hammock, no room under the might cap, no silver) — the
   *  hints never point at a hire window. */
  noHire?: boolean;
  /** Forum 45: her account's running boosts and her ferry's cooldown, for the effects' row by her portrait. */
  boosts?: BoostsView;
  /** Owner, 2026-11-02: the work at a spot under way (the divers down, the boats ashore…), its end on the sea's clock. */
  spot?: import('./data/spotwork.ts').SpotView | null;
  /** «Шлюпы с острова» (owner, 2026-11-02): her island's boats under way to her, on the sea's clock. */
  boats?: import('./data/islandboats.ts').BoatsView | null;
  /** Forum post 93 (rescue.ts): the rescued she carries to a waystation, and the risks a new batch runs. */
  rescue?: import('./data/rescue.ts').RescueView | null;
  /** The captain as a hero (docs/17 H2). */
  hero?: HeroView;
  /** Her glory past the cap, mastery and trials (docs/19 E1–E3): from five levels short of the cap. */
  glory?: GloryView;
  /** docs/19 E4–E8: the citadels and the Throne war, for the Throne's tabs (from five levels short of the cap). */
  cit?: import('./data/citadels.ts').CitView;
  /** docs/19 E15: the Admiralty's contracts of the week, for the Throne's tab and the boards (from five levels short of the cap). */
  adm?: import('./data/admiralty.ts').AdmView;
  accountId: number;
  name: string;
  /** The title she flies with the ship's name (docs/16 #29). */
  title?: string | null;
  captain: CaptainId;
  level: number;
  xp: number;
  xpNext: number;
  /** Rest ashore (docs/11 P6): battle experience still to come double. */
  rested: number;
  talentPoints: number;
  /** Free renames of her captain waiting (forum post 66: the administration changed a coarse name; server names.ts). */
  renames?: number;
  talents: TalentRanks;
  deeds: string[];
  tokens: number;
  loadouts: { slots: number; active: number; filled: boolean[]; switchAt: number };
  respec: { free: boolean; cleanSlateCost: number; cleanSlateAt: number; forgetCost: number };
  talentCooldowns: Record<string, number>;
  heat: { port: number; starboard: number };
  rollingFire: boolean;
  /** Server time the next dash is ready (dynamic combat). */
  dashReadyAt: number;
  captives: { name: string; faction: FactionId; ransom: number; role?: OfficerRole; level?: number; traits?: TraitId[]; skills?: SkipperTrait[]; loyalty?: number; turnCost?: number; tried?: boolean }[];
  /** Turned captains who skipper her caravans (docs/12 P10 #16). */
  skippers?: { name: string; faction: FactionId; traits: SkipperTrait[]; loyalty: number; voyages: number }[];
  options: { port: string; good: GoodId; qty: number; price: number; deposit: number; until: number }[];
  /** Appraiser: best sell price you know for each good, and where. */
  appraisal: Partial<Record<GoodId, { price: number; port: string }>> | null;
  coves: { name: string; x: number; y: number }[];
  /** Insider: Crown patrols in your region. */
  patrols: [number, number][];
  /** Treasure maps as this captain reads them. */
  maps: MapView[];
  /** Fragments of the season's legendary chart held by other captains within 10 km: bearings (radians). */
  legendEcho: number[];
  /** One's own island (docs/15), for the way into its base from the sea. */
  homeIsle?: number | null;
  /** Raiders at her island (docs/15 item 7): where they lie, when they land (world seconds), the island. */
  isleRaid?: { x: number; y: number; until: number; name: string } | null;
  /** A wild island off the bow she may claim as her own (docs/15 item 6). */
  claimIsle?: { island: number; name: string; price: number; waters: 'safe' | 'contested' | 'lawless' } | null;
  /** The pennant colour you fly (a season reward), if any. */
  pennant: string | null;
  /** The Abyss: pressure, the lying stars, visions, the Islands of Light, the chapters (null until it matters). */
  abyss: AbyssView | null;
  /** docs/40: the Blighted Sea as a cleared captain sees it (absent or null: the green water has not taken her — she
   *  knows nothing of it; shared/src/blightproto.ts). */
  blight?: BlightView | null;
  fragments: number;
  /** Sunken wrecks you know of. */
  wrecks: { name: string; x: number; y: number; depth: number }[];
  trails: { classId: string; pts: [number, number][] }[];
  soundings: [number, number][];
  forecast: { kind: string; in: number } | null;
  goldTrails: [number, number][];
  /** The crew as people (docs/02 §8). */
  company: CompanyView;
  /** Quests under way (Paths, Legends, the Descent). */
  quests: { id: string; name: string; kind: QuestKind; mentor: string; step: number; steps: number; text: string; progress: number; need: number; /** the ship level its fight asks for (canon D12) */ ship?: number; target?: QuestTarget;
    /** For the journal: the giver's words, every step's text, the pay, the giver's face, the job's kind. */
    summary?: string; stepTexts?: string[]; silver?: number; xp?: number; portrait?: string; category?: string;
    /** seconds left to earn the speed bonus */ fastIn?: number;
    /** The pay chosen on taking it, when not all in silver, and what it comes to. */ pay?: QuestPay; paid?: { silver: number; heavy: number; incendiary: number; rep: number };
    /** Groupmates on the same quest (docs/11 P6), and the step each is on. */ mates?: { name: string; step: number }[];
    /** The campaign's opening (owner, 2026-10-19): the step the guide points through — `buy:<shop>`, `sink`, `board`, `neutral`, `found`. */ op?: string;
    /** owner, 2026-10-23: the step's action in port (shared/src/data/questact.ts) — its button once she lies in the right harbour. */ act?: QuestAct;
    /** The story's step done at sea by a button of the bar (a campaign quest after the opening): the finger's way to it. */ does?: 'sink' | 'board' | 'neutral' | 'land';
    /** Forum post 45: where it was taken (and is handed in) — the port's id, or the island whose people gave it. The journal groups by it. */ from?: { port?: string; island?: number } }[];
  questsDone: string[];
  /** docs/36: her place in the main campaign. */
  campaign?: CampaignView;
  /** The names of the last ten quests done, the latest first (docs/11 P6). */
  questsRecent: string[];
  /** Today's orders (docs/11 P6): each with its pay, the days in a row and the chest. */
  daily: { day: number; orders: { kind: DailyKind; need: number; progress: number; done: boolean; silver: number }[]; streak: number; chest: boolean; chestSilver: number };
  /** The sea's common cause today (docs/11 P6): the goal, the bar, this captain's deeds, seconds left. */
  common: { kind: CommonKind; target: number; progress: number; mine: number; done: boolean; endsIn: number; /** the day's busiest hands */ leaders?: { name: string; n: number }[] } | null;
  /** docs/19 E16: the Choir's invasion afoot (a common cause of the sea) and the regions under the black tide. */
  invasion?: InvasionView;
  paths: CaptainId[];
  oath: 'code' | 'marque' | null;
  pathSwitchAt: number;
  /** Shipbuilding (docs/02 §3). */
  builds: { id: string; port: string; classId: ShipClassId; name: string; done: number; start: number; frame: WoodId; plank: WoodId; quality: PlanQuality }[];
  plans: { id: string; classId: ShipClassId | null; quality: PlanQuality; variants: VariantId[]; uses: number }[];
  berths: { port: string; /** «Перегнать сюда» under way: where to, in by (wall ms; forum post 70). */ move?: { to: string; at: number }; /** The men left aboard her (forum post 72). */ crew?: number; name: string; classId: ShipClassId; hull: number; /** Her ⚓, her fittings' levels in all, her guns (port, starboard), her deck mount (forum 2026-10-30: «Причал»). */ level?: number; mods?: number; guns?: [GunId, GunId]; mount?: MountId; trophy?: TrophyHistory }[];
  /** Her berths in all: the free ones (two) and those bought (server shipbuilding.ts berthCap). */
  berthCap?: number;
  /** A berthed ship sent for (forum 40: «Пересесть» takes two minutes): her berth's index, her name, the harbour she
   *  comes to, when (wall ms, the server's clock). */
  berthCall?: { index: number; name: string; port: string; at: number } | null;
  /** The yard's tree of hulls (docs/20): each hull's experience, the free pool, the hulls researched. */
  research?: ResearchView;
  /** Ships sunk or taken in a row since she last made port (docs/16 #4), and what it adds to plunder and experience. */
  streak?: { n: number; mul: number } | null;
  figureheads: FigureheadId[];
  /** Hired escorts (Command) and the formation signal. */
  fleet: { escorts: { id: string; name: string; classId: ShipClassId; hull: number; atSea: boolean; own?: boolean; /** her ship's entity at sea (the HUD's escort bars) */ eid?: number; /** her crew, per cent */ crew?: number }[]; slots: number; formation: 'line' | 'wedge' | 'ring'; upkeep: number };
  /** The hold as the HUD's fourth bar shows it, and the overload (shared/src/data/overload.ts; forum 2026-10-30). */
  hold?: HoldView | null;
  /** Admiral's Eye: what you can read of ships near you. */
  inspect: { id: number; hull: number; crew: number; morale: number; port: boolean; starboard: boolean }[];
  /** Eyes of the Choir: monsters and ghost ships far beyond sight. */
  monsters: [number, number][];
  gold: number;
  infamy: number;
  wanted: number;
  reputation: Partial<Record<FactionId, number>>;
  loadout: ShipLoadout;
  /** The captain's locker and own gear (docs/12 P1); the ship's gear is in her loadout. */
  stash: Item[];
  captainGear: Partial<Record<CaptainSlot, Item>>;
  /** The letters of the sea found in bottles (docs/12 P2), and the ship's cat. */
  seaLetters: number[];
  shipCat: boolean;
  /** Her ship's look and what of it she has opened (docs/12 P10 #12). */
  look?: string | null;
  unlocks?: string[];
  /** A cartographer's fame (docs/12 P10 #7). */
  cartoFame?: number;
  /** Hearts of the storm caught and not yet forged (docs/12 P10 #14). */
  stormHearts?: number;
  /** Her letter of marque: the service, rank, merit and the fleet order in hand (docs/12 P10 #15). */
  service?: ServiceView | null;
  /** Her saga's chapters (docs/12 P10 #20). */
  saga?: SagaEntry[];
  /** The captain's log (docs/16 #20) — no longer sent here: it comes by {t:'chron'} (forum post 40). */
  log?: LogEntry[];
  /** Fishing (docs/12 P3). */
  fishing: FishingView;
  /** The beasts taken, by kind (docs/12 P4). */
  beasts: Partial<Record<BeastId, number>>;
  cargo: Cargo;
  ammo: AmmoStock;
  ammoSel: AmmoId;
  crew: number;
  morale: number;
  hull: number;
  sails: number;
  rudderHp: number;
  gunsDisabled: { port: number; starboard: number };
  dockedAt: string | null;
  lastPort: string;
  contracts: Contract[];
  cooldowns: Record<string, number>; // ability id -> world time when ready
  /** docs/25 item 38: the facets of her abilities she has chosen («ability@rank» → a | b). */
  facets?: Record<string, 'a' | 'b'>;
  repairing: boolean;
  curse: number; // 0..100; stages at 25 / 50 / 80
  stolen: Partial<Record<GoodId, number>>; // plundered units customs may recognise
  licences: Partial<Record<FactionId, number>>; // faction -> world time the trade licence expires
  sites: ResourceSiteView[]; // extraction rights you hold
  warehouses: Record<string, Cargo>;
  /** Island feature within reach of the boats, if any. */
  landable: { island: string; feature: string; action?: 'dig' | 'dive' | 'expedition' | 'raise' | 'descent' | 'escort' | 'keeper' | 'lair'; blocked?: string; /** docs/18 #28 */ lv?: number; danger?: 'warn' | 'deadly' } | null;
  /** Landing party ashore. */
  /** `feature`: what the boats went for (its id: the landing's film by it); `name`: the same in words for the bar. */
  landing: { island: string; feature: string; name?: string; until: number; started: number } | null;
  discoveredCount: number;
  /** What the captain knows about each visited market, and how old that knowledge is. */
  intel: { portId: string; t: number; top: [GoodId, number][]; dear?: GoodId[]; cheap?: GoodId[]; heard?: boolean }[];
  /** docs/16 #12: the merchants' runs she carries. */
  runs?: TradeRunView[];
  /** docs/16 #14: the whispers she has paid for (where they point, how sure, how old). */
  hearsay?: HearsayView[];
  /** docs/16 #15: her carpenters' pace at sea and what all the mending would take. */
  seaRepair?: SeaRepairView;
  /** Last known positions of notable ships (ghosts, hunters, notorious captains). */
  sightings: { name: string; kind: string; x: number; y: number; t: number }[];
  stats: { sunk: number; boarded: number; tradeProfit: number; distance: number };
  protectedUntil: number; // newbie / respawn protection (world time)
  insured: boolean;
  policy: InsuranceTier | null;
  /** Active status effects on your ship, so prediction and the HUD use the same stats as the server. */
  effects: { id: string; until: number; mods?: StatMods; flags?: Flag[] }[];
  forwards: ForwardView[];
  bank: number;
  loan: { owed: number; due: number; defaulted: boolean } | null;
  pvp: PvpView;
}

/** The port card (server/src/game/portinfo.ts; owner, 2026-10-30): a harbour seen from afar — its market as far as
 *  she knows it, its services, the time till its prices change. */
/** A hub port's «Переход» (owner, 2026-10-30, server ferry.ts): the other hubs with the straight distance and the
 *  price, the seconds of her cooldown left, and why she cannot go now (null: she can, silver permitting). */
export interface FerryView {
  /** `locked`: a hub she has not discovered yet (never visited, under her fog): greyed, no passage. */
  /** `price`: hers (the flag's ×2, the quest's ×0.25); `base`: the plain price; `quest`: the hub nearest an active
   *  quest's goal («скидка за задание», forum post 49). */
  /** `closed`: the hub's harbour would not take her — why (the server's words; forum post 71): marked, no passage. */
  routes: { to: string; km: number; price: number; base?: number; quest?: boolean; locked?: boolean; closed?: string }[];
  left: number;
  why: string | null;
  /** She flies the pirate flag: every price ×2. */
  pirate?: boolean;
}

export interface PortInfoView {
  portId: string;
  /** A hub port's «Переход» (owner, 2026-10-30). */
  ferry?: FerryView;
  /** Where the prices come from: `live` she lies here; `seen` her last visit (or a letter); `none` never seen. */
  source: 'live' | 'seen' | 'none';
  /** The exact prices known (in port, or Market Sense); else only how dear each good stood (`level`). */
  exact: boolean;
  /** Seconds since the prices were seen (`seen`). */
  ageSec?: number;
  /** Seen in an earlier price period: the prices have changed since. */
  stale?: boolean;
  goods: PortInfoGood[];
  /** Seconds till the ports' prices change (0: the periods do not run). */
  priceLeft: number;
  /** The tavern's hands for hire now. */
  crew: number;
  /** The level (⚓) of the waters it stands in. */
  level: number;
  /** The hulls its yard builds for her. */
  hulls: string[];
  auction: boolean;
  exchange: boolean;
}
export interface PortInfoGood {
  good: GoodId;
  /** −1 the port makes it (sells), +1 it eats it (buys), 0 a plain trade. */
  side: -1 | 0 | 1;
  buy?: number;
  sell?: number;
  stock?: number;
  /** Against the last price period, −1..1. */
  trend?: number;
  /** How dear it stood when seen: −1 cheap, 0 its usual, +1 dear. */
  level?: -1 | 0 | 1;
  legal: boolean;
}

export interface MarketRow {
  good: GoodId;
  buy: number; // price the player pays
  sell: number; // price the player receives
  stock: number;
  trend: number; // -1..1 recent price movement
  legal: boolean;
  /** A famine here: the ship's provisions handed over to the town at this price each (owner, 2026-11-17, forum 101). */
  relief?: number;
}

export interface OfficerView {
  id: string;
  name: string;
  role: OfficerRole;
  level: number;
  traits: TraitId[];
  loyalty: number;
  wound: 'light' | 'heavy' | null;
  away: boolean;
  orderReady: number;
  unique?: string;
  warned: boolean;
      /** Her past, a request, a love (docs/12 P10 #11). */
      fate?: { memory?:{kind:RequestKind;kept:boolean}[];story?:string;past: number; request: { kind: RequestKind; port?: string; island?: number; n?: number; until: number } | null; love: { port: string; name: string } | null };
}

export interface CompanyView {
  /** The fighting men as stacks (docs/17 H1), the strongest first, and the stacks her class carries. */
  army: ArmyStack[];
  armySlots: number;
  pools: Record<Profession, number>;
  skill: number;
  loyalty: number;
  share: number;
  expectedShare: number;
  officers: OfficerView[];
  slots: number;
  traits: TraitId[];
  unrest: string;
  wagesPerHour: number;
  paydayIn?:number;
  owed: number;
  memorial: { name: string; role: OfficerRole; t: number; cause: string }[];
  mutiny: { ringleader: string; mutineers: number; payCost: number; left: number } | null;
  /** The trades' practice points, by trade (docs/16 #18). */
  practice?: Record<Profession, number>;
  /** The wounded below (docs/16 #19): how many, the surgeons and medicine aboard, a minute's healing and dying. */
  wounded?: { n: number; surgeons: number; medicine: number; healPerMin: number; diePerMin: number };
  /** The men's mood on deck (docs/16 #17): grumbling, singing, or neither; the shanty's lift lasts to (world time). */
  mood?: 'grumble' | 'shanty' | null;
  shantyUntil?: number;
}

export interface TavernView {
  /** The bard sings of the season's legends. */
  shanty: string | null;
  /** Dead Man's Dice: the open tables, the week's best, Davy's table at midnight in the Abyss (docs/12 P10 #4). */
  dice?: { tables: { id: number; host: string; stake: number; seats: number }[]; week: { name: string; wins: number }[]; davy: boolean };
  /** The map board (docs/12 P10 #7). */
  maps?: MapBoardView[];
  /** The pet seller's two today (docs/12 P10 #3). */
  pets?: { pet: PetId; price: number }[];
  stars: number;
  stock: Partial<Record<Profession, number>>;
  costs: Record<Profession, number>;
  officers: { id: string; name: string; role: OfficerRole; level: number; traits: TraitId[]; price: number; loyalty: number; unique?: string; story?: string; rep?: number; taken: boolean }[];
  pressGang: boolean;
  dregs: boolean;
  /** «Ваши люди на берегу» (forum post 72): her men waiting in this port after a hull was traded in, signed on again
   *  free while there is room, until its time is up (wall ms). */
  ashore?: { n: number; until: number };
}

export interface PortView {
  // Salvage King, this arrival only. A sale is already settled, never claimable.
  towReceipts?: { name: string; result: 'sold' | 'no_yard' | 'too_far'; silver?: number }[];
  basket?:boolean;
  protectedGoods?:Partial<Record<GoodId,number>>;
  volumes?:Partial<Record<GoodId,number>>;
  portId: string;
  market: MarketRow[];
  ammoPrices: Record<AmmoId, number>;
  crewAvailable: number;
  crewHireCost: number;
  tavern: TavernView;
  escorts: { classId: ShipClassId; price: number; upkeep: number; available: boolean }[];
  questOffers: { id: string; name: string; kind: QuestKind; mentor: string; summary: string; steps: string[]; blocked: string | null; silver: number; xp: number; path?: CaptainId; category?: string; portrait?: string; /** the ship level its fight asks for (canon D12) */ ship?: number; /** an arc's chapter, of three */ chapter?: number; /** asked for by the port's news (an epidemic, a blockade…) */ urgent?: boolean;
    /** The pay to choose from (docs/11 P6). */ pays?: QuestPayView;
    /** A group contract: the company it is made for. */ group?: number;
    /** Owner, 2026-10-16: the ⚓ band it is for, and where it first sends her (a port, an island). */
    band?: [number, number]; dest?: { x: number; y: number; port?: string; island?: number };
    /** Owner, 2026-10-18: a voyage past 1.5 km of the port (a delivery, a far sea, a contract of the Admiralty…) — how
     *  far it sends her, in metres; the card says «Дальний рейс · N км». None: done near the port. */
    far?: number;
    /** docs/36: a campaign quest's place — its chapter (1-based), its place in it (0-based) of the chapter's size, its level,
     *  and at a branch the way's label. */
    cmp?: { ch: number; k: number; size: number; gate: number; label?: string } }[];
  captainsHouse: boolean;
  /** The board of the wanted (docs/12 P5). */
  wanted?: WantedPoster[];
  /** The tavern's tips and the clerk's manifest (docs/12 P6). */
  raid?: { tips: TipView[]; clerk: { cost: number; until: number } };
  /** docs/16 #12: the merchants' runs on the board, and the next leg of her chain waiting here. */
  runs?: { offers: TradeRunView[]; next: TradeRunView | null };
  /** docs/16 #13: the trophy auction of a free port. */
  auction?: AuctionView | null;
  /** docs/16 #14: whispers for silver in the tavern. */
  hearsay?: HearsayOfferView[];
  /** docs/16 #15: what her carpenters could do at sea, set against the yard's price. */
  seaRepair?: SeaRepairView;
  /** The sea's heaviest catches (docs/12 P3): the tavern's board. */
  fishRecords?: { fish: FishId; name: string; kg: number }[];
  oathOffer: 'code' | 'marque' | null;
  /** The service of this port's flag (docs/12 P10 #15). */
  service?: ServicePortView;
  /** The Floating Bazaar here (docs/12 P10 #19): the others' stalls, hers, and where hers stands if elsewhere. */
  bazaar?: { stalls: BazaarStallView[]; mine: BazaarStallView | null; elsewhere: { port: string; sold: number } | null };
  yard: { woods: WoodId[]; /** What the port's carvers sell (one or two). */ figureheads: FigureheadId[]; plans: boolean; master: boolean };
  shipyard: {
    tier: number;
    /** Her own ship's and the squadron's together (the one button mends all). */
    repairCost: number;
    /** «Починить сопровождение» (forum 2026-10-30): the ships with her, hurt, and their share of repairCost. */
    escorts?: { cost: number; ships: EscortMendView[] };
    ships: { classId: ShipClassId; price: number; tradeIn: number }[];
    /** `unfit`: what taking out her top level costs (the level is lost; Modular Refit: 0). */
    modules: { module: ModuleId; level: number; cost: number; max: number; excellent: boolean; unfit?: number }[];
    guns: { gun: GunId; cost: number }[];
    mounts: { mount: MountId; cost: number }[];
    /** Raising her a level (canon D12). */
    refit: RefitView;
    /** The chandler's gear today (docs/12 P1). */
    wares: Item[];
    /** Mending all worn gear here. */
    mendCost: number;
  };
  contracts: Contract[];
  rumors: string[];
  sites: ResourceSiteView[];
  warehouse: { goods: Cargo; volume: number; capacity: number; rented: boolean; rent: number };
  materialDiscount: Record<string, { good: GoodId; units: number }>;
  duty: number;
  dealOfDay: GoodId | null;
  /** Seconds till the ports' prices change (priceseason.ts; 0: the periods do not run). */
  priceLeft?: number;
  fence: number | null; // a fence buys contraband here at this share of Fogmouth's price
  licence: { cost: number; until: number } | null;
  charts: { sellable: number; sellValue: number; offers: { region: RegionId; name: string; islands: number; price: number }[] };
  pardonCost: number | null;
  /** Owner, 2026-10-30 (server ferry.ts): a hub port's «Переход» — its routes and her cooldown; absent elsewhere. */
  ferry?: FerryView;
  exchange: { forwards: ForwardView[]; orders: BuyOrderView[] } | null;
  bank: BankView;
  insurance: InsuranceQuote[];
  priceIntel?: { portId: string; name: string; good: GoodId; sell: number; ageSec: number }[];
  /** The goods her quests ask her to bring and she has not aboard (owner, 2026-10-21: «квест на покупку рома»): sold here
   *  or not, the stock, how many fit her hold now, and the nearest harbours that sell it — the market's card for it. */
  questBuys?: { quest: string; name: string; good: GoodId; qty: number; soldHere: boolean; stock: number; fit: number; sellers: BuySeller[] }[];
  /** Forum 143: the legendary ship this harbour's yard builds, while the sea brings what she needs — shown at the
   *  shipyard with its «deliver» (it was only in the Legends window, and found by no one at the yard itself). */
  legend?: LegendaryView;
  /** Owner, 2026-11-23: the Admiralty's warrant she works toward (⚓9, then ⚓10) — warrant.ts. */
  warrant?: WarrantView;
}

/** A ship with her that the port's yard would mend (forum 2026-10-30): her name, her hull now (per cent), the price; `away`
 *  — a guard hired at sea lying off the harbour. */
export interface EscortMendView {
  name: string;
  hull: number;
  cost: number;
  away?: boolean;
}

export interface ShipInfo {
  id: number;
  kind: 'ship';
  name: string;
  classId: ShipClassId;
  faction: FactionId | 'player';
  captainName: string;
  captainId?: CaptainId;
  npcRole?: string;
  isPlayer: boolean;
  level?: number;
  wanted?: number;
  guild?: string; // tag
  /** Under the city flag (docs/24 D1): the city whose colours she flies. */
  city?: FactionId;
  title?: string; // a captain's title (seasons, the Pantheon)
  pennant?: string; // a season pennant colour
  /** Looking for company (docs/16 #31): "goal:lo-hi". */
  lfg?: string;
  /** A captain's look, encoded (docs/12 P10 #12). */
  look?: string;
  /** What she wears that others see (docs/32 §12): her title on its plate, her frame, her flag, her trail —
   *  shared/src/data/cosmetics.ts encodeCos (six small indices, at most 17 characters). */
  cos?: string;
  /** Her level ⚓1–⚓10 (canon D12); absent for monsters and wreck hulks, which stand outside the ladder. */
  shipLevel?: number;
  /** A captain under the pirate flag (forum 46: «фиг поймешь на кого нападаешь, ориентация только по визуалу»): her
   *  level, her ⚓, her army and her armour are not told — the plates, the card and the ring show «?». */
  masked?: boolean;
  /** A strong ship built for a company (group contracts, barons): the gold frame of an elite. */
  elite?: boolean;
  /** A named pirate's id on the roster (docs/12 P5). */
  named?: string;
  /** Her army at a glance (docs/17 H1, HoMM3's "a horde of…"): her hammocks (the snapshot's crew share of them is
   *  her head count) and the kinds of man in her stacks, the strongest first. */
  crewMax?: number;
  units?: UnitId[];
  /** A ship of the broadside table (docs/25 item 12): her hull, armour and «less damage» for the target card's «≈ N
   *  залпов» (shared/src/sim/volleys.ts). */
  hullMax?: number;
  armor?: number;
  inc?: number;
}

export interface LootInfo {
  id: number;
  kind: 'loot';
  value: number;
}

export type EntityInfo = ShipInfo | LootInfo;

/** Snapshot row for a ship: [id, x, y, heading, speed, sail, hullFrac, sailFrac, flags, crewFrac] */
export type ShipRow = [number, number, number, number, number, number, number, number, number, number];
/** Snapshot row for loot: [id, x, y] */
export type LootRow = [number, number, number];

export const SF = {
  SINKING: 1,
  BOARDING: 2,
  HIDDEN: 4,
  MARKED: 8,
  SURRENDERED: 16,
  DOCKED: 32,
  HOSTILE: 64, // hostile to the receiving player
  REPAIRING: 128,
  TANGLED: 256,
  PROTECTED: 512,
  LANTERNS_OUT: 1024,
  SLOWED: 2048,
  FIRE: 4096,
  CURSE_LOW: 8192, // curse stage bit 0
  CURSE_HIGH: 16384, // curse stage bit 1  (stage = LOW + 2·HIGH)
  TETHERED: 32768,
  BLACK_FLAG: 1 << 16, // the pirate flag (docs/24 D1): any captain may come for her, and she for any
  NEUTRAL: 1 << 17, // neutral colours (docs/24 D1): no captain may fire on her or board her, she on none (was the pennant's bit)
  SHAME: 1 << 18, // hunted a minnow: marked for an hour
  DUEL: 1 << 19, // in a duel (with the receiving player, or watched)
  BOUNTY: 1 << 20, // a price on this captain's head
  SUBMERGED: 1 << 21, // under the surface (a diving monster, Abyss Step): nothing can touch her
  GRABBED: 1 << 22, // held by a Kraken's arm
  SWALLOWED: 1 << 23, // inside the Lantern Maw
  GUARDED: 1 << 24, // a merchant under a friend's guns (docs/12 P6)
  NO_BOARD: 1 << 25, // «Абордаж: выкл» (docs/24 C1) where it holds against captains: under neutral colours, out of lawless water (owner, 2026-10-29)
  GREEN_PENNANT: 1 << 26, // a young captain under the Green Pennant: neutral to captains in contested water (docs/24)
  TRUCE: 1 << 27, // a ship of the sea under a white flag: a ceasefire bought from her holds (owner, 2026-10-18)
  IN_BATTLE: 1 << 28, // a captain in a battle (or just out of one): nobody may touch her (owner, 2026-10-22, inbattle.ts)
  VOYAGE: 1 << 29, // on a long passage under ×10 (owner, 2026-10-28, passage.ts): out of everyone's reach, drawn as a ghost
  PRIVATEER: 1 << 30, // «Каперский патент» (owner, 2026-11-02, patent.ts): a privateer under her city's colours
} as const;

/**
 * A treasure map (docs/01 §15): coordinates (a circle), a riddle, a drawing of an island seen from the sea,
 * landmarks and paces, a cursed map that pulls the compass, or fragments of the season's legendary chart.
 */
export interface MapView {
  id: string;
  name: string;
  tier: number;
  kind: 'circle' | 'riddle' | 'drawing' | 'landmark' | 'cursed' | 'fragment' | 'player';
  /** The search circle, where the map draws one (r = −1: it does not). */
  x: number;
  y: number;
  r: number;
  clue?: string;
  /** A drawing: the island's outline (unit-scaled, north up) and the cross on it. */
  shape?: number[];
  cross?: [number, number];
  /** A cursed map: where the needle pulls (radians). */
  bearing?: number;
  /** The appraiser's word, the Brokers' seal. */
  verdict?: 'genuine' | 'forgery';
  sealed?: boolean;
  copy?: boolean;
  /** A legendary fragment: which one, and how many the chart has. */
  piece?: [number, number];
  /** The exact spot (Нефигугум, forum post 34): sent only while her lookouts see it — the scroll on the water within
   *  TM_SIGHT of her (server treasure.ts mapSpot) — or where the circle is drawn down to a point (Legend Seeker, the full
   *  legendary set). Never drawn on the chart or the minimap otherwise: the world shows it, a floating scroll. */
  spot?: [number, number];
  /** The island the treasure lies off: «Клад: <остров>» on the chart. */
  place?: string;
  /** Inside the search circle with the scroll not yet in sight: 1 «тепло», 2 «теплее», 3 «горячо» (TM_HEAT). */
  heat?: 1 | 2 | 3;
}

/** The season (seasons.ts): its theme, your path, the tables, the Pantheon. */
export interface SeasonView {
  season: number;
  theme: string;
  themeText: string;
  endsIn: number;
  level: number;
  xp: number;
  levelXp: number;
  maxLevel: number;
  next: { level: number; reward: string } | null;
  mine: { stat: string; value: number }[];
  tables: { stat: string; rows: { name: string; value: number }[] }[];
  halls: { hall: string; members: { name: string; season: number }[] }[];
  war?: { crown: number; confederacy: number };
  titles: string[];
  title: string | null;
  pennants: string[];
  pennant: string | null;
  nameRights: number;
}

/** A legendary ship of the server (legendary.ts): her commission, her captain, or her wreck. */
export interface LegendaryView {
  id: string;
  name: string;
  base: string;
  boss: string;
  port: string;
  status: 'locked' | 'commission' | 'owned' | 'sunk';
  owner?: string;
  gift: string;
  price: string;
  need: { good: string; have: number; need: number }[];
  leaders: { name: string; value: number }[];
  mine: number;
  canDeliver: boolean;
  wreck?: { x: number; y: number };
}

/** Trade empires and the guild wars for regions (empires.ts). */
export interface EmpireView {
  governors: { region: string; tag: string | null; until: number; streak: number; nodes: number; mine: number }[];
  riots: { port: string; quelled: boolean; failed: boolean }[];
  house: boolean;
  orders: { id: number; from: string; to: string; good: string; qty: number; everyHours: number; escorts: number }[];
  offices: string[];
  lots: { index: number; good: string; region: string; top: number; mine: number }[];
  licences: { good: string; region: string; holder: string; mine: boolean }[];
  empires: { name: string; profit: number }[];
}

/** A captain's legend (legends.ts): trophies, the monsters slain, the chapters of the Abyss, and the book of the sea. */
/** docs/16 #26: a career under a flag. */
export interface CareerView {
  id: CareerId;
  rank: number;
  points: number;
  rep: number;
  deeds: number;
  merit: number;
  /** What the next rank asks (null at the top). */
  next: { points: number; rep: number } | null;
  discount: number;
  yard: boolean;
  gifts: number[];
}

/** docs/16 #29: a title for a feat, won or on the way. */
export interface FeatView {
  id: string;
  value: number;
  need: number;
  done: boolean;
}

/** docs/16 #28: a set of the album. */
export interface SetView {
  id: SetId;
  have: string[];
  items: string[];
  done: boolean;
  silver: number;
  title: string;
}

/** docs/16 #27: the week's challenges and their tables. */
export interface WeeklyView {
  week: number;
  endsIn: number;
  challenges: { kind: WeeklyKind; region: RegionId; mine: number; place: number | null; top: { name: string; value: number }[] }[];
  last: { kind: WeeklyKind; region: RegionId; top: { name: string; value: number }[] }[] | null;
  prizes: number[];
}

export interface RenownView {
  careers: CareerView[];
  feats: FeatView[];
  sets: SetView[];
  weekly: WeeklyView;
  titles: string[];
  title: string | null;
}

/** docs/16 #30: what happened while she was away, and the gift. */
export interface AwayView {
  hours: number;
  isle: { name: string; goods: number; treasury: number; raids: string[] } | null;
  auction: string[];
  letters: { n: number; unread: number; from: string[] };
  world: string[];
  weekly: { kind: WeeklyKind; region: RegionId; place: number | null; value: number; leader: string | null }[];
  lastWeek: { kind: WeeklyKind; region: RegionId; winner: string }[];
  gift: { silver: number; speedups: number; provisions: number } | null;
  /** «Расчёт за время отсутствия» (forum post 45): what her crew ate at sea or drank in port while she was away. */
  upkeep?: AwayCrewOut & { crew: number };
  /** Only the reckoning (away under AWAY_MIN_H: no news of the sea, no gift). */
  brief?: boolean;
}

export interface LegendsView {
  trophies: string[];
  bossKills: { name: string; n: number }[];
  chapters: { title: string; text: string }[];
  shards: number;
  firsts: { boss: string; names: string[]; at: number }[];
  season: SeasonView;
  legendary: LegendaryView[];
}

/** The Abyss as a captain knows it (abyss.ts). */
export interface AbyssView {
  inside: boolean;
  pressure: number;
  skew: number; // radians the stars lie by
  phantoms: [number, number][];
  lights: { x: number; y: number; name: string }[];
  deadWinds: { x: number; y: number; r: number }[];
  eye: { x: number; y: number };
  shards: number;
  chapters: { title: string; text: string }[];
  cleared: boolean;
}

/** PvE locations (expeditions.ts): sunken cities (bell buoys) and ship graveyards (a wall of wrecks with gates). */
export interface PveSiteView {
  id: string;
  kind: 'city' | 'graveyard';
  name: string;
  x: number;
  y: number;
  r: number;
  wall?: number;
  gates?: { a: number; open: boolean }[];
  captain?: boolean;
  tide: string;
}

export interface DiveRoomView {
  k: string; // room kind, or '?' where the bell has not been
  d: number; // door bits: 1 N, 2 E, 4 S, 8 W
  done: boolean;
}

/** The diving bell in a sunken city. */
export interface DiveView {
  site: string;
  w: number;
  h: number;
  rooms: DiveRoomView[];
  pos: number;
  air: number;
  airMax: number;
  divers: number;
  keys: number;
  /** What the divers have brought up so far (goods by the unit). */
  haul: Cargo;
  silver: number;
  waveIn: number;
  endsIn: number;
  tide: string;
  log: string[];
  leader: boolean;
}

/** A world event (events.ts): the Armada, a blockade, the Storm of the Century, a new island, a fever. */
export interface WorldEventView {
  id: number;
  kind: 'armada' | 'blockade' | 'storm_century' | 'new_island' | 'epidemic' | 'glory' | HappeningKind
    /** A great one come ashore on an island for a while (shorebosses.ts): any captain may land against it. */
    | 'boss_ashore'
    /** A zone boss at sea (zonebosses.ts, docs/21): her name, and the time till she leaves into the fog. */
    | 'zone_boss'
    /** docs/19 E16: the Choir's invasion where it comes (`stage` its wave «n/w», `by` its ships afloat), and a region
     *  under the black tide (`sectors` its squares, to darken on the chart). */
    | 'invasion' | 'black_tide';
  title: string;
  region: RegionId;
  port?: string;
  x: number;
  y: number;
  durationSec?: number; // total wall-clock duration when both endpoints are known
  endsIn: number; // seconds
  by?: string;
  stage?: string;
  quarantine?: boolean;
  sectors?: number[];
}

/** A world boss fight as its neighbours see it (sent once a second within range; bosses.ts). */
export interface BossZone {
  k: 'whirl' | 'ring' | 'eye' | 'ink' | 'lure' | 'telegraph' | 'maze' | 'song' | 'bile'
    /** The six of 2026-10-03 (bosses10.ts): ash that fires guns' own powder, burning water, a tolling bell spire and
     *  the sanctuary of a silenced one, the true Changeling's wake (shown only to those near enough to see it), the
     *  reach of its dazzling colours. */
    | 'ash' | 'burn' | 'spire' | 'sanctuary' | 'wake' | 'gaze';
  x: number;
  y: number;
  r: number;
}

export interface BossView {
  id: number;
  kind: string;
  name: string;
  phase: number;
  phaseName: string;
  hp: number;
  hpMax: number;
  x: number;
  y: number;
  hint: string;
  endsIn: number;
  parts: { id: number; label: string; hp: number; hpMax: number }[];
  zones: BossZone[];
  you: { share: number; grabbed: boolean; swallowed: number };
  /** The fight's hulls with no decks to grapple (a creature's body and limbs, its phantoms): the client offers no
   *  boarding at them, as the server would refuse it (QA, 2026-10-04) — save the axes of one grabbed. */
  noBoard?: number[];
}

export interface SelfRow {
  x: number;
  y: number;
  h: number;
  spd: number;
  sail: number;
  rud: number;
  sailT: number;
  hull: number;
  hullMax: number;
  sails: number;
  sailsMax: number;
  rudderHp: number;
  crew: number;
  crewMax: number;
  morale: number;
  reload: { port: number; starboard: number; bow: number; stern: number; mount: number }; // 0..1 readiness
  ammoSel: AmmoId;
  ammo: AmmoStock;
  flags: number;
  combat: boolean;
  /** Another ship's fire on her within a few seconds (ShipEntity.underFire): the only fight her orders wait on — her own
   *  shots and a beast's bites are none (owner, 2026-10-07). `combat` is her fight as before (20 s after any shot). */
  underFire?: boolean;
  water: number; // 0..1 of flood capacity
  leaks: number;
  station: Station;
  /** Ultimate charge 0..100 (docs/02 §0.3). */
  resolve: number;
  /** The Drowned Captain's Dread 0..100 (docs/02 §7.5); 0 for everyone else. */
  dread: number;
  /** Crew sanity 0..100 (docs/01 §13.3). */
  sanity: number;
}

export type GameEvent =
  | { k: 'volley'; ship: number; side: Side | ChaserEnd; ammo: AmmoId; balls: [number, number, number, number, number][]; spd?: number; perfect?: true } // [x, y, heading, dist, delayMs]; spd = muzzle velocity multiplier; perfect = a held broadside released in its window
  | { k: 'hit'; x: number; y: number; ship: number; dmg: number; ammo: AmmoId; crit?: string; evaded?: true; capped?: true; blocked?: true }
  | { k: 'dash'; ship: number; x: number; y: number; h: number }
  /** Men of her stacks killed by a broadside, a fire, a hole (docs/17 H1): the "−N" rising over her. */
  | { k: 'men'; ship: number; x: number; y: number; n: number }
  | { k: 'splash'; x: number; y: number }
  | { k: 'sunk'; ship: number; x: number; y: number; name: string }
  | { k: 'board_start'; a: number; b: number }
  | { k: 'board_end'; a: number; b: number; winner: number }
  /** A round of a deck fight: the tactics of the attacker (a) and the defender (b), and the dead on each side. */
  | { k: 'board_round'; a: number; b: number; x: number; y: number; ta: BoardTactic; tb: BoardTactic; ka: number; kb: number }
  | { k: 'ability'; ship: number; id: string; x?: number; y?: number }
  /** docs/32 §12: an emote over her ship for EMOTE_SHOW_S seconds. */
  | { k: 'emote'; ship: number; e: string }
  /** A captain's ability at work on a ship (docs/25 items 13–41): the hull it took (dmg), the men, the hull mended (heal)
   *  over her; or a combo's cue over the caster (combo: the combo's first ability). */
  | { k: 'skill'; ship: number; id: string; x: number; y: number; dmg?: number; men?: number; heal?: number; combo?: true }
  | { k: 'tether'; a: number; b: number; until: number }
  /** The grapples thrown at 100 m (owner 2026-10-30): `a` hauls `b` alongside until `until` (world s), then the battle. */
  | { k: 'grapple'; a: number; b: number; until: number }
  | { k: 'lance'; x: number; y: number; x2: number; y2: number }
  | { k: 'fx'; fx: 'deep_call' | 'maw' | 'barrage' | 'mortar' | 'mortar_launch' | 'harpoon_miss' | 'smoke' | 'war_cry' | 'explosion' | 'star_fix' | 'ram' | 'hot_barrels' | 'broken_mast' | 'crossfire' | 'breach' | 'between_worlds' | 'maw_warn' | 'undertow' | 'drowned_hands'
    | 'white_water' | 'boss_roar' | 'lightning' | 'ink' | 'bile' | 'swallow' | 'spit' | 'song' | 'ice' | 'claws' | 'coil' | 'rise' | 'axes' | 'dig' | 'plankton' | 'spout' | 'rocket' | 'firework' | 'struck'
    /** A lair's gun fires (docs/16 #7): from x,y toward dir, the ball falling r metres off — a hit when `hit`. */
    | 'lair_gun'
    /** A hull strikes a coast, a rock or a solid thing (owner, 2026-10-08): `r` her knots into it, `ship` hers. */
    | 'strike'; x: number; y: number; r?: number; dir?: number; hit?: boolean; ship?: number }
  | { k: 'discover'; islandId: number; name: string; region: RegionId; quiet?: boolean }
  | { k: 'region'; region: RegionId; safety: string };

/** A struck ship of the sea: the two choices (owner, 2026-10-18; shared/src/data/outcome.ts). */
export type SurrenderFate = 'sink' | 'release';

/** A ship that struck her colours to a captain (docs/16 #3), as the choice card shows her. */
export interface SurrenderOffer {
  id: number;
  name: string;
  classId: ShipClassId;
  faction: FactionId | 'player';
  role: string | null;
  captain: string;
  /** Silver her people pay to have her back. */
  ransom: number;
  /** Units in her hold and the silver in her purse. */
  cargo: number;
  gold: number;
  /** A prize crew's size and what a prize court pays; null when she cannot be taken. */
  prize: { crew: number; value: number } | null;
  /** A berth free for her as a trophy (docs/16 #5). */
  trophy: boolean;
  /** How close the captain must come to take the surrender (metres). */
  range: number;
  /** The two choices' numbers (owner, 2026-10-18). */
  outcome?: OutcomeNums;
  /** When she will think better of it (server time). */
  until: number;
}

/** «Атаковать» (docs/23 item 33): fight her with the guns, or run in for the grapples. */
export type PursuitMode = 'guns' | 'board';
/** Why the helmsman gave the wheel back. */
export type PursuitStop = 'off' | 'manual' | 'board' | 'struck' | 'sunk' | 'lost' | 'slipped' | 'hurt';

/** The window before a risky boarding (docs/23 items 49–52): her chance by the battle engine played out `sims` times,
 *  what a loss costs (as Game.boardingLost takes it) and what a win over a senior brings. */
export interface BoardRisk {
  target: number;
  name: string;
  /** Share of the simulated battles won, 0..1. */
  chance: number;
  sims: number;
  myLevel: number;
  theirLevel: number;
  /** Silver worth of her hold, all of it the victors' on a loss. */
  cargo: number;
  /** The share of her chest a loss costs. */
  silver: number;
  /** Men she would lose, on average over the battles lost. */
  men: number;
  /** Experience for the prize, × (docs/26 xpGap, by her captain's level: nothing for a grey one, more for a senior). */
  xpMul: number;
  /** The window shows (below the threshold of chance, or a mark two levels up). */
  risky: boolean;
}

export interface BoardingResult {
  targetName: string;
  targetClass: ShipClassId;
  cargo: Cargo; // what survived and is available to take
  destroyed: Cargo; // what was destroyed during the fight
  gold: number;
  ammo: AmmoStock;
  crewLost: number;
  enemyCrewLost: number;
  ransom: number;
  holdFree: number;
  npc: boolean;
  /** Men needed to sail her home as a prize and what a prize court would pay, when she can be taken. */
  prize: { crew: number; value: number } | null;
  captive: boolean; // Ransom: her captain can be taken prisoner
  /** Prisoners who would sign on (up to 30% of her surviving crew). */
  recruits: number;
  /** The beaten who came over to her already as the fight ended (owner, 2026-10-08), by the kind they serve as. */
  joined?: { u: UnitId; n: number }[];
  noQuarter: boolean; // No Quarter: she sinks within the minute whatever you choose
  /** She struck her colours (docs/16 #3) rather than being carried by boarding. */
  struck?: boolean;
  /** A berth is free to keep her as a trophy (docs/16 #5). */
  trophy?: boolean;
  /** A ship of the sea: the two choices' numbers (owner, 2026-10-18: no ransom, prize or trophy for her any more). */
  outcome?: OutcomeNums;
  /** How the deck fight went: rounds fought, won and lost, the captains' duel. */
  report?: { rounds: number; won: number; lost: number; duel: 'won' | 'lost' | null; moves: number; /** fought turn by turn (docs/16 P4): won/lost count stacks broken */ tac?: boolean };
}

/** One side of a deck fight as its captain sees it. */
export interface BoardSideView {
  name: string;
  captain: CaptainId | null;
  crew: number;
  crewStart: number;
  morale: number;
  momentum: number;
}

/** The captains' duel: an exchange's blade sweeps from `opens` to `closes` (server time); a strike nearest the
 *  sweet spot (0..1 along the sweep) lands best. Scores 0..1 per exchange. */
export interface BoardDuelView {
  by: 'you' | 'foe';
  state: 'offered' | 'running' | 'done';
  answerBy: number;
  exchange: number;
  opens: number;
  closes: number;
  sweet: number;
  struck: boolean;
  you: number[];
  foe: number[];
  winner: 'you' | 'foe' | null;
}

/** A deck fight in progress (Boarding 2.0), for one of its captains. */
export interface BoardFightView {
  attacker: boolean;
  round: number;
  maxRounds: number;
  /** Server time the round resolves (the choice closes). */
  ends: number;
  choice: BoardTactic | null;
  you: BoardSideView;
  foe: BoardSideView;
  last: { you: BoardTactic; foe: BoardTactic; edge: 1 | 0 | -1; killed: number; lost: number } | null;
  /** What happened beyond the tactics, newest last: a code the client words, whose side did it, a number. */
  log: { code: string; you: boolean; n?: number }[];
  duel: BoardDuelView | null;
  canDuel: boolean;
  canCut: boolean;
}

/** An order in the turn-based boarding battle: the active stack moves, strikes (from a chosen hex, else the nearest),
 *  shoots, waits, defends or gives its officer's word; the captain gives one of his orders; auto-battle; quick combat;
 *  strike the colours. */
export type TacAction =
  | { a: 'move'; to: number }
  | { a: 'attack'; target: number; from?: number }
  | { a: 'shoot'; target: number }
  | { a: 'wait' }
  | { a: 'defend' }
  | { a: 'order' }
  | { a: 'spell'; id: TacSpellId; target?: number }
  | { a: 'auto'; on: boolean }
  | { a: 'quick' }
  | { a: 'surrender' }
  /** Pay the other side off (docs/17 H1, HoMM3's surrender): the fight ends, your ship and her men are your own. */
  | { a: 'ransom' }
  /** Her path's innate move, and her ultimate (docs/18 items 1, 5): once a battle each, pointed at a stack or not. */
  | { a: 'innate'; target?: number }
  | { a: 'ult'; target?: number }
  /** A film opened the fight on her screen (QA, 2026-10-04: films must not cost her the turn): the clock waits as long,
   *  once a battle for each side, at most TAC_FILM_HOLD. */
  | { a: 'film'; ms: number }
  /** «Ускорить ×2» (docs/23 item 60): the sea's side and the auto-battle take half their breath over a turn. */
  | { a: 'pace'; fast: boolean }
  /** Owner, 2026-10-16 (HoMM3's tactics phase): before round one, set her stack `s` on `hex` of her own deployment
   *  columns (one of hers there takes her place); «Готово» — her stacks are set. */
  | { a: 'deploy'; s: number; hex: number }
  | { a: 'ready' }
  /** Owner, 2026-10-18 (shared/src/data/creatureskills.ts): the active stack's own ability, once a battle — pointed at a
   *  stack (`target`), a hex (`hex`) or nothing, as its kind says. */
  | { a: 'skill'; target?: number; hex?: number };

/** A stack on the field. `hex` its place; `count` men with `hp` left on the foremost; `ret` may still strike back
 *  this round. */
export interface TacStackView {
  id: number;
  side: 0 | 1;
  kind: TacKind;
  /** The kind of man (docs/17 H1) and his specials. */
  unit: UnitId;
  sp: UnitSpecial[];
  /** A captain's Mark Target lies on her. */
  marked?: boolean;
  count: number;
  start: number;
  hp: number;
  hpMax: number;
  hex: number;
  atk: number;
  def: number;
  dmg: [number, number];
  speed: number;
  init: number;
  shots: number;
  shotsMax: number;
  ret: boolean;
  defending: boolean;
  waited: boolean;
  /** The officer who leads the party: his post and name, his face, his order and whether it is still to give. */
  officer?: { role: OfficerRole; name: string; unique?: string; order: TacOrderId; ready: boolean };
  /** docs/18: her shooters blinded; she acts again this round; her blows draw no answer; braced. */
  blind?: boolean;
  again?: boolean;
  noRet?: boolean;
  braced?: boolean;
  /** docs/18 II: poisoned (its bites to come); in the surf (a diver under the waves). */
  poisoned?: boolean;
  wet?: boolean;
  /** The common pages after docs/18: spellbound by the Siren Song (her turns lost till a blow wakes her); maddened by
   *  the Fog Madness (she strikes her own). */
  still?: boolean;
  mad?: boolean;
  /** The way she faces (owner, 2026-10-08; shared/src/data/tactical.ts hexDir): 0 east … 3 west. A blow into her side
   *  or from behind lands harder. */
  face: number;
  /** docs/25 item 56: the share of the captains' orders she shrugs off (a legend, a titan, a great one). */
  resist?: number;
  /** docs/25 item 64: the allied captain whose stack she is (TacView.allies' slot); absent: her side's own captain's. */
  own?: number;
  /** Owner, 2026-10-10 («чини атаку всем»): what her side lays on her blows, her shots and what she takes beyond her
   *  men's dice and Attack against Defense (server/src/game/tacbattle.ts stackBonus: her ship's boarding power and gear,
   *  the ladder between the ships, her captain's skills, artifacts and armour), in percent; absent when all are 0. */
  bonus?: { melee: number; shot: number; taken: number };
  /** Owner, 2026-10-18 (shared/src/data/creatureskills.ts): her kind's ability and whether it is still hers to give
   *  (`ready`); `skip` the turns she will lose (a fear, a stun); `held` the abilities' holds on her now (for her card and
   *  the field's marks). */
  skill?: { id: SkillId; ready: boolean };
  skip?: number;
  held?: SkillId[];
  heldRounds?:Partial<Record<SkillId,number>>;
  /** docs/17 H5, shown since 2026-10-10: her side's backs to the rail — her blows and shots this much harder (percent,
   *  in `bonus` too) while her side has less of its strength left on deck than the other's. */
  backs?: number;
}

/** What a blow or a shot of the captain's active stack would do (owner, 2026-10-08, as HoMM3 shows it under the
 *  sword): on foe `t`, struck from the hex `from` (or shot), the harm with the dice at their lowest and highest, the
 *  men it would fell, the men of hers the answer would fell (none: no answer), and how it comes in — 1 into a side,
 *  2 from behind. Luck aside: `luck` the chance in percent that it does twice. */
export interface TacPreview {
  t: number;
  from?: number;
  shot?: boolean;
  fl: 0 | 1 | 2;
  dmg: [number, number];
  kills: [number, number];
  ret?: [number, number];
  luck?: number;
  /** The harm of a lucky blow (TAC_LUCK_ALONE: twice the blow struck straight on — into a side or from behind less
   *  than twice what the preview's `dmg` shows), when she has luck. */
  lucky?: [number, number];
  /** She strikes twice (the second after the answer); she sweeps every foe about her (none answers); a shot past the
   *  long range (half its harm, as shown). */
  twice?: boolean;
  sweep?: boolean;
  far?: boolean;
  /** docs/25 item 62: the mast, a barrel, crates or a gun stand between (the shot's harm as shown, cut). */
  cov?: boolean;
  /** Owner, 2026-10-10: her Attack against the other's Defense (+5% a point to +100%, −2.5% a point to −50%), percent —
   *  what the two stack cards make of the blow before anything else. */
  ad?: number;
}

/** A captain on the side panel. */
export interface TacHeroView {
  name: string;
  ship: string;
  /** Her hull's class (the deck painted for it); none ashore. */
  hull?: string;
  captain: CaptainId | null;
  morale: number;
  luck: number;
  /** Each order and the round it is ready; its will (docs/17 H2) when her captain is a hero. */
  spells: { id: TacSpellId; ready: number; cost?: number; res?: 'stam' | 'will'; scroll?: number }[];
  /** The hero's primaries and will (docs/17 H2). */
  prim?: { atk: number; def: number; pow: number; will: number };
  mana?: number;
  manaMax?: number;
  /** docs/18: her path, her level, her stamina, her innate move and ultimate ('ready', 'used', 'locked' below level
   *  20), the face she shows (a named captain's own), and her spells' resource and scrolls. */
  path?: CaptainId | null;
  level?: number;
  stam?: number;
  stamMax?: number;
  innate?: 'ready' | 'used';
  ult?: 'ready' | 'used' | 'locked';
  /** docs/25 item 55: the round her ultimate may be given from (2; 1 against an army half as large again). */
  ultFrom?: number;
  face?: string;
  /** Has given an order this round (or cannot: `hush`). */
  cast: boolean;
  /** Her signals lost in the enemy's fog this round (docs/23 item 93: the book's cards said nothing of why). */
  hush?: boolean;
  auto: boolean;
  /** «Ускорить ×2» asked (docs/23 item 60). */
  fast?: boolean;
  /** Men on deck, and as the grapples bit. */
  men: number;
  menStart: number;
}

/** One thing that happened, for the feed and the field's marks. */
export type TacProc = 'twice' | 'noret' | 'all' | 'sweep' | 'bind' | 'chill' | 'poison';
export interface TacEvent {
  /** Its number in the battle (the client marks each once). */
  i: number;
  k: 'move' | 'hit' | 'shot' | 'ret' | 'die' | 'wait' | 'defend' | 'morale' | 'fear' | 'luck' | 'spell' | 'order' | 'round' | 'timeout' | 'burn'
    /** docs/18: a path's innate move and ultimate (id: the path), a stack acting again. */
    | 'innate' | 'ult' | 'again'
    /** docs/18 II: the poison in a stack bites again; a creature grows back. */
    | 'poison' | 'regen'
    /** A great one ashore does its own (shorebosses.ts, 2026-10-03): `id` the move, `s` the great one, `on` whom it fell on. */
    | 'boss'
    /** docs/19 E5, a citadel's siege: `id` 'gun' (the ship's broadside before the assault) or 'catapult' — a stone on
     *  the wall line's `hex`, `dmg` 1 if it found it, `n` what it has left; 'tower' — the tower on `n` shoots her stack
     *  `t` (on `hex`). */
    | 'siege'
    /** docs/25 item 52: `side` held the other's quarterdeck flag (on `hex`) the rounds it takes, and took the ship. */
    | 'flag'
    /** docs/25 item 64: an allied captain (`n` her slot) came aboard side `side` with her stacks `on`. */
    | 'join'
    /** Owner, 2026-10-18: a stack `s` gives its ability `id` (creatureskills.ts) — at `t` (on `hex`), the stacks it fell
     *  on `on`, those who shrugged it off `res`; its harm and heals come after it as hits and regens with id 'sk'. */
    | 'skill';
  side: 0 | 1;
  s?: number;
  t?: number;
  dmg?: number;
  kills?: number;
  hex?: number;
  id?: string;
  n?: number;
  /** docs/18: the page was read from a scroll; the stacks a move laid itself on (for the marks over them). */
  via?: 'scroll';
  on?: number[];
  /** Owner, 2026-10-15 («плюшки … показывать их эффектами»): what the blow carried beyond its harm — her second blow
   *  ('twice'), a blow none answers by an ability ('noret'), the answer of one who answers every blow ('all'), a sweep's
   *  ('sweep'), a bite that binds, chills or poisons. */
  fx?: TacProc[];
  /** A blow into her side (1) or from behind (2), owner 2026-10-08. */
  fl?: 1 | 2;
  /** docs/25 item 56: the stacks that shrugged off what a move would lay on them. */
  res?: number[];
  /** docs/25 item 64: the allied captain (her slot) who gave the order or path move. */
  who?: number;
}

/** docs/25 item 64: a captain on the field of a group's boarding — each side's own at slot 0, her allies 1–2 — her side
 *  and slot (an ally's stacks carry it as `own`), her name, ship, path, level and face, her chess clock (seconds as the
 *  turn now running began), whether she plays by herself and has given her order this round, her men on deck and as
 *  she came aboard, the round she came, and whether she is you. */
/** docs/25 item 64: a mate of her group fights a boarding within reach — the ship that grappled (`with`, what she answers
 *  with), her side, who of the group is in it and against whom, the round it is in and the last she may come aboard at,
 *  the stacks of her army (her picks marked) and how many she may bring, and whether she comes at once next time. */
export interface BoardOffer {
  with: number;
  side: 0 | 1;
  mate: string;
  foe: string;
  round: number;
  last: number;
  army: { u: UnitId; n: number }[];
  bring: string[];
  n: number;
  auto: boolean;
}

export interface TacAllyView {
  side: 0 | 1;
  slot: number;
  name: string;
  ship: string;
  captain: CaptainId | null;
  path?: CaptainId;
  level?: number;
  face?: string;
  bank?: number;
  auto: boolean;
  cast: boolean;
  men: number;
  menStart: number;
  joined: number;
  you?: boolean;
}

/** «Свиток автобоя» on her battle screen (TacView.scrolls). */
export interface TacScrolls {
  n: number;
  paid?: boolean;
  freeQuick?: boolean;
}

/** The whole battle as one captain sees it. Side 0 is the boarder, on the left deck. */
export interface TacView {
  you: 0 | 1;
  round: number;
  maxRounds: number;
  cells: string;
  stacks: TacStackView[];
  /** Who is still to act this round, the active stack first; then the next round's first few. */
  order: number[];
  next: number[];
  active: number | null;
  mine: boolean;
  /** The battle's clock the active turn runs out at (seconds; the server's hex-field clock, Game.tacNow: real seconds
   *  even under an admin /speed). */
  ends: number;
  /** The battle's clock as the view was made (owner, 2026-10-15: the 20 s to choose shown as real seconds): the screen
   *  counts `ends` down from it by its own clock, whatever the world's pace. Absent from an old server. */
  now?: number;
  /** For my active stack: where it may step, whom it may strike and whom it may shoot. */
  reach: number[];
  melee: number[];
  shoot: number[];
  /** Owner, 2026-10-15: my active stack has marched this turn and still has her action (a blow from what is left of
   *  her stride, or a defence): `reach` is empty then. */
  moved?: boolean;
  /** For my active stack: what each blow or shot would do (owner, 2026-10-08). */
  pv?: TacPreview[];
  /** Owner, 2026-10-18: for my active stack with her ability ready — the stacks (or, for a leap or a summons, the hexes)
   *  it may be pointed at; empty when it needs no aim; absent when it cannot be given now. */
  skillAim?: number[];
  heroes: [TacHeroView, TacHeroView];
  log: TacEvent[];
  seq: number;
  over: null | { winner: 0 | 1; why: 'rout' | 'struck' | 'rounds' | 'ransom' | 'flag' };
  canCut: boolean;
  /** docs/25 block Г: the battle's level (0: none); a stack's turn in seconds at it (the timer's whole); each side's
   *  chess clock in seconds as the turn now running began (-1: none; `ends` tells when this turn runs out). */
  level?: number;
  turn?: number;
  bank?: [number, number];
  /** docs/25 item 52: the quarterdeck's flags from level 40 — each side's own hex (the other side takes it), the whole
   *  rounds each side has held the other's, and how many it takes. */
  flag?: { hex: [number, number]; held: [number, number]; need: number };
  /** docs/25 item 49: a quick fight offered at once (the foe is clearly the weaker); none at all (a legend, the Abyss
   *  raid, a citadel, the Colosseum, a trial). */
  quickNow?: boolean;
  noQuick?: boolean;
  /** «Свиток автобоя» (owner, 2026-10-11): her account's auto-battle scrolls, whether one is spent on this battle
   *  already (her «Авто» is free again in it), and whether her quick fight here is the free one (the foe clearly the
   *  weaker, docs/25 item 49). Absent: no captain's account behind the view. */
  scrolls?: TacScrolls;
  canStrike: boolean;
  /** QA 2026-10-22: the First Watch's practice fight (it cannot be lost; a turn let run out is played by her crew). */
  lesson?: boolean;
  /** Silver it would cost this captain to pay the other side off (null: not offered). */
  ransom?: number | null;
  /** The reckoning once it is over: the men each side lost by kind, what the captain learnt, the silver paid; ashore
   *  (docs/18 II), what the lair left. */
  result?: { lost: { u: UnitId; n: number }[]; killed: { u: UnitId; n: number }[]; xp: number; paid?: number; loot?: LairLoot;
    /** The beaten who came over to her after a boarding won (owner, 2026-10-08): by the kind they serve as. */
    joined?: { u: UnitId; n: number }[];
    /** docs/25 item 67: a group's boarding — each captain's share of what her side cut down, and what it paid her. */
    shares?: { side: 0 | 1; slot: number; name: string; share: number; xp?: number; silver?: number; you?: boolean }[];
    /** docs/19 E14: a bout of the Colosseum — rated or not, her rating after it and its change. */
    arena?: import('./data/arena.ts').ArenaResult;
    /** Owner, 2026-10-16 («почему»): why it went as it did — each stack's harm dealt and taken and the men it felled, the
     *  men the captains' moves felled, the blow that turned the fight. */
    why?: TacWhy;
    /** Owner, 2026-10-16 («Повтор»): the fight kept to be played again (its id among her last twenty). */
    replay?: string };
  /** docs/18 II: the battle is fought ashore at a lair of the land's creatures (the kind of island it is drawn as). */
  land?: { type: string; lair: string; island: string; level: number };
  /** The hexes a great one ashore will fall on as the next round opens (shorebosses.ts): step off them. */
  warn?: number[];
  /** docs/19 E5: a citadel's siege — the ground it stands on (as `land.type`), each row's wall, gate or tower: stones
   *  left of how many, the catapult's stones a round, the citadel's name. */
  siege?: { type: string; hp: number[]; max: number[]; cat: number; name?: string };
  /** docs/19 E14: a bout of the Colosseum on its sand (a practice bout against a legend of the sea, or rated). */
  arena?: { practice: boolean; rated: boolean };
  /** docs/25 item 64: you are an allied captain on your side (your slot: your stacks carry it as `own`; `heroes[you]`
   *  is your own captain); the allied captains on the field; those who come aboard as the next round opens. */
  slot?: number;
  allies?: TacAllyView[];
  coming?: { side: 0 | 1; name: string; path?: CaptainId }[];
  /** Owner, 2026-10-16 (HoMM3's tactics phase): the stacks being set before round one — till when, the hexes of her
   *  own columns, whether she (and the other side) has said «Готово»; `hidden`: the other captain sets hers unseen. */
  deploy?: { ends: number; zone: number[]; ready: boolean; foeReady: boolean; hidden?: boolean };
  /** Owner, 2026-10-16: a fight played again («Повтор»): no hand on it. */
  replay?: boolean;
  /** Owner, 2026-10-18 (shared/src/data/tacprops.ts): a boarding's decks — the picture of each thing standing on them
   *  and the clutter on open hexes (`a` under `prop.`); the gangplanks' pictures, each run's first hex. */
  props?: { h: number; a: string }[];
  planks?: { h: number; a: string }[];
}

/** Owner, 2026-10-16 («почему»): the reckoning's short why. `moves`: men each side's captains' moves felled (by side);
 *  `turn`: the blow (or move) that took the most men's hit points off in one — its round, side, kind and stacks' kinds. */
export interface TacWhy {
  stacks: { id: number; side: 0 | 1; unit: UnitId; start: number; left: number; dealt: number; taken: number; kills: number }[];
  moves: [number, number];
  turn?: { round: number; side: 0 | 1; k: string; id?: string; s?: UnitId; t?: UnitId; kills: number; dmg: number };
}

/** Owner, 2026-10-16 («Повтор»): a fight kept to be played again — the field as it opened (`base`, the view of the side
 *  she fought on, its end's reckoning in it) and each step after: the new events, the stacks as they stood (id, hex,
 *  men, the foremost's hit points, shots, the way she faces), the round and the active stack. */
export interface TacReplayFrame {
  log: TacEvent[];
  st: [number, number, number, number, number, number][];
  round: number;
  active: number | null;
  over?: TacView['over'];
}
export interface TacReplayList {
  list: { id: string; at: number; vs: string; won: boolean; pvp: boolean; rounds?: number }[];
}

/** Why a safe exit was called off or refused (forum 45). */
export type ExitWhy = 'action' | 'fire' | 'fight' | 'cancel';

/** One active effect on her ship or captain for the HUD's row by her portrait (forum 45, client fxrow.ts): the boosts
 *  her account holds (wall ms; 0 none) — the XP elixir, the fair wind, the harvest — and her ferry's cooldown. */
export interface BoostsView {
  xp: number;
  wind: number;
  prod: number;
  ferry: number;
}

export type ServerMsg =
  | {t:'deal_receipt';port:string;good:GoodId;qty:number;gross:number;fees:number;net:number;basis:number}
  | {t:'basket_quote';port:string;id:string;rows:BasketLine[]}
  | {t:'basket_paid';port:string;id:string;rows:BasketLine[]}
  | {t:'wreck_receipt';groupPickup?:boolean;cargo:string[];gross:number;net:number;converted:number;items:number}
  /** What a port offers the hero: its guild of orders, its artifact merchant (docs/17 H2). */
  | { t: 'hero_port'; view: HeroPortView | null }
  /** A job offered (docs/11 P6) by an island's people on the beach, or shared by a groupmate (`from`): the captain
   *  may take it or leave it. */
  /** docs/36: the campaign's next quest has come (a toast and a short card), or its fork's two ways to choose. */
  /** A parcel or a letter of a job handed over at the spot: its scene's card (shared/src/data/paintart.ts DROP_CARD). */
  | { t: 'handin'; art: 'hamlet' | 'cove' | 'waystation' }
  | { t: 'campaign_new'; id: string; name: string; ch: number; k: number; size: number; text: string; choice?: { id: string; name: string; label: string; text: string }[] }
  /** A passage taken (campaign.ts campaignPassage): where to, the chapter, and the quest whose next step she faces. */
  | { t: 'passage'; to: string; ch: number; quest: string | null }
  | { t: 'quest_offer'; offer: PortView['questOffers'][number]; island?: number; from?: string }
  /** A quest done: its name and all it paid (docs/11 P6). */
  | { t: 'quest_done'; name: string; silver: number; xp: number; /** done within the speed window */ fast?: boolean; /** groupmates in company (each a tenth more) */ company?: number; rep?: { faction: FactionId; n: number }; extra?: 'map' | 'supplies';
      /** fine shot put aboard, when the pay was taken partly in it */ stores?: { heavy: number; incendiary: number };
      /** a veteran groupmate in company who guided it (a tenth more experience) */ mentor?: string;
      /** docs/36: a campaign quest's completion line, and its place (the chapter, the quest in it of its size, the campaign's
       *  quests done of all) */ line?: string; campaign?: { ch: number; k: number; size: number; at: number; total: number } }
  | { t: 'welcome'; v: number; token: string; accountId: number; name: string; hasCaptain: boolean; worldSize: number; time: number }
  | { t: 'renamed'; ok: boolean; name?: string; error?: string } // forum post 66: the answer to 'rename'
  | { t: 'init'; self: PrivateState; ports: PortPublic[]; currents: CurrentData[]; whirlpools: WhirlpoolData[]; discovered: number[]; time: number; entityId: number; sectors?: SectorData[] }
  /** `warn`: a storm front that will cross her course (docs/16 #10) — which, in how many seconds, from which bearing. */
  | { t: 'fronts'; list: FrontData[]; forecast: boolean; warn?: FrontWarn | null }
  | { t: 'lairchest'; view: LairChestView }
  | { t: 'chunk'; key: number; islands: IslandData[]; reefs?: ReefData[]; marks?: SeaMarkData[]; /** docs/35 */ ways?: WayData[] }
  | { t: 'snap'; tick: number; time: number; ack: number; you: SelfRow | null; ships: ShipRow[]; loot: LootRow[]; wind: [number, number]; weather: WeatherKind; region: RegionId; fog: number; /** world time per real second, when an admin has changed it */ k?: number }
  | { t: 'info'; list: EntityInfo[] }
  | { t: 'boss'; list: BossView[] }
  | { t: 'events'; list: WorldEventView[] }
  /** Tasks of the sea (docs/11 P6): the pirate nests about the map, with this captain's tally at each. */
  | { t: 'tasks'; list: TaskView[] }
  | { t: 'sights'; list: SightView[] }
  | { t: 'shoals'; list: ShoalView[] }
  | { t: 'hunt'; view: HuntView | null }
  | { t: 'carcasses'; list: CarcassView[] }
  | { t: 'wanted'; view: WantedView }
  | { t: 'appraisal'; view: AppraisalView }
  | { t: 'raid'; view: RaidView }
  | { t: 'estate'; view: EstateView }
  | { t: 'base'; view: BaseView | null }
  | { t: 'isleMove'; view: IsleMoveView }
  | { t: 'caravans'; list: CaravanView[]; slots: number }
  | { t: 'tattoos'; view: TattooView }
  | { t: 'companion'; view: CompanionView | null }
  | { t: 'pets'; list: PetView[] }
  | { t: 'petsown'; view: PetsOwnView }
  | { t: 'dice'; view: DiceView | null }
  | { t: 'regatta'; view: RegattaView }
  | { t: 'wonders'; view: WondersView }
  | { t: 'omen'; id: OmenId }
  | { t: 'dutchman'; view: DutchmanView }
  | { t: 'hall'; view: HallView | null }
  | { t: 'storm'; view: StormView | null }
  | { t: 'descent'; view: DescentView | null }
  | { t: 'holiday'; view: HolidayView }
  | { t: 'bazaar'; shadows: BazaarShadow[] }
  | { t: 'choice'; view: { quest: string; items: Item[] } | null }
  | { t: 'trophy_hall'; view: { owner: string; flag: number; skull: number; fish: number } }
  | { t: 'fishfight'; view: FishFightView | null }
  /** A net (or a lamp) out: the haul to play; `null` when judged (with what came up) or lost. */
  | { t: 'nethaul'; view: NetHaulView | null; got?: { fish: FishId; n: number; hits: number } }
  | { t: 'encounter'; view: EncounterView | null }
  | { t: 'minigame'; view: MinigameView | null }
  /** Batch E of docs/16: the walk across an island; what the lighthouses, lookouts, banks and her caches show; a map
   *  offered to her by a captain alongside. */
  | { t: 'trek'; view: TrekView | null }
  | { t: 'isles'; view: IslesView }
  | { t: 'mapoffer'; offer: MapOfferView | null }
  | { t: 'encounter_result'; id: number; def: EncounterId; outcome: string; vars: { n?: number; silver?: number; good?: GoodId; item?: Item; cloth?: number; planks?: number; goods?: Partial<Record<GoodId, number>> } }
  | { t: 'legends'; view: LegendsView }
  | { t: 'renown'; view: RenownView }
  | { t: 'away'; view: AwayView }
  | { t: 'onboarding'; view: OnboardingView }
  /** A moment of the First Watch: a step done or skipped, a contextual hint, a goal met, the edge of safe waters. */
  | { t: 'onb'; kind: 'stage' | 'skip' | 'hint' | 'goal' | 'edge' | 'unlock' | 'lesson'; id: string }
  | { t: 'empire'; view: EmpireView }
  | { t: 'pve_sites'; list: PveSiteView[] }
  | { t: 'dive'; view: DiveView | null }
  | { t: 'gone'; ids: number[] }
  | { t: 'ev'; list: GameEvent[] }
  | { t: 'self'; self: PrivateState }
  | { t: 'self_patch'; patch: Partial<PrivateState> } // only the fields that changed
  | { t: 'port'; view: PortView | null }
  | { t: 'portInfo'; view: PortInfoView }
  | { t: 'boarding'; result: BoardingResult | null }
  /** A ship has struck her colours to you (docs/16 #3): the choice card, or null when the offer is gone. */
  | { t: 'surrender_offer'; offer: SurrenderOffer | null }
  | { t: 'ceasefire'; view: CeasefireView | null } // owner, 2026-10-18: the talk with the ships attacking her
  | { t: 'seahire'; view: HireView } // owner, 2026-10-25: her hired guards (the HUD's chip, the map)
  | { t: 'seahire_offer'; offer: HireOffer | null } // ...and the hiring card
  | { t: 'board_fight'; view: BoardFightView | null }
  | { t: 'board_tac'; view: TacView | null }
  /** Owner, 2026-10-16 («Повтор»): a fight played again — its opening view and its steps; or her last twenty. */
  | { t: 'tac_replay'; base?: TacView; frames?: TacReplayFrame[]; list?: TacReplayList['list']; error?: string }
  | { t: 'mutiny'; ringleader: string; mutineers: number; payCost: number; timeout: number }
  /** The service's word: a reprimand or the letter revoked (forum post 112) — the herald's banner; the letter and the log line come by their own ways. */
  | { t: 'service_word'; title: string; sub: string }
  | { t: 'sunk_self'; lost: { cargoValue: number; crew: number; repairFee: number }; respawnPort: string; towed?: boolean; /** her own scuttling (owner 2026-10-20) */ scuttled?: boolean; /** a boarding lost (owner, 2026-10-05): who took her and the silver they had */ boarded?: { by: string; silver: number; repelled?: boolean } }
  | { t: 'toast'; msg: string; kind: 'info' | 'good' | 'bad' | 'xp' | 'gold';
    /** World news with a place (forum 2026-11-07): the chat's «События» tab sails her there on a tap — a point, or a
     *  goal's route key (`boss`, `zb:<region>`, `inv`) for one that moves. */
    ev?: { x?: number; y?: number; goal?: string } }
  /** «Хроника» (forum post 40): the whole chronicle (`full`, asked for once) or a line just written (`again`: the last
   *  line counted once more — it replaces the client's last). */
  | { t: 'chron'; entries: LogEntry[]; full?: boolean; again?: boolean }
  /** A purchase refused, its one real reason and numbers (owner, 2026-10-21; shared/src/data/buyfail.ts); `msg` the toast's words. */
  | { t: 'buyfail'; fail: BuyFail; msg: string }
  /** A hull researched (docs/20): the yard's film and word. */
  | { t: 'researched'; classId: ShipClassId }
  /** A film for a moment the server sees (docs/20: the companions' films); shown once, as every film. */
  | { t: 'film'; id: string }
  /** The crew speaks (docs/16 #16–17): an officer's line on an event (his name, role, portrait), or the men's grumble or
   *  shanty (`who` null); `i` the line of the table, `x` the event's name (a sea, a ship, a beast). */
  | { t: 'crew_say'; who: { name: string; role: OfficerRole; unique?: string } | null; ev: TalkEvent | 'grumble' | 'shanty'; i: number; x?: string }
  /** A chat line (docs/28): see ChatLineView. */
  | ({ t: 'chat' } & ChatLineView)
  /** docs/28: the chat's history on coming aboard (the channels' last lines and the private conversations), or one
   *  conversation's whole (`peer`). */
  | { t: 'chat_hist'; lines: ChatLineView[]; dms: ChatThreadView[]; peer?: string; /** the server's wall clock (ms): the chat's window is counted by it, not the device's */ now?: number }
  /** The list of friends, and the names of the captains one does not hear. */
  | { t: 'friends'; list: FriendView[]; ignored?: string[] }
  | { t: 'who'; list: WhoView[]; total: number }
  | { t: 'inspect'; view: InspectView }
  | { t: 'party'; group: PartyView | null; invites: { id: number; from: string; ask?: boolean }[];
      /** Captains looking for a group (docs/11 P6), and this captain's own posting */ lfg?: LfgEntry[]; lfgMine?: string | null; lfgGoal?: LfgMine | null;
      /** Captains hailing her to trade (party.ts barterHails): the Company screen's «Торговать» answers them. */ hails?: string[] }
  /** docs/16 #35: a groupmate's signal flag. */
  | { t: 'signal'; from: string; kind: SignalKind; x: number; y: number; intent?:'wait'|'retreat' }
  /** docs/16 #36: the helmsman has the wheel for a mark, or has given it back and why. */
  /** Owner, 2026-10-22 (server allstop.ts): an action of hers, a battle or a card stopped her — the phone brings its sail
   *  control down to nothing and lets go of the helm stick; she sails on only by her own hand. */
  | { t: 'allstop'; why: string }
  /** Owner, 2026-10-28 (server passage.ts): a long passage under ×10 begins (`on`) — her way `v` (m/s), the run's end
   *  (`x`, `y`), the way left along the route at its start (`left`, m) and the stretch she sails as ever at its end
   *  (`tail`, m) — or ends, and why. */
  | { t: 'voyage'; on: boolean; v?: number; x?: number; y?: number; left?: number; tail?: number; why?: VoyageEnd; /** a ferry's trip between hub ports (owner, 2026-10-30, server ferry.ts): its destination port */ ferry?: string }
  | { t: 'autosail'; on: boolean; x?: number; y?: number; sail?: number; why?: AutosailStop;
      /** The planned way round the land (owner, 2026-10-18: «всегда должно быть показано направление линией и путь»): her
       *  place when it was planned, its turns, the end; whole metres. Sent again on every new plan. */ path?: [number, number][] }
  /** Route: the place the server chose for a goal (`on`), or the run's end and why. */
  | { t: 'route'; key: string; on: boolean; view?: RouteView; why?: 'done' | 'off' | 'none' }
  /** «Атаковать» (docs/23 item 33): the helmsman pursues her mark, or has given the wheel back and why. */
  | { t: 'pursuit'; on: boolean; target?: number; mode?: PursuitMode; why?: PursuitStop; roam?: number }
  /** The odds of a boarding asked before the grapples fly (docs/23 item 49): the window «Скорее всего, вы проиграете». */
  | { t: 'board_risk'; risk: BoardRisk }
  /** «Пересесть» or a new hull (forum 2026-10-30): `men` of her army will not fit the hull — asked, then sent `again` with
   *  `force` (they are paid off ashore). */
  | { t: 'berth_ask'; men: number; again: Extract<ClientMsg, { t: 'berth'; action: 'swap' | 'sell' }> | Extract<ClientMsg, { t: 'shipyard'; action: 'buy_ship' }>; /** Where they go (forum post 72: nobody is paid off): aboard the ship she leaves at the berth (her name), or ashore in this port for `days`. */ stay?: string; ashore?: { port: string; days: number }; /** The new hull's hammocks. */ room?: number }
  /** docs/25 item 64: a mate of her group boards (or is boarded) within reach: she may come aboard (null: no longer). */
  | { t: 'board_offer'; offer: BoardOffer | null }
  /** The chance for the target line (docs/23 item 49). */
  | { t: 'board_odds'; id: number; chance: number; risky: boolean }
  /** docs/16 #32: the sea's goals of the week. */
  | { t: 'wgoals'; list: WorldGoalView[] }
  | { t: 'barter'; view: BarterView | null }
  | { t: 'mail'; letters: LetterView[]; unread: number }
  | { t: 'market'; view: MarketView }
  | { t: 'duel'; view: DuelView | null }
  | { t: 'holdings'; mine: HoldingView[]; here: IslandOffer | null; region: IslandOffer[]; sieges: SiegeView[] }
  | { t: 'guild'; guild: GuildView | null; invites: { id: number; name: string; tag: string; by: string }[];
      /** For a captain with no guild: the guilds recruiting (docs/11 P6). */ recruiting?: RecruitView[] }
  | { t: 'bounties'; list: BountyView[] }
  | { t: 'marks'; list: { name: string; x: number; y: number }[] }
  | { t: 'err'; msg: string }
  /** docs/17 H3: the week, the dwellings, the mines. */
  | H3ServerMsg
  | CitServerMsg
  /** docs/17 H4: the adventure map, its card, the Grail's puzzle. */
  | H4ServerMsg
  /** docs/18 III: the zones of one level, the turtle islands, the supply routes. */
  | IsleServerMsg
  /** The fog of war and her scouts (owner, 2026-10-17). */
  | FogServerMsg
  | LairServerMsg
  | DriftServerMsg
  /** docs/19 D5: the sea's small things. */
  | FindServerMsg
  /** seaux (2026-10-11): her own wreckage in sight (48 h each once taken) and her castaways. */
  | { t: 'wrecks'; list: WreckView[] }
  /** owner 2026-10-20: the jury rig's progress, stranded, the scuttle's wait (null: nothing of it). */
  | { t: 'adrift'; v: AdriftView | null }
  | { t: 'castaways'; list: CastawayView[] }
  /** «Услуга контрабандиста» (forum post 92): a harbour shut to her for her patent or her standing — the boat offered. */
  | { t: 'smuggler'; offer: import('./data/smuggler.ts').SmuggleOffer }
  /** docs/19 D7: the creatures roaming the sea. */
  | RoamServerMsg
  /** The premium shop (owner, 2026-10-03): its view, and her account's doubloons. */
  | PremiumServerMsg
  | PassServerMsg
  | GuideServerMsg
  | CosServerMsg
  | PvpRankServerMsg
  | PowerServerMsg
  /** docs/35: the waystation's window, her fallen and their price. */
  | WayServerMsg
  /** docs/40: the dealer's table and the green water's events. */
  | BlightServerMsg
  /** The marks she has worked (no more today) and the one her boats are at now (world seconds). */
  | { t: 'seamarks'; done: number[]; busy: { id: number; until: number; total: number } | null }
  | { t: 'pong'; c: number; s: number }
  /** «Выход» (forum 45): her safe exit's moment (world time; 0: none or called off, `why` why), or `done`: she has
   *  left the sea — the «Вы вышли» screen, no reconnecting. */
  | { t: 'exit'; until: number; done?: boolean; why?: ExitWhy };

// ------------------------------------------------------------------ groups, barter, letters, the market

export const GROUP_MAX = 8;

/** A posting on the board of those looking for company (docs/11 P6, docs/16 #31). */
export interface LfgEntry {
  name: string;
  level: number;
  captain: CaptainId;
  region: RegionId;
  note: string;
  mins: number;
  goal?: LfgGoal;
  lo?: number;
  hi?: number;
  /** Where she is (to 250 m), and how many already sail with her. */
  x?: number;
  y?: number;
  size?: number;
  /** Whether the viewer is within the levels asked. */
  fits?: boolean;
}

export interface LfgMine {
  goal: LfgGoal;
  lo: number;
  hi: number;
}

/** docs/16 #32: one of the sea's goals of the week, as a captain sees it. */
export interface WorldGoalView {
  id: number;
  kind: WorldGoalKind;
  target: number;
  progress: number;
  port: string | null;
  mine: number;
  /** A hand's least share for the reward. */
  min: number;
  hands: number;
  done: boolean;
  endsIn: number;
  leaders: { name: string; n: number }[];
}

/** docs/16 #34: the guild's shipyard on its leader's island. */
export interface GuildYardView {
  island: string | null;
  x: number;
  y: number;
  leader: string;
  yardLevel: number;
  /** Why no project may run now (no island of the leader's, no shipyard on it). */
  why: string | null;
  project: {
    kind: GuildProject;
    goods: { good: GoodId; need: number; have: number }[];
    silver: { need: number; have: number };
    pct: number;
    hands: { name: string; units: number; builder: boolean }[];
    mine: number;
  } | null;
  done: { kind: GuildProject; at: number }[];
  canStart: boolean;
  /** Lying off the leader's island: her hold may give. */
  near: boolean;
  hold: { good: GoodId; n: number }[];
}

export interface PartyMember {
  accountId: number;
  name: string;
  level: number;
  captain: CaptainId;
  online: boolean;
  docked: string | null;
  x: number;
  y: number;
  hull: number; // 0..1
  inConvoy: boolean; // within signal distance of the leader while the convoy flies
}

export interface PartyView {
  orders?:boolean;
  drill?:{id:string;a:number;b:number;stage:'offer'|'play'|'end';round:number;hp:[number,number];until:number;ready:number[];last?:[string,string];winner?:number};
  crossings?:{a:number;b:number;thanks?:number}[];
  mark?:{by:number;x:number;y:number;until:number};
  poll?:{id:string;until:number;votes:Record<number,boolean>};
  id: number;
  leader: number;
  convoy: boolean;
  members: PartyMember[];
}

/** A job's pay to choose from (docs/11 P6): all silver (with standing `rep` with `faction`), silver and fine
 *  shot, or silver and the port's favour (where the job has a port). */
export interface QuestPayView {
  rep?: number;
  faction?: FactionId;
  stores: { silver: number; heavy: number; incendiary: number };
  favour?: { silver: number; rep: number };
}

/** The yard's page on a refit (canon D12): her level and her class's height, the next level's price, the yard at work. */
export interface RefitView {
  level: number;
  max: number;
  next: { to: number; silver: number; goods: { good: GoodId; qty: number; have: number; where?: string }[]; sec: number; captain: number; hearts?: { qty: number; have: number }; gift?: boolean } | null;
  /** The yard at work on her: to what level, seconds left, in which port. */
  busy: { to: number; left: number; port: string } | null;
  /** Why it cannot be ordered here and now. */
  blocked: string | null;
}

/** A shoal as a captain sees it (docs/12 P3): the birds over it; what swims in it once they read the water. */
/** A fleet order under a letter of marque (docs/12 P10 #15): what, where, how far along, by when (game seconds). */
export interface ServiceOrderView {
  kind: OrderKind;
  text: string;
  n: number;
  need: number;
  until: number;
  port: string;
  x: number;
  y: number;
  marks?: [number, number][];
  target?: number | null;
}

export interface ServiceView {
  id: ServiceId;
  rank: number;
  merit: number;
  order: ServiceOrderView | null;
}

/** A port's office of its flag's service: whether she may enlist, her pay, the quartermaster's stores. */
export interface ServicePortView {
  offer: ServiceId | null;
  blocked: string | null;
  pay: number;
  payReady: boolean;
  wares: { item: Item; price: number; sold: boolean }[];
}

// ---- docs/28, the chat
/** A chat line. `ch`: none for the world, `whisper` a private one (to this captain, or with `to` her own words to
 *  another, echoed back), `sys` the sea's news. Who speaks: `face` her captain (a portrait id), `fac` her flag when
 *  sworn, `lv` her level, `g` her guild's tag. `id` is the server's (for dedupe), `at` its time (epoch ms). */
export interface ChatLineView {
  from: string;
  text: string;
  ch?: 'local' | 'group' | 'guild' | 'whisper' | 'sys';
  to?: string;
  card?: SagaCard;
  /** docs/32 §12: an emote sent (its id: the line shows its picture), and her avatar frame's id. */
  emo?: string;
  fr?: string;
  face?: string;
  fac?: 'free' | 'crown';
  lv?: number;
  g?: string;
  id?: string;
  at?: number;
}
/** A private conversation: the other captain (as last seen), the lines not yet read, the last lines. */
export interface ChatThreadView {
  peer: string;
  face?: string;
  lv?: number;
  unread: number;
  lines: ChatLineView[];
}
// ---- (docs/28 ends)

/** A chapter of a captain's saga shared in the chat (docs/12 P10 #20): her name, the chapter, her flag. */
export interface SagaCard {
  name: string;
  entry: SagaEntry;
  flag: number | null;
}

/** A stall of the Floating Bazaar (docs/12 P10 #19). */
export interface BazaarStallView {
  owner: number;
  name: string;
  ship: string;
  classId: ShipClassId;
  goods: { good: GoodId; qty: number; price: number }[];
  items: { item: Item; price: number }[];
  sold: number;
  daysLeft: number;
}

/** A stall's shadow ship at a port's anchorage, as the sea near sees it. */
export interface BazaarShadow {
  owner: number;
  port: string;
  name: string;
  ship: string;
  classId: ShipClassId;
  look: string | null;
}

/** The sea's holiday (docs/12 P10 #18): the one on (or the next), the tournament's top five, her points, kegs near. */
export interface HolidayView {
  id: HolidayId | null;
  next: HolidayId | null;
  nextIn: number;
  endsIn: number;
  board: { name: string; pts: number }[];
  mine: number;
  kegs: [number, number][];
}

/** The Descent into the Abyss (docs/12 P10 #17): the week's Stair, her descent (if she is going down), the board. */
export interface DescentView {
  gate: { x: number; y: number; region: RegionId; r: number };
  run: {
    tier: number;
    phase: 'fight' | 'choice' | 'breath';
    hosts: HostId[];
    current: CurrentId;
    dark: DarkId;
    boons: BoonId[];
    /** The three offered between tiers (to the leader). */
    offers: BoonId[] | null;
    leader: boolean;
    /** Seconds left in this phase. */
    left: number;
    enemies: number;
    members: string[];
    glory: number;
    ripDir: number;
  } | null;
  week: { names: string[]; depth: number; glory: number }[];
}

/** The heart of the Storm of the Century as a captain in its region sees it (docs/12 P10 #14). */
export interface StormView {
  x: number;
  y: number;
  /** Lightning within this; the charge gathered within `core`. */
  r: number;
  core: number;
  charge: number;
  need: number;
  /** Seconds till the sky makes another heart (0: it is there). */
  rest: number;
  /** Hearts she has; caught in this storm, and the most one storm gives. */
  hearts: number;
  caught: number;
  max: number;
}

/** A captain's tattoos (docs/12 P9). */
export interface TattooView {
  owned: string[];
  pending: string[];
  active: (string | null)[];
  slots: number;
}

/** A caravan as its owner sees it (docs/12 P8). */
export interface CaravanView {
  id: string;
  name: string;
  task: CaravanTask;
  skipper: string;
  ships: ShipClassId[];
  escorts: number;
  level: number;
  from: string;
  to: string;
  progress: number;
  /** Seconds to home. */
  eta: number;
  x: number;
  y: number;
  path: [number, number][];
  cargo: { good: GoodId; n: number }[];
  /** Seconds left to come to her rescue, while pirates are on her. */
  attack: number | null;
  log: string[];
  repeat: boolean;
  insured: boolean;
  onAttack: OnAttack;
}

/** An outpost as its owner (or a would-be robber) sees it (docs/12 P7). */
export interface OutpostView {
  accounting?:{made?:Partial<Record<GoodId,number>>;lost?:Partial<Record<GoodId,number>>};
  id: string;
  kind: OutpostKind;
  island: number;
  name: string;
  region: RegionId;
  x: number;
  y: number;
  level: number;
  good: GoodId;
  rate: number;
  store: number;
  cap: number;
  /** Seconds until the store is full (0: full). */
  fullIn: number;
  claimUntil: number;
  workers: 'none' | 'hands';
  residents: number;
  guard: string;
  /** Forum 153: a week's claim renewed costs this (asked before it is paid). */
  renewFee?: number;
  /** Seconds left before raiders ruin it, while a raid is on. */
  raid: number | null;
  mine: boolean;
  owner: string;
  auto: boolean;
}

/** A captain's own island and outposts (docs/12 P7). */
export interface EstateView {
  isle: {
    island: number;
    name: string;
    level: number;
    levelName: string;
    slots: number;
    next: { name: string; silver: number; goods: Partial<Record<GoodId, number>>; power?: number } | null;
    /** docs/29: the town hall's level (the island's level follows it). */
    hall?: number;
    /** The island's power (docs/15 item 5). */
    power?: number;
    residents: { id: number; name: string; prof: string; at: string | null; line: string }[];
    cap: number;
    refugees: number;
    outposts: number;
    trophies: { flag: number; skull: number; fish: number } | null;
    visitors: number;
  } | null;
  outposts: OutpostView[];
  near: OutpostView[];
  homeIn: number;
  buy: { island: number; name: string; price: number } | null;
  /** The terms of claiming the island off the bow (docs/15 item 6), whether or not it may be claimed now. */
  claim: ClaimTermsView | null;
  /** docs/30: other free islands within a few miles she could claim instead, nearest first: their size and the run. */
  freeNear?: { island: number; name: string; size: IslandSize; d: number }[];
  /** Another captain's island off the bow in lawless water, to rob (docs/15 item 6). */
  rob: { island: number; name: string; owner: string; why: string | null; robbing: number | null } | null;
  kinds: OutpostKind[];
  /** Another captain's trophy hall off the bow, to look round. */
  hall: { island: number; owner: string } | null;
}

/** What claiming an island as one's own asks and brings, by its waters (docs/15 item 6). */
export interface ClaimTermsView {
  island: number;
  name: string;
  region: RegionId;
  waters: 'safe' | 'contested' | 'lawless';
  size: IslandSize;
  price: number;
  /** A lease still to run counted off the price. */
  credit: number;
  /** Tax a week for each level of the island (0: none), to the waters' ruling faction. */
  tax: number;
  faction: string;
  /** Pirate raids on a fat store: a chance a day (0: never), their strength against a middling sea's, their ships. */
  raidDay: number;
  raidMul: number;
  raiders: number;
  /** Other captains may land and rob the yard. */
  robbable: boolean;
  /** Moving house: the share of the price given back, and the hours before another is claimed. */
  refund: number;
  cooldownH: number;
  /** What stands in the way now (null: it may be claimed). */
  why: string | null;
  /** docs/29: claiming it is a move off her own island; the fee's doubloons; other captains' islands here. */
  move?: boolean;
  doubloons?: number;
  others?: number;
}

/** docs/29: a move to another island — what it pulls down, what goes with her, and what it costs (the confirm). */
export interface IsleMoveView {
  island: number;
  name: string;
  /** The island she leaves (-1: none — a paid claim after one given up). */
  from: number;
  fromName: string;
  free: boolean;
  silver: number;
  doubloons: number;
  /** Her purse and her account's doubloons now. */
  gold: number;
  balance: number;
  /** Moves made so far, and how many are free. */
  moves: number;
  freeMoves: number;
  lose: { buildings: number; levels: number; town: number; producers: number; jobs: number; hall: number };
  keep: { treasury: number; goods: number; residents: number; ships: number };
  why: string | null;
}

/** One's own island's waters, tax and defence, and a raid under way (docs/15 items 6–7). */
export interface IsleClaimView {
  waters: 'safe' | 'contested' | 'lawless';
  region: RegionId;
  faction: string;
  /** This week's tax, when it falls due (wall ms), and weeks unpaid in a row. */
  tax: number;
  taxAt: number;
  unpaid: number;
  treasury: number;
  /** The island's defence without its owner: its rating, what makes it up, and its odds against a raid now. */
  defence: number;
  batteries: number;
  forts: number;
  ships: number;
  strength: number;
  odds: number;
  /** The yard and store's worth against the mark that draws raiders. */
  worth: number;
  fat: number;
  /** No raid before (wall ms); the share lost today and the day's cap. */
  calmUntil: number;
  lost: number;
  lossCap: number;
  raid: { until: number; x: number; y: number; ships: number; alive: number; strength: number } | null;
  refund: number;
  abandonWhy: string | null;
  /** docs/29: other captains whose own island is this one; the next move's fee (null: free); moves made and free. */
  others?: string[];
  fee?: { silver: number; doubloons: number } | null;
  moves?: number;
  freeMoves?: number;
}

/** What a step of the builders' work costs (docs/15): silver from the purse, goods from the yard, seconds of work. */
export interface BaseCostView {
  silver: number;
  goods: Partial<Record<GoodId, number>>;
  secs: number;
}

/** A plot of one's own island (docs/15 item 1). */
export interface BaseCellView {
  plot: number;
  /** A building (its id), a producer ('p:lumber'), or nothing; while it is first raised, what is being raised. */
  what: string | null;
  level: number;
  condition: number;
  unpaid: boolean;
  /** The builders at work here: to what level, when they started and finish (wall ms), and what finishing now costs. */
  job: IsleJobView | null;
  /** The next level, or null at the greatest; `why` says what stands in the way. */
  up: (BaseCostView & { level: number; why: string | null; /** docs/29: what the tree asks of it. */ needs?: { id: string; level: number; have: number }[] }) | null;
  /** A producer's yield since the last collection; and whether it stands idle (its resource at the yard's cap). */
  fresh: number;
  idle: boolean;
  /** Pulling it down (owner, 2026-10-28): the refund, why not. */
  raze?: RazeView | null;
}

/** One's own island as a base (docs/15 items 1–3). */
export interface BaseView {
  island: number;
  name: string;
  biome: IslandBiome;
  level: number;
  levelName: string;
  size: IslandSize;
  plots: number;
  /** Plots still shut, with the island level that opens each. */
  locked: { plot: number; level: number }[];
  cells: BaseCellView[];
  /** The yard: each resource, its cap and its yield by the hour. */
  store: { good: GoodId; n: number; cap: number; rate: number }[];
  crews: { n: number; busy: number; next: number | null };
  speedups: number;
  tokenSecs: number;
  /** Minutes in her store of the shop's speed-ups (spent with the tokens by «Ускорить»). */
  speedMin: number;
  /** What an empty plot may take, and what stands in the way of each. */
  catalog: (BaseCostView & { what: string; why: string | null; /** docs/29: what the tree asks of it (the hall a building opens at). */ needs?: { id: string; level: number; have: number }[] })[];
  /** docs/29: the town hall's level (the tree's root: the island's level follows it). */
  hall?: number;
  slots: { used: number; total: number };
  /** The server's wall clock (ms) when the view was made, for the timers. */
  now: number;
  /** Lying off the island: the hold pays too. */
  near: boolean;
  /** The island's power (docs/15 item 5): what it is, what the next level asks, and the step up itself. */
  power: { now: number; need: number | null; crew: number; crewHas: boolean };
  levelUp: (BaseCostView & { level: number; treasury: number; power: number; why: string | null }) | null;
  /** The island's shipyard and her own ships (docs/15 item 4). */
  shipyard: OwnYardView;
  /** docs/17 H3: the island's town of the Heroes. */
  town?: TownView;
  /** Its waters, tax and defence, and a raid under way (docs/15 items 6–7). */
  claim: IsleClaimView;
  /** docs/16 #34: the guild's shipyard here, when she leads a guild. */
  guildYard?: GuildYardView | null;
  /** docs/29 §8: what to build next (the planner's first steps) and her speed-ups. */
  plan?: IslePlanView;
}

/** One step the island's planner recommends (docs/29 §8, shared/src/data/isleplan.ts). */
export interface IslePlanStepView {
  /** A tree building ('hall', 'warehouse') or a producer ('p:lumber'). */
  what: string;
  level: number;
  silver: number;
  goods: Partial<Record<GoodId, number>>;
  secs: number;
  why: 'prod' | 'hall' | 'crew' | 'store' | 'gate' | 'army' | 'path' | 'town' | 'guns';
  /** The plot it stands on, or the free plot it would take (null: a town building, or no free plot). */
  plot: number | null;
  /** ready: may start now; lack: resources or silver short; busy: every crew at work; wait: what it asks is still being
   *  built; plot: no free plot; need: the land's resources (the lairs') short. */
  state: 'ready' | 'lack' | 'busy' | 'wait' | 'plot' | 'need';
  lack: { good: GoodId; n: number }[];
  silverLack: number;
  /** The work to speed up first (its job id): what it waits for, or the crew to free soonest. */
  job: number | null;
}

export interface IslePlanView {
  steps: IslePlanStepView[];
  /** Steps left to the whole island at level 10 (docs/38). */
  left: number;
  /** Her speed-ups: the minutes in store (the shop's, the creatures' loot) and the free tokens of TOKEN_SECS each. */
  speed: { min: number; tokens: number; tokenSecs: number };
}

/** One of the captain's own ships (docs/15 item 4). */
export interface OwnShipView {
  id: string;
  role: OwnRole;
  name: [string, string];
  classId: ShipClassId;
  level: number;
  xp: number;
  xpNext: number;
  hull: number;
  state: 'building' | 'home' | 'sea' | 'laid_up' | 'refit';
  /** The shipwrights at work on her. */
  job: (IsleJobView & { kind: 'build' | 'upgrade' | 'repair' }) | null;
  /** The next level at the shipyard (null at her greatest) and what stands in the way. */
  up: (BaseCostView & { level: number; classId: ShipClassId; why: string | null }) | null;
  /** Mending her at the island (null: she is whole). */
  repair: (BaseCostView & { why: string | null }) | null;
  /** Why she may not be taken to sea now (null: she may), or sent home. */
  launchWhy: string | null;
  recallWhy: string | null;
  /** What she lends her captain: hold (m³), sight (share), fish a haul. */
  bonus: { hold: number; sight: number; haul: number };
  /** Catch aboard her, to the island's yard when she comes home. */
  catch: number;
}

export interface OwnYardView {
  /** The shipyard's level (0: none built yet) and the greatest level it builds to. */
  level: number;
  plot: number | null;
  shipMax: number;
  max: number;
  ships: OwnShipView[];
  offers: (BaseCostView & { role: OwnRole; classId: ShipClassId; why: string | null })[];
  /** The squadron: her own ships at sea, hired escorts, and all the berths she has. */
  squadron: { own: number; ownMax: number; hired: number; berths: number };
  busy: boolean;
}

/** What the glass tells of a ship's hold (docs/12 P6). */
export interface AppraisalView {
  id: number;
  value: number;
  fill: number;
  escorts: number;
  crew: number;
  /** From the clerk's manifest: the figure is exact and her port of call known. */
  exact: boolean;
  dest: string | null;
}

/** A tip in the tavern: a merchant who will put out at the hour given. */
/** A merchant house's run (docs/16 #12): buy here, sell there by the deadline, paid more the sooner she comes. */
export interface TradeRunView {
  id: string;
  house: number; // index into RUN_HOUSES
  leg: number; // 1..RUN_LEGS
  good: GoodId;
  qty: number;
  from: string;
  to: string;
  /** Silver a unit the consignee pays at the far end. */
  pay: number;
  /** What a unit costs here now (the market's asking price), for an offer. */
  cost: number;
  /** The most the speed bonus pays. */
  bonus: number;
  window: number;
  /** World time: the full bonus until `early`, nothing after `deadline`. */
  early: number;
  deadline: number;
  dist: number;
}

/** A lot of the trophy auction (docs/16 #13). */
export interface AuctionLotView {
  id: string;
  item: Item;
  seller: string | null; // a captain's name, or null for the house
  mine: boolean;
  bid: number; // standing bid (or the opening price when no one has bid)
  bids: number;
  leader: string | null;
  leading: boolean;
  endsAt: number; // the house's wall clock, ms (only a late bid moves it)
  next: number; // the least she may bid now
  worth: number;
}

export interface AuctionView {
  lots: AuctionLotView[];
  /** Pieces of her own she may put up (not bound, not worn), and how many of hers are on the block. */
  own: number;
  cut: number;
  /** The house's wall clock now (ms), to count the lots down by. */
  wall: number;
}

/** A whisper on offer in the tavern (docs/16 #14): what it is about and how sure the teller is. */
export interface HearsayOfferView {
  id: string;
  kind: HearsayKind;
  reliability: Reliability;
  price: number;
  /** A hint of where: the bearing and the distance from here. */
  bearing: number;
  km: number;
  bought: boolean;
}

/** A whisper she paid for: the mark it puts on her chart. */
export interface HearsayView {
  id: string;
  kind: HearsayKind;
  reliability: Reliability;
  x: number;
  y: number;
  r: number;
  /** A caravan's heading when she was seen (radians, 0 = north) and her speed. */
  heading?: number;
  speed?: number;
  name: string;
  t: number; // world time heard
  expiresAt: number;
}

/** Repairs at sea set against the yard's (docs/16 #15). */
export interface SeaRepairView {
  hullPerMin: number;
  sailsPerMin: number;
  /** Minutes her carpenters would need for all of it, and what they would use. */
  minutes: number;
  planks: number;
  cloth: number;
  havePlanks: number;
  haveCloth: number;
}

export interface TipView {
  id: string;
  good: GoodId;
  cls: ShipClassId;
  level: number;
  from: string;
  to: string;
  departIn: number;
  value: number;
  cost: number;
  bought: boolean;
}

/** The raider's own (docs/12 P6): the Brethren's rank, the tipped merchants at sea, the heat of the seas' lanes. */
export interface RaidView {
  fame: number;
  rank: number;
  next: number;
  honour: number;
  tributes: number;
  convoys: number;
  marks: { id: number; x: number; y: number }[];
  heat: Partial<Record<RegionId, number>>;
  /** The League convoys she knows of (docs/16 #6): heard of as they sailed, seen, or escorted. */
  known: ConvoyView[];
}

/** A League convoy on a captain's chart (docs/16 #6). */
export interface ConvoyView {
  id: number;
  /** Where its lead ship is now. */
  x: number;
  y: number;
  from: string;
  to: string;
  level: number;
  /** Merchantmen still sailing, of how many; its own escorts afloat. */
  hulls: number;
  size: number;
  escorts: number;
  /** Its route from port to port, a few points. */
  route: [number, number][];
  /** In her sight now. */
  seen: boolean;
  /** She sails as its escort, for this pay on arrival. */
  mine: boolean;
  pay: number;
  /** Under a raider's guns in the last half-minute. */
  raided: boolean;
}

/** A poster on the board of the wanted (docs/12 P5). */
export interface WantedPoster {
  id: string;
  name: string;
  ship: string;
  level: number;
  cls: ShipClassId;
  bounty: number;
  portrait: string;
  hue: number;
  baron: boolean;
  trick: string;
  temper: string;
  time: string;
  weather: string;
  /** Sunk, and not yet back under a new flag. */
  down: boolean;
  seen: { region: RegionId; ago: number } | null;
  atSea: boolean;
  informant: number;
  lair: string | null;
}

/** A hunter's own (docs/12 P5): the guild's rank, the informant's word, the wanted in sight, the trail of rogues. */
export interface WantedView {
  points: number;
  rank: number;
  next: number;
  captains: number;
  seas: Partial<Record<RegionId, number>>;
  informed: { id: string; x: number; y: number; sec: number } | null;
  sight: { id: string; x: number; y: number }[];
  rogues: { name: string; x: number; y: number; r: number }[];
  /** Lairs within a few miles: where, how much of the battery stands (0..1), open to a landing. */
  lairs: LairView[];
  /** The named pirates with a grudge against her, and the heads she has taken (docs/12 P10 #1). */
  nemeses: NemesisView[];
  heads: number;
}

/** A pirate lair's fortress as a captain near it sees it (docs/16 #7). */
export interface LairView {
  id: string;
  x: number;
  y: number;
  /** The battery's strength left, 0..1; open to a landing (silenced, the garrison sunk, not yet stormed). */
  hp: number;
  open: boolean;
  /** The island, the named captain it belongs to, the fort's level. */
  name: string;
  captain: string;
  level: number;
  /** Its guns on the shore. */
  guns: [number, number][];
  /** The garrison's ships afloat. */
  garrison: number;
  /** Stormed and empty until it is rebuilt. */
  stormed: boolean;
}

/** What a stormed lair's chest held (docs/16 #7). */
export interface LairChestView {
  island: string;
  captain: string;
  silver: number;
  prisoners: number;
  item: { name: string; rarity: number; base: string } | null;
  map: string | null;
}

/** A captain's orca calf (docs/12 P10 #2). */
export interface CompanionView {
  kind: 'orca';
  name: string;
  level: number;
  xp: number;
  next: number;
  harness: HarnessId | null;
  made: HarnessId[];
}

/** A ship's companions as the sea sees them: the calf's level, the pet on deck. */
export interface PetView {
  ship: number;
  orca?: number;
  deck?: PetId;
  /** A good omen swimming alongside (docs/16 #9). */
  pod?: PodKind;
}

/** The beasts that may run alongside a ship for a while as a good omen (docs/16 #9). */
export type PodKind = 'dolphins' | 'humpback' | 'orcas';

/** The Regatta of Equal Waters as a captain sees it (docs/12 P10 #5). */
export interface RegattaView {
  port: string;
  phase: 'signup' | 'running' | 'done';
  startsIn: number;
  signedUp: boolean;
  buoys: [number, number][];
  /** The buoy she sails for (null: not racing). */
  next: number | null;
  passed: number;
  time: number | null;
  entrants: number;
  records: { name: string; sec: number }[];
}

/** A captain's island as her guest sees it (docs/12 P10 #13). */
export interface HallView {
  island: number;
  name: string;
  owner: string;
  mine: boolean;
  trophies: { flag: number; skull: number; fish: number; heads: number };
  records: { fish: string; kg: number }[];
  people: Record<string, number>;
  tavern: boolean;
  guestbook: { name: string; text: string; at: number }[];
  invited: string[];
  week: { owner: string; island: string; score: number }[];
}

/** The Flying Dutchman's week as a captain sees it (docs/12 P10 #10). */
export interface DutchmanView {
  week: number;
  pages: { i: number; x: number; y: number; island: string; taken: boolean; text: string | null }[];
  battle: { x: number; y: number; island: string } | null;
  winner: string | null;
  nextIn: number | null;
}

/** The Atlas of Sea Wonders (docs/12 P10 #8): what she has found, and the wonders near her to draw. */
export interface WondersView {
  total: number;
  found: { id: string; kind: WonderKind; name: string; region: RegionId; x: number; y: number; first: string | null; canName: boolean }[];
  near: { id: string; kind: WonderKind; x: number; y: number }[];
}

/** A map posted on a port's board (docs/12 P10 #7). */
export interface MapBoardView {
  id: number;
  name: string;
  seller: string;
  price: number;
  mine: boolean;
  riddle: string | null;
  /** A captain's own buried chest (docs/16 #22), and a copy its author sells while keeping her own. */
  chest?: boolean;
  copy?: boolean;
}

/** A table of Dead Man's Dice as one of its captains sees it (docs/12 P10 #4): her own cup, the others' counts. */
export interface DiceView {
  id: number;
  stake: number;
  pot: number;
  phase: 'open' | 'play' | 'done';
  davy: boolean;
  turn: number;
  bid: { q: number; f: number; by: number } | null;
  sec: number;
  seats: { name: string; dice: number; npc: boolean; me: boolean; cup?: number[] }[];
  host: boolean;
  log: string[];
  reveal: { cups: number[][]; face: number; count: number; loser: number } | null;
  winner: number | null;
}

/** The pets a captain has, and the one on deck (docs/12 P10 #3). */
export interface PetsOwnView {
  owned: PetId[];
  deck: PetId | null;
}

/** A nemesis as his captain knows him. */
export interface NemesisView {
  id: string;
  rank: number;
  epithet: string;
  scars: NemesisCause[];
  lost: number;
  fled: number;
  lastAt: number;
}

/** The hunt for one captain (docs/12 P4): the beast on her line, the carcass she flenses, one alongside to flense. */
export interface HuntView {
  line?: { beast: BeastId; level: number; tension: number; stamina: number; spent: boolean; snap: number; slack: number; good: [number, number]; payIn: number; hull: number };
  flense?: { id: number; beast: BeastId; progress: number };
  carcass?: { id: number; beast: BeastId };
}

/** A carcass afloat: its blood in the water while it is fresh or being flensed. */
export interface CarcassView {
  id: number;
  beast: BeastId;
  x: number;
  y: number;
  h: number;
  progress: number;
  blood: boolean;
}

export interface ShoalView {
  id: number;
  x: number;
  y: number;
  r: number;
  /** How much is left of it, 0..1. */
  full: number;
  fish?: FishId;
}

/** A fish on the line: the client plays the same fight from the kind, weight and seed. */
export interface FishFightView {
  id: number;
  fish: FishId;
  kg: number;
  seed: number;
  craft: number;
}

/** A net cast (owner, 2026-09-30): the client plays the floats from the seed; `fish` when the water is read. */
export interface NetHaulView {
  id: number;
  seed: number;
  craft: number;
  method: 'net' | 'lamp';
  fish?: FishId;
}

/** The fishing part of a captain's papers. */
export interface FishingView {
  skill: number;
  xp: number;
  next: number;
  caught: Partial<Record<FishId, { n: number; best: number }>>;
  traps: { id: number; x: number; y: number; placed: number; island: string }[];
  /** The tackle in her slot, if any. */
  method: FishMethod | null;
}

/** A sign on the horizon (docs/12 P2): something is happening there. */
export interface SightView {
  id: number;
  kind: SightKind;
  x: number;
  y: number;
}

/** An island scene or mini-game (2026-09-30), as far as its captain may see it: the words come from the shared data,
 * the dice, the calls and the prices from the server. `result` once it is settled. */
export interface MinigameView {
  id: number;
  def: MinigameId;
  /** The tale's step, or 'play' (and 'counter' at a haggle). */
  step: string;
  /** Riddles and the stars: the questions asked (indices into the pool), how many are answered, each one's option order. */
  q?: number[];
  qi?: number;
  order?: number[][];
  stake?: number;
  /** Liar's dice: her own five, and the keeper's bid [count, face 1..6]. */
  dice?: number[];
  bid?: [number, number];
  /** Memory: the call to repeat (symbol indices). */
  seq?: number[];
  /** Three shells: where the pearl starts and the swaps (0: left-middle, 1: middle-right, 2: left-right). */
  pea?: number;
  swaps?: number[];
  /** Timing: the needle's period (ms) and phase (0..1) for each try, and the tries so far. */
  period?: number[];
  phase?: number[];
  hits?: boolean[];
  /** The haggle: the price asked, and the lot. */
  price?: number;
  item?: Item;
  /** The stakes and purses are smaller: the shores have heard of her. */
  weary?: boolean;
  result?: { outcome: string; win: boolean; vars: MinigameVars };
}

export interface MinigameVars {
  silver?: number;
  lost?: number;
  stake?: number;
  n?: number;
  good?: GoodId;
  item?: Item;
  crew?: number;
  roll?: number[];
  count?: number;
  map?: boolean;
  xp?: number;
}

/** An encounter's card, open: the client draws its words from the shared data. */
export interface EncounterView {
  id: number;
  def: EncounterId;
}

/** A captain on one's list of friends (docs/11 P6): who is at sea, at what level, in which waters or port. */
export interface FriendView {
  name: string;
  online: boolean;
  level?: number;
  captain?: CaptainId;
  region?: RegionId;
  docked?: string | null;
}

export const FRIENDS_MAX = 50;

/** A captain at sea as the "who is at sea" search shows them (docs/11 P6). */
export interface WhoView {
  name: string;
  level: number;
  captain: CaptainId;
  region: RegionId;
  docked: string | null;
  guild?: string;
  grouped: boolean;
}

export const WHO_MAX = 30;

/** A new captain, whom a veteran may take under their wing (the mentor's bonus, docs/11 P6). */
export const FRESH_LEVEL = 9;

/** A captain as another sees them on inspecting (docs/11 P6): no purse, no hold, nothing private. */
export interface InspectView {
  name: string;
  level: number;
  captain: CaptainId;
  /** docs/32 §12: her avatar frame and her title on its plate (ids of shared/src/data/cosmetics.ts). */
  frame?: string;
  cosTitle?: string;
  plate?: string;
  title: string | null;
  guild: { name: string; tag: string } | null;
  ship: { name: string; classId: ShipClassId; level?: number };
  region: RegionId;
  deeds: number;
  seasonLevel: number;
  questsDone: number;
  contracts: number;
  mentored: number;
  rating: number;
  wanted: number;
  /** What they wear, ship and captain (docs/12 P1). */
  gear?: Item[];
  /** «Мощь» (owner, 2026-10-31; shared/src/data/power.ts): her total and parts now, and her place on the power board. */
  power?: import('./data/power.ts').PowerScore & { rank: number | null };
}

export interface BarterSide {
  name: string;
  gold: number;
  cargo: Cargo;
  ready: boolean;
  /** docs/16 #33: gear on the table, and the offer locked. */
  items?: Item[];
  locked?: boolean;
  /** docs/18 #42: tamed creatures on the table. */
  beasts?: { u: UnitId; n: number }[];
}

export interface BarterView {
  me: BarterSide;
  them: BarterSide;
  atSea: boolean;
  /** At sea the goods cross on boats: seconds left once both are ready. */
  transfer: number;
  /** docs/16 #33: the table's revision (any change raises it), the distance between the ships and the reach. */
  rev?: number;
  dist?: number;
  range?: number;
}

export interface LetterView {
  id: number;
  from: string;
  subject: string;
  body: string;
  gold: number;
  goods: { good: GoodId; qty: number; port: string } | null;
  /** Men enclosed and not yet taken (owner, 2026-10-28: the gift's musketeers; `gift`: a stack never refilled). */
  units?: { u: UnitId; n: number; gift?: 1 };
  /** Gear enclosed (forum 140: found while the locker was full), taken in port as far as the locker has room. */
  items?: Item[];
  sentAt: number; // epoch ms
  read: boolean;
  taken: boolean;
}

export interface ListingView {
  id: number;
  kind: 'sell' | 'buy' | 'auction';
  seller: string;
  mine: boolean;
  good: GoodId;
  qty: number;
  price: number; // per unit; for an auction the current bid for the whole lot (or the reserve)
  buyout: number; // auction: whole lot, 0 = none
  bidder: string | null;
  endsAt: number; // epoch ms
}

export interface MarketView {
  port: string;
  auction: boolean; // this port holds the trophy auction
  listFee: number; // fraction of the value, not returned
  saleTax: number; // fraction of proceeds
  listings: ListingView[];
}

// ------------------------------------------------------------------ guilds

export type GuildRank = 'admiral' | 'vice' | 'commodore' | 'captain' | 'bosun' | 'sailor' | 'cabin_boy';

export interface RouteNodeView {
  island: number;
  name: string;
  region: RegionId;
  x: number;
  y: number;
  holder: string | null;
  ours: boolean;
  toll: number;
  progress: number; // % of the hold we have toward taking it
}

export interface GuildView {
  meets?:{at:number;kind:'trade'|'explore'|'hunt'}[];
  harbour?:{target:number;total:number;mine:number};
  id: number;
  name: string;
  tag: string;
  rank: GuildRank;
  treasury: number;
  tax: number;
  members: { account: number; name: string; rank: GuildRank; online: boolean }[];
  offices: { port: string; until: number; store: Cargo }[];
  here: string | null; // the office in this port
  contracts: { id: number; good: GoodId; qty: number; port: string; reward: number; by: string }[];
  fleet: { id: number; name: string; classId: ShipClassId; hull: number; port: string; lentTo: string | null; giver: string }[];
  flagship: string | null;
  torn: boolean;
  alliance: string[];
  pacts: string[];
  offers: { kind: 'alliance' | 'pact'; from: string }[];
  wars: { with: string; tag: string; active: boolean; opensAt: number; minEnd: number; ours: number; theirs: number; terms: { fromUs: boolean; tribute: number } | null }[];
  nodes: RouteNodeView[];
  /** The guild's order of the week (docs/11 P6). */
  weekly: { kind: GuildGoalKind; target: number; progress: number; mine: number; done: boolean; endsIn: number };
  islands: { island: number; name: string; base: number }[];
  log: { t: number; text: string }[];
  /** The guild finder (docs/11 P6): the recruiting note, and (for commodores and up) the requests to join. */
  recruit?: string | null;
  /** The guild's word of the day (docs/11 P6). */
  motd?: string;
  /** docs/16 #34: the guild's shipyard on the leader's island. */
  yard?: GuildYardView | null;
  requests?: { account: number; name: string; level: number; note: string; online: boolean }[];
}

/** A recruiting guild as a captain with no guild sees it (docs/11 P6). */
export interface RecruitView {
  id: number;
  name: string;
  tag: string;
  members: number;
  note: string;
  applied: boolean;
}

// ------------------------------------------------------------------ islands and holdings

export interface HoldingView {
  accounting?:{made?:Partial<Record<GoodId,number>>;lost?:Partial<Record<GoodId,number>>};usedVolume?:number;medicine?:{workers:number;work:number;full:boolean;left:number|null};
  island: number;
  name: string;
  region: RegionId;
  x: number;
  y: number;
  size: IslandSize;
  slots: number;
  owner: string;
  mine: boolean;
  until: number; // epoch ms
  autoRenew: boolean;
  treasury: number;
  store: Cargo;
  storeCap: number; // m³
  buildings: { id: BuildingId; condition: number; unpaid: boolean }[];
  upkeep: number; // silver a day
  renew: number; // a week's rent
  window: number; // UTC hour the siege window opens
  windowNext: number | null;
  shieldUntil: number;
  base: number; // guild base level 0..5
  guild: boolean;
  /** Bought outright (docs/12 P7): no lease, no sieges. */
  owned?: boolean;
}

export interface SiegeView {
  island: number;
  name: string;
  attacker: string;
  defender: string;
  attacking: boolean;
  phase: 'notice' | 'bombard' | 'fortify' | 'landing' | 'choose';
  windowStart: number;
  windowEnd: number;
  batteries: number[]; // % left
  fort: number | null;
  capture: number; // % of the landing held
  landing: { x: number; y: number };
  choiceUntil: number;
  notes: string[];
}

export interface IslandOffer {
  island: number;
  name: string;
  region: RegionId;
  x: number;
  y: number;
  size: IslandSize;
  slots: number;
  biome: IslandBiome;
  mine: boolean;
  price: Record<7 | 14 | 30, number>;
  held: string | null;
  why: string | null; // why it cannot be leased
}

// ------------------------------------------------------------------ PvP 2.0

export interface PvpView {
  /** Her colours (docs/24 D1): `blackFlag` is the pirate flag's, kept for the old screens. */
  flag: Colours;
  blackFlag: boolean;
  /** The city whose colours she flies under the city flag (the port's she hoisted them in), and her guild's tag. */
  city: FactionId;
  guild: string | null;
  /** Colours ordered in port and when they go up (epoch ms); null when none are ordered. */
  next: Colours | null;
  nextAt: number;
  /** Why neutral colours are refused her now (wanted), or null. */
  noNeutral: string | null;
  /** «Абордаж: выкл» (docs/24 C1). */
  noBoard: boolean;
  /** Under the Green Pennant (a young captain under her city's flag), and its hours at sea left. */
  pennant: boolean;
  pennantHoursLeft: number;
  /** Her skulls (the Wanted level) and the ways to wash them (forum 34, server flaglaw.ts): minutes out of a fight to
   *  the next skull off and to none, the pardon's price in a pirate haven, and whether they lock her colours. */
  skulls?: number;
  washMin?: number;
  washAllMin?: number;
  pardon?: number;
  locked?: boolean;
  /** «Каперский патент» (owner, 2026-11-02, server patent.ts): hers while it runs, and the harbour's offer in a lawful
   *  port (the Crown, the League, the Harpoon). */
  patent?: PatentView | null;
  patentOffer?: PatentOfferView | null;
  shameUntil: number; // epoch ms
  bubbleUntil: number; // epoch ms
  rating: number;
  duels: number;
  duelWins: number;
  bounty: number; // the captains' purse on your own head
  hunter: boolean; // a hunter's licence (Crown standing)
  sunkBy: { name: string; t: number; free: boolean }[];
  challenges: { id: number; from: string; fleet: boolean }[];
}

/** Her privateer patent: whose, until when (epoch ms), its prey's flags and the flags it protects with its own. */
export interface PatentView {
  by: FactionId;
  until: number;
  enemies: FactionId[];
  allies: FactionId[];
}

/** A lawful harbour's patent: its price for her, its days, its prey and protected flags, why not now (null: she may),
 *  whether it is a renewal, the level it is sold from. */
export interface PatentOfferView {
  by: FactionId;
  price: number;
  days: number;
  enemies: FactionId[];
  allies: FactionId[];
  blocked: string | null;
  renew: boolean;
  level: number;
  /** Her service (letters of marque) beside the offer: `keeps` — the patent leaves its rank and pay as they are; false —
   *  the issuer is its enemy and buying ends it (asked first; forum, Эдуард, post 70). */
  service?: { id: 'crown' | 'league' | 'confederacy'; rank: number; keeps: boolean };
}

export interface DuelView {
  id: number;
  cx: number;
  cy: number;
  r: number;
  startsIn: number;
  endsIn: number;
  sides: { name: string; struck: boolean }[][];
}

export interface BountyView {
  name: string;
  total: number;
  backers: number;
  wanted: number;
  atSea: boolean;
}

export function curseStage(curse: number): 0 | 1 | 2 | 3 {
  return curse >= 80 ? 3 : curse >= 50 ? 2 : curse >= 25 ? 1 : 0;
}

export function curseStageFromFlags(flags: number): number {
  return (flags & SF.CURSE_LOW ? 1 : 0) + (flags & SF.CURSE_HIGH ? 2 : 0);
}

/** HUD blocks the First Watch brings in one at a time (docs/07 §13.1). */
export type HudBlock = 'ship' | 'nav' | 'cargo' | 'feed' | 'target' | 'guns' | 'abilities' | 'map' | 'talents' | 'wanted' | 'captain' | 'minimap' | 'dash' | 'menu' | 'act';

/** Where a captain stands in the First Watch and the Captain's Goals (onboarding.ts). */
export interface OnboardingView {
  stage: string | null; // the current step, or null when the watch is over
  index: number;
  of: number;
  hud: HudBlock[] | null; // visible blocks; null = all of them
  tip: { good: string; port: string; hours: number } | null; // the tavern's note (first trade)
  goals: string[] | null; // the three goals under way, or null (hidden, or still in the watch)
  goalsDone: number;
  hints: string[]; // hints seen, for the logbook
  /** docs/23 item 83: the optional things still shut in her first quarter of an hour ('tattoos', 'dice', 'auction',
   *  'guilds'); empty (or absent, from an older server) when all are open. Since VK 4.2.4 (2026-11-05) also the rungs of
   *  the ladder of features still shut at her level (shared/src/data/ladder.ts Feature). */
  locked?: string[];
  /** She is on the ladder (a captain made since 2026-11-05): the client tells each rung as it opens. */
  ladder?: boolean;
  /** VK 4.2.4: she walks the watch with the sea school (its blocks 'dash', 'menu', 'act' hide only then). */
  school?: boolean;
  /** VK 4.2.4: the sea school's lesson under way inside the watch's first step (onboarding.ts LESSONS), or absent. */
  lesson?: string;
  /** The lesson's place to sail to (the island of «Курс» and «К острову»): the gold beacon on it. */
  goal?: { x: number; y: number; name: string } | null;
}

// ------------------------------------------------------------------ batch E of docs/16: islands and the shore

/** The walk across an island (docs/16 #21): the steps, the paths to choose, the last thing met and what it gave. */
export interface TrekView {
  id: number;
  island: string;
  /** The island's biome (the header's painting: a green island's path or a bare one's). */
  biome?: IslandBiome;
  /** Steps walked, of how many. */
  step: number;
  steps: number;
  /** The ways on from here (null while a choice or the haunt's game waits, and at the end). */
  paths: TrekPath[] | null;
  /** The thing met at this step, whether it waits for her choice, and how it went. */
  event: string | null;
  choice: boolean;
  outcome: string | null;
  vars: TrekVars;
  /** The way walked so far. */
  trail: { path: TrekPath | 'landing'; event: string; good: boolean }[];
  /** The haunt's game is open (the card waits behind it). */
  game: boolean;
  /** The far side reached: its cache. */
  end: TrekVars | null;
  done: boolean;
  /** Silver she may spend (for a price at a smugglers' fire). */
  cost?: number;
}

export interface TrekVars {
  silver?: number;
  n?: number;
  good?: GoodId;
  crew?: number;
  hands?: number;
  charted?: number;
  cost?: number;
  item?: Item;
  map?: boolean;
  xp?: number;
}

/** A lighthouse near her (docs/16 #23): lit by the Crown's keepers, for a keeper's pay, or her own island's. */
export interface LightView {
  island: number;
  name: string;
  x: number;
  y: number;
  r: number;
  lit: 'crown' | 'paid' | 'own' | null;
  until?: number;
}

/** A lookout on a headland (docs/16 #24). */
export interface LookoutView {
  island: number;
  x: number;
  y: number;
  /** She climbed it lately (world time), if she did. */
  at?: number;
}

/** A bank the tide or a season raises (docs/16 #25). `poly` only near her. */
export interface TidalView {
  id: number;
  name: number;
  kind: 'tide' | 'season';
  season: number;
  x: number;
  y: number;
  r: number;
  up: boolean;
  /** When it goes under or comes up next (world time). */
  turn: number;
  /** She has combed it this rise. */
  combed: boolean;
  poly?: number[];
}

/** One of her own buried chests (docs/16 #22), where its maps are. */
export interface CacheView {
  id: number;
  island: string;
  x: number;
  y: number;
  silver: number;
  goods: Cargo;
  buried: number;
  /** Her own copy is in her chest of maps; boards it is posted on; copies sold. */
  mapHeld: boolean;
  posted: string[];
  sold: number;
}

export interface IslesView {
  lights: LightView[];
  lookouts: LookoutView[];
  tidal: TidalView[];
  caches: CacheView[];
}

/** A captain alongside offers her a map (docs/16 #22). */
export interface MapOfferView {
  id: number;
  from: string;
  name: string;
  riddle: string | null;
  price: number;
  chest: boolean;
  until: number;
}
