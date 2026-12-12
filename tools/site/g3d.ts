// The website is the new 3D game's (owner, 2026-12-11: «так же надо все вкладки сайта обновить, всех существ, корабли
// вообще все должно быть 3д и энциклопедия тоже. больше никакого 2д. и магазин должен быть тоже ток для 3д»). Every page
// of build.ts and guide.ts reads the 3D game's own tables — its server's repository, gravetide-nd (the same modules as
// this one's, its version: the creatures' numbers, the lairs, the shop, the season card) — and shows the 3D client's own
// pictures (gravetide-3d assets/: the avatar studio's photograph of each figure, each hull photographed at sea, the
// client's icons and its copies of the painted art), which the site reaches under /g3d-assets/ (nginx: an alias of the
// live 3D client's assets). Nothing of the top-down game is shown.
//
// The repositories are found beside this one (G3D_ND, G3D_CLIENT to point elsewhere). The modules are loaded at run time,
// so this repository's typecheck never walks the other's; their shapes are this repository's own (the same files).

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
/** The 3D game's server repository (its shared tables). */
export const ND = process.env.G3D_ND ?? join(ROOT, '..', 'gravetide-nd');
/** The 3D client's repository (its pictures). */
export const CLIENT = process.env.G3D_CLIENT ?? join(ROOT, '..', 'gravetide-3d');
for (const [what, dir, probe] of [['the 3D game (gravetide-nd)', ND, 'shared/src/data/army.ts'], ['the 3D client (gravetide-3d)', CLIENT, 'assets/ui/avatars']] as const)
  if (!existsSync(join(dir, probe))) throw new Error(`tools/site: ${what} is not at ${dir} — set ${what.includes('nd') ? 'G3D_ND' : 'G3D_CLIENT'}`);

const load = <T>(rel: string): Promise<T> => import(pathToFileURL(join(ND, rel)).href) as Promise<T>;

const army = await load<typeof import('../../shared/src/data/army.ts')>('shared/src/data/army.ts');
const bestiary = await load<typeof import('../../shared/src/data/bestiary.ts')>('shared/src/data/bestiary.ts');
const factionunits = await load<typeof import('../../shared/src/data/factionunits.ts')>('shared/src/data/factionunits.ts');
const premiumbeasts = await load<typeof import('../../shared/src/data/premiumbeasts.ts')>('shared/src/data/premiumbeasts.ts');
const shipbeasts = await load<typeof import('../../shared/src/data/shipbeasts.ts')>('shared/src/data/shipbeasts.ts');
const bossunits = await load<typeof import('../../shared/src/data/bossunits.ts')>('shared/src/data/bossunits.ts');
const titans = await load<typeof import('../../shared/src/data/titans.ts')>('shared/src/data/titans.ts');
const lairs = await load<typeof import('../../shared/src/data/lairs.ts')>('shared/src/data/lairs.ts');
const ships = await load<typeof import('../../shared/src/data/ships.ts')>('shared/src/data/ships.ts');
const hullcard = await load<typeof import('../../shared/src/data/hullcard.ts')>('shared/src/data/hullcard.ts');
const shiplevel = await load<typeof import('../../shared/src/data/shiplevel.ts')>('shared/src/data/shiplevel.ts');
const captains = await load<typeof import('../../shared/src/data/captains.ts')>('shared/src/data/captains.ts');
const hero = await load<typeof import('../../shared/src/data/hero.ts')>('shared/src/data/hero.ts');
const artifacts = await load<typeof import('../../shared/src/data/artifacts.ts')>('shared/src/data/artifacts.ts');
const factions = await load<typeof import('../../shared/src/data/factions.ts')>('shared/src/data/factions.ts');
const cosmetics = await load<typeof import('../../shared/src/data/cosmetics.ts')>('shared/src/data/cosmetics.ts');
const webshop = await load<typeof import('../../shared/src/data/webshop.ts')>('shared/src/data/webshop.ts');
const shop = await load<typeof import('../../shared/src/data/shop.ts')>('shared/src/data/shop.ts');
const webdetail = await load<typeof import('../../shared/src/data/webdetail.ts')>('shared/src/data/webdetail.ts');
const seasonpass = await load<typeof import('../../shared/src/data/seasonpass.ts')>('shared/src/data/seasonpass.ts');
const passlines = await load<typeof import('../../shared/src/data/passlines.ts')>('shared/src/data/passlines.ts');
const guide = await load<typeof import('../../shared/src/data/guide/index.ts')>('shared/src/data/guide/index.ts');
const reference = await load<typeof import('../../shared/src/data/guide/reference.ts')>('shared/src/data/guide/reference.ts');
const detail = await load<typeof import('../../shared/src/data/detail.ts')>('shared/src/data/detail.ts');
const langArmy = await load<typeof import('../../client/src/lang/ui/army.ts')>('client/src/lang/ui/army.ts');
const langData = await load<typeof import('../../client/src/lang/data.ts')>('client/src/lang/data.ts');
/** What the 3D client shows for each unit and captain (gravetide-3d tools/site3d.mjs → the 3D server's table). */
const site3d = await load<{ SITE3D: { units: Record<string, string>; captains: Record<string, string>; ships: readonly string[]; figures: readonly string[]; avatars: readonly string[] } }>('server/src/game/site3dart.data.ts');

export const { UNITS } = army;
export const { BEAST_IDS, SEA_BEAST_IDS } = bestiary;
export const { FACTION_KIND_IDS, FACTION_NAMES } = factionunits;
export const { PREMIUM_BEAST_IDS, PREMIUM_NAMES } = premiumbeasts;
export const { SHIP_BEAST_IDS, SHIP_BEAST_NAMES } = shipbeasts;
export const { BOSS_UNIT_IDS, BOSS_UNIT_NAMES } = bossunits;
export const { TITAN_IDS, TITAN_NAMES } = titans;
export const { LAIRS } = lairs;
export const { SHIP_CLASSES } = ships;
export const { hullCard } = hullcard;
export const { LEVEL_RANGE } = shiplevel;
export const { CAPTAINS, CAPTAIN_IDS } = captains;
export const { ORDER_IDS } = hero;
export const { ARTIFACT_IDS } = artifacts;
export const { FACTIONS } = factions;
export const { FRAMES, PLATES, TITLES, TRAILS } = cosmetics;
export const { WEB_ITEMS, WEB_SECS, WEB_TABS, WEB_TAB_NAMES } = webshop;
export const { SHOP } = shop;
export const { SPECIAL_ICON } = webdetail;
export const { CHALLENGES, MILESTONES, PASS_PRICES, PASS_SHIP, SUPER_TIERS, passBounds, passFullHours, passModel, passSeason, passSeasonAt } = seasonpass;
export const { passLine } = passlines;
export const { GUIDE, GUIDE_SECTIONS } = guide;
export const { REF_KINDS, referenceIndex } = reference;
export const { detailCard } = detail;
export const { EN: ARMY_EN, RU: ARMY_RU } = langArmy;
export const { DATA_RU } = langData;
const { SITE3D } = site3d;

// ------------------------------------------------------------------------------------------------ the 3D client's pictures

/** Where the site finds the live 3D client's assets/ (nginx). */
export const G3D = '/g3d-assets/';
const has = (rel: string) => existsSync(join(CLIENT, 'assets', rel));
const AVATARS = new Set(SITE3D.avatars);
const avatar = (n: string) => `${G3D}ui/avatars/${AVATARS.has(n) ? n : 'sailor'}.png`;

/** A unit's face as the 3D boarding fight shows him: the avatar studio's photograph of the figure that stands for him
 *  (gravetide-3d src/live/board.js unitFace); one the client does not know stands as its sailor. */
export const unitFace3d = (u: string): string => avatar(SITE3D.units[u] ?? 'sailor');
/** The figure's own name (several units share one figure in the 3D fight). */
export const unitFigure3d = (u: string): string => SITE3D.units[u] ?? 'sailor';
/** A ship class's photograph: her own 3D hull at sea (gravetide-3d shipshots.html → assets/ui/ships3d). */
export const shipPhoto3d = (cls: string): string | null => (has(`ui/ships3d/${cls}.webp`) ? `${G3D}ui/ships3d/${cls}.webp` : null);
/** The 3D client's top-down copy of a hull's painting (its chart and the shop's little seas draw it). */
export const shipChart3d = (cls: string): string | null => (has(`ui/old/ships/${cls}.webp`) ? `${G3D}ui/old/ships/${cls}.webp` : null);
const CAP_FIG = SITE3D.captains;
/** A captain's face: the avatar studio's photograph of her 3D figure (the rating's, the captain card's). */
export const captainFace3d = (id: string): string => avatar(CAP_FIG[id] ?? 'cap_corsair');
/** A captain's whole figure as the 3D captain's window stands her (assets/ui/figures). */
export const captainFigure3d = (id: string): string => {
  const f = CAP_FIG[id] ?? 'cap_corsair';
  return has(`ui/figures/${f}.png`) ? `${G3D}ui/figures/${f}.png` : avatar(f);
};

/** The pictures the 3D client carries of the painted art (assets/ui/old/<dir>/<name>.webp), by the manifest's prefix
 *  (gravetide-3d src/live/art.js): icon.X → old/icons/X or old/sea/X, cos.X → old/cos/X, … */
const OLD_DIR: Record<string, string[]> = { icon: ['icons', 'sea'], cos: ['cos'], flag: ['flags'], portrait: ['portraits'], ship: ['ships'], monster: ['ships'] };
/** The 3D client's own round icons (assets/ui/icons/<name>.png and assets/ui/<name>.png). */
export const ownIcon3d = (n: string): string | null => (has(`ui/icons/${n}.png`) ? `${G3D}ui/icons/${n}.png` : has(`ui/${n}.png`) ? `${G3D}ui/${n}.png` : null);
/** A sea beast's hull (monster.X): her photograph, else the avatar studio's of the beast. */
const BEAST_AS: Record<string, string> = { young_serpent: 'beast_serpent', kraken_tentacle: 'beast_kraken', whale_heart: 'beast_sperm_whale' };
const beastFace = (n: string): string | null => {
  const f = BEAST_AS[n] ?? `beast_${n}`;
  return AVATARS.has(f) ? avatar(f) : null;
};

/** A hull's painting shared by classes (the holk's is `ship.hulk`): the class it stands for, whose photograph is hers. */
const SPRITE_CLASS = new Map((Object.values(SHIP_CLASSES) as unknown as { id: string; sprite: string }[]).filter((c) => c.sprite !== `ship.${c.id}`).map((c) => [c.sprite, c.id]));

/** The manifest ids the 3D client has no picture of: the site shows none there (never the old game's file). Reported by
 *  the build. */
export const MISSING = new Set<string>();

/** A picture of the game by its manifest id, as the 3D client shows it: a unit → its figure's photograph, a ship → her
 *  3D hull at sea, a captain's portrait → her figure's, an icon or a cosmetic → the client's copy; a unit's pose other
 *  than the first → null (the 3D client has one photograph a figure); what the client has nothing of → null. */
export function art3d(id: string | null | undefined): string | null {
  if (!id) return null;
  const dot = id.indexOf('.');
  const kind = id.slice(0, dot), name = id.slice(dot + 1);
  if (kind === 'unit') {
    if (name.startsWith('hero_')) return captainFigure3d(name.slice(5));
    if (name in UNITS || SITE3D.units[name]) return unitFace3d(name);
    if (/_(?:b|atk|hit)$/.test(name)) return null;
  }
  if (kind === 'ship') { const p = shipPhoto3d(name) ?? shipPhoto3d(SPRITE_CLASS.get(id) ?? ''); if (p) return p; }
  // (the zone bosses with no 3D figure: their paintings, 2026-12-11 — gravetide-3d assets/ui/bosses)
  if (kind === 'monster') { const p = shipPhoto3d(name) ?? beastFace(name) ?? (has(`ui/bosses/${name}.webp`) ? `${G3D}ui/bosses/${name}.webp` : null); if (p) return p; }
  if (kind === 'ui' && has(`ui/old/icons/ui_${name}.webp`)) return `${G3D}ui/old/icons/ui_${name}.webp`;
  if (kind === 'portrait' && CAP_FIG[name]) return captainFace3d(name);
  for (const dir of OLD_DIR[kind] ?? []) if (has(`ui/old/${dir}/${name}.webp`)) return `${G3D}ui/old/${dir}/${name}.webp`;
  if (kind === 'icon') { const o = ownIcon3d(name); if (o) return o; }
  MISSING.add(id);
  return null;
}
export const { townCost } = await load<typeof import('../../shared/src/data/town.ts')>('shared/src/data/town.ts');
