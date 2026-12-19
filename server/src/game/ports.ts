import { towReceipts } from './prizes.ts';
// Port services: market, chandlery (ammo), tavern (crew, rumours), shipyard, contracts board,
// harbour master (pardons, insurance). Every action is validated against the docked port.

import { warrantView, warrantWhyFor } from './warrant.ts';
import { yardLegend } from './legendary.ts'; // forum 143
import { escortMends, escortRepairCost, repairEscorts } from './fleet.ts';
import { ferryView } from './ferry.ts';
import { fogReveal } from './fog.ts'; // forum post 68: a bought chart's yards out of the fog
import { lackMore } from '../../../shared/src/data/buyfail.ts';
import { researchWhy } from './research.ts';
import { worldGoalSale } from './worldgoals.ts';
import { careerBuyMul, careerYardBonus, renownTrade } from './renown.ts';
import { veteranPay } from '../../../shared/src/data/questpay.ts';
import { ownShipsTrade } from './baseships.ts';
import { boardView } from './chests.ts';
import { diceAvailableDavy, openTables, weekBoard } from './dice.ts';
import { PETS, petsForSale } from '../../../shared/src/data/companions.ts';
import { heatPriceMul, tipViews } from './raiding.ts';
import { wantedBoard } from './wanted.ts';
import { fishRecords } from './fishing.ts';
import type { FishId } from '../../../shared/src/data/fishing.ts';
import { festivalAt } from './happenings.ts';
import { tidePrice } from './invasions.ts';
import { chandlerWares, takeGearBack, wornItems } from './gear.ts';
import { mendCost } from '../../../shared/src/data/items.ts';
import { refitHolds, refitView } from './refit.ts';
import { captainLevelFor, levelRange, refitCost } from '../../../shared/src/data/shiplevel.ts';
import { CONTRACT_LEG, contractFor, contractXp, hourSilver, lumpXp, silverXp, xpUnit } from '../../../shared/src/data/xpcurve.ts';
import { URGENT_BOUNTY_SHARE, bountyPay } from '../../../shared/src/data/silverpay.ts';
import { sectorAt } from '../../../shared/src/world/sectors.ts';
import { onEventSale } from './events.ts';
import { levyFor, noteSale, payLevy, saleMul } from './empires.ts';
import { seasonStat, shanty } from './seasons.ts';
import { GOODS, GOOD_IDS, STORE_NO_SALE, isStore } from '../../../shared/src/data/goods.ts';
import { linked } from '../../../shared/src/data/questgen.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { FACTIONS } from '../../../shared/src/data/factions.ts';
import { AMMO, AMMO_IDS, GUNS, GUN_IDS, MODULES, MODULE_IDS, MOUNTS, SHIP_CLASSES, SHIP_CLASS_IDS, defaultGunFor, moduleCost } from '../../../shared/src/data/ships.ts';
import type { AmmoId, GunId, ModuleId, ShipClassId } from '../../../shared/src/data/ships.ts';
import { dist } from '../../../shared/src/math.ts';
import type { Contract, PortView, Side, TavernView } from '../../../shared/src/protocol.ts';
import { cargoVolume } from '../../../shared/src/sim/shipstats.ts';
import type { ShipLoadout } from '../../../shared/src/sim/shipstats.ts';
import type { Island, Port } from '../../../shared/src/world/worldgen.ts';
import { REGIONS, REGION_IDS } from '../../../shared/src/world/regions.ts';
import type { RegionId } from '../../../shared/src/world/regions.ts';
import { FACTION_DUTY, LICENCE_SEC, licenceCost, marketRows, midPrice, portIsLawful, quoteBuy, quoteSell } from './economy.ts';
import { wantedLevel } from '../../../shared/src/data/factions.ts';
import type { PriceMods } from './economy.ts';
import { mayUse } from './holdings.ts';
import { taxSale } from './guilds.ts';
import type { Game } from './Game.ts';
import { PROFESSIONS } from '../../../shared/src/data/crew.ts';
import type { Profession } from '../../../shared/src/data/crew.ts';
import { hireTrade, recruitCost, tavernOf } from './crew.ts';
import { ESCORT_OFFERS } from './fleet.ts';
import { farVoyage } from './questlocal.ts';
import { bandRefusal, eventFavor, farOf, payOptions, portBand, questBand, questBandBlocked, questDest, questIsleBlocked, questOffers, questXpOf, shipLevelOfQuest } from './quests.ts';
import { todaysElite } from './elite.ts';
import { ashoreHere, berthFit, berthsFull, berthsFullWhy, BERTH_MEN_ASK, landMen, woodAvailable } from './shipbuilding.ts';
import { armyMen, armyTidy } from '../../../shared/src/data/army.ts';
import { ASHORE_DAYS } from '../../../shared/src/data/berths.ts';
import { PLAN_REP, WOODS, YARD_FACTIONS_WITH_PLANS, carvedAt } from '../../../shared/src/data/shipbuild.ts';
import type { WoodId } from '../../../shared/src/data/shipbuild.ts';
import { CAPTAINS_HOUSES } from '../../../shared/src/data/quests.ts';
import { exoticBonus, noteExoticPurchase } from './bridgefx.ts';
import { noteBought, periodLeftSec, periodNow, sameportOver } from './priceseason.ts';
import { poiRumor } from './exploration.ts';
import { mountOffers } from './mounts.ts';
import type { PlayerSession, Profile } from './player.ts';
import { pardonCost } from './player.ts';
import type { ShipEntity } from './ship.ts';
import { onSaleDeeds } from './progression.ts';
import { ownGood, ownMarket, ownTrade } from './ownstock.ts';
import { keptCargo, unitVolume, goodBuyCheck, lackSilver, pickupAfterSale, questBuys, sendBuyFail } from './buyfail.ts';
import { dealOfDay, onSale, talentPriceMods } from './tradefx.ts';
import { portFence } from './smugglefx.ts';
import { tx } from '../../../shared/src/sim/shipstats.ts';
import { bankView, forwardOffers, forwardView, hasExchange, insuranceQuotes, orderView } from './finance.ts';
import { MODULE_MATERIALS, WAREHOUSE_RENT, warehouseRent, WAREHOUSE_VOLUME, siteView, sitesNearPort, supplyMaterials } from './resources.ts';
import { servicePortView } from './marque.ts';
import { holidaySale, leagueDayMods, petOffers } from './holidays.ts';
import { bazaarPortView } from './bazaar.ts';
import { demandOf } from './demand.ts';
import { runBoard } from './traderuns.ts';
import { auctionView } from './auction.ts';
import { hearsayView } from './hearsay.ts';
import { seaRepairView } from './searepair.ts';
import { giftPriceMods } from './shipgifts.ts';

export function hasLicence(p: Profile, faction: string, now: number): boolean {
  // A licence is void for anyone the law is hunting.
  return (p.licences[faction as keyof typeof p.licences] ?? 0) > now && wantedLevel(p.infamy) < 2;
}

export function priceMods(ship: ShipEntity, port: Port, p?: Profile, now = 0, game?: Game): PriceMods {
  const base = basePriceMods(ship, port, p, now);
  let mods = game && p ? talentPriceMods(game, ship, port, p, base) : base;
  // A premium hull's trade (docs/02 §1.A.9): her goods dearer, cheaper or free of duty.
  mods = giftPriceMods(ship, mods);
  // The Order's whaling licence (docs/12 P4): the catch of the hunt pays three tenths less duty in any port.
  if (p && mods.duty > 0 && hasLicence(p, 'harpoon', now)) {
    const goodSell = { ...(mods.goodSell ?? {}) };
    for (const g of HUNT_GOODS) goodSell[g] = (goodSell[g] ?? 1) * ((1 - mods.duty * 0.7) / (1 - mods.duty));
    mods = { ...mods, goodSell };
  }
  // Hot lanes (docs/12 P6): the raided sea's goods are dearer; a runner who gets through sells high.
  if (game) {
    const h = heatPriceMul(game, port.region);
    if (h.buy !== 1) mods = { ...mods, buyMul: mods.buyMul * h.buy, sellMul: mods.sellMul * h.sell };
  }
  // League Day's kind prices in the League's ports (docs/12 P10 #18).
  const ld = game ? leagueDayMods(game, port) : null;
  if (ld) mods = { ...mods, buyMul: mods.buyMul * ld.buy, sellMul: mods.sellMul * ld.sell };
  // A career under the port's flag (docs/16 #26): goods a little cheaper by rank.
  if (p) {
    const c = careerBuyMul(p, port.faction);
    if (c !== 1) mods = { ...mods, buyMul: mods.buyMul * c };
  }
  // docs/19 E16: a port under the black tide buys dear and pays little.
  const tide = game ? tidePrice(game, port.region) : null;
  if (tide) mods = { ...mods, buyMul: mods.buyMul * tide.buy, sellMul: mods.sellMul * tide.sell };
  // A festival's kind prices (docs/12 P2).
  if (game && festivalAt(game, port.id)) return { ...mods, buyMul: mods.buyMul * 0.9, sellMul: mods.sellMul * 1.05 };
  return mods;
}

/** What the hunt brings in: the goods the whaling licence eases. */
export const HUNT_GOODS: GoodId[] = ['whale_oil', 'baleen', 'ambergris', 'orca_tooth', 'whalebone', 'narwhal_tusk', 'shark_skin', 'serpent_scale'];

function basePriceMods(ship: ShipEntity, port: Port, p?: Profile, now = 0): PriceMods {
  const licensed = p ? hasLicence(p, port.faction, now) : false;
  return {
    buyMul: ship.stats.buyMul * (ship.captain === 'drowned' && port.faction === 'crown' ? 1.2 : 1) * (licensed ? 0.97 : 1),
    sellMul: ship.stats.sellMul,
    lawfulPort: portIsLawful(port),
    honest: ship.hasFlag('honest_merchant'),
    duty: licensed ? 0 : FACTION_DUTY[port.faction] ?? 0,
  };
}

/** The most the market's powder and iron move the price of shot (×). */
export const AMMO_MARKET_CAP = 1.25;

export function ammoPrice(game: Game, port: Port, ammo: AmmoId): number {
  // Cursed shot is cast only where the Crown does not look: black markets and the Choir.
  if (ammo === 'cursed' && !port.blackMarket && port.faction !== 'choir') return 0;
  // The rarer shot is cast where its trade is: a faction's ports, the bigger yards, the black markets.
  const sold = AMMO[ammo].sold;
  if (sold && !(sold.factions?.includes(port.faction) || (sold.yard !== undefined && port.shipyardTier >= sold.yard) || (sold.black && port.blackMarket))) return 0;
  const m = game.markets.get(port.id);
  const powder = m?.goods.gunpowder;
  const iron = m?.goods.iron;
  const pf = powder ? midPrice('gunpowder', powder) / GOODS.gunpowder.basePrice : 1.2;
  const irf = iron ? midPrice('iron', iron) / GOODS.iron.basePrice : 1.1;
  // The market moves the price of shot, but no more than AMMO_MARKET_CAP (docs/30: iron at 3.3× its price in Ironcliff
  // made the 30 round shot of a sloop's ten broadsides cost 225 — a third of a captain of 7's purse — every voyage).
  return Math.max(1, Math.round(AMMO[ammo].price * Math.min(AMMO_MARKET_CAP, 0.5 * pf + 0.5 * irf) * 10) / 10);
}

export function shipValue(ship: ShipEntity): number {
  let v = SHIP_CLASSES[ship.loadout.classId].price;
  for (const id of MODULE_IDS) {
    const lvl = ship.loadout.modules[id] ?? 0;
    for (let l = 1; l <= lvl; l++) v += moduleCost(id, l, ship.cls.tier) * 0.5;
  }
  // The guns bought over the yard's own and the refits paid for are hers too, at the half a swap gives back for guns
  // (QA playthrough B, docs/30: a brig ⚓7 with 18-pounders — 28 800 of guns, two refits — traded in at 7 500, the same as
  // a bare brig ⚓5 fresh off the ways).
  const base = GUNS[defaultGunFor(ship.cls)].price;
  for (const side of ['port', 'starboard'] as const) v += Math.max(0, GUNS[ship.loadout.guns[side]].price - base) * ship.stats.gunsPerSide * 0.5;
  const range = levelRange(ship.loadout.classId);
  for (let l = (range?.[0] ?? 1) + 1; l <= ship.shipLevel; l++) v += (refitCost(l)?.silver ?? 0) * 0.5;
  return v;
}

export function repairCost(ship: ShipEntity): number {
  const tier = ship.cls.tier;
  const hull = (ship.stats.hullMax - ship.hull) * (0.45 + tier * 0.1);
  const sails = (ship.stats.sailHpMax - ship.sails) * 1.4;
  const rudder = (1 - ship.rudderHp) * 180 * tier;
  // Crown yards charge extra to work on a cursed hull.
  const curseMul = ship.curse >= 80 ? 1.5 : ship.curse >= 50 ? 1.2 : 1;
  const guns = (ship.gunsDisabled.port * GUNS[ship.loadout.guns.port].price + ship.gunsDisabled.starboard * GUNS[ship.loadout.guns.starboard].price) * 0.3;
  const mast = ship.hasEffect('broken_mast') ? ship.cls.price * 0.03 : 0;
  const patchwork = ship.hasFlag('patchwork_hull') ? 1.5 : 1;
  return Math.ceil(Math.max(0, ((hull + sails + rudder) * curseMul + guns + mast) * patchwork * yardMul(ship) * repairLowMul(ship.shipLevel)));
}

/** docs/30: a yard asks less of the small first hulls — ⚓1 ×0.6, ⚓2 ×0.7 … ⚓5 and up the full bill (a sloop of a
 *  captain of 7 paid 90–160 a call after a shark's bites, as much as the fight earned). */
export function repairLowMul(shipLevel: number): number {
  return Math.min(1, 0.5 + 0.1 * Math.max(1, shipLevel));
}

export function buildPortView(game: Game, s: PlayerSession, port: Port): PortView {
  const ship = s.ship!;
  const p = s.profile!;
  const market = ownMarket(game, p, port)!; // her own stock, the stores without end (ownstock.ts)
  const mods = priceMods(ship, port, s.profile!, game.now, game);
  const ammoPrices = {} as Record<AmmoId, number>;
  for (const a of AMMO_IDS) ammoPrices[a] = ammoPrice(game, port, a);
  const tier = port.shipyardTier;
  const favor = eventFavor(game, port); // the port's news puts its jobs first on the board
  const view: PortView = {
    towReceipts: towReceipts(s, port),
    basket:true,protectedGoods:keptCargo(s),volumes:Object.fromEntries(Object.keys(market.goods).map(g=>[g,unitVolume(ship,g as GoodId)])),
    portId: port.id,
    market: marketRows(market, mods).map((r) => (r.good === 'provisions' && famineAt(game, port) ? { ...r, relief: GOODS.provisions.basePrice } : r)),
    ammoPrices,
    crewAvailable: Math.floor(game.tavernCrew.get(port.id) ?? 0),
    crewHireCost: recruitCost(game, port, p, 'sailor', ship), // the price the hire takes (Press Gang and all; docs/30)
    tavern: tavernView(game, port, p, ship, s),
    questOffers: questOffers(p, port, game.now, favor, todaysElite(game, port), farOf(game)).map(({ q, blocked }) => ({ q, blocked: blocked ?? questIsleBlocked(game, p, q) ?? questBandBlocked(game, p, q) })).map(({ q, blocked }) => ({ id: q.id, band: questBand(game, q), ...((d) => (d ? { dest: d } : {}))(questDest(game, q)), ...((f) => (f ? { far: f } : {}))(farVoyage(game, q)), name: q.name, kind: q.kind, mentor: q.mentor, summary: q.summary, steps: q.steps.map((x) => x.text), blocked, silver: Math.round(q.reward.silver * (q.kind === 'job' ? veteranPay(p.level, q.requires.level ?? 1) : 1)), xp: questXpOf(game, p, q), path: q.reward.path, category: q.category, portrait: q.portrait, ...(q.category === 'arc' ? { chapter: Number(q.id.split('_').pop()) } : {}), ...(favor && q.kind === 'job' && favor(q) ? { urgent: true } : {}), ...((pays) => (pays ? { pays } : {}))(payOptions(game, q)), ...(q.group ? { group: q.group } : {}), ...((ship) => (ship ? { ship } : {}))(shipLevelOfQuest(q)) })),
    captainsHouse: CAPTAINS_HOUSES.includes(port.id),
    fishRecords: Object.entries(fishRecords(game)).map(([fish, r]) => ({ fish: fish as FishId, name: r.name, kg: r.kg })),
    wanted: wantedBoard(game, p, port),
    raid: tipViews(game, s, port),
    runs: runBoard(game, s, port),
    auction: auctionView(game, s, port),
    hearsay: hearsayView(game, s, port),
    seaRepair: seaRepairView(ship),
    yard: {
      woods: (Object.keys(WOODS) as WoodId[]).filter((w) => woodAvailable(port, w)),
      figureheads: carvedAt(port.id),
      plans: YARD_FACTIONS_WITH_PLANS.includes(port.faction as never) && (p.reputation[port.faction as never] ?? 0) >= PLAN_REP,
      master: port.shipyardTier >= 3,
    },
    oathOffer: p.oath ? null : port.id === 'cinderhold' ? 'code' : null,
    service: servicePortView(game, s, port),
    bazaar: bazaarPortView(game, s, port),
    escorts: ESCORT_OFFERS.map((o) => ({ classId: o.classId, price: o.price, upkeep: o.upkeep, available: port.shipyardTier >= o.yard })),
    shipyard: {
      tier,
      repairCost: repairCost(ship) + escortRepairCost(game, s),
      escorts: ((m) => ({ cost: m.reduce((a, x) => a + x.cost, 0), ships: m.map(({ pay: _pay, ...v }) => v) }))(escortMends(game, s)),
      ships: SHIP_CLASS_IDS.filter((id) => SHIP_CLASSES[id].purchasable && SHIP_CLASSES[id].tier <= tier + careerYardBonus(p, port.faction) && (!SHIP_CLASSES[id].factions || SHIP_CLASSES[id].factions!.includes(port.faction))).map((id) => ({
        classId: id, price: SHIP_CLASSES[id].price, tradeIn: Math.round(shipValue(ship) * 0.6),
      })),
      modules: MODULE_IDS.filter((m) => !(m === 'figurehead_kraken' && tier < 2 && !ship.hasFlag('modular_refit')) && fitsHere(ship, port, m) && (!MODULES[m].blueprint || p.blueprints.includes(m))).map((m) => {
        const level = ship.loadout.modules[m] ?? 0;
        const max = moduleLimit(ship, m);
        return { module: m, level, cost: level >= max ? 0 : Math.round(moduleCost(m, level + 1, ship.cls.tier) * yardMul(ship)), max, excellent: (ship.loadout.excellent ?? []).includes(m), ...(level > 0 ? { unfit: unfitFee(ship, m) } : {}) };
      }),
      mounts: mountOffers(ship, port),
      guns: GUN_IDS.filter((g) => GUNS[g].minTier <= Math.max(tier, 1) && GUNS[g].minTier <= ship.cls.tier && castHere(port, g)).map((g) => ({ gun: g, cost: GUNS[g].price * ship.stats.gunsPerSide })),
      refit: refitView(game, s, port),
      wares: chandlerWares(game, port),
      mendCost: wornItems(p).reduce((a, it) => a + mendCost(it), 0),
    },
    contracts: ((band) => [...hotRun(game, s, port), ...game.contractsAt(port.id)].map((c) => ({ ...contractFor(p.level, c), band, ...((why) => (why ? { blocked: why } : {}))(bandRefusal(p, band)) })))(portBand(game, port)),
    rumors: [poiRumor(game, s, port), ...game.rumorsNear(port.x, port.y, 3)].filter((r): r is string => !!r),
    charts: chartView(game, s, port),
    sites: sitesNearPort(game, port).map((x) => siteView(game, s, x)),
    warehouse: {
      goods: { ...(p.warehouses[port.id] ?? {}) },
      volume: cargoVolume(p.warehouses[port.id] ?? {}),
      capacity: WAREHOUSE_VOLUME,
      rented: !!p.warehouses[port.id],
      rent: feeFor(ship, warehouseRent(p.level)),
    },
    materialDiscount: MODULE_MATERIALS,
    exchange: hasExchange(port)
      ? { forwards: forwardOffers(game, port).map((f) => forwardView(game, f)), orders: game.orders.filter((o) => o.portId === port.id && !o.closed).map((o) => orderView(o, s.accountId)) }
      : null,
    bank: bankView(p, port, ship),
    insurance: insuranceQuotes(game, s, port),
    duty: mods.duty,
    priceLeft: game.prices.on ? periodLeftSec(game) : 0, // the price period's end (priceseason.ts)
    dealOfDay: ship.rank('trd_local_contacts') >= 3 ? dealOfDay(game, port) : null,
    fence: portFence(game, ship, port),
    licence: port.faction in FACTION_DUTY ? { cost: feeFor(ship, licenceCost(p.level)), until: p.licences[port.faction as keyof typeof p.licences] ?? 0 } : null,
    pardonCost: port.faction === 'free' || port.faction === 'brokers' || port.faction === 'confederacy' ? pardonCost(p) : null,
  };
  // the goods her quests still want brought and she has not aboard (owner, 2026-10-21): the market's card for each
  const qb = questBuys(game, s, port);
  if (qb.length) view.questBuys = qb;
  const fv = ferryView(game, s, port.id); // owner, 2026-10-30: a hub port's «Переход» (ferry.ts)
  if (fv) view.ferry = fv;
  if (ship.hasFlag('market_sense')) {
    const intel: NonNullable<PortView['priceIntel']> = [];
    for (const pid in p.priceIntel) {
      if (pid === port.id) continue;
      const rec = p.priceIntel[pid];
      const other = game.portById(pid);
      if (!other) continue;
      for (const g in rec.sell) intel.push({ portId: pid, name: other.name, good: g as GoodId, sell: rec.sell[g as GoodId] ?? 0, ageSec: Math.round(game.now - rec.t) });
    }
    view.priceIntel = intel.sort((a, b) => b.sell - a.sell).slice(0, 40);
  }
  const legend = yardLegend(game, s, port);
  if (legend) view.legend = legend;
  const warrant = warrantView(s, port);
  if (warrant) view.warrant = warrant;
  return view;
}

export function recordIntel(game: Game, s: PlayerSession, port: Port): void {
  const ship = s.ship!;
  const market = game.markets.get(port.id);
  const own = ownMarket(game, s.profile!, port);
  if (!market || !own) return;
  const rows = marketRows(own, priceMods(ship, port, s.profile!, game.now, game));
  const sell: Partial<Record<GoodId, number>> = {}, buy: Partial<Record<GoodId, number>> = {}, stock: Partial<Record<GoodId, number>> = {}, trend: Partial<Record<GoodId, number>> = {};
  for (const r of rows) {
    sell[r.good] = r.sell;
    buy[r.good] = r.buy;
    stock[r.good] = r.stock;
    if (r.trend) trend[r.good] = Math.round(r.trend * 1000) / 1000;
  }
  // (the whole board she saw, for the port card: portinfo.ts)
  s.profile!.priceIntel[port.id] = { t: game.now, sell, buy, stock, trend, period: periodNow(game), ...demandOf(market, port.blackMarket) };
}

// ------------------------------------------------------------------ transactions

export function trade(game: Game, s: PlayerSession, port: Port, good: GoodId, qty: number): string | null {
  const ship = s.ship!;
  const p = s.profile!;
  if (!GOOD_IDS.includes(good)) return 'Unknown good';
  if (!Number.isInteger(qty) || qty === 0 || Math.abs(qty) > 500) return 'Bad quantity';
  const gm = ownGood(game, p, port, good); // her own stock (ownstock.ts): the world's market is not moved by her trade
  const def = GOODS[good];
  if (qty > 0) {
    if (def.contraband && ship.hasFlag('honest_merchant')) return 'An Honest Merchant does not carry contraband';
    // The one real reason, with its numbers (owner, 2026-10-21: a full hold buying rum was told «недостаточно на складе» —
    // the stock was checked before the room, and the five asked were more than the three the harbour had): not sold
    // here (where it is), the room (m³ wanted / free, the advisor's plan), the stock (how many there are), the silver.
    const no = goodBuyCheck(game, s, port, good, qty);
    if (no) {
      sendBuyFail(game, s, no.fail, no.msg);
      return no.msg;
    }
  }
  if (!gm) return `${port.name} does not trade ${GOODS[good].name}`;
  if (def.contraband && !port.blackMarket) return 'Contraband cannot be traded here';
  const mods = priceMods(ship, port, s.profile!, game.now, game);
  if (qty > 0) {
    const quoted = quoteBuy(good, gm, qty, mods);
    const levy = levyFor(game, port, quoted); // the governor's hundredth
    const price = quoted + levy;
    // (the governor's levy only on a sale made: a buy refused for room paid it to his guild out of nothing, docs/30)
    payLevy(game, port, levy);
    p.gold -= price;
    const prevQty = ship.cargo[good] ?? 0;
    const prevBasis = game.costBasis(s, good);
    ship.cargo[good] = prevQty + qty;
    game.setCostBasis(s, good, (prevBasis * prevQty + price) / (prevQty + qty));
    ownTrade(game, p, port, good, -qty);
    if (!gm.flat) noteBought(game, p, port.id, good, qty, price / qty); // (sold back here: no more than it cost, priceseason.ts)
    noteExoticPurchase(p, port, good, qty);
    // Forged Papers rank 2: the Brokers stamp what they sell you.
    if (def.contraband && port.faction === 'brokers' && ship.rank('smg_forged_papers') >= 2) p.smuggle.stamped[good] = (p.smuggle.stamped[good] ?? 0) + qty;
    game.db.ledger(s.accountId, 'buy', -price, `${qty} ${good} @ ${port.id}`);
    game.sendTo(s,{t:'deal_receipt',port:port.id,good,qty,gross:quoted,fees:levy,net:-price,basis:price});
    renownTrade(game, s, port, price); // the flag's deeds, the week's trade (docs/16 #26–27)
    return null;
  }
  // the ship's stores are never sold (owner, 2026-11-02): no buy-here-sell-there in them — save provisions to a town in
  // famine, at their base price (forum 101, 2026-11-17: «голод выкашивает население, а мы ничем не можем помочь»)
  if (good === 'provisions' && famineAt(game, port)) return famineRelief(game, s, port, -qty);
  if (isStore(good)) return STORE_NO_SALE;
  let n = -qty;
  const have = ship.cargo[good] ?? 0;
  if (have < n) return 'You do not carry that much';
  // Stolen goods: customs in lawful ports may seize them; black-market fences take a cut.
  const stolen = Math.min(p.stolen[good] ?? 0, have);
  let fenced = 0;
  if (stolen > 0 && portIsLawful(port)) {
    const exposed = Math.max(0, n - (have - stolen)); // clean units go on the counter first
    if (exposed > 0 && game.rng.chance(ship.hasFlag('false_bottom') ? 0.15 : 0.45)) {
      ship.cargo[good] = have - exposed;
      if (!ship.cargo[good]) delete ship.cargo[good];
      p.stolen[good] = stolen - exposed;
      game.addInfamy(ship, 6, 'selling stolen goods');
      game.adjustRepProfile(s, port.faction, -5);
      game.sendTo(s, { t: 'toast', msg: `Customs recognise plundered ${GOODS[good].name.toLowerCase()} — ${exposed} seized!`, kind: 'bad' });
      n -= exposed;
      if (n <= 0) return null;
    } else if (exposed > 0) p.stolen[good] = stolen - exposed;
  } else if (stolen > 0 && port.blackMarket) {
    fenced = Math.min(n, stolen);
    p.stolen[good] = stolen - fenced;
  } else if (stolen > 0) p.stolen[good] = Math.max(0, stolen - Math.max(0, n - (have - stolen)));
  if (!p.stolen[good]) delete p.stolen[good];
  // licences and the flooded market (the ship's stores: the harbour's buyback, flat)
  const full = quoteSell(good, gm, n, mods) * (gm.flat ? 1 : saleMul(game, s, port, good, n));
  const gross = Math.floor(full - (full / n) * fenced * 0.15);
  const levy = levyFor(game, port, gross); // the governor's hundredth
  const price = gross - levy;
  payLevy(game, port, levy);
  const basis = game.costBasis(s, good);
  ship.cargo[good] = (ship.cargo[good] ?? 0) - n;
  if (!ship.cargo[good]) delete ship.cargo[good];
  if (p.smuggle.stamped[good]) p.smuggle.stamped[good] = Math.max(0, p.smuggle.stamped[good]! - n);
  const exotic = exoticBonus(ship, p, port, good, n, price);
  const gilded = ship.hasFlag('fh_gilded_scale') && port.faction === 'league' ? Math.floor(price * 0.05) : 0; // the Gilded Scale
  // bought here lately: never back for more than it cost — no buy low, sell high in one port (priceseason.ts)
  const over = gm.flat ? 0 : sameportOver(game, p, port.id, good, n, price + exotic + gilded);
  p.gold += price + exotic + gilded - over;
  const share=taxSale(game, s, price);
  game.sendTo(s,{t:'deal_receipt',port:port.id,good,qty:-n,gross:gross+exotic+gilded,fees:levy+share+over,net:price+exotic+gilded-over-share,basis:basis*n}); // the guild's share
  ownTrade(game, p, port, good, n);
  const profit = price - over - basis * n;
  p.stats.tradeProfit += Math.max(0, profit);
  if (profit > 0) game.grantXp(s, silverXp(p.level, profit, s.ship?.shipLevel ?? 1), null); // docs/26: a trader's lesson by her waters' hour
  // Trade builds standing with the port's faction.
  game.adjustRepProfile(s, port.faction, Math.min(3, price / 1500) * (1 + tx(ship.stats, 'tradeRep')));
  game.db.ledger(s.accountId, 'sell', price, `${n} ${good} @ ${port.id}`);
  ownShipsTrade(game, s, price); // a merchant of her own shares in the trade (docs/15 item 4)
  onSale(game, s, port, good, n, profit);
  onEventSale(game, s, port, good, n);
  holidaySale(game, s, port, good, n); // League Day's seal (docs/12 P10 #18)
  noteSale(game, s, port, good, n);
  worldGoalSale(game, s, port, good, n); // the sea's goals of the week: goods delivered (docs/16 #32)
  if (profit > 0) seasonStat(game, s, 'trade', profit);
  renownTrade(game, s, port, price); // the flag's deeds, the week's trade (docs/16 #26–27)
  onSaleDeeds(game, s, port.id, good, n, price);
  game.checkDeliveries(s, port);
  pickupAfterSale(game, s, port); // a quest's goods on the quay come aboard once the room is made (owner, 2026-10-21)
  return null;
}

/** A famine in this port now (the sea's news «Blight in the fields…»: its provisions' price shocked up). */
export function famineAt(game: Game, port: Port): boolean {
  return (game.markets.get(port.id)?.goods.provisions?.shock ?? 1) > 1.05;
}

/** Provisions handed to a starving town: the base price each (never more than they cost anywhere), the port's faction's
 *  thanks, its shortage eased. */
export function famineRelief(game: Game, s: PlayerSession, port: Port, n: number): string | null {
  const ship = s.ship!, p = s.profile!;
  if (n <= 0) return 'Bad quantity';
  const have = Math.floor(ship.cargo.provisions ?? 0);
  if (have < n) return 'You do not carry that much';
  const price = n * GOODS.provisions.basePrice;
  ship.cargo.provisions = (ship.cargo.provisions ?? 0) - n;
  if (ship.cargo.provisions <= 1e-9) delete ship.cargo.provisions;
  p.gold += price;
  const gm = game.markets.get(port.id)?.goods.provisions;
  if (gm) gm.stock += n;
  game.adjustRepProfile(s, port.faction, Math.min(5, n / 20));
  game.db.ledger(s.accountId, 'sell', price, `${n} provisions (famine) @ ${port.id}`);
  game.sendTo(s, { t: 'toast', msg: `${port.name} thanks you: ${n} provisions for the hungry, ${price} silver.`, kind: 'good' });
  return null;
}

export function buyAmmo(game: Game, s: PlayerSession, port: Port, ammo: AmmoId, qty: number): string | null {
  const ship = s.ship!;
  if (!AMMO_IDS.includes(ammo) || !Number.isInteger(qty) || qty <= 0 || qty > 500) return 'Bad order';
  if (ammoPrice(game, port, ammo) <= 0) {
    // not sold here (owner, 2026-10-21): the nearest harbours that sell it
    const at = game.world.ports.filter((pt) => pt.id !== port.id && ammoPrice(game, pt, ammo) > 0).sort((a, b) => dist(a.x, a.y, ship.state.x, ship.state.y) - dist(b.x, b.y, ship.state.x, ship.state.y)).slice(0, 3);
    return at.length ? `Nobody here sells ${AMMO[ammo].name.toLowerCase()}: sold at ${at.map((pt) => pt.name).join(', ')}` : `Nobody here sells ${AMMO[ammo].name.toLowerCase()}`;
  }
  const cost = Math.ceil(ammoPrice(game, port, ammo) * qty);
  if (s.profile!.gold < cost) return lackSilver(cost, s.profile!.gold);
  s.profile!.gold -= cost;
  ship.ammo[ammo] += qty;
  game.db.ledger(s.accountId, 'ammo', -cost, ammo);
  return null;
}

export function hireCrew(game: Game, s: PlayerSession, port: Port, qty: number, prof: Profession = 'sailor', dregs = false): string | null {
  return hireTrade(game, s, port, prof, qty, dregs);
}

export function shipyardRepair(game: Game, s: PlayerSession): string | null {
  const ship = s.ship!;
  const cost = repairCost(ship);
  // Forum 2026-10-30 («как ремонтируются кораблики сопровождения?»): the one button mends the squadron too, at its price
  // shown beside her own (fleet.ts escortMends) — her own ship first, then the ships with her as far as the silver goes.
  if (cost <= 0) return escortRepairCost(game, s) > 0 ? (repairEscorts(game, s) > 0 ? null : `Repairs cost ${escortRepairCost(game, s)} silver`) : 'She is already sound';
  const p = s.profile!;
  // docs/30: short of the whole bill, the yard mends the hull as far as her silver goes (it sent a captain of 8 out at a
  // third of her hull with no silver for the yard, and the sharks finished her twice running).
  if (p.gold < cost) {
    const pay = Math.floor(p.gold);
    if (pay <= 0) return `Repairs cost ${cost} silver`;
    const share = pay / cost;
    p.gold -= pay;
    ship.hull = Math.min(ship.stats.hullMax, ship.hull + (ship.stats.hullMax - ship.hull) * share);
    ship.sails = Math.min(ship.stats.sailHpMax, ship.sails + (ship.stats.sailHpMax - ship.sails) * share);
    game.db.ledger(s.accountId, 'repair', -pay, `${ship.loadout.classId} part`);
    game.sendTo(s, { t: 'toast', msg: `The yard mends what your silver pays for: ${Math.round((ship.hull / ship.stats.hullMax) * 100)}% of the hull.`, kind: 'info' });
    return null;
  }
  p.gold -= cost;
  ship.hull = ship.stats.hullMax;
  ship.sails = ship.stats.sailHpMax;
  ship.rudderHp = 1;
  ship.gunsDisabled = { port: 0, starboard: 0 };
  // A new mast is stepped.
  if (ship.hasEffect('broken_mast')) ship.effects = ship.effects.filter((e) => e.id !== 'broken_mast' && e.id !== 'mast_wreck');
  ship.recompute(game.now);
  game.db.ledger(s.accountId, 'repair', -cost, ship.loadout.classId);
  repairEscorts(game, s);
  return null;
}

/** Yard Credit: −10% per rank on every shipyard bill. */
export function yardMul(ship: ShipEntity): number {
  return Math.max(0.5, 1 + tx(ship.stats, 'yardCost'));
}

/** A fitting that wants a bigger yard is fitted only there (Modular Refit: anywhere). */
export function fitsHere(ship: ShipEntity, port: Port, module: ModuleId): boolean {
  const yard = MODULES[module].yard;
  return !yard || port.shipyardTier >= yard || ship.hasFlag('modular_refit');
}

/** A faction's gun is cast only in its yards. */
export function castHere(port: Port, gun: GunId): boolean {
  const f = GUNS[gun].factions;
  return !f || f.includes(port.faction);
}

/** Highest level this ship may fit (Master Fitter: one fitting one level past its limit). */
export function moduleLimit(ship: ShipEntity, module: ModuleId): number {
  const def = MODULES[module];
  const over = ship.hasFlag('master_fitter') && (!ship.loadout.overfit || ship.loadout.overfit === module) ? 1 : 0;
  return def.maxLevel + over;
}

export function shipyardModule(game: Game, s: PlayerSession, port: Port, module: ModuleId): string | null {
  const ship = s.ship!;
  const def = MODULES[module];
  if (!def) return 'Unknown module';
  if (def.blueprint && !s.profile!.blueprints.includes(module)) return 'No yard can build that without the plans';
  if (module === 'figurehead_kraken' && port.shipyardTier < 2 && !ship.hasFlag('modular_refit')) return 'This yard has no carver for that';
  if (!fitsHere(ship, port, module)) return `Only a yard of rank ${def.yard} or better can fit the ${def.name}`;
  const level = ship.loadout.modules[module] ?? 0;
  if (level >= moduleLimit(ship, module)) return 'Already fully fitted';
  const full = Math.round(moduleCost(module, level + 1, ship.cls.tier) * yardMul(ship));
  // Materials you bring (hold first, then your warehouse here) knock up to 30% off the yard's price.
  const need = MODULE_MATERIALS[module];
  const wh = s.profile!.warehouses[port.id] ?? {};
  const avail = need ? Math.min(need.units, Math.floor(ship.cargo[need.good] ?? 0) + Math.floor(wh[need.good] ?? 0)) / need.units : 0;
  const cost = Math.round(full * (1 - 0.3 * avail));
  if (s.profile!.gold < cost) return lackMore(`Needs ${cost} silver`, cost, s.profile!.gold);
  if (avail > 0) supplyMaterials(s, port, module);
  s.profile!.gold -= cost;
  ship.loadout.modules[module] = level + 1;
  if (level + 1 > def.maxLevel) ship.loadout.overfit = module;
  // Masterwork: a fitting may come out Excellent (bonus +50%).
  const excellent = 0.05 + tx(ship.stats, 'masterwork');
  if (!(ship.loadout.excellent ?? []).includes(module) && game.rng.chance(excellent)) {
    ship.loadout.excellent = [...(ship.loadout.excellent ?? []), module];
    game.sendTo(s, { t: 'toast', msg: `The yard outdid itself: ${def.name} is Excellent work.`, kind: 'good' });
  }
  const hullFrac = ship.hull / ship.stats.hullMax;
  ship.recompute(game.now);
  ship.hull = Math.round(ship.stats.hullMax * hullFrac);
  game.db.ledger(s.accountId, 'module', -cost, module);
  return null;
}

/** What the yard charges to take out the top level of a fitting: 10% of its price (Modular Refit: nothing). The level is
 *  gone — no refund and no store keeps fittings (the yard's card says so before the tap, Нефигугум, post 26). */
export function unfitFee(ship: ShipEntity, module: ModuleId): number {
  const level = ship.loadout.modules[module] ?? 0;
  return ship.hasFlag('modular_refit') || level <= 0 ? 0 : Math.round(moduleCost(module, level, ship.cls.tier) * 0.1 * yardMul(ship));
}

/** Take out one level of a fitting: the yard charges 10% of its price; Modular Refit does it for nothing. */
export function shipyardUnfit(game: Game, s: PlayerSession, module: ModuleId): string | null {
  const ship = s.ship!;
  const level = ship.loadout.modules[module] ?? 0;
  if (!MODULES[module] || level <= 0) return 'Nothing fitted there';
  const cost = unfitFee(ship, module);
  if (s.profile!.gold < cost) return lackMore(`Taking it out costs ${cost} silver`, cost, s.profile!.gold);
  s.profile!.gold -= cost;
  if (cost) game.db.ledger(s.accountId, 'module', -cost, `unfit:${module}`);
  if (level - 1 > 0) ship.loadout.modules[module] = level - 1;
  else delete ship.loadout.modules[module];
  if (ship.loadout.overfit === module && level - 1 <= MODULES[module].maxLevel) delete ship.loadout.overfit;
  if (level - 1 <= 0 && ship.loadout.excellent) ship.loadout.excellent = ship.loadout.excellent.filter((m) => m !== module);
  const hullFrac = ship.hull / ship.stats.hullMax;
  ship.recompute(game.now);
  ship.hull = Math.round(ship.stats.hullMax * hullFrac);
  return null;
}

/** Legendary Keel: lay it in this hull class (once per 7 days). */
export function layKeel(game: Game, s: PlayerSession): string | null {
  const ship = s.ship!;
  const p = s.profile!;
  if (!ship.hasFlag('legendary_keel')) return 'You need the Legendary Keel talent';
  if (p.keel?.classId === ship.loadout.classId) return 'She already has it';
  if (p.keel && game.now - p.keel.since < 7 * 86400) return `The keel can be moved in ${Math.ceil((7 * 86400 - (game.now - p.keel.since)) / 86400)} days`;
  p.keel = { classId: ship.loadout.classId, since: game.now };
  syncKeel(game, s);
  return null;
}

export function syncKeel(game: Game, s: PlayerSession): void {
  const ship = s.ship;
  if (!ship) return;
  const want = ship.hasFlag('legendary_keel') && s.profile!.keel?.classId === ship.loadout.classId;
  if (!!ship.loadout.keel === want) return;
  ship.loadout.keel = want || undefined;
  const hullFrac = ship.hull / ship.stats.hullMax;
  ship.recompute(game.now);
  ship.hull = Math.round(ship.stats.hullMax * hullFrac);
}

export function shipyardGuns(game: Game, s: PlayerSession, port: Port, side: Side, gun: GunId): string | null {
  const ship = s.ship!;
  const def = GUNS[gun];
  if (!def || (side !== 'port' && side !== 'starboard')) return 'Unknown gun';
  if (def.minTier > ship.cls.tier) return `${ship.cls.name} decks cannot carry ${def.name}s`;
  if (def.minTier > Math.max(1, port.shipyardTier)) return 'This yard cannot supply that gun';
  if (!castHere(port, gun)) return `${port.name} does not cast the ${def.name}`;
  const old = GUNS[ship.loadout.guns[side]];
  if (old.id === gun) return 'Already mounted';
  const n = ship.stats.gunsPerSide;
  const cost = Math.max(0, Math.round((def.price * n - old.price * n * 0.5) * yardMul(ship)));
  if (s.profile!.gold < cost) return lackMore(`Needs ${cost} silver`, cost, s.profile!.gold);
  s.profile!.gold -= cost;
  if (cost) game.db.ledger(s.accountId, 'guns', -cost, gun);
  ship.loadout.guns[side] = gun;
  ship.gunsDisabled[side] = 0;
  ship.recompute(game.now);
  return null;
}

/** A new hull from the yard. `keepOld` («Купить и оставить старый на причале», forum 2026-10-30): the ship she sails goes
 *  to a berth here with all her fittings instead of being traded in; `force`: the men the new hull has no hammocks for are
 *  paid off (asked first). */
export function shipyardBuy(game: Game, s: PlayerSession, port: Port, classId: ShipClassId, keepOld = false, force = false): string | null {
  const ship = s.ship!;
  const def = SHIP_CLASSES[classId];
  if (!def || !def.purchasable) return 'Not for sale';
  if (def.tier > port.shipyardTier + careerYardBonus(s.profile!, port.faction)) return `${port.name} cannot build a ${def.name}`;
  if (def.factions && !def.factions.includes(port.faction)) return `Only ${def.factions.join(', ')} yards build the ${def.name}`;
  if (classId === ship.loadout.classId) return 'You already sail one';
  const unknown = researchWhy(s.profile!, classId); // the yard's tree of hulls (docs/20)
  if (unknown) return unknown;
  const refitting = refitHolds(game, s.profile!);
  if (refitting) return refitting; // the yard has her on the ways
  // Canon D12: a hull comes at her class's first level, and the captain must be up to it.
  const needLv = captainLevelFor(levelRange(classId)[0]);
  if (s.profile!.level < needLv) return `Captain level ${needLv} is needed to command a ${def.name}`;
  const warrant = warrantWhyFor(s.profile!, classId); // owner, 2026-11-23: ⚓9–10 under the Admiralty's warrant
  if (warrant) return warrant;
  if (ship.loadout.legendary) return 'Berth your legendary ship before you buy another hull';
  const p = s.profile!;
  // A hull bought for doubloons is never traded in for silver (docs/02 §1.A.9): she goes to a berth at this quay, her
  // gear and her mount with her, and the yard's hull is paid in full.
  const keep = !!ship.cls.premium || keepOld;
  if (keep && berthsFull(p)) return berthsFullWhy(p);
  const tradeIn = keep ? 0 : Math.round(shipValue(ship) * 0.6);
  const cost = Math.max(0, def.price - tradeIn);
  if (p.gold < cost) return lackMore(`Needs ${cost} silver after trade-in`, cost, p.gold);
  const gun = defaultGunFor(def);
  const newLoadout: ShipLoadout = { classId, name: ship.loadout.name, guns: { port: gun, starboard: gun }, modules: {}, mount: def.fixedMount };
  // Her army goes across with her: men past the new hull's hammocks are asked about first (forum 2026-10-30) — and never
  // paid off (forum, Эдуард, post 72): kept, the old ship keeps them aboard at her berth; traded in, they wait ashore
  // here ASHORE_DAYS and sign on again free in the tavern when there is room.
  const fit = berthFit(s, newLoadout);
  if (fit.menOver > 0 && !force) return `${fit.menOver} ${BERTH_MEN_ASK}`;
  const back = keep ? null : takeGearBack(p, ship.loadout); // the old hull's gear comes ashore into the locker
  if (back) return back;
  p.gold -= cost;
  const oldName = ship.loadout.name;
  const left = fit.menOver > 0 ? ship.loseMen(fit.menOver) : [];
  if (keep) p.berths.push({ port: port.id, loadout: ship.loadout, hull: ship.hull / Math.max(1, ship.stats.hullMax), ...(left.length ? { army: armyTidy(left) } : {}) });
  // The old deck mount is sold back to the yard.
  else if (ship.loadout.mount) {
    const back = Math.round(MOUNTS[ship.loadout.mount].price * 0.4);
    p.gold += back;
    game.db.ledger(s.accountId, 'mount_sold', back, ship.loadout.mount);
  }
  ship.loadout = newLoadout;
  p.loadout = newLoadout;
  ship.gunsDisabled = { port: 0, starboard: 0 };
  ship.recompute(game.now);
  if (left.length) {
    const n = armyMen(left);
    if (keep) game.toastShip(ship, `${n} men stay aboard the ${oldName} at the berth: they come back aboard when you change into her again.`, 'info');
    else {
      landMen(game, p, port.id, left);
      game.toastShip(ship, `${n} of your men go ashore here: they wait in the tavern ${ASHORE_DAYS} days and sign on again free when there is room.`, 'info');
    }
  }
  ship.hull = ship.stats.hullMax;
  ship.sails = ship.stats.sailHpMax;
  ship.rudderHp = 1;
  if (cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul) > ship.stats.holdVolume) {
    // Excess cargo is sold to the yard at a poor price rather than silently vanishing.
    let excess = cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul) - ship.stats.holdVolume;
    let dumped = 0;
    for (const id of Object.keys(ship.cargo) as GoodId[]) {
      while (excess > 0 && (ship.cargo[id] ?? 0) > 0) {
        ship.cargo[id]! -= 1;
        excess -= GOODS[id].volume;
        const back = isStore(id) ? 0 : Math.floor(GOODS[id].basePrice * 0.5); // (the stores: not sold, only left)
        p.gold += back;
        dumped += back;
      }
      if (!ship.cargo[id]) delete ship.cargo[id];
    }
    if (dumped) game.db.ledger(s.accountId, 'dumped_cargo', dumped, classId);
  }
  game.db.ledger(s.accountId, 'ship', -cost, classId);
  return null;
}

/** Black Ledger: the Brokers keep a hot contraband run for their own. */
function hotRun(game: Game, s: PlayerSession, port: Port): Contract[] {
  const ship = s.ship!;
  const p = s.profile!;
  if (!ship.hasFlag('black_ledger') || port.faction !== 'brokers') return [];
  if (p.smuggle.hotRun && p.smuggle.hotRun.expiresAt > game.now) return [p.smuggle.hotRun];
  // (owner, 2026-10-23: no run over 3 km on the sea route — «никто за 6-10 и тем более 20 км никуда не поплывет»)
  const dests = game.world.ports.filter((q) => q.blackMarket && q.id !== port.id && !q.raft && linked(game.world, port, q));
  if (!dests.length) return [];
  const dest = dests[Math.floor(game.rng.float() * dests.length)];
  const good: GoodId = game.rng.chance(0.5) ? 'dreamleaf' : 'cursed_relics';
  const qty = game.rng.int(6, 16);
  const d = dist(dest.x, dest.y, port.x, port.y);
  p.smuggle.hotRun = {
    id: `hot${game.allocId()}`, kind: 'delivery', title: `Hot run: ${qty} ${GOODS[good].name} to ${dest.name}`, fromPort: port.id, toPort: dest.id, good, qty,
    reward: Math.round(qty * GOODS[good].basePrice * (0.6 + d / 25000)), ...contractUnits('delivery', 1.2 * d / CONTRACT_LEG), expiresAt: game.now + 1800 + d / 5,
    description: 'The Brokers want this moved quietly. No questions, no receipts, a fat purse.',
  };
  return [p.smuggle.hotRun];
}

/** Ledger Keeper: port fees −15% per rank. */
export function feeFor(ship: ShipEntity, fee: number): number {
  return Math.round(fee * Math.max(0, 1 + tx(ship.stats, 'dutyMul')));
}

export function buyLicence(game: Game, s: PlayerSession, port: Port): string | null {
  const p = s.profile!;
  if (!(port.faction in FACTION_DUTY)) return 'This harbour levies no duties to be licensed against';
  if (wantedLevel(p.infamy) >= 2) return 'The clerks will not license a wanted captain';
  const cost = feeFor(s.ship!, licenceCost(p.level));
  if (p.gold < cost) return lackMore(`A licence costs ${cost} silver`, cost, p.gold);
  p.gold -= cost;
  const f = port.faction as keyof typeof p.licences;
  p.licences[f] = Math.max(game.now, p.licences[f] ?? 0) + LICENCE_SEC;
  game.db.ledger(s.accountId, 'licence', -cost, port.faction);
  return null;
}

export function pardon(game: Game, s: PlayerSession, port: Port): string | null {
  if (!(port.faction === 'free' || port.faction === 'brokers' || port.faction === 'confederacy')) return 'No one here sells pardons';
  const p = s.profile!;
  if (p.infamy < 20) return 'You are not wanted';
  const cost = pardonCost(p);
  if (p.gold < cost) return lackMore(`Forged letters of pardon cost ${cost} silver`, cost, p.gold);
  p.gold -= cost;
  p.infamy = 10;
  game.db.ledger(s.accountId, 'pardon', -cost, port.id);
  return null;
}

// ------------------------------------------------------------------ contracts

let contractSeq = 1;

/** A contract's worth (docs/26): its units of her own level's ship sunk — letters and deliveries by their legs of the
 *  usual length, a bounty by its ships, an urgent one twice — and the experience a captain of the first level sees. */
function contractUnits(kind: 'courier' | 'delivery' | 'bounty', n: number): { xp: number; units: number } {
  const units = Math.round((contractXp(1, kind, n) / xpUnit(1)) * 100) / 100;
  return { xp: lumpXp(1, units), units };
}

/** The ⚓ of a port's waters (the middle of its square's band): what its bounties pay by (docs/31 §9). */
function watersShip(game: Game, port: Port): number {
  const b = sectorAt(game.world, port.x, port.y).band;
  return Math.round((b[0] + b[1]) / 2);
}

export function generateContracts(game: Game, port: Port): Contract[] {
  const out: Contract[] = [];
  const rng = game.rng;
  const now = game.now;
  // the harbours a letter or a cargo is sent to: within a chain's leg on the sea route, there and back (owner, 2026-10-23)
  const others = game.world.ports.filter((p) => p.id !== port.id && !p.raft && linked(game.world, port, p));
  const lawful = FACTIONS[port.faction].lawful;
  for (let i = 0; i < 4; i++) {
    const kind = rng.weighted<Contract['kind']>([['delivery', 3], ['courier', 1.5], ['bounty', lawful ? 2 : 0.2]]);
    if (kind === 'bounty') {
      const kills = rng.int(1, 3);
      out.push({
        id: `c${contractSeq++}`, kind, title: `Bounty: ${kills} pirate ship${kills > 1 ? 's' : ''}`, fromPort: port.id, targetFaction: 'confederacy', kills, progress: 0,
        reward: Math.round(bountyPay(watersShip(game, port), kills, rng.float()) * game.econRewardMul), ...contractUnits('bounty', kills), expiresAt: now + 3600, // the bounty by the port's waters (docs/31 §9: was 320 a ship)
        description: `The ${FACTIONS[port.faction].short} pays for every Red Tide hull sunk or taken. Bring proof — or don't come back.`,
      });
      continue;
    }
    if (!others.length) continue;
    const dest = rng.pick(others);
    const d = dist(dest.x, dest.y, port.x, port.y);
    if (kind === 'courier') {
      out.push({
        id: `c${contractSeq++}`, kind, title: `Sealed letters to ${dest.name}`, fromPort: port.id, toPort: dest.id,
        reward: Math.round((120 + d / 55) * game.econRewardMul), ...contractUnits('courier', d / CONTRACT_LEG), expiresAt: now + 1800 + d / 8,
        description: `Wax-sealed dispatches for ${dest.name}. No questions, no delays.`,
      });
      continue;
    }
    const wants = Object.keys(dest.profile.consumes).filter((g) => !GOODS[g as GoodId].contraband && !isStore(g)) as GoodId[]; // (no stores: they are not traded)
    if (!wants.length) continue;
    const good = rng.pick(wants);
    const qty = rng.int(6, 18);
    out.push({
      id: `c${contractSeq++}`, kind: 'delivery', title: `Deliver ${qty} ${GOODS[good].name} to ${dest.name}`, fromPort: port.id, toPort: dest.id, good, qty,
      reward: Math.round(qty * GOODS[good].basePrice * (0.35 + d / 30000) * game.econRewardMul), ...contractUnits('delivery', d / CONTRACT_LEG), expiresAt: now + 2400 + d / 6,
      description: `${dest.name} is short of ${GOODS[good].name.toLowerCase()}. Buy it anywhere — the buyer pays on delivery, on top of market price.`,
    });
  }
  // Errands (owner, 2026-09-29: short jobs with a clock): ten minutes, paid double — letters to the next harbour,
  // and in the wild waters a rover seen off the harbour mouth.
  const nearby = others;
  if (nearby.length) {
    const dest = nearby.reduce((a, b) => (dist(a.x, a.y, port.x, port.y) < dist(b.x, b.y, port.x, port.y) ? a : b));
    const d = dist(dest.x, dest.y, port.x, port.y);
    out.push({
      id: `c${contractSeq++}`, kind: 'courier', title: `Urgent: sealed letters to ${dest.name}`, fromPort: port.id, toPort: dest.id,
      reward: Math.round((240 + d / 25) * game.econRewardMul), ...contractUnits('courier', 2 * d / CONTRACT_LEG), expiresAt: now + 600,
      description: 'Ten minutes, and the dispatch is worth nothing. The quickest captain in port is paid double.',
    });
  }
  if (REGIONS[port.region].safety !== 'safe') {
    out.push({
      id: `c${contractSeq++}`, kind: 'bounty', title: 'Urgent bounty: 1 pirate ship', fromPort: port.id, targetFaction: 'confederacy', kills: 1, progress: 0,
      reward: Math.round(hourSilver(watersShip(game, port)) * (URGENT_BOUNTY_SHARE + 0.02 * rng.float()) * game.econRewardMul), ...contractUnits('bounty', 2), expiresAt: now + 600, // (docs/31 §9: was 520–640)
      description: 'A rover was sighted off the harbour mouth. Sink or take her within ten minutes.',
    });
  }
  return out;
}

// ------------------------------------------------------------------ cartography: information is a resource

/** Silver a cartographer pays for a fresh chart of one island. */
export function islandChartValue(is: Island, port: Port): number {
  const strange = REGIONS[is.region].strangeness;
  let v = 8 + Math.min(40, is.radius / 25) + strange * 60;
  for (const f of is.features) v += f === 'ruins' || f === 'shrine' ? 20 : f === 'wreck' || f === 'cache' ? 12 : f === 'pearl_bank' || f === 'mine' ? 10 : 4;
  v *= is.region === port.region ? 1.4 : 0.7;
  if (port.faction === 'brokers') v *= 1.5; // the Fog Brokers trade in information
  return Math.round(v);
}

function sellableCharts(game: Game, s: PlayerSession, port: Port): Island[] {
  const sold = new Set(s.profile!.chartSales[port.id] ?? []);
  // Copies of bought charts are worthless to a cartographer: only first-hand surveys sell.
  for (const id of s.profile!.chartsBought) sold.add(id);
  const out: Island[] = [];
  for (const id of s.discovered) {
    const is = game.world.islands[id];
    if (!is || is.portId || sold.has(id)) continue;
    out.push(is);
  }
  return out;
}

/** Undiscovered islands a cartographer here can sell for a region, closest to the port first. */
/** A hidden cove keeps its island off every chart sold in port (but its own people know the way). */
function coveHidden(game: Game, islandId: number, accountId: number): boolean {
  // docs/29: any captain's own island here with a cove (her own excepted), or a lease's.
  const all = [game.holdings.get(game, islandId), ...game.holdings.onIsland(game, islandId)];
  return !all.some((h) => h && mayUse(game, h, accountId)) && all.some((h) => !!h && h.buildings.some((b) => b.id === 'hidden_cove'));
}

/** The islands a sea's chart inks in: the fifteen nearest she has not charted (`paid`: what the price is reckoned on),
 *  then the sea's shipyards she has not found (they come with it). */
function chartForRegion(game: Game, s: PlayerSession, port: Port, region: RegionId): Island[] & { paid: Island[] } {
  const open = (is: Island) => is.region === region && !is.minor && !is.hidden && !s.discovered.has(is.id) && !coveHidden(game, is.id, s.accountId);
  const list = game.world.islands
    .filter(open)
    .sort((a, b) => dist(a.x, a.y, port.x, port.y) - dist(b.x, b.y, port.x, port.y))
    .slice(0, 15);
  const paid = [...list];
  // Forum post 68 (Эдуард: «если игроку лень исследовать, он может купить карту региона, вот тогда и открыть данные
  // островов»): the chart of a sea has every shipyard of it inked in — the chart's «Верфи» shows a yard only once found.
  const have = new Set(list.map((is) => is.id));
  for (const p of game.world.ports) {
    if (p.region !== region || p.shipyardTier <= 0 || p.raft) continue;
    const is = game.world.islands[p.islandId];
    if (is && !have.has(is.id) && open(is)) {
      have.add(is.id);
      list.push(is);
    }
  }
  return Object.assign(list, { paid });
}

/** Forum post 68: the sea's charts ×2 (the tester's own ask: «только цену лучше поднять»). */
export const CHART_PRICE_MUL = 2;

function chartRegions(port: Port): RegionId[] {
  return REGION_IDS.filter((r) => r === port.region || dist(REGIONS[r].center[0], REGIONS[r].center[1], port.x, port.y) < 42000);
}

export function chartPrice(list: Island[], port: Port): number {
  return Math.round((list.reduce((a, is) => a + islandChartValue(is, port), 0) * 0.8 + 40) * CHART_PRICE_MUL);
}

export function chartView(game: Game, s: PlayerSession, port: Port): PortView['charts'] {
  const sellable = sellableCharts(game, s, port);
  return {
    sellable: sellable.length,
    sellValue: sellable.reduce((a, is) => a + islandChartValue(is, port), 0),
    offers: chartRegions(port)
      .map((region) => {
        const list = chartForRegion(game, s, port, region);
        const price = chartPrice(list.paid, port);
        return { region, name: `Chart of ${REGIONS[region].name}`, islands: list.length, price };
      })
      .filter((o) => o.islands > 0),
  };
}

export function sellCharts(game: Game, s: PlayerSession, port: Port): string | null {
  const list = sellableCharts(game, s, port);
  if (!list.length) return 'The cartographer already has everything you know';
  const value = Math.round(list.reduce((a, is) => a + islandChartValue(is, port), 0) * (s.ship!.hasFlag('appraiser') ? 1.15 : 1) * (1 + 0.15 * s.ship!.rank('exp_cartographer')) * (s.ship!.hasFlag('exotic_goods') ? 1.15 : 1));
  const p = s.profile!;
  (p.chartSales[port.id] ??= []).push(...list.map((is) => is.id));
  p.gold += value;
  game.grantXp(s, silverXp(p.level, value, s.ship!.shipLevel), null);
  game.db.ledger(s.accountId, 'charts_sold', value, `${list.length} islands @ ${port.id}`);
  game.sendTo(s, { t: 'toast', msg: `The cartographer copies ${list.length} of your charts: +${value} silver.`, kind: 'gold' });
  return null;
}

export function buyChart(game: Game, s: PlayerSession, port: Port, region: RegionId): string | null {
  if (!chartRegions(port).includes(region)) return 'No chart of those waters here';
  const list = chartForRegion(game, s, port, region);
  if (!list.length) return 'You already know everything this chart shows';
  const price = chartPrice(list.paid, port);
  const p = s.profile!;
  if (p.gold < price) return lackMore(`The chart costs ${price} silver`, price, p.gold);
  p.gold -= price;
  // Bought knowledge charts the islands but earns no discovery experience — you did not sail there.
  for (const is of list) game.chartIsland(s, is);
  // (a yard's quay out of the fog too, so the chart's «Верфи» shows it: forum post 68)
  const inked = new Set(list.map((is) => is.id));
  for (const yp of game.world.ports) if (yp.region === region && yp.shipyardTier > 0 && inked.has(yp.islandId)) fogReveal(game, s, yp.x, yp.y, 1200);
  p.chartsBought.push(...list.map((is) => is.id));
  game.db.ledger(s.accountId, 'chart_bought', -price, `${region} @ ${port.id}`);
  game.sendTo(s, { t: 'toast', msg: `${list.length} islands inked onto your chart.`, kind: 'info' });
  return null;
}

/** «Ваши люди на берегу» (forum post 72): her men waiting in this port, and till when. */
function ashoreView(game: Game, p: Profile, port: string): Pick<TavernView, 'ashore'> {
  const a = ashoreHere(game, p, port);
  return a ? { ashore: { n: armyMen(a.army), until: a.until } } : {};
}

function tavernView(game: Game, port: Port, p: Profile, ship: ShipEntity, s?: PlayerSession): TavernView {
  const t = tavernOf(game, port);
  const costs = {} as Record<Profession, number>;
  for (const k of PROFESSIONS) costs[k] = recruitCost(game, port, p, k, ship);
  return {
    shanty: shanty(game),
    dice: { tables: openTables(game, port.id), week: weekBoard(game), davy: !!s && diceAvailableDavy(game, s) },
    maps: s ? boardView(game, s, port.id) : [],
    pets: petOffers(game, port.id), // two of four, or on a holiday the fair (docs/12 P10 #18)
    stars: Math.round(t.stars * 10) / 10,
    stock: Object.fromEntries(Object.entries(t.stock).map(([k, v]) => [k, Math.floor(v ?? 0)])),
    costs,
    officers: t.officers.map((o) => ({ ...o, taken: t.hired.includes(o.id) || (!!o.unique && (p.company.uniquesGone.includes(o.unique) || p.company.officers.some((x) => x.unique === o.unique))) })),
    pressGang: REGIONS[port.region].safety === 'lawless',
    dregs: REGIONS[port.region].safety === 'lawless' && ship.rank('cmd_press_gang') >= 2,
    ...ashoreView(game, p, port.id),
  };
}
