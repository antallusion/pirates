// The turn-based boarding battle (docs/16 P4, «like Heroes III»): the two decks drawn on a canvas — planks, rails,
// the masts, guns, barrels and crates, the planks across the water where the grapples bit — the stacks as tokens
// with their painted icons, counts and health; the lit reach of the stack whose turn it is; the order of the round;
// the captains on the side panel with their orders; the feed; the end. The server decides everything: a tap sends
// the order (a second tap on a lit hex moves there; a tap on a foe strikes or fires), a long press shows a stack.

import { detailAttr } from './detailattr.ts'; // the detail card (owner, 2026-10-30)
import { SEAL_MOVES } from '../../../shared/src/data/seals.ts';
import { blowVoice, cue } from '../sfx.ts'; // the sound pass (owner, 2026-10-16): the blows, the shots and the procs heard
import { AUTO_SCROLL_ICON, AUTO_SCROLL_PACKS } from '../../../shared/src/data/premium.ts'; // «Свиток автобоя» (owner, 2026-10-11)
import { findTitle } from '../render/seafinds.ts'; // docs/19 D5: the chest among the sharks
import { CAPTAINS } from '../../../shared/src/data/captains.ts';
import { OFFICER_DEFS } from '../../../shared/src/data/crew.ts';
import { TAC_BLOCKING, TAC_END_WINDOW, TAC_H, TAC_LONG_SHOT, TAC_PLAY_WINDOW, TAC_SPELLS, TAC_TURN, TAC_W, deckCover, hexDist, hexIndex, hexNeighbors, hexX, hexY, tacSchedule, threatHexes } from '../../../shared/src/data/tactical.ts';
import type { TacCell, TacSpellId } from '../../../shared/src/data/tactical.ts';
import { DECOR_SIZE, PLANK_DRAW, PROP_SIZE, plankSpan } from '../../../shared/src/data/tacprops.ts'; // owner, 2026-10-18: the boarding pack
import type { ClientMsg, ServerMsg, TacAction, TacAllyView, TacEvent, TacPreview, TacReplayFrame, TacStackView, TacView, TacWhy } from '../../../shared/src/protocol.ts';
import { assetEpoch, assetFor, assetIds, assetUrl, sprite } from '../assets.ts';
import { FIELD_ART, fieldArt, fieldMap } from '../../../shared/src/data/fieldmaps.ts'; // owner, 2026-10-27: the hexes on the painted ground
import { FRAME_FIT, fitBox, frameFit } from '../../../shared/src/data/framefit.ts'; // owner, 2026-10-21: a creature's poses at one height
import { dict, lang, plural } from '../i18n.ts';
import { ORDERS, PRIMS, PRIM_ICON, PRIM_NAMES, SCHOOLS, SCHOOL_ICON, SCHOOL_NAMES } from '../../../shared/src/data/hero.ts';
import type { School } from '../../../shared/src/data/hero.ts';
import { INNATE, ULTIMATE, ULT_ROUND } from '../../../shared/src/data/paths.ts';
import type { CaptainId } from '../../../shared/src/data/captains.ts';
import { personName } from '../lang/names.ts';
import { EN, RU } from '../lang/ui/tactical.ts';
import { along, glideMs, stepEase, walkPath } from './tacwalk.ts';
import { PROC_CAP, PROC_MS, drawProc } from './tacprocs.ts';
import { SKFX_CAP, SKFX_MS, drawMagicHit, drawMagicShot, drawSkFx } from './tacskillfx.ts'; // owner, 2026-10-18: the creatures' abilities
import type { SkFx } from './tacskillfx.ts';
import { MAGIC_SHOTS, SKILLS, shotOf, skillVars } from '../../../shared/src/data/creatureskills.ts';
import type { ShotKind, SkillId } from '../../../shared/src/data/creatureskills.ts';
import { EN as SKEN, RU as SKRU } from '../lang/ui/skills.ts';
import type { Proc, ProcKind } from './tacprocs.ts';
import { catapultAt, drawCatapult, drawSiegeField } from './tacsiege.ts'; // docs/19 E5
import { serverText } from '../lang/server.ts';
import { EN as CEN, RU as CRU } from '../lang/ui/citadels.ts'; // docs/19 E5
import { EN as LEN, RU as LRU } from '../lang/ui/lairs.ts';
import { isleDropChip } from './isleloot.ts'; // docs/29 §9
import type { LairLoot } from '../../../shared/src/lairproto.ts';
import { LAIRS } from '../../../shared/src/data/lairs.ts';
import type { LairKind } from '../../../shared/src/data/lairs.ts';
import { DRIFTS, isDriftKind } from '../../../shared/src/data/drifts.ts';
import type { CaptureOffer } from '../../../shared/src/driftproto.ts';
import { EN as DEN, RU as DRU } from '../lang/ui/drifts.ts';
import { EN as FEN, RU as FRU } from '../lang/ui/seafinds.ts';
import { EN as REN, RU as RRU } from '../lang/ui/roamers.ts'; // docs/19 D7: the roaming stacks
import { isRoamKind } from '../../../shared/src/data/roamers.ts';
import type { RoamKind } from '../../../shared/src/data/roamers.ts';
import { roamName } from '../render/roamers.ts';
import { LAND_RES_DEF } from '../../../shared/src/data/bestiary.ts';
import type { LandRes } from '../../../shared/src/data/bestiary.ts';
import { BEAST_TINT } from '../../../shared/src/data/bestiary.ts';
import { FIGURES } from '../../../shared/src/data/unitart.ts';
import { GOODS } from '../../../shared/src/data/goods.ts';
import { ARTIFACTS } from '../../../shared/src/data/artifacts.ts';
import { $, dec1, esc, icon, portraitUrl } from './dom.ts';
import { placeName } from './maps.ts';
import { specialName, specialNote, unitArt, unitIcon, unitName, unitNote } from './army.ts';
import { arenaEndLine } from './arena.ts'; // docs/19 E14
import { UNITS } from '../../../shared/src/data/army.ts';
import type { UnitId, UnitSpecial } from '../../../shared/src/data/army.ts';
import { SHIP_BEAST_DEFS, isShipBeast } from '../../../shared/src/data/shipbeasts.ts'; // the premium hulls' own (docs/02 §1.A.9)
import { deckArt } from '../../../shared/src/data/fleet.ts';
import { DECK_PW, deckMap } from '../../../shared/src/data/deckmaps.ts';
import type { DeckMap } from '../../../shared/src/data/deckmaps.ts';
import { BOSS_UNIT_STAND_IN, isBossUnit } from '../../../shared/src/data/bossunits.ts'; // the great ones ashore (2026-10-03)
import { TITAN_STAND_IN, isTitan } from '../../../shared/src/data/titans.ts'; // docs/19 E10
/** The figure that stands in for a great one ashore or a titan until its own is painted (null: none needed). */
const STAND_IN = (u: string | undefined): { u: string; tint: string; size: number } | null => (u && isBossUnit(u) ? BOSS_UNIT_STAND_IN[u] : u && isTitan(u) ? TITAN_STAND_IN[u] : null);
import { SHORE_BOSSES, SHORE_MOVES, isShoreBoss } from '../../../shared/src/data/shorebosses.ts';
import type { ShoreMove } from '../../../shared/src/data/shorebosses.ts';
import { EN as BEN, RU as BRU } from '../lang/ui/bosses.ts';
import { settings, update as updateSettings } from '../settings.ts';
import { ask } from './confirm.ts';
import { openSheet } from './kit/sheet.ts';
import type { SheetHandle } from './kit/sheet.ts';
import { attachWheel, wheel } from './kit/radial.ts';
import { faceAttrs } from './kit/faces.ts'; // the captains' faces in their circles (2026-10-07)
import type { WheelOption } from './kit/radial.ts';
// docs/25 §3: the boarding's looks — the field's clockwork (tacfx.ts) and its effects (tacvfx.ts).
import { FINALE_MS, FieldClock, FieldShake, INTRO_MS, ROLL_MS, deckRoll, finaleZoom, fxLevel, introZoom, lightning, motionOf, rnd, rollCount, skyOf, stopMs, swing, ultZoom } from './tacfx.ts';
import type { FxLevel, Motion, Sky } from './tacfx.ts';
import { Parts, blob, drawDecal, drawThing, fog as fogBanks, lantern, night as nightSky, pennant, rain as rainFall, rainRings, rigging, trail, ultFrame, wetSheen } from './tacvfx.ts';
import type { DecalKind, Part } from './tacvfx.ts';

const L = dict(EN, RU);
const SL = dict(SKEN, SKRU); // owner, 2026-10-18: the creatures' abilities
/** An ability's name and its line with its numbers. */
export const skName = (id: SkillId): string => SL(`n.${id}` as keyof typeof SKEN);
export const skText = (id: SkillId): string => SL(`d.${id}` as keyof typeof SKEN, skillVars(id));
/** An ability's own painted icon (icon.sk_<id>); the nearest of the game's icons only while that is not in. */
const skIcon = (id: SkillId, cls = 'ico'): string => icon(SKILLS[id].art, '', cls) || icon(SKILLS[id].icon, '', cls);
const CL = dict(CEN, CRU); // docs/19 E5: the siege's words
const LL = dict(LEN, LRU);
const DL = dict(DEN, DRU);
const FL = dict(FEN, FRU);
const RL = dict(REN, RRU);
const BL = dict(BEN, BRU);
/** A great one's move, in the player's language. */
const shoreMove = (id: string | undefined): string => (SHORE_MOVES[id as ShoreMove] ?? SEAL_MOVES[id ?? ''])?.[lang() === 'ru' ? 1 : 0] ?? ''; // (and a seal's doings, docs/19 E9)
/** docs/19 D7: a roaming stack's fight is named 'roam_<kind>'. */
const roamOf = (lair: string | undefined): RoamKind | null => { const k = lair?.startsWith('roam_') ? lair.slice(5) : ''; return isRoamKind(k) ? k : null; };

/** docs/18 #36: the beaten who would follow her — how many, and her choice: aboard, home to the pen, let go. */
function captureBlock(c: CaptureOffer): string {
  const head = `<small>${esc(DL('cap.title'))}</small><div class="tb-lline">${unitIcon(c.u, 'ico-sm')} ${esc(unitName(c.u))} — ${esc(DL('cap.text', { n: c.n, p: Math.round(c.share * 100) }))}</div>`;
  if (c.done) return `<div class="tb-loot tb-capoffer">${head}<div class="tb-lline good">${esc(DL(`cap.done.${c.done}` as 'cap.done.take'))}</div></div>`;
  const take = c.room > 0 ? `<button class="btn btn-small btn-primary" data-cap="take">${esc(DL('cap.take', { n: Math.min(c.n, c.room) }))}</button>` : '';
  const pen = c.pen > 0 ? `<button class="btn btn-small" data-cap="pen">${esc(DL('cap.pen', { n: Math.min(c.n, c.pen) }))}</button>` : '';
  return `<div class="tb-loot tb-capoffer">${head}${!take && !pen ? `<div class="tb-lline muted">${esc(DL('cap.noroom'))}</div>` : ''}<div class="tb-capacts">${take}${pen}<button class="btn btn-small" data-cap="free">${esc(DL('cap.free'))}</button></div></div>`;
}

/** docs/18 II: what a lair left her, on the battle's reckoning — silver, experience, the island's resource, the land's
 *  spoils, an artifact, a young one for the pen, the island's chest, the island cleared, the dwelling. As chips (a
 *  picture and a number) and short lines, for the end's one row of spoils (docs/23 item 63). */
function lootParts(l: LairLoot): { chips: string[]; lines: string[] } {
  // docs/19 D7: a roaming stack beaten — its lesson, silver and spoils, the fallen hauled back, the mates' share.
  if (l.roam) {
    const r = l.roam, ru = lang() === 'ru' ? 1 : 0;
    const chips = [`<span class="tb-lc">${icon('icon.xp', '', 'ico-sm')}${esc(RL('loot.xp', { n: r.xp }))}</span>`, `<span class="tb-lc">${icon('icon.coin', '', 'ico-sm')}${r.silver}</span>`];
    for (const [k, n] of Object.entries(r.res) as [LandRes | 'pearls', number][]) {
      const name = k === 'pearls' ? GOODS.pearls.name : LAND_RES_DEF[k].name[ru];
      chips.push(`<span class="tb-lc"${detailAttr(k === 'pearls' ? 'good:pearls' : `lres:${k}`)} title="${esc(name)}">${icon(k === 'pearls' ? 'icon.good_pearls' : `icon.${LAND_RES_DEF[k].icon}`, '', 'ico-sm')}${esc(name)} ${n}</span>`);
    }
    const lines: string[] = [];
    if (r.grey) lines.push(esc(RL('loot.grey')));
    if (r.raised) lines.push(esc(RL('loot.raised', { n: r.raised })));
    if (r.mates) lines.push(esc(RL('loot.mates', { n: r.mates })));
    if (r.thin) lines.push(esc(RL('loot.thin')));
    if (r.artifact) lines.push(esc(RL('loot.art', { a: ARTIFACTS[r.artifact]?.name[ru] ?? r.artifact })));
    return { chips, lines };
  }
  // docs/19 D5: the chest among the sharks — what came up in it.
  if (l.find) return { chips: [`<span class="tb-lc">${icon('icon.coin', '', 'ico-sm')}${l.find.silver}</span>`, ...l.find.goods.map((g) => `<span class="tb-lc"${detailAttr(`good:${g.g}`)} title="${esc(GOODS[g.g].name)}">${icon(`icon.good_${g.g}`, '', 'ico-sm')}${g.n}</span>`)], lines: [] };
  // docs/18 IV: a drift beaten at sea — its silver and lesson.
  if (l.drift) return { chips: [`<span class="tb-lc">${icon('icon.coin', '', 'ico-sm')}${l.drift.silver}</span>`, `<span class="tb-lc">${icon('icon.xp', '', 'ico-sm')}${esc(LL('loot.xp', { n: l.drift.xp }))}</span>`], lines: [] };
  if (l.looted) return { chips: [], lines: [esc(LL('loot.looted'))] };
  const ru = lang() === 'ru' ? 1 : 0;
  const chips: string[] = [];
  if (l.silver) chips.push(`<span class="tb-lc">${icon('icon.coin', '', 'ico-sm')}${l.silver}</span>`);
  if (l.xp) chips.push(`<span class="tb-lc">${icon('icon.xp', '', 'ico-sm')}${esc(LL('loot.xp', { n: l.xp }))}</span>`);
  for (const g of l.goods) chips.push(`<span class="tb-lc"${detailAttr(`good:${g.g}`)} title="${esc(GOODS[g.g].name)}">${icon(`icon.good_${g.g}`, '', 'ico-sm')}${g.n}</span>`);
  for (const [r, n] of Object.entries(l.res) as [LandRes | 'pearls', number][]) {
    const name = r === 'pearls' ? GOODS.pearls.name : LAND_RES_DEF[r].name[ru];
    chips.push(`<span class="tb-lc"${detailAttr(r === 'pearls' ? 'good:pearls' : `lres:${r}`)} title="${esc(name)}">${icon(r === 'pearls' ? 'icon.good_pearls' : `icon.${LAND_RES_DEF[r].icon}`, '', 'ico-sm')}${esc(name)} ${n}</span>`);
  }
  // docs/29 §9: the island's loot of a creature of the islands (speed-ups, the yard's goods, the harvest, a brigade).
  for (const d of l.isle ?? []) chips.push(isleDropChip(d));
  // «Свиток автобоя» (owner, 2026-10-11): a top seal's weekly scroll.
  if (l.scrolls) chips.push(`<span class="tb-lc" title="${esc(L('scLoot', { n: l.scrolls }))}">${icon(AUTO_SCROLL_ICON, '', 'ico-sm')}×${l.scrolls}</span>`);
  const lines: string[] = [];
  if (l.artifact) lines.push(esc(LL('loot.art', { a: ARTIFACTS[l.artifact]?.name[ru] ?? l.artifact })));
  if (l.egg) lines.push(`<span${detailAttr(`unit:${l.egg}`)}>${unitIcon(l.egg, 'ico-sm')}</span> ${esc(LL('loot.egg', { u: unitName(l.egg) }))}`);
  if (l.chest) lines.push(esc(LL('loot.chest', { s: l.chest.silver, x: l.chest.xp })) + (l.chest.artifact ? ` · ${esc(ARTIFACTS[l.chest.artifact]?.name[ru] ?? '')}` : ''));
  if (l.claimed) lines.push(esc(LL('loot.claimed', { island: placeName(l.claimed) })));
  if (l.dwell) lines.push(esc(LL('loot.dwell')));
  // A great one ashore beaten (2026-10-03): its trophy, and the first on the seas.
  if (l.shore?.trophy && isShoreBoss(l.shore.kind)) lines.push(esc(BL('loot.trophy', { t: SHORE_BOSSES[l.shore.kind].trophy[ru] })));
  if (l.shore?.first) lines.push(esc(BL('loot.first')));
  return { chips, lines };
}
/** An order's name and words, from the order book (docs/17 H2) — every page of it, old and new. */
/** The battle's own painted icons (tools/art/battle_more.py, battle_sheets.py) where they are painted; the older
 *  stand-ins until then. */
/** The turn's last seconds shown in red (owner, 2026-10-15: a warning before the 20 s run out). */
const TAC_WARN = 5;
/** An order of the choice opened beside a tapped hex or stack (owner, 2026-10-15): its key, art, word, what it would do. */
interface PickOpt { k: string; icon: string; label: string; sub?: string; off?: boolean; tip?: string }
const btIcon = (id: string, fb: string, cls = 'ico-sm') => icon(assetUrl(`icon.${id}`) ? `icon.${id}` : fb, '', cls);
const spIcon = (id: TacSpellId, cls = 'ico') => btIcon(`sp_${id}`, TAC_SPELLS[id].icon, cls);
/** What lies on a stack, as the card shows it: its painted mark and its word. */
const STATUS: [keyof TacStackView, string, K][] = [
  ['marked', 'st_marked', 'sts.marked'], ['defending', 'bt_defend', 'sts.defending'], ['braced', 'st_braced', 'sts.braced'],
  ['waited', 'bt_wait', 'sts.waited'], ['again', 'st_again', 'sts.again'], ['noRet', 'st_no_ret', 'sts.noRet'],
  ['blind', 'st_blind', 'sts.blind'], ['poisoned', 'st_poison', 'sts.poisoned'], ['wet', 'st_diving', 'sts.wet'],
  ['still', 'st_fear', 'sts.still'], ['mad', 'st_terror', 'sts.mad'],
];
/** The book's bookmarks: each school by the painted mark of the path whose school it is (shared/src/data/paths.ts). */
const BOOK_TAB: Record<School, string> = { fire: 'school_corsair', board: 'school_reaver', steel: 'school_admiral', wind: 'school_navigator', water: 'school_drowned', fog: 'school_smuggler' };
const spName = (id: TacSpellId) => (ORDERS[id]?.name ?? [id, id])[lang() === 'ru' ? 1 : 0];
const spText = (id: TacSpellId) => (ORDERS[id]?.text ?? [id, id])[lang() === 'ru' ? 1 : 0];
type K = keyof typeof EN;

const SQ3 = Math.sqrt(3);
/** docs/25 item 17: the sea's layer runs this far past the screen's edges (CSS px), so it may shift with the swell. */
const SEA_MARGIN = 10;
const easeOut = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - (1 - k) ** 3);
const YOU = '#7fb0d0';
const FOE = '#d2473a';

interface Float {
  text: string;
  x: number;
  y: number;
  t0: number;
  color: string;
  big?: boolean;
  /** Its type's size against a blow's number (owner, 2026-10-08: the harm, the fallen, a flank told apart). */
  size?: number;
  /** Where it was meant to stand before it was lifted clear of the others over the same spot. */
  base?: number;
}
interface Burst {
  id: string;
  x: number;
  y: number;
  t0: number;
  size: number;
}
/** A shot or a throw in flight from the shooter to the target. */
interface Missile {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  /** Its flight (ms): it lands as the shot's beat does. */
  dur: number;
  arc: number;
}
/** A figure's blow, shot or flinch being played: since when, the moment the blow lands, toward where. */
interface Act {
  k: 'atk' | 'shot' | 'hurt';
  t0: number;
  hit: number;
  dx: number;
  dy: number;
}
/** How long a figure's act plays past its start (a lunge: to its blow and the step back after). */
const actEnd = (a: Act): number => (a.k === 'atk' ? a.hit + 300 : a.k === 'shot' ? a.t0 + 420 : a.t0 + 480);
/** The painted four-frame effects (owner, 2026-10-02), added onto the field as light, in place of the old single bursts. */
const FX_OF: Record<string, string> = { 'part.explosion': 'fx.bt_blast', 'part.muzzle': 'fx.bt_muzzle', 'part.splash': 'fx.bt_splash' };
/** What a kind fires or throws; muskets by default. Thrown things fly in an arc. */
const MISSILE_OF: Record<string, string> = {
  gunner: 'part.ms_cannonball', bombardier: 'part.ms_grenade', hermit: 'part.ms_harpoon', cultist: 'part.ms_brine', mermaid: 'part.ms_spear',
  harpooner: 'part.ms_harpoon', master_harpooner: 'part.ms_harpoon', harpoon_gunner: 'part.ms_harpoon', crown_grenadier: 'part.ms_grenade',
  crown_mortar: 'part.ms_cannonball', crown_rocketeer: 'part.ms_rocket', choir_chanter: 'part.ms_bell', choir_cantor: 'part.ms_bell',
  brine_witch: 'part.ms_brine', poisoner: 'part.ms_dart', blowgun_hunter: 'part.ms_dart', alchemist: 'part.ms_flask', fog_thief: 'part.ms_smokebomb',
  island_archer: 'part.ms_arrow', net_thrower: 'part.ms_net', net_master: 'part.ms_net', phantom_gunner: 'part.ms_cannonball',
  storm_witch: 'part.ms_brine', tide_shaman: 'part.ms_brine', tide_caller: 'part.ms_brine',
  // docs/18 VII: the new kinds' shots.
  company_cannoneer: 'part.ms_cannonball', petardier: 'part.ms_grenade', fog_viper: 'part.ms_dart', choir_toller: 'part.ms_bell', thunderbird: 'part.ms_brine',
  // The second dozen (2026-10-04).
  rime_witch: 'part.ms_brine', line_harpooner: 'part.ms_harpoon', hunt_master: 'part.ms_harpoon', fog_chemist: 'part.ms_flask', mask_archer: 'part.ms_arrow',
  ghost_bomber: 'part.ms_grenade',
  // Owner, 2026-10-18: the kinds made ranged (creatureskills.ts RANGED_KINDS) that throw (the magic ones are drawn by hand).
  island_ape: 'part.ms_stone', cliff_harpy: 'part.ms_stone', sea_naga: 'part.ms_dart', giant_toad: 'part.ms_dart',
};
/** Owner, 2026-10-18: the painted burst an ability lands with, beside its own drawn look (tacskillfx.ts). */
const SK_BURST: Partial<Record<SkillId, string>> = {
  fireball: 'part.explosion', firepot: 'part.explosion', death_blast: 'part.explosion', mend: 'fx.bt_heal', mass_mend: 'fx.bt_heal', raise: 'fx.bt_heal',
  cleanse: 'part.splash', tidal: 'part.splash', rot: 'fx.bt_poison', miasma: 'fx.bt_poison', summon: 'fx.bt_deep', stun: 'part.muzzle',
};
const THROWN = new Set(['part.ms_grenade', 'part.ms_stone', 'part.ms_spear', 'part.ms_flask', 'part.ms_net', 'part.ms_smokebomb', 'part.ms_cannonball']);

/** A path's move drawn over the field (docs/18 items 1, 5): the innate small, the ultimate over the whole board. */
interface PathFx {
  path: CaptainId;
  ult: boolean;
  /** Your side's or hers (where it falls). */
  mine: boolean;
  t0: number;
  /** The stacks it fell on (screen centres at the time). */
  at: { x: number; y: number }[];
}
/** Each path's colour for its moves' light. */
const PATH_RGB: Record<CaptainId, [number, number, number]> = {
  corsair: [255, 150, 60], smuggler: [170, 190, 180], reaver: [220, 40, 40], navigator: [120, 200, 255], drowned: [60, 220, 190], admiral: [240, 200, 100],
};
const PATH_FX_MS = { innate: 1200, ult: 2200 };
/** docs/25 item 13: each school of orders its own look — fire's embers, wind's streaks, water's drops, steel's glints,
 *  the boarders' hooks, fog's layers — and the light its captain gathers before it. */
const SCHOOL_RGB: Record<School, string> = { fire: '255,140,50', wind: '200,236,255', water: '90,190,235', steel: '225,232,240', board: '200,150,90', fog: '180,190,195' };
/** docs/25 item 20: the colours on a ship's masts (the side's own; white when struck). */
const MAST_RGB = ['74,134,180', '184,56,43'] as const;
/** A move's name (a path's innate or ultimate). */
const moveName = (path: string, ult: boolean) => ((ult ? ULTIMATE : INNATE)[path as CaptainId]?.name ?? [path, path])[lang() === 'ru' ? 1 : 0];
const moveText = (path: string, ult: boolean) => ((ult ? ULTIMATE : INNATE)[path as CaptainId]?.text ?? [path, path])[lang() === 'ru' ? 1 : 0];
/** docs/25 item 64: each captain's colour in a group's boarding — her ring at her stacks' feet, her chips in the round's
 *  order, her face's rim (your side: the side's blue, then mint and lime; hers: the side's red, then violet and orange). */
const CAP_COL: [readonly string[], readonly string[]] = [['#7fb0d0', '#5fd6b8', '#a6d65a'], ['#d2473a', '#b061d6', '#e07b2a']];
const capCol = (v: TacView, side: 0 | 1, slot: number): string => CAP_COL[side === v.you ? 0 : 1][Math.max(0, Math.min(2, slot))];
/** Her captain's portrait asset (a named captain's own face, else her path's). */
const capPortrait = (a: TacAllyView): string => (a.face && a.face.startsWith('portrait.') ? a.face : CAPTAINS[(a.path ?? a.captain ?? 'corsair') as CaptainId]?.portrait ?? 'portrait.corsair');

/** The stack's painted face (docs/17 H1): its kind of man's portrait; an officer's own party his face or post. */
function stackArt(s: TacStackView): string {
  if (s.officer && s.kind === 'officer') return s.officer.unique && sprite(`portrait.officer_${s.officer.unique}`) ? `portrait.officer_${s.officer.unique}` : `icon.role_${s.officer.role}`;
  return s.unit ? unitArt(s.unit) : s.kind === 'hands' ? 'icon.prof_sailor' : s.kind === 'marines' ? 'icon.prof_marine' : 'icon.prof_gunner';
}

function stackName(s: TacStackView): string {
  if (s.officer && s.kind === 'officer') return L('k.officer', { role: OFFICER_DEFS[s.officer.role].name });
  return s.unit ? unitName(s.unit) : L(`k.${s.kind}` as K);
}

/** The stack's figure on the field (owner, 2026-10-02: the battle as in Heroes): its kind's painted full figure in
 *  three-quarter view, `unit.<kind>`; the parties of the old crews and the officers as the men they are. */
const KIND_FIGURE: Record<string, string> = { hands: 'sailor', marines: 'marine', gunners: 'gunner', boarders: 'boarder', guard: 'guard', deep: 'drowned', officer: 'officer' };
function figureArt(s: TacStackView): string | null {
  const id = `unit.${s.kind === 'officer' || !s.unit ? KIND_FIGURE[s.kind] ?? 'sailor' : s.unit}`;
  if (sprite(id)) return id;
  // A great one ashore (2026-10-03) whose own figure is not painted yet: a kind of like shape stands in, tinted.
  const si = STAND_IN(s.unit);
  const stand = si ? `unit.${si.u}` : null;
  return stand && sprite(stand) ? stand : null;
}
/** The tint over a great one's stand-in figure (none over its own). */
const standTint = (s: TacStackView, id: string): string | undefined => (STAND_IN(s.unit) && !id.startsWith(`unit.${s.unit}`) ? STAND_IN(s.unit)!.tint : undefined);
/** How tall a kind stands beside a hex's width: the men alike, the creatures by their bulk. */
const FIGURE_SIZE: Record<string, number> = {
  crab: 0.85, gull: 0.95, seal: 1.0, reef_shark: 1.15, rock_turtle: 1.05, sea_turtle: 1.05, marsh_serpent: 1.45, hermit: 1.3,
  lagoon_tentacle: 1.65, mermaid: 1.4, cultist: 1.3, surf_drowned: 1.3, young_serpent: 1.6, lantern_maw: 1.45, ancient_turtle: 1.45,
  shoal_leviathan: 1.6, white_whale: 1.75, young_kraken: 1.75, deep_spawn: 1.45, life_guard: 1.32, guard: 1.32,
  crown_ironclad: 1.35, crown_diver: 1.5, crown_dreadnought: 1.7, deep_one_champion: 1.45, deep_abbot: 1.4, abyss_herald: 1.7,
  leviathan_slayer: 1.45, basalt_guardian: 1.6, dutchman_mate: 1.6, lantern_wraith: 1.2,
  // The wild beasts (owner, 2026-10-03).
  wild_boar: 1.05, giant_toad: 1.05, cave_bat: 1.05, barracuda: 1.1, jaguar: 1.2, monitor: 1.2, albatross: 1.15, moray: 1.35,
  bell_hermit: 1.1, island_ape: 1.5, crocodile: 1.35, giant_octopus: 1.55,
  // The great beasts (owner, 2026-10-03).
  crab_queen: 1.4, cave_wyrm: 1.5, mangrove_hydra: 1.6, ape_king: 1.75, storm_roc: 1.65,
};
// docs/18 VII: the kinds still in the painter's queue keep their height in shared/src/data/unitart.ts; the premium
// hulls' own kinds theirs in shipbeasts.ts, the great ones ashore theirs in bossunits.ts.
const figureSize = (s: TacStackView): number => (FIGURE_SIZE[s.kind === 'officer' ? 'officer' : s.unit] ?? FIGURES[s.unit]?.size ?? (s.kind !== 'officer' && s.unit && isShipBeast(s.unit) ? SHIP_BEAST_DEFS[s.unit].fig : undefined) ?? STAND_IN(s.unit)?.size ?? 1.28) * 1.22;
/** Where the feet stand across a figure (a musket held out to one side does not move the man off his hex): the middle
 *  of what is painted in its lowest tenth, found once per picture. */
const footCache = new Map<string, number>();
function footX(id: string, img: HTMLImageElement): number {
  let f = footCache.get(id);
  if (f !== undefined) return f;
  f = 0.5;
  try {
    const w = 64, h = Math.max(8, Math.round((64 * img.naturalHeight) / img.naturalWidth));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, w, h);
    const y0 = Math.floor(h * 0.88);
    const d = g.getImageData(0, y0, w, h - y0).data;
    let sx = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 60) {
        sx += (i / 4) % w;
        n++;
      }
    }
    if (n) f = (sx / n + 0.5) / w;
  } catch {
    /* a picture from elsewhere: its middle */
  }
  footCache.set(id, f);
  return f;
}

/** A pose's frame fitted to its idle one (owner, 2026-10-21; shared/src/data/framefit.ts): its size and its box's
 *  top-left from the idle figure's anchor (its feet at footX), at the idle's pixel scale k. Null without a fit — the
 *  frame is drawn as before. The pictures drawn are the stand-ins' when the kind is not painted: the fit is theirs. */
function poseFit(id: string, frame: string, base: HTMLImageElement, img: HTMLImageElement, k: number): { x: number; y: number; W: number; H: number } | null {
  const ri = assetFor(id), rf = assetFor(frame);
  if (!ri || !rf || rf === ri || !rf.startsWith(ri)) return null;
  const f = frameFit(rf);
  if (!f || !FRAME_FIT[ri]) return null;
  const Hi = base.naturalHeight * k, Wi = base.naturalWidth * k;
  const H = img.naturalHeight * k * f.scale, W = img.naturalWidth * k * f.scale;
  // The idle box's bottom-centre from the anchor, then the frame's from it.
  const cx = Wi * (0.5 - footX(id, base)) + f.dx * Hi;
  return { x: cx - W / 2, y: f.dy * Hi - H, W, H };
}

/** Everything a battle shows, for its loading screen (ui/loader.ts; owner, 2026-10-15: no bare pictures): the night sea
 *  and both sides' decks, or the island's field; every stack's figure in its poses and its face; the captains'
 *  portraits; the props on the hexes; the missiles, the bursts and the orders' effects. */
export function tacArt(v: TacView): string[] {
  const { first, later } = tacArtSplit(v);
  return [...new Set([...first, ...later])];
}

/** A battle's pictures in two: `first` — what its opening frame shows (the sea or the field, both decks, each stack
 *  standing in its idle pose, the captains' faces), the loading screen waits for these alone; `later` — the poses, the
 *  missiles, the bursts, the book, the props and the cards, streamed while the battle already shows (it draws its
 *  stand-ins — a token for a figure, the drawn deck for a painted one — until each is in). The whole list waited for
 *  timed out on a slow line (tel_load, 2026-10: windows 8 of ~40 battles). */
// A field belongs to the encounter, not to a recruited animal in the player's army.
const swimmers = new Set(('reef_shark barracuda moray sea_viper electric_eel shoal_leviathan white_whale lagoon_tentacle giant_octopus young_kraken mermaid mermaid_queen sea_serpent young_serpent lantern_maw sea_turtle sea_hydra').split(' '));
const names: Record<string,string> = {
  shark_shallows:'reef', moray_reef:'reef', find_chest:'reef', tentacle_lagoon:'reef',
  leviathan_shoal:'reef', mermaid_net:'reef', tentacle_chain:'reef', turtle_weed:'reef', white_whale:'reef',
  drowned_surf:'wreckpool', octopus_wreck:'wreckpool', serpent_wreck:'wreckpool', young_kraken:'wreckpool',
  serpent_grotto:'grotto', maw_pit:'grotto', seal_floe:'floe', walrus_tyrant:'floe'
};
function habitat(id='') {
  const k = id.replace(/^walk_/, '');
  if (k.startsWith('roam_')) {
    const u = k.slice(5);
    if (u === 'seal') return 'floe';
    if (u === 'giant_octopus' || u === 'young_kraken') return 'wreckpool';
    return swimmers.has(u) ? 'reef' : '';
  }
  return Object.prototype.hasOwnProperty.call(names,k) ? names[k] : '';
}
function floating(u='',fly=false) {
  if (fly || /^(gull|albatross|cliff_harpy|storm_roc|cave_bat|banshee)$/.test(u)) return 'air';
  if (swimmers.has(u) || /^(marsh_serpent|surf_drowned|crocodile|seal|walrus_tyrant)$/.test(u)) return 'wake';
  return /^(crab|bell_hermit|hermit|crab_queen|rock_turtle|ghost_crab)$/.test(u) ? 'rock' : 'raft';
}

function tidalProp(kind:string,c:string){
  return c==='P' && kind==='wreckpool' ? 'prop.bd_barrel_wall' : 'prop.bt_boulder';
}
export function tacArtSplit(v: TacView): { first: string[]; later: string[] } {
  const first: string[] = [];
  const later: string[] = [...assetIds('part.'), ...assetIds('fx.bt_'), 'bg.spellbook'];
  const type = v.land?.type ?? v.siege?.type ?? (v.arena ? 'arena' : null);
  const tidal=habitat(v.land?.lair);
  if (tidal) first.push('bg.battle_sea','prop.bt_boulder',...(tidal==='wreckpool'?['prop.bd_barrel_wall']:[]));
  else if (type) first.push(`bg.field_${fieldArt(type)}`);
  else first.push('bg.battle_sea', ...v.heroes.map((h) => deckArt(h.hull ?? 'brig')));
  for (const h of v.heroes) {
    if (h.captain) first.push(CAPTAINS[h.captain]?.portrait ?? '');
    if (h.path) first.push(CAPTAINS[h.path]?.portrait ?? '');
    if (h.face) first.push(h.face.includes('.') ? h.face : `portrait.${h.face}`);
  }
  for (const s of v.stacks) {
    const own = `unit.${s.kind === 'officer' || !s.unit ? KIND_FIGURE[s.kind] ?? 'sailor' : s.unit}`;
    const si = STAND_IN(s.unit);
    for (const fig of si ? [own, `unit.${si.u}`] : [own]) {
      first.push(fig);
      for (const pose of ['_atk', '_b', '_hit']) later.push(fig + pose);
    }
    if (s.officer?.unique) first.push(`portrait.officer_${s.officer.unique}`);
    if (s.unit) later.push(unitArt(s.unit));
    // (its ability's icon: on the button, the book's card and the stack's card — loaded with the battle, not before)
    if (s.skill) later.push(SKILLS[s.skill.id].art);
  }
  const land = v.land?.type ?? '';
  for (const c of new Set(v.cells)) {
    const p = tidal && (c==='P'||c==='R') ? tidalProp(tidal,c) : PROP_OF[c]?.(land);
    if (p) later.push(p);
  }
  // Owner, 2026-10-18: a boarding's own deck props and gangplanks (shared/src/data/tacprops.ts).
  for (const p of [...(v.props ?? []), ...(v.planks ?? [])]) later.push(`prop.${p.a}`);
  const resolve = (ids: string[]) => {
    const out = new Set<string>();
    for (const id of ids) {
      const a = id ? assetFor(id) : null;
      if (a) out.add(a);
    }
    return out;
  };
  const f = resolve(first);
  return { first: [...f], later: [...resolve(later)].filter((id) => !f.has(id)) };
}

/** The hulls whose decks are painted (tools/art/battle_more.py): one stands in for a hull not painted yet. */
const DECK_HULLS = ['brig', 'brigantine', 'frigate', 'sloop', 'schooner', 'cutter', 'galleon', 'man_o_war', 'fluyt', 'xebec', 'ghost_ship', 'bomb_ketch', 'fireship', 'fishing_ketch', 'harpoon_whaler'];

/** A painting laid over a box as a cover (cut, never stretched). */
function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
/** Owner, 2026-10-27 (the hexes «в воздухе»): a deck painting on its half-deck's box, zoomed so its plank band at the
 *  waist spans DECK_PW of the box's five hex widths (its rails at the box's edges, not under the outer column), never
 *  short of covering the box, and set its `dy` lower (shared/src/data/deckmaps.ts). */
function layDeckArt(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, m: DeckMap): void {
  const k = Math.max((w * DECK_PW) / 5 / (2 * m.hw * img.naturalWidth), w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
  const top = Math.max(y + h - dh, Math.min(y, y + (h - dh) / 2 + m.dy * h));
  g.drawImage(img, x + (w - dw) / 2, top, dw, dh);
}
/** What stands on a hex as a painted three-quarter prop (owner, 2026-10-02: the battle as in Heroes), by the ground. */
const PROP_OF: Record<string, (land: string) => string> = {
  M: () => 'prop.bt_mast', C: () => 'prop.bt_cannon', B: () => 'prop.bt_barrels', K: () => 'prop.bt_crates',
  // Owner, 2026-10-18: a barricade and an obstacle without their own picture in the view (an old server's) stand in so.
  Q: () => 'prop.bd_barrel_wall', L: () => 'prop.bd_capstan',
  R: (l) => (l === 'volcanic' ? 'prop.bt_lava' : l === 'graveyard' ? 'prop.bt_graves' : 'prop.bt_boulder'),
  P: (l) => (l === 'swamp' ? 'prop.bt_mangrove' : l === 'volcanic' || l === 'graveyard' || l === 'dead' ? 'prop.bt_deadtree' : 'prop.bt_palm'),
};
/** A prop's greatest width and height in hex widths. */
const PROP_BOX: Record<string, [number, number]> = {
  'prop.bt_mast': [0.95, 2.3], 'prop.bt_cannon': [1.25, 1.0], 'prop.bt_barrels': [1.0, 1.05], 'prop.bt_crates': [1.05, 1.05],
  'prop.bt_boulder': [1.15, 1.0], 'prop.bt_lava': [1.15, 1.0], 'prop.bt_graves': [1.1, 1.25], 'prop.bt_palm': [1.5, 2.5],
  'prop.bt_mangrove': [1.4, 1.7], 'prop.bt_deadtree': [1.4, 2.2],
};
function propArt(cell: string, land: string): string | null {
  const id = PROP_OF[cell]?.(land);
  return id && sprite(id) ? id : null;
}
/** Owner, 2026-10-18: a boarding's props by hex (the view's `props`: what stands, each deck her own pictures, and the
 *  clutter on open hexes); kept for the view it was made from. */
const propsByHex = new WeakMap<object, Map<number, string>>();
function propsOf(v: TacView): Map<number, string> {
  const key = v.props ?? EMPTY_PROPS;
  let m = propsByHex.get(key);
  if (!m) {
    m = new Map((v.props ?? []).map((p) => [p.h, `prop.${p.a}`]));
    propsByHex.set(key, m);
  }
  return m;
}
const EMPTY_PROPS: { h: number; a: string }[] = [];
/** The picture standing on hex `i`: the deck's own (if loaded), else the kind's. */
function propAtHex(v: TacView, i: number, land: string): string | null {
  const c = v.cells[i];
  const own = !v.land && !v.siege && !v.arena && TAC_BLOCKING.has(c as TacCell) ? propsOf(v).get(i) : undefined;
  return own && sprite(own) ? own : propArt(c, land);
}

/** The wood of a deck, drawn once: planks along the ship, seams, grain and nails. */
function plankTexture(dark: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d')!;
  const tones = dark ? ['#4a3624', '#503a26', '#453220', '#4d3823'] : ['#6b4b2c', '#72502f', '#664729', '#6e4d2d'];
  const ph = 12;
  for (let r = 0; r < 96 / ph; r++) {
    g.fillStyle = tones[r % tones.length];
    g.fillRect(0, r * ph, 96, ph);
    // Grain.
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const y = r * ph + 3 + k * 3 + ((r * 7 + k) % 2);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(30, y + 1.2, 60, y - 1.2, 96, y + 0.5);
      g.stroke();
    }
    // Seams between planks and the butt joints, staggered.
    g.fillStyle = 'rgba(18,10,4,0.75)';
    g.fillRect(0, r * ph + ph - 1, 96, 1);
    const off = (r * 37) % 96;
    g.fillRect(off, r * ph, 1, ph);
    g.fillRect((off + 48) % 96, r * ph, 1, ph);
    g.fillStyle = 'rgba(210,190,150,0.35)';
    for (const x of [off + 3, (off + 51) % 96]) {
      g.fillRect(x, r * ph + 3, 1.5, 1.5);
      g.fillRect(x, r * ph + ph - 5, 1.5, 1.5);
    }
  }
  // A light wash of wear.
  const grd = g.createRadialGradient(48, 48, 10, 48, 48, 70);
  grd.addColorStop(0, 'rgba(255,230,190,0.05)');
  grd.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 96, 96);
  return c;
}

export class TacticalPanel {
  private view: TacView | null = null;
  private send: (m: ClientMsg) => void;
  /** docs/35: fills the fallen's slot on a fight ashore's end (main.ts: the waystation's card). */
  onFallenSlot: ((root: HTMLElement) => void) | null = null;
  private now: () => number;
  private el: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  /** The pictures loaded when the background was painted, and when (assets.ts assetEpoch). */
  private bgEpoch = -1;
  private bgAt = 0;
  /** The field under the hexes is a painting (a deck or a ground): the marks on it are drawn lighter. */
  private painted = false;
  /** The hex's width, the stage, the board's corner, and its turn: 0 as the decks lie side by side, 1 upright with
   *  the boarders' deck below, −1 upright with the defenders' below (a phone held upright: your deck at the thumb). */
  private size = { w: 0, cw: 0, ch: 0, ox: 0, oy: 0, dpr: 1, rot: 0 as 0 | 1 | -1, bw: 0, bh: 0 };
  private key = '';
  private preview: number | null = null;
  private targeting: TacSpellId | 'innate' | 'ult' | 'skill' | null = null;
  /** Owner, 2026-10-18: the creatures' abilities being played (tacskillfx.ts), the magic shots in flight and landing,
   *  and the hex a leap or a summons is aimed at. */
  private skfx: SkFx[] = [];
  private magic: { kind: ShotKind; x0: number; y0: number; x1: number; y1: number; t0: number; dur: number; seed: number }[] = [];
  private castHex: number | null = null;
  /** The paths' moves being drawn over the field (docs/18). */
  private pathFx: PathFx[] = [];
  /** The order book open over the field (docs/17 H2: more pages than the panel holds). */
  private bookOpen = false;
  private bookTab: School | 'all' = 'all';
  private bookPage = 0;
  private info: number | null = null;
  private hover: number | null = null;
  private strikeArmed = 0;
  private ransomArmed = 0;
  private seen = 0;
  private floats: Float[] = [];
  /** The captains stepping in at their corners of the field (HoMM3's heroes): as the fight opens, and as each gives
   *  an order or her path's move. */
  private heroFx: { side: number; t0: number; dur: number; path?: string }[] = [];
  private bursts: Burst[] = [];
  private missiles: Missile[] = [];
  /** Each stack's walk (ui/tacwalk.ts): the hex it is bound for, the hexes it steps through, since when, how long, and
   *  whether it glides over them (a flier). One figure a stack: it walks, nothing stays behind at the hex it left. */
  private pos = new Map<number, { hex: number; path: number[]; t0: number; dur: number; fly: boolean }>();
  /** The ghost's own layer, laid over the field at its dimness (a figure's own alphas would show through otherwise). */
  private ghostLayer: HTMLCanvasElement | null = null;
  /** A figure's extra height this frame (a flier's glide), and the way it walks (screen x; 0 standing). */
  private liftNow = 0;
  private walkDx = 0;
  /** What the last frame drew (QA: one figure a stack, the ghost apart). */
  private drawn = { figures: new Map<number, number>(), ghosts: 0, path: 0, walking: [] as number[], boxes: new Map<number, [number, number, number, number]>() };
  private calmMq: MediaQueryList | null = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  /** A figure's blow, shot or flinch being played: since when, and toward where. */
  /** The plates of the figures being drawn, laid over them all at the end of the frame. */
  private plates: (() => void)[] | null = null;
  private act = new Map<number, Act[]>();
  private press: { x: number; y: number; t: number; timer: number; foe?: boolean; slid?: boolean; drag?: number; from?: number | null } | null = null;
  private planks: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  /** Every stack's name as last seen (the fallen are named in the feed too). */
  private names = new Map<number, string>();
  /** A phone (owner, 2026-10-03: «на телефоне в бою не должно быть ничего кроме игрового поля с существами»): a touch
   *  screen whose short side is a phone's, upright or on its side. The field alone fills it; round painted buttons
   *  stand at its edges (see padDom). */
  private phone = false;
  /** …held upright (its book one tall page). */
  private tall = false;
  /** On a phone: the «…» of the fight's own orders opened, and the round (its order, the captains, the feed) opened
   *  behind the face of the stack whose turn it is. */
  private moreOpen = false;
  private sheetOpen = false;
  /** On a phone: the room the buttons keep along the field's edges, so no hex lies under a thumb's button (CSS px). */
  private band = { l: 0, r: 0, t: 0, b: 0 };
  /** The room kept over the top row for its tallest figure, in hex widths (fit(); only grows within a fight). */
  private head = 0;
  /** The ground ashore the field was last fitted to (null: a ship's deck). */
  private ground: string | null = null;
  /** The special whose words are open on the stack's card (a phone has no hover for its title). */
  private spNote: string | null = null;
  /** On a phone (docs/23 items 59, 62): the stack's card or the book, as the kit's bottom sheet. */
  private sheetH: SheetHandle | null = null;
  private sheetKind: 'card' | 'book' | null = null;
  /** With a second tap asked (docs/23 item 57, the option): the foe tapped once, to be struck by the next tap. */
  private foeArmed: number | null = null;
  /** The end put away by its button (a battle at sea closes itself a moment later). */
  private endHidden = false;
  /** The end screen's words as last laid (it is laid anew only when they change), and when ashore its close was asked. */
  private endHtml = '';
  private closeAskAt = 0;
  /** An order's whole words (docs/23, 2026-10-09: the panel's pages cut them at two lines): beside a page of the panel
   *  or the book under the mouse or a key's focus, over a card of a phone's book held by a finger. One for the battle,
   *  over the sheets (in the body). */
  private wordsEl: HTMLElement | null = null;
  private wordsFor: HTMLElement | null = null;
  private wordsTimer = 0;
  /** Where the mouse rests over the battle (a page drawn anew under it is not «:hover» till the mouse moves). */
  private ptrAt = { x: -1, y: -1 };
  /** A finger's long press showed them: the click the browser makes of it does not give the order. */
  private wordsHeld = false;
  /** The screen's clock (owner, 2026-10-08: «сам бой должен быть плавнее по игре, там как-то слишком быстро всё
   *  перемещается»): what came in is played beat by beat (shared TAC_PACE, the server waits as long) — a view coming
   *  in meanwhile waits for it, and the field takes no order till it is played. */
  private busyUntil = 0;
  /** The counts shown while blows are being played: from each moment on, the count a stack had (a blow's fallen leave
   *  its count as the blow lands, not before). */
  private counts = new Map<number, { at: number; n: number }[]>();
  /** Stacks felled in what is being played: drawn till the blow that fells them lands, then fading out. */
  private fallen = new Map<number, { s: TacStackView; at: number; over?: { x: number; y: number } | null; fx?: boolean; splash?: boolean; dir?: number }>();
  /** The foe under the mouse or the finger and the hex she would strike it from (owner, 2026-10-08: «при наведении…
   *  сколько я убью и какой урон нанесу»), the preview over it. */
  private aimFoe: { t: number; from?: number } | null = null;
  /** When each event's beat begins on this screen (the feed tells a blow as it is played, not before). */
  private eventAt = new Map<number, number>();
  /** The battle's end stays on the field till its last blows are played and a moment more, though the sea closes it. */
  private endUntil = 0;
  private ptr: { x: number; y: number } | null = null;
  private tipKey = '';
  /** Tap → choose → act (owner, 2026-10-15: «сейчас ты просто тапаешь и сразу идешь. А я хочу чтобы был тап и выбор
   *  действия»): a tap only picks — a hex to walk to (`preview`), a foe (`foeArmed`, struck from `armFrom`), her own
   *  stack whose turn it is (`selfPick`: defend, wait, the officer's word), or the stack an aimed order or path move is
   *  for (`castOn`) — and the little menu beside it (`.tb-pick`) gives the order; a second tap on the same thing gives
   *  its first. */
  private selfPick = false;
  private castOn: number | null = null;
  private armFrom: number | undefined = undefined;
  private pickKey = '';
  /** When each view came to the screen (performance.now, s): the battle's clock (TacView.now) runs on from there by the
   *  screen's own — real seconds, whatever an admin /speed does to the world's. */
  private arrived = new WeakMap<TacView, number>();
  /** Owner, 2026-10-16: a portrait tapped in the order bar (its stack ringed; a foe's threat shaded). */
  private qFocus: number | null = null;
  /** The order bar's chips where they stood (a stack that jumps ahead or waits glides to its new place). */
  private qRects = new Map<string, number>();
  /** Deployment (owner, 2026-10-16): her stack picked to be set on a hex. */
  private dSel: number | null = null;
  /** The battle log (owner, 2026-10-16: «Журнал боя»): every event of this fight in words, by its number. */
  private journal = new Map<number, string>();
  /** The threat zones last reckoned (owner, 2026-10-16), by the view and the stacks asked. */
  private threatMemo: { key: string; hit: Set<number>; range: Set<number> } | null = null;
  /** A kept fight played again (owner, 2026-10-16: «Повтор»): its opening view, its steps, the next to show. */
  private rp: { base: TacView; frames: TacReplayFrame[]; k: number; log: TacEvent[]; seq: number } | null = null;
  /** The real battle's close held while a replay plays over it. */
  replaying(): boolean {
    return !!this.rp;
  }

  // ------------------------------------------------------------------ docs/25 §3: the boarding's looks
  /** The field's clock: the battle's, held through a hit-stop (item 1); the knocks (item 2); the particles. */
  private clock = new FieldClock();
  private shake = new FieldShake();
  private parts = new Parts();
  /** The field's time this frame (performance ms, behind the battle's through a hit-stop). */
  private ft = 0;
  private ftWas = 0;
  /** What the player asked of motion, and how much this screen draws (a phone the lighter field). */
  private mo: Motion = { still: false, shake: true, flash: 1 };
  private lv: FxLevel = fxLevel(false, false);
  /** The weather and the hour off the sea (main.ts feeds it; none: a clear day). */
  sky: () => { weather?: string; fog?: number; night?: number; wind?: [number, number] } | null = () => null;
  private sk: Sky = skyOf('breeze', 0, 0, undefined);
  /** The camera this frame (CSS px): the knock, and the zoom about a point (the opening, an ultimate, the end). */
  private cam = { x: 0, y: 0, k: 1, px: 0, py: 0 };
  /** Each deck's rise and fall this frame (board px; item 3), and the boarded deck's slide in as the grapples bite. */
  private roll: [number, number] = [0, 0];
  private slide = 0;
  /** The decks' boxes and the water between them (board px), for the field laid out now. */
  private boxes: [{ x0: number; y0: number; x1: number; y1: number } | null, { x0: number; y0: number; x1: number; y1: number } | null] = [null, null];
  private gap: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** The sea alone, under the decks (item 17: it shifts with the roll). */
  private seaLayer: HTMLCanvasElement | null = null;
  /** Lights of a moment over the field (a muzzle's, a blast's: item 9), and the lanterns of this frame. */
  private lights: { x: number; y: number; t0: number; dur: number; r: number; rgb: string; a: number }[] = [];
  /** The procs being drawn (ui/tacprocs.ts). */
  private procs: Proc[] = [];
  /** The battle's end heard (its fanfare or its fall), once a fight. */
  private endHeard = false;
  private startHeard = false;
  private mineHeard = false;
  private lamps: { x: number; y: number }[] = [];
  /** The marks the fight leaves on the decks (item 7), laid on the deck's painting as their blows land. */
  private decals: { at: number; k: DecalKind; hex: number; dx: number; dy: number; seed: number; done: boolean }[] = [];
  /** Each plate's count rolling down (item 15). */
  private rolls = new Map<number, { from: number; to: number; t0: number; shown: number }>();
  /** The opening (item 11): the grapples, the ropes, the planks falling, the first over. */
  private intro: { t0: number; dur: number; dust: boolean } | null = null;
  /** The opening's length (ms): the QA kit slows it to shoot its moments (tools/mobile/fight/boardvfx.mjs). */
  introMs = INTRO_MS;
  /** A captain gathering herself before an order (item 13). */
  private charges: { side: number; t0: number; rgb: string }[] = [];
  /** The end (item 20): the winners' arms up, the loser's colours struck, the camera drawn back, the smoke clearing. */
  private finale: { t0: number; winner: 0 | 1; why: string } | null = null;
  /** The powder smoke hanging over the field as the fight goes on (0–0.35), cleared at the end. */
  private haze = 0;
  /** Each walk's last step (item 19: a splash or a puff at each footfall). */
  private steps = new Map<number, number>();
  /** The fires' embers and smoke owed this frame (item 18). */
  private emit = 0;
  /** What the looks did this fight, for the QA kit: holds, knocks (and the hardest, px), falls (over the side), sparks,
   *  schools, ultimates, footfalls. */
  private tally = { stops: 0, knocks: 0, maxKnock: 0, falls: 0, overboard: 0, sparks: 0, schools: 0, ults: 0, steps: 0, procs: 0 };

  /** Her purse (main.ts): a ransom she cannot pay is shown, and why, but not offered (docs/23 item 93: the wheel
   *  offered «Откуп 340» to an empty purse, the confirm sheet, then nothing). */
  purse: () => number = () => Infinity;
  /** docs/25 item 64: the captains' faces drawn on the field (her portrait on her stacks' plates). */
  private capImgs = new Map<string, HTMLImageElement>();

  /** docs/25 item 64: the captains of a side in a group's boarding (her own at slot 0, then her allies). */
  private caps(v: TacView, x: 0 | 1): TacAllyView[] {
    return (v.allies ?? []).filter((a) => a.side === x).sort((p, q) => p.slot - q.slot);
  }
  /** The captain whose stack she is (in a group's boarding). */
  private capOf(v: TacView, s: TacStackView): TacAllyView | undefined {
    return v.allies?.find((a) => a.side === s.side && a.slot === (s.own ?? 0));
  }
  /** Your slot on your side (0: you are its own captain; -1: you come aboard as the next round opens). */
  private mySlot(v: TacView): number {
    return v.slot ?? 0;
  }
  /** A side that fights as a group (her stacks wear their captains' colours and faces). */
  private grouped(v: TacView, x: 0 | 1): boolean {
    return (v.allies ?? []).some((a) => a.side === x && a.slot > 0);
  }
  /** Whose turn it is, in words: yours, an ally's (by name), the auto-battle's, or hers. */
  private turnWord(v: TacView): string {
    const act = v.stacks.find((s) => s.id === v.active);
    if (v.over) return '';
    if (v.mine) return L('yourTurn');
    if (!act || act.side !== v.you) return L('theirTurn');
    const c = this.capOf(v, act);
    if (c && (act.own ?? 0) !== this.mySlot(v)) return c.auto ? `${L('autoTurn')} · ${personName(c.name)}` : L('allyTurn', { name: personName(c.name) });
    return L('autoTurn');
  }
  /** A captain's face as an image for the field (loaded once). */
  private capImg(a: TacAllyView): HTMLImageElement | null {
    const id = capPortrait(a);
    let img = this.capImgs.get(id);
    if (!img) {
      const url = portraitUrl(id.replace(/^portrait\./, '')) ?? assetUrl(id);
      if (!url) return null;
      img = new Image();
      img.src = url;
      this.capImgs.set(id, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }
  /** A captain's face in a round frame (the DOM's; her colour, --cap, is her holder's). */
  private capFaceHtml(a: TacAllyView, cls: string): string {
    const id = capPortrait(a);
    const url = portraitUrl(id.replace(/^portrait\./, '')) ?? assetUrl(id);
    return `<span class="${cls}" ${url ? faceAttrs(id, url) : ''}></span>`;
  }
  /** docs/25 item 64: the other captains of a side beside the one shown for it (yours: you; hers: her own) — each her
   *  face in her colour, her men, her clock in her title; gold round the one whose stack is on its turn. `names`: a
   *  desk's panel writes her name beside her face (a phone's field carries no words). */
  private capsRow(v: TacView, x: 0 | 1, cls: string, names: boolean): string {
    if (!this.grouped(v, x)) return '';
    const shown = x === v.you ? Math.max(0, this.mySlot(v)) : 0;
    const act = v.stacks.find((s) => s.id === v.active);
    const list = this.caps(v, x).filter((a) => a.slot !== shown);
    const items = list.map((a) => {
      const turn = !v.over && !!act && act.side === x && (act.own ?? 0) === a.slot;
      const b = this.bankNow(v, x, a.slot);
      const men = L('men', { n: a.men, m: a.menStart });
      const who = personName(a.name);
      const tip = b >= 0 ? L('cap.tip', { name: who, men, t: this.mmss(b) }) : L('cap.tipNo', { name: who, men });
      const face = `<span class="tb-cap${turn ? ' turn' : ''}${a.auto ? ' auto' : ''}" style="--cap:${capCol(v, x, a.slot)}" title="${esc(tip)}" aria-label="${esc(tip)}">${this.capFaceHtml(a, 'tb-capf')}<b>${a.men}</b></span>`;
      return names ? `<span class="tb-capn">${face}<i>${esc(who)}</i></span>` : face;
    });
    const coming = names ? (v.coming ?? []).filter((c) => c.side === x).map((c) => personName(c.name)) : [];
    if (!items.length && !coming.length) return '';
    return `<div class="${cls} ${x === v.you ? 'you' : 'foe'}">${items.join('')}${coming.length ? `<em class="tb-coming">${esc(L('coming', { list: coming.join(', ') }))}</em>` : ''}</div>`;
  }
  /** docs/25 item 64: her portrait in a disc of her colour (her stacks' plates). */
  private capDisc(g: CanvasRenderingContext2D, v: TacView, a: TacAllyView, cx: number, cy: number, r: number): void {
    g.save();
    g.fillStyle = '#15110d';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    const img = this.capImg(a);
    if (img) {
      g.save();
      g.beginPath();
      g.arc(cx, cy, r - 1, 0, Math.PI * 2);
      g.clip();
      // Head and shoulders: the top of the portrait.
      const s = Math.min(img.naturalWidth, img.naturalHeight * 0.8);
      g.drawImage(img, (img.naturalWidth - s) / 2, img.naturalHeight * 0.04, s, s, cx - r, cy - r, r * 2, r * 2);
      g.restore();
    }
    g.strokeStyle = capCol(v, a.side, a.slot);
    g.lineWidth = Math.max(1.5, r * 0.22);
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  constructor(send: (m: ClientMsg) => void, now: () => number) {
    this.send = send;
    this.now = now;
    this.parts.onLand = (p) => this.landed(p);
  }

  /** The battle's pace on this screen: 2 under «Ускорить ×2» (docs/23 item 60) — hers, or the other captain's (the
   *  server plays the sea's turns at the quicker one asked, and this screen keeps to the server's clock). */
  private speed(v: TacView | null = this.view): number {
    return settings().tacFast || !!v?.heroes.some((h) => h.fast) ? 2 : 1;
  }

  /** What came in is still being played on the field. */
  private busy(): boolean {
    return performance.now() < this.busyUntil;
  }

  /** A touch screen: a phone (375×812 upright, 812×375 or 932×430 on its side) and a tablet alike (owner, 2026-10-07: «на
   *  планшете такое же управление надо сделать»): the field over the screen, the round buttons and the book in its
   *  corners, the two captains in its top corners. A desk keeps the captains in one band at the top over the field. */
  private isPhone(): boolean {
    return document.body.classList.contains('touch');
  }

  get open(): boolean {
    return this.view !== null;
  }

  /** The battle's end shown on the field with its last blows played (main.ts plays the victory's or the defeat's film
   *  then, not over the blows still being played): the view, else null. */
  endShown(): TacView | null {
    if (this.view?.replay) return null; // a replay's end plays no film
    // docs/25 item 20: the end's own moment (the winners' arms up, the loser's colours struck) is seen before the film.
    return this.view?.over && !this.busy() && (this.mo.still || performance.now() > this.busyUntil + 1800) ? this.view : null;
  }

  /** The effects alive now, for the QA kit (tools/mobile/fight/boardvfx.mjs): the knock (px), a hit-stop, the falls, the
   *  particles, the decks' marks, the opening, an ultimate, the end, the weather drawn. */
  fxStats(): Record<string, unknown> {
    const t = performance.now();
    const k = this.shake.at(t);
    return {
      shake: +Math.hypot(k.x, k.y).toFixed(2), stop: this.clock.held(t), zoom: +this.cam.k.toFixed(3), parts: this.parts.list.length,
      dying: [...this.fallen.values()].filter((f) => this.ft >= f.at).length, overboard: [...this.fallen.values()].filter((f) => this.ft >= f.at && f.over).length,
      decals: this.decals.filter((d) => d.done).length, intro: !!this.intro, ult: this.pathFx.some((f) => f.ult), finale: !!this.finale,
      roll: this.roll.map((r) => +r.toFixed(2)), rolling: [...this.rolls.values()].filter((r) => r.from !== r.to && t - r.t0 < ROLL_MS).length,
      tally: { ...this.tally }, edge: this.view ? this.view.stacks.filter((s) => this.overboardTo(s, this.view!)).length : 0,
      sky: { rain: this.sk.rain, fog: +this.sk.fog.toFixed(2), night: +this.sk.night.toFixed(2), storm: this.sk.storm }, haze: +this.haze.toFixed(2), level: this.lv, still: this.mo.still,
    };
  }

  render(v: TacView | null): void {
    // Owner, 2026-10-16 («Повтор»): a kept fight played over the field — a real fight coming in puts it away.
    if (this.rp) {
      if (v && !v.over) this.stopReplay();
      else v = this.rpView;
    }
    const root = $('board-tac');
    // A fight ashore put away and still on the field: its close asked again (QA 2026-10-22 — never left on a field she
    // has closed).
    if (v?.over && v.land && !v.replay && this.endHidden && this.closeAskAt && performance.now() - this.closeAskAt > 2500) {
      this.closeAskAt = performance.now();
      this.send({ t: 'lair', action: 'close' });
    }
    if (v && !this.arrived.has(v)) this.arrived.set(v, performance.now() / 1000);
    // A view with more of the battle in it waits while the last is still being played (owner, 2026-10-08: every turn
    // of hers seen whole — who moved, who struck whom, how many fell); one with nothing new comes in at once.
    if (v && this.view && v !== this.view && this.el && this.busy() && v.log.some((e) => e.i > this.seen)) {
      this.tick();
      this.draw();
      return;
    }
    // The battle's end closed by the sea while it is still being played (or just shown, or under the victory's film):
    // it stays till then and a moment more, so the reckoning is seen.
    // Owner, 2026-10-16: the reckoning stays till she puts it away (its button, its cross, Esc) — «Почему» and «Повтор»
    // must be there to tap — standing over the windows that follow the fight (the prize, the loss) once the film is
    // done; a new fight coming in puts it away at once.
    if (v && !v.over && this.view?.over && !this.view.replay && this.el) {
      this.endHidden = true;
      this.busyUntil = this.endUntil = 0;
      this.render(null);
    }
    if (!v && this.view?.over && this.el && !this.endHidden && !this.view.replay) {
      const film = !!document.querySelector('.film');
      root.classList.toggle('held', !film && performance.now() >= this.busyUntil);
      this.tick();
      this.draw();
      return;
    }
    root.classList.remove('held');
    const was = this.view;
    this.view = v;
    document.body.classList.toggle('tac', !!v);
    document.body.classList.toggle('tac-over', !!v?.over);
    root.classList.toggle('rp', !!v?.replay); // a replay asked for stands over the windows after the fight
    // A phone turned, or a window narrowed under a finger: the field and its buttons laid out afresh.
    const phone = !!v && this.isPhone();
    const tall = phone && innerHeight > innerWidth;
    if (phone !== this.phone || tall !== this.tall) {
      if (phone !== this.phone) this.moreOpen = this.sheetOpen = false;
      this.phone = phone;
      this.tall = tall;
      document.body.classList.toggle('tac-ph', phone);
      this.key = '';
    }
    if (!v) {
      if (this.el) {
        root.classList.add('hidden');
        root.innerHTML = '';
        this.el = this.canvas = null;
        this.key = '';
        // The next fight builds a new canvas: its size is measured afresh, or a second boarding in the same window kept a
        // bare 300×150 board (QA, 2026-10-04).
        this.size = { w: 0, cw: 0, ch: 0, ox: 0, oy: 0, dpr: 1, rot: 0, bw: 0, bh: 0 };
        this.band = { l: 0, r: 0, t: 0, b: 0 };
        this.bgKey = '';
        this.pos.clear();
        this.act.clear();
        this.counts.clear();
        this.fallen.clear();
        this.eventAt.clear();
        this.busyUntil = this.endUntil = 0;
        this.aimFoe = this.ptr = null;
        this.tipKey = '';
        this.floats = [];
        this.bursts = [];
        this.missiles = [];
        this.skfx = [];
        this.magic = [];
        this.pathFx = [];
        // docs/25 §3: the looks of this fight let go.
        this.clock.clear();
        this.shake.clear();
        this.parts.clear();
        this.lights = [];
        this.procs = [];
        this.decals = [];
        this.rolls.clear();
        this.steps.clear();
        this.charges = [];
        this.intro = this.finale = null;
        this.haze = 0;
        this.seaLayer = null;
        this.head = 0;
        this.tally = { stops: 0, knocks: 0, maxKnock: 0, falls: 0, overboard: 0, sparks: 0, schools: 0, ults: 0, steps: 0, procs: 0 };
        this.seen = 0;
        this.journal.clear();
        this.qFocus = this.dSel = null;
        this.qRects.clear();
        this.threatMemo = null;
        this.preview = this.targeting = this.info = null;
        this.moreOpen = this.sheetOpen = this.bookOpen = false;
        this.spNote = null;
        this.closeSheet();
        this.hideWords();
        this.clearPick();
        this.pickKey = '';
        this.endHidden = false;
        this.endHtml = '';
        this.closeAskAt = 0;
      }
      return;
    }
    if (!this.el) this.build(root);
    if (v !== was) this.onView(v, was);
    // The panels laid out afresh for a phone come and gone, or turned, between two views.
    else if (!this.key) this.dom(v);
    this.tick();
    this.draw();
  }

  private build(root: HTMLElement): void {
    root.classList.remove('hidden');
    // The open book lies over the whole battle, not inside the field: the field's box hides what runs past its edge, and
    // at 1500×600 the book's top row stood 8–9 px over it (docs/19 E19, QA 2026-10-09).
    root.innerHTML = `<div class="tb-root">
      <div class="tb-hero you"></div><div class="tb-mid"></div><div class="tb-hero foe"></div>
      <div class="tb-queue" aria-label="${esc(L('order.label'))}"></div>
      <div class="tb-stage"><canvas class="tb-board"></canvas><div class="tb-pv hidden" role="status"></div><div class="tb-pick hidden" role="menu"></div><div class="tb-card hidden"></div><div class="tb-banner hidden"></div></div>
      <div class="tb-feed"><div class="tb-hint"></div><div class="tb-lines"></div></div>
      <div class="tb-spells"></div>
      <div class="tb-acts"></div>
      <div class="tb-pad"></div>
      <div class="tb-book hidden"></div>
    </div>`;
    this.el = root.querySelector('.tb-root');
    // QA 2026-10-22: a button that cannot be used now looks it (dimmed) and, tapped, says why — a disabled one took the
    // tap in silence. Caught before the button's own handler.
    for (const sel of ['.tb-pad', '.tb-acts']) {
      this.el!.querySelector(sel)!.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('[aria-disabled="true"]');
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        this.notice(b.dataset.why || L('off.now'));
      }, true);
    }
    // An order's whole words: the mouse resting on a page of the panel or the book, or a key's focus on it.
    const PAGE = '.tb-spells [data-spell], .tb-spells [data-move], .tb-book [data-spell]';
    const el = this.el!;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.ptrAt = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = (e.target as HTMLElement).closest<HTMLElement>(PAGE);
      if (b && b !== this.wordsFor) this.wordsSoon(b);
    });
    el.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = (e.target as HTMLElement).closest<HTMLElement>(PAGE);
      if (b && !b.contains(e.relatedTarget as Node | null)) this.hideWords();
    });
    el.addEventListener('pointerdown', () => this.hideWords());
    el.addEventListener('focusin', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(PAGE);
      if (b && b.matches(':focus-visible')) this.showWords(b);
    });
    el.addEventListener('focusout', () => this.hideWords());
    this.canvas = root.querySelector('canvas');
    const deck = assetUrl('bg.boarding');
    if (deck) this.el!.style.setProperty('--tb-deck', `url('${deck}')`);
    const c = this.canvas!;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', () => this.cancelPress());
    c.addEventListener('pointerleave', () => {
      this.hover = null;
      if (this.foeArmed === null) this.aimFoe = null;
      delete c.dataset.cur;
      this.cancelPress();
    });
    c.addEventListener('pointermove', (e) => this.move(e));
    // The field answers a finger by its pointer events alone: the mouse's click the browser makes up after a touch
    // would land on the card the tap (or the long press) has just opened under the finger, and close it at once.
    c.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const h = this.hexAt(e);
      const s = h !== null ? this.stackAt(h) : undefined;
      // A finger's long press opens the card by its own clock (down): the menu the browser asks for after it must not
      // close it again.
      if (s || !this.phone) this.showInfo(s?.id ?? null);
    });
    // The choice beside what was tapped (owner, 2026-10-15): its button gives the order.
    const pick = root.querySelector<HTMLElement>('.tb-pick')!;
    pick.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pk]');
      if (b && !(b as HTMLButtonElement).disabled) this.pickAct(b.dataset.pk!);
    });
    pick.addEventListener('contextmenu', (e) => e.preventDefault());
    root.querySelector('.tb-card')!.addEventListener('click', (e) => {
      // A special's name on the card opens its words there (a finger has no hover for its title); the rest closes it.
      const sp = (e.target as HTMLElement).closest<HTMLElement>('[data-spnote]');
      if (sp) {
        this.spNote = this.spNote === sp.dataset.spnote ? null : sp.dataset.spnote!;
        this.showInfo(this.info);
        return;
      }
      this.showInfo(null);
    });
  }

  // ------------------------------------------------------------------ a new view from the server

  private onView(v: TacView, was: TacView | null): void {
    // What happened since the last view is played beat by beat (owner, 2026-10-08: «сам бой должен быть плавнее… там
    // как-то слишком быстро всё перемещается, непонятно даже»; shared TAC_PACE, the server waits as long): each walk hex
    // by hex round what stood on the field (a flier glides over), then each blow — the lunge, the struck stack's flash
    // and its numbers as it lands, the answer a beat of its own after a breath — so a foe's turn reads whole: who moved,
    // who struck whom, how many fell. Less motion asked: the same clock, no walks or lunges.
    const t = performance.now();
    const calm = this.calm();
    this.looks();
    // The battle's end shows its last blows only (a quick combat's whole fight is not played again), as the server holds it.
    // docs/19 E5: a siege opens with the ship's broadside and the round's first stones and shots, played as it opens.
    const fresh = (was ? v.log.filter((e) => e.i > this.seen) : v.siege ? v.log.filter((e) => e.k === 'siege') : []).slice(v.over ? -TAC_END_WINDOW : -TAC_PLAY_WINDOW);
    const { beats, total } = tacSchedule(fresh, this.speed(v));
    const ms = (sec: number) => t + sec * 1000;
    // Where each stack stands and how many it has as the play goes on.
    const at = new Map((was ?? v).stacks.map((s) => [s.id, s.hex]));
    const cnt = new Map((was ?? v).stacks.map((s) => [s.id, s.count]));
    const known = new Map([...(was?.stacks ?? []), ...v.stacks].map((s) => [s.id, s]));
    const drops = new Map<number, { at: number; n: number }[]>();
    const died = new Map<number, number>();
    let lastSpell = 0;
    fresh.forEach((e, i) => {
      const b = beats[i];
      if (e.k === 'move' && e.s !== undefined && e.hex !== undefined) {
        const from = at.get(e.s) ?? this.pos.get(e.s)?.hex ?? e.hex;
        const s = known.get(e.s);
        const fly = e.id === 'fly' || e.id === 'sk' || !!s?.sp.includes('flying');
        const stand = [...at].map(([id, hex]) => ({ id, hex, count: cnt.get(id) ?? 0 }));
        const path = fly || calm ? null : walkPath(v.cells, stand, e.s, from, e.hex, !!s?.sp.includes('diving'), s?.side === 1);
        this.pos.set(e.s, { hex: e.hex, path: path ?? [from, e.hex], t0: ms(b.at), dur: calm ? 0 : b.dur * 1000, fly: fly && !calm });
        at.set(e.s, e.hex);
      }
      // A blow's fallen leave its count as it lands.
      const struck = e.k === 'hit' || e.k === 'shot' || e.k === 'ret' || (e.k === 'order' && e.t !== undefined) || (e.k === 'siege' && e.t !== undefined) ? e.t : e.k === 'burn' || e.k === 'poison' ? e.s : undefined;
      if (struck !== undefined && e.kills) {
        const n = Math.max(0, (cnt.get(struck) ?? 0) - e.kills);
        cnt.set(struck, n);
        const list = drops.get(struck) ?? [];
        list.push({ at: ms(b.impact), n });
        drops.set(struck, list);
      }
      if (e.k === 'die' && e.s !== undefined) died.set(e.s, ms(b.impact));
      if (e.k === 'spell' || e.k === 'innate' || e.k === 'ult' || e.k === 'boss' || e.k === 'skill') lastSpell = ms(b.impact);
      this.eventAt.set(e.i, ms(e.k === 'hit' || e.k === 'shot' || e.k === 'ret' || e.k === 'siege' ? b.impact : b.at));
      if (was) this.mark(e, v, was, ms(b.at), ms(b.impact));
      else if (e.k === 'siege') this.siegeMark(e, v, ms(b.at), ms(b.impact));
    });
    // The counts shown till the play is over: as it stood, then after each blow as it lands; a move of the captains'
    // that felled or raised men tells its count as it lands, the rest as the play ends.
    const end = ms(total);
    for (const s of v.stacks) {
      const list = drops.get(s.id) ?? [];
      if (cnt.has(s.id) && cnt.get(s.id) !== s.count) list.push({ at: lastSpell || end, n: s.count });
      if (list.length && was) this.counts.set(s.id, [{ at: 0, n: was.stacks.find((x) => x.id === s.id)?.count ?? s.count }, ...list]);
    }
    // The fallen stay on the field till the blow that fells them lands, then fade.
    for (const s of was?.stacks ?? []) {
      if (v.stacks.some((x) => x.id === s.id)) continue;
      const when = died.get(s.id) ?? (lastSpell || t);
      this.fallen.set(s.id, { s: { ...s, hex: at.get(s.id) ?? s.hex }, at: when });
      const list = drops.get(s.id);
      if (list?.length) this.counts.set(s.id, [{ at: 0, n: s.count }, ...list]);
    }
    // A stack set down elsewhere with no walk told (a move of the deep): it glides there.
    for (const s of v.stacks) {
      const p = this.pos.get(s.id);
      if (!p) this.pos.set(s.id, { hex: s.hex, path: [s.hex], t0: 0, dur: 0, fly: false });
      else if (p.hex !== s.hex) this.pos.set(s.id, { hex: s.hex, path: [p.hex, s.hex], t0: t, dur: calm ? 0 : glideMs(hexDist(p.hex, s.hex), this.speed(v)), fly: !calm });
    }
    this.busyUntil = Math.max(this.busyUntil, end);
    if (v.over && !was?.over) {
      this.endUntil = this.busyUntil + 3500;
      // docs/25 item 20: the end's moment, once its last blows are played.
      this.finale = { t0: this.busyUntil, winner: v.over.winner, why: v.over.why };
    }
    if (this.eventAt.size > 80) for (const k of [...this.eventAt.keys()].slice(0, this.eventAt.size - 60)) this.eventAt.delete(k);
    if (!was) {
      this.heroFx = [0, 1].map((side) => ({ side, t0: performance.now() + 400 + side * 250, dur: 1900 }));
      this.endHidden = false;
      // docs/25 item 11: the opening as the battle opens (a tap skips it; none with «меньше движения», none ashore).
      if (!this.mo.still && !v.land && !v.siege && !v.arena && !v.over) this.intro = { t0: performance.now(), dur: this.introMs, dust: false };
      // «Ускорить ×2» is kept from the last battle (docs/23 item 60).
      if (settings().tacFast && !v.heroes[v.you].fast && !v.over && !v.replay) this.order({ a: 'pace', fast: true });
      this.seen = v.log.length ? v.log[v.log.length - 1].i : 0;
    }
    if (was && v.log.length) this.seen = Math.max(this.seen, v.log[v.log.length - 1].i);
    for (const s of v.stacks) this.names.set(s.id, `${stackName(s)} (${L(s.side === v.you ? 'ours' : 'theirs')})`);
    queueMicrotask(() => this.logRefresh());
    // Owner, 2026-10-16 («Журнал боя»): every event of the fight in words, as it came.
    for (const e of v.log) {
      if (this.journal.has(e.i)) continue;
      const w = e.k === 'move' ? L('log.move', { a: this.names.get(e.s ?? -1) ?? '…' }) : this.words(e, v);
      if (w) this.journal.set(e.i, w);
    }
    if (this.journal.size > 800) for (const k of [...this.journal.keys()].slice(0, this.journal.size - 800)) this.journal.delete(k);
    // A new turn, or anything played since (her stack's second turn, an order given): the choice made for the last is let go.
    const last = (x: TacView | null) => (x?.log.length ? x.log[x.log.length - 1].i : 0);
    if (!v.mine || v.active !== was?.active || last(v) !== last(was)) {
      this.clearPick();
      this.aimFoe = null;
      if (!v.mine) this.targeting = null;
    }
    if (this.preview !== null && !v.reach.includes(this.preview)) this.preview = null;
    if (this.foeArmed !== null && !v.melee.includes(this.foeArmed) && !v.shoot.includes(this.foeArmed)) this.foeArmed = null;
    if (this.castOn !== null && !(this.skillHexAim(v) ? (v.skillAim ?? []).includes(this.castOn) : v.stacks.some((s) => s.id === this.castOn))) this.castOn = null;
    this.dom(v);
  }

  /** The count a stack shows now: while its blows are being played, the count it had before each lands. */
  private countNow(s: TacStackView, t: number): number {
    const list = this.counts.get(s.id);
    if (!list) return s.count;
    if (t >= list[list.length - 1].at + 50) {
      this.counts.delete(s.id);
      return s.count;
    }
    let n = list[0].n;
    for (const x of list) if (x.at <= t) n = x.n;
    return n;
  }

  /** A figure's act to play (a stack struck, then answering, plays both in turn). */
  private addAct(id: number, a: Act): void {
    const list = this.act.get(id) ?? [];
    list.push(a);
    this.act.set(id, list);
  }

  /** The act a figure plays now (the latest begun that is not over), the spent ones let go. */
  private actNow(id: number, t: number): Act | undefined {
    const list = this.act.get(id);
    if (!list) return undefined;
    const live = list.filter((a) => actEnd(a) > t);
    if (!live.length) {
      this.act.delete(id);
      return undefined;
    }
    if (live.length !== list.length) this.act.set(id, live);
    let now: Act | undefined;
    for (const a of live) if (a.t0 <= t && (!now || a.t0 >= now.t0)) now = a;
    return now;
  }

  /** A number or a name over a spot: lifted a line clear of those still floating over the same spot, so two moves on
   *  one stack («Гранаты» and «Зов глубин») read one over the other, not on top of each other. */
  private addFloat(f: Float): void {
    const w = this.size.w || 30;
    const line = (f.big ? Math.max(18, w * 0.62) : Math.max(13, w * 0.42)) * Math.max(1, f.size ?? 1);
    const base = f.y;
    const busy = this.floats.filter((o) => !!o.big === !!f.big && Math.abs(o.x - f.x) < w * 1.1 && Math.abs((o.base ?? o.y) - base) < line * 0.8 && Math.abs(o.t0 - f.t0) < (f.big ? 1500 : 1000));
    let k = 0;
    while (busy.some((o) => Math.abs(o.y - (base - k * line)) < line * 0.8)) k++;
    this.floats.push({ ...f, base, y: base - k * line });
  }

  /** One thing that happened, played on the field from `t` (its blow landing at `hit`, performance time): the figures'
   *  lunge and flinch, the struck stack's flash, the numbers over it, the shots in flight, the bursts. */
  private mark(e: TacEvent, v: TacView, was: TacView, t: number, hit = t): void {
    const hexOf = (id?: number) => (id === undefined ? undefined : (v.stacks.find((s) => s.id === id) ?? was.stacks.find((s) => s.id === id))?.hex);
    const at = (hex?: number) => (hex === undefined ? null : this.center(hex));
    const w = this.size.w || 30;
    // The sound pass (owner, 2026-10-16): each thing heard as it lands (the cue keeps a least gap a kind: a sweep's six
    // blows are one sound).
    const ahead = (x: number) => x - performance.now();
    if (e.k === 'hit' || e.k === 'ret') {
      // (the sound design, 2026-11-01: a beast's blow is its roar or bite, the drowned's a moan, under the steel)
      const by = (v.stacks.find((x) => x.id === e.s) ?? was.stacks.find((x) => x.id === e.s))?.unit;
      const voice = blowVoice(by ? UNITS[by] : null, e.i);
      if (voice === 'roar') cue('roar', ahead(hit) - 60);
      else if (voice === 'bite') cue('bite', ahead(hit) - 60);
      else if (voice === 'moan') cue('moan', ahead(hit) - 60);
      cue('blow', ahead(hit));
      if (e.kills) cue('death', ahead(hit) + 120);
    } else if (e.k === 'shot') {
      cue('shot', ahead(t + 40));
      if (e.kills) cue('death', ahead(hit) + 120);
    } else if (e.k === 'die') cue('death', ahead(t));
    else if (e.k === 'move') cue('step', ahead(t));
    else if (e.k === 'morale') cue('rally', ahead(t));
    else if (e.k === 'fear') cue('fear', ahead(t));
    else if (e.k === 'regen') cue('heal', ahead(t));
    else if (e.k === 'spell' || e.k === 'skill') cue('spell', ahead(t));
    if (e.k === 'hit' || e.k === 'shot' || e.k === 'ret') {
      const c = at(e.hex ?? hexOf(e.t));
      // The figures: the striker winds up and lunges, at full stretch as the blow lands (a shooter's piece kicks back
      // as it fires); the struck flashes and flinches as it lands.
      const from = at(hexOf(e.s));
      const spill = e.id === 'breath' || e.id === 'chain' || e.id === 'blast' || e.id === 'sk';
      if (from && c && e.s !== undefined && !spill) {
        const len = Math.hypot(c.x - from.x, c.y - from.y) || 1;
        this.addAct(e.s, { k: e.k === 'shot' ? 'shot' : 'atk', t0: t, hit, dx: (c.x - from.x) / len, dy: (c.y - from.y) / len });
      }
      if (e.t !== undefined) this.addAct(e.t, { k: 'hurt', t0: hit, hit, dx: from && c ? Math.sign(c.x - from.x) || 1 : 1, dy: 0 });
      // docs/25 §3: the blow's weight on the field — the knock by the share of her army it takes (item 2), the field
      // held a moment on a heavy one (item 1), steel's sparks where blades meet and an answer's parry (item 10).
      const tgt = e.t !== undefined ? was.stacks.find((x) => x.id === e.t) ?? v.stacks.find((x) => x.id === e.t) : undefined;
      const share = tgt && e.dmg ? e.dmg / this.armyHp(was, tgt.side) : 0;
      // (2026-10-16: a lucky blow and one that fells men weigh as a heavy one — the knock and a 70 ms hold at least;
      // the field's clock only, never the turn's timer or the buttons)
      const heavy = !!e.dmg && (!!e.kills || v.log.some((x) => x.k === 'luck' && x.s === e.s && x.i === e.i - 1) || was.log.some((x) => x.k === 'luck' && x.s === e.s && x.i === e.i - 1));
      if (c) {
        this.shake.kick(hit, heavy ? Math.max(share, 0.06) : share, from ? c.x - from.x : 1, from ? c.y - from.y : 0);
        const hold = heavy ? Math.max(70, stopMs(share)) : stopMs(share);
        this.clock.stop(hit, hold);
        if (hold && !this.clock.off) this.tally.stops++;
        if (share >= 0.002 && !this.shake.off) this.tally.knocks++;
        if (e.k !== 'shot' && !spill) this.steel(c, from, hit, e.k === 'ret' ? t + 90 : null, w);
        // The marks it leaves (item 7): a hat or a sabre where men fell, splinters where a shot bit, rum by the barrels.
        const hex = e.hex ?? hexOf(e.t);
        if (hex !== undefined) {
          if (e.kills && rnd(e.i * 3) < 0.5) this.decal(hit + 200, rnd(e.i * 5) < 0.5 ? 'hat' : 'blade', hex, e.i * 11);
          else if (e.k === 'shot' && rnd(e.i * 7) < 0.4) this.decal(hit, 'splinter', hex, e.i * 13);
          if (e.k !== 'shot' && e.kills && rnd(e.i * 17) < 0.35) this.decal(hit, 'soot', hex, e.i * 19); // (a scuff of the fight: no blood, owner's rule)
          if (this.nearBarrels(v.cells, hex) && rnd(e.i * 23) < 0.6) this.decal(hit, 'rum', hex, e.i * 29);
        }
      }
      if (c) {
        // The numbers as it lands: the harm, the fallen under it in red, and a blow into her side or from behind told
        // over it (owner, 2026-10-08) — on a phone by its share alone (the field carries no words there).
        const y0 = c.y - w * 0.15;
        // Owner, 2026-10-15: the numbers told apart by their kind — a lucky blow's gold and big with its «!», an answer's
        // orange with its ↺, a plain blow's bone.
        const lucky = v.log.some((x) => x.k === 'luck' && x.s === e.s && x.i === e.i - 1) || was.log.some((x) => x.k === 'luck' && x.s === e.s && x.i === e.i - 1);
        if (e.kills) this.addFloat({ text: `†${e.kills}`, x: c.x, y: y0, t0: hit, color: '#ff8a6a', size: 1.15 });
        if (lucky) this.addFloat({ text: `−${e.dmg}!`, x: c.x, y: y0, t0: hit, color: '#ffd34d', size: 1.7 });
        else if (e.k === 'ret') this.addFloat({ text: `↺−${e.dmg}`, x: c.x, y: y0, t0: hit, color: '#ffab7a', size: 1.1 });
        else this.addFloat({ text: `−${e.dmg}`, x: c.x, y: y0, t0: hit, color: '#f3d7a0', size: 1.25 });
        // What the blow carried beyond its harm (TacEvent.fx), drawn on the struck (an answer to all on the answerer).
        if (lucky) {
          this.proc('luck', c, hit);
          cue('luck', ahead(hit));
        }
        for (const f of e.fx ?? []) {
          if (f === 'all') {
            const me = at(hexOf(e.s));
            if (me) this.proc('all', me, hit);
          } else this.proc(f === 'bind' ? 'still' : f, f === 'sweep' && from ? from : c, hit);
        }
        if (e.fl) this.addFloat({ text: this.phone ? L(e.fl === 2 ? 'fl.rearX' : 'fl.sideX') : L(e.fl === 2 ? 'fl.rear' : 'fl.side'), x: c.x, y: y0, t0: hit, color: '#ffb54a', size: 0.95 });
      }
      if (e.k === 'shot' && e.id === 'blast') {
        if (c) {
          this.bursts.push({ id: 'part.explosion', x: c.x, y: c.y, t0: hit, size: w * 1.4 });
          this.blast(c, hit, w, e.hex ?? hexOf(e.t), e.i);
        }
      } else if (e.k === 'shot') {
        const s = at(hexOf(e.s));
        const shooter = (v.stacks.find((x) => x.id === e.s) ?? was.stacks.find((x) => x.id === e.s))?.unit ?? '';
        const ms = MISSILE_OF[shooter] ?? (isShipBeast(shooter) ? SHIP_BEAST_DEFS[shooter].missile : undefined) ?? 'part.ms_ball';
        // Owner, 2026-10-18: the magic kinds' shots are drawn by hand (a hex bolt, ghost fire, a spark, lightning, a fire bolt).
        const mk = shooter ? shotOf(shooter as UnitId) : 'ball';
        const magic = MAGIC_SHOTS.has(mk) && !!s && !!c;
        if (magic) {
          this.magic.push({ kind: mk, x0: s!.x, y0: s!.y - w * 0.55, x1: c!.x, y1: c!.y - w * 0.45, t0: t + 60, dur: Math.max(140, hit - t - 60), seed: e.i * 13 });
          if (this.magic.length > 8) this.magic.splice(0, this.magic.length - 8);
        }
        const fly = !magic && s && c && sprite(ms) ? Math.max(120, hit - t - 80) : 0;
        if (fly) this.missiles.push({ id: ms, x0: s!.x, y0: s!.y - w * 0.55, x1: c!.x, y1: c!.y - w * 0.4, t0: t + 80, dur: fly, arc: THROWN.has(ms) ? Math.hypot(c!.x - s!.x, c!.y - s!.y) * 0.25 : 0 });
        if (s) {
          const mx = s.x + (c && c.x < s.x ? -w * 0.45 : w * 0.45), my = s.y - w * 0.55;
          this.bursts.push({ id: 'part.muzzle', x: mx, y: my, t0: t + 40, size: w * 0.9 });
          // docs/25 item 9: the shot's flash lights the deck and the figures beside it for a moment; its smoke hangs.
          this.light(mx, my, t + 40, 170, w * 2.4, '255,196,120', 0.55);
          for (let j = 0; j < Math.round(3 * this.lv.burst + 1); j++) this.parts.add({ k: 'smoke', x: mx, y: my, vx: (c && c.x < s.x ? -1 : 1) * (20 + 30 * Math.random()) + this.sk.wx * 10, vy: -12 - 10 * Math.random(), drag: 0.4, t0: t + 60 + j * 40, life: 1100, size: w * 0.22, rgb: '170,166,158' });
          this.haze = Math.min(0.3, this.haze + 0.012);
        }
        if (c) {
          this.bursts.push({ id: THROWN.has(ms) && fly ? 'part.explosion' : 'part.smoke', x: c.x, y: c.y - w * 0.3, t0: hit, size: w * (THROWN.has(ms) ? 1.1 : 0.8) });
          if (THROWN.has(ms) && fly) this.blast(c, hit, w, e.hex ?? hexOf(e.t), e.i);
          else for (let j = 0; j < Math.round(5 * this.lv.burst); j++) this.parts.add({ k: 'chip', x: c.x, y: c.y - w * 0.4, vx: (Math.random() - 0.5) * 160, vy: -60 - 90 * Math.random(), g: 420, drag: 0.5, t0: hit, life: 600, size: w * 0.12, rgb: '176,140,96', vr: (Math.random() - 0.5) * 20 });
        }
      } else if (c) this.bursts.push({ id: 'part.splinters', x: c.x, y: c.y, t0: hit, size: w * 0.8 });
    } else if (e.k === 'defend') {
      const c = at(hexOf(e.s));
      if (c) this.proc('shield', c, t);
    } else if (e.k === 'morale') {
      // Owner, 2026-10-15 («один и тот же моб может два раза ударить»): a stack given another turn at once — by high
      // morale or an order — says so over its head on every screen, a phone's too, so the second blow is no riddle.
      const c = at(hexOf(e.s));
      if (c) {
        this.addFloat({ text: e.k === 'morale' && !this.phone ? `${L('morale')}: ${L('float.again')}` : L('float.again'), x: c.x, y: c.y - w * 0.55, t0: t, color: '#f0cc6a' });
        this.proc('again', c, t);
        this.light(c.x, c.y - w * 0.5, t, 900, w * 2.2, '255,200,110', 0.5);
      }
    } else if (e.k === 'luck' || e.k === 'fear') {
      const c = at(hexOf(e.s));
      // A turn lost to fear, a bind, Fog Madness (owner, 2026-10-15): on every screen, a phone's too, by its look.
      if (c && e.k === 'fear') this.proc(e.id === 'still' ? 'still' : e.id === 'mad' ? 'mad' : 'fear', c, t);
      if (c && e.k === 'fear' && e.id === 'skip') this.addFloat({ text: SL('float.skip'), x: c.x, y: c.y - w * 0.55, t0: t, color: '#c9c3d6' });
      // On a phone the field carries no words but the spells' (owner, 2026-10-03): a morale or luck roll shows by its light.
      if (c && !this.phone && e.id !== 'skip') this.addFloat({ text: e.k === 'fear' ? (e.id === 'still' || e.id === 'mad' ? L(`float.${e.id}`) : e.id ? L('morale') + ' −' : L('fear.float')) : L(e.k === 'luck' ? 'luck' : 'morale') + ' +', x: c.x, y: c.y - w * 0.55, t0: t, color: e.k === 'fear' ? '#d06a5e' : '#e0b862' });
    } else if (e.k === 'poison' || e.k === 'regen') {
      // docs/18 II: the poison in a stack, a creature growing back.
      const c = at(e.hex ?? hexOf(e.s));
      if (c) {
        const word = this.phone ? '' : `${L(e.k === 'poison' ? (e.id === 'sick' ? 'float.sick' : 'float.poison') : e.id === 'mend' ? 'float.mend' : e.id === 'drain' ? 'float.drain' : 'float.regen')} `;
        this.addFloat({ text: e.k === 'poison' ? `${word}−${e.dmg}${e.kills ? ` †${e.kills}` : ''}` : `${word}+${e.dmg}`, x: c.x, y: c.y - w * 0.2, t0: t, color: e.k === 'poison' ? '#9be36a' : '#7fe0b0', size: e.k === 'regen' ? 1.15 : 1 });
        if (e.k === 'poison') this.proc('poison', c, t);
        else {
          this.proc('heal', c, t, e.id === 'role' ? { rgb: '240,222,150' } : {});
          // A drinker's draught: the thread from the one she struck this turn.
          if (e.id === 'drain') {
            const last = [...v.log].reverse().find((x) => x.i < e.i && x.s === e.s && (x.k === 'hit' || x.k === 'shot' || x.k === 'ret') && x.t !== undefined);
            const from = at(last?.hex ?? hexOf(last?.t));
            if (from) this.proc('drain', c, t, { x2: from.x, y2: from.y });
          }
        }
        this.bursts.push({ id: e.k === 'poison' ? (sprite('fx.bt_poison_0') ? 'fx.bt_poison' : 'part.smoke') : sprite('fx.bt_heal_0') ? 'fx.bt_heal' : 'part.splash', x: c.x, y: c.y, t0: t, size: w * 0.9 });
      }
    } else if (e.k === 'spell') {
      // docs/25 item 64: an ally's order — her own figure steps out.
      this.heroStep(e.side, t, e.who ? v.allies?.find((a) => a.side === e.side && a.slot === e.who)?.path : undefined);
      // docs/25 item 13: her captain gathers herself 0.3 s, then the order lands in its school's look.
      const school = ORDERS[e.id as TacSpellId]?.school as School | undefined;
      const rgb = SCHOOL_RGB[school ?? 'steel'];
      this.charges.push({ side: e.side, t0: t, rgb });
      const t1 = t + 300;
      const c = at(e.hex ?? hexOf(e.t));
      const spots: { x: number; y: number }[] = [];
      if (e.id === 'grenades' && c) {
        this.bursts.push({ id: 'part.explosion', x: c.x, y: c.y, t0: t1, size: w * 2.4 });
        this.blast(c, t1, w, e.hex ?? hexOf(e.t), e.i, 1.6);
        spots.push(c);
      } else if (c) {
        this.bursts.push({ id: 'part.muzzle', x: c.x, y: c.y, t0: t1, size: w * 1.6 });
        spots.push(c);
      } else {
        // A whole-deck order: smoke over her deck, or a ring over one's own (a page over the stacks it fell on).
        const foe = e.side !== v.you;
        const onFoe = e.id === 'smoke_and_knives' || e.id === 'call_of_the_deep' ? !foe : foe;
        const mine = e.on?.length ? v.stacks.filter((s) => e.on!.includes(s.id)) : v.stacks.filter((s) => (s.side === v.you) !== onFoe);
        for (const s of mine) {
          const cc = this.center(s.hex);
          this.bursts.push({ id: e.id === 'call_of_the_deep' ? (sprite('fx.bt_deep_0') ? 'fx.bt_deep' : 'part.splash') : 'part.smoke', x: cc.x, y: cc.y, t0: t1 + Math.random() * 200, size: w * 1.3 });
          spots.push(cc);
        }
      }
      for (const id of e.on ?? []) {
        const cc = at(hexOf(id));
        if (cc && !spots.some((p) => Math.abs(p.x - cc.x) < 2 && Math.abs(p.y - cc.y) < 2)) spots.push(cc);
      }
      if (school) {
        this.schoolLook(school, spots.slice(0, 8), t1, w);
        this.tally.schools++;
      }
      // An order that harms her stack knocks the field by its share too.
      const tgt = e.t !== undefined ? was.stacks.find((x) => x.id === e.t) : undefined;
      if (tgt && e.dmg && c) this.shake.kick(t1, e.dmg / this.armyHp(was, tgt.side), 0, 1);
      this.addFloat({ text: spName(e.id as TacSpellId), x: this.size.cw / 2, y: this.size.ch * 0.18, t0: t, color: e.side === v.you ? YOU : FOE, big: true });
      // docs/18: a path page's name over every stack it fell on.
      for (const id of (e.on ?? []).slice(0, 7)) {
        const cc = at(hexOf(id));
        if (cc) this.addFloat({ text: spName(e.id as TacSpellId), x: cc.x, y: cc.y - w * 0.62, t0: t + 100, color: '#e0b862' });
      }
      // docs/25 item 56: the great ones that shrugged it off.
      for (const id of (e.res ?? []).slice(0, 7)) {
        const cc = at(hexOf(id));
        if (cc) {
          this.addFloat({ text: L('float.resist'), x: cc.x, y: cc.y - w * 0.62, t0: t + 160, color: '#9fc3d8' });
          this.proc('resist', cc, t + 160);
        }
      }
    } else if (e.k === 'skill') {
      // Owner, 2026-10-18: a creature's ability — its own look from the caster to what it falls on (tacskillfx.ts), its
      // name over the field and over the caster, «Не подействовало» over those who shrugged it off.
      this.skillMark(e, v, was, t, hit);
    } else if (e.k === 'innate' || e.k === 'ult') {
      // docs/18: the path's move — its light over the stacks it fell on, its name over the field and each of them.
      const ult = e.k === 'ult';
      this.heroStep(e.side, t, e.who ? e.id : undefined);
      const on = (e.on ?? []).map((id) => at(hexOf(id))).filter((c): c is { x: number; y: number } => !!c);
      this.pathFx.push({ path: e.id as CaptainId, ult, mine: e.side === v.you, t0: t, at: on });
      // docs/25 item 12: an ultimate is a film's frame — its name on the band with her face (drawn with the frame), its
      // path's own sky or fire over the field.
      if (ult) {
        this.ultBurst(e.id as CaptainId, e.side, t, on, v);
        this.tally.ults++;
      }
      else this.addFloat({ text: moveName(e.id ?? '', ult), x: this.size.cw / 2, y: this.size.ch * 0.18, t0: t, color: e.side === v.you ? YOU : FOE, big: true });
      for (const c of on.slice(0, 7)) this.addFloat({ text: moveName(e.id ?? '', ult), x: c.x, y: c.y - w * 0.62, t0: t + 120, color: ult ? '#ffd27a' : '#e0b862' });
    } else if (e.k === 'boss') {
      // A great one ashore does its own (2026-10-03): its move's name over the field and over each stack it fell on.
      const name = shoreMove(e.id);
      const c0 = at(hexOf(e.s));
      const fx = e.id === 'breath' ? 'part.explosion' : e.id === 'toll' || e.id === 'choir' ? (sprite('fx.bt_deep_0') ? 'fx.bt_deep' : 'part.splash') : 'part.smoke';
      if (c0) this.bursts.push({ id: fx, x: c0.x, y: c0.y, t0: t, size: w * 1.6 });
      if (name) this.addFloat({ text: name, x: this.size.cw / 2, y: this.size.ch * 0.24, t0: t, color: e.side === v.you ? YOU : FOE, big: true });
      for (const id of (e.on ?? []).slice(0, 7)) {
        const cc = at(hexOf(id));
        if (!cc) continue;
        if (name) this.addFloat({ text: name, x: cc.x, y: cc.y - w * 0.62, t0: t + 100, color: '#e07a5e' });
        this.bursts.push({ id: 'part.splinters', x: cc.x, y: cc.y, t0: t + 80, size: w * 0.8 });
      }
    } else if (e.k === 'again') {
      const c = at(hexOf(e.s));
      // (on a phone too, owner 2026-10-15: a second turn at once is never a riddle)
      if (c) this.addFloat({ text: L('float.again'), x: c.x, y: c.y - w * 0.6, t0: t, color: '#9fe0ff' });
    } else if (e.k === 'order') {
      const c = at(hexOf(e.s));
      if (c && !this.phone) this.addFloat({ text: L(`o.${e.id}` as K), x: c.x, y: c.y - w * 0.6, t0: t, color: '#e0b862' });
      // The harpooner's iron lands on her stack.
      if (e.t !== undefined) {
        const tc = at(e.hex ?? hexOf(e.t));
        if (tc) {
          this.addFloat({ text: `−${e.dmg}${e.kills ? ` †${e.kills}` : ''}`, x: tc.x, y: tc.y - w * 0.2, t0: t, color: '#f3d7a0' });
          this.bursts.push({ id: 'part.splinters', x: tc.x, y: tc.y, t0: t, size: w * 0.9 });
          const tgt = was.stacks.find((x) => x.id === e.t);
          if (tgt && e.dmg) this.shake.kick(t, e.dmg / this.armyHp(was, tgt.side), 0, 1);
        }
      }
    } else if (e.k === 'burn') {
      const c = at(e.hex ?? hexOf(e.s));
      if (c) {
        this.addFloat({ text: `−${e.dmg}${e.kills ? ` †${e.kills}` : ''}`, x: c.x, y: c.y - w * 0.2, t0: t, color: '#ff9a4a' });
        this.bursts.push({ id: sprite('fx.bt_fire_0') ? 'fx.bt_fire' : 'part.explosion', x: c.x, y: c.y - w * 0.2, t0: t, size: w * 0.9 });
        for (let j = 0; j < Math.round(6 * this.lv.burst); j++) this.ember(c.x + (Math.random() - 0.5) * w * 0.5, c.y - w * 0.3, t + j * 30, w);
        const hex = e.hex ?? hexOf(e.s);
        if (hex !== undefined && rnd(e.i * 37) < 0.5) this.decal(t, 'scorch', hex, e.i * 41);
      }
    } else if (e.k === 'die') {
      const c = at(e.hex);
      if (c) this.bursts.push({ id: 'part.smoke', x: c.x, y: c.y, t0: t, size: w * 0.9 });
      // docs/25 item 1: a stack's fall holds the field a moment.
      this.clock.stop(t, stopMs(0, true));
      if (!this.clock.off) this.tally.stops++;
    } else if (e.k === 'siege') this.siegeMark(e, v, t, hit);
  }

  // ------------------------------------------------------------------ docs/25 §3: the effects a blow or an order sets off

  /** What the player asked of motion and what this screen draws, read afresh (the options may change mid-fight). */
  private looks(): void {
    const s = settings();
    this.mo = motionOf(s, !!this.calmMq?.matches);
    this.clock.off = this.mo.still;
    this.shake.off = !this.mo.shake;
    this.lv = fxLevel(this.phone, s.effects === 'low');
    this.parts.cap = this.lv.parts;
  }

  /** A side's army in hit points as the view stood (the share a blow takes of it, item 2). */
  private armyHp(v: TacView, side: number): number {
    let n = 0;
    for (const s of v.stacks) if (s.side === side) n += Math.max(0, (s.count - 1) * s.hpMax + s.hp);
    return Math.max(1, n);
  }

  /** A light of a moment over the field (item 9): softer with «меньше вспышек». */
  /** Owner, 2026-10-18: a creature's ability on the field — its look (tacskillfx.ts) from the caster to its mark and over
   *  every stack it fell on, its name big over the field and small over the caster, the shrugged-off told. */
  private skillMark(e: TacEvent, v: TacView, was: TacView, t: number, hit: number): void {
    const w = this.size.w || 30;
    const id = e.id as SkillId;
    if (!SKILLS[id]) return;
    const hexOf = (sid?: number) => (sid === undefined ? undefined : (v.stacks.find((s) => s.id === sid) ?? was.stacks.find((s) => s.id === sid))?.hex);
    const caster = hexOf(e.s);
    const from = caster !== undefined ? this.center(caster) : this.center(e.hex ?? 0);
    const toHex = e.t !== undefined ? hexOf(e.t) ?? e.hex : e.hex;
    const to = toHex !== undefined ? this.center(toHex) : from;
    // (a summons' new stack is in the view only: its hex is the event's)
    const pts = (e.on ?? []).map((sid) => hexOf(sid)).filter((h): h is number => h !== undefined).map((h) => this.center(h));
    const end = id === 'pierce' && e.n !== undefined ? this.center(e.n) : id === 'summon' && e.hex !== undefined ? this.center(e.hex) : undefined;
    const caster0 = v.stacks.find((s) => s.id === e.s) ?? was.stacks.find((s) => s.id === e.s);
    this.skfx.push({ id, t0: t, hit, dur: Math.max(SKFX_MS, hit - t + 700), from, to, pts, ...(end ? { end } : {}), mine: (caster0?.side ?? e.side) === v.you, seed: e.i * 7 });
    if (this.skfx.length > SKFX_CAP) this.skfx.splice(0, this.skfx.length - SKFX_CAP);
    // the caster lunges toward its mark as it gives it (a shot's kick for a shooter)
    if (e.s !== undefined && to !== from && id !== 'blink') {
      const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      this.addAct(e.s, { k: caster0?.sp.includes('shooter') ? 'shot' : 'atk', t0: t, hit, dx: (to.x - from.x) / len, dy: (to.y - from.y) / len });
    }
    this.light(from.x, from.y - w * 0.5, t, 600, w * 2, '255,220,160', 0.35);
    // (on a phone below the top band: the captains' chips, the order of turns and the clock stand there)
    this.addFloat({ text: skName(id), x: this.size.cw / 2, y: this.phone ? Math.max(this.size.ch * 0.27, 100) : this.size.ch * 0.18, t0: t, color: e.side === v.you ? YOU : FOE, big: true });
    if (!this.phone) this.addFloat({ text: skName(id), x: from.x, y: from.y - w * 0.62, t0: t + 80, color: '#e0b862' });
    for (const sid of (e.res ?? []).slice(0, 7)) {
      const h = hexOf(sid);
      if (h === undefined) continue;
      const cc = this.center(h);
      this.addFloat({ text: SL('float.immune'), x: cc.x, y: cc.y - w * 0.62, t0: hit, color: '#9fc3d8' });
      this.proc('resist', cc, hit);
    }
    // the painted bursts the field already has, where it lands (a blast's fire, a heal's light, poison, the deep's water)
    const burst = SK_BURST[id];
    if (burst && (!burst.startsWith('fx.') || sprite(`${burst}_0`))) {
      const at = id === 'death_blast' ? [from, ...pts] : pts.length ? pts : [to];
      at.slice(0, 6).forEach((c, i) => this.bursts.push({ id: burst, x: c.x, y: c.y - w * 0.3, t0: hit + i * 40, size: w * (i ? 1 : 1.4) }));
    }
    // the field's knock on a blast or a wave
    if (id === 'death_blast' || id === 'fireball' || id === 'tidal' || id === 'firepot') this.shake.kick(hit, 0.05, to.x - from.x || 1, to.y - from.y);
    this.tally.procs++;
  }

  /** A proc's look over a stack (ui/tacprocs.ts), from `t0` for its own time; the oldest let go past the cap. */
  private proc(k: ProcKind, c: { x: number; y: number }, t0: number, o: Partial<Proc> = {}): void {
    this.procs.push({ k, x: c.x, y: c.y, t0, dur: PROC_MS[k], ...o });
    if (this.procs.length > PROC_CAP) this.procs.splice(0, this.procs.length - PROC_CAP);
    this.tally.procs++;
  }

  private light(x: number, y: number, t0: number, dur: number, r: number, rgb: string, a: number): void {
    this.lights.push({ x, y, t0, dur, r, rgb, a: a * this.mo.flash });
    if (this.lights.length > 40) this.lights.splice(0, this.lights.length - 40);
  }

  /** A mark to lay on a deck as its blow lands (item 7), a little off the hex's middle (the same on a field laid anew). */
  private decal(at: number, k: DecalKind, hex: number, seed: number): void {
    this.decals.push({ at, k, hex, dx: (rnd(seed + 1) - 0.5) * 0.7, dy: (rnd(seed + 2) - 0.5) * 0.45, seed, done: false });
    if (this.decals.length > 90) this.decals.splice(0, this.decals.length - 90);
  }

  /** A hex beside the barrels (a blow there stoves one: rum on the deck). */
  private nearBarrels(cells: string, hex: number): boolean {
    return cells[hex] === 'B' || hexNeighbors(hex).some((n) => cells[n] === 'B');
  }

  /** Steel on steel (item 10): sparks and a glint where the blow lands; an answer's parry a spark of its own first. */
  private steel(c: { x: number; y: number }, from: { x: number; y: number } | null, hit: number, parry: number | null, w: number): void {
    const ux = from ? Math.sign(c.x - from.x) || 1 : 1;
    const px = c.x - ux * w * 0.22, py = c.y - w * 0.5;
    const sc = w / 40;
    const fly = (at: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4 - ux * 0.5;
        const sp = (140 + 180 * Math.random()) * sc;
        this.parts.add({ k: 'spark', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 520 * sc, drag: 0.25, t0: at, life: 260 + 200 * Math.random(), size: (2 + Math.random()) * Math.max(1, sc), rgb: '255,214,140' });
      }
      this.parts.add({ k: 'glint', x: px, y: py, vx: 0, vy: 0, t0: at, life: 220, size: w * 0.32, rgb: '255,246,220' });
      this.light(px, py, at, 110, w * 1.1, '255,220,160', 0.35);
    };
    fly(hit, Math.max(3, Math.round(10 * this.lv.burst)));
    this.tally.sparks++;
    if (parry !== null) fly(parry, Math.max(2, Math.round(4 * this.lv.burst)));
  }

  /** A blast (a grenade, a powder keg, a bombard's shell): its light, a heavier knock, burning bits and soot left. */
  private blast(c: { x: number; y: number }, at: number, w: number, hex: number | undefined, seed: number, big = 1): void {
    this.light(c.x, c.y - w * 0.2, at, 260, w * 3 * big, '255,170,80', 0.7);
    this.shake.kick(at, 0.04 * big, 0, 1);
    this.haze = Math.min(0.3, this.haze + 0.03);
    for (let j = 0; j < Math.round(8 * this.lv.burst * big); j++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = (90 + 150 * Math.random()) * (w / 40);
      this.parts.add({ k: j % 3 ? 'ember' : 'chip', x: c.x, y: c.y - w * 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 380, drag: 0.4, t0: at, life: 500 + 400 * Math.random(), size: j % 3 ? 1.6 + Math.random() : w * 0.12, rgb: j % 3 ? '255,150,60' : '60,44,30', vr: 12 });
    }
    for (let j = 0; j < Math.round(3 * this.lv.burst + 1); j++) this.parts.add({ k: 'smoke', x: c.x + (Math.random() - 0.5) * w * 0.6, y: c.y - w * 0.3, vx: this.sk.wx * 18 * this.sk.wk, vy: -18 - 12 * Math.random(), drag: 0.5, t0: at + 120 + j * 60, life: 1600, size: w * 0.32, rgb: '96,90,84' });
    if (hex !== undefined) this.decal(at, 'soot', hex, seed * 3 + 7);
  }

  /** An ember off a fire, carried up and down the wind. */
  private ember(x: number, y: number, at: number, w: number): void {
    const s = this.sk;
    this.parts.add({ k: 'ember', x, y, vx: s.wx * 30 * s.wk + (Math.random() - 0.5) * 20, vy: -40 - 50 * Math.random() + s.wy * 10, g: -6, drag: 0.6, t0: at, life: 900 + 700 * Math.random(), size: (1.5 + 1.2 * Math.random()) * Math.max(1, w / 40), rgb: '255,140,50' });
  }

  /** An order's school seen as it lands on each spot (item 13). */
  private schoolLook(school: School, spots: { x: number; y: number }[], t: number, w: number): void {
    const b = this.lv.burst, sc = w / 40, s = this.sk;
    const n = (k: number) => Math.max(1, Math.round(k * b));
    for (const [i, p] of spots.entries()) {
      const at = t + i * 40;
      if (school === 'fire') {
        for (let j = 0; j < n(10); j++) this.ember(p.x + (Math.random() - 0.5) * w * 0.6, p.y - w * 0.2, at + j * 25, w);
        this.parts.add({ k: 'flash', x: p.x, y: p.y - w * 0.3, vx: 0, vy: 0, t0: at, life: 380, size: w * 0.9, rgb: '255,130,40' });
        this.light(p.x, p.y - w * 0.3, at, 300, w * 1.8, '255,140,60', 0.4);
      } else if (school === 'wind') {
        for (let j = 0; j < n(6); j++) {
          const y = p.y - w * (0.9 * Math.random());
          const sp = (280 + 120 * Math.random()) * sc;
          this.parts.add({ k: 'streak', x: p.x - s.wx * w * 1.2, y: y - s.wy * w * 1.2, vx: s.wx * sp, vy: s.wy * sp, t0: at + j * 35, life: 420, size: w * 0.8, rgb: '225,245,255' });
        }
      } else if (school === 'water') {
        for (let j = 0; j < n(8); j++) this.parts.add({ k: 'drop', x: p.x + (Math.random() - 0.5) * w * 0.7, y: p.y - w * (0.9 + 0.4 * Math.random()), vx: 0, vy: (60 + 60 * Math.random()) * sc, g: 380 * sc, t0: at + j * 30, life: 520, size: 1.6 + Math.random(), rgb: '150,215,240' });
        for (let j = 0; j < 2; j++) this.parts.add({ k: 'ring', x: p.x, y: p.y + w * 0.28, vx: 0, vy: 0, t0: at + 250 + j * 200, life: 700, size: w * 0.7, rgb: '170,225,245' });
      } else if (school === 'steel') {
        for (let j = 0; j < n(3); j++) this.parts.add({ k: 'glint', x: p.x + (Math.random() - 0.5) * w * 0.6, y: p.y - w * (0.3 + 0.6 * Math.random()), vx: 0, vy: 0, t0: at + j * 90, life: 300, size: w * 0.35, rgb: '240,246,255' });
        this.light(p.x, p.y - w * 0.4, at, 200, w * 1.2, '220,232,255', 0.3);
      } else if (school === 'board') {
        // The grapples thrown in at it from her side of the field.
        for (let j = 0; j < n(2); j++) {
          const x0 = p.x + (j ? 1 : -1) * w * 1.6, y0 = p.y - w * 1.2;
          const life = 360;
          this.parts.add({ k: 'hook', x: x0, y: y0, vx: ((p.x - x0) / life) * 1000, vy: ((p.y - w * 0.4 - y0) / life) * 1000, t0: at + j * 80, life, size: w * 0.32, rgb: '', rot: Math.atan2(p.y - y0, p.x - x0), vr: 0 });
        }
      } else {
        for (let j = 0; j < n(3); j++) this.parts.add({ k: 'mist', x: p.x + (Math.random() - 0.5) * w, y: p.y - w * (0.1 + 0.4 * Math.random()), vx: (Math.random() - 0.5) * 20 + s.wx * 8, vy: -4, drag: 0.7, t0: at + j * 80, life: 1500, size: w * 0.75, rgb: '186,194,198' });
      }
    }
  }

  /** An ultimate's own fire over the field (item 12): the corsair's flashes down her rail, the Admiral's line firing as
   *  one, the Drowned's water out of the deck's seams, the smuggler's fog rolling in (its sky and squall are drawn
   *  with the frame). */
  private ultBurst(path: CaptainId, side: number, t: number, on: { x: number; y: number }[], v: TacView): void {
    const w = this.size.w || 30;
    if (path === 'corsair' || path === 'admiral') {
      const col = path === 'corsair' ? (side === 0 ? 4 : 6) : side === 0 ? 3 : 7;
      for (let y = 0; y < TAC_H; y++) {
        const hex = hexIndex(col, y);
        if (TAC_BLOCKING.has(v.cells[hex] as TacCell) && v.cells[hex] !== 'C') continue;
        const c = this.center(hex);
        const at = t + 250 + (path === 'corsair' ? y * 95 : (y % 2) * 40);
        const mx = c.x + (side === 0 ? 1 : -1) * w * 0.4;
        this.bursts.push({ id: 'part.muzzle', x: mx, y: c.y - w * 0.4, t0: at, size: w * 1.1 });
        this.light(mx, c.y - w * 0.4, at, 200, w * 2, '255,190,110', 0.5);
        this.parts.add({ k: 'smoke', x: mx, y: c.y - w * 0.4, vx: (side === 0 ? 1 : -1) * 30, vy: -10, drag: 0.4, t0: at + 60, life: 1400, size: w * 0.3, rgb: '160,156,150' });
      }
      this.shake.kick(t + (path === 'corsair' ? 600 : 300), 0.06, side === 0 ? 1 : -1, 0);
      this.haze = Math.min(0.3, this.haze + 0.06);
    } else if (path === 'drowned') {
      // Water spurting up between the planks: at the stacks it fell on, and at seams about the decks.
      const spots = [...on];
      for (let k = 0; spots.length < (this.phone ? 7 : 12) && k < 40; k++) {
        const hex = Math.floor(rnd(t * 0.001 + k) * TAC_W * TAC_H);
        if (v.cells[hex] === '.') spots.push(this.center(hex));
      }
      for (const [i, p] of spots.entries()) {
        const at = t + 200 + i * 70;
        for (let j = 0; j < Math.max(2, Math.round(6 * this.lv.burst)); j++) this.parts.add({ k: 'drop', x: p.x + (Math.random() - 0.5) * w * 0.3, y: p.y + w * 0.2, vx: (Math.random() - 0.5) * 50, vy: -(150 + 120 * Math.random()) * (w / 40), g: 520 * (w / 40), t0: at + j * 25, life: 700, size: 1.5 + Math.random() * 1.5, rgb: '120,225,210' });
        this.parts.add({ k: 'ring', x: p.x, y: p.y + w * 0.28, vx: 0, vy: 0, t0: at + 300, life: 800, size: w * 0.8, rgb: '140,235,215' });
      }
    } else if (path === 'smuggler') {
      for (let j = 0; j < (this.phone ? 6 : 10); j++) {
        const y = (this.size.ch * (j + 0.5)) / (this.phone ? 6 : 10);
        const x0 = side === 0 ? -w : this.size.cw + w;
        this.parts.add({ k: 'mist', x: x0, y, vx: (side === 0 ? 1 : -1) * this.size.cw * 0.45, vy: 0, drag: 0.5, t0: t + 100 + j * 60, life: 2000, size: w * 1.8, rgb: '176,186,190' });
      }
    }
  }

  /** docs/19 E5: a stone of the catapult or a ball of the ship's broadside flying in from beyond the field's left edge
   *  onto the wall line (the dust, a crack, the breach told), a tower's shot onto her stack (its numbers as a shot's). */
  private siegeMark(e: TacEvent, v: TacView, t: number, hit: number): void {
    const w = this.size.w || 30;
    const c = e.hex !== undefined ? this.center(e.hex) : null;
    if (!c) return;
    if (e.id === 'tower') {
      const s = e.n !== undefined ? this.center(e.n) : null;
      if (e.t !== undefined) this.addAct(e.t, { k: 'hurt', t0: hit, hit, dx: s ? Math.sign(c.x - s.x) || 1 : 1, dy: 0 });
      const fly = s && sprite('part.ms_arrow') ? Math.max(120, hit - t - 60) : 0;
      if (fly && s) this.missiles.push({ id: 'part.ms_arrow', x0: s.x, y0: s.y - w * 0.4, x1: c.x, y1: c.y - w * 0.4, t0: t + 60, dur: fly, arc: Math.hypot(c.x - s.x, c.y - s.y) * 0.12 });
      const y0 = c.y - w * 0.15;
      if (e.kills) this.addFloat({ text: `†${e.kills}`, x: c.x, y: y0, t0: hit, color: '#ff8a6a', size: 1.15 });
      this.addFloat({ text: `−${e.dmg}`, x: c.x, y: y0, t0: hit, color: '#f3d7a0', size: 1.25 });
      this.bursts.push({ id: 'part.splinters', x: c.x, y: c.y - w * 0.2, t0: hit, size: w * 0.8 });
      return;
    }
    // From beyond the field's left edge (the board's, turned onto the screen), over against the row it falls on.
    const b0 = this.lc(hexIndex(0, hexY(e.hex!)));
    const [ka, kb, kc, kd, ke, kf] = this.xf();
    const bx = b0.x - w * 1.4, by = b0.y;
    const s = { x: ka * bx + kc * by + ke, y: kb * bx + kd * by + kf - w * 0.3 };
    const ms = e.id === 'gun' ? 'part.ms_cannonball' : 'part.ms_stone';
    const fly = sprite(ms) ? Math.max(160, hit - t - 40) : 0;
    if (fly) this.missiles.push({ id: ms, x0: s.x, y0: s.y, x1: c.x, y1: c.y - w * 0.1, t0: t + 40, dur: fly, arc: Math.hypot(c.x - s.x, c.y - s.y) * (e.id === 'gun' ? 0.08 : 0.35) });
    if (e.id === 'gun') this.bursts.push({ id: 'part.muzzle', x: s.x, y: s.y, t0: t + 20, size: w * 1.2 });
    this.bursts.push({ id: e.dmg ? 'part.explosion' : 'part.smoke', x: c.x, y: c.y, t0: hit, size: w * (e.dmg ? 1.4 : 0.9) });
    if (e.dmg && (e.n ?? 1) <= 0) {
      const part = v.cells[e.hex!];
      const word = part === 'V' ? 'siege.towerDown' : hexY(e.hex!) === 4 ? 'siege.gateDown' : 'siege.breach';
      this.addFloat({ text: CL(word), x: c.x, y: c.y - w * 0.5, t0: hit, color: '#ffb54a', size: 1.1 });
    }
  }

  // ------------------------------------------------------------------ the panels

  /** A side's captain as the field names her: a lair, a drift, a roaming stack or the sea's chest by what it is (docs/18
   *  II, IV; docs/19), a captain by her name. */
  private heroName(v: TacView, x: 0 | 1): string {
    const h = v.heroes[x];
    if (v.siege && x !== v.you) return serverText(h.name); // docs/19 E5: the citadel's castellan
    if (v.arena?.practice && x !== v.you) return serverText(h.name); // docs/19 E14: a legend of the sea at practice
    if (!v.land || x === v.you) return personName(h.name);
    const ru = lang() === 'ru' ? 1 : 0;
    const lair = v.land.lair;
    return LAIRS[lair as LairKind]?.name[ru] ?? (isDriftKind(lair) ? DRIFTS[lair].name[ru] : lair === 'find_chest' ? findTitle('chest') : roamOf(lair) ? roamName(roamOf(lair)!) : isShoreBoss(lair) ? SHORE_BOSSES[lair].name[ru] : h.name);
  }

  /** Her face: a picture of the art (docs/18 II: a lair's creature) or a named captain's portrait. */
  private heroFace(v: TacView, x: 0 | 1): string | null {
    const h = v.heroes[x];
    const url = h.captain ? assetUrl(CAPTAINS[h.captain].portrait) : null;
    // A great one ashore whose own figure is not painted yet shows the figure that stands in for it (2026-10-03).
    const fid = h.face?.startsWith('unit.') && STAND_IN(h.face.slice(5)) && !assetUrl(h.face) ? UNITS[h.face.slice(5) as UnitId].art : h.face;
    return fid ? (fid.includes('.') && !fid.startsWith('portrait.') ? assetUrl(fid) : portraitUrl(fid.replace(/^portrait\./, ''))) ?? url : url;
  }

  /** A side's face in a round frame (owner, 2026-10-07: «аватарки обрезаются у всех»): a captain's portrait as her head
   *  and shoulders (kit/faces.ts), a creature's or a lair's picture whole inside the circle; the frame's ring outside. */
  private faceHtml(v: TacView, x: 0 | 1, cls: string): string {
    const h = v.heroes[x];
    const url = this.heroFace(v, x);
    if (!url) return `<span class="${cls}"></span>`;
    if (/\/portraits\//.test(url)) {
      const id = h.captain && assetUrl(CAPTAINS[h.captain].portrait) === url ? CAPTAINS[h.captain].portrait : url.replace(/^.*\/portraits\/|\.\w+(\?.*)?$/g, '');
      return `<span class="${cls}" ${faceAttrs(id, url)}></span>`;
    }
    return `<span class="${cls} art"><img class="tb-face-img" src="${esc(url)}" alt="" draggable="false" /></span>`;
  }

  /** The order of the round as a row of faces, the active first (each opens its stack's card), then the next round's
   *  first few. Owner, 2026-10-16: both sides by colour, the one on her turn ringed in gold — a stack given another turn
   *  by high morale (or an order) wears its «+1» at the front, one that waits an hourglass at the end; a tapped face rings
   *  its stack on the field (a foe's: where it may strike next turn). `max`: the faces shown at most. */
  private queue(v: TacView, max = 99): string {
    const mine = (id: number) => v.stacks.find((x) => x.id === id);
    const lastOf = (id: number) => [...v.log].reverse().find((e) => e.s === id);
    const surge = v.active !== null && ['morale', 'again'].includes(lastOf(v.active)?.k ?? '');
    let n = 0;
    const seen = new Set<number>();
    const chip = (id: number, next: boolean) => {
      const s = mine(id);
      if (!s || n >= max) return '';
      n++;
      const key = `${next ? 'n' : 'o'}${id}${!next && seen.has(id) ? '+' : ''}`;
      if (!next) seen.add(id);
      // docs/25 item 64: in a group's boarding each chip wears her captain's colour and face, and says whose she is.
      const cap = this.grouped(v, s.side) ? this.capOf(v, s) : undefined;
      const whose = cap ? ` · ${personName(cap.name)}` : '';
      const on = id === v.active && !next && key === `o${id}`;
      const up = on && surge, waited = !next && !on && s.waited;
      const tip = `${stackName(s)} (${L(s.side === v.you ? 'ours' : 'theirs')})${whose}${up ? ` · ${L('q.surge', { a: '' }).replace(/^: /, '')}` : ''}${waited ? ` · ${L('q.waited', { a: '' }).replace(/^: /, '')}` : ''}${next ? ` · ${L('q.next')}` : ''}`;
      return `<button class="tb-q ${s.side === v.you ? 'you' : 'foe'}${cap ? ' cap' : ''}${on ? ' on' : ''}${up ? ' surge' : ''}${waited ? ' waited' : ''}${this.qFocus === id ? ' focus' : ''}${next ? ' next' : ''}" data-info="${s.id}" data-qk="${key}"${cap ? ` style="--cap:${capCol(v, s.side, cap.slot)}"` : ''} title="${esc(tip)}" aria-label="${esc(tip)}">${figureArt(s) ? icon(figureArt(s)!, '', 'ico fig') : icon(stackArt(s), '', 'ico')}<b>${s.count}</b>${cap ? this.capFaceHtml(cap, 'tb-qcap') : ''}${up ? '<i class="tb-qup" aria-hidden="true">+1</i>' : ''}${waited ? `<i class="tb-qw" aria-hidden="true">${btIcon('bt_wait', 'icon.bt_hold', 'ico-xs')}</i>` : ''}</button>`;
    };
    const now = v.order.map((id) => chip(id, false)).join('');
    const later = v.next.map((id) => chip(id, true)).join('');
    return `${now}${later ? `${now ? '<span class="tb-qsep" aria-hidden="true"></span>' : ''}${later}` : ''}`;
  }

  /** The order bar's faces glide from where they stood to their new places (a stack that waits goes to the end, one
   *  given another turn comes to the front) — FLIP, none under «меньше движения». */
  private qGlide(box: Element): void {
    const chips = [...box.querySelectorAll<HTMLElement>('.tb-q[data-qk]')];
    const calm = this.calm();
    const was = this.qRects;
    const now = new Map<string, number>();
    for (const c of chips) {
      const k = c.dataset.qk!;
      const x = c.offsetLeft + c.offsetTop * 1000;
      now.set(k, x);
      const old = was.get(k);
      if (calm || old === undefined || old === x || !c.isConnected) continue;
      const dx = (old % 1000) - c.offsetLeft, dy = Math.round(old / 1000) - c.offsetTop;
      if (Math.abs(dx) > 400 || Math.abs(dy) > 200) continue;
      c.style.transition = 'none';
      c.style.transform = `translate(${dx}px, ${dy}px)`;
      requestAnimationFrame(() => {
        c.style.transition = 'transform 0.38s cubic-bezier(0.2, 0.8, 0.2, 1)';
        c.style.transform = '';
      });
    }
    this.qRects = now;
  }

  /** The phone's order bar (owner, 2026-10-16): the round's next faces in the top band between the two captains, as many
   *  as the band holds (eight at most), folded to the face on its turn by its chevron. */
  private qbarHtml(v: TacView): string {
    if (v.over || this.tall || v.deploy || v.replay) return '';
    const fold = settings().tacQueueFold;
    const room = Math.max(3, Math.min(8, Math.floor((innerWidth - 2 * 64 - 2 * 44 - 36) / 34)));
    const label = fold ? L('q.open') : L('q.fold');
    return `<div class="tb-qbar${fold ? ' fold' : ''}"><div class="tb-qrow" role="list" aria-label="${esc(L('order.label'))}">${this.queue(v, fold ? 1 : room)}</div><button class="tb-qfold" data-qfold aria-expanded="${!fold}" title="${esc(label)}" aria-label="${esc(label)}"><i aria-hidden="true"></i></button></div>`;
  }

  /** A face of the order bar tapped: its stack ringed on the field (a foe's threat shaded); tapped again, its card. */
  private qTap(id: number): void {
    if (this.qFocus === id) {
      this.qFocus = null;
      this.sheetOpen = false;
      this.showInfo(id);
    } else this.qFocus = id;
    this.key = '';
    if (this.view) this.dom(this.view);
  }

  /** The phone's battle (owner, 2026-10-03: «на телефоне в бою не должно быть ничего кроме игрового поля с существами.
   *  внизу справа книжка кружочек, а слева …»; docs/23 phase 5): the field over the whole screen and round painted buttons
   *  at its edges with no word on them (each says itself in its title and aria-label). Bottom left, three: «Ждать»,
   *  «Защита», «Авто» — a tap on «Авто» (or a long press, sliding to the choice) opens the wheel: «Авто до конца»,
   *  «Быстрый бой», and the fight's own ways out (cut or fall back, the ransom, the colours, each asked once more); with
   *  auto on, a tap takes the helm back. Bottom right, the book: the officer's word, the path's two moves and every page,
   *  big cards on a bottom sheet (while one is aimed, its picture with the cross that lets it go). A step and a blow need
   *  no button: a tap on the field. Top left the face of the stack whose turn it is, with the turn's clock (a tap opens the
   *  round); top right «×2». */
  private padDom(v: TacView): void {
    const pad = this.el!.querySelector<HTMLElement>('.tb-pad')!;
    if (!this.phone) {
      if (pad.childElementCount) pad.innerHTML = '';
      return;
    }
    const me = v.heroes[v.you];
    const act = v.stacks.find((s) => s.id === v.active);
    // (one that cannot be used now: dimmed, and a tap says why — `off` is the reason, true for the plain «not now»)
    const rb = (data: string, label: string, art: string, cls = '', off: boolean | string = false): string =>
      `<button class="tb-rb${cls}${off ? ' off' : ''}" ${data} title="${esc(label)}" aria-label="${esc(label)}"${off ? ` aria-disabled="true" data-why="${esc(typeof off === 'string' ? off : L('off.now'))}"` : ''}>${art}</button>`;
    const offWait = this.offWait(v);
    const offMine = v.mine ? false : this.offTurn(v);
    const officer = v.mine && act?.officer?.ready ? act.officer : null;
    const pathReady = v.mine && !!me.path && (me.innate === 'ready' || (me.ult === 'ready' && v.round >= (me.ultFrom ?? ULT_ROUND)));
    // From the corner up: wait under the thumb, then defend, then auto (its wheel). «Свиток автобоя» (owner, 2026-10-11):
    // «Авто» wears her scrolls' count, or a lock while she has none (its wheel offers «Купить свитки» then).
    const locked = this.scrollLocked(v);
    const autoTip = me.auto ? L('autoOff') : locked ? L('scLocked', { n: AUTO_SCROLL_PACKS[0].price }) : v.scrolls?.paid ? `${L('autoMenu')} · ${L('scPaid')}` : v.scrolls ? `${L('autoMenu')} · ${L('scN', { n: v.scrolls.n })}` : L('autoMenu');
    const left = v.deploy && !v.over
      ? [
          rb('data-ready', L('dep.ready'), btIcon('bt_charge', 'icon.bt_order', 'ico'), ' ready', v.deploy.ready ? L('off.ready') : false),
          rb('data-autow', autoTip, btIcon('bt_auto', 'icon.bt_captain', 'ico') + this.scrollBadge(v), `${me.auto ? ' on' : ''}${locked ? ' locked' : ''}`, !!v.over),
        ].join('')
      : [
          ...(act?.skill && act.side === v.you && SKILLS[act.skill.id].aim !== 'death' ? [rb('data-a="skill"', `${skName(act.skill.id)}: ${skText(act.skill.id)}`, skIcon(act.skill.id), ` skill${this.targeting === 'skill' ? ' on' : ''}`, offMine || (!v.skillAim ? L('off.skill') : false))] : []),
          rb('data-a="wait"', L('wait'), btIcon('bt_wait', 'icon.bt_hold', 'ico'), '', offWait),
          rb('data-a="defend"', L('defend'), btIcon('bt_defend', 'icon.mod_hull_plating', 'ico'), '', offMine),
          rb('data-autow', autoTip, btIcon('bt_auto', 'icon.bt_captain', 'ico') + this.scrollBadge(v), `${me.auto ? ' on' : ''}${locked ? ' locked' : ''}`, !!v.over),
        ].join('');
    const t = this.targeting;
    const aimed = !t ? '' : this.aimArt(v, t);
    // Owner, 2026-10-16: the book holds the battle log and the danger hexes too — always there.
    const hasBook = true;
    // A gold bead on the book when the officer's word or a path move is ready to be given.
    const bead = officer || pathReady ? '<i class="tb-bead" aria-hidden="true"></i>' : '';
    const book = t
      ? rb('data-cancel', `${L('cancel')}: ${this.aimName(v, t)}`, `${aimed}<i class="tb-x"></i>`, ' book aim')
      : hasBook ? rb('data-book', L('book'), `${btIcon('bt_book', 'icon.bt_captain', 'ico')}${bead}`, ` book${this.sheetKind === 'book' ? ' on' : ''}`) : '';
    // The turn's face, and the round behind it.
    const whose = this.turnWord(v);
    const face = act ? (figureArt(act) ? icon(figureArt(act)!, '', 'ico fig') : icon(stackArt(act), '', 'ico')) : '';
    void face;
    // The two captains side by side at the top (owner, 2026-10-07: «аватарки… надо чтобы они были рядом сверху»): hers
    // in the top left corner, the foe's in the top right, each her face and her men; the side whose turn it is wears
    // the turn's clock as its ring (gold while it is hers). A tap on either opens the round.
    const chip = (x: 0 | 1) => {
      const h = v.heroes[x], mine = x === v.you, theirs = !v.over && !!act && act.side === x;
      const who = this.heroName(v, x);
      return `<button class="tb-chip ${mine ? 'you' : 'foe'}${theirs ? ' turn' : ''}${theirs && v.mine ? ' mine' : ''}${this.sheetOpen ? ' on' : ''}" data-sheet title="${esc(`${who} · ${L('men', { n: h.men ?? 0, m: h.menStart ?? 0 })}${theirs ? ` · ${L('round', { n: v.round })} · ${whose}` : ''}`)}" aria-label="${esc(`${who}: ${L('order.label')}`)}" aria-expanded="${this.sheetOpen}">${this.faceHtml(v, x, 'tb-chip-face')}<b class="tb-chip-men">${h.men ?? 0}</b></button>`;
    };
    const turn = chip(v.you) + chip((1 - v.you) as 0 | 1) + this.capsRow(v, v.you, 'tb-capr', false) + this.capsRow(v, (1 - v.you) as 0 | 1, 'tb-capr', false);
    const fast = settings().tacFast;
    const x2 = `<button class="tb-rb tb-fast${fast ? ' on' : ''}" data-fast aria-pressed="${fast}" title="${esc(fast ? L('fastOff') : L('fast'))}" aria-label="${esc(L('fast'))}"><i class="tb-x2" aria-hidden="true">×2</i></button>`;
    const pip = (n: number, up: string, down: string, k: K) => `<span class="tb-shp${n > 0 ? ' up' : n < 0 ? ' down' : ''}" title="${esc(L(k))}">${btIcon(n < 0 ? down : up, '', 'ico-xs')}${n > 0 ? `+${n}` : n}</span>`;
    const captain = (x: 0 | 1) => {
      const h = v.heroes[x], f = this.heroFace(v, x);
      void f;
      return `<div class="tb-shh ${x === v.you ? 'you' : 'foe'}">${this.faceHtml(v, x, 'tb-shf')}<b>${esc(this.heroName(v, x))}</b><span class="tb-shp" title="${esc(L('men', { n: h.men, m: h.menStart }))}">${icon('icon.stat_crew', '', 'ico-xs')}${h.men}/${h.menStart}</span>${pip(h.morale, 'st_morale_up', 'st_morale_down', 'morale')}${pip(h.luck, 'st_luck_up', 'st_luck_down', 'luck')}</div>`;
    };
    const words = v.log.filter((e) => e.k !== 'move').slice(-3).map((e) => this.words(e, v)).filter(Boolean);
    const sheet = this.sheetOpen && !v.over
      ? `<div class="tb-sheet" role="dialog" aria-label="${esc(L('order.label'))}"><div class="tb-sh-r"><b>${esc(L('round', { n: v.round }))}</b><em>${esc(whose)}</em></div>${captain(v.you)}${captain((1 - v.you) as 0 | 1)}<div class="tb-sh-q">${this.queue(v)}</div>${words.length ? `<div class="tb-sh-feed">${words.map((w) => `<div>${esc(w)}</div>`).join('')}</div>` : ''}</div>`
      : '';
    pad.className = `tb-pad${v.over ? ' over' : ''}`;
    pad.innerHTML = `${turn}${this.qbarHtml(v)}${this.topHtml(v)}${sheet}<div class="tb-pl">${left}</div><div class="tb-pr">${book}${x2}</div>`;
    const qrow = pad.querySelector('.tb-qrow');
    if (qrow) this.qGlide(qrow);
    pad.querySelectorAll<HTMLElement>('.tb-qbar .tb-q').forEach((b) => (b.onclick = () => this.qTap(Number(b.dataset.info))));
    const qf = pad.querySelector<HTMLElement>('[data-qfold]');
    if (qf) qf.onclick = () => {
      updateSettings({ tacQueueFold: !settings().tacQueueFold });
      again();
    };
    const rdy = pad.querySelector<HTMLElement>('[data-ready]');
    if (rdy) rdy.onclick = () => this.order({ a: 'ready' });
    pad.querySelector<HTMLElement>('[data-quicknow]')?.addEventListener('click', () => this.order({ a: 'quick' }));
    const again = () => {
      this.key = '';
      if (this.view) this.dom(this.view);
    };
    pad.querySelectorAll<HTMLElement>('[data-sheet]').forEach((b) => (b.onclick = () => {
      this.sheetOpen = !this.sheetOpen;
      if (this.sheetOpen) this.showInfo(null);
      again();
    }));
    pad.querySelector<HTMLElement>('[data-fast]')!.onclick = () => this.setFast(!settings().tacFast);
    const cancel = pad.querySelector<HTMLElement>('[data-cancel]');
    if (cancel) cancel.onclick = () => {
      this.targeting = this.preview = null;
      again();
    };
    pad.querySelectorAll<HTMLElement>('.tb-q').forEach((b) => (b.onclick = () => {
      this.sheetOpen = false;
      again();
      this.showInfo(Number(b.dataset.info));
    }));
    // «Авто»: a tap opens the wheel round the button (or takes the helm back while auto is on); a long press opens it
    // under the finger, to slide to the choice and let go (ui/kit/radial.ts).
    const auto = pad.querySelector<HTMLElement>('[data-autow]');
    if (auto && !v.over) {
      attachWheel(auto, {
        title: L('autoMenu'),
        options: () => this.autoOptions(),
        onPick: (o) => this.autoPick(o.id),
        onTap: () => {
          const now = this.view;
          if (!now) return;
          if (now.heroes[now.you].auto) this.order({ a: 'auto', on: false });
          else {
            // (locked: why, said at once — the wheel beside it offers «Купить свитки»)
            if (this.scrollLocked(now)) this.notice(L('scLocked', { n: AUTO_SCROLL_PACKS[0].price }));
            this.tapWheel(auto);
          }
        },
      });
    }
  }

  /** «Ускорить ×2» on or off: the server's breath over the sea's turns, and the walks here (docs/23 item 60). */
  private setFast(on: boolean): void {
    updateSettings({ tacFast: on });
    if (this.view && !this.view.over) this.order({ a: 'pace', fast: on });
    this.key = '';
    if (this.view) this.dom(this.view);
  }

  /** The wheel of «Авто» (docs/23 item 61): to the end, a quick fight, and the fight's own ways out. */
  private autoOptions(): WheelOption[] {
    const v = this.view;
    if (!v) return [];
    const art = (id: string, fb: string) => (assetUrl(`icon.${id}`) ? `icon.${id}` : fb);
    // «Свиток автобоя» (owner, 2026-10-11): «Авто до конца» with her scrolls' count, or locked with the price and
    // «Купить свитки» beside it; the quick fight free against a clearly weaker ship of the sea, else on a scroll.
    const sc = v.scrolls;
    const locked = this.scrollLocked(v);
    const out: WheelOption[] = locked
      ? [{ id: 'auto', label: L('scLockedW', { n: AUTO_SCROLL_PACKS[0].price }), icon: art('bt_auto', 'icon.bt_captain'), disabled: true }, { id: 'buy', label: L('scBuy'), icon: `icon.${AUTO_SCROLL_ICON}` }]
      : [{ id: 'auto', label: L('autoEnd'), icon: art('bt_auto', 'icon.bt_captain'), ...(sc && !sc.paid ? { count: sc.n } : {}) }];
    if (!v.noQuick) {
      const free = !sc || !!sc.freeQuick || !!sc.paid;
      out.push({ id: 'quick', label: free ? L('quick') : locked ? L('scQuickLockedW') : L('scQuickW'), icon: art('bt_quick', 'icon.bt_charge'), ...(!free && locked ? { disabled: true } : {}) });
    }
    if (v.canCut) out.push({ id: 'cut', label: v.you === 0 ? L('fallBack') : L('cut'), icon: art('bt_retreat', 'icon.bt_colours') });
    if (v.ransom) {
      const short = this.purse() < v.ransom;
      out.push({ id: 'ransom', label: short ? L('ransomShort', { n: v.ransom }) : L('ransom', { n: v.ransom }), icon: art('bt_ransom', 'icon.coin'), disabled: short });
    }
    if (v.canStrike) out.push({ id: 'surrender', label: L('strike'), icon: art('bt_strike', 'icon.bt_colours') });
    return out;
  }

  private autoPick(id: string): void {
    const v = this.view;
    if (!v || v.over) return;
    if (id === 'auto') return this.order({ a: 'auto', on: true });
    if (id === 'quick') return this.order({ a: 'quick' });
    if (id === 'buy') return this.openShop();
    // The ways out are asked once more (a sheet with the verb and «Отменить»).
    const q = id === 'cut' ? L(v.you === 0 ? 'fallBackQ' : 'cutQ') : id === 'ransom' ? L('ransomQ', { n: v.ransom ?? 0 }) : L('strikeQ');
    const yes = id === 'cut' ? (v.you === 0 ? L('fallBack') : L('cut')) : id === 'ransom' ? L('ransom', { n: v.ransom ?? 0 }) : L('strike');
    void ask(q, yes, L('cancel')).then((ok) => {
      if (!ok || !this.view || this.view.over) return;
      if (id === 'cut') this.send({ t: 'board_cut' });
      else this.order({ a: id === 'ransom' ? 'ransom' : 'surrender' });
    });
  }

  /** The wheel opened by a tap (no finger to slide): round the button; a tap on a choice takes it, elsewhere puts it
   *  away (so does Esc). */
  private tapWheel(btn: HTMLElement): void {
    const r = btn.getBoundingClientRect();
    // Opened toward the field, clear of the corner's own buttons (the wheel keeps itself on screen).
    const inward = r.left + r.width / 2 < innerWidth / 2 ? 1 : -1;
    wheel.open(r.left + r.width / 2 + inward * (r.width / 2 + 130), r.top + r.height / 2, this.autoOptions(), L('autoMenu'));
    btn.classList.add('k-wheel-src');
    const done = (e: PointerEvent | null) => {
      removeEventListener('pointerdown', pick, true);
      removeEventListener('keydown', key, true);
      btn.classList.remove('k-wheel-src');
      let off: string | null = null;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
        // The choice under the finger (by its circle), not merely the nearest by angle.
        const items = [...document.querySelectorAll<HTMLElement>('.k-wheel-item')];
        const i = items.findIndex((it) => {
          const b = it.getBoundingClientRect();
          return Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) <= b.width * 0.75;
        });
        // (a choice that cannot be taken says why — its words — instead of closing in silence, QA 2026-10-22)
        if (items[i]?.getAttribute('aria-disabled') === 'true') off = items[i].querySelector('.k-wheel-l')?.textContent ?? null;
        wheel.select(i);
      }
      const o = wheel.close(!!e);
      if (o && !o.disabled) this.autoPick(o.id);
      else if (off) this.notice(off);
    };
    const pick = (e: PointerEvent) => done(e);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      done(null);
    };
    // The tap that opened it is still going up: listen from the next one.
    setTimeout(() => {
      addEventListener('pointerdown', pick, true);
      addEventListener('keydown', key, true);
    }, 0);
  }

  private dom(v: TacView): void {
    const el = this.el!;
    // The fight over, the book is put away (it stood over the reckoning on a desk).
    if (v.over) this.bookOpen = false;
    const act = v.stacks.find((s) => s.id === v.active);
    const key = JSON.stringify([v.round, v.active, v.mine, v.heroes, v.allies, v.coming, v.order, v.over, v.log.slice(-3).map((e) => e.i), this.targeting, this.bookOpen, this.bookTab, this.bookPage, this.strikeArmed > performance.now(), this.ransomArmed > performance.now(), v.stacks.map((s) => [s.id, s.count, s.shots]), v.canCut, v.canStrike, v.ransom, v.result, v.flag, v.quickNow, v.noQuick, v.scrolls, !!v.bank, this.phone, this.tall, this.moreOpen, this.sheetOpen, this.sheetKind, settings().tacFast, this.endHidden, this.foeArmed, this.qFocus, this.dSel, v.deploy ? [v.deploy.ready, v.deploy.foeReady] : null, settings().tacDanger, settings().tacQueueFold, v.stacks.map((s) => s.waited), v.next]);
    if (key === this.key) return;
    this.key = key;
    const hero = (x: 0 | 1) => {
      const h = v.heroes[x];
      const pips = (n: number, cls: string) => `<span class="tb-pip ${cls}${n > 0 ? ' up' : n < 0 ? ' down' : ''}" title="${esc(L(cls === 'm' ? 'morale' : 'luck'))}">${cls === 'm' ? '⚑' : '✦'}${n > 0 ? `+${n}` : n}</span>`;
      const mine = x === v.you;
      // The hero beside the field (docs/17 H2): her four primaries and her will.
      const prim = h.prim ? `<span class="tb-prims">${PRIMS.map((p) => `<span class="tb-prim" title="${esc(PRIM_NAMES[p][lang() === 'ru' ? 1 : 0])}">${icon(PRIM_ICON[p], '', 'ico-xs')}${p === 'will' ? `${h.mana ?? 0}/${h.manaMax ?? 0}` : h.prim![p]}</span>`).join('')}${h.stam !== undefined ? `<span class="tb-prim tb-stamv" title="${esc(L('stam'))}">${icon('tree_survival', '', 'ico-xs')}${h.stam}/${h.stamMax ?? 0}</span>` : ''}</span>` : '';
      // docs/18: her path, and her innate move and ultimate (spent or not) — on her side of the field too.
      const moves = h.path && h.innate ? `<span class="tb-moves">${icon(INNATE[h.path].icon, '', `ico-xs tb-mv${h.innate === 'used' ? ' off' : ''}`)}${h.ult !== 'locked' ? icon(ULTIMATE[h.path].icon, '', `ico-xs tb-mv ult${h.ult === 'used' ? ' off' : ''}`) : ''}<i>${esc(CAPTAINS[h.path].archetype)}</i></span>` : '';
      return `${this.faceHtml(v, x, 'tb-face')}
        <div class="tb-who"><b>${esc(this.heroName(v, x))}</b><small>${esc(v.land && !mine && (isDriftKind(v.land.lair) || v.land.lair === 'find_chest' || roamOf(v.land.lair)) ? '' : placeName(h.ship))}</small>${prim}${moves}<span class="tb-pips"><span class="tb-pip tb-men">${esc(L('men', { n: h.men ?? 0, m: h.menStart ?? 0 }))}</span>${pips(h.morale, 'm')}${pips(h.luck, 'l')}${h.auto && mine ? `<span class="tb-auto">${esc(L('autoTurn'))}</span>` : ''}</span>${this.capsRow(v, x, 'tb-caps', true)}</div>`;
    };
    // docs/25 item 64: a group's boarding (the top band makes room for the captains beside the faces on a phone).
    el.classList.toggle('tb-grouped', this.grouped(v, 0) || this.grouped(v, 1));
    el.classList.toggle('tb-rp', !!v.replay);
    el.classList.toggle('tb-dep', !!v.deploy && !v.over);
    el.querySelector('.tb-hero.you')!.innerHTML = hero(v.you);
    el.querySelector('.tb-hero.foe')!.innerHTML = hero((1 - v.you) as 0 | 1);
    const turn = this.turnWord(v);
    el.querySelector('.tb-mid')!.innerHTML = v.replay ? `<div class="tb-round">${esc(L('replay.title'))}</div><div class="tb-turn">${esc(L('round', { n: v.round }))}</div><button class="btn tb-rpx" data-rpclose>${esc(L('replay.close'))}</button>` : v.deploy && !v.over ? `<div class="tb-round">${esc(L('dep.title'))}</div>` : `<div class="tb-round">${esc(L('round', { n: v.round }))}</div><div class="tb-turn${v.mine ? ' mine' : ''}">${act ? `<span class="tb-dot ${act.side === v.you ? 'you' : 'foe'}"></span>` : ''}${esc(turn)} <em class="tb-secs"></em></div><div class="tb-timer"><i></i></div>${this.clocksHtml(v)}`;
    // The order of the round, then the next round's first few.
    const qbox = el.querySelector('.tb-queue')!;
    qbox.innerHTML = this.queue(v);
    if (!this.phone) this.qGlide(qbox);
    qbox.querySelectorAll<HTMLElement>('.tb-q').forEach((b) => (b.onclick = () => this.qTap(Number(b.dataset.info))));
    // The feed: the last three things, in words — each as it is played on the field (owner, 2026-10-08).
    this.feedDom(v);
    // The captain's orders.
    const me = v.heroes[v.you];
    // The book's pages (docs/17 H2): each order's will beside it; the will left on the book's spine.
    // docs/18: her two stores side by side — Will for the magical pages and the common orders, Stamina for the
    // physical moves (it comes back a share every round).
    const bar = (cls: string, ico: string, k: K, n: number, m: number) => `<div class="tb-store ${cls}" title="${esc(L(k))}">${icon(ico, '', 'ico-xs')}<span class="tb-rbar"><i style="width:${m ? Math.round(Math.max(0, Math.min(1, n / m)) * 100) : 0}%"></i></span><b>${n}</b><small>/${m}</small></div>`;
    const will = me.mana !== undefined
      ? `<div class="tb-will">${bar('will', 'icon.ab_brine_mend', 'will', me.mana, me.manaMax ?? 0)}${me.stam !== undefined ? bar('stam', 'icon.tree_survival', 'stam', me.stam, me.stamMax ?? 0) : ''}</div>`
      : '';
    const page = (sp: (typeof me.spells)[number]) => {
      const wait = Math.max(0, sp.ready - v.round);
      const pool = sp.res === 'stam' ? me.stam : me.mana;
      const poor = sp.cost !== undefined && pool !== undefined && pool < sp.cost;
      const off = !v.mine || me.cast || wait > 0 || poor;
      const cost = sp.scroll ? ` <em class="tb-cost scroll">${esc(L('scroll', { n: sp.scroll }))}</em>` : sp.cost !== undefined ? ` <em class="tb-cost${sp.res === 'stam' ? ' stam' : ''}">${sp.cost}</em>` : '';
      return `<button class="btn tb-spell${this.targeting === sp.id ? ' on' : ''}${poor ? ' poor' : ''}${sp.scroll ? ' scroll' : ''}" data-spell="${sp.id}" ${off ? 'disabled' : ''}>${spIcon(sp.id)}<span><b>${esc(spName(sp.id))}${cost}</b><small>${wait > 0 ? esc(L('ready.in', { n: wait })) : poor ? esc(L(sp.res === 'stam' ? 'noStam' : 'noWill')) : esc(spText(sp.id))}</small></span></button>`;
    };
    // docs/18: her path's innate move and ultimate, each once a battle and free, beside the round's order. The move's own
    // name on the plate, «Сила пути» / «Высший приём» in the small line under it (a desk's 236 px column cut
    // «Сила пути: Последний залп» to «…Последни…», 29 and 74 px short, QA 2026-10-09).
    const move = (kind: 'innate' | 'ult') => {
      const st = kind === 'innate' ? me.innate : me.ult;
      if (!me.path || !st) return '';
      const mv = (kind === 'innate' ? INNATE : ULTIMATE)[me.path];
      const early = kind === 'ult' && v.round < (me.ultFrom ?? ULT_ROUND);
      const off = !v.mine || st !== 'ready' || early;
      const note = st === 'locked' ? L('ultLocked') : st === 'used' ? L('used') : early ? L('ultRound', { n: me.ultFrom ?? ULT_ROUND }) : L('free');
      return `<button class="btn tb-spell tb-move ${kind}${this.targeting === kind ? ' on' : ''}${st !== 'ready' ? ' spent' : ''}" data-move="${kind}" ${off ? 'disabled' : ''}>${icon(`icon.${mv.icon}`, '', 'ico')}<span><b>${esc(moveName(me.path, kind === 'ult'))}</b><small>${esc(L(kind))} · ${esc(note)}</small></span></button>`;
    };
    // Four pages on the panel (keys 1–4); the rest in the book, opened over the field as in HoMM3. A phone has no panel:
    // every page is in the book, opened by its round button.
    const more = me.spells.length > 4 || (this.phone && me.spells.length > 0);
    el.querySelector('.tb-spells')!.innerHTML = will + move('innate') + move('ult') + me.spells.slice(0, 4).map(page).join('') + (more ? `<button class="btn tb-bookbtn${this.bookOpen ? ' on' : ''}" data-book>${btIcon('bt_book', 'icon.bt_captain', 'ico')}<span><b>${esc(L('book'))}</b><small>${esc(L('book.n', { n: me.spells.length }))}</small></span></button>` : '');
    // The book over the field, as HoMM3's: two facing pages, a bookmark for each school she has pages of, the corners
    // to turn; painted when its picture is (bg.spellbook), parchment until then.
    const book = el.querySelector<HTMLElement>('.tb-book')!;
    book.classList.toggle('hidden', !(more && this.bookOpen));
    book.innerHTML = '';
    if (more && this.bookOpen) {
      const ru = lang() === 'ru' ? 1 : 0;
      // Over the whole battle, as large as the screen lets a 16:9 book be (a phone's field alone is too small for it). A
      // phone held upright has no room for the spread: one tall page of parchment, eight orders to it, its words as
      // large as on a phone on its side (--bk-w sets the book's type as well as its size).
      const tall = this.tall;
      const w = tall ? 720 : Math.max(240, Math.min(1100, innerWidth * 0.96, innerHeight * 0.94 * 16 / 9));
      // Six orders to a page only in a large book: in a phone's (≈600 px) three rows squeezed a two-line name's picture
      // to a strip (QA, 2026-10-04), so four to a page there.
      const per = tall ? 8 : w < 720 ? 4 : 6;
      const leaves = tall ? 1 : 2;
      const all = [...me.spells].sort((a, b) => SCHOOLS.indexOf(ORDERS[a.id]?.school as School) - SCHOOLS.indexOf(ORDERS[b.id]?.school as School) || (ORDERS[a.id]?.level ?? 0) - (ORDERS[b.id]?.level ?? 0));
      const schools = SCHOOLS.filter((sc) => all.some((sp) => ORDERS[sp.id]?.school === sc));
      const tab = this.bookTab !== 'all' && schools.includes(this.bookTab) ? this.bookTab : 'all';
      const list = tab === 'all' ? all : all.filter((sp) => ORDERS[sp.id]?.school === tab);
      const spreads = Math.max(1, Math.ceil(list.length / (per * leaves)));
      const at = Math.min(this.bookPage, spreads - 1);
      const side = (k: 0 | 1) => list.slice((at * leaves + k) * per, (at * leaves + k + 1) * per);
      const entry = (sp: (typeof me.spells)[number]) => {
        const wait = Math.max(0, sp.ready - v.round);
        const pool = sp.res === 'stam' ? me.stam : me.mana;
        const poor = sp.cost !== undefined && pool !== undefined && pool < sp.cost;
        const off = !v.mine || me.cast || wait > 0 || poor;
        const note = wait > 0 ? esc(L('ready.in', { n: wait })) : sp.scroll ? esc(L('scroll', { n: sp.scroll })) : sp.cost !== undefined ? `${icon(sp.res === 'stam' ? 'icon.tree_survival' : 'icon.ab_brine_mend', '', 'ico-xs')}${sp.cost}` : '';
        return `<button class="bk-sp${this.targeting === sp.id ? ' on' : ''}${poor ? ' poor' : ''}" data-spell="${sp.id}" ${off ? 'disabled' : ''}>${spIcon(sp.id, 'bk-ico')}<b>${esc(spName(sp.id))}</b><small>${note}</small></button>`;
      };
      const tabBtn = (id: School | 'all', ico: string, name: string) => `<button class="bk-tab${tab === id ? ' on' : ''}" data-booktab="${id}" title="${esc(name)}" aria-label="${esc(name)}">${ico}</button>`;
      const art = tall ? null : assetUrl('bg.spellbook');
      book.className = `tb-book bk${art ? ' painted' : ''}${tall ? ' tall' : ''}`;
      book.style.setProperty('--bk-w', `${Math.round(w)}px`);
      book.style.setProperty('--bk-rows', String(per / 2));
      book.style.backgroundImage = art ? `url('${art}')` : '';
      const head = `<h4>${esc(tab === 'all' ? L('book') : SCHOOL_NAMES[tab][ru])}</h4>`;
      book.innerHTML = (tall
        ? `<div class="bk-page l">${head}<div class="bk-will">${will}</div><div class="bk-grid">${side(0).map(entry).join('')}</div><i class="bk-no">${at + 1}</i></div>`
        : `<div class="bk-page l">${head}<div class="bk-grid">${side(0).map(entry).join('')}</div><i class="bk-no">${at * 2 + 1}</i></div>
        <div class="bk-page r"><div class="bk-will">${will}</div><div class="bk-grid">${side(1).map(entry).join('')}</div><i class="bk-no">${at * 2 + 2}</i></div>`) + `
        <div class="bk-tabs">${tabBtn('all', btIcon('bt_book', 'icon.bt_captain', 'ico'), L('book'))}${schools.map((sc) => tabBtn(sc, btIcon(BOOK_TAB[sc], `icon.${SCHOOL_ICON[sc]}`, 'ico'), SCHOOL_NAMES[sc][ru])).join('')}</div>
        <button class="bk-turn prev" data-bookpg="-1" ${at === 0 ? 'disabled' : ''} aria-label="‹">‹</button><button class="bk-turn next" data-bookpg="1" ${at >= spreads - 1 ? 'disabled' : ''} aria-label="›">›</button>
        <button class="bk-close" data-bookclose title="${esc(L('close'))}" aria-label="${esc(L('close'))}">✕</button>`;
      book.querySelectorAll<HTMLElement>('[data-booktab]').forEach((b) => (b.onclick = () => {
        this.bookTab = b.dataset.booktab as School | 'all';
        this.bookPage = 0;
        this.key = '';
        this.dom(v);
      }));
      book.querySelectorAll<HTMLElement>('[data-bookpg]').forEach((b) => (b.onclick = () => {
        this.bookPage = Math.max(0, Math.min(spreads - 1, at + Number(b.dataset.bookpg)));
        this.key = '';
        this.dom(v);
      }));
    }
    // The phone's round buttons (before the bindings below, which are theirs too).
    this.padDom(v);
    el.querySelectorAll<HTMLElement>('[data-rpclose]').forEach((b) => (b.onclick = () => this.stopReplay()));
    el.querySelectorAll<HTMLElement>('[data-spell]').forEach((b) => (b.onclick = () => {
      this.bookOpen = false;
      this.spell(b.dataset.spell as TacSpellId);
    }));
    el.querySelectorAll<HTMLElement>('[data-move]').forEach((b) => (b.onclick = () => this.move2(b.dataset.move as 'innate' | 'ult')));
    el.querySelectorAll<HTMLElement>('[data-book]').forEach((b) => (b.onclick = () => {
      // A phone's book is the kit's bottom sheet of cards (docs/23 item 62).
      if (this.phone) return this.openBook(v);
      this.bookOpen = !this.bookOpen;
      this.moreOpen = this.sheetOpen = false;
      if (this.bookOpen) this.showInfo(null);
      this.key = '';
      this.dom(v);
    }));
    el.querySelectorAll<HTMLElement>('[data-bookclose]').forEach((b) => (b.onclick = () => {
      this.bookOpen = false;
      this.key = '';
      this.dom(v);
    }));
    // The stack's own orders and the fight's.
    const officer = v.mine && act?.officer?.ready ? act.officer : null;
    const armed = this.strikeArmed > performance.now();
    // Each its painted icon and its word; a phone on its side shows the icons alone (the word in its title), and the
    // word again on one armed for a second tap.
    const lab = (t: string, tip?: string): string => `title="${esc(tip ?? t)}" aria-label="${esc(t)}"`;
    const word = (t: string): string => `<span class="tb-al">${esc(t)}</span>`;
    const auto = me.auto ? L('autoOff') : L('auto');
    // «Свиток автобоя» (owner, 2026-10-11): «Авто» with her scrolls' count; without one locked with the price, and «Купить».
    const sc = v.scrolls;
    const locked = this.scrollLocked(v);
    const autoTip = locked ? L('scLocked', { n: AUTO_SCROLL_PACKS[0].price }) : sc?.paid ? L('scPaid') : sc && !me.auto ? L('scN', { n: sc.n }) : undefined;
    const quickFree = !sc || !!sc.freeQuick || !!sc.paid;
    const cut = v.you === 0 ? L('fallBack') : L('cut');
    const ransomOn = this.ransomArmed > performance.now();
    const poor = !!v.ransom && this.purse() < v.ransom;
    const ransom = v.ransom ? (poor ? L('ransomShort', { n: v.ransom }) : ransomOn ? L('ransomSure', { n: v.ransom }) : L('ransom', { n: v.ransom })) : '';
    const strike = armed ? L('strikeSure') : L('strike');
    const danger = settings().tacDanger;
    // (one that cannot be used now: dimmed, and a tap says why — QA 2026-10-22)
    const off = (why: string | false): string => (why ? `aria-disabled="true" data-why="${esc(why)}"` : '');
    const offMine = v.mine ? false : this.offTurn(v);
    el.querySelector('.tb-acts')!.innerHTML = [
      v.deploy && !v.over ? `<button class="btn btn-primary" data-a="ready" ${lab(L('dep.ready'))} ${off(v.deploy.ready ? L('off.ready') : false)}>${btIcon('bt_charge', 'icon.bt_order')}${word(L('dep.ready'))}</button>` : '',
      `<button class="btn" data-a="log" ${lab(L('log.title'), L('log.tip'))}>${icon('icon.deed_ledger_partner', '', 'ico-sm')}${word(L('log.title'))}</button>`,
      v.over ? '' : `<button class="btn${danger ? ' on' : ''}" data-a="danger" aria-pressed="${danger}" ${lab(L('danger'), L('danger.tip'))}>${icon('icon.danger', '', 'ico-sm')}${word(L('danger'))}</button>`,
      `<button class="btn" data-a="wait" ${lab(L('wait'))} ${off(this.offWait(v))}>${btIcon('bt_wait', 'icon.bt_hold')}${word(L('wait'))}</button>`,
      `<button class="btn" data-a="defend" ${lab(L('defend'))} ${off(offMine)}>${btIcon('bt_defend', 'icon.mod_hull_plating')}${word(L('defend'))}</button>`,
      officer ? `<button class="btn btn-primary" data-a="order" ${lab(L(`o.${officer.order}` as K), L(`od.${officer.order}` as K))}>${icon(`icon.role_${officer.role}`, '', 'ico-sm')}${word(L(`o.${officer.order}` as K))}</button>` : '',
      act?.skill && act.side === v.you && SKILLS[act.skill.id].aim !== 'death' ? `<button class="btn btn-primary tb-skill${this.targeting === 'skill' ? ' on' : ''}" data-a="skill" ${lab(skName(act.skill.id), `${skName(act.skill.id)} (F): ${skText(act.skill.id)}`)} ${off(offMine || (!v.skillAim ? L('off.skill') : false))}>${skIcon(act.skill.id, 'ico-sm')}${word(skName(act.skill.id))}</button>` : '',
      `<button class="btn${me.auto ? ' on' : ''}${locked ? ' locked' : ''}" data-a="${locked ? 'buyscroll' : 'auto'}" ${lab(auto, autoTip)}>${btIcon('bt_auto', '')}${word(auto)}${this.scrollBadge(v, true)}</button>`,
      locked ? `<button class="btn btn-primary tb-scbuy" data-a="buyscroll" ${lab(L('scBuy'))}>${icon(AUTO_SCROLL_ICON, '', 'ico-sm')}${word(L('scBuy'))}</button>` : '',
      v.noQuick ? '' : `<button class="btn${v.quickNow ? ' btn-primary tb-quicknow' : ''}${!quickFree && locked ? ' locked' : ''}" data-a="${!quickFree && locked ? 'buyscroll' : 'quick'}" ${lab(L('quick'), v.quickNow ? L('quickNow') : quickFree ? undefined : locked ? L('scQuickLocked') : L('scQuick'))} ${v.over ? 'disabled' : ''}>${btIcon('bt_quick', '')}${word(L('quick'))}</button>`,
      v.canCut && !v.over ? `<button class="btn btn-danger" data-a="cut" ${lab(cut)}>${btIcon('bt_retreat', '')}${word(cut)}</button>` : '',
      v.ransom && !v.over ? `<button class="btn${ransomOn ? ' on armed' : ''}" data-a="ransom" ${lab(ransom, L('ransomTip'))} ${off(poor ? L('ransomShort', { n: v.ransom ?? 0 }) : false)}>${btIcon('bt_ransom', 'icon.coin')}${word(ransom)}</button>` : '',
      v.canStrike && !v.over ? `<button class="btn btn-danger${armed ? ' on armed' : ''}" data-a="surrender" ${lab(strike)}>${btIcon('bt_strike', '')}${word(strike)}</button>` : '',
    ].join('');
    el.querySelectorAll<HTMLElement>('[data-a]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a!;
      // On a phone the «…» closes once its order is given; the ransom and the colours stay open for the second tap.
      const asks = (a === 'ransom' && this.ransomArmed <= performance.now()) || (a === 'surrender' && this.strikeArmed <= performance.now());
      if (this.moreOpen && !asks) {
        this.moreOpen = false;
        this.key = '';
      }
      this.button(a);
      if (!this.key && this.view) this.dom(this.view);
    }));
    // The end (docs/23 item 63): one screen — won or lost and why, three rows (your losses, hers, the spoils), the
    // beaten who would follow her when they would, and one button.
    const banner = el.querySelector<HTMLElement>('.tb-banner')!;
    banner.classList.toggle('hidden', !v.over || this.endHidden);
    if (!v.over) this.endHeard = false;
    // the drums as a fight begins, a ping as her turn comes (the sound design, 2026-11-01; not on a replay)
    if (!v.over && !v.replay) {
      if (!this.startHeard) cue('drum');
      this.startHeard = true;
      if (v.mine && !this.mineHeard) cue('turn');
    } else this.startHeard = false;
    this.mineHeard = !!v.mine && !v.over;
    if (v.over) {
      const won = v.over.winner === v.you;
      // the end heard once: a fanfare, or two falling notes (not on a replay)
      if (!this.endHeard && !v.replay) cue(won ? 'win' : 'lose');
      this.endHeard = true;
      const why = v.over.why === 'rout' ? (won ? 'why.rout' : 'why.routLost') : v.over.why === 'struck' ? (won ? 'why.struck' : 'why.struckYou') : v.over.why === 'ransom' ? (won ? 'why.ransomThem' : 'why.ransomYou') : v.over.why === 'flag' ? (won ? 'why.flag' : 'why.flagLost') : 'why.rounds';
      // docs/18 II: ashore, the lair is broken, or the party thrown back or fallen back to the boats.
      const whyText = v.land && isShoreBoss(v.land.lair) ? BL(won ? 'why.won' : v.over.why === 'struck' ? 'why.retreat' : 'why.lost') : roamOf(v.land?.lair) ? RL(won ? 'why.won' : v.over.why === 'struck' ? 'why.retreat' : 'why.lost') : v.land?.lair === 'find_chest' ? FL(won ? 'why.chest' : v.over.why === 'struck' ? 'why.chestBack' : 'why.chestLost') : v.land && isDriftKind(v.land.lair) ? DL(won ? 'why.won' : v.over.why === 'struck' ? 'why.retreat' : 'why.lost') : v.land ? LL(won ? 'why.won' : v.over.why === 'struck' ? 'why.retreat' : 'why.lost') : L(why as K);
      const r = v.result;
      const none = `<em class="muted">${esc(L('res.none'))}</em>`;
      const faces = (xs: { u: UnitId; n: number }[]) => xs.length ? xs.map((x) => `<span class="tb-rs" title="${esc(unitName(x.u))}">${unitIcon(x.u, 'tb-rs-ico')}<i>−${x.n}</i></span>`).join('') : none;
      const loot = r?.loot ? lootParts(r.loot) : null;
      const spoils = [
        ...(r?.xp ? [`<span class="tb-lc" title="${esc(L('res.xp', { n: r.xp }))}">${icon('icon.xp', '', 'ico-sm')}+${r.xp}</span>`] : []),
        ...(r?.paid ? [`<span class="tb-lc bad" title="${esc(L('res.paid', { n: r.paid }))}">${icon('icon.coin', '', 'ico-sm')}−${r.paid}</span>`] : []),
        ...(loot?.chips ?? []),
        ...(loot?.lines ?? []).map((x) => `<span class="tb-lc tb-lw">${x}</span>`),
      ];
      // The beaten who came over (owner, 2026-10-08): «К вам примкнули: 6 матросов», and their faces.
      const came = r?.joined?.reduce((a, x) => a + x.n, 0) ?? 0;
      const joined = came > 0
        ? `<div class="tb-er tb-joined"><small><span class="tb-jl">${esc(L('res.joined', { n: `${came} ${plural(came, L('res.men1'), L('res.men2'), L('res.men5'))}` }))}</span><span class="tb-js">${esc(L('res.joinedShort', { n: came }))}</span></small><div class="tb-rs-row">${r!.joined!.map((x) => `<span class="tb-rs" title="${esc(unitName(x.u))}">${unitIcon(x.u, 'tb-rs-ico')}<i class="up">+${x.n}</i></span>`).join('')}</div></div>`
        : '';
      // docs/25 item 67: a group's boarding — every captain's share of her side's cut, and what it paid her.
      const sh = (r?.shares ?? []).filter((x) => x.side === v.you);
      const shares = sh.length > 1
        ? `<div class="tb-er tb-shares"><small>${esc(L('res.shares'))}</small><div class="tb-lchips">${sh.map((x) => `<span class="tb-lc tb-share${x.you ? ' you' : ''}" style="--cap:${capCol(v, x.side, x.slot)}" title="${esc(L('res.share', { name: personName(x.name), n: Math.round(x.share * 100) }))}">${(() => { const c = v.allies?.find((a) => a.side === x.side && a.slot === x.slot); return c ? this.capFaceHtml(c, 'tb-shf') : ''; })()}<b>${Math.round(x.share * 100)}%</b>${x.silver ? `<i>${icon('icon.coin', '', 'ico-xs')}${x.silver}</i>` : ''}</span>`).join('')}</div></div>`
        : '';
      const rows = r
        ? `<div class="tb-end-rows"><div class="tb-er"><small>${esc(L('res.lost'))}</small><div class="tb-rs-row">${faces(r.lost)}</div></div><div class="tb-er"><small>${esc(L('res.killed'))}</small><div class="tb-rs-row">${faces(r.killed)}</div></div>${joined}${shares}${r.arena ? '' : `<div class="tb-er"><small>${esc(L('res.loot'))}</small><div class="tb-lchips">${spoils.length ? spoils.join('') : none}</div></div>`}</div>`
        : '';
      banner.className = `tb-banner tb-end ${won ? 'won' : 'lost'}${v.land ? ' land' : ' sea'}${r ? ' tb-result' : ''}`;
      // docs/19 E14: a bout of the Colosseum — its rating under the why.
      const arenaLine = r?.arena ? `<span class="tb-why tb-arena${r.arena.rated ? (r.arena.delta >= 0 ? ' up' : ' down') : ''}">${icon('icon.item_duelling_pistols', '', 'ico-sm')}${esc(arenaEndLine(r.arena))}</span>` : '';
      // Owner, 2026-10-16: «Почему» (its sheet: each stack's harm, the turning point) and «Повтор» beside the button.
      // (owner, 2026-10-22: «плашка "почему" — её надо задизайнить как кнопку дальше»): the same button as «Дальше» —
      // its frame, height, words and padding (tb-endbtn) — the secondary of the pair, as the action row's (actBtnClass)
      const more = `${r?.why ? `<button class="k-btn k-btn--secondary k-btn--lg tb-endbtn tb-endx" data-why>${esc(L('why.btn'))}</button>` : ''}${r?.replay && !v.replay ? `<button class="k-btn k-btn--secondary k-btn--lg tb-endbtn tb-endx" data-replay="${esc(r.replay)}">${esc(L('replay'))}</button>` : ''}`;
      // (laid anew only when its words change: a redraw between the finger's down and up took «К морю» from under it and
      // the tap did nothing — QA 2026-10-22, the stack's end stood until a second tap)
      const endHtml = `<div class="tb-bsc"><b>${esc(L(won ? 'won' : 'lost'))}</b><span class="tb-why">${esc(whyText)}</span>${arenaLine}${r?.loot?.capture ? captureBlock(r.loot.capture) : ''}${rows}${v.land && !v.replay ? '<div data-fallen-slot class="tb-fallen"></div>' : ''}</div><div class="tb-endrow">${more}<button class="k-btn k-btn--primary k-btn--lg tb-endbtn" data-endbtn>${esc(v.replay ? L('replay.close') : v.land ? LL('close') : L('next'))}</button><button class="tb-endx2" data-endx title="${esc(L('close.x'))}" aria-label="${esc(L('close.x'))}"><i class="tb-pk-x" aria-hidden="true"></i></button></div>`;
      if (endHtml !== this.endHtml || !banner.querySelector('[data-endbtn]')) {
      this.endHtml = endHtml;
      banner.innerHTML = endHtml;
      banner.querySelector<HTMLElement>('[data-endx]')?.addEventListener('click', () => banner.querySelector<HTMLElement>('[data-endbtn]')?.click());
      banner.querySelector<HTMLElement>('[data-why]')?.addEventListener('click', () => this.openWhy(v));
      banner.querySelector<HTMLElement>('[data-replay]')?.addEventListener('click', (e) => this.askReplay((e.currentTarget as HTMLElement).dataset.replay!));
      banner.querySelector<HTMLElement>('[data-endbtn]')!.addEventListener('click', () => {
        const now = this.view;
        if (!now) return;
        if (now.replay) return this.stopReplay();
        // The button puts the reckoning away now (the field follows when the server lets the battle go); ashore it asks
        // again until the field is gone (endFrame), so the tap always takes.
        this.endHidden = true;
        banner.classList.add('hidden');
        if (now.land) {
          this.closeAskAt = performance.now();
          this.send({ t: 'lair', action: 'close' });
        } else this.send({ t: 'tac_done' }); // the grace after it runs its last seconds (owner, 2026-10-22, inbattle.ts)
      });
      banner.querySelectorAll<HTMLElement>('[data-cap]').forEach((b) => (b.onclick = () => this.send({ t: 'drift', action: 'capture', choice: b.dataset.cap as 'take' })));
      // docs/35: a fight ashore over — her fallen and the quick «Воскресить», as on a boarding's result.
      if (v.land && !v.replay) this.onFallenSlot?.(banner);
      }
    } else this.endHtml = '';
    // The phone's book follows the battle while it is open (the will spent, a page ready again).
    if (this.sheetKind === 'book' && this.sheetH?.open) {
      if (v.over) this.closeSheet();
      else this.sheetH.body.innerHTML = this.bookHtml(v);
    }
    // The page whose words are open, drawn anew: the words follow it (its «ready in N»), or go with it.
    this.refreshWords();
    this.hint(v);
    if (this.info !== null) this.showInfo(this.info);
  }

  /** The feed's last three things that have been played on the field by now (tick keeps it up with the play). */
  private feedKey = '';
  private feedDom(v: TacView): void {
    const lines = this.el?.querySelector('.tb-lines');
    if (!lines) return;
    const now = performance.now();
    const played = v.log.filter((e) => e.k !== 'move' && (this.eventAt.get(e.i) ?? 0) <= now).slice(-3);
    const key = `${played.map((e) => e.i).join(',')}${lang()}`;
    if (key === this.feedKey) return;
    this.feedKey = key;
    const words = played.map((e) => this.words(e, v)).filter(Boolean);
    lines.innerHTML = words.map((w, i) => `<div class="${i === words.length - 1 ? 'new' : ''}">${esc(w)}</div>`).join('');
  }

  private words(e: TacEvent, v: TacView): string {
    const name = (id?: number) => (id !== undefined ? this.names.get(id) : undefined) ?? '…';
    switch (e.k) {
      case 'hit':
      case 'shot':
      case 'ret':
        return L(e.id === 'volley' ? 'log.volley' : e.id === 'mad' ? 'log.mad' : `log.${e.k}`, { a: name(e.s), b: name(e.t), dmg: e.dmg ?? 0, kills: e.kills ?? 0 });
      case 'die':
        return L('log.die', { a: name(e.s) });
      case 'spell':
      case 'innate':
      case 'ult': {
        // docs/25 item 64: in a group's boarding, the captain who gave it by name.
        const by = this.grouped(v, e.side) ? v.allies?.find((a) => a.side === e.side && a.slot === (e.who ?? 0)) : undefined;
        const what = e.k === 'spell' ? spName(e.id as TacSpellId) : moveName(e.id ?? '', e.k === 'ult');
        if (by && e.via !== 'scroll') return L(e.k === 'spell' ? 'log.spellBy' : e.k === 'ult' ? 'log.ultBy' : 'log.innateBy', { who: personName(by.name), name: what, kills: e.kills ?? 0 });
        if (e.k === 'spell') return L(e.via === 'scroll' ? 'log.scroll' : 'log.spell', { side: L(e.side === v.you ? 'side.you' : 'side.foe'), name: what, kills: e.kills ?? 0 });
        return L(e.k === 'ult' ? 'log.ult' : 'log.innate', { side: L(e.side === v.you ? 'side.you' : 'side.foe'), name: what, kills: e.kills ?? 0 });
      }
      case 'join': {
        const by = v.allies?.find((a) => a.side === e.side && a.slot === (e.n ?? 0));
        return L('log.join', { name: personName(by?.name ?? '…'), n: e.on?.length ?? 0 });
      }
      case 'skill':
        // Owner, 2026-10-18: «Банши: Ледяные оковы».
        return SL('log', { a: name(e.s), b: skName(e.id as SkillId) });
      case 'again':
        return L('log.again', { a: name(e.s) });
      case 'boss': {
        const who = (e.on ?? []).map((id) => name(id)).join(', ');
        return who ? BL('log.boss', { move: shoreMove(e.id), who }) : BL('log.bossAlone', { move: shoreMove(e.id) });
      }
      case 'order':
        return e.id === 'harpoon' && e.t !== undefined ? L('log.harpoon', { a: name(e.s), b: name(e.t), dmg: e.dmg ?? 0, kills: e.kills ?? 0 }) : L('log.order', { a: name(e.s), name: L(`o.${e.id}` as K) });
      case 'round':
        return L('log.round', { n: e.n ?? 0 });
      case 'flag':
        return L('log.flag', { side: L(e.side === v.you ? 'side.you' : 'side.foe') });
      case 'siege': {
        // docs/19 E5: the catapult, the ship's broadside, a tower.
        if (e.id === 'tower') return CL('siege.tower', { t: name(e.t), dmg: e.dmg ?? 0, kills: e.kills ?? 0 });
        const y = e.hex !== undefined ? hexY(e.hex) : 0;
        const part = CL(y === 4 ? 'siege.part.gate' : y === 1 || y === 7 ? 'siege.part.tower' : 'siege.part.wall');
        const res = CL(!e.dmg ? 'siege.res.miss' : (e.n ?? 1) <= 0 ? 'siege.res.down' : 'siege.res.hit');
        return CL(e.id === 'gun' ? 'siege.gun' : 'siege.cat', { part, res });
      }
      case 'burn':
        return L('log.burn', { a: name(e.s), dmg: e.dmg ?? 0, kills: e.kills ?? 0 });
      case 'fear':
        return L(e.id === 'terror' ? 'log.terror' : e.id === 'dread' ? 'log.dread' : e.id === 'still' ? 'log.still' : e.id === 'mad' ? 'log.lost' : 'log.fear', { a: name(e.s) });
      case 'poison':
      case 'regen':
        return L(e.k === 'poison' && e.id === 'sick' ? 'log.sick' : e.k === 'regen' && (e.id === 'mend' || e.id === 'drain' || e.id === 'role') ? `log.${e.id}` : `log.${e.k}`, { a: name(e.s), dmg: e.dmg ?? 0, kills: e.kills ?? 0 });
      case 'timeout':
        return L(e.id === 'crew' ? 'log.crew' : 'log.timeout', { a: name(e.s) }); // (the practice fight: her crew played it)
      case 'wait':
      case 'defend':
      case 'morale':
      case 'luck':
        return L(`log.${e.k}`, { a: name(e.s) });
      default:
        return '';
    }
  }

  /** Owner, 2026-10-16: the deployment's line — what to do, or that hers are set — and its seconds. */
  private depText(v: TacView): string {
    const t = Math.max(0, Math.ceil((v.deploy?.ends ?? 0) - this.bnow(v)));
    // A phone's top band holds the short line (its whole words in its title).
    return this.phone ? L(v.deploy?.ready ? 'dep.shortWait' : 'dep.short', { t }) : L(v.deploy?.ready ? 'dep.wait' : 'dep.hint', { t });
  }

  private hint(v: TacView): void {
    const h = this.el!.querySelector('.tb-hint')!;
    if (v.deploy && !v.over) {
      h.textContent = this.depText(v);
      h.classList.remove('hidden');
      return;
    }
    const act = v.stacks.find((s) => s.id === v.active);
    const own = this.targetKind() === 'own';
    const lead = this.leadHint(v);
    // docs/25 item 64: an ally's stack on its turn (her name), or you come aboard as the next round opens.
    const ally = !v.mine && act && act.side === v.you && (act.own ?? 0) !== Math.max(0, this.mySlot(v)) ? this.capOf(v, act) : undefined;
    const text = v.over ? '' : lead && !this.targeting && !this.pickOn() ? lead : this.mySlot(v) < 0 ? L('hint.coming') : !v.mine ? (act && act.side !== v.you ? L('hint.wait') : ally && !ally.auto ? L('hint.ally', { name: personName(ally.name) }) : '') : this.targeting === 'skill' && this.castOn === null ? SL(this.skillHexAim(v) ? 'aim.hex' : own ? 'aim.own' : 'aim.enemy') : this.targeting && this.castOn === null ? L(own ? 'hint.own' : 'hint.target') : this.pickOn() ? L('hint.again') : v.moved ? L('pk.moved') : v.warn?.length ? BL('hint.warn') : v.shoot.length ? L('hint.shoot') : L('hint.move');
    h.textContent = text;
    h.classList.toggle('hidden', !text);
  }

  /** docs/25 items 48, 49, 52: what the hint line says first — the flag lost or held, the clock spent, the quick fight
   *  offered at once, the flag's rule while she waits on the other side (null: the usual words). */
  private leadHint(v: TacView): string | null {
    if (v.over) return null;
    const f = v.flag, me = v.you, foe = (1 - v.you) as 0 | 1;
    if (f) {
      const on = (side: 0 | 1, hex: number) => v.stacks.some((s) => s.side === side && s.hex === hex);
      if (on(foe, f.hex[me])) return L('hint.flagLost', { n: f.held[foe], m: f.need });
      if (on(me, f.hex[foe])) return L('hint.flagHeld', { n: f.held[me], m: f.need });
    }
    // QA 2026-10-22: the practice fight — what to do, and that the crew plays a turn she lets run out
    if (v.lesson && v.mine && !this.targeting) return L('hint.lesson');
    if (v.mine && this.bankNow(v, me, Math.max(0, this.mySlot(v))) === 0) return L('clock.out');
    if (v.quickNow) return L('quickNow');
    if (f && (!v.mine || v.round <= 1)) return L('hint.flag', { m: f.need });
    return null;
  }

  /** docs/25 item 48: a captain's chess clock left now — the side whose turn runs on it loses its seconds as they go
   *  (her clock started once what came before her turn was played: `ends` less the turn's seconds, or what was left). */
  /** docs/25 item 64: whether a captain of the field plays by herself (the auto-battle). */
  private capAuto(v: TacView, side: 0 | 1, slot: number): boolean {
    const c = v.allies?.find((a) => a.side === side && a.slot === slot);
    if (c) return c.auto;
    return slot === 0 ? v.heroes[side].auto : false;
  }
  private bankNow(v: TacView, side: 0 | 1, slot = 0): number {
    // docs/25 item 64: each captain of a group keeps her own clock (her slot's).
    const ally = slot > 0 ? v.allies?.find((a) => a.side === side && a.slot === slot) : undefined;
    const b = slot > 0 ? ally?.bank ?? -1 : v.bank?.[side] ?? -1;
    if (b < 0) return -1;
    const act = v.stacks.find((s) => s.id === v.active);
    if (v.over || !act || act.side !== side || (act.own ?? 0) !== slot || this.capAuto(v, side, slot)) return b;
    const from = v.ends - Math.min(v.turn ?? TAC_TURN, b);
    return Math.max(0, b - Math.max(0, this.bnow(v) - from));
  }

  /** The battle's clock now (owner, 2026-10-15: the 20 s to choose are real seconds): the view's `now` run on by the
   *  screen's own clock since it came; an old server's view, the sea's estimated time. */
  private bnow(v: TacView): number {
    const at = this.arrived.get(v);
    return v.now !== undefined && at !== undefined ? v.now + Math.max(0, performance.now() / 1000 - at) : this.now();
  }

  /** The turn now running: whether a captain's clock counts it down (hers, an ally's, the other captain's — not the
   *  sea's mind nor an auto-battle), the seconds left of it and its whole. */
  private turnClock(v: TacView): { clocked: boolean; left: number; whole: number } {
    const whole = v.turn ?? TAC_TURN;
    const act = v.stacks.find((s) => s.id === v.active);
    const clocked = !v.over && !!act && !this.capAuto(v, act.side, act.own ?? 0);
    return { clocked, left: Math.min(whole, Math.max(0, v.ends - this.bnow(v))), whole };
  }

  /** docs/25 items 48, 49, 52 on a phone: between the two captains at the top, the two chess clocks, the flag's count,
   *  the quick fight offered at once, and the one line that matters (the flag lost or held, the clock spent) — the top
   *  band, never the field's middle. */
  private topHtml(v: TacView): string {
    if (v.over) return '';
    if (v.deploy) return `<div class="tb-top tb-band"><div class="tb-tline tb-dline" title="${esc(L(v.deploy.ready ? 'dep.wait' : 'dep.hint', { t: '' }).replace(/ · s*S*$/, ''))}">${esc(this.depText(v))}</div></div>`;
    if (v.replay) return `<div class="tb-top tb-band"><div class="tb-tline tb-rpline"><span>${esc(L('replay.title'))} · ${esc(L('round', { n: v.round }))}</span><button class="tb-rpx" data-rpclose title="${esc(L('replay.close'))}" aria-label="${esc(L('replay.close'))}"><i class="tb-pk-x" aria-hidden="true"></i></button></div></div>`;
    const f = v.flag;
    const flag = f
      ? `<span class="tb-flagp" title="${esc(L('flag.tip', { m: f.need }))}" aria-label="${esc(L('flag.tip', { m: f.need }))}">${icon('icon.bt_colours', '', 'ico-xs')}<b>${f.held[v.you]}/${f.need}</b></span>`
      : '';
    const quick = v.quickNow ? `<button class="tb-qn" data-quicknow title="${esc(L('quickNow'))}" aria-label="${esc(L('quickNow'))}">${btIcon('bt_quick', 'icon.bt_charge', 'ico-xs')}<span>${esc(L('quick'))}</span></button>` : '';
    const lead = this.leadHint(v);
    const line = lead && lead !== L('quickNow') && (!f || lead !== L('hint.flag', { m: f.need }) || v.round <= 1) ? `<div class="tb-tline">${esc(lead)}</div>` : '';
    const row = `${this.clocksHtml(v)}${flag}`;
    if (!row && !quick && !line) return '';
    return `<div class="tb-top">${row ? `<div class="tb-trow">${row}</div>` : ''}${quick}${line}</div>`;
  }

  /** Seconds as m:ss. */
  private mmss(secs: number): string {
    const t = Math.max(0, Math.ceil(secs));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  /** The two chess clocks (hers first), each in its side's colour; none in a fight that keeps none. */
  private clocksHtml(v: TacView): string {
    if (!v.bank && !v.allies?.some((a) => a.bank !== undefined)) return '';
    // docs/25 item 64: the chess clock is each captain's own — yours first, then the one whose stack is on its turn (an
    // ally's in her colour, or hers); between two captains alone, the two sides' as before.
    const act = v.stacks.find((s) => s.id === v.active);
    const me = Math.max(0, this.mySlot(v));
    const one = (x: 0 | 1, slot: number) => {
      const mine = x === v.you && slot === me;
      const b = this.bankNow(v, x, slot);
      if (b < 0) return '';
      const c = slot > 0 || this.grouped(v, x) ? v.allies?.find((a) => a.side === x && a.slot === slot) : undefined;
      const tip = mine ? `${L('clock.you', { t: this.mmss(b) })}. ${L('clock.tip')}` : c ? L('clock.of', { name: personName(c.name), t: this.mmss(b) }) : L('clock.foe', { t: this.mmss(b) });
      const cls = mine ? 'you' : x === v.you ? 'ally' : 'foe';
      return `<span class="tb-clock ${cls}" data-clock="${x}:${slot}"${c ? ` style="--cap:${capCol(v, x, slot)}"` : ''} title="${esc(tip)}" aria-label="${esc(tip)}">${icon('icon.bt_hold', '', 'ico-xs')}<b>${this.mmss(b)}</b></span>`;
    };
    const other: [0 | 1, number] = act && !(act.side === v.you && (act.own ?? 0) === me) ? [act.side, act.own ?? 0] : [(1 - v.you) as 0 | 1, 0];
    return `<div class="tb-clocks">${one(v.you, me)}${one(other[0], other[1])}</div>`;
  }

  /** Once a frame: the clocks' numbers, the one that runs going down. */
  private clocksTick(v: TacView): void {
    if (!v.bank || !this.el) return;
    const act = v.stacks.find((s) => s.id === v.active);
    this.el.querySelectorAll<HTMLElement>('[data-clock]').forEach((c) => {
      const [xs, ss] = (c.dataset.clock ?? '0:0').split(':');
      const x = Number(xs) as 0 | 1, slot = Number(ss) || 0;
      const n = this.bankNow(v, x, slot);
      const txt = this.mmss(n);
      const b = c.querySelector('b');
      if (b && b.textContent !== txt) b.textContent = txt;
      c.classList.toggle('run', !v.over && !!act && act.side === x && (act.own ?? 0) === slot && !this.capAuto(v, x, slot));
      c.classList.toggle('low', n >= 0 && n < 15);
    });
  }

  /** Owner, 2026-10-16 («зоны угрозы»): the foes whose next turn is shown — the one picked (its face in the order bar, a
   *  tap, a long press, the blow being chosen) and, with «Опасные клетки» on, every one; where each may strike next turn
   *  (shared threatHexes, from the view as the server reckons it) and a shooter's full range. Null: none shown. */
  private threatZone(v: TacView): { hit: Set<number>; range: Set<number> } | null {
    if (v.over || (v.deploy && v.deploy.hidden)) return null;
    const foe = (id: number | null) => (id !== null ? v.stacks.find((s) => s.id === id && s.side !== v.you) : undefined);
    const ids = new Set<number>();
    if (settings().tacDanger) for (const s of v.stacks) if (s.side !== v.you) ids.add(s.id);
    for (const id of [this.qFocus, this.info, this.foeArmed]) if (foe(id)) ids.add(id!);
    if (!ids.size) return null;
    const key = `${v.seq}:${v.you}:${[...ids].sort((a, b) => a - b).join(',')}`;
    if (this.threatMemo?.key === key) return this.threatMemo;
    const hit = new Set<number>(), range = new Set<number>();
    const ship = !v.land && !v.siege && !v.arena;
    for (const id of ids) {
      const s = foe(id)!;
      const occ = new Set(v.stacks.filter((o) => o.id !== s.id).map((o) => o.hex));
      const z = threatHexes(v.cells, occ, s.hex, { speed: s.speed, fly: s.sp.includes('flying'), dive: s.sp.includes('diving') && !!v.land, gate: s.side === 1 && !!v.siege, fire: ship });
      for (const h of z.hit) hit.add(h);
      if (s.sp.includes('shooter') && s.shots > 0) for (let h = 0; h < v.cells.length; h++) if (v.cells[h] !== '#' && hexDist(h, s.hex) <= TAC_LONG_SHOT) range.add(h);
    }
    this.threatMemo = { key, hit, range };
    return this.threatMemo;
  }

  /** The stack's card: what it is, its numbers, its officer. A desk's beside the field; a phone's a bottom sheet
   *  (docs/23 item 59), opened by a long press and put away by a swipe, a tap beside it or its cross. */
  private showInfo(id: number | null): void {
    if (id !== this.info) this.spNote = null;
    this.info = id;
    const card = this.el?.querySelector<HTMLElement>('.tb-card');
    const v = this.view;
    if (!card || !v) return;
    const s = id !== null ? v.stacks.find((x) => x.id === id) : undefined;
    if (!s) {
      card.classList.add('hidden');
      this.info = null;
      if (this.sheetKind === 'card') this.closeSheet();
      return;
    }
    if (this.phone) {
      card.classList.add('hidden');
      const body = `<div class="tb-cardsh ${s.side === v.you ? 'you' : 'foe'}">${this.cardHtml(s, v, false)}</div>`;
      if (this.sheetKind === 'card' && this.sheetH?.open && this.sheetH.root.dataset.stack === String(s.id)) this.sheetH.body.innerHTML = body;
      else {
        this.closeSheet();
        this.sheetH = openSheet({ title: stackName(s), body, height: 'auto', cls: 'tb-sheetk tb-cardk', onClose: () => this.sheetGone('card') });
        this.sheetH.root.dataset.stack = String(s.id);
        this.sheetKind = 'card';
        this.sheetH.body.addEventListener('click', (e) => {
          const sp = (e.target as HTMLElement).closest<HTMLElement>('[data-spnote]');
          if (!sp) return;
          this.spNote = this.spNote === sp.dataset.spnote ? null : sp.dataset.spnote!;
          this.showInfo(this.info);
        });
      }
      return;
    }
    card.className = `tb-card ${s.side === v.you ? 'you' : 'foe'}`;
    card.innerHTML = this.cardHtml(s, v, true);
  }

  /** The card's markup: its face and name (on a desk; a sheet has its own title), its numbers by their painted marks,
   *  its state, its specials (a tap opens a special's words), its note. */
  private cardHtml(s: TacStackView, v: TacView, head: boolean): string {
    // Each number by its painted mark and its word (the word cut short in a narrow column, whole in the title).
    // A hero's bonus leaves a tenth on her attack and defence: 20,5 in Russian.
    const num = (n: number) => (Number.isInteger(n) ? String(n) : dec1(n));
    // Owner, 2026-10-10: her side's lift on her blows (her ship, her captain's skills and artifacts, backs to the rail)
    // and her captain's armour on what she takes — the card's numbers are the blow's.
    const lift = (n: number | undefined) => (n ? ` ${n > 0 ? '+' : '−'}${Math.abs(n)}%` : '');
    const row = (ic: string, k: K, val: string) => `<div title="${esc(L(k))}">${icon(ic, '', 'ico-xs')}<span>${esc(L(k))}</span><b>${esc(val)}</b></div>`;
    const o = s.officer;
    const d = s.unit ? UNITS[s.unit] : null;
    const note = this.spNote && s.sp?.includes(this.spNote as UnitSpecial) ? (this.spNote as UnitSpecial) : null;
    const face = figureArt(s) ? icon(figureArt(s)!, '', 'ico-md fig') : icon(stackArt(s), '', 'ico-md');
    const sub = `${d ? esc(L('tierOf', { n: d.tier })) : ''}${o ? `${d ? ' · ' : ''}${esc(personName(o.name))}` : ''}`;
    return `${head ? `<div class="tb-card-h">${face}<div><b>${esc(stackName(s))}</b><small>${sub}</small></div><button class="tb-cardx" title="${esc(L('close'))}" aria-label="${esc(L('close'))}"></button></div>` : `<div class="tb-card-h">${face}<div><small>${sub}</small></div></div>`}
      <div class="tb-stats">${row('icon.stat_crew', 'st.count', `${s.count} / ${s.start}`)}${row('icon.item_cutlass', 'st.atk', num(s.atk))}${row('icon.mod_hull_plating', 'st.def', `${num(s.def)}${lift(s.bonus?.taken)}`)}${row('icon.tree_boarding', 'st.dmg', `${s.dmg[0]}–${s.dmg[1]}${lift(s.sp?.includes('shooter') ? s.bonus?.shot : s.bonus?.melee)}`)}${row('icon.tattoo_heart', 'st.hp', `${s.hp} / ${s.hpMax}`)}${row('icon.item_seaboots', 'st.speed', String(s.speed))}${row('icon.mount_war_drums', 'st.init', String(s.init))}${s.shotsMax ? row('icon.item_powder_horn', 'st.shots', `${s.shots} / ${s.shotsMax}`) : ''}${row('icon.st_no_ret', 'st.ret', L(s.ret ? 'st.retYes' : 'st.retNo'))}</div>
      ${STATUS.some(([f]) => s[f]) ? `<div class="tb-sts">${STATUS.filter(([f]) => s[f]).map(([, ic, k]) => `<span class="chip tb-st${k === 'sts.defending' || k === 'sts.braced' || k === 'sts.again' ? ' good' : k === 'sts.waited' ? '' : ' bad'}">${btIcon(ic, '', 'ico-xs')}${esc(L(k))}</span>`).join('')}</div>` : ''}
      ${s.backs ? `<div class="tb-sts"><span class="chip tb-st good">${btIcon('bt_charge', '', 'ico-xs')}${esc(L('sts.backs', { n: s.backs }))}</span></div>` : ''}
      ${s.resist || this.covered(v).has(s.id) ? `<div class="tb-sts">${s.resist ? `<span class="chip tb-st good">${btIcon('st_braced', '', 'ico-xs')}${esc(L('sts.resist', { n: Math.round(s.resist * 100) }))}</span>` : ''}${this.covered(v).has(s.id) ? `<span class="chip tb-st good">${btIcon('bt_defend', '', 'ico-xs')}${esc(L('sts.cover'))}</span>` : ''}</div>` : ''}
      ${s.sp?.length ? `<div class="tb-sps">${s.sp.map((x) => `<button class="chip tb-spc${note === x ? ' on' : ''}" data-spnote="${esc(x)}" title="${esc(specialNote(x))}">${esc(specialName(x))}</button>`).join('')}</div>${note ? `<p class="tb-spn">${esc(specialNote(note))}</p>` : ''}` : ''}
      ${s.side !== v.you && !v.over ? `<p class="tb-thr">${btIcon('danger', 'icon.danger', 'ico-xs')}${esc(s.sp?.includes('shooter') && s.shots > 0 ? L('thr.shoot', { n: TAC_LONG_SHOT }) : L('thr.melee', { n: s.speed }))}</p>` : ''}
      ${this.skillCard(s)}
      <p class="muted">${esc(s.kind === 'officer' || !s.unit ? L(`kd.${s.kind}` as K) : unitNote(s.unit))}${o ? ` ${esc(L(`o.${o.order}` as K))}: ${esc(L(`od.${o.order}` as K))}` : ''}</p>`;
  }

  /** Owner, 2026-10-18: the card's lines for a creature's ability (its name, whether it is still hers, its numbers), its
   *  ranged shot (what it fires, its charges) and the abilities' holds on it now. */
  private skillCard(s: TacStackView): string {
    const out: string[] = [];
    if (s.skill) {
      const d = SKILLS[s.skill.id];
      const state = d.aim === 'death' ? SL('passive') : s.skill.ready ? SL('ready') : SL('used');
      out.push(`<p class="tb-skc${s.skill.ready ? '' : ' used'}">${skIcon(s.skill.id, 'ico-xs')}<b>${esc(skName(s.skill.id))}</b> <small>(${esc(state)})</small> ${esc(skText(s.skill.id))}</p>`);
    }
    if (s.unit && s.sp?.includes('shooter') && s.shotsMax) out.push(`<p class="tb-skc">${icon('icon.item_powder_horn', '', 'ico-xs')}${esc(SL('ranged', { kind: SL(`sh.${shotOf(s.unit)}` as keyof typeof SKEN), n: s.shotsMax }))}</p>`);
    if (s.held?.length) out.push(`<p class="tb-skc">${esc(SL('held', { list: s.held.map(skName).join(', ') }))}</p>`);
    return out.join('');
  }

  /** The phone's sheet put away (a card or the book). */
  private closeSheet(): void {
    const h = this.sheetH;
    if (this.wordsFor?.classList.contains('tb-bc')) this.hideWords();
    this.sheetH = null;
    this.sheetKind = null;
    if (h?.open) h.close('code');
  }

  /** A sheet gone by the captain's hand (a swipe, a tap beside it, its cross). */
  private sheetGone(kind: 'card' | 'book'): void {
    if (this.sheetKind !== kind) return;
    if (this.wordsFor?.classList.contains('tb-bc')) this.hideWords();
    this.sheetH = null;
    this.sheetKind = null;
    if (kind === 'card') this.info = null;
    this.key = '';
    if (this.view) this.dom(this.view);
  }

  /** The phone's book (docs/23 item 62): a bottom sheet of big cards — the officer's word, the path's two moves, then
   *  every page with its picture and its price; one tap takes a card (a page aimed at a stack is then given by a tap on
   *  it), a card that cannot be given now is dimmed with the reason. */
  private bookHtml(v: TacView): string {
    const me = v.heroes[v.you];
    const act = v.stacks.find((s) => s.id === v.active);
    const bar = (cls: string, ico: string, k: K, n: number, m: number) => `<div class="tb-store ${cls}" title="${esc(L(k))}">${icon(ico, '', 'ico-xs')}<span class="tb-rbar"><i style="width:${m ? Math.round(Math.max(0, Math.min(1, n / m)) * 100) : 0}%"></i></span><b>${n}</b><small>/${m}</small></div>`;
    const will = me.mana !== undefined ? `<div class="tb-bk-will">${bar('will', 'icon.ab_brine_mend', 'will', me.mana, me.manaMax ?? 0)}${me.stam !== undefined ? bar('stam', 'icon.tree_survival', 'stam', me.stam, me.stamMax ?? 0) : ''}</div>` : '';
    const card = (data: string, pic: string, name: string, note: string, off: boolean, cls = '') =>
      `<button class="tb-bc${cls}" ${data}${off ? ' disabled' : ''} title="${esc(name)}">${pic}<b>${esc(name)}</b><small>${note}</small></button>`;
    const cards: string[] = [];
    // Owner, 2026-10-16: the battle log and the danger hexes, first in the book.
    const danger = settings().tacDanger;
    cards.push(card('data-bk="log"', icon('icon.deed_ledger_partner', '', 'tb-bc-ico'), L('log.title'), esc(L('log.tip')), false, ' tool'));
    if (!v.over) cards.push(card('data-bk="danger"', icon('icon.danger', '', 'tb-bc-ico'), L('danger'), esc(`${L(danger ? 'danger.on' : 'danger.off')} · ${L('danger.tip')}`), false, ` tool${danger ? ' on' : ''}`));
    const o = act?.officer;
    const sk = act?.skill;
    if (sk && act!.side === v.you && SKILLS[sk.id].aim !== 'death') cards.push(card('data-bk="skill"', skIcon(sk.id, 'tb-bc-ico'), skName(sk.id), esc(sk.ready ? `${SL('ready')} · ${skText(sk.id)}` : SL('used')), !v.mine || !v.skillAim, ' officer'));
    if (o && act!.side === v.you) cards.push(card('data-bk="order"', icon(`icon.role_${o.role}`, '', 'tb-bc-ico'), L(`o.${o.order}` as K), esc(o.ready ? L('book.officer') : L('used')), !v.mine || !o.ready, ' officer'));
    for (const kind of ['innate', 'ult'] as const) {
      const st = kind === 'innate' ? me.innate : me.ult;
      if (!me.path || !st || st === 'locked') continue;
      const early = kind === 'ult' && v.round < (me.ultFrom ?? ULT_ROUND);
      const off = !v.mine || st !== 'ready' || early;
      cards.push(card(`data-bkmove="${kind}"`, icon(`icon.${(kind === 'innate' ? INNATE : ULTIMATE)[me.path].icon}`, '', 'tb-bc-ico'), moveName(me.path, kind === 'ult'), esc(st === 'used' ? L('used') : early ? L('ultRound', { n: me.ultFrom ?? ULT_ROUND }) : L('free')), off, ` mv ${kind}`));
    }
    const all = [...me.spells].sort((a, b) => SCHOOLS.indexOf(ORDERS[a.id]?.school as School) - SCHOOLS.indexOf(ORDERS[b.id]?.school as School) || (ORDERS[a.id]?.level ?? 0) - (ORDERS[b.id]?.level ?? 0));
    for (const sp of all) {
      const wait = Math.max(0, sp.ready - v.round);
      const pool = sp.res === 'stam' ? me.stam : me.mana;
      const poor = sp.cost !== undefined && pool !== undefined && pool < sp.cost;
      const off = !v.mine || me.cast || wait > 0 || poor;
      const price = sp.scroll ? esc(L('scroll', { n: sp.scroll })) : sp.cost !== undefined ? `<span class="tb-bc-cost${sp.res === 'stam' ? ' stam' : ''}">${icon(sp.res === 'stam' ? 'icon.tree_survival' : 'icon.ab_brine_mend', '', 'ico-xs')}${sp.cost}</span>` : '';
      // A card that cannot be taken says why (docs/23 item 93: an order given, her move gone, the enemy's fog — it showed
      // its price and did nothing).
      const note = wait > 0 ? esc(L('ready.in', { n: wait })) : poor ? esc(L(sp.res === 'stam' ? 'noStam' : 'noWill')) : me.hush ? esc(L('hushed')) : me.cast ? esc(L('castDone')) : !v.mine ? esc(L('theirTurn')) : price;
      cards.push(card(`data-bkspell="${sp.id}"`, spIcon(sp.id, 'tb-bc-ico'), spName(sp.id), note, off, `${poor ? ' poor' : ''}`));
    }
    return `${will}<div class="tb-bk-grid">${cards.join('')}</div>`;
  }

  private openBook(v: TacView): void {
    if (this.sheetKind === 'book' && this.sheetH?.open) return this.closeSheet();
    this.closeSheet();
    this.info = null;
    this.sheetOpen = false;
    this.sheetH = openSheet({ title: L('book'), body: this.bookHtml(v), height: 0.9, cls: 'tb-sheetk tb-bookk', onClose: () => this.sheetGone('book') });
    this.sheetKind = 'book';
    this.sheetH.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.tb-bc');
      if (!b || b.disabled) return;
      this.closeSheet();
      if (b.dataset.bk === 'order') this.button('order');
      else if (b.dataset.bk === 'skill') this.skill();
      else if (b.dataset.bk === 'log') this.openLog();
      else if (b.dataset.bk === 'danger') this.button('danger');
      else if (b.dataset.bkmove) this.move2(b.dataset.bkmove as 'innate' | 'ult');
      else if (b.dataset.bkspell) this.spell(b.dataset.bkspell as TacSpellId);
      this.key = '';
      if (this.view) this.dom(this.view);
    });
    // A finger held on a card (0,42 s) opens its whole words over it instead of giving the order; letting go keeps them
    // until the next touch. The click the browser makes of the long press is swallowed before the one above.
    const body = this.sheetH.body;
    let held = 0, sx = 0, sy = 0;
    body.addEventListener('pointerdown', (e) => {
      this.wordsHeld = false;
      this.hideWords();
      clearTimeout(held);
      const b = (e.target as HTMLElement).closest<HTMLElement>('.tb-bc');
      if (!b) return;
      sx = e.clientX;
      sy = e.clientY;
      held = window.setTimeout(() => {
        this.wordsHeld = true;
        this.showWords(b, true);
        navigator.vibrate?.(8);
      }, 420);
    });
    body.addEventListener('pointermove', (e) => {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(held);
    });
    for (const k of ['pointerup', 'pointercancel'] as const) body.addEventListener(k, () => clearTimeout(held));
    body.addEventListener('contextmenu', (e) => e.preventDefault());
    body.addEventListener('click', (e) => {
      if (!this.wordsHeld) return;
      this.wordsHeld = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
    this.key = '';
    this.dom(v);
  }

  // ------------------------------------------------------------------ the log, the why, the replay (owner, 2026-10-16)

  /** «Журнал боя»: every event of this fight in words, oldest first, the newest in view (its own sheet: it stays open
   *  while the fight goes on, and is kept up with it). */
  private logH: SheetHandle | null = null;
  private logHtml(): string {
    const lines = [...this.journal.entries()].sort((a, b) => a[0] - b[0]).map(([, w]) => w);
    if (!lines.length) return `<p class="muted">${esc(L('log.empty'))}</p>`;
    return `<ol class="tb-log">${lines.map((w) => `<li${/^(Round|Раунд) \d+/.test(w) ? ' class="rnd"' : ''}>${esc(w)}</li>`).join('')}</ol>`;
  }
  private openLog(): void {
    if (this.logH?.open) return this.logH.close('code');
    this.logH = openSheet({ title: L('log.title'), body: this.logHtml(), height: 0.85, cls: 'tb-sheetk tb-logk', onClose: () => (this.logH = null) });
    const b = this.logH.body;
    requestAnimationFrame(() => (b.scrollTop = b.scrollHeight));
  }
  private logRefresh(): void {
    const h = this.logH;
    if (!h?.open) return;
    const b = h.body;
    const end = b.scrollTop + b.clientHeight >= b.scrollHeight - 24;
    b.innerHTML = this.logHtml();
    if (end) b.scrollTop = b.scrollHeight;
  }

  /** «Почему» (owner, 2026-10-16): the reckoning's short why — dealt and taken, the captains' orders, the turning point,
   *  and each stack's harm dealt, taken and the men it felled; «Повтор» when the fight is kept. */
  private whyHtml(v: TacView, why: TacWhy, replay?: string): string {
    const nm = (u: UnitId) => unitName(u);
    const mine = why.stacks.filter((s) => s.side === v.you), theirs = why.stacks.filter((s) => s.side !== v.you);
    const sum = (xs: typeof mine, k: 'dealt' | 'taken') => xs.reduce((n, s) => n + s[k], 0);
    const t = why.turn;
    const turn = t
      ? t.k === 'spell' || t.k === 'innate' || t.k === 'ult'
        ? L('why.turnMove', { r: t.round, a: t.k === 'spell' ? spName(t.id as TacSpellId) : moveName(t.id ?? '', t.k === 'ult'), k: t.kills })
        : L('why.turn', { r: t.round, a: t.s ? `${nm(t.s)} (${L(t.side === v.you ? 'ours' : 'theirs')})` : '…', b: t.t ? nm(t.t) : '…', k: t.kills })
      : '';
    const row = (s: (typeof mine)[number]) =>
      `<tr${s.left <= 0 ? ' class="dead"' : ''}><td>${unitIcon(s.unit, 'tb-rs-ico')}<span>${esc(nm(s.unit))}</span><small>${s.left}/${s.start}${s.left <= 0 ? ` · ${esc(L('why.fell'))}` : ''}</small></td><td>${s.dealt}</td><td>${s.taken}</td><td>${s.kills}</td></tr>`;
    const table = (title: K, xs: typeof mine) =>
      `<h4>${esc(L(title))}</h4><table class="tb-why-t"><thead><tr><th></th><th colspan="3">${esc(L('why.head'))}</th></tr></thead><tbody>${xs.map(row).join('')}</tbody></table>`;
    return `<p class="tb-why-l"><b>${esc(L('why.total', { a: sum(mine, 'dealt'), b: sum(mine, 'taken') }))}</b></p>
      ${why.moves[0] || why.moves[1] ? `<p class="tb-why-l">${esc(L('why.moves', { a: why.moves[v.you], b: why.moves[1 - v.you] }))}</p>` : ''}
      ${turn ? `<p class="tb-why-l tb-why-turn">${esc(turn)}</p>` : ''}
      ${table('why.you', mine)}${table('why.foe', theirs)}
      ${replay ? `<button class="k-btn k-btn--primary k-btn--md tb-rpbtn" data-replay="${esc(replay)}">${icon('icon.bt_quick', '', 'ico-sm')}${esc(L('replay'))}</button>` : ''}`;
  }
  private whyH: SheetHandle | null = null;
  private openWhy(v: TacView): void {
    const r = v.result;
    if (!r?.why) return;
    this.whyH?.close('code');
    this.whyH = openSheet({ title: L('why.title'), body: this.whyHtml(v, r.why, v.replay ? undefined : r.replay), height: 0.85, cls: 'tb-sheetk tb-whyk', onClose: () => (this.whyH = null) });
    this.whyH.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-replay]');
      if (!b) return;
      this.whyH?.close('code');
      this.askReplay(b.dataset.replay!);
    });
  }

  /** «Повтор»: the server plays the kept fight again and sends its steps. */
  private askReplay(id: string): void {
    this.send({ t: 'tac_replay', id });
  }

  /** Owner, 2026-10-16 («Повторы»): her last twenty kept fights out of battle — the captain's menu asks for the list. */
  private rpsH: SheetHandle | null = null;
  private rpsWanted = false;
  openReplays(): void {
    this.rpsWanted = true;
    this.send({ t: 'tac_replay' });
  }
  private showReplays(list: NonNullable<Extract<ServerMsg, { t: 'tac_replay' }>['list']>): void {
    this.rpsH?.close('code');
    const when = (at: number) => new Date(at).toLocaleString(lang() === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const row = (x: (typeof list)[number]) => `<button type="button" class="tb-rps-row" data-rp="${esc(x.id)}"><span class="tb-rps-res ${x.won ? 'won' : 'lost'}">${esc(L(x.won ? 'rps.won' : 'rps.lost'))}</span><span class="tb-rps-vs"><b>${esc(L('rps.vs', { name: personName(x.vs) }))}</b><small>${esc(when(x.at))}${x.rounds ? ` · ${x.rounds} ${esc(plural(x.rounds, L('rps.r1'), L('rps.r2'), L('rps.r5')))}` : ''}${x.pvp ? ` · ${esc(L('rps.pvp'))}` : ''}</small></span>${icon('icon.bt_quick', '', 'ico-sm')}</button>`;
    const body = list.length ? `<div class="tb-rps">${list.map(row).join('')}</div>` : `<p class="muted">${esc(L('rps.empty'))}</p>`;
    this.rpsH = openSheet({ title: L('rps.title'), body, height: 'auto', cls: 'tb-sheetk tb-rpsk', onClose: () => (this.rpsH = null) });
    this.rpsH.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rp]');
      if (!b) return;
      this.rpsH?.close('code');
      this.askReplay(b.dataset.rp!);
    });
  }

  /** A kept fight's steps came (main.ts): the field laid out afresh as it opened, then played step by step. */
  onReplay(m: Extract<ServerMsg, { t: 'tac_replay' }>): void {
    if (m.list) {
      if (this.rpsWanted) this.showReplays(m.list);
      this.rpsWanted = false;
      return;
    }
    // Never over a fight being fought.
    if (this.view && !this.view.over && !this.view.replay) return;
    if (m.error || !m.base || !m.frames) {
      if (m.error) this.notice(serverText(m.error));
      return;
    }
    this.whyH?.close('code');
    this.logH?.close('code');
    this.closeSheet();
    // Whatever is on the field goes at once (the real fight's end, or another replay).
    this.rp = null;
    this.endHidden = true;
    this.busyUntil = this.endUntil = 0;
    this.render(null);
    this.endHidden = false;
    const base: TacView = { ...m.base, replay: true, mine: false, reach: [], melee: [], shoot: [], over: null, log: [], seq: 1 };
    delete base.pv;
    delete base.deploy;
    this.rp = { base, frames: m.frames, k: 0, log: [], seq: 1 };
    this.rpView = base;
    this.rpNext = performance.now() + 900;
  }
  private rpView: TacView | null = null;
  private rpNext = 0;
  /** The next step of the replay once the last is played. */
  private replayStep(): void {
    const rp = this.rp;
    if (!rp || this.busy() || performance.now() < this.rpNext || rp.k >= rp.frames.length) return;
    const f = rp.frames[rp.k++];
    rp.log.push(...f.log);
    if (rp.log.length > 40) rp.log.splice(0, rp.log.length - 40);
    const at = new Map(f.st.map((x) => [x[0], x]));
    const stacks = rp.base.stacks.filter((s) => at.has(s.id)).map((s) => {
      const x = at.get(s.id)!;
      return { ...s, hex: x[1], count: x[2], hp: x[3], shots: x[4], face: x[5], defending: false };
    });
    const men = (x: 0 | 1) => stacks.reduce((n, s) => n + (s.side === x ? s.count : 0), 0);
    const heroes = rp.base.heroes.map((h, x) => ({ ...h, men: men(x as 0 | 1) })) as TacView['heroes'];
    this.rpView = {
      ...rp.base, stacks, heroes, log: rp.log.slice(-TAC_PLAY_WINDOW), round: f.round, active: f.active, over: f.over ?? null, seq: ++rp.seq,
      order: f.active !== null ? [f.active] : [], next: [], ...(f.over ? { result: rp.base.result } : { result: undefined }),
    };
    this.rpNext = performance.now() + (f.log.length ? 120 : 260) / this.speed(this.rpView);
  }
  /** The replay put away. */
  private stopReplay(): void {
    if (!this.rp) return;
    this.rp = null;
    this.rpView = null;
    this.endHidden = true;
    this.busyUntil = this.endUntil = 0;
    this.render(null);
    this.endHidden = false;
  }

  /** A word over the field's top band for a moment (the replay that is no longer kept). */
  /** Why «Ждать» cannot be used now (false: it can). */
  private offWait(v: TacView): string | false {
    if (!v.mine) return this.offTurn(v);
    const act = v.stacks.find((s) => s.id === v.active);
    if (act?.waited) return serverText('This stack has waited once this round');
    if (v.moved) return serverText('She has marched: strike or defend');
    return false;
  }

  /** Why an order of a stack cannot be given now: the battle over, or not her turn. */
  private offTurn(v: TacView): string {
    return v.over ? L('off.over') : serverText('Not your turn');
  }

  private notice(text: string): void {
    document.querySelectorAll('.tb-notice').forEach((x) => x.remove()); // (a tap again: the newest words only)
    const n = document.createElement('div');
    n.className = 'tb-notice';
    n.setAttribute('role', 'status');
    n.textContent = text;
    document.body.append(n);
    setTimeout(() => n.remove(), 2600);
  }

  // ------------------------------------------------------------------ an order's whole words

  /** The words of a page of the panel or the book, a path's move or a card of a phone's book: its picture, name and
   *  price, its school and level, the whole of what it does, and why not now. */
  private wordsHtml(b: HTMLElement): string | null {
    const v = this.view;
    if (!v) return null;
    const me = v.heroes[v.you];
    const ru = lang() === 'ru' ? 1 : 0;
    const id = (b.dataset.spell ?? b.dataset.bkspell) as TacSpellId | undefined;
    const mv = (b.dataset.move ?? b.dataset.bkmove) as 'innate' | 'ult' | undefined;
    const head = (pic: string, name: string, sub: string, cost = '') =>
      `<div class="tb-words-h">${pic}<span><b>${esc(name)}${cost}</b><small>${esc(sub)}</small></span></div>`;
    if (id) {
      const sp = me.spells.find((x) => x.id === id);
      const o = ORDERS[id];
      const wait = sp ? Math.max(0, sp.ready - v.round) : 0;
      const pool = sp?.res === 'stam' ? me.stam : me.mana;
      const poor = !!sp && sp.cost !== undefined && pool !== undefined && pool < sp.cost;
      const cost = sp?.scroll ? ` <em class="tb-cost scroll">${esc(L('scroll', { n: sp.scroll }))}</em>` : sp?.cost !== undefined ? ` <em class="tb-cost${sp.res === 'stam' ? ' stam' : ''}">${icon(sp.res === 'stam' ? 'icon.tree_survival' : 'icon.ab_brine_mend', '', 'ico-xs')}${sp.cost}</em>` : '';
      const why = wait > 0 ? L('ready.in', { n: wait }) : poor ? L(sp!.res === 'stam' ? 'noStam' : 'noWill') : '';
      const sub = o ? `${SCHOOL_NAMES[o.school as School]?.[ru] ?? ''} · ${L('words.level', { n: o.level })}` : '';
      return `${head(spIcon(id), spName(id), sub, cost)}<p>${esc(spText(id))}</p>${why ? `<p class="tb-words-why">${esc(why)}</p>` : ''}`;
    }
    if (mv && me.path) {
      const m = (mv === 'innate' ? INNATE : ULTIMATE)[me.path];
      return `${head(icon(`icon.${m.icon}`, '', 'ico'), moveName(me.path, mv === 'ult'), L(mv))}<p>${esc(moveText(me.path, mv === 'ult'))}</p>`;
    }
    const act = v.stacks.find((s) => s.id === v.active);
    const o = act?.officer;
    if (b.dataset.bk === 'order' && o) return `${head(icon(`icon.role_${o.role}`, '', 'ico'), L(`o.${o.order}` as K), L('book.officer'))}<p>${esc(L(`od.${o.order}` as K))}</p>`;
    return null;
  }

  /** The words a moment after the mouse comes to rest on a page (not while it only crosses the panel). */
  private wordsSoon(b: HTMLElement): void {
    clearTimeout(this.wordsTimer);
    this.wordsTimer = window.setTimeout(() => b.isConnected && this.under(b) && this.showWords(b), 160);
  }

  /** The words beside the page (the panel's: over the field's edge, never over the next page), or over the card a
   *  finger holds; inside the screen whatever its size. */
  private showWords(b: HTMLElement, finger = false): void {
    clearTimeout(this.wordsTimer);
    const html = this.wordsHtml(b);
    if (!html) return this.hideWords();
    let w = this.wordsEl;
    if (!w || !w.isConnected) {
      w = this.wordsEl = document.createElement('div');
      w.className = 'tb-words hidden';
      w.id = 'tb-words';
      w.setAttribute('role', 'tooltip');
      document.body.append(w);
    }
    w.innerHTML = html;
    w.classList.remove('hidden');
    if (this.wordsFor && this.wordsFor !== b) this.wordsFor.removeAttribute('aria-describedby');
    this.wordsFor = b;
    b.setAttribute('aria-describedby', 'tb-words');
    const r = b.getBoundingClientRect();
    const ww = w.offsetWidth, wh = w.offsetHeight, m = 8;
    let x: number, y: number;
    if (finger) {
      x = r.left + r.width / 2 - ww / 2;
      y = r.top - wh - m;
      if (y < m) y = r.bottom + m;
    } else {
      x = r.right + m;
      if (x + ww > innerWidth - m) x = r.left - m - ww;
      y = r.top;
    }
    w.style.left = `${Math.round(Math.max(m, Math.min(innerWidth - m - ww, x)))}px`;
    w.style.top = `${Math.round(Math.max(m, Math.min(innerHeight - m - wh, y)))}px`;
  }

  /** The mouse over this page now (by where it rests, not «:hover»: a page drawn anew under a still mouse has none). */
  private under(b: HTMLElement): boolean {
    const at = document.elementFromPoint(this.ptrAt.x, this.ptrAt.y);
    return !!at && (at === b || b.contains(at));
  }

  private hideWords(): void {
    clearTimeout(this.wordsTimer);
    this.wordsFor?.removeAttribute('aria-describedby');
    this.wordsFor = null;
    this.wordsEl?.classList.add('hidden');
  }

  /** After the panel, the book or the phone's sheet is drawn anew: the words move to the same page's new element (its
   *  «ready in N» kept true), or go when the page has gone or the mouse has left it. */
  private refreshWords(): void {
    const was = this.wordsFor;
    if (!was || was.isConnected) return;
    const d = was.dataset;
    const sel = d.spell ? `[data-spell="${d.spell}"]` : d.move ? `[data-move="${d.move}"]` : d.bkspell ? `[data-bkspell="${d.bkspell}"]` : d.bkmove ? `[data-bkmove="${d.bkmove}"]` : d.bk ? `[data-bk="${d.bk}"]` : '';
    const scope = was.classList.contains('tb-bc') ? this.sheetH?.body : was.classList.contains('bk-sp') ? this.el?.querySelector('.tb-book') : this.el?.querySelector('.tb-spells');
    const now = sel && scope ? scope.querySelector<HTMLElement>(sel) : null;
    if (now && (this.wordsHeld || now.classList.contains('tb-bc') || this.under(now) || now.matches(':focus-visible'))) this.showWords(now, now.classList.contains('tb-bc'));
    else this.hideWords();
  }

  // ------------------------------------------------------------------ the auto-battle scroll

  /** «Свиток автобоя» (owner, 2026-10-11): her «Авто» is shut — no scroll on her account and none spent on this battle. */
  private scrollLocked(v: TacView): boolean {
    const sc = v.scrolls;
    return !!sc && !sc.paid && sc.n <= 0 && !v.heroes[v.you].auto && !v.over;
  }

  /** The mark on her «Авто»: her scrolls' count, or the lock (on the desk, the lock with the price in doubloons). */
  private scrollBadge(v: TacView, desk = false): string {
    const sc = v.scrolls;
    if (!sc || sc.paid || v.heroes[v.you].auto || v.over) return '';
    if (sc.n > 0) return `<b class="tb-scn" aria-hidden="true">${sc.n}</b>`;
    return desk ? `<span class="tb-scp" aria-hidden="true"><i class="tb-lock"></i>${icon('doubloon', '', 'ico-xs')}${AUTO_SCROLL_PACKS[0].price}</span>` : '<i class="tb-lock" aria-hidden="true"></i>';
  }

  /** The premium shop opened at its scrolls (main.ts listens): bought there, the battle's view comes again with them. */
  private openShop(): void {
    dispatchEvent(new CustomEvent('gravetide:shop', { detail: 'scrolls' }));
  }

  // ------------------------------------------------------------------ orders

  private order(a: TacAction): void {
    this.send({ t: 'tac', act: a });
  }

  private button(a: string): void {
    const v = this.view;
    if (!v) return;
    if (a === 'wait' || a === 'defend' || a === 'order' || a === 'ready') this.order({ a });
    else if (a === 'skill') this.skill();
    else if (a === 'log') this.openLog();
    else if (a === 'danger') {
      updateSettings({ tacDanger: !settings().tacDanger });
      this.threatMemo = null;
      this.key = '';
      this.dom(v);
    }
    else if (a === 'auto') this.order({ a: 'auto', on: !v.heroes[v.you].auto });
    else if (a === 'quick') this.order({ a: 'quick' });
    else if (a === 'buyscroll') this.openShop();
    else if (a === 'cut') this.send({ t: 'board_cut' });
    else if (a === 'ransom') {
      if (this.ransomArmed > performance.now()) {
        this.ransomArmed = 0;
        this.order({ a: 'ransom' });
      } else {
        this.ransomArmed = performance.now() + 3000;
        this.key = '';
        this.dom(v);
      }
    } else if (a === 'surrender') {
      if (this.strikeArmed > performance.now()) {
        this.strikeArmed = 0;
        this.order({ a: 'surrender' });
      } else {
        this.strikeArmed = performance.now() + 3000;
        this.key = '';
        this.dom(v);
      }
    }
    this.clearPick();
  }

  /** Whom the order or move being aimed is for. */
  private targetKind(): 'enemy' | 'own' | 'none' {
    const t = this.targeting;
    const me = this.view?.heroes[this.view.you];
    if (!t) return 'none';
    if (t === 'innate' || t === 'ult') return me?.path ? (t === 'innate' ? INNATE : ULTIMATE)[me.path].fx.target : 'none';
    if (t === 'skill') {
      const act = this.view?.stacks.find((s) => s.id === this.view?.active);
      const aim = act?.skill ? SKILLS[act.skill.id].aim : 'none';
      return aim === 'enemy' ? 'enemy' : aim === 'own' ? 'own' : 'none';
    }
    return TAC_SPELLS[t].target;
  }

  /** Owner, 2026-10-18: a creature's ability aimed at a hex (a leap, a summons) is being aimed now. */
  private skillHexAim(v: TacView): boolean {
    if (this.targeting !== 'skill') return false;
    const act = v.stacks.find((s) => s.id === v.active);
    return !!act?.skill && SKILLS[act.skill.id].aim === 'hex';
  }

  /** The picture and the name of what is being aimed (an order, a path move, a creature's ability). */
  private aimArt(v: TacView, t: TacSpellId | 'innate' | 'ult' | 'skill'): string {
    const me = v.heroes[v.you];
    if (t === 'skill') {
      const act = v.stacks.find((s) => s.id === v.active);
      return act?.skill ? skIcon(act.skill.id) : '';
    }
    return t === 'innate' || t === 'ult' ? (me.path ? icon(`icon.${(t === 'innate' ? INNATE : ULTIMATE)[me.path].icon}`, '', 'ico') : '') : spIcon(t);
  }
  private aimName(v: TacView, t: TacSpellId | 'innate' | 'ult' | 'skill'): string {
    const me = v.heroes[v.you];
    if (t === 'skill') {
      const act = v.stacks.find((s) => s.id === v.active);
      return act?.skill ? skName(act.skill.id) : '';
    }
    return t === 'innate' || t === 'ult' ? (me.path ? moveName(me.path, t === 'ult') : '') : spName(t);
  }

  /** Owner, 2026-10-18: the active stack's own ability — given at once when it needs no aim, else aimed (a tap on a
   *  stack it may fall on, or on a free hex for a leap or a summons). */
  private skill(): void {
    const v = this.view;
    const act = v?.stacks.find((s) => s.id === v.active);
    if (!v?.mine || !act?.skill || !v.skillAim) return;
    const aim = SKILLS[act.skill.id].aim;
    if (aim === 'none' || aim === 'self' || !v.skillAim.length) {
      this.targeting = null;
      this.order({ a: 'skill' });
      return;
    }
    this.targeting = this.targeting === 'skill' ? null : 'skill';
    this.clearPick();
    this.key = '';
    this.dom(v);
  }

  /** Her path's innate move or ultimate (docs/18): at once, or aimed at a stack. */
  private move2(kind: 'innate' | 'ult'): void {
    const v = this.view;
    const me = v?.heroes[v.you];
    if (!v?.mine || !me?.path) return;
    const target = (kind === 'innate' ? INNATE : ULTIMATE)[me.path].fx.target;
    if (target === 'none') {
      this.targeting = null;
      this.order({ a: kind });
      return;
    }
    this.targeting = this.targeting === kind ? null : kind;
    this.clearPick();
    this.key = '';
    this.dom(v);
  }

  private spell(id: TacSpellId): void {
    const v = this.view;
    if (!v?.mine) return;
    if (TAC_SPELLS[id].target === 'none') {
      this.targeting = null;
      this.order({ a: 'spell', id });
      return;
    }
    this.targeting = this.targeting === id ? null : id;
    this.clearPick();
    this.key = '';
    this.dom(v);
  }

  /** Keys: W wait, D defend, O the officer's word, A auto-battle, 1–4 the captain's orders, Enter (or Space) gives the
   *  first order of the choice open beside what was clicked (owner, 2026-10-15), Esc lets go. */
  onKey(e: KeyboardEvent): boolean {
    const v = this.view;
    if (!v || e.ctrlKey || e.metaKey || e.altKey) return false;
    // Owner, 2026-10-16: a replay takes no orders; Esc puts it away.
    if (v.replay) {
      if (e.key === 'Escape') this.stopReplay();
      return e.key === 'Escape';
    }
    const k = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    const code = e.code ?? '';
    if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && this.pickOn()) {
      const first = this.pickOptions(v)[0];
      if (first) this.pickAct(first.k);
      return true;
    }
    if (k === 'escape' && v.over && !this.endHidden) {
      this.el?.querySelector<HTMLElement>('.tb-banner [data-endbtn]')?.click();
      return true;
    }
    if (k === 'escape') {
      this.targeting = null;
      this.clearPick();
      this.bookOpen = false;
      this.showInfo(null);
      this.key = '';
      this.dom(v);
      return true;
    }
    if (code === 'KeyW') this.order({ a: 'wait' });
    else if (code === 'KeyD') this.order({ a: 'defend' });
    else if (code === 'KeyO') this.order({ a: 'order' });
    else if (code === 'KeyF') this.skill();
    else if (code === 'KeyA') {
      if (!v.heroes[v.you].auto && this.scrollLocked(v)) this.openShop();
      else this.order({ a: 'auto', on: !v.heroes[v.you].auto });
    }
    else if (code === 'KeyI') this.move2('innate');
    else if (code === 'KeyU') this.move2('ult');
    else if (/^Digit[1-4]$/.test(code)) {
      const sp = v.heroes[v.you].spells[Number(code.slice(5)) - 1];
      if (sp) this.spell(sp.id);
    } else return /^Key|^Digit|^Arrow|^Space/.test(code); // the helm and the guns wait while the decks fight
    return true;
  }

  // ------------------------------------------------------------------ the field under the finger

  private hexAt(e: { clientX: number; clientY: number }): number | null {
    const c = this.canvas;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best: number | null = null, bd = Infinity;
    for (let i = 0; i < TAC_W * TAC_H; i++) {
      const p = this.center(i);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return bd <= (this.size.w * 0.62) ** 2 ? best : null;
  }

  private stackAt(hex: number): TacStackView | undefined {
    return this.view?.stacks.find((s) => s.hex === hex);
  }

  /** A pointer's place on the stage (CSS px). */
  private onStage(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.canvas!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down(e: PointerEvent): void {
    this.cancelPress();
    // docs/25 item 11: a tap on the field skips the opening (and gives no order).
    if (this.intro) {
      this.intro = null;
      return;
    }
    const x = e.clientX, y = e.clientY;
    // A finger on a foe she may strike shows what the blow would do while it is down (owner, 2026-10-08), the side of
    // the foe it comes from chosen by where the finger lies on it (it may slide round the foe to choose); let go, and
    // she strikes. Held long, the stack's card instead.
    let foe = false;
    if (e.pointerType !== 'mouse' && this.view?.mine && !this.busy()) {
      const h = this.hexAt(e);
      const p = this.onStage(e);
      this.aimAt(h, p.x, p.y);
      foe = !!this.aimFoe;
    }
    const timer = window.setTimeout(() => {
      // A long press: the stack's card, whatever a tap on it would do (a foe in reach is struck by a tap).
      const h = this.hexAt({ clientX: x, clientY: y });
      const s = h !== null ? this.stackAt(h) : undefined;
      if (s) {
        if (this.phone && (this.moreOpen || this.sheetOpen || this.bookOpen)) {
          this.moreOpen = this.sheetOpen = this.bookOpen = false;
          this.key = '';
          if (this.view) this.dom(this.view);
        }
        this.showInfo(s.id);
      }
      this.press = null;
      if (foe) this.aimFoe = null;
    }, foe ? 800 : 450);
    this.press = { x, y, t: performance.now(), timer, foe };
    // Owner, 2026-10-16: the deployment — a finger (or the mouse) on a stack of hers drags it to a hex of her columns.
    const dv = this.view;
    if (dv?.deploy && !dv.deploy.ready && !dv.over) {
      const h = this.hexAt(e);
      const s = h !== null ? this.stackAt(h) : undefined;
      if (s && s.side === dv.you) {
        this.press.drag = s.id;
        this.press.from = h;
      }
    }
  }

  private cancelPress(): void {
    if (this.press) clearTimeout(this.press.timer);
    this.press = null;
  }

  private move(e: PointerEvent): void {
    if (e.pointerType === 'mouse') {
      this.hover = this.hexAt(e);
      // The preview under the sword (owner, 2026-10-08): the foe under the mouse, the side it is struck from by where
      // the mouse lies on it.
      if (!this.busy()) {
        const p = this.onStage(e);
        this.aimAt(this.hover, p.x, p.y);
        // Over the foe picked (owner, 2026-10-15): the side the mouse lies on is the side the blow comes from.
        if (this.foeArmed !== null && this.aimFoe?.t === this.foeArmed && this.aimFoe.from !== undefined && this.armFrom !== this.aimFoe.from) {
          this.armFrom = this.aimFoe.from;
          this.pickKey = '';
        }
      }
      // The attack cursor (owner, 2026-10-07: «при абордаже… при наведении на цель показывать иконку атаки»): over a
      // stack hers may strike, the sabres; one it may shoot, the gun (ui/cursor.ts, seahud.css).
      const v = this.view, s = this.hover !== null ? this.stackAt(this.hover) : undefined;
      const cur = v?.mine && !v.over && s ? (v.melee.includes(s.id) ? 'attack' : v.shoot.includes(s.id) ? 'guns' : '') : '';
      const c = e.currentTarget as HTMLElement;
      if ((c.dataset.cur ?? '') !== cur) {
        if (cur) c.dataset.cur = cur;
        else delete c.dataset.cur;
      }
    }
    // A finger on a foe may slide round it to choose the side it strikes from; off it, the blow is let go.
    if (this.press?.foe && this.aimFoe) {
      const s = this.view?.stacks.find((x) => x.id === this.aimFoe!.t);
      const p = this.onStage(e);
      const c = s ? this.center(s.hex) : null;
      if (s && c && Math.hypot(p.x - c.x, p.y - c.y) <= this.size.w * 1.25) {
        this.aimFoe = { t: s.id, from: this.view!.shoot.includes(s.id) ? undefined : this.strikeFor(this.view!, s, p.x, p.y) };
        if (Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 12) {
          clearTimeout(this.press.timer); // sliding to choose: no card
          this.press.timer = 0;
          this.press.slid = true;
        }
      } else {
        this.cancelPress();
        this.aimFoe = null;
      }
      return;
    }
    if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 12) {
      if (this.press.drag !== undefined) {
        clearTimeout(this.press.timer); // dragging a stack: no card
        this.press.timer = 0;
        this.press.slid = true;
      } else this.cancelPress();
    }
  }

  private up(e: PointerEvent): void {
    if (!this.press) return;
    // Owner, 2026-10-16: a stack of hers dragged in the deployment and let go on another hex.
    if (this.press.drag !== undefined && this.press.slid) {
      const id = this.press.drag;
      this.cancelPress();
      const h = this.hexAt(e);
      if (h !== null) this.deployTo(id, h);
      return;
    }
    const foe = this.press.foe && this.aimFoe ? this.view?.stacks.find((x) => x.id === this.aimFoe!.t)?.hex ?? null : null;
    const slid = !!this.press.slid;
    this.cancelPress();
    if (e.button === 2) return;
    // A finger let go on a foe it slid round: the foe it aimed at, from the side it chose (picked, not yet struck).
    this.tap(foe ?? this.hexAt(e), slid);
  }

  /** A tap (or a click) on the field. Owner, 2026-10-15 («сейчас ты просто тапаешь и сразу идешь. А я хочу чтобы был
   *  тап и выбор действия»): it only picks — a hex she may walk to, a foe she may strike or shoot, her own stack whose
   *  turn it is, the stack an aimed order is for — and the choice opens beside it (pickDom); the same thing tapped again
   *  gives the choice's first order. A foe's side to strike from: where the finger lay on it, or a hex beside it tapped
   *  after (`slid`: a finger slid round the foe to choose its side — that only chooses). */
  private tap(h: number | null, slid = false): void {
    const v = this.view;
    if (!v) return;
    // On a phone a tap beside the open round only closes it: the finger reaching to put it away must not also march a
    // stack or strike. (A card and the book are the kit's sheets: their scrim takes that tap.)
    if (this.phone && (this.info !== null || this.moreOpen || this.sheetOpen || this.bookOpen)) {
      this.showInfo(null);
      this.moreOpen = this.sheetOpen = this.bookOpen = false;
      this.key = '';
      this.dom(v);
      return;
    }
    if (this.info !== null) this.showInfo(null);
    const done = () => {
      this.pickKey = '';
      this.refresh();
    };
    if (h === null) {
      this.clearPick();
      this.aimFoe = null;
      return done();
    }
    const s = this.stackAt(h);
    // Owner, 2026-10-16: the deployment — a stack of hers picked, then a hex of her columns (or another of hers: the two
    // change places); a foe's card as ever.
    if (v.deploy && !v.over) {
      if (!v.deploy.ready && s && s.side === v.you) {
        if (this.dSel === s.id) this.dSel = null;
        else if (this.dSel !== null) this.deployTo(this.dSel, h);
        else this.dSel = s.id;
      } else if (!v.deploy.ready && this.dSel !== null && v.deploy.zone.includes(h)) this.deployTo(this.dSel, h);
      else if (s) this.showInfo(s.id);
      else this.dSel = null;
      this.key = '';
      this.dom(v);
      return done();
    }
    // The field takes no order while the last turn is still being played (owner, 2026-10-08): a card it may open.
    if (!v.mine || v.over || this.busy()) {
      this.clearPick();
      if (s) this.showInfo(s.id);
      return done();
    }
    // Owner, 2026-10-18: a creature's ability being aimed — at a stack the server allows, or (a leap, a summons) a hex.
    if (this.targeting === 'skill') {
      const aim = v.skillAim ?? [];
      const act = v.stacks.find((x) => x.id === v.active);
      const hexAim = !!act?.skill && SKILLS[act.skill.id].aim === 'hex';
      const pick = hexAim ? (aim.includes(h) ? h : null) : s && aim.includes(s.id) ? s.id : null;
      if (pick !== null) {
        if (this.castOn === pick && !slid) return this.pickAct('cast');
        this.clearPick();
        this.castOn = pick;
        return done();
      }
      this.clearPick();
      if (s) this.showInfo(s.id);
      return done();
    }
    // An order or a path move being aimed (docs/18): the stack it is for picked, the order given from the choice.
    if (this.targeting) {
      const own = this.targetKind() === 'own';
      if (s && (own ? s.side === v.you : s.side !== v.you)) {
        if (this.castOn === s.id && !slid) return this.pickAct('cast');
        this.clearPick();
        this.castOn = s.id;
        return done();
      }
      this.clearPick();
      if (s) this.showInfo(s.id);
      return done();
    }
    // Her own stack whose turn it is: defend, wait, the officer's word.
    if (s && s.id === v.active) {
      const again = this.selfPick;
      this.clearPick();
      this.selfPick = !again;
      this.aimFoe = null;
      return done();
    }
    if (s && s.side !== v.you) {
      if (!v.shoot.includes(s.id) && !v.melee.includes(s.id)) {
        this.clearPick();
        this.showInfo(s.id);
        return done();
      }
      if (this.foeArmed === s.id && !slid) return this.pickAct(v.shoot.includes(s.id) ? 'shoot' : 'attack');
      // The side she strikes from: where the finger or the mouse lay on the foe, else the hardest blow the preview shows.
      const from = this.aimFoe?.t === s.id && this.aimFoe.from !== undefined ? this.aimFoe.from : this.strikeFor(v, s, null, null);
      this.clearPick();
      this.foeArmed = s.id;
      this.armFrom = from;
      this.aimFoe = null;
      return done();
    }
    if (s) {
      this.clearPick();
      this.showInfo(s.id);
      return done();
    }
    // A hex beside the foe picked that she may strike it from: the blow comes from there (HoMM3: the sword's side).
    if (this.foeArmed !== null && (v.pv ?? []).some((p) => p.t === this.foeArmed && !p.shot && p.from === h)) {
      this.armFrom = h;
      return done();
    }
    if (v.reach.includes(h)) {
      if (this.preview === h) return this.pickAct('move');
      this.clearPick();
      this.preview = h;
      this.aimFoe = null;
      return done();
    }
    this.clearPick();
    this.aimFoe = null;
    done();
  }

  /** Owner, 2026-10-16: her stack set on a hex of her own columns (one of hers there takes her place; the server says
   *  why not, else). */
  private deployTo(id: number, hex: number): void {
    const v = this.view;
    this.dSel = null;
    if (!v?.deploy || v.deploy.ready || !v.deploy.zone.includes(hex)) return;
    const s = v.stacks.find((x) => x.id === id);
    if (!s || s.hex === hex) return;
    this.order({ a: 'deploy', s: id, hex });
  }

  /** A choice open on her turn (main.ts: Enter gives its first order, not the chat). */
  pickOpen(): boolean {
    return !!this.view?.mine && !this.view.over && this.pickOn();
  }

  /** Whether a choice is open beside something tapped. */
  private pickOn(): boolean {
    return this.preview !== null || this.foeArmed !== null || this.selfPick || this.castOn !== null;
  }

  private clearPick(): void {
    this.preview = this.foeArmed = this.castOn = null;
    this.selfPick = false;
    this.armFrom = undefined;
  }

  /** The orders of the choice open now, the first given by a second tap (or Enter): each with its icon, its word and,
   *  where the battle reckons it, what it would do (the fallen as a range, HoMM3's attack tooltip). */
  private pickOptions(v: TacView): PickOpt[] {
    const out: PickOpt[] = [];
    if (!v.mine || v.over) return out;
    const act = v.stacks.find((s) => s.id === v.active);
    const r = (x: [number, number]) => (x[0] === x[1] ? `${x[0]}` : `${x[0]}–${x[1]}`);
    const kills = (p: TacPreview | undefined) => (p ? L('pk.kills', { n: r(p.kills) }) : undefined);
    const tip = (label: string, p: TacPreview | undefined) => (p ? `${label}: ${L('pv.dmg')} ${r(p.dmg)}, ${L('pv.kills').toLowerCase()} ${r(p.kills)}` : label);
    if (this.castOn !== null && this.targeting) {
      const t = this.targeting;
      const me = v.heroes[v.you];
      void me;
      const art = this.aimArt(v, t);
      const name = this.aimName(v, t);
      out.push({ k: 'cast', icon: art, label: name, tip: name });
    } else if (this.foeArmed !== null) {
      const id = this.foeArmed;
      const pv = v.pv ?? [];
      if (v.shoot.includes(id)) {
        const p = pv.find((x) => x.t === id && x.shot);
        out.push({ k: 'shoot', icon: icon('icon.tattoo_cannon', '', 'ico'), label: L('pk.shoot'), sub: kills(p), tip: tip(L('pk.shoot'), p) });
      }
      if (v.melee.includes(id)) {
        const p = pv.find((x) => x.t === id && !x.shot && x.from === this.armFrom);
        out.push({ k: 'attack', icon: icon('icon.tattoo_sabres', '', 'ico'), label: L('pk.attack'), sub: kills(p), tip: tip(L('pk.attack'), p) });
      }
    } else if (this.preview !== null) {
      out.push({ k: 'move', icon: icon('icon.item_seaboots', '', 'ico'), label: L('pk.move') });
    } else if (this.selfPick && act) {
      out.push({ k: 'defend', icon: btIcon('bt_defend', 'icon.mod_hull_plating', 'ico'), label: L('defend') });
      out.push({ k: 'wait', icon: btIcon('bt_wait', 'icon.bt_hold', 'ico'), label: L('wait'), off: !!act.waited || !!v.moved });
      if (act.officer?.ready) out.push({ k: 'order', icon: btIcon('bt_order', 'icon.bt_officers', 'ico'), label: L('pk.order'), tip: L('order') });
      if (act.skill?.ready && v.skillAim) out.push({ k: 'skill', icon: skIcon(act.skill.id), label: skName(act.skill.id), tip: skText(act.skill.id) });
    }
    return out;
  }

  /** The choice's order given (or the choice let go). */
  private pickAct(k: string): void {
    const v = this.view;
    if (!v) return;
    const close = () => {
      this.clearPick();
      this.aimFoe = null;
      this.pickKey = '';
      this.key = '';
      this.dom(v);
    };
    if (k === 'cancel' || !v.mine || v.over || this.busy()) return close();
    const opt = this.pickOptions(v).find((o) => o.k === k);
    if (!opt || opt.off) return;
    if (k === 'move' && this.preview !== null) this.order({ a: 'move', to: this.preview });
    else if (k === 'shoot' && this.foeArmed !== null) this.order({ a: 'shoot', target: this.foeArmed });
    else if (k === 'attack' && this.foeArmed !== null) this.order(this.armFrom !== undefined ? { a: 'attack', target: this.foeArmed, from: this.armFrom } : { a: 'attack', target: this.foeArmed });
    else if (k === 'defend' || k === 'wait' || k === 'order') this.order({ a: k });
    else if (k === 'cast' && this.castOn !== null && this.targeting) {
      const t = this.targeting;
      const act = v.stacks.find((s) => s.id === v.active);
      const hexAim = t === 'skill' && !!act?.skill && SKILLS[act.skill.id].aim === 'hex';
      this.order(t === 'skill' ? (hexAim ? { a: 'skill', hex: this.castOn } : { a: 'skill', target: this.castOn }) : t === 'innate' || t === 'ult' ? { a: t, target: this.castOn } : { a: 'spell', id: t, target: this.castOn });
      this.targeting = null;
    } else if (k === 'skill') this.skill();
    close();
  }

  /** The hex the choice is open beside. */
  private pickHex(v: TacView): number | null {
    if (this.preview !== null) return this.preview;
    if (this.castOn !== null && this.skillHexAim(v)) return this.castOn;
    const id = this.foeArmed ?? this.castOn ?? (this.selfPick ? v.active : null);
    return id !== null ? v.stacks.find((s) => s.id === id)?.hex ?? null : null;
  }

  /** The choice for what was tapped (owner, 2026-10-15: «если тапнуть на цель, то я сперва могу увидеть сколько текущий
   *  моб убьет например, и потом внизу кнопка атаковать»): a row of finger-sized buttons in the bottom action band — the
   *  word on each and what it would do — between the corners' round buttons, and a cross to let it go; at the top when
   *  what was tapped lies under that band, so it never covers it. The full preview stands over the foe (tipDom). */
  private pickDom(v: TacView): void {
    const el = this.el?.querySelector<HTMLElement>('.tb-pick');
    if (!el) return;
    const at = v.mine && !v.over && !this.busy() && !this.bookOpen && this.info === null && this.pickOn() ? this.pickHex(v) : null;
    const opts = at !== null ? this.pickOptions(v) : [];
    if (at === null || !opts.length) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this.pickKey = '';
      return;
    }
    const key = JSON.stringify([opts, lang(), this.phone, at]);
    if (key !== this.pickKey) {
      this.pickKey = key;
      const btn = (o: PickOpt) =>
        `<button class="tb-pk ${o.k}" data-pk="${o.k}" role="menuitem" title="${esc(o.tip ?? o.label)}" aria-label="${esc(o.sub ? `${o.label}: ${o.sub}` : o.label)}"${o.off ? ' disabled' : ''}><span class="tb-pk-i">${o.icon}</span><span class="tb-pk-t"><b>${esc(o.label)}</b>${o.sub ? `<em>${esc(o.sub)}</em>` : ''}</span></button>`;
      el.innerHTML = `${opts.map(btn).join('')}<button class="tb-pk cancel" data-pk="cancel" role="menuitem" title="${esc(L('pk.cancel'))}" aria-label="${esc(L('pk.cancel'))}"><i class="tb-pk-x" aria-hidden="true"></i></button>`;
      el.setAttribute('aria-label', L('pk.label'));
      el.classList.remove('hidden');
    }
    const { w, cw, ch } = this.size;
    const c = this.center(at);
    const bw = el.offsetWidth, bh = el.offsetHeight;
    const l = 4 + (this.phone ? this.band.l : 0), r = cw - 4 - (this.phone ? this.band.r : 0);
    let x = (l + r) / 2 - bw / 2;
    x = r - l >= bw ? Math.max(l, Math.min(r - bw, x)) : Math.max(4, Math.min(cw - bw - 4, x));
    // The bottom band (clear of a phone's notch and home bar), unless what was tapped stands in it: then the top's.
    const safeB = this.phone ? 10 : 8;
    let y = ch - bh - safeB - (this.phone ? this.band.b : 0);
    const fig = { l: c.x - w * 0.6, r: c.x + w * 0.6, t: c.y - w * 1.45, b: c.y + w * 0.75 };
    const hits = (yy: number) => !(x + bw <= fig.l || x >= fig.r || yy + bh <= fig.t || yy >= fig.b);
    if (hits(y)) {
      const top = (this.phone ? Math.max(this.band.t, 58) : 8);
      if (!hits(top)) y = top;
    }
    y = Math.max(4, Math.min(ch - bh - 4, y));
    const tr = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (el.style.transform !== tr) el.style.transform = tr;
  }

  private refresh(): void {
    if (this.view) this.hint(this.view);
  }

  // ------------------------------------------------------------------ the preview under the sword (owner, 2026-10-08)

  /** The preview of the foe aimed at now (under the mouse, under the finger, or tapped once to be sure). */
  private pvOf(v: TacView): TacPreview | null {
    const a = this.aimNow();
    if (!a || !v.pv) return null;
    return v.pv.find((p) => p.t === a.t && (p.shot || p.from === a.from)) ?? null;
  }

  /** The hex she would strike foe `t` from with the pointer at (px, py) on the stage (HoMM3: the side of the foe the
   *  sword comes from) — the one beside it nearest the pointer's way from its middle; with the pointer on its middle,
   *  the hardest blow (from behind, then a flank), the nearer hex on a tie. None for a shot. */
  private strikeFor(v: TacView, t: TacStackView, px: number | null, py: number | null): number | undefined {
    const opts = (v.pv ?? []).filter((p) => p.t === t.id && !p.shot && p.from !== undefined);
    if (!opts.length) return undefined;
    const c = this.center(t.hex);
    const w = this.size.w || 30;
    if (px !== null && py !== null && Math.hypot(px - c.x, py - c.y) > w * 0.2) {
      const ang = Math.atan2(py - c.y, px - c.x);
      let best = opts[0], bd = Infinity;
      for (const o of opts) {
        const q = this.center(o.from!);
        let d = Math.abs(Math.atan2(q.y - c.y, q.x - c.x) - ang);
        if (d > Math.PI) d = 2 * Math.PI - d;
        if (d < bd) {
          bd = d;
          best = o;
        }
      }
      return best.from;
    }
    const act = v.stacks.find((s) => s.id === v.active);
    const steps = (h: number) => (act ? hexDist(act.hex, h) : 0);
    return [...opts].sort((a, b) => b.fl - a.fl || steps(a.from!) - steps(b.from!) || b.dmg[1] - a.dmg[1])[0].from;
  }

  /** The foe aimed at now: under a finger sliding round it, else the foe picked (struck from the side chosen), else the
   *  one under the mouse. */
  private aimNow(): { t: number; from?: number } | null {
    if (this.press?.foe && this.aimFoe) return this.aimFoe;
    if (this.foeArmed !== null) return { t: this.foeArmed, from: this.view?.shoot.includes(this.foeArmed) ? undefined : this.armFrom };
    return this.aimFoe;
  }

  /** Aim at the stack under the pointer (stage px), if it is a foe she may strike or shoot now; else let go. */
  private aimAt(h: number | null, px: number | null, py: number | null): void {
    const v = this.view;
    const s = h !== null ? this.stackAt(h) : undefined;
    if (!v || !s || !v.mine || v.over || this.targeting || s.side === v.you || !(v.melee.includes(s.id) || v.shoot.includes(s.id))) {
      this.aimFoe = null;
      return;
    }
    this.aimFoe = { t: s.id, from: v.shoot.includes(s.id) ? undefined : this.strikeFor(v, s, px, py) };
  }

  /** The preview's words: the harm and the fallen as ranges, a blow into the side or from behind, the answer. */
  private tipHtml(p: TacPreview): string {
    const r = (x: [number, number]) => (x[0] === x[1] ? `${x[0]}` : `${x[0]}–${x[1]}`);
    const rows = [
      p.shot ? `<div class="tb-pv-h">${esc(L('pv.shot'))}</div>` : '',
      `<div class="tb-pv-r"><span>${esc(L('pv.dmg'))}</span><b>${r(p.dmg)}</b>${p.twice ? `<i>×2</i>` : ''}</div>`,
      `<div class="tb-pv-r"><span>${esc(L('pv.kills'))}</span><b>${r(p.kills)}</b></div>`,
      p.ad && !this.phone ? `<div class="tb-pv-n">${esc(L('pv.ad', { n: `${p.ad > 0 ? '+' : '−'}${Math.abs(p.ad)}` }))}</div>` : '',
      p.fl ? `<div class="tb-pv-fl">${esc(L(p.fl === 2 ? 'fl.rear' : 'fl.side'))}</div>` : '',
      p.far ? `<div class="tb-pv-n">${esc(L('pv.far'))}</div>` : '',
      p.cov ? `<div class="tb-pv-n">${esc(L('pv.cov'))}</div>` : '',
      p.sweep ? `<div class="tb-pv-n">${esc(L('pv.sweep'))}</div>` : '',
      p.shot || p.sweep ? '' : p.ret ? `<div class="tb-pv-ret"><span>${esc(L('pv.ret'))}:</span><b>${p.ret[0] > 0 ? '−' : ''}${r(p.ret)}</b></div>` : `<div class="tb-pv-ret none">${esc(L('pv.noRet'))}</div>`,
      p.luck && !this.phone ? `<div class="tb-pv-n">${esc(L('pv.luck', { n: p.luck, a: p.lucky?.[0] ?? p.dmg[0] * 2, b: p.lucky?.[1] ?? p.dmg[1] * 2 }))}</div>` : '',
    ];
    return rows.join('');
  }

  /** The preview beside the foe aimed at (owner, 2026-10-08): on a desk beside it, on a phone over it (clear of the
   *  finger); kept on the stage. */
  private tipDom(v: TacView): void {
    const el = this.el?.querySelector<HTMLElement>('.tb-pv');
    if (!el) return;
    const p = v.mine && !v.over && !this.busy() && !this.targeting && !this.bookOpen && this.info === null ? this.pvOf(v) : null;
    const t = p ? v.stacks.find((s) => s.id === p.t) : undefined;
    if (!p || !t) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this.tipKey = '';
      return;
    }
    const key = `${JSON.stringify(p)}${lang()}${this.phone}`;
    if (key !== this.tipKey) {
      this.tipKey = key;
      el.innerHTML = this.tipHtml(p);
      el.setAttribute('aria-label', L('pv.label'));
      el.classList.toggle('flank', !!p.fl);
      el.classList.remove('hidden');
    }
    const { w, cw, ch } = this.size;
    const c = this.center(t.hex);
    const bw = el.offsetWidth, bh = el.offsetHeight;
    let x: number, y: number;
    if (this.phone) {
      x = c.x - bw / 2;
      y = c.y - w * 1.45 - bh;
      if (y < 4) y = c.y + w * 0.75;
    } else {
      // Beside the foe, on the side away from the hex she strikes it from (the blade's line stays in sight).
      const from = p.from !== undefined ? this.center(p.from) : null;
      const left = from ? from.x > c.x + 1 : false;
      x = left ? c.x - w * 0.62 - bw : c.x + w * 0.62;
      y = c.y - w * 0.75 - bh / 2;
      if (x + bw > cw - 4) x = c.x - w * 0.62 - bw;
      if (x < 4) x = c.x + w * 0.62;
    }
    x = Math.round(Math.max(4, Math.min(cw - bw - 4, x)));
    y = Math.round(Math.max(4, Math.min(ch - bh - 4, y)));
    const tr = `translate(${x}px, ${y}px)`;
    if (el.style.transform !== tr) el.style.transform = tr;
  }

  // ------------------------------------------------------------------ drawing

  /** A hex's centre on the board as it lies (the decks side by side, the corner at 0,0). */
  private lc(i: number): { x: number; y: number } {
    const { w } = this.size;
    const h = (w * 2) / SQ3;
    const x = hexX(i), y = hexY(i);
    // docs/25 item 3: a hex rides its deck's rise and fall (the gangway's between them); in the opening the
    // boarded deck slides in as the grapples bite (item 11). The painting's cache is laid level.
    // Owner, 2026-10-18 («Мостик в бою прогибается дугой … ровный по клеткам»): the gangway's hex lies on the straight
    // line between its two ends, no sag.
    const dy = this.level ? 0 : x < 5 ? this.roll[0] : x > 5 ? this.roll[1] : (this.roll[0] + this.roll[1]) / 2;
    const dx = this.level || x <= 5 ? 0 : this.slide;
    return { x: w * (x + 0.5 + (y & 1 ? 0.5 : 0)) + dx, y: h / 2 + y * h * 0.75 + dy };
  }
  /** The hexes laid level (the background's cache is drawn so). */
  private level = false;

  /** The board's turn onto the screen: screen = (a·x + c·y + e, b·x + d·y + f). */
  private xf(): [number, number, number, number, number, number] {
    const { ox, oy, rot, bw, bh } = this.size;
    if (rot === 1) return [0, -1, 1, 0, ox, oy + bw];
    if (rot === -1) return [0, 1, -1, 0, ox + bh, oy];
    return [1, 0, 0, 1, ox, oy];
  }

  /** docs/25 §3: the camera this frame — the knock (item 2), the opening's push (item 11), an ultimate's 7 % nearer
   *  its blow (item 12), the end drawn slowly back (item 20); none of the zooms with «меньше движения». A field with
   *  no sea under it (ashore) is drawn a hair larger while it shakes, so its edges stay covered. */
  private camera(v: TacView, now: number, t: number): void {
    const { cw, ch, w } = this.size;
    const kn = this.shake.at(now);
    let k = 1, px = cw / 2, py = ch / 2;
    if (!this.mo.still) {
      if (this.intro) k *= introZoom((now - this.intro.t0) / this.intro.dur);
      for (const f of this.pathFx) {
        if (!f.ult) continue;
        const z = ultZoom((t - f.t0) / PATH_FX_MS.ult);
        if (z <= 1) continue;
        k *= z;
        if (f.at.length) {
          px = f.at.reduce((a, p) => a + p.x, 0) / f.at.length;
          py = f.at.reduce((a, p) => a + p.y, 0) / f.at.length - w * 0.3;
        }
      }
      if (this.finale && now > this.finale.t0 && !v.land && !v.siege && !v.arena) k *= finaleZoom((now - this.finale.t0) / FINALE_MS);
    }
    const mag = Math.hypot(kn.x, kn.y);
    this.tally.maxKnock = Math.max(this.tally.maxKnock, +mag.toFixed(2));
    if (mag > 0 && (v.land || v.siege || v.arena)) k *= 1 + (2 * mag) / Math.max(1, Math.min(cw, ch));
    this.cam = { x: kn.x, y: kn.y, k, px, py };
  }
  /** The screen's transform with the camera (CSS px in). */
  private camTf(g: CanvasRenderingContext2D): void {
    const { dpr } = this.size;
    const { x, y, k, px, py } = this.cam;
    g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (px * (1 - k) + x), dpr * (py * (1 - k) + y));
  }
  /** The screen's transform without it (the weather, the film's frame, the captains at their corners). */
  private plainTf(g: CanvasRenderingContext2D): void {
    const { dpr } = this.size;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** A hex's centre on the screen. */
  private center(i: number): { x: number; y: number } {
    const p = this.lc(i);
    const [a, b, c, d, e, f] = this.xf();
    return { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f };
  }

  private turned(g: CanvasRenderingContext2D, cam = false): void {
    const k = this.size.dpr;
    const [a, b, c, d, e, f] = this.xf();
    if (!cam) {
      g.setTransform(a * k, b * k, c * k, d * k, e * k, f * k);
      return;
    }
    // With the camera (docs/25 §3): its zoom about its point and its knock, over the board's turn.
    const { x, y, k: z, px, py } = this.cam;
    const tx = px * (1 - z) + x, ty = py * (1 - z) + y;
    g.setTransform(a * z * k, b * z * k, c * z * k, d * z * k, (e * z + tx) * k, (f * z + ty) * k);
  }

  /** Less motion asked for: no walks, glides or lunges, every stack where it stands. */
  private calm(): boolean {
    return !!this.calmMq?.matches;
  }

  /** Where a stack stands this frame: along its walk while it walks, hex by hex (a step's bob, a flier's rise and
   *  fall), waiting at its first hex till its walk's beat comes; its hex otherwise. `dx`: the way it walks (screen). */
  private standAt(s: TacStackView, t: number): { x: number; y: number; lift: number; walking: boolean; dx: number; step?: number } {
    const p = this.pos.get(s.id);
    if (!p || p.hex !== s.hex || p.dur <= 0 || t >= p.t0 + p.dur || p.path.length < 2) return { ...this.center(s.hex), lift: 0, walking: false, dx: 0 };
    const k = Math.max(0, (t - p.t0) / p.dur);
    const steps = p.fly ? 1 : p.path.length - 1;
    const pts = p.path.map((h) => this.center(h));
    const share = stepEase(k, steps);
    const q = along(pts, share), ahead = along(pts, Math.min(1, share + 0.03));
    const w = this.size.w || 30;
    let lift = p.fly ? Math.sin(Math.PI * k) * w * 0.45 : Math.abs(Math.sin(Math.PI * k * steps)) * w * 0.07;
    // docs/25 item 19: a step on or off a gangway is a leap over the gap between the hulls, in an arc.
    const seg = Math.min(steps - 1, Math.floor(share * steps));
    if (!p.fly && !this.mo.still && (hexX(p.path[seg]) === 5) !== (hexX(p.path[seg + 1]) === 5)) lift = Math.sin(Math.PI * (share * steps - seg)) * w * 0.32;
    const dx = t < p.t0 ? 0 : ahead.x - q.x || pts[pts.length - 1].x - pts[0].x;
    return { x: q.x, y: q.y, lift, walking: true, dx, step: p.fly ? undefined : Math.floor(k * steps) };
  }

  /** The way a stack faces on the screen (a unit vector): the way it faces on the board, turned with the board. */
  private faceVec(s: TacStackView): { x: number; y: number } {
    const a = ((Number.isFinite(s.face) ? s.face : s.side ? 3 : 0) * Math.PI) / 3;
    const [A, B, C, D] = this.xf();
    return { x: A * Math.cos(a) + C * Math.sin(a), y: B * Math.cos(a) + D * Math.sin(a) };
  }

  /** It faces left on the screen (straight up or down the screen, as its side came aboard). */
  private facesLeft(s: TacStackView): boolean {
    const f = this.faceVec(s);
    return Math.abs(f.x) < 0.2 ? s.side === 1 : f.x < 0;
  }

  /** The hex a walk is shown to: the one tapped once (the second tap marches), else the one under the mouse. */
  private aim(v: TacView): number | null {
    if (!v.mine || v.over || this.targeting || this.busy()) return null;
    // A foe aimed at from a hex she must walk to: the walk to it (owner, 2026-10-08: where she would stand to strike).
    const act = v.stacks.find((s) => s.id === v.active);
    const a = this.aimNow();
    if (a?.from !== undefined && act && a.from !== act.hex) return a.from;
    if (a) return null;
    if (this.preview !== null && v.reach.includes(this.preview)) return this.preview;
    return this.hover !== null && v.reach.includes(this.hover) && !this.stackAt(this.hover) ? this.hover : null;
  }

  private walkingAt(v: TacView, t: number): boolean {
    return v.stacks.some((s) => this.standAt(s, t).walking);
  }

  /** The walk to `to` drawn on the board (its own coordinates, under the figures): a footstep on every hex it would
   *  step through, a line joining them, the hex it ends on ringed — or a flier's arc straight over. */
  private walkMark(g: CanvasRenderingContext2D, v: TacView, s: TacStackView, to: number, r: number, pulse: number): void {
    const w = this.size.w;
    const fly = s.sp.includes('flying');
    const path = fly ? null : walkPath(v.cells, v.stacks, s.id, s.hex, to, s.sp.includes('diving'));
    const hexes = path ?? [s.hex, to];
    const pts = hexes.map((h) => this.lc(h));
    const strong = this.preview !== null;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = `rgba(232,250,240,${strong ? 0.85 : 0.55})`;
    g.lineWidth = Math.max(2, w * (strong ? 0.07 : 0.05));
    g.setLineDash(fly || !path ? [w * 0.16, w * 0.12] : []);
    g.beginPath();
    if (fly || !path) {
      const a = pts[0], b = pts[pts.length - 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.25;
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(mx, my, b.x, b.y);
    } else {
      // To the edge of the hex it ends on: the ghost stands there, not on a line.
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      g.moveTo(pts[0].x, pts[0].y);
      for (const q of pts.slice(1, -1)) g.lineTo(q.x, q.y);
      g.lineTo(a.x + (b.x - a.x) * 0.5, a.y + (b.y - a.y) * 0.5);
    }
    g.stroke();
    g.setLineDash([]);
    // A footstep on each hex it steps through.
    if (path) {
      g.fillStyle = `rgba(232,250,240,${strong ? 0.95 : 0.7})`;
      for (const q of pts.slice(1, -1)) {
        g.beginPath();
        g.arc(q.x, q.y, Math.max(2.5, w * 0.09), 0, Math.PI * 2);
        g.fill();
      }
    }
    // The hex it ends on.
    const z = pts[pts.length - 1];
    this.hexPath(g, z.x, z.y, r - 2);
    g.strokeStyle = `rgba(240,255,248,${strong ? 0.6 + 0.4 * pulse : 0.6})`;
    g.lineWidth = strong ? 2.5 : 1.5;
    g.stroke();
    g.restore();
    this.drawn.path = Math.max(0, hexes.length - 1);
  }

  /** The stack's ghost at a hex: drawn whole on a layer of its own, then laid over the field at `alpha` (a figure
   *  sets its own alphas as it draws, so it cannot be dimmed in place), without its number or its turn's ring. */
  private ghost(g: CanvasRenderingContext2D, s: TacStackView, hex: number, v: TacView, alpha: number, filter = 'saturate(0.6) brightness(1.3)'): void {
    const c = this.canvas;
    if (!c) return;
    const layer = (this.ghostLayer ??= document.createElement('canvas'));
    if (layer.width !== c.width || layer.height !== c.height) {
      layer.width = c.width;
      layer.height = c.height;
    }
    const lg = layer.getContext('2d')!;
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.clearRect(0, 0, layer.width, layer.height);
    this.camTf(lg);
    const p = this.center(hex);
    const keep = this.plates, act = this.act.get(s.id);
    this.plates = [];
    this.act.delete(s.id);
    this.token(lg, s, p.x, p.y, this.size.w, false, 0, v);
    this.plates = keep;
    if (act) this.act.set(s.id, act);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = alpha;
    g.filter = filter;
    g.drawImage(layer, 0, 0);
    g.restore();
    this.drawn.ghosts++;
  }

  /** «Ответит» on the field (docs/23 item 58): a small orange disc with a curled arrow turning back — this foe still has
   *  its answer this round. Drawn, not written (a phone's field carries no words). */
  private retMark(g: CanvasRenderingContext2D, x: number, y: number, rr: number, pulse: number): void {
    g.save();
    g.beginPath();
    g.arc(x, y, rr, 0, Math.PI * 2);
    g.fillStyle = `rgba(48,22,10,${0.85 + 0.1 * pulse})`;
    g.fill();
    g.lineWidth = Math.max(1.5, rr * 0.22);
    g.strokeStyle = '#f0a03c';
    g.stroke();
    // The curl: three quarters of a ring, its head pointing back.
    const k = rr * 0.55;
    g.beginPath();
    g.arc(x, y, k, -Math.PI * 0.15, Math.PI * 1.35);
    g.stroke();
    const ax = x + Math.cos(-Math.PI * 0.15) * k, ay = y + Math.sin(-Math.PI * 0.15) * k;
    g.beginPath();
    g.moveTo(ax - rr * 0.38, ay - rr * 0.08);
    g.lineTo(ax + rr * 0.05, ay + rr * 0.05);
    g.lineTo(ax + rr * 0.12, ay - rr * 0.4);
    g.stroke();
    g.restore();
  }

  /** What the last frame drew, for the QA kit: figures a stack (one each), the ghost, the hexes of the path shown,
   *  the stacks walking. */
  frameStats(): { figures: Record<number, number>; ghosts: number; path: number; walking: number[]; boxes: Record<number, [number, number, number, number]>; canvas: [number, number, number, number] | null } {
    const r = this.canvas?.getBoundingClientRect();
    return { figures: Object.fromEntries(this.drawn.figures), ghosts: this.drawn.ghosts, path: this.drawn.path, walking: [...this.drawn.walking], boxes: Object.fromEntries(this.drawn.boxes), canvas: r ? [r.left, r.top, r.right, r.bottom] : null };
  }

  /** On a phone, the room its buttons take at the field's edges: a band down either side when the phone lies on its
   *  side (the same both sides, so the board stays in the middle), along the bottom and the top when it stands upright.
   *  Measured off the buttons themselves, so a third row of them, or a notch's inset, moves the board too. */
  private bands(stage: HTMLElement): { l: number; r: number; t: number; b: number } {
    const out = { l: 0, r: 0, t: 0, b: 0 };
    if (!this.phone || !this.el) return out;
    const s = stage.getBoundingClientRect();
    const side = s.width > s.height;
    for (const e of this.el.querySelectorAll<HTMLElement>('.tb-pad > .tb-pl, .tb-pad > .tb-pr, .tb-pad > .tb-chip')) {
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (side) {
        if (r.left + r.right < s.left + s.right) out.l = Math.max(out.l, r.right - s.left + 6);
        else out.r = Math.max(out.r, s.right - r.left + 6);
      } else if (r.top + r.bottom < s.top + s.bottom) out.t = Math.max(out.t, r.bottom - s.top + 6);
      else out.b = Math.max(out.b, s.bottom - r.top + 6);
    }
    if (side) out.l = out.r = Math.max(out.l, out.r);
    // Owner, 2026-10-16: the order bar keeps the top band (the field's top row never under its faces); folded, its one
    // face and chevron stand over the water amidships.
    const q = this.el.querySelector<HTMLElement>('.tb-pad > .tb-qbar:not(.fold), .tb-pad > .tb-top.tb-band');
    if (q) {
      const r = q.getBoundingClientRect();
      if (r.height >= 1) out.t = Math.max(out.t, r.bottom - s.top + 2);
    }
    return { l: Math.round(out.l), r: Math.round(out.r), t: Math.round(out.t), b: Math.round(out.b) };
  }

  /** The canvas fits its stage: hexes as large as the room allows, the board centred (on a phone, in the room its
   *  buttons leave; the painted sea or ground still runs under them to the screen's edge). */
  private fit(): boolean {
    const c = this.canvas!;
    const stage = c.parentElement!;
    const cw = stage.clientWidth, ch = stage.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const band = this.bands(stage);
    const same = band.l === this.band.l && band.r === this.band.r && band.t === this.band.t && band.b === this.band.b;
    // Owner, 2026-10-26 («на компе часто обрезаются существа из-за верхней границы»): a short wide desk window gave the
    // board the stage's whole height, and the top row's tall figures (a dragon, a giant, a colossus) stood past the
    // canvas's top edge. The room their heads need over the top row is kept: the tallest figure in this fight
    // (its height, a flier's lift, the winners' hop) less what stands inside its own hex.
    const head = Math.max(this.head, this.headroom());
    // Owner, 2026-10-27: a field ashore lies on its painting's ground (fieldmaps.ts) — the painting's sky over the top
    // row is the heads' room.
    const v0 = this.view;
    const ground = v0 ? v0.land?.type ?? v0.siege?.type ?? (v0.arena ? 'arena' : null) : null;
    if (cw === this.size.cw && ch === this.size.ch && dpr === this.size.dpr && same && head === this.head && ground === this.ground) return false;
    this.head = head;
    this.ground = ground;
    this.band = band;
    // The cards and the end over the field keep to the same room (styles.css: body.tac-ph).
    for (const k of ['l', 'r', 't', 'b'] as const) this.el?.style.setProperty(`--tb-${k}`, `${band[k]}px`);
    const aw = Math.max(1, cw - band.l - band.r), ah = Math.max(1, ch - band.t - band.b);
    // Side by side, or upright when that gives the bigger hexes (a phone held upright).
    const depth = ((TAC_H - 1) * 0.75 + 1) * (2 / SQ3);
    // (the heads may stand over a phone's top band — under the order's faces — but never past the canvas's edge)
    const flat = Math.min(aw / TAC_W, ah / depth, Math.max(1, ch - band.b) / (depth + head)), up = Math.min(aw / depth, ah / TAC_W);
    const rot: 0 | 1 | -1 = up > flat * 1.08 ? (this.view?.you === 1 ? -1 : 1) : 0;
    const w = Math.max(12, rot ? up : flat);
    const bw = w * TAC_W, bh = depth * w;
    const old = this.size;
    const sw = rot ? bh : bw, sh = rot ? bw : bh;
    let oy = rot ? band.t + (ah - sh) / 2 : Math.max(band.t + (ah - sh) / 2, head * w);
    if (ground && !rot) {
      // Ashore the board sits low, its painting's foot at the stage's foot (or the buttons' band), so the room left over
      // is the painting's sky above the top row — never past the heads' room, never under the order's faces.
      const m = fieldMap(ground);
      const below = (1 - m.y0) * (bw / m.gw) * (FIELD_ART.h / FIELD_ART.w) - bh;
      oy = Math.max(band.t, head * w, Math.min(ch - band.b - bh, ch - band.b - bh - Math.max(0, below)));
    }
    this.size = { w, cw, ch, ox: band.l + (aw - sw) / 2, oy, dpr, rot, bw, bh };
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    c.style.width = `${cw}px`;
    c.style.height = `${ch}px`;
    this.bgKey = '';
    // The walks are kept by hexes, so a field laid out afresh needs no re-seating; the first one seats them.
    if (!old.w && this.view) for (const s of this.view.stacks) this.pos.set(s.id, { hex: s.hex, path: [s.hex], t0: 0, dur: 0, fly: false });
    return true;
  }

  /** How far, in hex widths, the tallest figure of this fight stands over its hex's top when on the top row: its
   *  drawn height (figure(): its size, a breath), a flier's lift at its highest, the winners' hop, less the hex's
   *  depth above its feet (1.42 corner radii). Ashore (owner, 2026-10-27) the room is the painting's sky over the top
   *  row: kept for the figure as it stands (its breath, a flier's hover), not for a blow's brief pose or the hop — the
   *  hexes are not made smaller for a moment's flinch. */
  private headroom(): number {
    const v = this.view;
    if (!v) return 0;
    const ashore = !!(v.land || v.siege || v.arena);
    let top = 0;
    for (const s of v.stacks) {
      const id = figureArt(s);
      if (!id) continue;
      // its poses fitted to the idle one stand up to a quarter taller (a dragon's flinch, its wings up)
      let pose = 1.015;
      if (ashore) {
        top = Math.max(top, figureSize(s) * pose + (s.sp.includes('flying') ? 0.33 : 0));
        continue;
      }
      for (const suf of ['_atk', '_b', '_hit']) {
        const rf = assetFor(`${id}${suf}`), f = rf ? fitBox(rf) : null;
        if (f) pose = Math.max(pose, -f.y);
      }
      top = Math.max(top, figureSize(s) * pose + (s.sp.includes('flying') ? 0.33 : 0) + 0.12);
    }
    return Math.max(0, Math.round((top - 1.42 / SQ3) * 100) / 100);
  }

  private hexPath(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = ((60 * k - 30) * Math.PI) / 180;
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      if (k) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  }

  /** The neighbour across each edge of a hex (E, SE, SW, W, NW, NE) — the corners k and k+1 bound edge k. */
  private across(i: number, edge: number): number | null {
    const x = hexX(i), y = hexY(i);
    const odd = y & 1;
    const d = [[1, 0], odd ? [1, 1] : [0, 1], odd ? [0, 1] : [-1, 1], [-1, 0], odd ? [0, -1] : [-1, -1], odd ? [1, -1] : [0, -1]][edge];
    const nx = x + d[0], ny = y + d[1];
    return nx >= 0 && ny >= 0 && nx < TAC_W && ny < TAC_H ? hexIndex(nx, ny) : null;
  }

  /** The field's painting, cached (laid level: the decks' roll is the frame's); laid anew, the fight's marks on it are
   *  laid again (docs/25 item 7). */
  private background(v: TacView): HTMLCanvasElement {
    const was = this.bgKey;
    this.level = true;
    try {
      const bg = this.paintBackground(v);
      if (this.bgKey !== was) {
        for (const d of this.decals) if (d.done) this.layDecal(bg, d, v);
      }
      return bg;
    } finally {
      this.level = false;
    }
  }

  private paintBackground(v: TacView): HTMLCanvasElement {
    const key = `${habitat(v.land?.lair)}|${v.cells}|${this.size.cw}|${this.size.ch}|${this.size.dpr}|${v.you}|${this.size.rot}|${v.land?.type ?? v.siege?.type ?? (v.arena ? 'arena' : '')}|${v.heroes[0].hull}|${v.heroes[1].hull}|${sprite('bg.battle_sea') ? 1 : 0}`;
    // the art that came since it was painted (a battle opened before its pictures were in): painted again, once a second
    if (this.bg && key === this.bgKey && (this.painted || assetEpoch() === this.bgEpoch || performance.now() - this.bgAt < 1000)) return this.bg;
    this.bgKey = key;
    this.bgEpoch = assetEpoch();
    this.bgAt = performance.now();
    const { cw, ch, dpr, w } = this.size;
    const c = (this.bg ??= document.createElement('canvas'));
    c.width = Math.round(cw * dpr);
    c.height = Math.round(ch * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    this.turned(g);
    if (v.land || v.siege || v.arena) {
      this.landField(g, v);
      // docs/19 E5: a citadel's siege — the courtyard, the moat, the causeway, the wall line, the catapult.
      if (v.siege) {
        this.planks ??= [plankTexture(false), plankTexture(true)];
        const d = { cells: v.cells, lc: (i: number) => this.lc(i), w: this.size.w, r: this.size.w / SQ3, hexPath: (gg: CanvasRenderingContext2D, x: number, y: number, rr: number) => this.hexPath(gg, x, y, rr), across: (i: number, e: number) => this.across(i, e), planks: this.planks[0] };
        drawSiegeField(g, d);
        drawCatapult(g, catapultAt(d.lc, d.w), d.w, this.planks[0]);
      }
      return c;
    }
    this.planks ??= [plankTexture(false), plankTexture(true)];
    const r = w / SQ3; // the hex's corner radius
    const cells = v.cells;
    const deck = (i: number | null) => i !== null && cells[i] !== '~' && cells[i] !== '#' && cells[i] !== '=';
    // Painted decks (owner, 2026-10-02): each side's own hull's deck — the boarders' on the left, the other's mirrored on
    // the right — over the painted night sea; the brig's stands in for a hull not painted yet.
    const deckOf = (x: 0 | 1) => sprite(deckArt(v.heroes[x].hull ?? 'brig')) ?? sprite('bg.deck_brig') ?? DECK_HULLS.map((h) => sprite(`bg.deck_${h}`)).find(Boolean) ?? null;
    const decks = [deckOf(0), deckOf(1)];
    const seaArt = sprite('bg.battle_sea');
    this.painted = !!(decks[0] && decks[1] && seaArt);
    this.boxes = [null, null];
    this.gap = null;
    this.seaLayer = null;
    if (decks[0] && decks[1] && seaArt) {
      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      cover(g, seaArt.img, 0, 0, this.size.cw, this.size.ch);
      g.restore();
      // docs/25 items 3, 17: the sea apart, a margin larger all round (it shifts under the decks with the swell).
      const sea = (this.seaLayer = document.createElement('canvas'));
      sea.width = Math.round((this.size.cw + SEA_MARGIN * 2) * dpr);
      sea.height = Math.round((this.size.ch + SEA_MARGIN * 2) * dpr);
      const sg = sea.getContext('2d')!;
      sg.setTransform(dpr, 0, 0, dpr, 0, 0);
      cover(sg, seaArt.img, 0, 0, this.size.cw + SEA_MARGIN * 2, this.size.ch + SEA_MARGIN * 2);
      for (const x of [0, 1] as const) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        // The half-deck's whole box (owner, 2026-10-27: its hexes with no planks under them are water now, and the
        // painting lies the same with them or without — shared/src/data/deckmaps.ts).
        const odd = (i: number) => hexY(i) & 1;
        for (let i = 0; i < cells.length; i++) {
          const hx = hexX(i);
          if (x === 0 ? hx >= 5 - odd(i) : hx <= 5 || hx >= TAC_W - odd(i)) continue;
          const p = this.lc(i);
          x0 = Math.min(x0, p.x - w / 2);
          x1 = Math.max(x1, p.x + w / 2);
          y0 = Math.min(y0, p.y - r);
          y1 = Math.max(y1, p.y + r);
        }
        if (x0 > x1) continue;
        g.save();
        g.beginPath();
        g.rect(x0, y0, x1 - x0, y1 - y0);
        g.clip();
        g.shadowColor = 'rgba(0,0,0,0.6)';
        if (x === 1) {
          g.translate(x0 + x1, 0);
          g.scale(-1, 1);
        }
        layDeckArt(g, decks[x]!.img, x0, y0, x1 - x0, y1 - y0, deckMap(v.heroes[x].hull ?? 'brig'));
        g.restore();
        // The hull's shadow on the water along its inner side.
        g.fillStyle = 'rgba(0,0,0,0.35)';
        if (x === 0) g.fillRect(x1, y0, w * 0.18, y1 - y0);
        else g.fillRect(x0 - w * 0.18, y0, w * 0.18, y1 - y0);
        // Its box with its shadow: the part of the painting that rides this deck's swell.
        this.boxes[x] = { x0: x === 1 ? x0 - w * 0.18 : x0, y0, x1: x === 0 ? x1 + w * 0.18 : x1, y1 };
      }
      if (this.boxes[0] && this.boxes[1]) this.gap = { x0: this.boxes[0].x1 - w * 0.18, y0: Math.min(this.boxes[0].y0, this.boxes[1].y0), x1: this.boxes[1].x0 + w * 0.18, y1: Math.max(this.boxes[0].y1, this.boxes[1].y1) };
      g.strokeStyle = 'rgba(0,0,0,0.28)';
      g.lineWidth = 1;
      for (let i = 0; i < cells.length; i++) {
        if (!deck(i)) continue;
        const p = this.lc(i);
        this.hexPath(g, p.x, p.y, r);
        g.stroke();
      }
      // The gangways are drawn live over the water (they bend as the decks part, and fall in the opening).
      if (!this.boxes[0] || !this.boxes[1]) this.boardingPlanks(g, cells, w, r, v);
      this.deckThings(g, cells, w, true);
      return c;
    }
    // The sea between and around the hulls.
    const sea = g.createLinearGradient(0, 0, 0, this.size.bh);
    sea.addColorStop(0, '#0b1d22');
    sea.addColorStop(1, '#07141a');
    g.fillStyle = sea;
    const b0 = this.lc(0), b1 = this.lc(TAC_W * TAC_H - 1);
    g.fillRect(b0.x - w * 0.6, b0.y - r * 1.1, b1.x - b0.x + w * 1.2, b1.y - b0.y + r * 2.2);
    g.strokeStyle = 'rgba(120,190,200,0.12)';
    g.lineWidth = 1;
    for (let y = 0; y < TAC_H * 2; y++) {
      const yy = b0.y - r + (y * (b1.y - b0.y + r * 2)) / (TAC_H * 2);
      const mid = this.lc(hexIndex(5, 0)).x;
      g.beginPath();
      g.moveTo(mid - w * 0.9, yy);
      g.quadraticCurveTo(mid, yy + 3, mid + w * 0.9, yy);
      g.stroke();
    }
    // The decks: planks, each ship her own wood (hers darker), the hex grid faint on them.
    for (let i = 0; i < cells.length; i++) {
      if (!deck(i)) continue;
      const p = this.lc(i);
      const hers = (hexX(i) > 5) === (v.you === 0);
      g.save();
      this.hexPath(g, p.x, p.y, r + 0.6);
      g.clip();
      g.fillStyle = g.createPattern(this.planks[hers ? 1 : 0], 'repeat')!;
      g.translate(0, 0);
      g.fillRect(p.x - w, p.y - r * 1.2, w * 2, r * 2.4);
      g.restore();
    }
    g.strokeStyle = 'rgba(10,6,2,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < cells.length; i++) {
      if (!deck(i)) continue;
      const p = this.lc(i);
      this.hexPath(g, p.x, p.y, r);
      g.stroke();
    }
    // The rails: every deck edge that looks on water or the field's end, a heavy timber with a light top.
    for (let i = 0; i < cells.length; i++) {
      if (!deck(i)) continue;
      const p = this.lc(i);
      for (let k = 0; k < 6; k++) {
        const n = this.across(i, k);
        if (n !== null && (deck(n) || cells[n] === '=')) continue;
        const a0 = ((60 * k - 30) * Math.PI) / 180, a1 = ((60 * (k + 1) - 30) * Math.PI) / 180;
        const x0 = p.x + r * Math.cos(a0), y0 = p.y + r * Math.sin(a0), x1 = p.x + r * Math.cos(a1), y1 = p.y + r * Math.sin(a1);
        g.lineCap = 'round';
        g.strokeStyle = '#24160b';
        g.lineWidth = Math.max(3, w * 0.16);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = '#8a6a44';
        g.lineWidth = Math.max(1, w * 0.04);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    }
    this.boardingPlanks(g, cells, w, r, v);
    this.deckThings(g, cells, w, false);
    return c;
  }

  /** The planks across the water (laid level, for the painting's cache): each run of plank hexes one gangway. */
  private boardingPlanks(g: CanvasRenderingContext2D, cells: string, w: number, _r: number, v: TacView | null = this.view): void {
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== '=' || (hexX(i) > 0 && cells[i - 1] === '=')) continue;
      const span = plankSpan(cells, i);
      const p = this.lc(i), q = this.lc(i + span - 1);
      this.gangway(g, p.x - w * (0.5 + PLANK_DRAW.over), p.y, q.x + w * (0.5 + PLANK_DRAW.over), q.y, w, this.plankArt(v, i), 3);
    }
  }

  /** The picture of the gangway whose run starts at `first` (the view's `planks`), if it is loaded. */
  private plankArt(v: TacView | null, first: number): HTMLImageElement | null {
    const a = v?.planks?.find((p) => p.h === first)?.a;
    return a ? sprite(`prop.${a}`)?.img ?? null : null;
  }

  /** One gangway, STRAIGHT from end to end (owner, 2026-10-18: «Мостик в бою прогибается дугой. надо сделать наверное
   *  чтобы был ровный по клеткам и растянуть их по высоте немного если потребуется»): the boarding pack's plank laid
   *  along the row over exactly its hexes and a rail's width onto each deck — stretched to the length, a little taller
   *  across the row (PLANK_DRAW.stretch), no thinner than minWidth of a hex (a long narrow plank widened) nor wider than
   *  maxWidth; the
   *  boards drawn by hand without one. Its shadow `drop` px below it on the water. */
  private gangway(g: CanvasRenderingContext2D, xL: number, yL: number, xR: number, yR: number, w: number, img: HTMLImageElement | null, drop: number): void {
    const len = Math.hypot(xR - xL, yR - yL);
    if (len < 1) return;
    const r = w / SQ3;
    const H = img ? Math.max(w * PLANK_DRAW.minWidth, Math.min(w * PLANK_DRAW.maxWidth, (PLANK_DRAW.stretch * len * img.naturalHeight) / img.naturalWidth)) : r * 0.9;
    g.save();
    g.translate(xL, yL);
    g.rotate(Math.atan2(yR - yL, xR - xL));
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(len * 0.02, -H * 0.4 + drop, len * 0.96, H * 0.84);
    if (img) g.drawImage(img, 0, -H / 2, len, H);
    else {
      const pg = g.createLinearGradient(0, -H / 2, 0, H / 2);
      pg.addColorStop(0, '#9a7446');
      pg.addColorStop(1, '#6b4b2b');
      g.fillStyle = pg;
      g.fillRect(0, -H / 2, len, H);
      g.strokeStyle = 'rgba(20,10,4,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      for (const yy of [-H / 6, H / 6]) {
        g.moveTo(0, yy);
        g.lineTo(len, yy);
      }
      g.stroke();
      // The lashings: the grapple lines along both edges.
      g.strokeStyle = '#c9b48a';
      g.lineWidth = Math.max(1, w * 0.035);
      g.beginPath();
      for (const sd of [-1, 1]) {
        g.moveTo(w * 0.05, sd * H * 0.55);
        g.lineTo(len - w * 0.05, sd * H * 0.55);
      }
      g.stroke();
    }
    g.restore();
  }

  /** What stands on deck: drawn from above, unless it is painted as a prop (then it stands among the figures). */
  private deckThings(g: CanvasRenderingContext2D, cells: string, w: number, painted: boolean): void {
    for (let i = 0; i < cells.length; i++) {
      const c0 = cells[i];
      if (!TAC_BLOCKING.has(c0 as TacCell) || c0 === '~' || c0 === '#') continue;
      if (painted && c0 !== 'H' && propArt(c0, '')) continue;
      const p = this.lc(i);
      if (c0 === 'M') this.mast(g, p.x, p.y, w);
      else if (c0 === 'C') this.cannon(g, p.x, p.y, w, hexY(i) === 0 ? -1 : 1);
      else if (c0 === 'B') this.barrel(g, p.x, p.y, w);
      else if (c0 === 'K' || c0 === 'Q') this.crates(g, p.x, p.y, w);
      else if (c0 === 'L') this.barrel(g, p.x, p.y, w);
      else if (c0 === 'H') this.hole(g, p.x, p.y, w, i);
    }
  }

  /** docs/18 II: the battlefield ashore, drawn by hand — the island's ground (warm sand, grey shingle, black volcanic
   *  sand, marsh mud, the wrack of a ship graveyard, the pale ash of the Choir's dead isles) speckled and rippled, the
   *  surf along the shore with its foam, the wet sand behind it, the rocks and the palms from above. */
  /** Painted once, including unreachable shoals. The only live overlay is the wake under a moving stack. */
  private tidalField(g: CanvasRenderingContext2D,v: TacView,kind:string): void {
    const {w,bw,bh}=this.size, r=w/SQ3;
    const sea=sprite('bg.battle_sea');
    const ice=kind==='floe',cave=kind==='grotto',wreck=kind==='wreckpool';
    const x0=-w*.6,y0=-1.45*w,x1=bw+w*.6,y1=bh+.55*w;
    const wd=x1-x0,ht=y1-y0;
    let seed=70913;
    const rand=()=>((seed=seed*1664525+1013904223>>>0)/4294967296);
    g.save();
    g.beginPath();g.rect(x0,y0,wd,ht);g.clip();
    g.fillStyle='#082334';g.fillRect(x0,y0,wd,ht);
    if(sea) cover(g,sea.img,x0,y0,wd,ht);
    this.painted=!!sea;
    const depth=g.createRadialGradient(bw*.53,bh*.42,w,bw*.5,bh*.4,wd*.6);
    depth.addColorStop(0,cave?'#13535ea8':wreck?'#1a61588a':ice?'#295275a0':'#237779af');
    depth.addColorStop(.66,cave?'#0c344aa3':wreck?'#15434b9f':'#14577087');
    depth.addColorStop(1,'#041828bf');
    g.fillStyle=depth;g.fillRect(x0,y0,wd,ht);
    for(let i=0;i<1300;i++){
      const x=x0+rand()*wd,y=y0+rand()*ht,a=rand()*.49*w;
      g.strokeStyle=i%4?'rgba(174,243,226,.16)':'rgba(5,23,44,.28)';
      g.lineWidth=.35+rand()*1.15;
      g.beginPath();g.moveTo(x,y);
      g.bezierCurveTo(x+a*.2,y-a*.12,x+a*.52,y+a*.12,x+a,y);g.stroke();
    }
    const boulder=sprite('prop.bt_boulder');
    for(let j=0;j<62;j++){
      const x=rand()*wd+x0,y=rand()*ht+y0;
      if(x>.08*bw && x<.92*bw && y>0&&y<bh)continue;
      const k=(cave?1.7:.89)*w*(.55+rand());
      if(!ice && boulder){
        g.globalAlpha=cave?.75:.6;
        g.drawImage(boulder.img,x-k*.55,y-k*.62,k,k*.79);
        g.globalAlpha=1;
      }else if(ice){
        g.fillStyle='#c3d5ddad';g.beginPath();
        for(let a=0;a<7;a++)g.lineTo(x+Math.cos(a*.9)*k*.5,y+Math.sin(a*.9)*k*(.1+rand()*.2));
        g.fill();
      }
    }
    if(wreck){
      const debris=sprite('prop.bd_barrel_wall');
      for(let i=0;i<7;i++){
        g.save();g.translate((.14+rand()*.74)*bw,-rand()*w*.93);g.rotate(rand()*.77-.48);
        if(debris&&i%3===0)g.drawImage(debris.img,-w*.65,-w*.45,w*1.3,w*.77);
        else{
          g.fillStyle='#3c2c20';g.fillRect(-w*.79,-w*.07,1.58*w,w*.14);
          g.fillStyle='#966e41';g.fillRect(-w*.8,-w*.05,1.59*w,w*.05);
        }
        g.restore();
      }
    }
    for(let i=0;i<v.cells.length;i++){
      const c=v.cells[i],{x,y}=this.lc(i);
      if(c==='#')continue;
      this.hexPath(g,x,y,r+.22);
      if(c==='W'){
        g.fillStyle='#03283cc9';g.fill();
        g.strokeStyle='#a8ebeb8a';g.lineWidth=Math.max(1,w*.034);g.stroke();continue;
      }
      if(ice){
        g.fillStyle=['#abc8d9','#b7d0de','#adcbd9'][i%3];g.fill();
        g.strokeStyle='#31516981';
      }else{
        g.fillStyle='#1ea78a0b';g.fill();
        g.strokeStyle='#b1ecdf4a';
      }
      g.lineWidth=Math.max(.8,w*.015);g.stroke();
      if(c==='P'||c==='R'){
        g.strokeStyle=ice?'#69899b':'#a9f0e399';g.lineWidth=w*.032;
        g.beginPath();g.ellipse(x,y+w*.22,w*.51,w*.21,0,.3,3.03);g.stroke();
        if(!boulder && !(wreck && c==='P'))this.rock(g,x,y,w,i,'rocky');
      }
    }
    g.restore();
  }

  private tidalFoot(g:CanvasRenderingContext2D, s:TacStackView, x:number,y:number,w:number,v:TacView) {
    const water=habitat(v.land?.lair);
    if (!water||water==='floe')return;
    const what=floating(s.unit,s.sp.includes('flying'));
    if(what==='air')return;
    g.save();g.translate(x,y);g.scale(w,w);
    const f=this.mo.still?0:Math.sin(this.ft*.002+s.id)*.027;
    g.strokeStyle='#cef6e6a1';g.lineWidth=.019;
    for(let j=0;j<2;j++){
      g.beginPath();g.ellipse(0,0,.49+j*.076+f,.19+j*.054+f,0,.13+j*.31,2.95-j*.12);g.stroke();
    }
    if(what==='raft'){
      g.rotate(-.045);
      g.fillStyle='#281b14';g.fillRect(-.49,-.115,.98,.31);
      for(let i=0;i<5;i++){
        g.fillStyle=['#a27549','#b1844e','#97603e'][i%3];
        g.fillRect(-.475,-.15+i*.063,.955,.054);
      }
      for(const x of [-.36,.36]){
        g.fillStyle='#472817';g.fillRect(x-.024,-.17,.048,.36);
        g.fillStyle='#b99c66';g.fillRect(x-.015,-.17,.03,.33);
      }
    }else if(what==='rock'){
      g.fillStyle='#56564b';g.beginPath();g.ellipse(0,.03,.49,.195,0,0,Math.PI*2);g.fill();
      g.fillStyle='#91826b';g.beginPath();g.ellipse(0,-.025,.45,.152,0,0,Math.PI*2);g.fill();
    }
    g.restore();
  }

  private landField(g: CanvasRenderingContext2D, v: TacView): void {
    const kind=habitat(v.land?.lair);
    if(kind){ this.tidalField(g,v,kind);return; }
    const { w } = this.size;
    const r = w / SQ3;
    const cells = v.cells;
    // docs/19 E14: the sand of the Colosseum — the fort's courtyard painting, its flagstones.
    const type = v.land?.type ?? v.siege?.type ?? (v.arena ? 'arena' : 'rocky');
    const GROUND: Record<string, [string, string, string]> = {
      tropical: ['#d2b37a', '#c4a46a', '#e3c88f'], rocky: ['#8e877a', '#7d776b', '#a39c8d'], volcanic: ['#3e3532', '#332b29', '#54463f'],
      swamp: ['#5f5b3c', '#4f4c31', '#6f6a47'], graveyard: ['#86735a', '#76644d', '#9a8566'], dead: ['#59616a', '#4c535b', '#6e767e'],
      arena: ['#4f4b47', '#3f3c39', '#625d57'],
    };
    const [base, dark, light] = GROUND[type] ?? GROUND.rocky;
    const b0 = this.lc(0), b1 = this.lc(TAC_W * TAC_H - 1);
    const X0 = b0.x - w * 0.6, Y0 = b0.y - r * 1.1, X1 = b1.x + w * 0.6, Y1 = b1.y + r * 1.1;
    // The island's ground painted as in Heroes (owner, 2026-10-02), the hexes on it. Owner, 2026-10-27: laid so the
    // board's box falls on its walkable ground (fieldmaps.ts), uniformly scaled, cropped by the stage.
    const art = sprite(`bg.field_${fieldArt(type)}`);
    this.painted = !!art;
    if (art) this.layField(g, art.img, type);
    g.fillStyle = base;
    if (!art) g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    // Ripples of the wind in the sand and a speckle of shell and grit (seeded by the field, the same each draw).
    let seed = 0;
    for (let i = 0; i < cells.length; i++) seed = (seed * 31 + cells.charCodeAt(i)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    g.strokeStyle = `${dark}`;
    g.globalAlpha = art ? 0 : 0.35;
    g.lineWidth = 1;
    for (let k = 0; k < 26; k++) {
      const yy = Y0 + (Y1 - Y0) * rnd(), xx = X0 + (X1 - X0) * rnd(), L0 = w * (0.8 + rnd() * 1.6);
      g.beginPath();
      g.moveTo(xx, yy);
      g.quadraticCurveTo(xx + L0 / 2, yy - w * 0.08, xx + L0, yy);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < (art ? 0 : 220); k++) {
      g.fillStyle = rnd() < 0.5 ? light : dark;
      g.globalAlpha = 0.5;
      g.fillRect(X0 + (X1 - X0) * rnd(), Y0 + (Y1 - Y0) * rnd(), 1.5, 1.5);
    }
    g.globalAlpha = 1;
    // The wet sand behind the surf, the surf itself, its foam — on a painted field a tide over its ground, not a band of
    // flat teal tiles across it.
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== 'W' || art) continue;
      const p = this.lc(i);
      g.fillStyle = 'rgba(40,30,20,0.18)';
      g.beginPath();
      g.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== 'W') continue;
      const p = this.lc(i);
      const sea = g.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 1.2);
      sea.addColorStop(0, type === 'dead' ? '#2c4650' : type === 'swamp' ? '#33463a' : '#2e7a86');
      sea.addColorStop(1, type === 'dead' ? '#22363e' : type === 'swamp' ? '#2a3a2f' : '#1f5a66');
      g.fillStyle = sea;
      g.globalAlpha = art ? 0.42 : 1;
      this.hexPath(g, p.x, p.y, r + 0.8);
      g.fill();
      g.globalAlpha = 1;
    }
    g.strokeStyle = art ? 'rgba(240,248,245,0.4)' : 'rgba(240,248,245,0.6)';
    g.lineWidth = Math.max(1, w * 0.04);
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== 'W') continue;
      const p = this.lc(i);
      for (let k = 0; k < 6; k++) {
        const n = this.across(i, k);
        if (n !== null && cells[n] === 'W') continue;
        if (n === null) continue;
        const a0 = ((60 * k - 30) * Math.PI) / 180, a1 = ((60 * (k + 1) - 30) * Math.PI) / 180;
        g.beginPath();
        g.moveTo(p.x + r * Math.cos(a0), p.y + r * Math.sin(a0));
        g.quadraticCurveTo(p.x + r * 1.08 * Math.cos((a0 + a1) / 2), p.y + r * 1.08 * Math.sin((a0 + a1) / 2), p.x + r * Math.cos(a1), p.y + r * Math.sin(a1));
        g.stroke();
      }
    }
    // The hex grid, faint on the sand.
    g.strokeStyle = art ? 'rgba(10,8,6,0.3)' : 'rgba(30,20,10,0.16)';
    g.lineWidth = 1;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === '#' || cells[i] === 'W') continue;
      const p = this.lc(i);
      this.hexPath(g, p.x, p.y, r);
      g.stroke();
    }
    // What stands on it.
    for (let i = 0; i < cells.length; i++) {
      if (propArt(cells[i], type)) continue;
      const p = this.lc(i);
      if (cells[i] === 'R') this.rock(g, p.x, p.y, w, i, type);
      else if (cells[i] === 'P') this.palm(g, p.x, p.y, w, i, type);
      else if (cells[i] === 'K') this.crates(g, p.x, p.y, w);
      else if (cells[i] === 'B') this.barrel(g, p.x, p.y, w);
    }
  }

  /** The field's painting under the board (owner, 2026-10-27): its ground box (fieldmaps.ts) on the board's box, one
   *  scale both ways; where the stage reaches past the painting, the painting mirrored over its edge. A phone held
   *  upright (the board turned) keeps the painting as a cover over the stage. */
  private layField(g: CanvasRenderingContext2D, img: HTMLImageElement, type: string): void {
    const { dpr, rot, cw, ch, ox, oy, bw } = this.size;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const iw = img.naturalWidth || FIELD_ART.w, ih = img.naturalHeight || FIELD_ART.h;
    if (rot || !bw) {
      cover(g, img, 0, 0, cw, ch);
      g.restore();
      return;
    }
    const m = fieldMap(type);
    const k = bw / (m.gw * iw);
    const dw = iw * k, dh = ih * k, x = ox - m.x0 * dw, y = oy - m.y0 * dh;
    g.drawImage(img, x, y, dw, dh);
    const flip = (tx: number, ty: number, sx: number, sy: number, px: number, py: number) => {
      g.save();
      g.translate(tx, ty);
      g.scale(sx, sy);
      g.drawImage(img, px, py, dw, dh);
      g.restore();
    };
    if (x > 0) flip(x, 0, -1, 1, 0, y);
    if (x + dw < cw) flip(x + dw, 0, -1, 1, -dw, y);
    if (y > 0) flip(0, y, 1, -1, x, 0);
    if (y + dh < ch) flip(0, y + dh, 1, -1, x, -dh);
    g.restore();
  }

  /** A boulder from above: a ragged grey (or black) mass, lit from the north-west, its shadow to the south-east. */
  private rock(g: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, type: string): void {
    const n = 8;
    const pts: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = w * (0.3 + 0.1 * (((seed * 13 + k * 7) % 5) / 4));
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85]);
    }
    this.shadow(g, x, y, w * 0.38, w * 0.3);
    const dark = type === 'volcanic' ? ['#4a403c', '#1c1715'] : type === 'dead' ? ['#7d858c', '#3a4046'] : ['#9a958a', '#4d4a43'];
    const rg = g.createRadialGradient(x - w * 0.12, y - w * 0.12, w * 0.04, x, y, w * 0.42);
    rg.addColorStop(0, dark[0]);
    rg.addColorStop(1, dark[1]);
    g.fillStyle = rg;
    g.beginPath();
    pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.moveTo(pts[5][0], pts[5][1]);
    g.lineTo(pts[6][0], pts[6][1]);
    g.lineTo(pts[7][0], pts[7][1]);
    g.stroke();
  }

  /** A palm from above: the trunk's foot, and its fronds radiating, each a feathered blade (a mangrove's darker). */
  private palm(g: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, type: string): void {
    this.shadow(g, x + w * 0.08, y + w * 0.06, w * 0.45, w * 0.32);
    const green = type === 'swamp' ? ['#3c5a2c', '#26391b'] : ['#4f8a38', '#2f5a22'];
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (seed % 7) * 0.3;
      const L0 = w * (0.48 + 0.08 * ((seed + k) % 3));
      const ex = x + Math.cos(a) * L0, ey = y + Math.sin(a) * L0;
      const nx = -Math.sin(a) * w * 0.09, ny = Math.cos(a) * w * 0.09;
      g.fillStyle = k % 2 ? green[0] : green[1];
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * L0 * 0.5 + nx, y + Math.sin(a) * L0 * 0.5 + ny, ex, ey);
      g.quadraticCurveTo(x + Math.cos(a) * L0 * 0.5 - nx, y + Math.sin(a) * L0 * 0.5 - ny, x, y);
      g.fill();
      g.strokeStyle = 'rgba(20,35,12,0.6)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(ex, ey);
      g.stroke();
    }
    g.fillStyle = '#6b4a2a';
    g.beginPath();
    g.arc(x, y, w * 0.08, 0, Math.PI * 2);
    g.fill();
  }

  private shadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(x + rx * 0.15, y + ry * 0.35, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }

  private mast(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    // The shrouds run to the rails; the mast's foot is a ring of iron.
    g.strokeStyle = 'rgba(210,190,150,0.35)';
    g.lineWidth = 1;
    for (const a of [-2.4, -0.7, 0.7, 2.4]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * w * 1.4, y + Math.sin(a) * w * 1.1);
      g.stroke();
    }
    this.shadow(g, x, y, w * 0.36, w * 0.28);
    const rg = g.createRadialGradient(x - w * 0.1, y - w * 0.1, w * 0.04, x, y, w * 0.34);
    rg.addColorStop(0, '#a47a4a');
    rg.addColorStop(1, '#4b301a');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, w * 0.32, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1f140a';
    g.lineWidth = Math.max(1.5, w * 0.06);
    g.stroke();
    g.strokeStyle = 'rgba(40,24,10,0.6)';
    g.lineWidth = 1;
    for (const k of [0.2, 0.12]) {
      g.beginPath();
      g.arc(x, y, w * k, 0, Math.PI * 2);
      g.stroke();
    }
  }

  private cannon(g: CanvasRenderingContext2D, x: number, y: number, w: number, dir: number): void {
    this.shadow(g, x, y, w * 0.34, w * 0.24);
    // The carriage.
    g.fillStyle = '#5b3d22';
    g.strokeStyle = '#21150b';
    g.lineWidth = 1;
    g.fillRect(x - w * 0.24, y - w * 0.2, w * 0.48, w * 0.4);
    g.strokeRect(x - w * 0.24, y - w * 0.2, w * 0.48, w * 0.4);
    g.fillStyle = '#2a2a2a';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      g.beginPath();
      g.arc(x + sx * w * 0.25, y + sy * w * 0.13, w * 0.07, 0, Math.PI * 2);
      g.fill();
    }
    // The barrel, run out to her side.
    const bg = g.createLinearGradient(x - w * 0.1, 0, x + w * 0.1, 0);
    bg.addColorStop(0, '#1a1c1f');
    bg.addColorStop(0.5, '#5a5f66');
    bg.addColorStop(1, '#1a1c1f');
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(x - w * 0.09, dir < 0 ? y - w * 0.46 : y - w * 0.08, w * 0.18, w * 0.54, w * 0.06);
    g.fill();
    g.fillStyle = '#0c0c0c';
    g.beginPath();
    g.arc(x, dir < 0 ? y - w * 0.44 : y + w * 0.44, w * 0.05, 0, Math.PI * 2);
    g.fill();
  }

  private barrel(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    this.shadow(g, x, y, w * 0.3, w * 0.24);
    const rg = g.createRadialGradient(x - w * 0.08, y - w * 0.08, w * 0.03, x, y, w * 0.3);
    rg.addColorStop(0, '#9b6d3c');
    rg.addColorStop(1, '#553519');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, w * 0.28, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2b2f33';
    g.lineWidth = Math.max(1.5, w * 0.05);
    for (const k of [0.27, 0.17]) {
      g.beginPath();
      g.arc(x, y, w * k, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = 'rgba(30,18,8,0.7)';
    g.lineWidth = 1;
    for (const a of [0, 1.05, 2.1]) {
      g.beginPath();
      g.moveTo(x + Math.cos(a) * w * 0.16, y + Math.sin(a) * w * 0.16);
      g.lineTo(x - Math.cos(a) * w * 0.16, y - Math.sin(a) * w * 0.16);
      g.stroke();
    }
  }

  /** A shot-hole through the deck (docs/17 H1): broken planks round a black gap, splinters sprung up at its edge. */
  private hole(g: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number): void {
    const n = 9;
    const pts: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = w * (0.26 + 0.12 * (((seed * 7 + k * 13) % 5) / 4));
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85]);
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x, y, w * 0.44, w * 0.36, 0, 0, Math.PI * 2);
    g.fill();
    const hg = g.createRadialGradient(x, y, w * 0.05, x, y, w * 0.4);
    hg.addColorStop(0, '#020303');
    hg.addColorStop(0.7, '#0b0c0c');
    hg.addColorStop(1, '#2a1a0d');
    g.fillStyle = hg;
    g.beginPath();
    pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fill();
    g.strokeStyle = '#8a6a44';
    g.lineWidth = Math.max(1, w * 0.035);
    for (let k = 0; k < n; k += 2) {
      const [px, py] = pts[k];
      const a = (k / n) * Math.PI * 2;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a + 0.4) * w * 0.12, py + Math.sin(a + 0.4) * w * 0.1);
      g.stroke();
    }
    // Sea water glinting far below.
    g.fillStyle = 'rgba(80,150,160,0.25)';
    g.beginPath();
    g.ellipse(x + w * 0.04, y + w * 0.05, w * 0.08, w * 0.04, 0, 0, Math.PI * 2);
    g.fill();
  }

  /** A fire on deck, flickering (drawn each frame). */
  /** docs/25 item 52: a quarterdeck's flag, drawn: a dark pole at the hex's back with a brass knob, a pennant in its
   *  side's colour that stirs in the wind, and — while the other side holds it — the whole rounds held of those it takes. */
  private flagPole(g: CanvasRenderingContext2D, x: number, y: number, w: number, ours: boolean, held: number, need: number, t: number, st: { down: number; white: boolean } = { down: 0, white: false }): void {
    const bx = x - w * 0.26, by = y + w * 0.14, top = by - w * 1.15;
    g.save();
    g.lineCap = 'round';
    // The pole: dark wood with a light edge, so it reads on the deck's planks and on the water alike.
    g.strokeStyle = 'rgba(8,6,4,0.9)';
    g.lineWidth = Math.max(3.5, w * 0.08);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, top);
    g.stroke();
    g.strokeStyle = '#a07a44';
    g.lineWidth = Math.max(2, w * 0.045);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, top);
    g.stroke();
    // Her flag to take glows gold at its foot.
    if (!ours) {
      g.fillStyle = 'rgba(240,206,120,0.35)';
      g.beginPath();
      g.ellipse(bx, by, w * 0.2, w * 0.08, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#c9a24a';
    g.beginPath();
    g.arc(bx, top, Math.max(1.5, w * 0.035), 0, Math.PI * 2);
    g.fill();
    const wave = this.calm() ? 0 : Math.sin(t / 320 + x * 0.01);
    const len = w * 0.62, h = w * 0.36;
    // docs/25 item 20: the loser's colours struck down the pole (a white one run up when she struck).
    g.save();
    g.translate(0, st.down * (by - top - h * 1.1));
    g.fillStyle = st.white ? '#ece6d8' : ours ? '#4a86b4' : '#b8382b';
    g.strokeStyle = 'rgba(10,8,6,0.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(bx, top + w * 0.03);
    g.quadraticCurveTo(bx + len * 0.5, top + w * 0.03 + wave * h * 0.18, bx + len, top + h * 0.5 + wave * h * 0.12);
    g.quadraticCurveTo(bx + len * 0.5, top + h + wave * h * 0.18, bx, top + h);
    g.closePath();
    g.fill();
    g.stroke();
    // A pale band across the pennant: the colours of a quarterdeck, not a stack's.
    g.strokeStyle = 'rgba(236,224,196,0.7)';
    g.lineWidth = Math.max(1, w * 0.025);
    g.beginPath();
    g.moveTo(bx + len * 0.12, top + h * 0.5);
    g.lineTo(bx + len * 0.7, top + h * 0.5 + wave * h * 0.1);
    g.stroke();
    g.restore();
    if (held > 0) {
      const tx = bx + len * 0.5, ty = top - w * 0.12;
      g.font = `700 ${Math.max(10, Math.round(w * 0.22))}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(8,6,4,0.9)';
      const txt = `${held}/${need}`;
      g.strokeText(txt, tx, ty);
      g.fillStyle = ours ? '#ff9b86' : '#ffe39a';
      g.fillText(txt, tx, ty);
    }
    g.restore();
  }

  private flames(g: CanvasRenderingContext2D, x: number, y: number, w: number, t: number, seed: number): void {
    const glow = g.createRadialGradient(x, y, w * 0.05, x, y, w * 0.55);
    glow.addColorStop(0, 'rgba(255,170,60,0.55)');
    glow.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, w * 0.55, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 5; k++) {
      const ph = t / 140 + k * 1.7 + seed;
      const fx = x + (k - 2) * w * 0.1 + Math.sin(ph) * w * 0.03;
      const hgt = w * (0.28 + 0.12 * Math.abs(Math.sin(ph * 1.3)));
      const fw = w * 0.09;
      const fg = g.createLinearGradient(fx, y + w * 0.12, fx, y + w * 0.12 - hgt);
      fg.addColorStop(0, 'rgba(255,220,120,0.95)');
      fg.addColorStop(0.5, 'rgba(255,130,40,0.85)');
      fg.addColorStop(1, 'rgba(200,40,10,0)');
      g.fillStyle = fg;
      g.beginPath();
      g.moveTo(fx - fw, y + w * 0.12);
      g.quadraticCurveTo(fx - fw * 0.6, y + w * 0.12 - hgt * 0.6, fx + Math.sin(ph) * fw * 0.5, y + w * 0.12 - hgt);
      g.quadraticCurveTo(fx + fw * 0.6, y + w * 0.12 - hgt * 0.6, fx + fw, y + w * 0.12);
      g.closePath();
      g.fill();
    }
    // docs/25 item 18: the heat haze over it, shimmering (a desk's).
    if (this.lv.fine && !this.mo.still) {
      g.strokeStyle = 'rgba(255,226,190,0.1)';
      g.lineWidth = Math.max(1, w * 0.05);
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const yy = y - w * (0.5 + k * 0.16);
        g.moveTo(x - w * 0.3, yy);
        for (let q = 1; q <= 6; q++) g.lineTo(x - w * 0.3 + (q / 6) * w * 0.6 + this.sk.wx * w * 0.08 * k, yy + Math.sin(t / 110 + q * 1.4 + k * 2 + seed) * w * 0.035);
      }
      g.stroke();
    }
  }

  // ------------------------------------------------------------------ docs/25 §3: the field alive

  /** A deck cut from the painting at its own rise and fall (item 3): its box, moved by its roll (and, in the opening,
   *  the boarded deck's slide in). The camera's transform is on. */
  private deckBlit(g: CanvasRenderingContext2D, bg: HTMLCanvasElement, side: 0 | 1): void {
    const b = this.boxes[side];
    if (!b) return;
    const { dpr } = this.size;
    const [A, B, C, D, E, F] = this.xf();
    const xs = [b.x0, b.x1], ys = [b.y0, b.y1];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const x of xs) for (const y of ys) {
      const sx = A * x + C * y + E, sy = B * x + D * y + F;
      x0 = Math.min(x0, sx);
      x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy);
      y1 = Math.max(y1, sy);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(this.size.cw, Math.ceil(x1));
    y1 = Math.min(this.size.ch, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return;
    const ry = this.roll[side], rx = side === 1 ? this.slide : 0;
    const ox = A * rx + C * ry, oy = B * rx + D * ry;
    g.drawImage(bg, x0 * dpr, y0 * dpr, (x1 - x0) * dpr, (y1 - y0) * dpr, x0 + ox, y0 + oy, x1 - x0, y1 - y0);
  }

  /** The live water between the hulls (item 4): the swell's light running along the gap, foam slapping both hulls as
   *  they roll, the moon on it by night. Board px, the camera on. */
  private water(g: CanvasRenderingContext2D, t: number): void {
    const gp = this.gap;
    if (!gp) return;
    const w = this.size.w;
    const s = this.mo.still ? 0 : t / 1000;
    const x0 = gp.x0, x1 = gp.x1 + this.slide, wd = x1 - x0, hgt = gp.y1 - gp.y0;
    g.save();
    g.beginPath();
    g.rect(x0, gp.y0 - w, wd, hgt + w * 2);
    g.clip();
    const n = this.phone ? 4 : 8;
    g.strokeStyle = 'rgba(180,222,232,0.3)';
    g.lineWidth = Math.max(1.2, w * 0.045);
    g.beginPath();
    for (let j = 0; j < n; j++) {
      const y = gp.y0 + (((j / n) + s * 0.05) % 1) * hgt;
      g.moveTo(x0, y);
      for (let q = 1; q <= 4; q++) g.lineTo(x0 + (q / 4) * wd, y + Math.sin(s * 1.7 + q * 1.3 + j) * w * 0.07);
    }
    g.stroke();
    // Foam where the water slaps each hull, brighter as it rolls toward it.
    for (const side of [0, 1] as const) {
      const hx = side === 0 ? x0 : x1, out = side === 0 ? 1 : -1;
      const slap = 0.5 + 0.5 * Math.sin(s * (side === 0 ? 1.21 : 0.97) + (side ? 2.1 : 0) + Math.PI / 2);
      for (const [lw, a] of [[w * 0.14, 0.16 + 0.2 * slap], [Math.max(1.2, w * 0.04), 0.42 + 0.38 * slap]] as const) {
        g.strokeStyle = `rgba(225,240,245,${a.toFixed(3)})`;
        g.lineWidth = lw;
        g.beginPath();
        for (let q = 0; q <= 12; q++) {
          const y = gp.y0 + (q / 12) * hgt;
          const x = hx + out * (w * 0.05 + Math.abs(Math.sin(y * 0.09 + s * 2.6 + side)) * w * 0.05 * (0.6 + slap));
          if (q) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      }
    }
    if (this.sk.night > 0.4 && this.sk.rain < 0.5) {
      g.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 3; j++) blob(g, '150,180,220', x0 + wd / 2 + Math.sin(s * 0.8 + j * 2) * wd * 0.2, gp.y0 + hgt * (0.25 + 0.25 * j), w * 0.5, 0.18 * this.sk.night, 0.2);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }

  /** The gangways across the water, live (item 3): each end on its deck as it rolls, straight between; in the opening
   *  they fall from the boarders' rail (item 11). Board px, the camera on. */
  private livePlanks(g: CanvasRenderingContext2D, v: TacView, t: number, ik: number): void {
    if (!this.boxes[0] || !this.boxes[1]) return;
    const w = this.size.w;
    const fall = ik < 0 ? 1 : Math.max(0, Math.min(1, (ik - 0.42) / 0.3));
    if (fall <= 0) return;
    // A fall with a little bounce as it lands.
    const lenK = fall < 1 ? Math.sin((fall * Math.PI) / 2) : 1;
    const bounce = ik >= 0 && fall >= 1 ? Math.max(0, 1 - (ik - 0.72) / 0.12) * Math.sin(((ik - 0.72) / 0.12) * Math.PI * 2) * w * 0.04 : 0;
    const [r0, r1] = this.roll;
    for (let i = 0; i < v.cells.length; i++) {
      if (v.cells[i] !== '=' || (hexX(i) > 0 && v.cells[i - 1] === '=')) continue;
      const span = plankSpan(v.cells, i);
      this.level = true;
      const p = this.lc(i), pe = this.lc(i + span - 1);
      this.level = false;
      // Each end on its own deck as it rolls; a straight plank between them (owner, 2026-10-18: no sag, no arc).
      const xL = p.x - w * (0.5 + PLANK_DRAW.over), xR0 = pe.x + w * (0.5 + PLANK_DRAW.over) + this.slide;
      const xR = xL + (xR0 - xL) * lenK;
      const yL = p.y + r0, yR = pe.y + (lenK >= 1 ? r1 : r0) + bounce;
      // Its shadow on the water further below it as it falls.
      this.gangway(g, xL, yL, xR, yR, w, this.plankArt(v, i), 3 + (1 - fall) * w * 0.6);
      // Landed in the opening: a puff of dust and splinters, a knock.
      if (ik >= 0 && fall >= 1 && this.intro && !this.intro.dust) {
        this.intro.dust = true;
        for (let j = 0; j < v.cells.length; j++) {
          if (v.cells[j] !== '=') continue;
          const c = this.center(j);
          for (let q = 0; q < Math.max(2, Math.round(4 * this.lv.burst)); q++) this.parts.add({ k: 'dust', x: c.x + (Math.random() - 0.5) * w * 1.6, y: c.y, vx: (Math.random() - 0.5) * 40, vy: -10 - 15 * Math.random(), drag: 0.4, t0: t, life: 700, size: w * 0.25, rgb: '150,128,100' });
        }
        this.shake.kick(performance.now(), 0.02, 0, 1);
      }
    }
  }

  /** The sails' shadows over the decks, stirring (item 14). Board px, the camera on. */
  private sails(g: CanvasRenderingContext2D, t: number): void {
    const w = this.size.w;
    for (const [x, b] of this.boxes.entries()) {
      if (!b) continue;
      const cx = (b.x0 + b.x1) / 2 + (x === 1 ? this.slide : 0);
      for (let i = 0; i < 2; i++) {
        const px = cx + Math.sin(t / 3100 + i * 2 + x) * w * 0.45;
        const py = b.y0 + (b.y1 - b.y0) * (0.3 + 0.4 * i) + Math.cos(t / 2700 + i + x) * w * 0.3 + this.roll[x as 0 | 1];
        blob(g, '0,0,0', px, py, w * 2.3 * (1 + 0.06 * Math.sin(t / 900 + i)), 0.11, 0.3);
      }
    }
  }

  /** The opening on the board (item 11): grapples flung from the boarders' rail, their lines paid out, then drawn taut as
   *  the boarded hull is hauled in. Board px, the camera on. */
  private introBoard(g: CanvasRenderingContext2D, v: TacView, ik: number, w: number): void {
    const b0 = this.boxes[0], b1 = this.boxes[1];
    if (!b0 || !b1) return;
    const fade = ik > 0.85 ? Math.max(0, 1 - (ik - 0.85) / 0.15) : 1;
    for (const [j, row] of [1, 3, 5, 7].entries()) {
      this.level = true;
      const y = this.lc(hexIndex(0, row)).y;
      this.level = false;
      const xs = b0.x1 - w * 1.3, ys = y + this.roll[0];
      const xt = b1.x0 + w * 0.5 + this.slide, yt = y + this.roll[1];
      const kk = Math.max(0, Math.min(1, (ik - j * 0.05) / 0.3));
      if (kk <= 0) continue;
      const hx = xs + (xt - xs) * kk, hy = ys + (yt - ys) * kk - Math.sin(Math.PI * kk) * w * 1.1;
      const taut = Math.max(0, Math.min(1, (ik - 0.35) / 0.2));
      const sagL = kk < 1 ? w * 0.5 * kk : w * 0.5 * (1 - taut) + w * 0.06;
      g.globalAlpha = fade;
      g.strokeStyle = '#d2bf94';
      g.lineWidth = Math.max(1, w * 0.035);
      g.beginPath();
      g.moveTo(xs, ys);
      g.quadraticCurveTo((xs + hx) / 2, (ys + hy) / 2 + sagL, hx, hy);
      g.stroke();
      g.save();
      g.translate(hx, hy);
      g.rotate(kk < 1 ? Math.atan2(yt - ys - Math.cos(Math.PI * kk) * Math.PI * w * 1.1, xt - xs) : 0);
      drawThing(g, 'hook', w * 0.36, '');
      g.restore();
      g.globalAlpha = 1;
    }
  }

  /** The opening's first over (item 11): two of the boarders leap the gangways onto her deck. The camera on. */
  private introJump(g: CanvasRenderingContext2D, v: TacView, ik: number, w: number): void {
    const planks = [...v.cells].map((c, i) => (c === '=' ? i : -1)).filter((i) => i >= 0);
    if (!planks.length) return;
    const crew = v.stacks.filter((s) => s.side === 0 && figureArt(s)).sort((a, b) => hexX(b.hex) - hexX(a.hex));
    for (let j = 0; j < Math.min(2, crew.length); j++) {
      const kk = (ik - 0.62 - j * 0.1) / 0.28;
      if (kk <= 0 || kk >= 1) continue;
      const pl = planks[j % planks.length];
      const c = this.center(pl);
      const id = figureArt(crew[j])!;
      const img = sprite(sprite(`${id}_atk`) ? `${id}_atk` : id)!.img;
      // The blow's frame at the figure's own height (owner, 2026-10-21): its fitted size beside the idle's.
      const fr = assetFor(`${id}_atk`), fi = fr ? FRAME_FIT[fr] : undefined;
      const H = w * 1.25 * (fi ? fi[0] * fi[3] : 1), W = (img.naturalWidth * H) / img.naturalHeight;
      const [A, B] = this.xf();
      const ax = c.x - A * w * 1.4, ay = c.y - B * w * 1.4, bx = c.x + A * w * 1.6, by = c.y + B * w * 1.6;
      const x = ax + (bx - ax) * kk, y = ay + (by - ay) * kk - Math.sin(Math.PI * kk) * w * 0.7 + w * 0.25;
      const a = kk > 0.75 ? (1 - kk) / 0.25 : 1;
      g.globalAlpha = 0.35 * a;
      g.fillStyle = '#000';
      g.beginPath();
      g.ellipse(x, ay + (by - ay) * kk + w * 0.25, w * 0.3 * (1 - 0.4 * Math.sin(Math.PI * kk)), w * 0.1, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = a;
      g.save();
      g.translate(x, y);
      if (A < 0 || (A === 0 && B < 0)) g.scale(-1, 1);
      g.drawImage(img, -W / 2, -H, W, H);
      g.restore();
      g.globalAlpha = 1;
    }
  }

  /** A fire's life (item 18): embers down the wind and smoke rising and leaning with it. */
  private fireLife(i: number, t: number, w: number): void {
    const c = this.center(i);
    const s = this.sk;
    for (let j = 0; j < (this.phone ? 1 : 2); j++) this.ember(c.x + (Math.random() - 0.5) * w * 0.4, c.y - w * 0.1, t, w);
    if (Math.random() < (this.phone ? 0.35 : 0.6)) this.parts.add({ k: 'smoke', x: c.x + (Math.random() - 0.5) * w * 0.3, y: c.y - w * 0.35, vx: s.wx * 26 * s.wk + (Math.random() - 0.5) * 6, vy: -24 - 10 * Math.random() + s.wy * 8, drag: 0.85, t0: t, life: 2200, size: w * 0.26, rgb: '70,64,60' });
  }

  /** A footfall on the deck (item 19): a splash on wet boards, a puff of dust on dry ones (a desk's). */
  private footfall(s: TacStackView, p: { x: number; y: number; step?: number }, t: number, w: number): void {
    if (p.step === undefined || this.mo.still) return;
    const last = this.steps.get(s.id);
    this.steps.set(s.id, p.step);
    if (last === undefined || last === p.step || s.sp.includes('flying')) return;
    this.tally.steps++;
    const fy = p.y + (w / SQ3) * 0.42;
    if (this.sk.rain > 0 || s.wet) {
      for (let j = 0; j < Math.max(2, Math.round(4 * this.lv.burst)); j++) this.parts.add({ k: 'drop', x: p.x + (Math.random() - 0.5) * w * 0.3, y: fy, vx: (Math.random() - 0.5) * 60, vy: -50 - 40 * Math.random(), g: 420, t0: t, life: 320, size: 1.2 + Math.random(), rgb: '170,205,225' });
      this.parts.add({ k: 'ring', x: p.x, y: fy, vx: 0, vy: 0, t0: t, life: 420, size: w * 0.4, rgb: '180,215,230' });
    } else if (this.lv.fine) this.parts.add({ k: 'dust', x: p.x, y: fy, vx: (Math.random() - 0.5) * 20, vy: -6, drag: 0.4, t0: t, life: 500, size: w * 0.14, rgb: '140,120,96' });
  }

  /** A side's colours at the end (item 20): the loser's struck down its mast; a white one run up when she struck. */
  private struck(side: number, now: number): { down: number; white: boolean } {
    const f = this.finale;
    if (!f || side === f.winner || now < f.t0) return { down: 0, white: false };
    const k = (now - f.t0) / 1200;
    if (f.why === 'struck' && k > 1.1) return { down: Math.max(0, 1 - (k - 1.1) / 0.9), white: true };
    return { down: Math.min(1, Math.max(0, k)), white: false };
  }

  /** Where a stack fallen at the deck's edge goes over (item 5): over the outer rail, or into the water between the
   *  hulls (screen px); none inland, ashore, or on a gangway. */
  private overboardTo(s: TacStackView, v: TacView): { x: number; y: number } | null {
    if (v.land || v.siege || v.arena || !this.gap) return null;
    const w = this.size.w, x = hexX(s.hex);
    const p = this.lc(s.hex);
    let bx: number | null = null;
    if (x === 0) bx = p.x - w * 1.3;
    else if (x === TAC_W - 1) bx = p.x + w * 1.3;
    else if ((x === 4 || x === 6) && hexNeighbors(s.hex).some((n) => v.cells[n] === '~')) bx = (this.gap.x0 + this.gap.x1) / 2 + (x === 6 ? this.slide : 0);
    if (bx === null) return null;
    const [A, B, C, D, E, F] = this.xf();
    const by = p.y + w * 0.35;
    return { x: A * bx + C * by + E, y: B * bx + D * by + F };
  }

  private fallMs(f: { s: TacStackView; over?: { x: number; y: number } | null }, v: TacView): number {
    if (f.over === undefined) {
      f.over = this.mo.still ? null : this.overboardTo(f.s, v);
      this.tally.falls++;
      if (f.over) this.tally.overboard++;
    }
    return f.over ? 900 : this.mo.still ? 520 : 720;
  }

  /** A stack's fall (item 6): it staggers, sinks and topples away from the blow, its sabre flung loose and its plate
   *  flying apart; at the deck's edge it goes over in an arc, a splash and rings where it strikes the water (item 5). */
  private dying(g: CanvasRenderingContext2D, id: number, k: number, v: TacView, t: number, w: number): void {
    const f = this.fallen.get(id);
    if (!f) return;
    const s = f.s;
    const fig = figureArt(s);
    if (!fig || this.mo.still) {
      this.ghost(g, s, s.hex, v, Math.max(0, 1 - k) * 0.9, 'grayscale(0.6) brightness(0.8)');
      return;
    }
    const p0 = this.center(s.hex);
    const r = w / SQ3, fy = p0.y + r * 0.42;
    const base = sprite(fig)!.img;
    const size = figureSize(s);
    const sc = Math.min((size * w) / base.naturalHeight, (Math.min(size * 1.25, 2) * w) / base.naturalWidth);
    const flip = this.facesLeft(s);
    const dir = flip ? 1 : -1;
    if (!f.fx) {
      f.fx = true;
      const hy = fy - base.naturalHeight * sc * 0.55;
      const land = fy + (Math.random() - 0.3) * w * 0.25;
      if (!f.over) this.parts.add({ k: 'blade', x: p0.x - dir * w * 0.2, y: hy, vx: -dir * (50 + 70 * Math.random()), vy: -(150 + 60 * Math.random()), g: 620, t0: t, life: 1500, size: w * 0.5, rgb: '', vr: -dir * 14, land, hex: s.hex, seed: s.id * 13 });
      if (Math.random() < 0.45) this.parts.add({ k: 'hat', x: p0.x, y: hy - w * 0.25, vx: dir * (30 + 50 * Math.random()), vy: -120, g: 520, t0: t + 60, life: 1500, size: w * 0.34, rgb: '', vr: dir * 8, land: land + w * 0.1, hex: s.hex, seed: s.id * 17 });
      // Its plate flies apart (item 15).
      const px = p0.x + (flip ? -1 : 1) * w * 0.3, py = fy + r * 0.3;
      for (let j = 0; j < 3; j++) this.parts.add({ k: 'shard', x: px, y: py, vx: (j - 1) * 70 + (Math.random() - 0.5) * 30, vy: -70 - 40 * Math.random(), g: 380, t0: t, life: 520, size: w * 0.16, rgb: s.side === v.you ? '14,40,52' : '52,16,14', vr: (j - 1) * 9 });
    }
    const kf = sprite(`${fig}_hit`) && k < 0.35 ? `${fig}_hit` : fig;
    const img = sprite(kf)!.img;
    const W = img.naturalWidth * sc, H = img.naturalHeight * sc;
    const fx = footX(kf, img);
    g.save();
    if (f.over) {
      // Over the side in an arc, tumbling, into the water.
      const kk = Math.min(1, k / 0.75);
      const x = p0.x + (f.over.x - p0.x) * kk, y = fy + (f.over.y - fy) * kk - Math.sin(Math.PI * kk) * w * 0.9;
      if (kk >= 1 && !f.splash) {
        f.splash = true;
        this.bursts.push({ id: sprite('fx.bt_splash_0') ? 'fx.bt_splash' : 'part.splash', x: f.over.x, y: f.over.y - w * 0.2, t0: t, size: w * 1.2 });
        for (let j = 0; j < 2; j++) this.parts.add({ k: 'ring', x: f.over.x, y: f.over.y, vx: 0, vy: 0, t0: t + j * 180, life: 900, size: w * 0.9, rgb: '200,230,240' });
        for (let j = 0; j < Math.max(3, Math.round(8 * this.lv.burst)); j++) this.parts.add({ k: 'drop', x: f.over.x + (Math.random() - 0.5) * w * 0.3, y: f.over.y, vx: (Math.random() - 0.5) * 90, vy: -(120 + 100 * Math.random()), g: 520, t0: t, life: 520, size: 1.5 + Math.random(), rgb: '190,225,240' });
      }
      if (kk < 1) {
        g.translate(x, y);
        g.rotate(dir * kk * Math.PI * 1.25);
        g.scale((flip ? -1 : 1) * (1 - 0.3 * kk), 1 - 0.3 * kk);
        g.drawImage(img, -W * fx, -H * 0.6, W, H);
      }
    } else {
      const a = Math.min(1, k / 0.55);
      g.globalAlpha = k < 0.62 ? 1 : Math.max(0, 1 - (k - 0.62) / 0.38);
      g.translate(p0.x, fy + w * 0.06 * a);
      g.rotate(dir * a * a * (Math.PI / 2.15));
      if (flip) g.scale(-1, 1);
      g.filter = `grayscale(${(0.5 * a).toFixed(2)}) brightness(${(1 - 0.25 * a).toFixed(2)})`;
      g.drawImage(img, -W * fx, -H, W, H);
      g.filter = 'none';
    }
    g.restore();
    this.drawn.ghosts++;
  }

  /** The fight's marks whose blows have landed, laid on the deck's painting (item 7). */
  private bakeDecals(v: TacView, t: number): void {
    if (!this.bg) return;
    for (const d of this.decals) {
      if (d.done || d.at > t) continue;
      d.done = true;
      this.layDecal(this.bg, d, v);
    }
  }
  private layDecal(bg: HTMLCanvasElement, d: { k: DecalKind; hex: number; dx: number; dy: number; seed: number }, v: TacView): void {
    const cell = v.cells[d.hex];
    if (cell === '~' || cell === '#' || cell === '=' || cell === 'W' || cell === 'O') return;
    const gg = bg.getContext('2d')!;
    const lvl = this.level;
    this.level = true;
    this.turned(gg);
    const w = this.size.w;
    const p = this.lc(d.hex);
    drawDecal(gg, d.k, p.x + d.dx * w, p.y + d.dy * w + w * 0.15, w, d.seed);
    gg.setTransform(1, 0, 0, 1, 0, 0);
    this.level = lvl;
  }
  /** A sabre, a hat or a chip down on the deck: it stays there as a mark (item 7). */
  private landed(p: Part): void {
    const v = this.view;
    if (!v || p.hex === undefined || (p.k !== 'blade' && p.k !== 'hat')) return;
    // Where it lies against its hex's middle, on the board.
    const c = this.center(p.hex), w = this.size.w || 30;
    const [A, B, C, D] = this.xf();
    const dx = p.x - c.x, dy = p.y - (c.y + w * 0.15);
    const bx = A * dx + B * dy, by = C * dx + D * dy;
    this.decals.push({ at: 0, k: p.k, hex: p.hex, dx: Math.max(-0.8, Math.min(0.8, bx / w)), dy: Math.max(-0.6, Math.min(0.6, by / w)), seed: p.seed ?? 1, done: false });
  }

  /** A storm's lightning (item 16): the field flashes white and a stroke stands over the sea a moment. */
  private storm(g: CanvasRenderingContext2D, t: number, cw: number, ch: number, w: number): void {
    const f = lightning(t);
    if (f <= 0) return;
    g.fillStyle = `rgba(225,232,255,${(f * 0.32 * this.mo.flash).toFixed(3)})`;
    g.fillRect(0, 0, cw, ch);
    const n = Math.floor(t / 7000);
    const fr = sprite(`fx.bt_lightning_${Math.min(3, Math.floor((1 - f) * 4))}`);
    if (fr && f > 0.15) {
      const s = Math.min(ch * 0.8, w * 6);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, f * 1.4) * this.mo.flash;
      g.drawImage(fr.img, cw * (n % 2 ? 0.1 : 0.9) - s / 2, ch * 0.05, s, s);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  /** An ultimate's sky (item 12) — the Reaver's red, the navigator's slanting squall, the smuggler's fog rolling in —
   *  and its film frame: the edges dark, the band with her face and the move's name. */
  private ultSky(g: CanvasRenderingContext2D, v: TacView, f: PathFx, t: number, w: number): void {
    const { cw, ch } = this.size;
    const k = (t - f.t0) / PATH_FX_MS.ult;
    if (k < 0 || k >= 1) return;
    const fade = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1;
    if (f.path === 'reaver') {
      const sky = g.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, `rgba(170,12,8,${(0.5 * fade).toFixed(3)})`);
      sky.addColorStop(0.6, `rgba(120,8,6,${(0.18 * fade).toFixed(3)})`);
      sky.addColorStop(1, 'rgba(90,0,0,0)');
      g.fillStyle = sky;
      g.fillRect(0, 0, cw, ch);
    } else if (f.path === 'navigator') {
      const side = f.mine ? v.you : 1 - v.you;
      rainFall(g, { ...this.sk, rain: 1, wx: side === 0 ? 0.85 : -0.85, wy: 0.5, wk: 1 }, t * 1.6, cw, ch, Math.round(this.lv.rain * 1.6 * fade), 0.6, 1.6);
    } else if (f.path === 'smuggler') fogBanks(g, this.sk, t * 4, cw, ch, 2, 0.85 * fade);
    const side = f.mine ? v.you : 1 - v.you;
    const h = v.heroes[side];
    // docs/25 item 64: in a group's boarding the ultimate's path tells whose face (an ally's is her own).
    const face = sprite(CAPTAINS[(this.grouped(v, side as 0 | 1) ? f.path : h?.captain ?? f.path) as CaptainId]?.portrait ?? '')?.img ?? null;
    ultFrame(g, k, cw, ch, face, moveName(f.path, true), PATH_RGB[f.path], f.mine, w);
  }

  /** A captain gathering herself before an order (item 13): a ring of her school's light drawn in to her corner. */
  private charge(g: CanvasRenderingContext2D, h: { side: number; t0: number; rgb: string }, t: number, w: number, cw: number, ch: number): void {
    const k = (t - h.t0) / 300;
    if (k < 0) return;
    const x = h.side === 0 ? w * 0.9 : cw - w * 0.9, y = ch - w * 1.3;
    g.globalCompositeOperation = 'lighter';
    if (k < 1) {
      g.strokeStyle = `rgba(${h.rgb},${(0.3 + 0.6 * k).toFixed(3)})`;
      g.lineWidth = 2 + 2 * k;
      g.beginPath();
      g.arc(x, y, w * (1.6 - 1.1 * k), 0, Math.PI * 2);
      g.stroke();
      for (let j = 0; j < 6; j++) {
        const a = j * (Math.PI / 3) + k * 2;
        const rr = w * 1.6 * (1 - k);
        blob(g, h.rgb, x + Math.cos(a) * rr, y + Math.sin(a) * rr, w * 0.12, 0.8, 0.3);
      }
      blob(g, h.rgb, x, y, w * (0.4 + 0.5 * k), 0.25 + 0.4 * k, 0.25);
    } else blob(g, h.rgb, x, y, w * 1.2, Math.max(0, 1 - (k - 1) / 0.4) * 0.7, 0.2);
    g.globalCompositeOperation = 'source-over';
  }

  private crates(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    for (const [dx, dy, s, rot] of [[-0.12, 0.06, 0.4, -0.12], [0.14, -0.1, 0.32, 0.18]] as const) {
      const cx = x + dx * w, cy = y + dy * w, hs = (s * w) / 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(rot);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(-hs + 2, -hs + 3, hs * 2, hs * 2);
      g.fillStyle = '#8a6437';
      g.fillRect(-hs, -hs, hs * 2, hs * 2);
      g.strokeStyle = '#3a2410';
      g.lineWidth = Math.max(1, w * 0.035);
      g.strokeRect(-hs, -hs, hs * 2, hs * 2);
      g.beginPath();
      g.moveTo(-hs, -hs);
      g.lineTo(hs, hs);
      g.moveTo(-hs, 0);
      g.lineTo(hs, 0);
      g.stroke();
      g.restore();
    }
  }

  /** Once a frame: the clock of the turn. */
  private tick(): void {
    const v = this.view;
    const el = this.el;
    if (!v || !el) return;
    // Her clock starts once what came before her turn is played (the server's `ends` counts it in): it shows the whole
    // turn till then. Owner, 2026-10-15: TAC_TURN (20 s) real seconds to choose, the other captain's turn counted down on
    // her screen too (PvP), the last TAC_WARN seconds in red.
    const { clocked, left, whole } = this.turnClock(v);
    const low = clocked && left <= TAC_WARN;
    const bar = el.querySelector<HTMLElement>('.tb-timer > i');
    if (bar) bar.style.width = `${v.over ? 0 : Math.min(1, left / whole) * 100}%`;
    el.querySelector('.tb-timer')?.classList.toggle('low', low);
    this.clocksTick(v);
    const secs = el.querySelector<HTMLElement>('.tb-secs');
    if (secs) {
      const txt = clocked ? L('secs', { n: Math.ceil(left) }) : '';
      if (secs.textContent !== txt) secs.textContent = txt;
      secs.classList.toggle('low', low);
    }
    // A phone's clock: the ring round the turn's face, running down (no number on it); red in its last seconds.
    const face = el.querySelector<HTMLElement>('.tb-chip.turn');
    if (face) {
      const k = (v.over ? 0 : Math.min(1, left / whole)).toFixed(3);
      if (face.style.getPropertyValue('--tl') !== k) face.style.setProperty('--tl', k);
      face.classList.toggle('low', low);
    }
    // Owner, 2026-10-16: the deployment's seconds, on the hint line (a desk) or in the top band (a phone).
    if (v.deploy && !v.over) {
      const txt = this.depText(v);
      el.querySelectorAll<HTMLElement>('.tb-hint, .tb-dline').forEach((x) => {
        if (x.textContent !== txt) x.textContent = txt;
      });
    }
    this.replayStep();
    this.feedDom(v);
    if ((this.strikeArmed && this.strikeArmed < performance.now()) || (this.ransomArmed && this.ransomArmed < performance.now())) {
      this.strikeArmed = 0;
      this.ransomArmed = 0;
      this.key = '';
      this.dom(v);
    }
  }

  private draw(): void {
    const v = this.view;
    const c = this.canvas;
    if (!v || !c) return;
    this.fit();
    const { dpr, w, cw, ch } = this.size;
    const g = c.getContext('2d')!;
    // docs/25 §3: the field's clock (held through a hit-stop), the weather off the sea, the opening, the decks' roll,
    // the camera (the knock, an ultimate's push, the end drawn back).
    this.looks();
    const now = performance.now();
    const t = this.clock.at(now);
    const dt = this.ftWas ? Math.min(0.1, Math.max(0, (t - this.ftWas) / 1000)) : 0;
    this.ft = this.ftWas = t;
    const ship = !v.land && !v.siege && !v.arena;
    const sky = this.sky();
    this.sk = skyOf(sky?.weather, sky?.fog ?? 0, sky?.night ?? 0, sky?.wind);
    let ik = -1;
    if (this.intro) {
      ik = (now - this.intro.t0) / this.intro.dur;
      if (ik >= 1 || this.mo.still) {
        this.intro = null;
        ik = -1;
      }
    }
    const amp = ship && !this.mo.still ? w * 0.05 : 0;
    this.roll = [deckRoll(t, 0, amp), deckRoll(t, 1, amp)];
    this.slide = ik >= 0 ? w * 0.9 * (1 - easeOut(Math.min(1, ik / 0.42))) : 0;
    this.haze = Math.max(0, this.haze - dt * (this.finale && now > this.finale.t0 ? 0.25 : 0.004));
    this.camera(v, now, t);
    const bg = this.background(v);
    this.bakeDecals(v, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    const [b0, b1] = this.boxes;
    if (ship && this.seaLayer && b0 && b1) {
      // The sea under the hulls, shifting a little with the swell (a desk's; item 17), the live water between them
      // (item 4), then each deck cut from the painting at its own rise and fall (item 3).
      const par = this.lv.parallax && !this.mo.still;
      const avg = (this.roll[0] + this.roll[1]) / 2;
      const sx = par ? -avg * 1.2 + Math.sin(t / 5200) * 3 : 0, sy = par ? -avg * 0.8 + Math.cos(t / 6100) * 2 : 0;
      const m = SEA_MARGIN;
      g.drawImage(this.seaLayer, (sx - m) * dpr, (sy - m) * dpr);
      this.camTf(g);
      for (const x of [0, 1] as const) this.deckBlit(g, bg, x);
      this.turned(g, true);
      this.water(g, t);
    } else {
      this.camTf(g);
      g.drawImage(bg, 0, 0, cw, ch);
    }
    this.drawn = { figures: new Map(), ghosts: 0, path: 0, walking: [], boxes: new Map() };
    // The marks on the hexes lie with the board (turned upright on a phone), the tokens and numbers stand straight.
    this.turned(g, true);
    const pulse = 0.5 + 0.5 * Math.sin(t / 260);
    const r = w / SQ3;
    if (ship) {
      // The gangways across the water, bending as the decks part (live: they fall in the opening), the sails' shadows
      // over the decks (item 14), the boards wet in the rain (item 16), the grapples' lines in the opening (item 11).
      this.livePlanks(g, v, t, ik);
      if (this.lv.fine && !this.mo.still) this.sails(g, t);
      if (this.sk.rain) {
        const bx = this.boxes.filter((b): b is NonNullable<typeof b> => !!b);
        wetSheen(g, this.sk, t, bx);
        rainRings(g, this.sk, t, bx, this.phone ? 6 : 14);
      }
      if (ik >= 0) this.introBoard(g, v, ik, w);
    }
    // Fires still burning on her deck (docs/17 H1), alive (item 18): embers down the wind, a haze over them, smoke.
    this.emit += dt;
    const owed = this.emit >= 0.11;
    if (owed) this.emit = 0;
    for (let i = 0; i < v.cells.length; i++) {
      if (v.cells[i] !== 'F') continue;
      const p = this.lc(i);
      this.flames(g, p.x, p.y, w, t, i);
      if (owed) this.fireLife(i, t, w);
    }
    // The ground a great one ashore will fall on as the next round opens (shorebosses.ts): glowing, to be stepped off.
    for (const i of v.warn ?? []) {
      const p = this.lc(i);
      this.hexPath(g, p.x, p.y, r - 2);
      g.fillStyle = `rgba(230,110,60,${0.12 + 0.14 * pulse})`;
      g.fill();
      g.strokeStyle = `rgba(245,150,90,${0.45 + 0.45 * pulse})`;
      g.lineWidth = 2;
      g.stroke();
    }
    // docs/25 item 52: the quarterdeck's flags — each side's hex at her stern, hers washed in her colour, the one to take
    // in gold and pulsing; a dashed rim, so a stack on it still reads.
    if (v.flag) for (const x of [0, 1] as const) {
      const p = this.lc(v.flag.hex[x]);
      const ours = x === v.you;
      this.hexPath(g, p.x, p.y, r - 2);
      g.fillStyle = ours ? `rgba(127,176,208,${0.1 + 0.05 * pulse})` : `rgba(232,196,106,${0.14 + 0.12 * pulse})`;
      g.fill();
      g.setLineDash([w * 0.12, w * 0.08]);
      g.strokeStyle = ours ? 'rgba(127,176,208,0.75)' : `rgba(240,206,120,${0.6 + 0.35 * pulse})`;
      g.lineWidth = this.phone ? 2.5 : 2;
      g.stroke();
      g.setLineDash([]);
    }
    // Owner, 2026-10-16 («зоны угрозы»): where the foe picked (a tap, a long press, its face in the order bar) — or, with
    // «Опасные клетки» on, every foe — may strike next turn: its stride and the hexes beside it in red; a shooter's full
    // range washed amber (it fires across the whole deck).
    const big = this.phone;
    const tz = this.threatZone(v);
    if (tz) {
      for (const h of tz.range) {
        if (tz.hit.has(h)) continue;
        const p = this.lc(h);
        this.hexPath(g, p.x, p.y, r - 2);
        g.fillStyle = 'rgba(232,150,60,0.11)';
        g.fill();
      }
      for (const h of tz.hit) {
        const p = this.lc(h);
        this.hexPath(g, p.x, p.y, r - 2);
        g.fillStyle = 'rgba(205,40,30,0.2)';
        g.fill();
        g.strokeStyle = 'rgba(238,86,64,0.55)';
        g.lineWidth = big ? 1.6 : 1.1;
        g.stroke();
      }
    }
    // Owner, 2026-10-16: the deployment — her own columns in her colour, the stack she picked ringed in gold.
    if (v.deploy && !v.deploy.ready && !v.over) {
      for (const h of v.deploy.zone) {
        const p = this.lc(h);
        this.hexPath(g, p.x, p.y, r - 1.5);
        g.fillStyle = h === this.hover ? 'rgba(127,176,208,0.34)' : 'rgba(127,176,208,0.16)';
        g.fill();
        g.strokeStyle = 'rgba(170,210,235,0.6)';
        g.lineWidth = big ? 1.8 : 1.2;
        g.stroke();
      }
    }
    for (const id of [this.dSel, this.qFocus]) {
      const s = id !== null ? v.stacks.find((x) => x.id === id) : undefined;
      if (!s) continue;
      const p = this.lc(s.hex);
      this.hexPath(g, p.x, p.y, r - 1);
      g.strokeStyle = `rgba(255,226,150,${0.7 + 0.3 * pulse})`;
      g.lineWidth = big ? 4 : 3;
      g.stroke();
    }
    // The reach of the stack whose turn it is (docs/23 item 58: big and plain): a veil and a bright rim on every hex
    // it may step to — on a phone thicker and lighter, so a thumb sees it at arm's length.
    // Her turn's marks once what came before it is played (owner, 2026-10-08).
    const live = v.mine && !v.over && !this.busy();
    if (live) {
      for (const h of v.reach) {
        const p = this.lc(h);
        this.hexPath(g, p.x, p.y, r - 1.5);
        // On a painting the reach is a light veil and a bright rim, so the planks show through (as in Heroes).
        const p0 = this.painted ? 0.6 : 1;
        g.fillStyle = h === this.preview ? `rgba(46,230,200,${0.5 * p0})` : h === this.hover ? `rgba(46,230,200,${0.36 * p0})` : `rgba(46,230,200,${(big ? 0.24 : 0.16) * p0})`;
        g.fill();
        g.strokeStyle = this.painted ? `rgba(210,255,240,${big ? 0.75 : 0.5})` : `rgba(90,245,215,${big ? 0.85 : 0.6})`;
        g.lineWidth = big ? 2 : 1.2;
        g.stroke();
      }
    }
    const active = v.stacks.find((s) => s.id === v.active);
    if (active) {
      const p = this.lc(active.hex);
      this.hexPath(g, p.x, p.y, r - 1);
      g.fillStyle = `rgba(224,184,98,${0.18 + 0.12 * pulse})`;
      g.fill();
      // Her own stack tapped (owner, 2026-10-15): its choice is open — a bright rim.
      if (this.selfPick && live) {
        g.strokeStyle = `rgba(255,236,190,${0.75 + 0.25 * pulse})`;
        g.lineWidth = big ? 4 : 3;
        g.stroke();
      }
      // The turn's clock round the stack whose turn it is (owner, 2026-10-15: «Выбор на действие 20 секунд»): a ring
      // running down with the turn — hers, an ally's or the other captain's (not the sea's mind, not an auto-battle) —
      // red and beating in its last TAC_WARN seconds.
      const tc = this.turnClock(v);
      if (tc.clocked) {
        const k = Math.max(0, Math.min(1, tc.left / tc.whole));
        const low = tc.left <= TAC_WARN;
        const rr = r * 0.96;
        g.save();
        g.lineCap = 'round';
        g.lineWidth = Math.max(2.5, w * (big ? 0.085 : 0.065));
        g.strokeStyle = 'rgba(8,6,4,0.5)';
        g.beginPath();
        g.arc(p.x, p.y, rr, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = low ? `rgba(236,78,58,${0.7 + 0.3 * pulse})` : active.side === v.you ? 'rgba(240,206,120,0.95)' : 'rgba(222,96,74,0.9)';
        g.beginPath();
        g.arc(p.x, p.y, rr, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    // Whom the active stack may strike or fire on: the hex washed red and ringed, the crosshair for a shot; a foe
    // that will strike back (it has its answer left this round) wears an orange curl at its corner; the foe tapped once
    // (with «a second tap to be sure») a bright ring.
    if (live) {
      const aimOwn = this.targetKind() === 'own';
      const skAim = this.targeting === 'skill' ? v.skillAim ?? [] : null;
      const skHex = this.skillHexAim(v);
      // Owner, 2026-10-18: a leap's or a summons' hexes, washed in the ability's light.
      if (skAim && skHex) for (const h of skAim) {
        const p = this.lc(h);
        this.hexPath(g, p.x, p.y, r - 1);
        g.fillStyle = this.castOn === h ? `rgba(200,150,255,${0.35 + 0.2 * pulse})` : `rgba(170,120,240,${0.12 + 0.1 * pulse})`;
        g.fill();
        g.strokeStyle = `rgba(200,160,255,${0.5 + 0.4 * pulse})`;
        g.lineWidth = this.castOn === h ? 3 : 1.5;
        g.stroke();
      }
      for (const s of v.stacks) {
        const shoot = v.shoot.includes(s.id), melee = v.melee.includes(s.id);
        const aimed = skAim ? !skHex && skAim.includes(s.id) : !!this.targeting && (aimOwn ? s.side === v.you : s.side !== v.you);
        if (!shoot && !melee && !aimed) continue;
        const p = this.lc(s.hex);
        this.hexPath(g, p.x, p.y, r - 1);
        if (!this.targeting) {
          g.fillStyle = `rgba(215,60,40,${0.14 + 0.12 * pulse})`;
          g.fill();
        }
        const armed = this.foeArmed === s.id || this.castOn === s.id;
        g.strokeStyle = armed ? `rgba(255,236,190,${0.75 + 0.25 * pulse})` : this.targeting ? `rgba(240,160,60,${0.6 + 0.4 * pulse})` : `rgba(235,75,55,${0.65 + 0.35 * pulse})`;
        g.lineWidth = armed ? 4 : big ? 3.5 : 2.5;
        g.stroke();
        if (shoot || this.targeting) {
          g.lineWidth = big ? 2 : 1.5;
          g.beginPath();
          g.arc(p.x, p.y, w * 0.5, 0, Math.PI * 2);
          for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            g.moveTo(p.x + Math.cos(a) * w * 0.4, p.y + Math.sin(a) * w * 0.4);
            g.lineTo(p.x + Math.cos(a) * w * 0.6, p.y + Math.sin(a) * w * 0.6);
          }
          g.stroke();
        }
        if (melee && !shoot && !this.targeting && s.ret) this.retMark(g, p.x + w * 0.36, p.y - r * 0.62, Math.max(5, w * 0.16), pulse);
      }
    }
    // A walk being played (owner, 2026-10-08: who moved, seen): its way ahead traced in the walker's colour, hex by hex,
    // to the hex it is bound for.
    for (const [id, p] of this.pos) {
      if (p.dur <= 0 || t >= p.t0 + p.dur || p.path.length < 2) continue;
      const s = v.stacks.find((x) => x.id === id) ?? this.fallen.get(id)?.s;
      if (!s) continue;
      const k = Math.max(0, Math.min(1, (t - p.t0) / p.dur));
      const pts = p.path.map((h) => this.lc(h));
      const from = Math.min(pts.length - 1, Math.floor(stepEase(k, p.fly ? 1 : p.path.length - 1) * (pts.length - 1)));
      const rgb = s.side === v.you ? '127,176,208' : '210,71,58';
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = `rgba(${rgb},0.55)`;
      g.lineWidth = Math.max(2, w * 0.05);
      g.setLineDash([w * 0.12, w * 0.1]);
      g.beginPath();
      g.moveTo(pts[from].x, pts[from].y);
      for (const q of pts.slice(from + 1)) g.lineTo(q.x, q.y);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = `rgba(${rgb},0.6)`;
      for (const q of pts.slice(from + 1, -1)) {
        g.beginPath();
        g.arc(q.x, q.y, Math.max(2, w * 0.07), 0, Math.PI * 2);
        g.fill();
      }
      const z = pts[pts.length - 1];
      this.hexPath(g, z.x, z.y, r - 2);
      g.strokeStyle = `rgba(${rgb},0.85)`;
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    }
    // The walk it would take, hex by hex (a flier's glide, an arc over the field), on the deck under the figures.
    {
      const aim = this.aim(v);
      if (aim !== null && active && !this.walkingAt(v, t)) this.walkMark(g, v, active, aim, r, pulse);
    }
    // The foe under the pointer (owner, 2026-10-08): the hex she would strike it from, ringed — amber when the blow
    // comes into its side or from behind — and a blade's line from there into it.
    const pvNow = live ? this.pvOf(v) : null;
    if (pvNow && !pvNow.shot && pvNow.from !== undefined) {
      const tgt = v.stacks.find((x) => x.id === pvNow.t);
      const p = this.lc(pvNow.from);
      const col = pvNow.fl ? `rgba(255,181,74,${0.75 + 0.25 * pulse})` : `rgba(240,255,248,${0.6 + 0.3 * pulse})`;
      this.hexPath(g, p.x, p.y, r - 2.5);
      g.fillStyle = pvNow.fl ? 'rgba(255,170,60,0.22)' : 'rgba(240,255,248,0.14)';
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = big ? 3.5 : 2.5;
      g.stroke();
      if (tgt) {
        const q = this.lc(tgt.hex);
        const ux = q.x - p.x, uy = q.y - p.y, len = Math.hypot(ux, uy) || 1;
        const ax = p.x + (ux / len) * w * 0.3, ay = p.y + (uy / len) * w * 0.3, bx = q.x - (ux / len) * w * 0.28, by = q.y - (uy / len) * w * 0.28;
        g.strokeStyle = col;
        g.lineWidth = Math.max(2, w * 0.06);
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
        const hw = w * 0.13;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(bx + (ux / len) * hw, by + (uy / len) * hw);
        g.lineTo(bx - (uy / len) * hw * 0.8, by + (ux / len) * hw * 0.8);
        g.lineTo(bx + (uy / len) * hw * 0.8, by - (ux / len) * hw * 0.8);
        g.closePath();
        g.fill();
      }
    }
    this.camTf(g);
    // The stacks, the active one ringed in gold; the figures back to front, so the nearer stands before the farther.
    // While blows are being played each shows the count it had till they land; the fallen stand till then (owner,
    // 2026-10-08: how many died, seen as it happens).
    const shown: TacStackView[] = v.stacks.map((s) => {
      const n = this.countNow(s, t);
      return n === s.count ? s : { ...s, count: n };
    });
    // docs/25 items 5, 6: the fallen sink and fall (over the rail into the water at the deck's edge), not just fade.
    const fading: { id: number; k: number }[] = [];
    for (const [id, f] of this.fallen) {
      const dur = this.fallMs(f, v);
      if (t > f.at + dur) this.fallen.delete(id);
      else if (t >= f.at) fading.push({ id, k: (t - f.at) / dur });
      else shown.push({ ...f.s, count: Math.max(1, this.countNow(f.s, t)) });
    }
    const placed: { s?: TacStackView; prop?: string; i?: number; flag?: 0 | 1; p: { x: number; y: number; lift?: number; walking?: boolean; dx?: number; step?: number } }[] = shown.map((s) => ({ s, p: this.standAt(s, t) }));
    if (v.flag) for (const x of [0, 1] as const) placed.push({ flag: x, p: this.center(v.flag.hex[x]) });
    const tidal=habitat(v.land?.lair);
    const walking = placed.some((x) => x.p.walking);
    for (let i = 0; i < v.cells.length; i++) {
      const prop = tidal && (v.cells[i]==='R'||v.cells[i]==='P')?tidalProp(tidal,v.cells[i]):propAtHex(v, i, v.land?.type ?? v.siege?.type ?? (v.arena ? 'arena' : ''));
      if (prop) placed.push({ prop, i, p: this.center(i) });
    }
    // Owner, 2026-10-18: a deck's clutter on its open hexes (a coil of rope, a bucket, a grate), under everyone — a stack
    // stands on it; gone where a hole or a fire took the hex.
    if (!v.land && !v.siege && !v.arena) for (const [h, id] of propsOf(v)) {
      if (v.cells[h] !== '.' || !sprite(id)) continue;
      const c = this.center(h);
      this.prop(g, id, c.x, c.y, w, hexX(h) > 5, -1, null, t, now, DECOR_SIZE);
    }
    // In one row the bigger first: a giant stands no nearer than the man beside it, so it must not cover him.
    const bulk = (x: (typeof placed)[number]): number => (x.s ? figureSize(x.s) : 1);
    placed.sort((a, b) => a.p.y - b.p.y || bulk(b) - bulk(a) || a.p.x - b.p.x);
    this.plates = [];
    for (const x of placed) {
      if (x.s) {
        this.liftNow = x.p.lift ?? 0;
        this.walkDx = x.p.walking ? x.p.dx ?? 0 : 0;
        this.token(g, x.s, x.p.x, x.p.y, w, x.s.id === v.active && !x.p.walking && live, pulse, v);
        if (!x.p.walking && this.covered(v).has(x.s.id)) {
          const s0 = x.s, px = x.p.x, py = x.p.y;
          const mark = () => this.coverMark(g, s0, px, py, w, v);
          if (this.plates) this.plates.push(mark);
          else mark();
        }
        this.liftNow = 0;
        this.walkDx = 0;
        this.drawn.figures.set(x.s.id, (this.drawn.figures.get(x.s.id) ?? 0) + 1);
        if (x.p.walking) {
          this.drawn.walking.push(x.s.id);
          this.footfall(x.s, x.p, t, w);
        } else this.steps.delete(x.s.id);
      } else if (x.flag !== undefined) this.flagPole(g, x.p.x, x.p.y, w, x.flag === v.you, v.flag!.held[1 - x.flag], v.flag!.need, t, this.struck(x.flag, now));
      else this.prop(g, x.prop!, x.p.x, x.p.y, w, hexX(x.i!) > 5, x.i!, v, t, now);
    }
    // The fallen falling where they fell (before the plates: a plate flies apart as its stack falls).
    for (const f of fading) this.dying(g, f.id, f.k, v, t, w);
    for (const f of this.plates) f();
    this.plates = null;
    // A ghost of the stack where it would step (owner, 2026-10-05: «фигурка не имеет прозрачности … она как бы
    // задваивается»): dim and whole, drawn on its own layer, without its number; none while a stack walks.
    const aim = this.aim(v);
    if (aim !== null && active && !walking) this.ghost(g, active, aim, v, this.preview !== null ? 0.55 : 0.32);
    // docs/25 §3: the night over the field (item 16), then what gives light over it — the lanterns, the muzzles' and
    // the blasts' flashes (item 9) — the particles (sparks, embers, drops, smoke), the opening's first over (item 11).
    this.plainTf(g);
    if (this.sk.night > 0.05) nightSky(g, this.sk, cw, ch, !this.phone || this.sk.night > 0.6);
    this.camTf(g);
    g.globalCompositeOperation = 'lighter';
    for (const p of this.lamps) blob(g, '255,170,80', p.x, p.y + w * 0.1, w * (0.6 + 1.1 * this.sk.night), 0.12 + 0.45 * this.sk.night, 0.25);
    this.lights = this.lights.filter((l) => t - l.t0 < l.dur);
    for (const l of this.lights) {
      const k = (t - l.t0) / l.dur;
      if (k >= 0) blob(g, l.rgb, l.x, l.y, l.r * (0.8 + 0.3 * k), l.a * (1 - k) ** 1.5, 0.2);
    }
    g.globalCompositeOperation = 'source-over';
    this.lamps = [];
    this.parts.step(t);
    this.parts.draw(g, t);
    // What a turn or a blow carried beyond its harm (owner, 2026-10-15), over the stacks.
    this.procs = this.procs.filter((p) => t - p.t0 < p.dur);
    for (const p of this.procs) drawProc(g, p, t, w, this.mo.still);
    // Owner, 2026-10-18: the creatures' abilities and the magic shots.
    this.skfx = this.skfx.filter((f) => t - f.t0 < f.dur);
    for (const f of this.skfx) drawSkFx(g, f, t, w, this.mo.still);
    this.magic = this.magic.filter((m) => t - m.t0 < m.dur + 420);
    for (const m of this.magic) {
      const k = (t - m.t0) / m.dur;
      if (k < 0) continue;
      if (k < 1) drawMagicShot(g, m.kind, { x: m.x0, y: m.y0 }, { x: m.x1, y: m.y1 }, k, w, t, m.seed);
      else drawMagicHit(g, m.kind, { x: m.x1, y: m.y1 }, (t - m.t0 - m.dur) / 420, w, m.seed);
    }
    if (ik >= 0) this.introJump(g, v, ik, w);
    // The paths' moves (docs/18): their light over the field.
    this.pathFx = this.pathFx.filter((f) => t - f.t0 < (f.ult ? PATH_FX_MS.ult : PATH_FX_MS.innate));
    for (const f of this.pathFx) this.drawPathFx(g, f, t, w);
    // Shots and throws in flight, turned along their path, each with its trail (item 8).
    this.missiles = this.missiles.filter((m) => t - m.t0 < m.dur);
    for (const m of this.missiles) {
      const k = (t - m.t0) / m.dur;
      if (k < 0) continue;
      const img = sprite(m.id)!.img;
      const x = m.x0 + (m.x1 - m.x0) * k, y = m.y0 + (m.y1 - m.y0) * k - m.arc * 4 * k * (1 - k);
      const dy = m.y1 - m.y0 - m.arc * 4 * (1 - 2 * k);
      trail(g, m.id, k, (q) => ({ x: m.x0 + (m.x1 - m.x0) * q, y: m.y0 + (m.y1 - m.y0) * q - m.arc * 4 * q * (1 - q) }), { x: m.x0, y: m.y0 }, w, t, this.phone ? 3 : 6);
      const L = w * (m.id === 'part.ms_harpoon' || m.id === 'part.ms_spear' || m.id === 'part.ms_rocket' ? 0.9 : 0.45);
      const H = (L * img.naturalHeight) / img.naturalWidth;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(dy, m.x1 - m.x0));
      g.drawImage(img, -L / 2, -H / 2, L, H);
      g.restore();
    }
    // Bursts of powder, splinters and smoke: the painted four-frame effects where there are, added as light.
    this.bursts = this.bursts.filter((b) => t - b.t0 < 700);
    for (const b of this.bursts) {
      const k = (t - b.t0) / 700;
      if (k < 0) continue;
      const fx = FX_OF[b.id] ?? (b.id.startsWith('fx.') ? b.id : null);
      const frame = fx ? sprite(`${fx}_${Math.min(3, Math.floor(k * 4))}`) : null;
      if (frame) {
        const s = b.size * 1.35;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
        g.drawImage(frame.img, b.x - s / 2, b.y - s / 2, s, s);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
        continue;
      }
      const sp = sprite(b.id);
      g.globalAlpha = Math.max(0, 1 - k);
      const s = b.size * (0.7 + k * 0.5);
      if (sp) g.drawImage(sp.img, b.x - s / 2, b.y - s / 2, s, s);
      else {
        g.fillStyle = b.id === 'part.explosion' ? '#f0a040' : 'rgba(200,200,200,0.6)';
        g.beginPath();
        g.arc(b.x, b.y, s / 2, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    // The powder smoke hanging over the fight, the fog in banks, the rain, a storm's lightning (items 16, 20), the
    // ultimate's film frame (item 12): over the whole screen, not with the camera.
    this.plainTf(g);
    if (this.haze > (this.lv.fine ? 0.05 : 0.1)) fogBanks(g, this.sk, t, cw, ch, 1, this.haze, false);
    if (this.sk.fog > 0.02) fogBanks(g, this.sk, t, cw, ch, this.lv.fine ? 3 : 2);
    if (this.sk.rain) rainFall(g, this.sk, t, cw, ch, this.lv.rain);
    if (this.sk.storm) this.storm(g, t, cw, ch, w);
    if (this.lv.parallax && !this.mo.still && ship) rigging(g, t, cw, ch, this.roll[0] - this.roll[1], (this.roll[0] + this.roll[1]) / 2);
    for (const f of this.pathFx) if (f.ult) this.ultSky(g, v, f, t, w);
    // The captains at their corners, under the names of what they did — each gathering herself before an order.
    this.heroFx = this.heroFx.filter((h) => t - h.t0 < h.dur);
    for (const h of this.heroFx) this.drawHero(g, v, h, t, w, cw, ch);
    this.charges = this.charges.filter((h) => t - h.t0 < 420);
    for (const h of this.charges) this.charge(g, h, t, w, cw, ch);
    this.camTf(g);
    // The numbers over the stacks.
    this.floats = this.floats.filter((f) => t - f.t0 < (f.big ? 1600 : 1200));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const f of this.floats) {
      const k = (t - f.t0) / (f.big ? 1600 : 1200);
      if (k < 0) continue; // a blow's number waits for the walk that brings it
      g.globalAlpha = Math.max(0, 1 - k * k);
      g.font = `700 ${Math.round((f.big ? Math.max(15, w * 0.55) : Math.max(11, w * 0.36)) * (f.size ?? 1))}px ${f.big ? 'Cormorant Garamond, Georgia, serif' : 'Inter, system-ui, sans-serif'}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      const y = f.y - k * w * 0.6;
      // Kept on the board: a name over a stack at the rail does not run off it (docs/18).
      const half = g.measureText(f.text).width / 2 + 4;
      const x = Math.max(half, Math.min(cw - half, f.x));
      g.strokeText(f.text, x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, x, y);
      g.globalAlpha = 1;
    }
    // The knocks done let go.
    this.shake.prune(now);
    // The preview beside the foe aimed at (owner, 2026-10-08), and the choice beside what was tapped (2026-10-15).
    this.tipDom(v);
    this.pickDom(v);
  }

  /** A path's move drawn over the field (docs/18 items 1 and 5), procedurally: its colour washing over the decks, and
   *  each path its own figure — the corsair's powder flashes, the smuggler's fog banks, the Reaver's red slashes, the
   *  navigator's wind spirals, the Drowned's rising bubbles, the Admiral's golden line. The ultimate fills the board. */
  private drawPathFx(g: CanvasRenderingContext2D, f: PathFx, t: number, w: number): void {
    const dur = f.ult ? PATH_FX_MS.ult : PATH_FX_MS.innate;
    const k = Math.max(0, Math.min(1, (t - f.t0) / dur));
    const fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
    const [r, gg, b] = PATH_RGB[f.path];
    const rgba = (a: number) => `rgba(${r},${gg},${b},${Math.max(0, a).toFixed(3)})`;
    const { cw, ch } = this.size;
    const cx = cw / 2, cy = ch / 2;
    g.save();
    if (f.ult) {
      // The whole board: a wash of the path's colour, a ring rolling outward, a second after it.
      const R = Math.hypot(cw, ch) / 2;
      const wash = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      wash.addColorStop(0, rgba(0.28 * fade));
      wash.addColorStop(1, rgba(0.05 * fade));
      g.fillStyle = wash;
      g.fillRect(0, 0, cw, ch);
      for (const d of [0, 0.25]) {
        const kk = Math.max(0, k - d);
        g.strokeStyle = rgba(0.7 * fade * (1 - kk));
        g.lineWidth = Math.max(2, w * 0.18 * (1 - kk));
        g.beginPath();
        g.arc(cx, cy, R * kk, 0, Math.PI * 2);
        g.stroke();
      }
    }
    const spots = f.at.length ? f.at : [{ x: cx, y: cy }];
    const size = w * (f.ult ? 1.5 : 1.1);
    spots.forEach((p, i) => {
      const ph = k * Math.PI * 2 + i * 1.7;
      if (f.path === 'corsair') {
        // Powder flashes: a star of light at each stack, flickering.
        const fl = 0.5 + 0.5 * Math.sin(ph * 6);
        const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * (0.6 + 0.3 * fl));
        gl.addColorStop(0, `rgba(255,240,200,${(0.9 * fade).toFixed(3)})`);
        gl.addColorStop(0.4, rgba(0.6 * fade));
        gl.addColorStop(1, rgba(0));
        g.fillStyle = gl;
        g.beginPath();
        g.arc(p.x, p.y, size, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = `rgba(255,230,170,${(0.8 * fade).toFixed(3)})`;
        g.lineWidth = 1.5;
        for (let a = 0; a < 8; a++) {
          const an = a * (Math.PI / 4) + ph;
          g.beginPath();
          g.moveTo(p.x + Math.cos(an) * size * 0.25, p.y + Math.sin(an) * size * 0.25);
          g.lineTo(p.x + Math.cos(an) * size * (0.7 + 0.3 * fl), p.y + Math.sin(an) * size * (0.7 + 0.3 * fl));
          g.stroke();
        }
      } else if (f.path === 'smuggler') {
        // Fog banks drifting over them.
        for (let j = 0; j < 4; j++) {
          const dx = Math.sin(ph + j) * size * 0.5 + (k - 0.5) * size * 0.8;
          const fg = g.createRadialGradient(p.x + dx, p.y + (j - 1.5) * size * 0.2, 0, p.x + dx, p.y, size * 0.9);
          fg.addColorStop(0, rgba(0.5 * fade));
          fg.addColorStop(1, rgba(0));
          g.fillStyle = fg;
          g.beginPath();
          g.arc(p.x + dx, p.y + (j - 1.5) * size * 0.2, size * 0.9, 0, Math.PI * 2);
          g.fill();
        }
      } else if (f.path === 'reaver') {
        // Red slashes crossing each stack.
        g.strokeStyle = rgba(0.9 * fade);
        g.lineCap = 'round';
        for (let j = 0; j < 3; j++) {
          const kk = Math.min(1, k * 3 - j * 0.3);
          if (kk <= 0) continue;
          const an = -0.8 + j * 0.8;
          g.lineWidth = Math.max(2, w * 0.1);
          g.beginPath();
          g.moveTo(p.x - Math.cos(an) * size * 0.7, p.y - Math.sin(an) * size * 0.7);
          g.lineTo(p.x - Math.cos(an) * size * 0.7 + Math.cos(an) * size * 1.4 * kk, p.y - Math.sin(an) * size * 0.7 + Math.sin(an) * size * 1.4 * kk);
          g.stroke();
        }
      } else if (f.path === 'navigator') {
        // Wind spirals turning round them.
        g.strokeStyle = rgba(0.8 * fade);
        g.lineWidth = 1.6;
        for (let j = 0; j < 3; j++) {
          g.beginPath();
          for (let q = 0; q <= 24; q++) {
            const a = ph * 2 + j * 2.1 + q * 0.26;
            const rr = size * (0.2 + q / 30);
            const xx = p.x + Math.cos(a) * rr, yy = p.y + Math.sin(a) * rr * 0.7;
            if (q) g.lineTo(xx, yy);
            else g.moveTo(xx, yy);
          }
          g.stroke();
        }
      } else if (f.path === 'drowned') {
        // The deep rising: bubbles and a cold glow.
        const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
        gl.addColorStop(0, rgba(0.45 * fade));
        gl.addColorStop(1, rgba(0));
        g.fillStyle = gl;
        g.beginPath();
        g.arc(p.x, p.y, size, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = `rgba(200,255,240,${(0.8 * fade).toFixed(3)})`;
        g.lineWidth = 1.2;
        for (let j = 0; j < 6; j++) {
          const bx = p.x + Math.sin(j * 2.3 + i) * size * 0.6;
          const by = p.y + size * 0.6 - ((k * 1.6 + j * 0.17) % 1) * size * 1.4;
          g.beginPath();
          g.arc(bx, by, Math.max(1.5, w * 0.05 * (1 + (j % 3))), 0, Math.PI * 2);
          g.stroke();
        }
      } else {
        // The Admiral's line: a golden bar drawn through them, and a flare where it passes.
        const gl = g.createLinearGradient(p.x - size, p.y, p.x + size, p.y);
        gl.addColorStop(0, rgba(0));
        gl.addColorStop(Math.max(0.01, Math.min(0.99, k)), rgba(0.95 * fade));
        gl.addColorStop(1, rgba(0));
        g.fillStyle = gl;
        g.fillRect(p.x - size, p.y - w * 0.08, size * 2, w * 0.16);
        g.strokeStyle = rgba(0.6 * fade);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, w * 0.48 + 3 * Math.sin(ph * 3), 0, Math.PI * 2);
        g.stroke();
      }
    });
    g.restore();
  }

  /** A captain steps in at her corner as she gives an order (one at a time a side: a second order restarts her). */
  private heroStep(side: number | undefined, t: number, path?: string): void {
    if (side === undefined) return;
    this.heroFx = this.heroFx.filter((h) => h.side !== side);
    this.heroFx.push({ side, t0: t, dur: 1400, ...(path ? { path } : {}) });
  }

  /** Her captain's figure (unit.hero_<path>, four poses like the stacks'): slid in from her edge of the field at its
   *  foot, the order given in the blow's pose, then gone; the right side's mirrored to face the left. */
  private drawHero(g: CanvasRenderingContext2D, v: TacView, h: { side: number; t0: number; dur: number; path?: string }, t: number, w: number, cw: number, ch: number): void {
    const hv = v.heroes[h.side];
    const id = `unit.hero_${h.path ?? hv?.captain ?? hv?.path ?? ''}`;
    const base = sprite(id)?.img;
    if (!base || t < h.t0) return;
    const k = (t - h.t0) / h.dur;
    const frame = k > 0.2 && k < 0.72 && sprite(`${id}_atk`) ? `${id}_atk` : k >= 0.72 && sprite(`${id}_b`) ? `${id}_b` : id;
    const img = sprite(frame)!.img;
    const sc = Math.min(ch * 0.4, w * 2.7) / base.naturalHeight;
    // Her poses at one height (owner, 2026-10-21): the fitted frame's box from her idle box's left foot.
    const fit = frame === id ? null : poseFit(id, frame, base, img, sc);
    const W = fit ? fit.W : img.naturalWidth * sc, H = fit ? fit.H : img.naturalHeight * sc;
    const fade = Math.max(0, Math.min(1, k / 0.14, (1 - k) / 0.2));
    const left = h.side === 0;
    const x = left ? w * 0.15 - (1 - Math.min(1, k / 0.14)) * w : cw - w * 0.15 + (1 - Math.min(1, k / 0.14)) * w;
    const y = ch - w * 0.12;
    g.save();
    g.globalAlpha = fade;
    // A shade behind her, so she reads against the deck.
    const cx = x + (left ? 1 : -1) * base.naturalWidth * sc * 0.5;
    const glow = g.createRadialGradient(cx, y - H * 0.45, 0, cx, y - H * 0.45, H * 0.7);
    glow.addColorStop(0, 'rgba(0,0,0,0.5)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(cx - H * 0.7, y - H * 1.15, H * 1.4, H * 1.4);
    g.translate(x, y);
    if (!left) g.scale(-1, 1);
    // poseFit's box is from the idle's foot anchor; here the idle's box starts at her edge (x = 0).
    if (fit) g.drawImage(img, fit.x + base.naturalWidth * sc * footX(id, base), fit.y, W, H);
    else g.drawImage(img, 0, -H, W, H);
    g.restore();
  }

  /** A painted prop standing on its hex: its foot at the hex's foot, a shadow under it; the right deck's mirrored. */
  private prop(g: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, flip: boolean, i = -1, v: TacView | null = null, t = 0, now = 0, box?: readonly [number, number]): void {
    const img = sprite(id)!.img;
    const [bw, bh] = box ?? PROP_BOX[id] ?? PROP_SIZE[id.slice(5)] ?? [1.1, 1.2];
    const k = Math.min((bw * w) / img.naturalWidth, (bh * w) / img.naturalHeight);
    const W = img.naturalWidth * k, H = img.naturalHeight * k;
    const fy = y + (w / SQ3) * 0.45;
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(x, fy, Math.min(W * 0.5, w * 0.45), w * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x, fy);
    if (flip) g.scale(-1, 1);
    g.drawImage(img, -W * footX(id, img), -H, W, H);
    g.restore();
    // docs/25 items 3, 14, 20: a ship's mast flies her colours at its head (streaming down the wind; struck at the
    // end), and a lantern hangs on it, swinging as the deck rolls (lit by night).
    if (id === 'prop.bt_mast' && v && i >= 0 && !v.land && !v.siege && !v.arena) {
      const side = (hexX(i) > 5 ? 1 : 0) as 0 | 1;
      const st = this.struck(side, now);
      const still = this.mo.still;
      pennant(g, x, fy - H * 0.96, w, st.white ? '236,230,216' : MAST_RGB[side === v.you ? 0 : 1], t, still ? 0 : 1, st.down, H * 0.55, this.sk.wx >= 0 ? 1 : -1);
      const hx = x + (flip ? -1 : 1) * w * 0.14, hy = fy - H * 0.46;
      const a = still ? 0 : swing(t, side, i);
      lantern(g, hx, hy, w, a, this.sk.night);
      this.lamps.push({ x: hx + Math.sin(a) * w * 0.28, y: hy + Math.cos(a) * w * 0.28 });
    }
  }

  /** A stack as in Heroes: its kind's full figure standing on the hex, facing the other side, a ring of its side's
   *  colour at its feet, its number on a plate at the hex's foot; it breathes, lunges at whom it strikes, flinches when
   *  struck. The marks the paths' moves lay on it keep to the ring and the plate. */
  private figure(g: CanvasRenderingContext2D, s: TacStackView, id: string, x: number, y: number, w: number, on: boolean, pulse: number, v: TacView): void {
    const base = sprite(id)!.img;
    // The field's clock (docs/25 item 1: held through a hit-stop).
    const t = this.ft || performance.now();
    const col = s.side === v.you ? YOU : FOE;
    const r = w / SQ3;
    const fy = y + r * 0.42; // the feet
    const rx = w * 0.4, ry = w * 0.15;
    // The blow being played.
    let ox = 0, oy = 0, flash = 0;
    // Its painted frames where it has them (four poses: idle, a breath, the blow, the flinch): the blow and the flinch
    // while they play, otherwise the idle pose with a breath now and then.
    let frame = id;
    const breath = (t + s.id * 977) % 3200;
    if (breath > 2500 && sprite(`${id}_b`)) frame = `${id}_b`;
    const a = this.actNow(s.id, t);
    const calm = this.calm();
    if (a) {
      if (a.k === 'atk') {
        // The lunge (owner, 2026-10-08: a clear blow): a wind-up drawn back, the strike at full stretch as the blow
        // lands, then the step back to its hex.
        let f: number;
        if (t < a.hit) {
          const k = (t - a.t0) / Math.max(1, a.hit - a.t0);
          f = k < 0.4 ? -0.16 * Math.sin((k / 0.4) * (Math.PI / 2)) : -0.16 + 1.16 * (1 - (1 - (k - 0.4) / 0.6) ** 3);
        } else f = 1 - easeOut((t - a.hit) / 300);
        if (t >= a.t0 + (a.hit - a.t0) * 0.4 && sprite(`${id}_atk`)) frame = `${id}_atk`;
        if (!calm) {
          ox = a.dx * w * 0.4 * f;
          oy = a.dy * w * 0.4 * f;
        }
      } else if (a.k === 'shot') {
        const k = (t - a.t0) / 420;
        if (sprite(`${id}_atk`)) frame = `${id}_atk`;
        const bell = calm || k < 0.1 ? 0 : Math.sin(Math.PI * Math.min(1, (k - 0.1) / 0.6));
        ox = -a.dx * w * 0.09 * bell;
        oy = -a.dy * w * 0.09 * bell;
      } else {
        // Struck: a flash as it lands, and a flinch.
        const k = (t - a.t0) / 480;
        if (sprite(`${id}_hit`)) frame = `${id}_hit`;
        if (!calm) ox = a.dx * w * 0.08 * Math.sin(k * Math.PI * 5) * (1 - k);
        flash = k < 0.45 ? 1 - k / 0.45 : 0;
      }
    }
    // docs/25 item 14: alive while it stands — its weight shifting, its arms swaying, an officer's gesture now and then;
    // item 20: the winners' arms up at the end, a jump or two.
    let tilt = 0, hop = 0;
    const fin = this.finale, real = performance.now();
    if (!a && !this.walkDx) {
      if (!this.mo.still) {
        const ph = s.id * 1.7;
        ox += w * 0.012 * Math.sin(t / 2300 + ph);
        tilt = 0.014 * Math.sin(t / 1700 + ph);
        if ((s.kind === 'officer' || s.officer) && (t + s.id * 1531) % 6500 < 420 && sprite(`${id}_atk`)) frame = `${id}_atk`;
      }
      if (fin && s.side === fin.winner && real > fin.t0 && real < fin.t0 + 2600 + (s.id % 4) * 150) {
        const kk = (real - fin.t0 - (s.id % 4) * 150) / 650;
        if (kk > 0) {
          if (sprite(`${id}_atk`)) frame = `${id}_atk`;
          if (!this.mo.still) hop = Math.abs(Math.sin(Math.PI * kk)) * w * 0.12;
        }
      }
    }
    // Its height off the deck: a flier's, a leap's (item 19: the shadow under it smaller and fainter the higher it is).
    const lift = (s.sp.includes('flying') ? w * 0.28 * (1 + 0.15 * Math.sin(t / 300 + s.id)) : 0) + this.liftNow + hop;
    const shade = 1 / (1 + lift / (w * 0.7));
    this.tidalFoot(g,s,x,fy,w,v);
    // The ground under it: a shadow, the side's ring, the gold of the one whose turn it is.
    g.fillStyle = `rgba(0,0,0,${(0.42 * (0.4 + 0.6 * shade)).toFixed(3)})`;
    g.beginPath();
    g.ellipse(x + ox * 0.4, fy + oy * 0.4, rx * shade, ry * shade, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = col;
    g.globalAlpha = 0.85;
    g.lineWidth = Math.max(1.5, w * 0.045);
    g.beginPath();
    g.ellipse(x, fy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    // docs/25 item 64: a group's stack wears her captain's colour round the side's ring.
    if (this.grouped(v, s.side)) {
      g.strokeStyle = capCol(v, s.side, s.own ?? 0);
      g.lineWidth = Math.max(2, w * 0.06);
      g.beginPath();
      g.ellipse(x, fy, rx + 3, ry + 2, 0, 0, Math.PI * 2);
      g.stroke();
    }
    if (on) {
      g.strokeStyle = `rgba(240,200,110,${0.55 + 0.45 * pulse})`;
      g.lineWidth = Math.max(2.5, w * 0.07);
      g.beginPath();
      g.ellipse(x, fy, rx + 4, ry + 2.5, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // The way it faces (owner, 2026-10-08: blows into its side or from behind land harder): a point of its side's
    // colour on the ring, toward its front.
    if (!this.walkDx) {
      const f = this.faceVec(s);
      const ex = x + f.x * rx, ey = fy + f.y * ry;
      const nx = f.x * ry, ny = f.y * rx, nl = Math.hypot(nx, ny) || 1;
      const ux = nx / nl, uy = ny / nl, len = Math.max(5, w * 0.14), half = Math.max(3.5, w * 0.1);
      g.fillStyle = col;
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ex + ux * len, ey + uy * len);
      g.lineTo(ex - uy * half, ey + ux * half);
      g.lineTo(ex + uy * half, ey - ux * half);
      g.closePath();
      g.fill();
      g.stroke();
    }
    if (s.again) {
      g.strokeStyle = `rgba(120,200,255,${0.6 + 0.4 * pulse})`;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.ellipse(x, fy, rx + 8, ry + 5, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    if (s.braced) {
      g.strokeStyle = '#c9a45a';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(x, fy, rx + 2, ry + 1.5, 0, Math.PI * 0.1, Math.PI * 0.9);
      g.stroke();
    }
    // The figure: its own size, facing the other side (the painting faces right), breathing.
    const size = figureSize(s);
    // One scale for all its frames, from the idle pose; each frame stands on its own feet; no wider than two hexes.
    const k = Math.min((size * w) / base.naturalHeight, (Math.min(size * 1.25, 2) * w) / base.naturalWidth);
    const img = sprite(frame)?.img ?? base;
    const breathe = frame === id ? 1 + 0.012 * Math.sin(t / 620 + s.id * 1.7) : 1;
    // Owner, 2026-10-21: the blow's figure as tall as the figure itself — each frame at its fitted scale and place
    // (shared/src/data/framefit.ts, tools/art/frame_fit.py); a frame with no fit as before: its own feet, centred.
    const fit = frame === id ? null : poseFit(id, frame, base, img, k);
    const H = fit ? fit.H : img.naturalHeight * k * breathe, W = fit ? fit.W : img.naturalWidth * k;
    // It faces the way it last went (owner, 2026-10-08), walking the way it walks; the painting faces right.
    const flip = this.walkDx ? this.walkDx < 0 : this.facesLeft(s);
    const fx = fit ? -fit.x / W : footX(frame, img);
    g.save();
    g.translate(x + ox, fy + oy - lift);
    if (tilt) g.rotate(tilt);
    if (flip) g.scale(-1, 1);
    const tint = standTint(s, id);
    if (s.blind) g.filter = 'grayscale(0.7) brightness(0.8)';
    else if (flash) g.filter = `${tint ?? ''} brightness(${(1 + flash * 1.6).toFixed(2)}) sepia(${(flash * 0.7).toFixed(2)}) saturate(${(1 + flash * 2).toFixed(2)}) hue-rotate(-25deg)`.trim();
    else if (tint) g.filter = tint;
    g.drawImage(img, -W * fx, fit ? fit.y : -H, W, H);
    g.filter = 'none';
    // For the QA kit (frameStats): the figure's drawn box on the page's canvas, in CSS px.
    {
      const m = g.getTransform(), k = this.size.dpr, y0 = fit ? fit.y : -H;
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [px, py] of [[-W * fx, y0], [W - W * fx, y0], [-W * fx, y0 + H], [W - W * fx, y0 + H]]) {
        const X = (m.a * px + m.c * py + m.e) / k, Y = (m.b * px + m.d * py + m.f) / k;
        a = Math.min(a, X); b = Math.min(b, Y); c = Math.max(c, X); d = Math.max(d, Y);
      }
      this.drawn.boxes.set(s.id, [Math.round(a), Math.round(b), Math.round(c), Math.round(d)]);
    }
    // The struck stack's flash (owner, 2026-10-08): a burst of light over it as the blow lands.
    if (flash > 0) {
      const cy = -H * 0.5;
      const glow = g.createRadialGradient(0, cy, 0, 0, cy, Math.max(W, H) * 0.62);
      glow.addColorStop(0, `rgba(255,240,215,${(0.75 * flash).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(240,90,50,${(0.45 * flash).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(200,40,20,0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = glow;
      g.fillRect(-W, cy - H * 0.7, W * 2, H * 1.4);
      g.globalCompositeOperation = 'source-over';
    }
    if (s.wet) {
      // Under the surf: the water over its lower half.
      g.fillStyle = 'rgba(30,100,120,0.45)';
      g.fillRect(-W * fx, -H * 0.45, W, H * 0.45);
    }
    g.restore();
    // The marks over it keep to the idle figure's head (a blow's frame no longer moves them).
    const top = fy - lift - (fit ? base.naturalHeight * k : H);
    if (s.marked) {
      const cy = top + H * 0.35, R0 = Math.max(8, w * 0.22);
      g.strokeStyle = `rgba(240,120,60,${0.6 + 0.4 * pulse})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, cy, R0, 0, Math.PI * 2);
      for (const an of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        g.moveTo(x + Math.cos(an) * (R0 - 4), cy + Math.sin(an) * (R0 - 4));
        g.lineTo(x + Math.cos(an) * (R0 + 5), cy + Math.sin(an) * (R0 + 5));
      }
      g.stroke();
    }
    if (s.noRet) {
      g.strokeStyle = 'rgba(230,60,50,0.9)';
      g.lineWidth = 2;
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + sx * (rx - 2), fy - 2);
        g.lineTo(x + sx * (rx + 7), fy - 6);
        g.stroke();
      }
    }
    if (s.poisoned) {
      g.fillStyle = 'rgba(140,220,90,0.9)';
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.arc(x - rx * 0.9 + j * Math.max(4, w * 0.1), top + H * 0.15 + ((t / 9 + j * 13) % 14), Math.max(1.5, w * 0.04), 0, Math.PI * 2);
        g.fill();
      }
    }
    // Its number on a plate at the hex's foot, on the side it faces, and what is left of it beneath.
    // Drawn after every figure (a giant beside it must not hide its number).
    const plate = (): void => {
      // docs/25 item 15: the count rolls down to the battle's number as its men fall, the plate flashing red and jolting.
      let r = this.rolls.get(s.id);
      if (!r) this.rolls.set(s.id, (r = { from: s.count, to: s.count, t0: 0, shown: s.count }));
      else if (r.to !== s.count) {
        r.from = r.shown;
        r.to = s.count;
        r.t0 = t;
      }
      const rk = r.t0 ? (t - r.t0) / ROLL_MS : 1;
      r.shown = this.mo.still ? r.to : rollCount(r.from, r.to, rk);
      const hurt = r.to < r.from && rk < 1.6 ? 1 - rk / 1.6 : 0;
      const bump = r.to < r.from && rk < 1 && !this.mo.still ? Math.sin(Math.PI * rk) * 0.22 : 0;
      const txt = String(r.shown);
      g.font = `700 ${Math.round(Math.max(10, w * 0.28))}px Inter, system-ui, sans-serif`;
      const tw = Math.max(g.measureText(txt).width + 8, w * 0.36);
      const th = Math.max(12, w * 0.3);
      const px = flip ? x - w * 0.47 : x + w * 0.47 - tw, py = fy + ry * 0.2;
      g.save();
      if (bump) {
        g.translate(px + tw / 2, py + th / 2);
        g.scale(1 + bump, 1 + bump);
        g.translate(-(px + tw / 2), -(py + th / 2));
      }
      g.fillStyle = s.side === v.you ? 'rgba(14,40,52,0.95)' : 'rgba(52,16,14,0.95)';
      g.strokeStyle = '#c9a45a';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(px, py, tw, th, 2);
      g.fill();
      if (hurt) {
        g.fillStyle = `rgba(220,40,30,${(0.85 * hurt).toFixed(3)})`;
        g.fill();
      }
      g.stroke();
      g.fillStyle = hurt > 0.5 ? '#ffffff' : '#f2ead8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, px + tw / 2, py + th / 2 + 0.5);
      g.restore();
      const frac = Math.max(0, Math.min(1, ((s.count - 1) * s.hpMax + s.hp) / Math.max(1, s.start * s.hpMax)));
      const bh = Math.max(2.5, w * 0.06);
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillRect(px - 1, py + th + 1, tw + 2, bh + 2);
      g.fillStyle = frac > 0.5 ? '#6fb46a' : frac > 0.25 ? '#d8a640' : '#d0503e';
      g.fillRect(px, py + th + 2, tw * frac, bh);
      // docs/25 item 64: in a group's boarding, her captain's face at the plate's inner end.
      const cap = this.grouped(v, s.side) ? this.capOf(v, s) : undefined;
      if (cap) {
        const cr = th * 0.62;
        this.capDisc(g, v, cap, flip ? px + tw + cr * 0.6 : px - cr * 0.6, py + th / 2, cr);
      }
      // Defending: a small shield beside the plate; muskets: the shots left over it.
      if (s.defending) {
        const ss = Math.max(7, w * 0.2), sx = flip ? px + tw + 3 : px - ss - 3, sy = py - 1;
        g.fillStyle = '#b08d57';
        g.strokeStyle = '#1b1208';
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + ss, sy);
        g.lineTo(sx + ss, sy + ss * 0.6);
        g.quadraticCurveTo(sx + ss / 2, sy + ss * 1.25, sx, sy + ss * 0.6);
        g.closePath();
        g.fill();
        g.stroke();
      }
      if (s.shotsMax) {
        g.fillStyle = '#e0b862';
        const d = Math.max(3, w * 0.09);
        for (let j = 0; j < s.shots; j++) {
          g.beginPath();
          g.arc(px + 3 + j * d, py - Math.max(3, w * 0.06), Math.max(1.2, w * 0.03), 0, Math.PI * 2);
          g.fill();
        }
      }
    };
    if (this.plates) this.plates.push(plate);
    else plate();
  }

  /** docs/25 item 62: the stacks on a ship's deck that the mast, a barrel, crates or a gun cover from one of the other
   *  side's shooters (with shots left), as the battle reckons it (shared deckCover); once a view. */
  private coverOf: { seq: number; you: number; ids: Set<number> } | null = null;
  private covered(v: TacView): Set<number> {
    if (this.coverOf && this.coverOf.seq === v.seq && this.coverOf.you === v.you) return this.coverOf.ids;
    const ids = new Set<number>();
    if (!v.land && !v.siege && !v.arena) {
      for (const s of v.stacks) {
        if (s.count <= 0) continue;
        const shooters = v.stacks.filter((o) => o.side !== s.side && o.count > 0 && o.shots > 0 && !o.blind);
        if (shooters.some((o) => deckCover(v.cells, s.hex, o.hex) >= 0)) ids.add(s.id);
      }
    }
    this.coverOf = { seq: v.seq, you: v.you, ids };
    return ids;
  }
  /** A small steel shield at her shoulder, the side the shot would come from: she stands in cover. */
  private coverMark(g: CanvasRenderingContext2D, s: TacStackView, x: number, y: number, w: number, v: TacView): void {
    const shooters = v.stacks.filter((o) => o.side !== s.side && o.count > 0 && o.shots > 0 && !o.blind);
    const by = shooters.map((o) => deckCover(v.cells, s.hex, o.hex)).find((j) => j >= 0);
    const c = by !== undefined ? this.center(by) : { x: x - w, y };
    const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1;
    const r = Math.max(7, w * 0.18);
    const sx = x + (dx / d) * w * 0.38, sy = y - w * 0.2 + (dy / d) * w * 0.12;
    g.save();
    g.beginPath();
    g.moveTo(sx - r * 0.75, sy - r * 0.8);
    g.lineTo(sx + r * 0.75, sy - r * 0.8);
    g.lineTo(sx + r * 0.75, sy - r * 0.1);
    g.quadraticCurveTo(sx + r * 0.6, sy + r * 0.65, sx, sy + r);
    g.quadraticCurveTo(sx - r * 0.6, sy + r * 0.65, sx - r * 0.75, sy - r * 0.1);
    g.closePath();
    g.fillStyle = 'rgba(150,180,200,0.92)';
    g.strokeStyle = 'rgba(20,28,36,0.9)';
    g.lineWidth = Math.max(1, w * 0.03);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = Math.max(1, w * 0.022);
    g.beginPath();
    g.moveTo(sx, sy - r * 0.6);
    g.lineTo(sx, sy + r * 0.7);
    g.moveTo(sx - r * 0.5, sy - r * 0.2);
    g.lineTo(sx + r * 0.5, sy - r * 0.2);
    g.stroke();
    g.restore();
  }

  private token(g: CanvasRenderingContext2D, s: TacStackView, x: number, y: number, w: number, on: boolean, pulse: number, v: TacView): void {
    const fig = figureArt(s);
    if (fig) {
      this.figure(g, s, fig, x, y, w, on, pulse, v);
      return;
    }
    this.tidalFoot(g,s,x,y+w*.09,w,v);
    const R = w * 0.4;
    const col = s.side === v.you ? YOU : FOE;
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.ellipse(x + R * 0.12, y + R * 0.3, R * 1.02, R * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    if (on) {
      g.strokeStyle = `rgba(240,200,110,${0.55 + 0.45 * pulse})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, R + 3.5, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#15110d';
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    const sp = sprite(stackArt(s));
    if (sp) {
      g.save();
      g.beginPath();
      g.arc(x, y, R - 1.5, 0, Math.PI * 2);
      g.clip();
      const iw = sp.img.naturalWidth, ih = sp.img.naturalHeight;
      const k = (R * 2.1) / Math.min(iw, ih);
      // docs/18 II: a creature with no picture of its own is a tinted token of one that is.
      const tint = s.unit ? BEAST_TINT[s.unit as keyof typeof BEAST_TINT] ?? STAND_IN(s.unit)?.tint : undefined;
      if (tint) g.filter = tint;
      g.drawImage(sp.img, x - (iw * k) / 2, y - (ih * k) / 2, iw * k, ih * k);
      g.filter = 'none';
      if (s.wet) {
        // Under the surf: a veil of water over it.
        g.fillStyle = 'rgba(40,120,140,0.38)';
        g.fillRect(x - R, y - R * 0.1, R * 2, R * 1.2);
      }
      g.restore();
      if (tint) {
        g.strokeStyle = '#a8894e';
        g.lineWidth = Math.max(1.2, w * 0.035);
        g.beginPath();
        g.arc(x, y, R - Math.max(2, w * 0.05), 0, Math.PI * 2);
        g.stroke();
      }
    } else {
      g.fillStyle = col;
      g.font = `700 ${Math.round(R)}px Inter, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(s.unit ? UNITS[s.unit].tier : ''), x, y);
    }
    g.strokeStyle = col;
    g.lineWidth = Math.max(2, w * 0.07);
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.stroke();
    // docs/25 item 64: a group's stack wears her captain's colour round the side's.
    if (this.grouped(v, s.side)) {
      g.strokeStyle = capCol(v, s.side, s.own ?? 0);
      g.lineWidth = Math.max(2, w * 0.06);
      g.beginPath();
      g.arc(x, y, R + 3, 0, Math.PI * 2);
      g.stroke();
      const cap = this.capOf(v, s);
      if (cap) this.capDisc(g, v, cap, x - R * 0.8, y + R * 0.55, Math.max(5, w * 0.14));
    }
    // An upgraded kind: a thin gold ring inside the side's colour; its tier in pips over the head.
    const d = s.unit ? UNITS[s.unit] : null;
    if (d?.up) {
      g.strokeStyle = '#e0b862';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x, y, R - Math.max(2, w * 0.07), 0, Math.PI * 2);
      g.stroke();
    }
    if (d && w >= 22) {
      g.fillStyle = d.up ? '#e0b862' : 'rgba(240,230,210,0.8)';
      for (let k = 0; k < d.tier; k++) {
        g.beginPath();
        g.arc(x + (k - (d.tier - 1) / 2) * Math.max(2.6, w * 0.075), y - R - (s.shotsMax ? 8 : 3), Math.max(0.9, w * 0.024), 0, Math.PI * 2);
        g.fill();
      }
    }
    // docs/18: what the paths' moves lay on her — blinded shooters (a grey veil), another turn (a blue ring), blows
    // unanswered (red notches), a braced stack (a brass rim).
    if (s.blind) {
      g.fillStyle = 'rgba(160,170,165,0.55)';
      g.beginPath();
      g.arc(x, y, R, Math.PI * 1.05, Math.PI * 1.95);
      g.lineTo(x, y - R * 0.15);
      g.fill();
    }
    if (s.again) {
      g.strokeStyle = `rgba(120,200,255,${0.6 + 0.4 * pulse})`;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(x, y, R + 4.5, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    if (s.noRet) {
      g.strokeStyle = 'rgba(230,60,50,0.9)';
      g.lineWidth = 2;
      for (const a of [-2.4, -0.7]) {
        g.beginPath();
        g.moveTo(x + Math.cos(a) * (R - 3), y + Math.sin(a) * (R - 3));
        g.lineTo(x + Math.cos(a) * (R + 5), y + Math.sin(a) * (R + 5));
        g.stroke();
      }
    }
    if (s.poisoned) {
      // Poisoned: green drops at her side.
      g.fillStyle = 'rgba(140,220,90,0.9)';
      for (const a of [0.4, 0.75, 1.1]) {
        g.beginPath();
        g.arc(x + Math.cos(a) * (R + 3), y + Math.sin(a) * (R + 3), Math.max(1.5, w * 0.045), 0, Math.PI * 2);
        g.fill();
      }
    }
    if (s.braced) {
      g.strokeStyle = '#c9a45a';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, R + 1.5, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    }
    if (s.marked) {
      g.strokeStyle = `rgba(240,120,60,${0.6 + 0.4 * pulse})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, R + 6, 0, Math.PI * 2);
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        g.moveTo(x + Math.cos(a) * (R + 2), y + Math.sin(a) * (R + 2));
        g.lineTo(x + Math.cos(a) * (R + 10), y + Math.sin(a) * (R + 10));
      }
      g.stroke();
    }
    // Health: what is left of the stack as it came aboard.
    const frac = Math.max(0, Math.min(1, ((s.count - 1) * s.hpMax + s.hp) / Math.max(1, s.start * s.hpMax)));
    const bw = w * 0.78, bh = Math.max(3, w * 0.09);
    const bx = x - bw / 2, by = y + R + 2;
    g.fillStyle = 'rgba(0,0,0,0.75)';
    g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    g.fillStyle = frac > 0.5 ? '#6fb46a' : frac > 0.25 ? '#d8a640' : '#d0503e';
    g.fillRect(bx, by, bw * frac, bh);
    // The count.
    const txt = String(s.count);
    g.font = `700 ${Math.round(Math.max(10, w * 0.3))}px Inter, system-ui, sans-serif`;
    const tw = g.measureText(txt).width + 6;
    const th = Math.max(12, w * 0.34);
    const tx0 = x + R * 0.35, ty0 = y + R * 0.2;
    g.fillStyle = s.side === v.you ? '#12303c' : '#3c1512';
    g.strokeStyle = col;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(tx0 - 2, ty0 - th / 2, tw, th, 3);
    g.fill();
    g.stroke();
    g.fillStyle = '#f2ead8';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(txt, tx0 + 1, ty0 + 0.5);
    // Defending: a small shield; muskets: the shots left.
    if (s.defending) {
      const sx = x - R * 0.85, sy = y - R * 0.75, ss = Math.max(6, w * 0.2);
      g.fillStyle = '#b08d57';
      g.strokeStyle = '#1b1208';
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + ss, sy);
      g.lineTo(sx + ss, sy + ss * 0.6);
      g.quadraticCurveTo(sx + ss / 2, sy + ss * 1.25, sx, sy + ss * 0.6);
      g.closePath();
      g.fill();
      g.stroke();
    }
    if (s.shotsMax) {
      g.fillStyle = '#e0b862';
      for (let k = 0; k < s.shots; k++) {
        g.beginPath();
        g.arc(x - R * 0.7 + k * Math.max(3, w * 0.1), y - R - 3, Math.max(1.2, w * 0.035), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}
