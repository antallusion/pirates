// The authoritative game server: owns the world, runs the fixed-rate simulation, manages sessions,
// interest management, snapshots and persistence. Systems live in sibling modules.

import { warrantHandIn, warrantRefundEarly, warrantSeen } from './warrant.ts';
import { FISH_FOOD, cookKeeps, eatFish, foodAboard, isleLarder } from './larder.ts';
import { stepShipFix } from './shipfix.ts';
import { stepIsleFix } from './islefix.ts';
import { stepOnceLetters } from './onceletters.ts';
import { stepCargoFix } from './cargofix.ts';
import { stepCrewFix } from './crewfix.ts';
import { stepDescentFix } from './descentfix.ts';
import { stormSails } from '../../../shared/src/data/adrift.ts';
import { crewAwayOnLogin } from './crewaway.ts';
import { DOCK_SLOW, LANDING_R, REACH_DOCK, REACH_SLACK, hullOf } from '../../../shared/src/data/reach.ts';
import { dockWithin } from '../../../shared/src/world/dock.ts';
import { lackMore } from '../../../shared/src/data/buyfail.ts';
import { provisionsPerMinute } from '../../../shared/src/data/voyage.ts';
import { chatCommand, chatFromAfar, chatHist, chatIn, chatOnLogin, chatPrune, chatRead, chatSave, CHAT_SAVE_EVERY, chatReport, cleanChat, guildSay } from './chat.ts'; // docs/28
import { callOn, drink, hallView, invite, sign } from './guests.ts';
import { lookOf, setLook, unlockDeed } from './looks.ts';
import { cosMessage, cosWire, dressShip, forgetCos, sendCos, stepCosmetics } from './cosmetics.ts'; // docs/32 §12
import { fatesOnDock, fulfilRequest, stepFates } from './fates.ts';
import { dutchmanSunk, stepDutchman } from './dutchman.ts';
import { nailCoin, omenBroken, omenKept, sendOmen, stepOmens } from './omens.ts';
import { nameWonder, stepWonders } from './wonders.ts';
import { answerMapOffer, boardAction, buryChest, sellMap } from './chests.ts';
import { stepBottles, throwBottle } from './bottles.ts';
import { regattaSignUp, sendRegatta, stepRegatta } from './regatta.ts';
import { forgeStorm, stepStorms } from './storms.ts';
import { buyWare as buyServiceWare, enlist, flyLivery, resign, serviceKill, serviceOnDock, serviceView, stepService, takeOrder } from './marque.ts';
import { diceBid, diceJoin, diceLeave, diceLiar, diceOpen, diceStart, stepDice } from './dice.ts';
import { catAboard, petAction, petsOnDock, stepPets } from './pets.ts';
import { companionAction, stepCompanions } from './companion.ts';
import { nemesisSankYou } from './nemesis.ts';
import { sendTattoos, setTattoo, stepTattoos, takeChoice, tattooCount } from './tattoos.ts';
import { caravanOrder, caravanShipLost, claimBerths, launchCaravan, sendCaravans, stepCaravans } from './caravans.ts';
import type { TownId } from '../../../shared/src/data/town.ts';
import { raze } from './raze.ts'; // pulling a building down (owner, 2026-10-28)
import { baseView, collectYard, moveTo, orderBarge, depositTreasury, unloadToYard, withdrawTreasury, speedup, startBuild, upgradeAt } from './base.ts';
import { fogFlush, fogInit, fogReveal, fogSecond, scoutMessage, stepScoutNotices } from './fog.ts'; // the fog of war and the scouts (owner, 2026-10-17)
import { ownShipsKill, shipBuild, shipLaunch, shipRecall, shipRepair, shipUpgrade, squadronOf, stepOwnShips } from './baseships.ts';
import { abandonIsland, claimPrompt, raidPointer, robIsland } from './baseclaim.ts';
import { assignResident, buyIsland, estateView, isleForge, foundOutpost, goHome, hireResident, isleLevelUp, outpostOrder, ownIsland, settleRefugees, stepEstate, visitHall } from './estate.ts';
import { stepPods } from './omenpod.ts';
import { appraise, bribeClerk, buyTip, demandTribute, escortOffer, raidFate, raidKill, signEscort, stepRaiding } from './raiding.ts';
import { payInformant, stepWanted, wantedKill } from './wanted.ts';
import { beastSecond, beastSlain, huntOrder, sheltered, stepBeasts } from './beasts.ts';
import { castNet, dropDeepLine, endFight, endHaul, haulTrap, saltCatch, setTrap, stepFishing } from './fishing.ts';
import { chooseEncounter, stepDirector } from './director.ts';
import { stepSeaLife } from './sealife.ts';
import { compassPoint, localTraffic, stepTraffic } from './traffic.ts';
import { callClosed, onNpcHit, raiderSunk } from './npcwars.ts';
import { buyWare, equip, mendGear, reforgeItem, rollDrop, salvageItem, sellItem, takeItem, temperItem, unequip, wearOnSinking } from './gear.ts';
import type { Item } from '../../../shared/src/data/items.ts';
import { STASH_SIZE } from '../../../shared/src/data/items.ts';
import { ADM_REFIT_HINT, ADM_REFIT_WORDS, orderRefit, refitHolds, stepRefit } from './refit.ts';
import { clampLevel, ladder, levelRange, npcSkill } from '../../../shared/src/data/shiplevel.ts';
import { ALPHA_OVER as ALPHA_OVER_RAM, alphaShare, npcSeaScale } from '../../../shared/src/data/seabalance.ts';
import { RAM_SHARE, TORN_RIGGING, volleyShare } from '../../../shared/src/data/seaskill.ts';
import { XP_UNITS, contractPay, hourSilver, pointsXp, prizeXp, shipBandOf, xpGap } from '../../../shared/src/data/xpcurve.ts';
import { WRECK_SHARE } from '../../../shared/src/data/silverpay.ts';
import { RELEASE_CREW, SCUTTLE_SINK_SEC, SINK_CREW, outcomeCrew, releaseSilver, wreckTimber } from '../../../shared/src/data/outcome.ts';
import type { OutcomeFate, OutcomeNums } from '../../../shared/src/data/outcome.ts';
import { owedByRole, payOwed, regionCounts, replaceDefeated, underRegion } from './density.ts'; // owner, 2026-10-18: the sea's density kept whatever is sunk
import { ceasefireMessage } from './ceasefire.ts'; // owner, 2026-10-18: a ceasefire bought
import { generateIslandJobs, generateQuests } from '../../../shared/src/data/questgen.ts';
import { QUESTS_BY_ID, registerArcs, registerIslandJobs, registerJobs } from '../../../shared/src/data/quests.ts';
import { generateLairJobs } from '../../../shared/src/data/lairquests.ts';
import { generateArcs } from '../../../shared/src/data/questarcs.ts';
import { acceptCampaign, campaignLairCost, campaignLevelUp, campaignPassage, campaignNext, campaignPlaces, campaignView, initCampaign } from './campaign.ts'; // docs/36
import { registerElitePorts } from '../../../shared/src/data/elite.ts';
import { restAfter } from '../../../shared/src/data/rested.ts';
import { pushTasks, stepTasks, taskSalvage } from './worldtasks.ts';
import {
  DAY_LENGTH_SEC,
  CHUNK_STREAM_RADIUS, INTEREST_RADIUS, LOOT_LIFETIME_SEC, SNAP_CROWD, SNAP_CROWD_EVERY, SNAP_MID, SNAP_NEAR, SNAP_RANK_MID, SNAP_RANK_NEAR, LOGOUT_TIMER_SEC, PORT_DOCK_RADIUS, PROTOCOL_VERSION,
  SAIL_STEPS, SNAPSHOT_EVERY_TICKS, TICK_DT, WORLD_SEED, WORLD_SIZE, isNight, xpForLevel, SPEED_SCALE } from '../../../shared/src/constants.ts';
import { CAPTAINS, CAPTAIN_IDS } from '../../../shared/src/data/captains.ts';
import type { CaptainId } from '../../../shared/src/data/captains.ts';
import { FACTIONS, WANTED_THRESHOLDS, WANTED_TITLES, wantedLevel } from '../../../shared/src/data/factions.ts';
import type { FactionId } from '../../../shared/src/data/factions.ts';
import { GOODS } from '../../../shared/src/data/goods.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { AMMO_IDS, CHASER_RELOAD, GUNS, SHIP_CLASSES, defaultGunFor, emptyAmmo } from '../../../shared/src/data/ships.ts';
import { PURSUIT_SIGHT, aimedVolley, pursuitInput, pursuitOf, startPursuit, startRoamRun, stepAutoFire, stepPursuit, stopPursuit } from './pursuit.ts';
import { ODDS_BUDGET_MS, ODDS_SIMS, RISK_BUDGET_MS, boardOdds, boardRisk, isRisky } from './boardodds.ts';
import type { ShipClassId } from '../../../shared/src/data/ships.ts';
import { TALENTS_BY_ID, canLearn } from '../../../shared/src/data/talents.ts';
import { angleDiff, clamp, closestOnPolygon, dist, headingOf, headingVec } from '../../../shared/src/math.ts';
import type {
  BoardingResult, SurrenderFate, ClientMsg, EntityInfo, GameEvent, IslandData, LootRow, PortPublic, SelfRow, ServerMsg, ShipRow, Side,
  PrivateState,
} from '../../../shared/src/protocol.ts';
import { SF, STATIONS, curseStage } from '../../../shared/src/protocol.ts';
import type { FrontWarn, QuestTarget } from '../../../shared/src/protocol.ts';
import { buildSites, buyRights, ownSiteNear, siteView, tickSites, warehouseAction } from './resources.ts';
import { sellAndBuy } from './buyfail.ts';
import type { ResourceSite } from './resources.ts';
import {
  acceptForward, bankAction, buyPolicy, cancelOrder, claimPolicy, collectDebt, decayClaims, expireForwards, fillOrder, postOrder,
  settleForwards, settleOrders, tickLoan, tickOrders,
} from './finance.ts';
import type { BuyOrder, Forward } from './finance.ts';
import { econCheckpoint, economyReport } from './econmetrics.ts';
import { heroAction, heroSecond, heroSource } from './hero.ts';
import { checkChartDeed, checkDeeds, checkStatDeeds, grantDeed, learnContext, onDockDeeds, onLevelUp, respec, switchLoadout, unspentPoints } from './progression.ts';
import type { RespecMode } from './progression.ts';
import type { EconomyReport, IndexPoint } from './econmetrics.ts';
import { cutGrappling, grappleWhy, startGrapple, stepGrapples } from './grapple.ts'; // owner 2026-10-30: boarding at 100 m
import { detonateFireship, fireMount, isTethered, mountReloadTime, shipyardMount, stepTethers } from './mounts.ts';
import { STATION_NAMES, floodCapacity, setStation, stepFlooding } from './damagecontrol.ts';
import { Rng } from '../../../shared/src/rng.ts';
import { encodeSnap } from '../../../shared/src/codec.ts';
import { targetSpeed, polarEfficiency, relWindDeg, stepSailing } from '../../../shared/src/sim/sailing.ts';
import { cargoValue, cargoVolume } from '../../../shared/src/sim/shipstats.ts';
import type { AmmoStock, Cargo } from '../../../shared/src/sim/shipstats.ts';
import { windAt } from '../../../shared/src/sim/wind.ts';
import type { WindSample } from '../../../shared/src/sim/wind.ts';
import { REGIONS, WORLD_EDGE_MARGIN } from '../../../shared/src/world/regions.ts';
import type { RegionId } from '../../../shared/src/world/regions.ts';
import { sectorAt, sectorGrid } from '../../../shared/src/world/sectors.ts';
import { chunkKey, chunkOf, currentAt, depthAt, reefDepthAt, whirlpoolAt, generateWorld, portOfIsland, raiseIsland, regionAt } from '../../../shared/src/world/worldgen.ts';
import { hullStep } from './strike.ts';
import type { Island, Port, RaisedIsland, World } from '../../../shared/src/world/worldgen.ts';
import type { AuthService } from '../auth.ts';
import { sanitizeName } from '../auth.ts';
import { badName, NAME_BAD } from '../../../shared/src/namefilter.ts'; // forum post 66
import { namesAdmin, namesStaff, renameCaptain } from './names.ts';
import type { GameConn } from '../net/conn.ts';
import type { Db } from '../persistence/db.ts';
import type { SharedState } from '../persistence/redis.ts';
import { stepStrikes, useAbility } from './abilities.ts';
import { chooseFacet, comboCue, kitLevelUp, kitNums, skillNumber, stepSeaSkills } from './seaskill.ts';
import { stepMind, stepZones } from './mind.ts';
import {
  dismissOfficer, hireOfficer, maxRecruits, mutinyCourse, officerOrder, onDockCrew, onFightWon, onMagazineBlast, onSunkCrew, plunderShare, pressGang, recruitPrisoners,
  resolveMutiny, springAmbush, stepCompany, stepSpirit,
} from './crew.ts';
import { friendAdd, friendRemove, friendsPresence, ignoreAdd, ignoreRemove, inspectView, pushFriends, whoList } from './friends.ts';
import { Social, lfgClear, lfgPost, barterLock, barterOffer, barterPropose, barterReady, cancelBarter, groupAsk, groupAnswer, groupConvoy, groupInvite, groupKick, groupLead, groupLeave, groupOfAccount, groupSay, pushParty, sameGroup, sameGroupAccounts, socialRetire, stepSocial, CONVOY_RANGE } from './party.ts';
import { Metrics, Profiler } from './metrics.ts';
import { havenSecond } from './havens.ts';
import { firstFightsSecond } from './firstfights.ts';
import { fresh, FRESH_REFUSAL, onboardingAction, onboardingFire, onboardingProtected, onboardingRescue, onboardingSecond, onboardingSeen, onboardingStart, onboardingView } from './onboarding.ts';
import { PvpHub, bubbleOnLoot, bubbleOnUndock, challengeDuel, answerDuel, duelIntercept, forfeitDuel, grantBubble, lootMul, onPlayerKill, postBounty, pvpFlags, pvpView, sendBounties, setBlackFlag, stepPvp } from './pvp.ts';
import { coloursOnUndock, coloursOnWanted, coloursSecond, setColours, setNoBoard } from './colours.ts';
import { isColours } from '../../../shared/src/data/colours.ts';
import { HoldingsHub, build, demolish, holdingsFor, islandService, islandYard, rentIsland, setAutoRenew, setWindow, stepHoldings, storeMove, treasuryMove } from './holdings.ts';
import type { Holding } from './holdings.ts';
import { GuildHub, allied, answerInvite, answerRequest, applyTo, motdOnLogin, planMeet, setMotd, setRecruit, borrowShip, breakTreaty, declareWar, disbandGuild, dropContract, foundGuild, giveShip, guildNotify, guildOfShip, invite as guildInvite, kick as guildKick, leaveGuild, offerTreaty, onShipSunk, onWarKill, openOffice, postContract, proposePeace, pushGuild, raiseBase, returnShip, setFlagship, setRank, setTax, setToll, stepGuilds, storeMove as guildStore, treasury as guildTreasury } from './guilds.ts';
import { besieging, chooseOutcome, declareSiege, fortify, stepSieges } from './siege.ts';
import type { ZoneRuntime } from '../zones/zone.ts';
import { PostOffice, mailDelete, mailOnLogin, mailRead, mailSend, mailTake, marketAuction, marketBid, marketBuyOrder, marketCancel, marketFill, marketSell, sendMail, sendMarket, stepPost } from './post.ts';
import type { Tavern } from './crew.ts';
import { menLost, npcArmy } from './army.ts';

/** The priorities of the sea (docs/17 H1): a ship taken by boarding gives all her hold that survived the fight and her
 *  whole purse; one sunk by the guns a quarter of her hold and three-tenths of her purse. The captain learns more from
 *  a ship carried than from one sent down. */
/** «Призовая команда» (forum 57): her boats bring in a sunk ship's casks from this far (metres). */
export const PRIZE_BOATS_R = 250;
export const SINK_LOOT = 0.25;
export const SINK_PURSE = 0.3;
/** A ship of the sea beaten: the two choices only (owner, 2026-10-18; shared/src/data/outcome.ts). */
export const TWO_CHOICES = 'Two choices only: take all and sink her, or take her crew and let her go';
/** The longest the loop may run steps back to back under an admin /speed before it lets messages in (ms). */
const STEP_BUDGET_MS = 40; // (150 still kept a page waiting 1.5 s at ×100: QA playthrough C)
/** docs/19 D6: beyond this (the nearest captain, as the LOD reckons it: never more than 6% over the true distance) an
 *  NPC steps every FAR_EVERY ticks — beyond SNAP_MID, where her snapshots are only every fourth (2.5 Hz) anyway; out of
 *  every captain's snapshots (beyond INTEREST_RADIUS) every second FAR_EVERY. */
export const FAR_LOD_R = SNAP_MID + 200;
export const FAR_EVERY = 4;
/** The cells the captains are put in for the sea's ships' nearest captain (LOD): wider than every distance it sets. */
export const PLAYER_CELL = 6000;
/** docs/19 D6: within this of a captain an NPC steps every tick (her snapshots carry it every one, 10 Hz, to SNAP_NEAR). */
export const MID_LOD_R = SNAP_NEAR + 300;
/** The same refusal to the same captain is told once in this many seconds (Game.refuse). */
export const REFUSAL_QUIET = 2.5;
/** QA 2026-10-22: a boarding's spoils left unanswered this long (her card never seen, her phone asleep) are shared out by
 *  her quartermaster — all of a ship of the sea's (A), a captain's ship let go with her hold taken — and she sails on. */
export const BOARD_SETTLE_SECS = 120;
/** The orders she taps herself: each refusal of them is told every time (REFUSAL_QUIET kept quiet her second tap on
 *  «Причалить» — the button «did nothing», QA 2026-10-22). */
const TOLD_EVERY_TIME = new Set<string>(['dock', 'way']);
/** Her own order held for the shot or her way (holdOrder), its moment gone: she is told so, not left waiting. */
export const ORDER_LAPSED = 'The order lapsed: its moment passed. Try again.';
/** «Причалить» with a boarding's spoils still to share out. */
export const SPOILS_FIRST = 'Settle the spoils of your boarding first.';
/** A prize's experience in units of her own level's ship sunk (docs/26): sunk 1, taken by boarding 2. */
export const XP_SUNK = XP_UNITS.sunk;
export const XP_BOARDED = XP_UNITS.boarded;
/** A captain's boarding lost (owner, 2026-10-05): the share of her chest the victors take (as a ship taken gives up,
 *  claimPrize) and the seconds no grapples bite her again. */
export const BOARD_LOSS_PURSE = 0.08;
export const BOARD_LOSS_SHIELD = 180;
import { stepBridges, salvageTarget } from './bridgefx.ts';
import { bumpBlow } from './bump.ts'; // forum 40: a bump costs her own hull
import { BERTH_MEN_ASK, berthCallOff, berthCallSecond, berthsFull, buyBerth, buyFigurehead, buyPlan, callBerth, launchBuild, moveBerth, orderBuild, rehireAshore, sellBerth, stepBuiltShip, swapBerth } from './shipbuilding.ts';
import { ASHORE_DAYS } from '../../../shared/src/data/berths.ts';
import { ISLE_REACH, NEAR_FIGHT, abandonQuest, acceptQuest, answerOffer, bandRefusal, chartableIsland, portBand, jobSanctions, questCargoLost, questEvent, questLandsHere, questHere, questXpOf, shareQuest, skipGuideStep, swearOath, switchPath } from './quests.ts';
import { dailyRollover } from './dailies.ts';
import { commonCollect, commonView, stepCommon } from './commongoal.ts';
import { guildGoalCollect } from './guildgoal.ts';
import type { SunkHull } from './bridgefx.ts';
import { drownedKingRises, makeOffering, stepAbyss, stepAbyssShip } from './abyssfx.ts';
import { hireSunk, hiresAway, hiresEnd, hiresOf, keep as keepHires, restoreHires, seaHireMessage, stepHires } from './seahire.ts'; // owner, 2026-10-25: a ship of the sea hired as a guard
import { admiralsEye, anchorFleet, escortRepairCost, escortSlots, escortUpkeep, dismissEscort, escortLost, hireEscort, launchFleet, lashInPort, lineOfBattle, mendEscortsAtSea, repairEscorts, setFormation, stepFleet } from './fleet.ts';
import { PROFESSIONS } from '../../../shared/src/data/crew.ts';
import type { DeepZone } from './mind.ts';
import { CURSE_MORALE, cleanse, curseAura, stepCurse } from './curse.ts';
import { featureName, findLandable, startLanding, stepLanding } from './exploration.ts';
import { SPOT_BRAKE_SEC, abortSpot, holdForSpot, spotInput, spotOf, spotSecond } from './spotwork.ts'; // owner, 2026-11-02
import { boatsView, stepIsleBoats } from './isleboats.ts'; // owner, 2026-11-02: «Шлюпы с острова»
import { playMinigame, stepMinigames } from './minigames.ts';
import { playTrek, stepTreks } from './trek.ts';
import { islesPrompt, islesSecond, payKeeper, recallLookouts, sendIsles } from './isles.ts';
import type { DelayedStrike } from './abilities.ts';
import { BOARD_ABEAM, BOARD_FAR, BOARD_SPEED, canBoard, claimPrize, cutGrapples, resendBoarding, startBoarding, stepBoarding, duelAction, setTactic } from './boarding.ts';
import { assistPref, joinBoarding } from './boardgroup.ts'; // docs/25 block Е
import { tacAction } from './tactical.ts';
import { battleCardClosed, inBattle, SELF_IN_BATTLE_WHY, untouchable } from './inbattle.ts'; // owner, 2026-10-22
import { askExit, boostsView, exitOnOrder, exitSecond } from './exit.ts'; // «Выход» and the lingering ship (forum 45)
import { allStop, cardSent, holdSail, orderDone } from './allstop.ts'; // owner, 2026-10-22: every action stops her
import { replayList, replayOf } from './tacreplay.ts'; // owner, 2026-10-16: «Повтор»
import { SURRENDER_FAR, SURRENDER_RANGE, surrenderBlocked, surrenderClosed, surrenderNear } from './struck.ts';
import { endStreak, onStreakKill, streakAhead } from './streak.ts';
import { legendsView } from './legends.ts';
import { EmpireHub, GOVERNOR_PENNANT, empireAction, empireView, governsAny, stepEmpires } from './empires.ts';
import { deliver, ensureLegendary, legendaryCalendar, legendarySecond, legendarySunk, legendWreckHere, raiseLegend } from './legendary.ts';
import { LEGENDARY } from '../../../shared/src/data/legendary.ts';
import type { LegendaryId } from '../../../shared/src/data/legendary.ts';
import { awayMark, awayReturn, awayTake, renownDistance, renownKill, sendRenown, stepRenown } from './renown.ts';
import { sendWorldGoals, stepWorldGoals, worldGoalKill, worldGoalsCollect } from './worldgoals.ts';
import { sendSignal } from './signals.ts';
import { autosailInput, autosailOf, dropPaused, startAutosail, stepAutosail, stopAutosail } from './autosail.ts';
import { VOYAGE_BUSY, finishVoyage, stepVoyage, voyageBlocks, voyageResend, voyaging } from './passage.ts'; // owner, 2026-10-28: «дальний переход»
import { ferryGo, havenBlocked, stepFerry } from './ferry.ts'; // owner, 2026-10-30: «Переход» between hub ports
import { approach, approachInput, approachOf, cancelApproach, stepApproach } from './approach.ts'; // seaux: sail-to on tap
import { cancelRoute, gotoGoal, stepRoutes } from './goalroute.ts'; // route: tap a goal, sail to its nearest place
import { LootMap, stepWrecks } from './wrecks.ts'; // seaux: wreckage per captain
import { scuttleHome, scuttledHome, stepAdrift } from './adrift.ts'; // owner 2026-10-20: the jury rig, stranded, scuttling home
import { stepCastaways } from './castaways.ts'; // seaux: castaways
import { gyardCancel, gyardGive, gyardStart } from './guildyard.ts';
import { applyIslandNames, applyPantheon, seasonAction, seasonMods, seasonStat, seasonXp, stepSeasons, warKill } from './seasons.ts';
import { abyssCleared, abyssMap, abyssSecond, abyssView, abyssWind, onAbyssKill, raisingRitual, recordEcho, stepAbyssSea } from './abyss.ts';
import { blightKill, blightMessage, blightNoBubble, blightRules, blightSecond, blightSinking, blightView, raftBlocked, stepBlight } from './blight.ts'; // docs/40: the Blighted Sea
import type { AbyssMap } from './abyss.ts';
import { digNoise, legendEcho, mapAction, mapView, onGhostSunk, stealMaps } from './treasure.ts';
import { ExpeditionHub, cityHere, cityPrompt, diveMove, diveSurface, expeditionsSecond, onYardCaptainSunk, sendSites, startDive, stepExpeditions } from './expeditions.ts';
import { EventHub, eventShipLost, hireBlocked, onDockEvents, onIslandRaised, onUndockEvents, sendEvents, stepEvents } from './events.ts';
import { adminEnabled, mend, runAdmin } from './admin.ts';
import { BossHub, bossBoardOrder, bossBoarded, bossPositions, bossSinking, bossWind, stepBosses } from './bosses.ts';
import { ZoneBossHub, stepZoneBosses, zoneBossSinking } from './zonebosses.ts';
import { PriceSeasonHub, stepPriceSeason } from './priceseason.ts';
import { sendPortInfo } from './portinfo.ts'; // the ports' price periods (owner, 2026-10-30)
import { wayMessage, waySecond, waysForChunk } from './waystations.ts'; // docs/35
import { armyMessage } from './armyops.ts'; // owner, 2026-10-28: the captain's split, merge and dismiss
import { applyDamage, cutMastWreck, damageBlocked, killMen, dash, fireBroadside, fireChaser, holdAim, reloadTime, seaReload, stepProjectiles } from './combat.ts';
import type { DamagePacket } from './combat.ts';
import { stepPivot, stepTalentEffects, stepTalents, useTalentActive } from './talentfx.ts';
import { captiveAction, losePrizes, prizeCrewNeeded, prizeValue, sellPrizes, stepBoats, surrenderTerms, seizeCaptain, takeCaptive, takePrize } from './prizes.ts';
import type { JollyBoat } from './prizes.ts';
import {
  bribeCost, buildCoves, contrabandValue, coveAt, coveSell, customsSearch, deferCrime, discoverCoves, dockOverride, fenceSale, portFence, settleCrimes, unmask, visibleRange, visibleRangeBase,
} from './smugglefx.ts';
import type { Cove, PendingCrime } from './smugglefx.ts';
import {
  buildWrecks, canDive, cartographerAction, forecast, goldTrailsFor, isMonster, mapChance, mapCircle, mapHere, recordTrails, soundings, stepExplorer, stormDebris, tavernMap, trailsFor, wreckHere,
} from './explorefx.ts';
import type { SunkenWreck, Trail } from './explorefx.ts';
import { blowMagazine, canMend, lightFuse, seaDamageMul, stepSurvival, weariness } from './survivalfx.ts';
import { craft, salvageBonus, wreckSalvage } from './wrightfx.ts';
import { buyOption, caravanLost, caravansOf, exerciseOption, expireOptions, priceLetters, tendCaravans, onArrival } from './tradefx.ts';
import { tx as tval } from '../../../shared/src/sim/shipstats.ts';
import type { Projectile, VolleyRec } from './combat.ts';
import { ECON_HOUR, createMarket, restoreMarkets, serializeMarkets, tickMarket } from './economy.ts';
import type { Market } from './economy.ts';
import { RouteCache, lineFree } from './nav.ts';
import {
  QUOTA, abstractEncounters, newBrain, npcHostileTo, npcName, planMerchantVoyage, spawnFisher, spawnGhost, spawnHunter, spawnMerchant, spawnPatrols, spawnPirate, updateNpc,
} from './npc.ts';
import type { NpcBrain } from './npc.ts';
import { rescueView } from './rescue.ts'; // forum post 93
import { smuggleGate, smugglePass } from './smuggler.ts'; // «Услуга контрабандиста» (forum post 92)
import { SMUGGLE_SAY } from '../../../shared/src/data/smuggler.ts';
import { PlayerSession, addXp, canDock, changeRep, newProfile, sanitizeProfile, toPrivateState } from './player.ts';
import { readyChildren, research, researchNews } from './research.ts';
import type { Profile, WorldView } from './player.ts';
import {
  buildPortView, priceMods, buyAmmo, buyChart, buyLicence, sellCharts, generateContracts, hireCrew, pardon, recordIntel, shipyardBuy, shipyardGuns, shipyardModule, shipyardRepair, shipyardUnfit, layKeel, syncKeel, trade,
} from './ports.ts';
import { ShipEntity } from './ship.ts';
import type { NpcRole } from './ship.ts';
import { HELD_FOR_WAY, HELD_UNDER_FIRE, HOLD_UNDER_FIRE, UNDER_FIRE_WORDS, WAY_WORDS, workOrder } from './underfire.ts';
import { SpatialGrid } from './spatial.ts';
import { WEATHER_FOG, WEATHER_WIND, frontOnCourse, initWeather, seaStateSpread, stepFronts, stepWeather, weatherAtPoint } from './weather.ts';
import type { Front, RegionWeather } from './weather.ts';
import { captiveLoyalty, claimSkippers, sanitizeCaptive, turnCaptive, turnCost } from './turncoats.ts';
import { chooseBoon, descentLandable, leaveDescent, startDescent, stepDescent, stepDescentSea } from './descent.ts';
import { holidayGhostSunk, stepHolidays } from './holidays.ts';
import { addGood, addItem, buyAtStall, claimBazaar, closeStall, openStall, removeLine, sendBazaarShadows, stepBazaar } from './bazaar.ts';
import { HULL_PER_PLANK, SAILS_PER_CLOTH, SEA_FIRE_PACE, SEA_HULL_PER_MIN, SEA_RUDDER_PER_MIN, SEA_SAILS_PER_MIN } from '../../../shared/src/data/dealings.ts';
import { mendUnderWay, repairDone, repairLack, repairOrder, seaCrewShare, tallyRepair } from './searepair.ts';
import { hearOfPorts } from './demand.ts';
import { abandonRun, acceptRun, expireRuns, settleRuns } from './traderuns.ts';
import { bid as auctionBid, claimAuction, putUp, stepAuction } from './auction.ts';
import { buyHearsay, forgetHearsay, stepHearsay } from './hearsay.ts';
import { sagaNote, shareSaga } from './saga.ts';
import { chronicleOf, logNote, sendChronicle, sunkByNote } from './captainlog.ts';
import { charted, logSecond } from './charting.ts';
import { h3Message, stepH3 } from './h3.ts'; // docs/17 H3
import { h4Message, stepH4 } from './h4.ts'; // docs/17 H4
import { closeFight, installLairHooks, landFightOn, landFighting, landTac, lairBeach, lairList, lairMessage, lairPos, lairPrompt, lairUp, resendLandFight, stepLairs, stepLandFights } from './beastlairs.ts'; // docs/18 II
import { installSealHooks, sealView } from './seals.ts'; // docs/19 E9
import { installTitanHooks } from './titans.ts'; // docs/19 E10
import { raidView, stepAbyssRaid } from './abyssraid.ts'; // docs/19 E11
import { relicCheck } from './relics.ts'; // docs/19 E12
import { InvasionHub, invasionKill, invasionView, stepInvasions } from './invasions.ts'; // docs/19 E16
import { citView, stepCitadels } from './citadels.ts'; // docs/19 E4–E8
import { admView, contractPointer, stepContracts } from './admiralty.ts'; // docs/19 E15
import { registerAdmiralty } from '../../../shared/src/data/admiralty.ts';
import { arenaView, stepArena } from './arena.ts'; // docs/19 E14
import { pvpRankKill, pvpRankMessage, stepPvpRank } from './pvprank.ts'; // the PvP points (owner, 2026-10-30)
import { powerMessage } from './power.ts'; // «Мощь» (owner, 2026-10-31)
import { shoreBossPrompt, stepShoreBosses } from './shorebosses.ts'; // the great ones ashore (owner, 2026-10-03)
import { installLandHooks } from './landecon.ts'; // docs/18 V
import { driftMessage, stepDrifts } from './drifts.ts'; // docs/18 IV
import { gloryNews, stepTrials, throneMessage } from './throne.ts'; // docs/19 E1–E3
import { seamarkMessage, stepSeaMarks } from './seamarks.ts'; // the dense sea's marks at work
import { findMessage, stepSeaFinds } from './seafinds.ts'; // docs/19 D5: the sea's small things, and the day's caps
import { roamMessage, stepRoamers } from './roamers.ts'; // docs/19 D7: the creatures roaming the sea
import { premiumMessage, sendBalance } from './premium.ts'; // the premium shop (owner, 2026-10-03)
import { gameCheckout } from './webshop.ts'; // the web game's YooKassa top-up (owner, 2026-10-21)
import { captainAdvice } from './armyadvice.ts'; // the weak army's next step (owner, 2026-10-28)
import { initIsleFirst, isleFirstCheck, isleFirstView, noHire } from './islefirst.ts'; // the island's first build, guided (owner, 2026-10-28)
import { captainShopMessage, ownsCaptain } from './captainshop.ts'; // premium captains cost money (owner, 2026-10-19)
import { levelGifts, stepShop, xpBoost } from './shop.ts';
import { sendPromo, stepPromo } from './promo.ts'; // the shop's goods (owner, 2026-10-15)
import { opsSilverMul, opsXpMul, stepLiveOps, trackEvent } from './liveops.ts'; // the live ops' panel and funnel (docs/34)
import { sendGift, stepGift } from './dailygift.ts'; // the daily login gift (owner, 2026-10-16)
import { passMessage, passOnLogin, passPvp, seasonCount as passCount, seasonXp as passXp, stepPass } from './seasonpass.ts'; // «Сезонная карта» (owner, 2026-10-30)
import { guideMessage, sendGuide } from './guide.ts'; // «Лоцманская книга» (2026-11-02)
import { noticesAboard, noticesAway, stepNotices } from './tgnotify.ts'; // the Telegram notices (owner, 2026-10-16)
import { adviceOnLogin, stepAdvice } from './advice.ts'; // the advice mailer (owner, 2026-10-28: «подсказки рассылать по почте»)
import { creaturesAboard, feedCreatures, stepTame } from './tame.ts'; // docs/18 IV
import { musterInPort, stepGifts } from './shipgifts.ts'; // the premium hulls' gifts (docs/02 §1.A.9)
import { silverKin } from '../../../shared/src/data/fleet.ts';
import { isle18Message, isle18Second, islandFor, isleExtras, landDanger, onHiddenCharted, turtlePrompt } from './isles18.ts'; // docs/18 III
import { installHeroHooks } from './h5.ts'; // docs/17 H5
import { mineLandable } from './mines.ts';
import { peaceBlocked, stepHueAndCry } from './flaglaw.ts'; // forum 34: the three flags and the sea's peaceful ships
import { buyPatent, patentKill, stepPatent, titheFor, titheOf } from './patent.ts'; // «Каперский патент» (owner, 2026-11-02)
import { WASH_PER_SEC } from '../../../shared/src/data/colours.ts';
import { crewOnKill, stepCrewLife } from './crewlife.ts';

/** A bump on a ship she struck this lately is a ram she meant (forum 2026-10-30; Game.meantRam). */
export const RAM_MEANT_SEC = 30;

/** Jetsam (forum 2026-10-30): its crate floats this long, and its thrower cannot take it back this soon. */
export const JETSAM_TTL = 600;
export const JETSAM_OWN_SEC = 20;

export interface Loot {
  id: number;
  x: number;
  y: number;
  cargo: Cargo;
  gold: number;
  expires: number;
  ownerOnly?: number; // Quick Dump: casks only their owner can see and pick up
  decoy?: boolean; // Decoy Barrels: empty
  wreck?: string; // region of a sunk hull (salvage)
  salvaged?: boolean;
  monster?: boolean; // left by a monster of the deep (Leviathan Lore)
  claim?: { account: number; until: number }; // the victor and their group have the first 30 s
  tithe?: { account: number; by: import('../../../shared/src/data/patent.ts').PatentIssuer }; // a privateer's prey: the issuer's fifth of its silver when she fishes it up (patent.ts)
  task?: number; // a crate of a wreck field, a task of the sea (docs/11 P6)
  items?: Item[]; // gear a sunk ship left in the water (docs/12 P1)
  placed?: boolean; // seaux: its spot checked for open water a hull can reach (lootSpot)
  /** Cargo thrown over the side (forum 2026-10-30): a crate any captain may fish up, never broken up for silver; its
   *  thrower's own hull clears it first (JETSAM_OWN_SEC). */
  jetsam?: { account: number; until: number };
}

interface Rumor {
  x: number;
  y: number;
  text: string;
  t: number;
}

interface QueuedEvent {
  ev: GameEvent;
  x: number;
  y: number;
}

export interface GameOptions {
  db: Db;
  auth: AuthService;
  seed?: number;
  log?: (msg: string) => void;
  /** Redis-backed presence, chat bus and leaderboards shared with other processes (optional). */
  shared?: SharedState;
}

const START_PORT = 'saltmarrow';

/** A good bought at a port's market, for the opening's lesson of the shops (owner, 2026-10-19): provisions, sailcloth, or
 *  a good to trade (anything but the supplies and contraband). */
function shopEvent(game: Game, s: PlayerSession, port: Port, good: GoodId): void {
  const def = GOODS[good];
  if (!def) return;
  const shop = good === 'provisions' ? 'provisions' : good === 'sailcloth' ? 'sailcloth' : def.category !== 'supply' && !def.contraband ? 'trade' : null;
  if (shop) questEvent(game, s, { k: 'buy', shop, port: port.id });
}

const EVENT_LEAD = 1200;
const roundCircle = (c: { x: number; y: number; r: number }) => ({ x: Math.round(c.x), y: Math.round(c.y), r: Math.round(c.r) });
const WEATHER_TOAST: Record<string, string> = {
  calm: 'The wind dies. Sails hang slack.', breeze: 'A light breeze fills the canvas.', wind: 'A fresh wind — good sailing.',
  fog: 'Fog rolls in. Lookouts see half as far.', rain: 'Rain sweeps the deck.', storm: 'Storm! Reef the sails or lose them.',
  black_storm: 'A black storm. The crew will not look at the water.',
}

/** A lair this near a harbour is a quest's last pick for its mark (docs/30). */
export const LAIR_QUAY_R = 1200;

/** Where she lies after «В море»: this far out of the harbour at least (m), and the farther marks tried first. */
const UNDOCK_NEAR = 60;
/** Port contracts held at once: no cap (owner, 2026-10-16) — only a ceiling, as for quests. */
export const MAX_CONTRACTS = 60;
/** Contract Broker's pay: +10% a rank (it gave a fourth slot while there were three). */
export const brokerPay = (rank: number): number => 1 + 0.1 * Math.max(0, Math.min(2, rank));
const UNDOCK_OUT = [170, 130, 95];

/** pushSelf's change test: fractions to 1e-4 (the patch itself still carries the exact values). */
const selfKey = (_k: string, x: unknown) => (typeof x === 'number' && !Number.isInteger(x) ? Math.round(x * 1e4) / 1e4 : x);

/** The Reaver's ram tears the rigging (owner, 2026-10-29): the lines both captains read. */
export const TORN_YOU = 'Your rigging is torn by the ram: speed −35% for a few seconds.';
export const TORN_HER = 'Her rigging is torn: she is slowed for a few seconds.';

import { fleetOrder } from './party.ts';
import { basket } from './basket.ts';
export class Game {
  readonly db: Db;
  readonly auth: AuthService;
  readonly shared: SharedState | null;
  readonly world: World;
  readonly rng: Rng;
  readonly routes: RouteCache;
  readonly log: (msg: string) => void;

  now = 0; // world time, seconds
  /** World time per real second (admin /speed; 1 on a normal server). */
  timeScale = 1;
  /** The hex field's clock (owner, 2026-10-15: a captain's TAC_TURN seconds to choose are real seconds): world time
   *  less what an admin /speed ran it ahead of (or behind) the real one since the process began — the same as `now`
   *  on a normal server and in the tests, where timeScale is 1. Each step adds its share (never a jump), so a battle's
   *  clock only ever runs forward. A battle lives in the process (none is saved), so the skew needs no keeping. */
  tacSkew = 0;
  tacNow(): number {
    return this.now - this.tacSkew;
  }
  tick = 0;
  ships = new Map<number, ShipEntity>();
  npcs = new Map<number, NpcBrain>();
  grid = new SpatialGrid(1000, WORLD_SIZE);
  projectiles: Projectile[] = [];
  strikes: DelayedStrike[] = [];
  bosses = new BossHub();
  /** The zone bosses, one great ship for each sea (zonebosses.ts, docs/21). */
  zoneBosses = new ZoneBossHub();
  /** The ports' price seasons, a new one every 8 hours (priceseason.ts). */
  prices = new PriceSeasonHub();
  /** docs/19 E16: the Choir's invasions and the black tides (invasions.ts). */
  invasions = new InvasionHub();
  /** A ship taken by boarding as she goes down (her captain's gear is given; no ship gear on top: docs/21 §5). */
  private boardedDown = new Set<number>();
  /** A ship of the sea sunk by her captor's choice (npcOutcome): her wreck is laid already, the sinking lays none. */
  private wreckLaid = new Set<number>();
  worldEvents = new EventHub();
  empires = new EmpireHub();
  expeditions: ExpeditionHub;
  expeditionSecs = 0;
  abyss: AbyssMap;
  zones: DeepZone[] = [];
  sunkHulls: SunkHull[] = [];
  /** The sea director at work (docs/12 P2); tests of other systems keep it still. */
  directorOn = true;
  /** Boardings with a captain aboard are fought turn by turn on the hexes (docs/16 P4); off, the round-by-round deck
   *  fight of Boarding 2.0 (GRAVETIDE_CLASSIC_BOARDING=1, and the tests of the older rules). */
  tacticalBoarding = process.env.GRAVETIDE_CLASSIC_BOARDING !== '1';
  /** (seaux: a piece put on a hulk, a skerry or the shore's edge is moved out to open water as it is dropped — wrecks.ts) */
  loot: Map<number, Loot> = new LootMap<Loot>(this);
  markets = new Map<string, Market>();
  tavernCrew = new Map<string, number>();
  taverns = new Map<string, Tavern>();
  contracts = new Map<string, { list: ReturnType<typeof generateContracts>; refreshAt: number }>();
  rumors: Rumor[] = [];
  weather: Record<RegionId, RegionWeather>;
  fronts: Front[] = [];
  sites: ResourceSite[];
  forwardBoards = new Map<string, { list: Forward[]; refreshAt: number }>();
  orders: BuyOrder[] = [];
  volleys = new Map<number, VolleyRec>();
  boats: JollyBoat[] = [];
  wrecks: SunkenWreck[] = [];
  trails = new Map<number, Trail>();
  coves: Cove[] = [];
  crimes: PendingCrime[] = [];
  /** Ships sunk recently (Nobody's Ship: dead men tell no tales). */
  sunkRecently = new Map<number, number>();
  pendingEvent: { id: number; port: string; good: GoodId; shock: number; text: string; at: number } | null = null;
  econHistory: IndexPoint[] = [];
  econRewardMul = 1;
  private nextEconCheckpoint = 0;
  private lastWeather = new WeakMap<PlayerSession, string>();
  sessions = new Set<PlayerSession>();
  /** Groups, convoys and barter (party.ts); letters and the captains' market (post.ts). */
  social = new Social();
  post = new PostOffice();
  /** Colours, duels, bounties (pvp.ts). */
  pvp = new PvpHub();
  /** Leased islands and what stands on them (holdings.ts). */
  holdings = new HoldingsHub();
  /** Guilds, their wars and the routes they hold (guilds.ts). */
  guilds = new GuildHub();
  /** Hooks for guilds and sieges: whether a captain belongs to a guild, a letter to a guild, an island's enemies. */
  guildMember?: (guildId: number, accountId: number) => boolean;
  guildNotify?: (guildId: number, subject: string, body: string) => void;
  islandHostile?: (h: Holding, ship: ShipEntity) => boolean;
  /** «Мощь» (owner, 2026-10-31): a captain's places on the site's power boards and the top ten (main.ts: SiteRating). */
  powerBoard?: (acc: number) => Pick<import('../../../shared/src/powerproto.ts').PowerRankView, 'ranks' | 'ranked' | 'top'> | null;
  /** How far the wall clock has run ahead of the real one under admin /speed (ms; 0 on a normal server, where
   *  timeScale is always 1). The QA playthrough (docs/30, owner 2026-10-12: «врубить скорость х100»): the build
   *  queue, the 48 h respawns, the weeks follow the world clock there, so the speed is honest. */
  /** Whether each lair lies under a harbour's quays (docs/30), worked out once. */
  private lairQuay = new Map<string | number, boolean>();
  wallSkew = 0;
  /** Real time in ms, for letters and listings that outlive the process (tests move it); ahead by wallSkew under /speed. */
  wallNow: () => number = () => Date.now() + this.wallSkew;
  metrics = new Metrics();
  prof = new Profiler();
  /** In a multi-zone world: this process's zone (zones/zone.ts); null when one process runs the whole ocean. */
  zone: ZoneRuntime | null = null;
  private snapMs = 0;
  private secondMs = 0;
  private byAccount = new Map<number, PlayerSession>();
  private events: QueuedEvent[] = [];
  private nextId = 1;
  private portIndex = new Map<string, Port>();
  /** The private state each client holds, field by field (JSON), so only what changed is sent. */
  private recentEvents: { tick: number; list: { x: number; y: number; json: string; far: string }[] }[] = [];
  private lastSelf = new WeakMap<PlayerSession, Map<string, string>>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextEconTick = 0;
  private nextHistory = 0;
  private nextDirector = 0;
  private nextSecond = 0;
  private nextSave = 0;
  private nextWorldEvent = 0;
  private nearestPlayer = new Map<number, number>();
  private patrolsSpawnedAt = -1;

  constructor(opts: GameOptions) {
    installHeroHooks(); // docs/17 H5: the adventure map's hooks handed to the hero
    this.db = opts.db;
    this.auth = opts.auth;
    this.log = opts.log ?? ((m) => console.log(m));
    this.shared = opts.shared ?? null;
    // Chat from captains in other processes (docs/28).
    this.shared?.listenChatWire((w) => chatFromAfar(this, w));
    this.guildMember = (gid, acct) => this.guilds.of(this, acct)?.id === gid;
    this.guildNotify = (gid, subject, body) => guildNotify(this, gid, subject, body);
    // An island's guns and a guild at war: the owner guild's enemies are its enemies.
    this.islandHostile = (h, ship) => {
      if (besieging(this, h, ship)) return true;
      if (h.owner.kind !== 'guild') return false;
      const g = guildOfShip(this, ship);
      return !!g && !!this.guilds.store(this).wars.find((w) => ((w.a === g.id && w.b === h.owner.id) || (w.b === g.id && w.a === h.owner.id)) && this.wallNow() >= w.prepUntil);
    };
    const seed = opts.seed ?? WORLD_SEED;
    this.world = generateWorld(seed);
    // Islands the sea has thrown up since (world events).
    for (const r of this.db.getKv<RaisedIsland[]>('raised_islands') ?? []) raiseIsland(this.world, r);
    applyIslandNames(this); // names the Pantheon gave
    // Some three thousand jobs for the ports' people (docs/11 P4), the same on every server of this seed.
    registerJobs([...generateQuests(this.world, seed), ...generateLairJobs(this.world, seed)]); // and the creature jobs (docs/18 #23)
    installLairHooks(); // the pen in the town and its recruit window (docs/18 #20)
    installTitanHooks(); // docs/19 E10: the Grail's titans beside the pen's rows
    installSealHooks(); // docs/19 E9: a seal's mythic depth on its lair's card
    installLandHooks(); // the land's resources in the town (docs/18 #43)
    registerArcs(generateArcs(this.world, seed)); // five written arcs a region, three chapters each
    initCampaign(this, seed); // docs/36: the main campaign, 720 quests laid on the world
    initIsleFirst(); // owner, 2026-10-28: a town level ordered counts for the island's first steps at once
    registerIslandJobs(generateIslandJobs(this.world, seed)); // the islands' people
    registerElitePorts(this.world.ports); // the ports' group contracts, one a day each
    registerAdmiralty(this.world); // docs/19 E15: the Admiralty's contracts of the week
    this.rng = new Rng(seed ^ 0x5eed);
    this.routes = new RouteCache(this.world);
    this.expeditions = new ExpeditionHub(this.world);
    this.abyss = abyssMap(this.world);
    for (const p of this.world.ports) {
      this.portIndex.set(p.id, p);
      this.markets.set(p.id, createMarket(p, sectorAt(this.world, p.x, p.y).level));
      this.tavernCrew.set(p.id, 10 + p.size * 12);
    }
    const saved = this.db.getKv<{ time: number; markets: Record<string, Record<string, [number, number]>> }>('world');
    if (saved) {
      this.now = saved.time;
      restoreMarkets(this.markets, saved.markets);
    }
    this.wallSkew = this.db.getKv<number>('wall_skew') ?? 0; // admin /speed's run-ahead outlives a restart (docs/30)
    this.sites = buildSites(this.world);
    const savedSites = this.db.getKv<Record<string, { stock: number; holder: number | null; holderName: string; until: number }>>('sites');
    if (savedSites) for (const site of this.sites) if (savedSites[site.id]) Object.assign(site, savedSites[site.id]);
    this.orders = this.db.getKv<BuyOrder[]>('orders') ?? [];
    this.coves = buildCoves(this);
    this.wrecks = buildWrecks(this);
    campaignPlaces(this); // docs/36: the campaign's wrecks in its locations' shallows (appended), its lairs' waters
    const econ = this.db.getKv<{ history: IndexPoint[]; rewardMul: number }>('econ');
    if (econ) {
      this.econHistory = econ.history ?? [];
      this.econRewardMul = econ.rewardMul ?? 1;
    }
    this.weather = initWeather(this.rng, this.now);
    this.nextWorldEvent = this.now + 600;
  }

  // ================================================================= lifecycle

  start(): void {
    this.bootPopulation();
    let last = performance.now();
    let acc = 0;
    this.timer = setInterval(() => {
      const t = performance.now();
      const realDt = t - last;
      acc += (realDt / 1000) * this.timeScale;
      last = t;
      let steps = 0;
      // An admin /speed above ×1: never hold the event loop past STEP_BUDGET_MS, so the captains' messages are still
      // answered at once (×100 on a busy machine held it for seconds); the world runs as fast as the CPU allows.
      const maxSteps = Math.ceil(5 * this.timeScale);
      const budget = this.timeScale > 1 ? t + STEP_BUDGET_MS : Infinity;
      while (acc >= TICK_DT && steps < maxSteps) {
        const t0 = performance.now();
        this.snapMs = this.secondMs = 0;
        this.step();
        const t1 = performance.now();
        this.metrics.tick(t1 - t0, this.snapMs, this.secondMs);
        acc -= TICK_DT;
        steps++;
        if (t1 > budget) {
          acc = Math.min(acc, TICK_DT * maxSteps); // behind: drop what cannot be caught up, as below
          break;
        }
      }
      if (acc >= TICK_DT) {
        acc = 0; // drop time rather than spiral
        this.metrics.overruns++;
      }
      // Admin /speed: the wall clock runs ahead by the world time simulated beyond the real (what the tick managed).
      if (this.timeScale > 1) this.wallSkew += Math.max(0, steps * TICK_DT * 1000 - realDt);
    }, 1000 * TICK_DT * 0.5);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.saveAll();
  }

  /** docs/19 D6: each NPC's step this tick — 1 at the full rate, FAR_EVERY its few ticks at once, 0 not this tick. */
  private lodStep = new Map<number, number>();
  /** docs/19 D6: an NPC far from every captain (out of her sight: beyond the snapshots' reach, and not in a fight, a
   *  an escort or a boarding) is thought and sailed for every FAR_EVERY ticks at once (the far ones asleep too). */
  farLod(id: number, ship: ShipEntity): number {
    if (ship.ownerId !== null || ship.guardOf || ship.boarding || ship.grappled) return 1;
    const near = this.nearestPlayer.get(id);
    // (one just put out, not yet reckoned: at the full rate until the next second's reckoning; and with no captain at sea
    // at all there is nothing to save, so the sea's ships keep the rate the sims were weighed at)
    if (near === undefined || near === Infinity || near <= MID_LOD_R || ship.inCombat(this.now)) return 1;
    // On a captain's track (her prey, a hunt, a pack called to her): every tick, so she closes as she always did.
    const b = this.npcs.get(id);
    for (const t of [b?.target, b?.chase?.id]) if (t !== undefined && t !== null && this.ships.get(t)?.isPlayer) return 1;
    // In the middle distance (her snapshots every second one, 10 Hz): every second tick; beyond SNAP_MID every FAR_EVERY;
    // beyond every captain's snapshots altogether every second FAR_EVERY.
    const every = near > INTEREST_RADIUS * 1.1 ? FAR_EVERY * 2 : near > FAR_LOD_R ? FAR_EVERY : 2;
    return (this.tick + id) % every === 0 ? every : 0;
  }

  /** In a zone, a share of the world's NPCs by its share of the ports. */
  private quota(n: number): number {
    return this.zone ? Math.max(1, Math.round((n * this.zonePorts().length) / this.world.ports.length)) : n;
  }

  bootPopulation(): void {
    for (let i = 0; i < this.quota(QUOTA.merchants); i++) spawnMerchant(this);
    for (let i = 0; i < this.quota(QUOTA.pirates); i++) spawnPirate(this);
    for (let i = 0; i < this.quota(QUOTA.fishers); i++) spawnFisher(this);
    for (let i = 0; i < this.quota(QUOTA.ghosts); i++) spawnGhost(this);
    spawnPatrols(this);
    this.patrolsSpawnedAt = this.now;
    this.log(`[world] ${this.world.islands.length} islands, ${this.world.ports.length} ports, ${this.ships.size} NPC ships`);
  }

  /** One fixed simulation step. Public for tests. */
  /** One step of the world. Every captain's socket is corked for the step and uncorked after it (load test, docs/33:
   *  the chores' messages went out one write — one system call — each): one write per socket per step. */
  step(): void {
    const corked: PlayerSession[] = [];
    for (const s of this.sessions) if (s.conn.cork && !s.conn.closed) { s.conn.cork(); corked.push(s); }
    try {
      this.stepWorld();
    } finally {
      for (const s of corked) s.conn.uncork?.();
    }
  }

  private stepWorld(): void {
    const dt = TICK_DT;
    this.now += dt;
    if (this.timeScale !== 1 && this.timeScale > 0) this.tacSkew += dt * (1 - 1 / this.timeScale);
    this.tick++;
    const now = this.now;
    const prof = this.prof;
    prof.begin();
    // Admin god mode: whatever the last step did, she starts this one whole.
    for (const s of this.sessions) if (s.ship?.god && s.ship.alive) mend(s.ship);

    if (now >= this.nextSecond) {
      this.nextSecond = now + 1;
      const t0 = performance.now();
      this.everySecond();
      this.secondMs = performance.now() - t0;
    }
    prof.lap('second');
    const bucket = this.tick % 20;
    // (no copies of the lists a tick: a Map walks on past what is taken out of it as it goes — docs/19 D6)
    for (const ship of this.ships.values()) if (ship.id % 20 === bucket && !ship.ghost) this.shipSecond(ship);
    for (const ses of [...this.byAccount.values()]) if (ses.accountId % 20 === bucket) this.sessionSecond(ses);
    prof.lap('buckets');
    if (now >= this.nextDirector) {
      this.nextDirector = now + 2;
      this.director();
    }
    prof.lap('director');
    if (now >= this.nextEconTick) {
      const edt = this.nextEconTick === 0 ? 0 : 10;
      this.nextEconTick = now + 10;
      const hist = now >= this.nextHistory;
      if (hist) this.nextHistory = now + 60;
      stepPriceSeason(this); // a new price period: the seasons on every market, the sea told
      for (const m of this.markets.values()) if (!this.zone || this.zone.regions.has(this.portById(m.portId)?.region ?? 'black_coast')) tickMarket(m, edt, hist);
      for (const p of this.world.ports) this.tavernCrew.set(p.id, Math.min(10 + p.size * 14, (this.tavernCrew.get(p.id) ?? 0) + 0.6 * p.size));
      const before = Object.fromEntries(Object.entries(this.weather).map(([k, w]) => [k, w.kind]));
      for (const r of stepWeather(this.weather, this.rng, now)) if (before[r] === 'storm' || before[r] === 'black_storm') stormDebris(this, r);
      tickSites(this, edt);
      tickOrders(this);
      if (now >= this.nextEconCheckpoint) {
        if (this.nextEconCheckpoint !== 0) {
          const r = econCheckpoint(this);
          if (r.status !== 'stable') this.log(`[economy] ${r.status}: net ${r.netPerHour}/h on supply ${r.supply.total}, contract rewards ×${r.rewardMul}`);
        }
        this.nextEconCheckpoint = now + 3600;
      }
      this.fronts = stepFronts(this.fronts, this.rng, now, edt, (x, y) => windAt(this.world.seed, now, x, y).dir, seasonMods(this).stormMul);
    }
    if (now >= this.nextWorldEvent) {
      this.nextWorldEvent = now + 900 + this.rng.range(0, 600);
      this.worldEvent();
    }
    prof.lap('economy');

    // NPC AI (LOD-aware). docs/19 D6: a ship out of every captain's sight and out of a fight steps at a quarter of the
    // rate (its four ticks at once), and the sea's twice as many ships cost little more than half as many did.
    const lod = this.lodStep;
    lod.clear();
    for (const [id, brain] of this.npcs) {
      const ship = this.ships.get(id);
      if (!ship) {
        this.npcs.delete(id);
        continue;
      }
      const k = this.farLod(id, ship);
      lod.set(id, k);
      if (k > 0) updateNpc(this, ship, brain, dt * k, this.nearestPlayer.get(id) ?? Infinity);
    }
    stepApproach(this); // seaux: an order at a thing out of reach, given again on arrival (approach.ts)
    stepRoutes(this); // route: the runs to the goals' nearest places, re-targeted (goalroute.ts)
    stepAutosail(this); // the helmsmen at their captains' wheels (docs/16 #36)
    stepVoyage(this, dt); // and the long passages under ×5 (owner, 2026-10-28, passage.ts)
    stepIsleBoats(this, dt); // «Шлюпы с острова» running her down (owner, 2026-11-02, isleboats.ts)
    stepFerry(this); // a hub's «Переход» brought in at its end (owner, 2026-10-30, ferry.ts)
    stepPursuit(this); // and under «Атаковать» (docs/23 item 33)
    stepAutoFire(this); // the captains' gun crews laying on the mark (docs/23 items 34–35)
    prof.lap('npcAi');

    // Movement for every physically simulated ship.
    const night = isNight(now);
    for (const ship of this.ships.values()) {
      if (ship.docked || ship.ghost || ship.cls.monster || ship.zoneBoss) continue; // (a zone boss sails by her own hand)
      if (voyaging(ship)) continue; // carried along her passage, not sailed (passage.ts)
      const brain = this.npcs.get(ship.id);
      if (brain && !brain.active) continue;
      const k = brain ? lod.get(ship.id) ?? 1 : 1;
      if (k > 0) this.physics(ship, dt * k, night);
    }
    prof.lap('physics');
    this.collideShips();
    prof.lap('collisions');
    stepTethers(this, dt);
    stepGrapples(this, dt); // owner 2026-10-30: the grapples at 100 m haul the two ships alongside
    stepProjectiles(this, dt);
    prof.lap('projectiles');
    stepBoarding(this);
    stepArena(this); // docs/19 E14: the Colosseum's queue, its drafts' clocks, its season (twice a second)
    stepLandFights(this); // the battles ashore at the lairs of the land's creatures (docs/18 II)
    stepStrikes(this);
    prof.lap('boarding');
    stepBosses(this, dt);
    stepZoneBosses(this, dt);
    stepBeasts(this, dt); // orcas, whales, sharks and the lines in them (docs/12 P4)
    stepExpeditions(this, dt);
    stepAbyssSea(this, dt);
    stepDescentSea(this, dt); // the Descent's currents (docs/12 P10 #17)
    prof.lap('pve');
    stepZones(this, dt);
    prof.lap('zones');

    for (const ship of this.ships.values()) {
      if (ship.ghost) continue;
      // (nothing to count down: most of the sea's ships, docs/19 D6)
      if (ship.reload.port <= 0 && ship.reload.starboard <= 0 && ship.mountReload <= 0 && ship.chaserReload.bow <= 0 && ship.chaserReload.stern <= 0 && !ship.sinkingUntil) continue;
      const braced = ship.hasEffect('brace'); // the gun crews lie flat
      if (ship.reload.port > 0 && !braced) {
        ship.reload.port = Math.max(0, ship.reload.port - dt);
        if (ship.reload.port === 0) ship.loadedSince.port = this.now;
      }
      if (ship.reload.starboard > 0 && !braced) {
        ship.reload.starboard = Math.max(0, ship.reload.starboard - dt);
        if (ship.reload.starboard === 0) ship.loadedSince.starboard = this.now;
      }
      if (ship.mountReload > 0) ship.mountReload = Math.max(0, ship.mountReload - dt);
      if (ship.chaserReload.bow > 0) ship.chaserReload.bow = Math.max(0, ship.chaserReload.bow - dt);
      if (ship.chaserReload.stern > 0) ship.chaserReload.stern = Math.max(0, ship.chaserReload.stern - dt);
      if (ship.sinkingUntil && now >= ship.sinkingUntil) this.finalizeSink(ship);
    }
    prof.lap('reloads');

    this.zone?.afterStep();
    prof.lap('handoff');
    {
      // Every tick serves a share of the captains (each still at 10 Hz): the cost is spread, not spiked.
      const t0 = performance.now();
      this.sendSnapshots();
      this.snapMs = performance.now() - t0;
    }
    prof.lap('snapshots');
    if (now >= this.nextSave) {
      this.nextSave = now + 30;
      this.saveAll();
    }
    prof.lap('save');
    prof.end();
  }

  // ================================================================= physics

  windFor(ship: ShipEntity): WindSample {
    if (this.bosses.fights.size) {
      const w = bossWind(this, ship);
      if (w) return w;
    }
    const base = windAt(this.world.seed, this.now, ship.state.x, ship.state.y, WEATHER_WIND[this.weatherAt(ship.state.x, ship.state.y)]);
    return (ship.region === 'the_abyss' && abyssWind(this, ship, base)) || base;
  }

  /** Local weather: travelling fronts over the regional baseline. */
  weatherAt(x: number, y: number) {
    return weatherAtPoint(this.fronts, this.weather[regionAt(this.world, x, y)].kind, x, y);
  }

  weatherOf(ship: ShipEntity) {
    return this.weatherAt(ship.state.x, ship.state.y);
  }

  /** Broadside spread multiplier from the sea state around a ship. */
  seaSpread(ship: ShipEntity): number {
    if (ship.hasFlag('storm_gunner')) return 1; // Storm Gunner: the swell is part of the aim
    // Sea Legs: gunners who keep their feet lose less to the swell.
    const base = seaStateSpread(this.windFor(ship).strength, ship.cls.tier);
    return 1 + (base - 1) * Math.max(0, 1 + tval(ship.stats, 'seaPenalty'));
  }

  private physics(ship: ShipEntity, dt: number, night: boolean): void {
    if (ship.sinkingUntil) {
      ship.state.speed *= 0.97;
      return;
    }
    if (ship.grappled || ship.landing || ship.spotHold || ship.transferUntil > this.now) {
      // Grappled, or riding at anchor while the boats are ashore or the divers down (spotwork.ts, owner 2026-11-02:
      // «зафиксируй корабль»): no way on her, her canvas taken in, no wind or current to move her.
      if (ship.landing || ship.spotHold) {
        // (owner, 2026-11-02, after a player's word: «корабль должен замедлять ход» — she glides to a stop over
        // SPOT_BRAKE_SEC, kept off the coast as she goes; the work's clock runs from the start all the same)
        if (ship.state.speed > 0.02) {
          ship.spotBrake ??= ship.state.speed;
          const v0 = ship.state.speed, v1 = Math.max(0, v0 - (ship.spotBrake / SPOT_BRAKE_SEC) * dt);
          const f = headingVec(ship.state.heading), d = ((v0 + v1) / 2) * SPEED_SCALE * dt;
          ship.state = { ...ship.state, x: ship.state.x + f.x * d, y: ship.state.y + f.y * d, speed: v1 };
          hullStep(this, ship, dt);
        } else {
          ship.state.speed = 0;
          ship.spotBrake = null;
        }
        if (ship.state.sail > 0) ship.state.sail = Math.max(0, ship.state.sail - dt * 0.8);
      }
      this.grid.upsert(ship.id, ship.state.x, ship.state.y);
      return;
    }
    const wind = this.windFor(ship);
    const cur = currentAt(this.world.currents, ship.state.x, ship.state.y, this.now, this.world.whirlpools);
    const prevX = ship.state.x, prevY = ship.state.y;
    // Madness: the crew has the wheel and steers for the call.
    let input = ship.input;
    if (ship.seizedHelm) {
      if (ship.seizedHelm.until <= this.now) ship.seizedHelm = null;
      else {
        const want = headingOf(ship.seizedHelm.x - ship.state.x, ship.seizedHelm.y - ship.state.y);
        input = { rudder: clamp(angleDiff(ship.state.heading, want) * 2, -1, 1), sailTarget: Math.max(0.5, ship.input.sailTarget) };
      }
    }
    ship.state = stepSailing(ship.state, input, ship.sailParams(night, this.now), wind, cur, dt);
    // Tide Whisperer: in the dead wind of the Abyss the deep currents carry her.
    if (ship.region === 'the_abyss' && ship.hasFlag('tide_whisperer') && ship.state.sail > 0.1) ship.state.speed = Math.max(ship.state.speed, ship.stats.maxSpeed * 0.6 * ship.state.sail);
    stepPivot(this, ship, dt);

    // Islands, rocks, wrecks, piers: her hull as drawn kept off the coast as drawn and off the sea's solid things, slid
    // along them, and the blow by her way into them (strike.ts; owner, 2026-10-08: the old test was three points of
    // her keel against the raw polygon — her bow came to rest on the drawn shore stones, her sides over them).
    hullStep(this, ship, dt);
    const fwd = headingVec(ship.state.heading);
    const half = ship.stats.length * 0.45;
    const probes: [number, number][] = [
      [ship.state.x + fwd.x * half, ship.state.y + fwd.y * half],
      [ship.state.x, ship.state.y],
      [ship.state.x - fwd.x * half, ship.state.y - fwd.y * half],
    ];
    // (A bank the ebb or the season has bared, docs/16 #25, and a turtle island's shell, docs/18 #31, strike like land:
    // they are among the hull's blockers, strike.ts.)
    // Reefs and sandbars: a keel deeper than the water drags and splinters (Shallow Runners skate over). The coasts' own
    // shallows no longer drain her: she is kept off the coast itself, and slides along it (2026-10-08).
    const draft = ship.cls.draft * Math.max(0.5, 1 + tval(ship.stats, 'draftMul'));
    if (ship.cls.passive.id !== 'shallow_runner' && ship.state.speed > 0.4) {
      const depth = reefDepthAt(this.world, probes[0][0], probes[0][1]);
      if (depth < draft) {
        const over = draft - depth;
        if (ship.state.speed > 1) {
          applyDamage(this, ship, { hull: over * ship.state.speed * SPEED_SCALE * 0.3 * ship.cls.tier * Math.max(0, 1 + tval(ship.stats, 'reefDamage')) }, null);
          if (this.tick % 20 === 0) this.toastShip(ship, depth < 2.5 ? 'Your keel grinds over the reef!' : 'Shoal water — she is dragging her keel.', 'bad');
        }
        ship.state.speed *= Math.max(0.9, 1 - over * 0.02);
      }
    }
    // The Maelstrom Wall.
    const m = WORLD_EDGE_MARGIN * 0.6;
    if (ship.state.x < m || ship.state.y < m || ship.state.x > WORLD_SIZE - m || ship.state.y > WORLD_SIZE - m) {
      ship.state.x = clamp(ship.state.x, m, WORLD_SIZE - m);
      ship.state.y = clamp(ship.state.y, m, WORLD_SIZE - m);
      ship.state.speed *= 0.5;
      if (this.tick % 20 === 0) {
        applyDamage(this, ship, { hull: ship.stats.hullMax * 0.02 * seaDamageMul(ship), sails: 5 }, null);
        this.toastShip(ship, 'The Maelstrom Wall tears at your rigging. Turn back.', 'bad');
      }
    }
    ship.distanceLog += Math.hypot(ship.state.x - prevX, ship.state.y - prevY);
    this.grid.upsert(ship.id, ship.state.x, ship.state.y);
  }

  /** Hull to Hull: a ram is a grapple for the next 3 s. */
  private hullToHull(a: ShipEntity, b: ShipEntity): void {
    if (!a.hasFlag('hull_to_hull') || a.boarding || b.boarding) return;
    a.ramTarget = b.id;
    a.ramUntil = this.now + 3;
    if (!canBoard(this, a, b)) startBoarding(this, a, b, 'standard');
  }

  private collideShips(): void {
    for (const a of this.ships.values()) {
      if (a.docked || !a.alive || a.ghost || a.npcRole === 'boss' || a.npcRole === 'beast' || voyaging(a)) continue; // a beast's blows are its own (beasts.ts); a passage passes through
      const brainA = this.npcs.get(a.id);
      if (brainA && (!brainA.active || this.lodStep.get(a.id) !== 1)) continue; // (the far ones out of sight: docs/19 D6)
      const ra = a.stats.length * 0.32;
      this.grid.query(a.state.x, a.state.y, 80, (id) => {
        if (id <= a.id) return;
        const b = this.ships.get(id);
        if (!b || b.docked || !b.alive || b.ghost || b.npcRole === 'boss' || b.npcRole === 'beast' || voyaging(b)) return;
        if (a.boarding?.with === b.id) return;
        const rb = b.stats.length * 0.32;
        const d = dist(a.state.x, a.state.y, b.state.x, b.state.y);
        const overlap = ra + rb - d;
        if (overlap <= 0) return;
        const nx = (b.state.x - a.state.x) / (d || 1), ny = (b.state.y - a.state.y) / (d || 1);
        const ma = SHIP_CLASSES[a.loadout.classId].hull, mb = SHIP_CLASSES[b.loadout.classId].hull;
        const wa = mb / (ma + mb), wb = ma / (ma + mb);
        a.state.x -= nx * overlap * wa;
        a.state.y -= ny * overlap * wa;
        b.state.x += nx * overlap * wb;
        b.state.y += ny * overlap * wb;
        const va = headingVec(a.state.heading), vb = headingVec(b.state.heading);
        const closing = (va.x * a.state.speed - vb.x * b.state.speed) * nx + (va.y * a.state.speed - vb.y * b.state.speed) * ny;
        // Two of one squadron (a captain's escorts, her and hers, a group, a guild) bump and fend off: no ram between
        // friends (the quicker sea of docs/23 had two escorts at station hole each other).
        // A newcomer's bump in the starting sea (the first-hour runs: her helmsman brushed a Crown patrol at Saltmarrow's
        // mouth, the patrol took it for a ram and sank her — 846 and 882 hull in the measure, «HOSTILE» patrols 17 m off in
        // the robot's runs): two ships at peace, neither under Ramming Speed, one a sheltered captain — they fend off.
        // (forum 2026-10-30, Нефигугум, post 26: «я их тараню, они агрессируют на меня, сопровождение нападает на них» —
        // past the starting sea too: a bump between ships at peace is no ram anywhere. Only Ramming Speed, a ram on one's
        // own mark — her «Атаковать», an NPC's prey, a ship she fired on just now — or two ships at war make one; no
        // infamy, no quarrel, no escort's answer from a brush.)
        const peace = !this.meantRam(a, b) && !this.meantRam(b, a) && !this.isHostile(a, b) && !this.isHostile(b, a);
        // (forum 34: a peaceful ship and a captain whose colours keep her off it — a bump, whoever meant it, both ways)
        const friends = peace || (a.ownerId !== null && a.ownerId === b.ownerId) || damageBlocked(this, a, b) === 'friendly' || havenBlocked(this, a, b) !== null || raftBlocked(this, a, b) !== null || peaceBlocked(this, a, b) !== null || peaceBlocked(this, b, a) !== null; // (docs/40: nor a ram on a captain moored at the Raft of the Blight)
        if (closing > 3 && friends) {
          // (forum 40: a bump costs the captain who ran into her a little of her own hull — no blow on the other, no
          // aggression, no skull: bump.ts)
          bumpBlow(this, a, b, closing, (va.x * nx + va.y * ny) * a.state.speed, -(vb.x * nx + vb.y * ny) * b.state.speed);
          a.state.speed *= 0.6;
          b.state.speed *= 0.6;
        } else if (closing > 3) {
          // The rammer is the ship under Ramming Speed if one is, else the one whose way carried her into the other (the
          // pair comes in the order of their ids: a merchant running into a captain's side made the captain the rammer —
          // a Wanted for a bump she never made, and the patrols on her: QA playthrough, 2026-10-12).
          const ra2 = a.hasEffect('ramming_speed'), rb2 = b.hasEffect('ramming_speed');
          const intoB = (va.x * nx + va.y * ny) * a.state.speed, intoA = -(vb.x * nx + vb.y * ny) * b.state.speed;
          if (rb2 && !ra2) this.ram(b, a, closing);
          else if (ra2 && !rb2) this.ram(a, b, closing);
          else if (intoA > intoB) this.ram(b, a, closing);
          else this.ram(a, b, closing);
          a.state.speed *= 0.4;
          b.state.speed *= 0.6;
        }
      });
    }
  }

  /** A ram she meant (forum 2026-10-30): under Ramming Speed, on her «Атаковать» mark or an NPC's prey, or on a ship she
   *  struck within RAM_MEANT_SEC. Anything else between ships at peace is a bump: they fend off. */
  meantRam(a: ShipEntity, b: ShipEntity): boolean {
    if (a.hasEffect('ramming_speed')) return true;
    // (Hull to Hull, the boarder's talent: her own hand on the helm driving her into a ship is her grapple)
    if (a.hasFlag('hull_to_hull') && a.isPlayer && !autosailOf(a)) return true;
    const run = pursuitOf(a);
    if (run && run.roam === undefined && run.target === b.id) return true;
    if (this.npcs.get(a.id)?.target === b.id) return true;
    return (b.attackers.get(a.id) ?? -Infinity) > this.now - RAM_MEANT_SEC;
  }

  /** Two hulls meet at `closing` (m/s of her way into the other): the ram's blow both ways. A share of the hull struck
   *  (docs/25 item 22, was closing² × 2.2 flat: one ship sunk at ⚓1, a fifth of one at ⚓10): RAM_SHARE of a hull at ⚓1 at
   *  her own class's top speed, and the same share of a broadside of her ⚓ higher (the anchors' correction), by the square
   *  of her way into her; the heavier hull deals the more. Ramming Speed ×3 → ×4 by its rank; past the broadside's alpha
   *  limit the blow strikes a quarter as hard, as a broadside's balls do. */
  ram(a: ShipEntity, b: ShipEntity, closing: number): void {
    this.hullToHull(a, b);
    this.hullToHull(b, a);
    const ma = SHIP_CLASSES[a.loadout.classId].hull, mb = SHIP_CLASSES[b.loadout.classId].hull;
    const ka = a.hasEffect('ramming_speed') ? kitNums(this, a, 'ramming_speed') : null;
    const ramA = a.hasEffect('ramming_speed') ? ka?.n.ram ?? 3 : 1;
    // Reinforced Bow deals more and takes less; Iron Strapping shrugs off rams.
    const ramMul = (x: ShipEntity, y: ShipEntity) => Math.max(0, 1 + tval(x.stats, 'ramDealt')) * Math.max(0.2, 1 + tval(y.stats, 'ramTaken')) * Math.max(0.2, 1 - tval(y.stats, 'strapping'));
    const way = (s: ShipEntity) => Math.min(1.69, (closing / Math.max(1, SHIP_CLASSES[s.loadout.classId].maxSpeed)) ** 2);
    // A blow as a share of the struck hull (of the rammer's own on a ship off the table, whose scale is her own).
    const blow = (on: ShipEntity, by: ShipEntity, share: number) => {
      const table = on.onLadder && !on.zoneBoss && !on.cls.monster && on.npcRole !== 'beast';
      const lvl = table ? on.combatLevel : by.combatLevel;
      let h = RAM_SHARE * (volleyShare(lvl) / volleyShare(1)) * share * (table ? on.stats.hullMax : Math.min(on.stats.hullMax, by.stats.hullMax));
      const cap = table ? on.stats.hullMax * alphaShare(on.combatLevel) : Infinity;
      if (h > cap) h = cap + (h - cap) * ALPHA_OVER_RAM;
      return h;
    };
    // War Cry then the ram within its window (the Reaver's combo, docs/25 item 41): a quarter harder and her men.
    const combo = ramA > 1 && this.now - (a.kit.cast.war_cry ?? -1e9) <= 5 && !!kitNums(this, a, 'war_cry');
    const dealt = blow(b, a, way(a) * (ma / (ma + mb)) * 2 * ramA * ramMul(a, b) * (combo ? 1.25 : 1));
    const h0 = b.hull;
    applyDamage(this, b, { hull: dealt, crew: 1, morale: 4 }, a);
    if (ka && h0 > b.hull) skillNumber(this, b, 'ramming_speed', { dmg: h0 - b.hull });
    if (combo) {
      comboCue(this, a, 'war_cry');
      killMen(this, b, Math.round(b.stats.crewMax * 0.03), a);
    }
    // «Сорванные снасти» (owner, 2026-10-29): a ram under Ramming Speed that lands tears her rigging — her way ×0.65 for
    // 3.5 s over every buff of her speed (ShipEntity.sailParams); a second ram renews it, never stacks.
    if (ramA > 1 && b.alive && h0 > b.hull) {
      b.addEffect({ id: TORN_RIGGING.id, until: this.now + (ka?.n.snagDur ?? TORN_RIGGING.dur), source: a.id }, this.now);
      this.toastShip(b, TORN_YOU, 'bad');
      this.toastShip(a, TORN_HER, 'good');
    }
    if (ka?.n.leaks) b.leaks = Math.min(8, b.leaks + ka.n.leaks);
    if (ka?.n.shock) {
      b.morale = Math.max(0, b.morale - 15);
      killMen(this, b, Math.round(b.stats.crewMax * 0.03), a);
    }
    if (b.named && a.isPlayer) b.scar = 'ram';
    if (a.named && b.isPlayer) a.scar = 'ram';
    applyDamage(this, a, { hull: blow(a, b, way(a) * (mb / (ma + mb)) * 2 / ramA * ramMul(b, a) * (ka?.n.bow ? 0.5 : 1)), morale: 2 }, b);
    // The boarding ram (rank 3's facet): the grapples bite at once.
    if (ka?.n.grapple && !a.boarding && !b.boarding && b.alive && canBoard(this, a, b) === null) startBoarding(this, a, b, 'standard');
    this.emit({ k: 'fx', fx: 'ram', x: Math.round((a.state.x + b.state.x) / 2), y: Math.round((a.state.y + b.state.y) / 2) }, a.state.x, a.state.y);
  }

  // ================================================================= periodic systems

  private everySecond(): void {
    const now = this.now;
    this.bosses.second(this);
    this.zoneBosses.second(this); // the great ships of the seas (docs/21)
    stepInvasions(this); // docs/19 E16: the Choir's invasions, the black tides
    stepShoreBosses(this); // the great ones ashore: their calendar (2026-10-03)
    mendEscortsAtSea(this); // forum 2026-10-30: the ships with a captain mend at sea out of a fight (fleet.ts)
    stepEvents(this);
    stepLiveOps(this); // docs/34: the panel's scheduled events, the funnel's look at each captain
    expeditionsSecond(this);
    digNoise(this);
    stepSeasons(this);
    stepCommon(this);
    stepTasks(this);
    chatPrune(this, 60); // docs/28: the chat's window (eight hours, fifty lines), once a minute
    chatSave(this, CHAT_SAVE_EVERY); // docs/28: the channels into the database a few seconds after a line (a restart keeps them)
    stepEmpires(this);
    // (the seldom steps each keep their period but take a second of their own in it — stacked on the same second
    // they made the tick's spikes: docs/19 E19's open item, 2026-10-09)
    const sec = Math.floor(now);
    if (sec % 60 === 0) legendaryCalendar(this);
    // Nearest player distance for NPC LOD.
    const players: ShipEntity[] = [];
    for (const s of this.sessions) if (s.ship && !s.ship.docked) players.push(s.ship);
    for (const s of this.byAccount.values()) if (s.disconnectedAt !== null && s.ship && !players.includes(s.ship)) players.push(s.ship);
    // (2026-10-16, the dense sea: the sea's ships about 200 captains are some 4,000 — each against every captain was
    // 800,000 sums a second, a spike of its own. The captains in cells of PLAYER_CELL: a ship looks in the nine about
    // her; none there — every captain is over PLAYER_CELL off, past every rate the distance sets — a far number.)
    const cells = new Map<number, ShipEntity[]>();
    const ck = (cx: number, cy: number) => cy * 4096 + cx;
    for (const p of players) {
      const k = ck(Math.floor(p.state.x / PLAYER_CELL), Math.floor(p.state.y / PLAYER_CELL));
      const c = cells.get(k);
      if (c) c.push(p);
      else cells.set(k, [p]);
    }
    for (const [id] of this.npcs) {
      const ship = this.ships.get(id);
      if (!ship) continue;
      let best = Infinity;
      if (players.length) {
        const cx = Math.floor(ship.state.x / PLAYER_CELL), cy = Math.floor(ship.state.y / PLAYER_CELL);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          for (const p of cells.get(ck(cx + dx, cy + dy)) ?? []) {
            const d = Math.abs(p.state.x - ship.state.x) + Math.abs(p.state.y - ship.state.y);
            if (d < best) best = d;
          }
        }
        if (best === Infinity) best = PLAYER_CELL * 4; // far from all (finite: «no captain at all» is Infinity)
      }
      this.nearestPlayer.set(id, best * 0.75);
    }

    for (const s of this.sessions) {
      stepRefit(this, s); // yards finish their work by the wall clock
      stepShop(this, s); // the shop's subscription day and fair wind (owner, 2026-10-15)
      stepCosmetics(this, s); // docs/32 §12: the earned cosmetics
      stepPromo(this, s); // her personal offers rotated (owner, 2026-10-15)
      stepGift(this, s); // a new day: her daily gift ready (owner, 2026-10-16)
      stepPass(this, s); // «Сезонная карта»: a new day's challenges, a new season (owner, 2026-10-30)
    }
    stepNotices(this); // the Telegram notices to captains away (owner, 2026-10-16): once a minute, only with a bot
    stepAdvice(this); // the advice mailer: aboard every ten minutes (letters), away once a day (letters, e-mail, VK, Telegram)
    stepScoutNotices(this); // a scout home while her captain is away: the bot's word (owner, 2026-10-17)
    stepDirector(this); // the sea director: signs on the horizon, things aboard (docs/12 P2)
    stepMinigames(this); // island scenes and mini-games left open lapse
    stepTreks(this); // walks across the islands left alone lapse (docs/16 #21)
    stepSeaLife(this); // the small life of the sea between the director's encounters
    stepPods(this); // good omens alongside: dolphins, a humpback, orcas (docs/16 #9)
    stepTraffic(this); // the sea's own ships kept about every captain at sea
    stepFishing(this); // shoals, nets, rods, lamps and pots (docs/12 P3)
    beastSecond(this); // the beasts rise and go, the carcasses bleed and are flensed (docs/12 P4)
    stepWanted(this); // the named pirates, their trail, their lairs; the hunters (docs/12 P5)
    stepRaiding(this); // convoys, rockets, tips, the lanes' heat, the guarded (docs/12 P6)
    stepHires(this); // the ships of the sea hired as guards: the clock, the chip (owner, 2026-10-25)
    stepHueAndCry(this); // forum 34: the law's patrols after a skulled pirate (flaglaw.ts)
    stepPatent(this); // «Каперский патент»: its week, its void, the enemy's harbours after her (patent.ts)
    if (sec % 10 === 0) stepEstate(this); // outposts at work, raided and robbed (docs/12 P7)
    stepCaravans(this); // one's own caravans at sea (docs/12 P8)
    stepCompanions(this); // the orca calves in their captains' wakes (docs/12 P10 #2)
    stepPets(this); // the parrots' watch (docs/12 P10 #3)
    stepDice(this); // the tavern tables (docs/12 P10 #4)
    stepBlight(this); // docs/40: the Blighted Sea — its Heart's calendar, the casks, the Chosen, the week
    stepRegatta(this); // the Regatta of Equal Waters (docs/12 P10 #5)
    stepStorms(this); // the heart of the Storm of the Century (docs/12 P10 #14)
    if (Math.floor(this.now) % 2 === 0) stepShipFix(this); // a ship's level put right once (shipfix.ts)
    if (Math.floor(this.now) % 2 === 0) stepIsleFix(this); // an island put right once (islefix.ts)
    if (Math.floor(this.now) % 2 === 0) stepOnceLetters(this); // a letter sent once (onceletters.ts)
    if (Math.floor(this.now) % 2 === 0) stepCargoFix(this); // a hold a patrol emptied, given back once (cargofix.ts)
    if (Math.floor(this.now) % 2 === 0) stepCrewFix(this); // the trades' practice put right once (crewfix.ts)
    if (Math.floor(this.now) % 2 === 0) stepDescentFix(this); // the Stair's prize given back once (descentfix.ts, forum 140)
    if (Math.floor(this.now) % 2 === 0) stepService(this); // letters of marque: orders, sunsets, the law's eye (docs/12 P10 #15)
    stepDescent(this); // the Descent into the Abyss (docs/12 P10 #17)
    if (sec % 5 === 0) stepHolidays(this); // the sea's holidays (docs/12 P10 #18)
    if (sec % 60 === 30) stepBazaar(this); // the Floating Bazaar's takings and old stalls (docs/12 P10 #19)
    stepAuction(this); // the trophy auction of the free ports (docs/16 #13)
    if (sec % 10 === 3) for (const s of this.sessions) sendBazaarShadows(this, s);
    if (sec % 10 === 6) stepBottles(this); // bottles adrift (docs/12 P10 #6)
    if (sec % 5 === 1) stepWonders(this); // the wonders of the sea (docs/12 P10 #8)
    if (sec % 5 === 2) stepOmens(this); // the omen of the day (docs/12 P10 #9)
    if (sec % 5 === 3) stepDutchman(this); // the Flying Dutchman's week (docs/12 P10 #10)
    if (sec % 30 === 15) stepFates(this); // the officers' requests and loves (docs/12 P10 #11)
    stepRenown(this, true); // careers, the week's challenges, the album, feats (docs/16 #26–29) — a fifth of the captains a second
    if (sec % 5 === 4) stepWorldGoals(this); // the sea's goals of the week (docs/16 #32)
    if (sec % 5 === 1) stepTattoos(this); // Old Needle, the deeds that earn tattoos, hidden quests (docs/12 P9)
    if (sec % 5 === 2) stepH3(this); // the Heroes' calendar: dawns, weeks, mines, halls (docs/17 H3)
    stepH4(this); // the adventure map: guards, things to visit, the Grail's diggers (docs/17 H4)
    stepLairs(this); // the lairs of the land's creatures: what each captain sees, her card (docs/18 II)
    stepDrifts(this); // drifting creatures, the season's legend (docs/18 IV)
    if (this.tick % 20 === 0) stepTrials(this); // docs/19 E3: a trial whose captain is gone
    if (this.tick % 20 === 0) stepAbyssRaid(this); // docs/19 E11: the raid's owed paid, a boarding long over forgotten
    stepCitadels(this); // docs/19 E4–E8: the windows, the hours held, the week, the season, the charts
    stepSeaMarks(this); // the boats at the dense sea's marks
    stepSeaFinds(this); // docs/19 D5: the sea's small things; her time at sea for the day's caps
    stepWrecks(this); // seaux: her own wreckage (48 h a spot), taken as she passes
    stepCastaways(this); // seaux: castaways hauled aboard as she passes
    stepRoamers(this); // docs/19 D7: the creatures roaming the sea, as HoMM3's neutral stacks
    stepTame(this); // the creatures of the army: the starving and the unhappy slip away (docs/18 #39)
    for (const s of this.sessions) settleRefugees(this, s);
    stepBoats(this);
    settleCrimes(this);
    stepSocial(this);
    stepPost(this);
    stepPvp(this);
    stepPvpRank(this); // the PvP season's turn, the season's titles (pvprank.ts)
    stepHoldings(this);
    stepGuilds(this);
    stepSieges(this);
    if (sec % 5 === 3) recordTrails(this);
    for (const [id, t] of this.sunkRecently) if (now - t > 900) this.sunkRecently.delete(id);
    for (const [id, v] of this.volleys) if (now - v.t > 30) this.volleys.delete(id);

    // Loot: expiry and pickup.
    for (const l of this.loot.values()) {
      if (l.expires <= now) {
        this.loot.delete(l.id);
        continue;
      }
      // («Призовая команда», forum 57: «по морскому праву приз — это отправить шлюпку забрать груз с тонущего врага»):
      // her boats bring in a sunk ship's casks from PRIZE_BOATS_R off — she need not sail onto the wreck)
      this.grid.query(l.x, l.y, l.wreck ? PRIZE_BOATS_R + 40 : 60, (id) => {
        const s = this.ships.get(id);
        if (!s || !s.isPlayer || !s.alive || s.docked || s.ghost) return;
        if (s.hasEffect('submerged') || s.hasEffect('ghost_return')) return; // a ghost cannot haul casks aboard
        if (l.ownerOnly !== undefined && s.accountId !== l.ownerOnly) return;
        if (l.claim && l.claim.until > now && s.accountId !== l.claim.account && !sameGroupAccounts(this, s.accountId, l.claim.account)) return;
        if (l.jetsam && l.jetsam.until > now && s.accountId === l.jetsam.account) return; // her own jetsam: not straight back aboard
        const reach = l.wreck && s.rank('brd_prize_crew') > 0 ? Math.max(PRIZE_BOATS_R, s.stats.length / 2 + 30) : s.stats.length / 2 + 30;
        if (dist(s.state.x, s.state.y, l.x, l.y) > reach) return;
        this.pickupLoot(s, l);
      });
    }

    // Presence in Redis every ten seconds (other processes see who sails here).
    if (this.shared && this.tick % 200 === 0) this.shared.heartbeat([...this.sessions].filter((x) => x.authed && x.disconnectedAt === null).map((x) => ({ id: x.accountId, name: x.name })));
  }

  /** A ship's once-a-second upkeep, run for a twentieth of the ships each tick (by id). */
  private shipSecond(ship: ShipEntity): void {
    const now = this.now;
    {
      if (ship.effects.length && ship.effects.some((e) => e.until <= now)) ship.recompute(now);
      ship.region = regionAt(this.world, ship.state.x, ship.state.y);
      if (!ship.alive || ship.docked || ship.cls.monster || ship.zoneBoss) return; // (a zone boss keeps herself: zonebosses.ts)
      const brain = this.npcs.get(ship.id);
      if (brain && !brain.active) return;
      this.shipUpkeep(ship);
      stepSpirit(this, ship);
      stepTalentEffects(this, ship);
      stepAbyssShip(this, ship);
      stepSurvival(this, ship);
      if (ship.isPlayer) {
        stepTalents(this, ship);
        stepSeaSkills(this, ship); // her captain's passive and the fields of her abilities (docs/25 items 17, 30, 33, 36)
        stepGifts(this, ship); // a premium hull's gift at sea (docs/02 §1.A.9)
        surrenderTerms(this, ship);
      }
      // Scuttle Charges: the fuse has burned down.
      if (ship.scuttleAt && now >= ship.scuttleAt) {
        ship.hull = 0;
        this.beginSinking(ship);
      }
      // No Quarter: the taken ship goes down.
      if (ship.sinkAt && now >= ship.sinkAt) {
        ship.sinkAt = 0;
        ship.hull = 0;
        this.beginSinking(ship);
      }
    }
  }

  /** Each captain's once-a-second chores: chunk streaming, discovery, regions, lingering ships, private state.
   *  Run for a twentieth of the captains each tick (by account id), so a crowd costs no spike. */
  private sessionSecond(s: PlayerSession): void {
    const now = this.now;
    {
      if (s.disconnectedAt !== null) {
        if (now >= s.lingerUntil && !(s.ship && s.ship.inCombat(now) && now < s.lingerUntil + 60)) this.retireSession(s);
        return;
      }
      if (!s.ship || !s.profile) return;
      exitSecond(this, s); // «Выход» (forum 45): called off by a shot or a battle, or her moment come
      if (s.leaving) return;
      // An order that waited for the shot to stop: given again now she is clear.
      if (s.whenClear) {
        // Its moment gone: the time out, or she boarded, grappled, sunk or in port since (a boarding is its own fight).
        if (now > s.whenClear.until || s.ship.boarding || !s.ship.alive || (s.ship.docked && s.whenClear.msg.t !== 'repair')) {
          // (its time run out with nothing done: told — the dock tapped at speed under the helmsman waited 30 s and
          // vanished without a word, QA 2026-10-22)
          if (now > s.whenClear.until && s.ship.alive && !s.ship.boarding && !s.ship.docked) this.sendTo(s, { t: 'toast', msg: ORDER_LAPSED, kind: 'bad' });
          s.whenClear = null;
        }
        else if (!s.ship.underFire(now) && (s.whenClear.way === undefined || Math.abs(s.ship.state.speed) <= s.whenClear.way)) {
          const m = s.whenClear.msg;
          s.whenClear = null;
          this.handle(s, m);
        }
      }
      if (s.pendingBoarding && now - (s.pendingBoarding.at ?? now) >= BOARD_SETTLE_SECS) this.settleSpoils(s);
      this.streamChunks(s);
      this.discover(s);
      fogSecond(this, s); // the fog of war: her lookouts, her island's reach, her scouts (owner, 2026-10-17)
      logSecond(this, s); // forum post 45: her log, the navigator's perks' measure (charting.ts)
      this.recordSightings(s);
      if (s.ship.landing) stepLanding(this, s.ship);
      spotSecond(this, s); // the work at a spot: her anchor kept in step with it (spotwork.ts)
      stepAdrift(this, s); // torn sails, no sailcloth: the jury rig and the stranded prompt (owner, 2026-10-20)
      expireForwards(this, s);
      expireOptions(this, s);
      expireRuns(this, s); // the merchants' runs (docs/16 #12)
      stepHearsay(this, s); // where the tavern's whispers led (docs/16 #14)
      discoverCoves(this, s);
      havenSecond(this, s);
      waySecond(this, s); // docs/35: a moored captain drifted off; her fallen told
      islesSecond(this, s); // lighthouses, lookouts, bared banks, her caches (docs/16 #22–25)
      isle18Second(this, s); // the zones, the turtle islands, the supply routes (docs/18 III)
      stepExplorer(this, s);
      stepMind(this, s.ship);
      stepCrewLife(this, s); // officers speak, the men's mood, practice, the wounded (docs/16 #16–19)
      stepCompany(this, s);
      stepFleet(this, s);
      stepOwnShips(this, s); // her own ships: hold, sight, the fisher's nets (docs/15 item 4)
      stepAbyss(this, s);
      stepBridges(this, s);
      stepBuiltShip(this, s);
      questEvent(this, s, { k: 'tick', dt: 1 });
      stepContracts(this, s); // docs/19 E15: the Admiralty's contracts — lapsed, watches counted, raiders after the cargo
      dailyRollover(this, s);
      // After a mutiny they sail her to port themselves.
      const bound = mutinyCourse(this, s.ship, s.profile.company);
      if (bound && !s.ship.docked) {
        s.ship.seizedHelm = { until: now + 2, x: bound.x, y: bound.y };
        if (dist(bound.x, bound.y, s.ship.state.x, s.ship.state.y) < 700 && !s.ship.underFire(now)) this.dockShip(s, bound);
      }
      syncKeel(this, s);
      this.stepDump(s);
      if (s.ship.hasEffect('false_colors')) {
        let close = false;
        this.forShipsNear(s.ship.state.x, s.ship.state.y, 60, (o) => {
          if (o.npcRole === 'patrol' && dist(o.state.x, o.state.y, s.ship!.state.x, s.ship!.state.y) < 50) close = true;
        });
        if (close) unmask(this, s.ship, 'a patrol came alongside');
      }
      if (this.tick % 1200 < 20) priceLetters(this, s, (pt) => recordIntel(this, s, pt));
      if (this.tick % 200 < 20) tendCaravans(this, s, (c, from) => planMerchantVoyage(this, c, this.npcs.get(c.id)!, from));
      checkDeeds(this, s, 1);
      heroSecond(this, s); // the hero's will by the day and in port (docs/17 H2)
      coloursSecond(this, s); // the colours ordered in port go up (docs/24 D2)
      berthCallSecond(this, s); // the ship sent for comes alongside (forum 40)
      onboardingSecond(this, s);
      if (this.tick % 100 < 20) isleFirstCheck(this, s); // the island's first build (owner, 2026-10-28)
      firstFightsSecond(this, s); // docs/23 item 81
      abyssSecond(this, s);
      blightSecond(this, s); // docs/40: the Veil, the Taint, the hunters, the Raft (nothing for a captain elsewhere)
      legendarySecond(this, s);
      // The governor's purple, unless a season pennant is flown.
      const gov = !s.profile.pennant && s.ship.guildTag && governsAny(this, s.accountId) ? GOVERNOR_PENNANT : s.profile.pennant;
      if (gov !== s.ship.pennant) {
        s.ship.pennant = gov;
        this.refreshInfo(s.ship);
      }
      tickLoan(this, s);
      if (this.tick % 1200 < 20) decayClaims(this, s.profile);
      s.siteViews = this.sites.filter((x) => x.holder === s.accountId && x.until > this.now).map((x) => siteView(this, s, x));
      const own = s.ship.docked || s.ship.landing ? null : ownSiteNear(this, s);
      const land = s.ship.docked || s.ship.landing || own ? null : findLandable(this, s);
      const cove = !s.ship.docked && Object.keys(s.ship.cargo).some((g) => GOODS[g as GoodId].contraband) ? coveAt(this, s.ship) : null;
      const tmap = s.ship.docked || s.ship.landing ? null : mapHere(this, s);
      const wreck = s.ship.docked || s.ship.landing || tmap ? null : wreckHere(this, s.ship);
      const wreckWhy = wreck ? canDive(this, s, wreck) : null;
      const city = s.ship.docked || s.ship.landing ? null : cityPrompt(this, s);
      const legend = s.ship.docked || s.ship.landing ? null : legendWreckHere(this, s.ship);
      const stair = s.ship.docked || s.ship.landing ? null : descentLandable(this, s);
      const convoy = s.ship.docked || s.ship.landing ? null : escortOffer(this, s); // sign on as a League convoy's escort (docs/16 #6)
      const isle = s.ship.docked || s.ship.landing || own ? null : islesPrompt(this, s); // a dark lighthouse's keeper, a bared bank (docs/16 #23, #25)
      // A job of hers that lands here: her landing comes first (QA playthrough B, docs/30; exploration.ts startLanding) —
      // before a wreck or a buried chest on the same beach too (late-game QA 2026-10-23: the campaign's «высадитесь на
      // острове» ended its run by a campaign wreck in the shallows, and the bar had «Нырять» where «Высадка» should be).
      const job = !!land && questLandsHere(s.profile, land.island.id, land.feature);
      s.landable = stair
        ? stair
        : legend
        ? { island: 'the sea floor', feature: `wreck of the ${LEGENDARY[legend.id].name}`, action: 'raise' as const, blocked: legend.owner === s.name ? undefined : `only ${legend.owner ?? 'her captain'} can raise her` }
        : city
        ? city
        : cove
        ? { island: cove.name, feature: 'buyers for contraband (90% of Fogmouth)' }
        : job && land
        ? { island: land.island.name, feature: featureName(land.island, land.feature) }
        : tmap && tmap.kind === 'player'
        ? { island: this.world.islands[tmap.island ?? -1]?.name ?? tmap.name, feature: "a captain's buried chest", action: 'dig' } // docs/16 #22
        : tmap
        ? { island: tmap.name.replace(/^.* — /, ''), feature: `buried treasure (${tmap.name.replace(/ — .*$/, '').toLowerCase()})`, action: 'dig' }
        : wreck
        ? { island: 'the sea floor', feature: `${wreck.name} (${wreck.depth} m)`, action: 'dive', blocked: wreckWhy ?? undefined }
        : own
        ? { island: own.island.name, feature: `stockpile of ${GOODS[own.site.good].name.toLowerCase()} (${Math.floor(own.site.stock)})` }
        : convoy
        ? { island: `League convoy for ${convoy.to}`, feature: `${convoy.pay} silver on arrival`, action: 'escort' as const, blocked: convoy.blocked }
        : isle
        ? isle
        : land ? { island: land.island.name, feature: featureName(land.island, land.feature) } : null;
      // A mine ashore (docs/17 H3): the flag goes up before the boats row for anything else on its island.
      const flag = s.ship.docked || s.ship.landing || job ? null : mineLandable(this, s);
      if (flag && (!s.landable || (land && s.landable.island === land.island.name && !s.landable.action))) s.landable = flag;
      // docs/18 #28, #31: an island's level against hers on the prompt; a turtle island's back when nothing else calls.
      if (land && s.landable && s.landable.island === land.island.name && !s.landable.action) s.landable = { ...s.landable, ...landDanger(this, s, land.island) };
      if (!s.landable && !s.ship.docked && !s.ship.landing) s.landable = turtlePrompt(this, s);
      // A great one ashore within the boats' reach of its shore (shorebosses.ts): the land key lands against it first —
      // unless a job of hers lands here (above).
      if ((!s.landable || (land && s.landable.island === land.island.name && !s.landable.action)) && !job && !s.ship.docked && !s.ship.landing) s.landable = shoreBossPrompt(this, s) ?? s.landable;
      // docs/18 II: a lair of the land's creatures within the boats' reach — the land key lands against it.
      if ((!s.landable || (land && s.landable.island === land.island.name && !s.landable.action)) && !job && !s.ship.docked && !s.ship.landing) s.landable = lairPrompt(this, s) ?? s.landable;
      if (!s.ship.docked && !s.ship.landing && !s.ship.boarding && !stair && !legend && !city && !cove &&
          (!s.landable || !s.landable.action || ['dig','dive'].includes(s.landable.action))) {
        const hull = salvageTarget(this, s);
        if (hull) s.landable = { action: 'raise', island: 'Salvage King', feature: hull.name,
          blocked: s.ship.underFire(this.now) ? 'Not while under fire' : undefined };
      }
      const wNow = this.weatherOf(s.ship);
      const wPrev = this.lastWeather.get(s);
      if (wPrev && wPrev !== wNow) this.sendTo(s, { t: 'toast', msg: WEATHER_TOAST[wNow], kind: wNow === 'storm' || wNow === 'black_storm' ? 'bad' : 'info' });
      // A storm is an event, not only a danger (owner, 2026-09-29): told the stakes as it breaks, paid for riding it out.
      if (wPrev && wPrev !== wNow && wNow === 'storm' && !s.ship.docked) this.sendTo(s, { t: 'toast', msg: 'Ride out the storm at sea: the sea pays back those who stay.', kind: 'info' });
      if (wPrev === 'storm' && wNow !== 'storm' && !s.ship.docked && s.ship.alive) {
        this.grantXp(s, pointsXp(s.profile.level, 120 + s.ship.cls.tier * 40), 'Rode out the storm');
        const v = headingVec(this.rng.float() * Math.PI * 2);
        const good = this.rng.pick(['sailcloth', 'planks', 'spices', 'rum', 'pearls'] as GoodId[]);
        this.dropPrivateLoot(s.accountId, s.ship.state.x + v.x * 220, s.ship.state.y + v.y * 220, { [good]: good === 'pearls' ? this.rng.int(1, 3) : this.rng.int(3, 8) }, 300);
        this.sendTo(s, { t: 'toast', msg: 'The storm has passed. Something floats where it raged.', kind: 'good' });
      }
      this.lastWeather.set(s, wNow);
      if (this.tick % 60 < 20) this.sendFronts(s);
      const region = s.ship.region;
      if (region !== s.lastRegion) {
        s.lastRegion = region;
        const r = REGIONS[region];
        this.sendTo(s, { t: 'ev', list: [{ k: 'region', region, safety: r.safety }] });
        if (!s.profile.regionsSeen.includes(region)) {
          s.profile.regionsSeen.push(region);
          if (s.profile.regionsSeen.length > 1) this.grantXp(s, pointsXp(s.profile.level, 150 + r.strangeness * 600), `Discovered ${r.name}`);
        }
      }
      if (s.ship.distanceLog > 0) {
        s.profile.stats.distance += s.ship.distanceLog;
        seasonStat(this, s, 'distance', s.ship.distanceLog / 1000);
        renownDistance(this, s, s.ship.distanceLog / 1000); // the week's longest log (docs/16 #27)
        s.ship.distanceLog = 0;
      }
      this.pushSelf(s);
    }
  }

  private shipUpkeep(ship: ShipEntity): void {
    const now = this.now;
    const st = ship.stats;
    // Morale drifts toward a baseline set by provisions, rum and cursed cargo.
    let baseline = 70;
    if (ship.isPlayer && !foodAboard(ship)) baseline = 25; // (fish in the hold feed them too: larder.ts)
    if ((ship.cargo.rum ?? 0) > 0) baseline += 8;
    if ((ship.cargo.cursed_relics ?? 0) > 0 && ship.cls.passive.id !== 'dead_crew') baseline -= 6 + Math.min(20, (ship.cargo.cursed_relics ?? 0) * 2);
    if (this.weatherOf(ship) === 'black_storm') baseline -= 15;
    baseline -= CURSE_MORALE[curseStage(ship.curse)];
    baseline -= weariness(this, ship); // a long voyage wears on a crew
    baseline += tval(st, 'moraleBase'); // cooks, one-legged storytellers, superstition
    // A cook of her own island: lying by it, her spirits do not fall (forum 129).
    const beforeSpirits=ship.morale;
    const drift = clamp(baseline - ship.morale, -1, 1);
    if (drift >= 0 || !cookKeeps(this, ship)) ship.morale += drift * st.moraleRegen;
    ship.morale = clamp(ship.morale, 0, 100);
    if(ship.isPlayer)ship.noteSpirits(beforeSpirits,'Восстановление и усталость в пути');

    // Provisions: FOOD_PER_40 units feed 40 sailors for a minute (passage.ts), eaten every tenth second of each ship's own. (This runs on the
    // ship's own tick of each second, so `tick % 200` alone matched only ships whose id is a multiple of 20.)
    if (ship.isPlayer && Math.floor(this.tick / 20) % 10 === 0) {
      const frontier = REGIONS[ship.region].safety === 'lawless' ? Math.max(0.5, 1 - 1.25 * tval(st, 'frontier')) : 1;
      // docs/18 #37: the creatures aboard eat their own (fish, rum, bone), not the crew's provisions.
      const beasts = creaturesAboard(ship);
      if (beasts > 0) feedCreatures(this, ship, 10);
      const perMin = provisionsPerMinute(ship.crew - beasts, st.provisionUse);
      const eat = (perMin / 6) * frontier; // ten seconds of it (shared/src/data/voyage.ts)
      // by her own island her crew is fed from its stores (forum post 109): five minutes' left fetches half an hour's
      isleLarder(this, ship, perMin, perMin * 5);
      const have = ship.cargo.provisions ?? 0;
      if (have > 0) {
        const left = Math.max(0, have - eat);
        if (left <= 0) delete ship.cargo.provisions;
        else ship.cargo.provisions = Math.round(left * 100) / 100;
        if (left <= 0) this.toastShip(ship, FISH_FOOD.some((g) => (ship.cargo[g] ?? 0) > 0) ? 'The last biscuit is gone: the crew eats the fish in the hold.' : 'The last biscuit is gone. The crew grows mutinous.', 'bad');
      } else if (eat > 0 && eatFish(ship, eat) > 0 && !foodAboard(ship)) this.toastShip(ship, 'The last of the fish is eaten. The crew grows mutinous.', 'bad');
    }

    // Perishables rot in the hold; salt aboard halves the loss.
    if (ship.isPlayer) {
      for (const id in ship.cargo) {
        const g = id as GoodId;
        const spoil = GOODS[g].spoilPerHour;
        const n = ship.cargo[g] ?? 0;
        if (!spoil || n <= 0 || g === 'provisions') continue; // provisions are eaten, not left to rot
        const cold = (catAboard(this.profileOf(ship)) ? 0.5 : 1) * Math.max(0, 1 + tval(st, 'spoilage')) * ((g === 'fish' || g === 'prime_fish') && ship.cls.passive.id === 'wet_well' ? 1 / 3 : 1); // Cold Hold; a fishing hull's iced well
        const acc = (ship.spoilAcc[g] ?? 0) + ((n * spoil * cold * ((ship.cargo.salt ?? 0) > 0 ? 0.5 : 1)) / ECON_HOUR) * (this.weatherOf(ship) === 'rain' ? 1.3 : 1);
        if (acc >= 1) {
          const lost = Math.floor(acc);
          ship.cargo[g] = Math.max(0, n - lost);
          if (!ship.cargo[g]) delete ship.cargo[g];
          ship.spoilAcc[g] = acc - lost;
          this.toastShip(ship, `${lost} ${GOODS[g].name.toLowerCase()} spoiled in the damp hold.`, 'bad');
        } else ship.spoilAcc[g] = acc;
      }
    }
    // Repairs: carpenters consume planks and sailcloth — a third of the hull in half a minute out of the fight (owner,
    // 2026-10-07). Under fire (another ship's shot striking her) they wait, the order standing, and go back to it by
    // themselves when it stops; Battle Repair, Spare Rigging and a sailmaker keep them at it at the old pace.
    if (ship.repairing) {
      const inCombat = ship.underFire(now);
      const rate = inCombat ? (canMend(this, ship) ? st.battleRepairRate * SEA_FIRE_PACE : 0) : 1;
      // Spare Rigging: the sails can be mended under fire even when the hull cannot.
      const sailRate = inCombat ? Math.max(rate, ship.hasFlag('spare_rigging') ? 0.3 * SEA_FIRE_PACE : 0, ship.hasFlag('sailmaker') ? 0.3 * SEA_FIRE_PACE : 0) * (ship.hasFlag('sailmaker') ? 2 : 1) : 1;
      if (rate <= 0 && sailRate <= 0) {
        // (waiting for the shot to stop)
      } else {
        // At sea: planks and sailcloth from the hold; the yard does it at once for silver.
        const crewF = seaCrewShare(ship);
        const hullGain = Math.min(st.hullMax - ship.hull, st.hullMax * (SEA_HULL_PER_MIN / 60) * st.repairRate * crewF * rate);
        const use = Math.max(0.3, 1 + tval(st, 'materialUse')); // Spare Timber
        const planksNeeded = (hullGain / HULL_PER_PLANK) * use;
        const sailGain = Math.min(st.sailHpMax - ship.sails, st.sailHpMax * (SEA_SAILS_PER_MIN / 60) * st.repairRate * crewF * sailRate);
        const clothNeeded = (sailGain / SAILS_PER_CLOTH) * use;
        // A hidden cove has timber and canvas to spare for those who know it.
        const cove = ship.hasFlag('cove_knowledge') && coveAt(this, ship) !== null;
        const oldSalt = ship.hasFlag('old_salt'); // makes do with what the sea gives, at half speed
        const planks = cove ? 1e9 : ship.cargo.planks ?? 0, cloth = cove ? 1e9 : ship.cargo.sailcloth ?? 0;
        let did = false;
        // What is left of a plank (a bolt) is used up first: a part of one mends its part.
        if (hullGain > 0.05 && (planks > 0.01 || oldSalt)) {
          const stocked = planks >= planksNeeded;
          const k = stocked ? 1 : oldSalt ? 0.5 : planks / planksNeeded;
          ship.hull += hullGain * k;
          const used = cove ? 0 : planksNeeded * (stocked ? 1 : planks / planksNeeded);
          if (!cove) ship.cargo.planks = Math.round(Math.max(0, planks - used) * 100) / 100;
          tallyRepair(ship, now, hullGain * k, 0, used, 0);
          did = true;
        }
        if (sailGain > 0.02 && (cloth > 0.01 || oldSalt)) {
          const stocked = cloth >= clothNeeded;
          const k = stocked ? 1 : oldSalt ? 0.5 : cloth / clothNeeded;
          ship.sails += sailGain * k;
          const used = cove ? 0 : clothNeeded * (stocked ? 1 : cloth / clothNeeded);
          if (!cove) ship.cargo.sailcloth = Math.round(Math.max(0, cloth - used) * 100) / 100;
          tallyRepair(ship, now, 0, sailGain * k, 0, used);
          did = true;
        }
        if (ship.rudderHp < 1 && (planks > 0.2 || oldSalt)) {
          ship.rudderHp = Math.min(1, ship.rudderHp + (SEA_RUDDER_PER_MIN / 60) * st.repairRate * (1 + tval(st, 'damageControl')));
          did = true;
        }
        if ((ship.cargo.planks ?? 0) <= 0.01) delete ship.cargo.planks;
        if ((ship.cargo.sailcloth ?? 0) <= 0.01) delete ship.cargo.sailcloth;
        // the «+N» over her as they work (every two seconds)
        const t = ship.repairTally;
        if (t && now - t.at >= 2) {
          const n = t.hull + t.sails - t.shown;
          if (n >= 1) skillNumber(this, ship, 'repair', { heal: n });
          t.shown = t.hull + t.sails;
          t.at = now;
        }
        if (!did) {
          ship.repairing = false;
          const full = ship.hull >= st.hullMax - 0.5 && ship.sails >= st.sailHpMax - 0.5;
          // What they did, with what; and out of what they mend with — what is wanted, in plain words.
          const lack = full ? null : repairLack(ship, cove);
          const done = repairDone(ship);
          if (done) this.toastShip(ship, done, 'good');
          if (lack) this.toastShip(ship, lack, 'bad');
          else if (!done) this.toastShip(ship, 'Repairs complete.', 'good');
          ship.repairTally = null;
        }
      }
    }
    // The eye of a maelstrom grinds ships apart.
    const wp = whirlpoolAt(this.world.whirlpools, ship.state.x, ship.state.y);
    if (wp.core) {
      applyDamage(this, ship, { hull: st.hullMax * 0.02 * seaDamageMul(ship), sails: 2, crew: 0.3, morale: 2 }, null);
      if (this.tick % 60 === 0) this.toastShip(ship, `${wp.core.name} is tearing her apart — claw out of the eye!`, 'bad');
    }
    // The sea's claim.
    if (stepCurse(this, ship)) {
      const stage = curseStage(ship.curse);
      this.toastShip(ship, ['The hull is clean again.', 'Barnacles and bone crust the hull.', 'The planks weep brine; the crew mutters at night.', 'Something glows in the timbers. The deep has claimed her.'][stage], stage >= 2 ? 'bad' : 'info');
    }
    curseAura(this, ship);
    // Brine Mend heal-over-time.
    if (ship.hasEffect('brine_mend') && canMend(this, ship)) {
      // A share of her hull a second (docs/25 item 39: broadsides of her ⚓ over its seconds, abilities.ts).
      const h0 = ship.hull;
      ship.hull = Math.min(st.hullMax, ship.hull + st.hullMax * (ship.talentReady.brineHeal || 0.015 * (ship.talentReady.brinePower || 1)));
      if (ship.hull > h0) skillNumber(this, ship, 'brine_mend', { heal: ship.hull - h0 });
    }
    // Fireship charges.
    if (ship.fuseAt && this.now >= ship.fuseAt) {
      detonateFireship(this, ship);
      return;
    }
    // Leaks, pumps and plugs.
    if (stepFlooding(this, ship)) return;
    // Fire (a fireship's own blaze is her weapon, not her end: she burns without burning down).
    if (ship.hasEffect('fire') && this.npcs.get(ship.id)?.fireship === undefined) {
      applyDamage(this, ship, { hull: st.hullMax * 0.006 * (ship.hasFlag('wet_decks') ? 0.6 : 1), sails: 1.5 }, null);
      // The fire burns men out of her stacks, at the guns and aloft (docs/17 H1): about a man in 250 a second.
      ship.burnMen += Math.max(0.2, ship.crew * 0.004) * (ship.hasFlag('wet_decks') ? 0.6 : 1);
      if (ship.burnMen >= 1 && ship.alive) {
        const n = Math.floor(ship.burnMen);
        ship.burnMen -= n;
        menLost(this, ship, killMen(this, ship, n, null));
      }
    }
    // Storms punish full canvas.
    const w = this.weatherOf(ship);
    const canvas = ship.hasFlag('storm_rider') ? 0 : Math.max(0, 1 + tval(st, 'stormSailDamage'));
    if ((w === 'storm' || w === 'black_storm') && ship.state.sail > 0.8 && ship.cls.passive.id !== 'dead_crew' && canvas > 0 && !voyaging(ship)) {
      const was = ship.sails;
      ship.sails = stormSails(ship.sails, st.sailHpMax * 0.012 * canvas, st.sailHpMax, ship.cargo.sailcloth ?? 0); // (never the jury rig: forum 48)
      if (ship.sails < was && this.tick % 200 === 0) this.toastShip(ship, 'The storm is shredding your canvas — reef the sails!', 'bad');
    }
    // Infamy slowly fades while you behave.
    if (ship.isPlayer && !ship.inCombat(now)) {
      const p = this.profileOf(ship);
      if (p && p.infamy > 0) {
        p.infamy = Math.max(0, p.infamy - WASH_PER_SEC * (1 + tval(st, 'infamyDecay')));
        ship.wantedCache = wantedLevel(p.infamy);
      }
    }
  }

  /** The zone's own ships kept to its quota (every two seconds; public for the density tests). */
  director(): void {
    const now = this.now;
    const counts: Record<NpcRole, number> = { merchant: 0, patrol: 0, pirate: 0, hunter: 0, fisher: 0, ghost: 0, escort: 0, boss: 0, beast: 0 };
    const local = localTraffic(this); // the traffic about captains is not the world's quota
    // The living only (owner, 2026-10-18): a ship going down is replaced at once (density.ts), and is not counted twice.
    payOwed(this); // a ship beaten whose region had no spot out of sight a moment ago (density.ts)
    for (const b of this.npcs.values()) if (!local.has(b.id) && !this.ships.get(b.id)?.sinkingUntil) counts[b.role]++;
    for (const [r, n] of Object.entries(owedByRole(this))) counts[r as NpcRole] += n; // owed to their regions: not twice
    // Each top-up to the region furthest under its share (density.ts): the zone's density kept by area, not only in sum.
    const byRegion = regionCounts(this);
    for (let i = 0; counts.merchant + i < this.quota(QUOTA.merchants) && i < 3; i++) spawnMerchant(this, underRegion(this, 'merchant', byRegion));
    const mods = seasonMods(this);
    // Whatever a replacement's spot left short, three a pass (was one: a crowd of captains sank them faster).
    for (let i = 0; counts.pirate + i < this.quota(Math.round(QUOTA.pirates * mods.pirateMul)) && i < 3; i++) spawnPirate(this, undefined, underRegion(this, 'pirate', byRegion));
    for (let i = 0; counts.fisher + i < this.quota(QUOTA.fishers) && i < 3; i++) spawnFisher(this, underRegion(this, 'fisher', byRegion));
    if (counts.ghost < this.quota(QUOTA.ghosts * mods.ghostMul) && this.rng.chance(0.02 * mods.ghostMul)) spawnGhost(this, mods.ghostsEverywhere);
    if (counts.patrol < 10 && now - this.patrolsSpawnedAt > 300) {
      spawnPatrols(this);
      this.patrolsSpawnedAt = now;
    }
    if (this.tick % 200 === 0) abstractEncounters(this);
    // Encounters near players: the ocean is never empty outside safe waters.
    for (const s of this.sessions) {
      const ship = s.ship;
      if (!ship || ship.docked || !s.profile) continue;
      // Pirate ambushes come from the sea director now (docs/12 P2), with the rest of what happens at sea.
      if (ship.wantedCache >= 3 && this.rng.chance(0.03)) {
        let hunted = false;
        for (const b of this.npcs.values()) if (b.huntAccount === s.accountId) hunted = true;
        if (!hunted) spawnHunter(this, ship, s.accountId);
      }
    }
  }

  /** World market events are brewed 20 minutes before they break; Rumor Mill captains hear of them early. */
  private worldEvent(): void {
    const due = this.pendingEvent;
    if (due) {
      this.pendingEvent = null;
      const gm = this.markets.get(due.port)?.goods[due.good];
      if (!gm) return;
      gm.shock = due.shock;
      this.addRumor(this.portById(due.port)!.x, this.portById(due.port)!.y, due.text);
      const at = this.portById(due.port);
      for (const s of this.sessions) this.sendTo(s, { t: 'toast', msg: `WORLD: ${due.text}`, kind: 'info', ...(at ? { ev: { x: Math.round(at.x), y: Math.round(at.y) } } : {}) });
      this.log(`[event] ${due.text}`);
      return;
    }
    const port = this.rng.pick(this.world.ports.filter((p) => p.key));
    const market = this.markets.get(port.id)!;
    const kinds: [string, GoodId, number, string][] = [
      ['fever', 'medicine', 2.4, `Fever sweeps ${port.name}. Physicians pay any price for medicine.`],
      ['famine', 'provisions', 2.0, `Blight in the fields around ${port.name}: provisions are scarce.`],
      ['siege', 'gunpowder', 2.2, `${port.name} fears a siege and is buying every keg of powder.`],
      ['feast', 'rum', 1.9, `A saint's feast in ${port.name}. The taverns are dry.`],
      ['glut', 'sugar', 0.45, `A glut of sugar in ${port.name}. Prices collapse.`],
      ['yard', 'timber', 2.0, `${port.name}'s yards laid down new keels — timber is gold.`],
    ];
    // (a kind the port's market trades: with three hundred harbours the pick of one it does not came too often — docs/29)
    const trades = kinds.filter(([, g]) => market.goods[g]);
    if (!trades.length) return;
    const [, good, shock, text] = this.rng.pick(trades);
    this.pendingEvent = { id: this.allocId(), port: port.id, good, shock, text, at: this.now + EVENT_LEAD };
    this.nextWorldEvent = this.now + EVENT_LEAD;
    for (const s of this.sessions) if (s.ship?.docked) this.tavernWhispers(s);
  }

  /** Rumor Mill: in port, the taverns already talk about the market event that is coming. */
  tavernWhispers(s: PlayerSession): void {
    const ev = this.pendingEvent;
    if (!ev || !s.ship?.hasFlag('rumor_mill') || !s.profile || s.profile.trade.rumorsHeard.includes(ev.id)) return;
    s.profile.trade.rumorsHeard = [...s.profile.trade.rumorsHeard.slice(-9), ev.id];
    const mins = Math.max(1, Math.round((ev.at - this.now) / 60));
    this.sendTo(s, { t: 'toast', msg: `Tavern talk (in ~${mins} min): ${ev.text}`, kind: 'info' });
  }

  // ================================================================= entities

  allocId(): number {
    return (this.zone?.idBase() ?? 0) + this.nextId++;
  }

  /** Whether a point lies in this process's waters (always, in a single-process world). */
  inZone(x: number, y: number): boolean {
    return !this.zone || this.zone.inZone(x, y);
  }

  /** Ports this process looks after. */
  zonePorts(): Port[] {
    return this.zone ? this.world.ports.filter((p) => this.zone!.regions.has(p.region)) : this.world.ports;
  }

  /** Whether this process runs the world-wide calendars (bounty purses, guild probation). */
  get zoneLead(): boolean {
    return !this.zone || this.zone.lead;
  }

  /** Before a captain crosses into another zone: what cannot follow is settled here. */
  prepareHandoff(s: PlayerSession): void {
    hiresAway(this, s); // a hired guard does not cross into other waters: her contract goes with the profile
    const barter = this.social.barters.get(s.accountId);
    if (barter) cancelBarter(this, barter, `${s.name} has sailed on`);
    if (groupOfAccount(this, s.accountId)) groupLeave(this, s, 'sails into other waters');
    const duel = this.pvp.duelOf.get(s.accountId);
    if (duel) forfeitDuel(this, s);
  }

  /** The session has moved to another zone: forget it here without a lingering ship. */
  dropSession(s: PlayerSession): void {
    if (s.ship) this.removeShip(s.ship.id);
    this.sessions.delete(s);
    if (this.byAccount.get(s.accountId) === s) this.byAccount.delete(s.accountId);
  }

  /** A hit landed in another zone on one of our ships. */
  applyForeignDamage(target: ShipEntity, d: DamagePacket, source: ShipEntity | null): void {
    applyDamage(this, target, d, source);
  }

  /** A ship of ours sank one over the line: the credit is ours to give. */
  creditForeignKill(killer: ShipEntity, victim: ShipEntity, how: 'sunk' | 'boarded'): void {
    this.creditKill(killer, victim, how);
  }

  /** An event from over the line, for our captains who can see it. */
  pushForeignEvent(ev: GameEvent, x: number, y: number): void {
    this.events.push({ ev, x, y });
  }

  /** Another zone rewrote a shared record: drop our copy. */
  invalidateKv(key: string): void {
    if (key === 'guilds') this.guilds.drop();
    else if (key === 'holdings') this.holdings.drop();
    else if (key === 'bounties') this.pvp.drop();
    else if (key.startsWith('board:')) this.post.dropBoard(key.slice(6));
    else if (key === 'empires') this.empires.drop();
    else if (key === 'island_names') {
      applyIslandNames(this);
      for (const s of this.sessions) s.knownChunks.clear();
    } else if (key === 'raised_islands') {
      // Another zone raised an island (or named one): take it into our world too.
      for (const r of this.db.getKv<RaisedIsland[]>('raised_islands') ?? []) {
        const known = this.world.islands.find((is) => is.x === r.x && is.y === r.y);
        if (known) known.name = r.name;
        else onIslandRaised(this, raiseIsland(this.world, r).id);
      }
    }
  }

  spawnNpcShip(role: NpcRole, classId: ShipClassId, faction: FactionId, x: number, y: number, heading: number, names?: { ship: string; captain: string }, id?: number): ShipEntity {
    // No captain of the sea sails a hull sold for doubloons (docs/01 P7), so none is ever a prize: her silver kin sails.
    classId = silverKin(classId);
    const n = names ?? npcName(this);
    const gun = defaultGunFor(SHIP_CLASSES[classId]);
    const ship = new ShipEntity({
      id: id ?? this.allocId(), name: n.ship, captainName: n.captain, captain: 'corsair', faction, accountId: null,
      loadout: { classId, name: n.ship, guns: { port: role === 'pirate' && classId !== 'sloop' ? 'carronade_24' : gun, starboard: gun }, modules: {} },
      talents: {}, x, y, heading,
    });
    ship.npcRole = role;
    ship.crew = Math.round(ship.stats.crewMax * (role === 'merchant' || role === 'fisher' ? 0.45 : 0.75));
    ship.morale = role === 'ghost' ? 100 : 70;
    ship.ammo = { ...emptyAmmo(), round: 400, chain: role === 'pirate' ? 120 : 40, grape: role === 'pirate' ? 120 : 40, incendiary: role === 'pirate' ? 20 : 0, heavy: role === 'patrol' || role === 'hunter' ? 60 : 0 };
    ship.level = role === 'ghost' ? 20 : ship.cls.tier * 3;
    ship.region = regionAt(this.world, x, y);
    // Her level (canon D12): her class's first unless her spawner puts her in the band of her waters.
    this.setNpcLevel(ship, levelRange(classId)[0]);
    ship.state.sail = 0.8;
    ship.input = { rudder: 0, sailTarget: 1 };
    this.ships.set(ship.id, ship);
    this.npcs.set(ship.id, newBrain(ship.id, role, this.now));
    return ship;
  }

  /** Puts one of the sea's ships at a level (canon D12): her hull and guns grow with it, her craft too. */
  setNpcLevel(ship: ShipEntity, level: number): void {
    const crewFrac = ship.crew / Math.max(1, ship.stats.crewMax);
    ship.loadout.level = clampLevel(ship.loadout.classId, level);
    const sk = npcSkill(ship.shipLevel);
    ship.effects = ship.effects.filter((e) => e.id !== 'npc_craft' && e.id !== 'elite');
    if (sk.spread > 0) ship.effects.push({ id: 'npc_craft', until: 1e12, mods: { spreadMul: sk.spread } });
    // To the broadside table (docs/25 item 7): a common ship of the sea as a captain in half gear of her ⚓, sinking in 30%
    // fewer broadsides; an elite as a captain in full gear (was hull ×2.5, guns ×1.5). Monsters, beasts and the zone
    // bosses keep their own scales.
    ship.seaScale = ship.onLadder && ship.npcRole !== 'beast' && !ship.zoneBoss && !ship.cls.monster ? npcSeaScale(ship.shipLevel, !!ship.elite) : null;
    ship.recompute(this.now);
    ship.hull = ship.stats.hullMax;
    ship.sails = ship.stats.sailHpMax;
    ship.crew = Math.round(ship.stats.crewMax * crewFrac);
    // Her army (docs/17 H1): the stacks of her level's waters and her trade.
    ship.setArmy(npcArmy(ship));
  }

  /** The Admiral's hired escort (docs/25 item 18, was a brig held to ⚓5–7 whatever her level): a ⚓ below hers (a brig,
   *  a frigate, from her 50th a ship of the line), her guns `guns` of a captain's in full gear of the escort's ⚓; from her
   *  60th (or the facet «Эскадра») two. */
  spawnEscort(owner: ShipEntity, duration: number, opts: { guns?: number; heavy?: boolean; two?: boolean } = {}): string | null {
    for (const s of this.ships.values()) if (s.ownerId === owner.id && !s.prize && !s.fleetId) return 'Your escort is already at sea';
    const lvl = this.profileOf(owner)?.level ?? 1;
    const e = Math.max(1, owner.shipLevel - 1);
    const cls: ShipClassId = lvl >= 50 ? 'man_o_war' : e >= 8 ? 'frigate' : e >= 6 ? 'brig' : e >= 5 ? 'brigantine' : e >= 4 ? 'schooner' : 'sloop';
    const names = cls === 'man_o_war' ? 'Hired Ship of the Line ' : cls === 'frigate' ? 'Hired Frigate ' : cls === 'brig' ? 'Hired Brig ' : 'Hired ';
    const n = opts.two ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const back = headingVec(owner.state.heading + Math.PI + (i ? 0.6 : 0));
      const x = owner.state.x + back.x * 150, y = owner.state.y + back.y * 150;
      const ship = this.spawnNpcShip('escort', cls, 'free', x, y, owner.state.heading, { ship: names + this.rng.pick(['Tenacity', 'Warrant', 'Loyal Oath', 'Salt Debt']), captain: 'Sailing Master' });
      this.setNpcLevel(ship, cls === 'man_o_war' ? Math.max(9, e) : e);
      // Her broadsides a share of the Admiral's own (her guns by the weight of metal a second; two share the hire's
      // weight), whatever hull the hire is; her hull as the sea's own.
      const common = npcSeaScale(ship.shipLevel, false);
      ship.seaScale = { hull: common.hull * (opts.heavy ? 1.5 : 1), guns: 1 };
      ship.ownerId = owner.id;
      // (shot for her whole hire: forty broadsides of both batteries — a ship of the line ran dry of the sea's 400 balls
      // in two minutes, and the hire was worth the less the bigger the hull)
      ship.ammo.round = Math.max(ship.ammo.round, ship.stats.gunsPerSide * 2 * 40);
      ship.recompute(this.now);
      const rate = (s: ShipEntity) => (s.stats.gunsPerSide * GUNS[s.loadout.guns.starboard].damage * s.stats.gunDamageMul) / Math.max(0.1, reloadTime(s, 'starboard', this.now));
      // (a ⚓ below hers, the ladder cuts her blows on a mark of the Admiral's ⚓: the share is the share after it — as at ⚓1,
      // where no hull is a level lower — so the hire is worth the same at every level, docs/25 item 39)
      const lad = ladder(ship.combatLevel, owner.combatLevel, false, false, true).dealt;
      ship.seaScale.guns = ((opts.guns ?? 0.1) * (n > 1 ? 0.6 : 1) * rate(owner)) / Math.max(1e-6, rate(ship) * lad);
      ship.ownerId = owner.id;
      ship.recompute(this.now);
      ship.hull = ship.stats.hullMax;
      ship.removeAt = this.now + duration;
      const brain = this.npcs.get(ship.id)!;
      brain.active = true;
      this.grid.upsert(ship.id, x, y);
    }
    return null;
  }

  removeShip(id: number): void {
    const ship = this.ships.get(id);
    if (!ship) return;
    this.ships.delete(id);
    this.npcs.delete(id);
    this.grid.remove(id);
    this.nearestPlayer.delete(id);
    for (const other of this.ships.values()) {
      if (other.boarding?.with === id) other.boarding = null;
    }
  }

  forShipsNear(x: number, y: number, r: number, fn: (s: ShipEntity) => void): void {
    this.grid.query(x, y, r, (id) => {
      const s = this.ships.get(id);
      if (s && Math.abs(s.state.x - x) <= r && Math.abs(s.state.y - y) <= r) fn(s);
    });
  }

  portById(id: string): Port | undefined {
    return this.portIndex.get(id);
  }

  nearestPort(x: number, y: number, filter?: (p: Port) => boolean): Port | null {
    let best: Port | null = null, bd = Infinity;
    for (const p of this.world.ports) {
      if (filter && !filter(p)) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  regionAt(x: number, y: number): RegionId {
    return regionAt(this.world, x, y);
  }

  nearestIslandName(x: number, y: number): string {
    let best: Island | null = null, bd = Infinity;
    for (const is of this.world.islands) {
      if (is.minor || is.hidden) continue; // named after a proper island, not a sea stack (docs/16 P3) nor a hidden one (docs/18 #30)
      const d = dist(is.x, is.y, x, y);
      if (d < bd) {
        bd = d;
        best = is;
      }
    }
    return best?.name ?? 'open water';
  }

  // ================================================================= relations

  profileOf(ship: ShipEntity): Profile | null {
    if (ship.accountId === null) return null;
    return this.byAccount.get(ship.accountId)?.profile ?? null;
  }

  economy(windowSec = 3600): EconomyReport {
    return economyReport(this, windowSec);
  }

  /** Where each active quest's current step points, for the chart and the pointer: a place (and how near is
   *  there), or a region's heart (there once inside the region). */
  /** Back aboard after rest ashore (docs/11 P6): the pool grows by the hours away, and the captain is told. */
  /** Groupmates aboard on the same quests as this captain, and the step each is on (docs/11 P6). */
  private questMates(s: PlayerSession): Record<string, { name: string; step: number }[]> | undefined {
    const g = groupOfAccount(this, s.accountId);
    if (!g) return undefined;
    const mine = new Set(s.profile!.quests.active.map((q) => q.id));
    const out: Record<string, { name: string; step: number }[]> = {};
    for (const acc of g.members) {
      const m = acc === s.accountId ? null : this.byAccount.get(acc);
      if (!m?.profile) continue;
      for (const q of m.profile.quests.active) if (mine.has(q.id)) (out[q.id] ??= []).push({ name: m.name, step: q.step + 1 });
    }
    return Object.keys(out).length ? out : undefined;
  }

  /** ux2 (owner, 2026-10-11: «после взятия квеста должна быть метка куда плыть, нажатие на эту метку корабль начинает
   *  плавание до места»): besides the place, what is done there on arrival — `port` (a step done by putting in: the
   *  client docks her when the helmsman brings her in) or `island` with `act: 'land'` (a party landed there); a lair's
   *  step points at its lair (the nearest one standing, when the step names none), a dive at the nearest wreck her
   *  divers can reach. */
  questTargets(s: PlayerSession): Record<string, QuestTarget> {
    const p = s.profile!;
    const ship = s.ship;
    const out: Record<string, QuestTarget> = {};
    // The nearest lair of a kind is looked for once a call (owner, 2026-10-16: no cap on her quests — thirty at a lair's
    // step cost 2 ms a push, the same search thirty times).
    const lairMemo = new Map<string, { x: number; y: number; island?: number } | null>();
    for (const qs of p.quests.active) {
      const st = QUESTS_BY_ID[qs.id]?.steps[qs.step];
      if (!st) continue;
      let at: { x: number; y: number } | null = null;
      let r = 400;
      let region: RegionId | undefined;
      let port: string | undefined;
      let island: number | undefined;
      let act: 'dock' | 'land' | undefined;
      // a step done by putting in at a port
      const atPort = (id: string | undefined) => {
        const pt = id ? this.portById(id) : undefined;
        if (!pt) return;
        at = pt;
        port = pt.id;
        act = 'dock';
      };
      if (st.type === 'visit' || st.type === 'deliver' || st.type === 'pickup' || st.type === 'race' || st.type === 'landres') atPort(st.port);
      else if (st.type === 'sell_contraband' && st.port) atPort(st.port);
      else if (st.type === 'land') {
        const is = this.world.islands[st.island];
        at = is ?? null;
        if (is) {
          r = is.radius + 300;
          island = st.island;
          act = 'land';
        }
      } else if (st.type === 'isle') {
        // docs/36: an island's waters to reach (no landing)
        const is = this.world.islands[st.island];
        at = is ?? null;
        if (is) {
          r = is.radius + ISLE_REACH;
          island = st.island;
          // its coast nearest her, not its middle: the run to the middle of a long island ended in a bay 89 m off the
          // shore, inside its radius and outside the step's reach (mid-game QA 2026-10-23, Lanternwick Rock)
          if (ship && !ship.docked) {
            const c = closestOnPolygon(ship.state.x, ship.state.y, is.poly);
            at = { x: c.x, y: c.y };
            r = 60;
          }
        }
      } else if (st.type === 'spot') {
        // docs/36: a cove or a spit of a harbour's own island
        at = { x: st.x, y: st.y };
        r = st.r;
        if (st.island !== undefined) island = st.island;
      } else if (st.type === 'build') {
        // docs/36: works on her own island — the island
        const home = ownIsland(this, s.accountId);
        const is = home ? this.world.islands[home.island] : undefined;
        if (is) {
          at = is;
          r = is.radius + 300;
          island = is.id;
        }
      } else if ((st.type === 'sink' || st.type === 'board' || st.type === 'beast' || st.type === 'time_in') && st.near) {
        // docs/36: a campaign step's location waters
        at = st.near;
        r = st.near.r;
      } else if (st.type === 'chart' && ship) {
        // (forum post 174, 2026-12-01: «найти 40 новых островов — немыслимо на такой карте найти пропущенные острова»)
        // the nearest island not yet on her chart (as chartableLeft counts them): the journal's mark and the guide's arrow
        let bd = Infinity, best: Island | null = null;
        const cleared = abyssCleared(this, s); // (not past the Maelstrom Wall she may not cross: quests.ts chartableIsland)
        for (const i of this.world.islands) {
          if (!chartableIsland(this, s, i, cleared)) continue;
          const d = (i.x - ship.state.x) ** 2 + (i.y - ship.state.y) ** 2;
          if (d < bd) [bd, best] = [d, i];
        }
        if (best) {
          at = best;
          r = best.radius + 600;
          island = best.id;
        }
      } else if (st.type === 'dive' && st.wreck !== undefined && this.wrecks[st.wreck]) {
        at = this.wrecks[st.wreck];
        r = 120;
      } else if (st.type === 'lair') {
        // its lair on the island the step names, else the nearest of its kind (or any) still standing (a campaign's: to its
        // location)
        const from = st.near ?? (ship ? ship.state : this.portById(QUESTS_BY_ID[qs.id].port) ?? null);
        const memoKey = `${st.island ?? ''}|${st.kind ?? ''}|${from ? `${Math.round(from.x)},${Math.round(from.y)}` : ''}|${st.near ? QUESTS_BY_ID[qs.id]?.requires.level ?? 0 : ''}`;
        let best: { x: number; y: number; island?: number } | null = null, bd = Infinity;
        const memo = lairMemo.get(memoKey);
        if (memo !== undefined) {
          best = memo;
          bd = -1;
        }
        // (nearest first, so the campaign's dearer reckoning — the newcomer's odds — is made for the few still in the running)
        const lairsBy = st.near && from ? [...lairList(this)].sort((u, v) => Math.hypot(u.x - from.x, u.y - from.y) - Math.hypot(v.x - from.x, v.y - from.y)) : lairList(this);
        if (bd !== -1) for (const l of lairsBy) {
          if (st.island !== undefined && l.island !== st.island) continue;
          if (st.kind && l.kind !== st.kind) continue;
          if (!lairUp(this, l)) continue;
          // not one on a hidden island (late-game QA 2026-10-23: chapter 35's lairs were Glowhollow's, an island in the
          // Abyss's mist — no «Штурм» there till it is charted, and nothing on the screen said so)
          if (st.island === undefined && l.island >= 0 && this.world.islands[l.island]?.hidden) continue;
          const lp = lairPos(this, l);
          // A lair under a harbour's quays is the last pick (docs/30: Moon Landing's — the run ended between its piers,
          // the sloop on the beach, and off the quay straight onto the rocks); one out on an island first.
          let quayside = this.lairQuay.get(l.id);
          if (quayside === undefined) {
            const quay = this.nearestPort(l.x, l.y);
            quayside = !!quay && Math.hypot(quay.x - l.x, quay.y - l.y) < LAIR_QUAY_R;
            this.lairQuay.set(l.id, quayside);
          }
          const byQuay = quayside ? 20_000 : 0;
          // A campaign's lair of its own level first (mid-game QA 2026-10-22: «За серой тканью» at the fourth level sent
          // her to a ⚓3 hermits' camp two levels above her sloop, a ⚓2 bat cave 180 m farther in the same waters)
          const band = shipBandOf(QUESTS_BY_ID[qs.id]?.requires.level ?? p.level);
          const above = st.near ? Math.max(0, l.level - band) * 3000 : 0;
          // (a campaign's: clear of a pirate fortress's battery, of a newcomer's size — campaign.ts campaignLairCost)
          // (and one within the location's waters, where a lair beaten counts — quests.ts stepGain: the nearest lair of an
          // island in the mist passed over, the mark went to one 4 km off, beyond them)
          const outside = st.near && Math.hypot(lp.x - st.near.x, lp.y - st.near.y) > st.near.r + NEAR_FIGHT - 300 ? 50_000 : 0;
          const d0 = (from ? Math.hypot(lp.x - from.x, lp.y - from.y) : 0) + byQuay + above + outside;
          if (d0 >= bd) continue; // (the campaign's cost only adds: reckoned for the lairs still in the running)
          const camp = st.near ? campaignLairCost(this, l, band) : 0;
          if (!Number.isFinite(camp)) continue;
          const d = d0 + camp;
          // (its island named on the route: «Плыть» to a campaign's lair said «место», mid-game QA 2026-10-22)
          // (the mark on its beach, where the boats put off: an inland camp's point left the run 100 m off with no «Штурм»)
          if (d < bd) { const b = lairBeach(this, l); [best, bd] = [{ x: b.x, y: b.y, ...(l.island >= 0 && l.turtle === undefined ? { island: l.island } : {}) }, d]; }
        }
        if (bd !== -1) lairMemo.set(memoKey, best);
        if (!best && st.island !== undefined && this.world.islands[st.island]) best = this.world.islands[st.island];
        if (best) {
          at = best;
          r = 80;
          if (st.island !== undefined) island = st.island;
          else if (best.island !== undefined) island = best.island;
        }
      } else if (st.type === 'dive' && ship) {
        // the nearest wreck her divers can go down to now; else the nearest not stripped lately (a deeper bell wanted)
        let best: SunkenWreck | null = null, bd = Infinity, deep: SunkenWreck | null = null, dd = Infinity;
        for (const w of this.wrecks) {
          const d = Math.hypot(w.x - ship.state.x, w.y - ship.state.y);
          if (!canDive(this, s, w)) {
            if (d < bd) [best, bd] = [w, d];
          } else if (this.now - (p.explore.dived[w.id] ?? -1e9) >= 7200 && d < dd) [deep, dd] = [w, d];
        }
        best ??= deep;
        if (best) {
          at = best;
          r = 120;
        }
      } else if (st.type === 'sink' && qs.leader !== undefined && this.ships.get(qs.leader)?.alive) {
        // A hunt's leader: the pointer follows his ship.
        const l = this.ships.get(qs.leader)!;
        at = { x: l.state.x, y: l.state.y };
        r = 250;
      } else if (st.type === 'legend') {
        // docs/19 E15: the Admiralty's rogue legend — her mark.
        const m = contractPointer(this, qs.id);
        if (m) {
          at = m;
          r = m.r;
        }
      } else if (st.type === 'reach' || st.type === 'time_in' || st.type === 'die_in' || (st.type === 'sink' && st.region)) {
        const [x, y] = REGIONS[st.region!].center;
        at = { x, y };
        region = st.region;
      }
      const spot = at as { x: number; y: number } | null;
      if (spot) out[qs.id] = { x: Math.round(spot.x), y: Math.round(spot.y), ...(region ? { region } : { r: Math.round(r) }), ...(port ? { port } : {}), ...(island !== undefined ? { island } : {}), ...(act ? { act } : {}) };
    }
    return out;
  }

  private worldView(s: PlayerSession): WorldView {
    const ship = s.ship;
    const p = s.profile!;
    const seal = sealView(this, s), cit = citView(this, s);
    return {
      seal,
      raid: raidView(this, s),
      cit,
      adm: admView(this, s, cit, seal), // docs/19 E15
      arena: arenaView(this, s), // docs/19 E14
      homeIsle: ownIsland(this, s.accountId)?.island ?? null,
      isleRaid: raidPointer(this, s),
      claimIsle: claimPrompt(this, s),
      questTargets: this.questTargets(s),
      campaign: campaignView(this, p), // docs/36
      questMates: this.questMates(s),
      questXp: Object.fromEntries(p.quests.active.map((a) => [a.id, QUESTS_BY_ID[a.id] ? questXpOf(this, p, QUESTS_BY_ID[a.id]) : 0])),
      common: commonView(this, s.accountId),
      invasion: invasionView(this, s), // docs/19 E16
      service: serviceView(this, p),
      captives: p.captives.map((c) => ({ name: c.name, role: sanitizeCaptive(c).role, level: c.level, traits: c.traits, skills: c.skills, loyalty: captiveLoyalty(this, p, c), turnCost: turnCost(c), tried: c.tried === Math.floor(this.now / DAY_LENGTH_SEC) })),
      coves: this.coves,
      patrols: this.insiderPatrols(s),
      fleet: ship ? {
        escorts: p.fleet.escorts.map((e) => {
          const at = [...this.ships.values()].find((x) => x.fleetId === e.id && x.alive);
          return { id: e.id, name: e.name, classId: e.classId, hull: Math.round((at ? at.hull / at.stats.hullMax : e.hull) * 100), atSea: !!at, own: !!e.own, ...(at ? { eid: at.id, crew: Math.round((at.crew / Math.max(1, at.stats.crewMax)) * 100) } : {}) };
        }),
        // Her own ships take the berths first; they need no commander (docs/15 item 4).
        slots: Math.max(escortSlots(p, ship), squadronOf(s).own), formation: p.fleet.formation, upkeep: Math.round(escortUpkeep(p, ship)),
      } : undefined,
      inspect: ship ? admiralsEye(this, ship) : [],
      monsters: ship?.hasFlag('eyes_of_choir') ? this.monstersNear(ship) : [],
      explore: ship ? {
        maps: p.explore.maps.map((m) => mapView(this, s, m)),
        legendEcho: legendEcho(this, s),
        wrecks: this.wrecks.filter((w) => p.explore.dived[w.id] !== undefined || dist(w.x, w.y, ship.state.x, ship.state.y) < 600).map((w) => ({ name: w.name, x: Math.round(w.x), y: Math.round(w.y), depth: w.depth })),
        trails: trailsFor(this, ship),
        soundings: soundings(this, ship),
        forecast: forecast(this, ship),
        goldTrails: goldTrailsFor(this, ship),
      } : undefined,
      pvp: pvpView(this, s),
      abyss: abyssView(this, s),
      blight: blightView(this, s), // docs/40 (null: the green water has not taken her)
    };
  }

  /** Insider: Crown patrols in the captain's region, rounded to 100 m. */
  private insiderPatrols(s: PlayerSession): [number, number][] {
    const ship = s.ship;
    if (!ship?.hasFlag('insider')) return [];
    const out: [number, number][] = [];
    for (const [id, b] of this.npcs) {
      if (b.role !== 'patrol') continue;
      const o = this.ships.get(id);
      if (!o || o.faction !== 'crown' || o.region !== ship.region) continue;
      out.push([Math.round(o.state.x / 100) * 100, Math.round(o.state.y / 100) * 100]);
    }
    return out;
  }

  /** Re-send a ship's name card to everyone (False Colors). */
  refreshInfo(ship: ShipEntity): void {
    for (const s of this.sessions) {
      s.knownEntities.delete(ship.id);
      s.sentRows.delete(ship.id);
    }
  }

  /** Loot only one captain can see and pick up. */
  dropPrivateLoot(accountId: number, x: number, y: number, cargo: Cargo, ttl: number): void {
    const id = this.allocId();
    this.loot.set(id, { id, x, y, cargo, gold: 0, expires: this.now + ttl, ownerOnly: accountId });
  }

  /** Cargo on the water for anyone to fish up (a merchant running lighter). */
  dropCrate(x: number, y: number, cargo: Cargo): void {
    const id = this.allocId();
    this.loot.set(id, { id, x, y, cargo, gold: 0, expires: this.now + 300 });
  }

  /** A crate of a wreck field (docs/11 P6): fished up, it counts on the captain's tally there. */
  dropTaskCrate(x: number, y: number, cargo: Cargo, task: number, ttl: number): number {
    const id = this.allocId();
    this.loot.set(id, { id, x, y, cargo, gold: 0, expires: this.now + Math.max(30, ttl), task });
    return id;
  }

  /** Decoy Barrels: empty casks that look like cargo. */
  dropDecoy(x: number, y: number): void {
    const id = this.allocId();
    this.loot.set(id, { id, x, y, cargo: { rum: 8 + this.rng.int(0, 8) }, gold: 0, expires: this.now + 120, decoy: true });
  }

  /** Cargo over the side: five seconds of work, or at once into marked casks with Quick Dump. */
  private jettison(s: PlayerSession, good: GoodId, qty: number): string | null {
    const ship = s.ship!;
    if (!GOODS[good] || !Number.isInteger(qty) || qty <= 0) return 'Bad order';
    if (ship.docked) return 'Sell it in port instead';
    const n = Math.min(qty, Math.floor(ship.cargo[good] ?? 0));
    if (n <= 0) return 'You do not carry that';
    const quick = tval(ship.stats, 'quickDump');
    if (quick > 0) {
      this.dumpNow(s, good, n, quick);
      return null;
    }
    ship.pendingDump = { good, qty: n, at: this.now + 5 };
    this.toastShip(ship, `Heaving ${n} ${GOODS[good].name.toLowerCase()} over the side…`, 'info');
    return null;
  }

  private dumpNow(s: PlayerSession, good: GoodId, n: number, quick: number): void {
    const ship = s.ship!;
    ship.cargo[good] = (ship.cargo[good] ?? 0) - n;
    if (!ship.cargo[good]) delete ship.cargo[good];
    if (s.profile!.stolen[good]) s.profile!.stolen[good] = Math.max(0, s.profile!.stolen[good]! - n);
    if (quick > 0) {
      const back = headingVec(ship.state.heading + Math.PI);
      const id = this.allocId();
      this.loot.set(id, { id, x: ship.state.x + back.x * 40, y: ship.state.y + back.y * 40, cargo: { [good]: n }, gold: 0, expires: this.now + (quick >= 2 ? 1200 : 600), ownerOnly: s.accountId });
      this.toastShip(ship, `${n} ${GOODS[good].name.toLowerCase()} over the side in marked casks.`, 'info');
    } else {
      // Forum 2026-10-30 (Нефигугум): the cargo floats astern in a crate for JETSAM_TTL — anyone may fish it up, she too
      // once her hull is clear of it.
      const back = headingVec(ship.state.heading + Math.PI);
      const id = this.allocId();
      this.loot.set(id, { id, x: ship.state.x + back.x * (ship.stats.length / 2 + 25), y: ship.state.y + back.y * (ship.stats.length / 2 + 25), cargo: { [good]: n }, gold: 0, expires: this.now + JETSAM_TTL, jetsam: { account: s.accountId, until: this.now + JETSAM_OWN_SEC } });
      this.toastShip(ship, `${n} ${GOODS[good].name.toLowerCase()} over the side: the crate floats astern for ten minutes.`, 'info');
    }
    this.pushSelf(s);
    makeOffering(this, ship, good, n);
  }

  private stepDump(s: PlayerSession): void {
    const d = s.ship?.pendingDump;
    if (!d || d.at > this.now) return;
    s.ship!.pendingDump = null;
    const n = Math.min(d.qty, Math.floor(s.ship!.cargo[d.good] ?? 0));
    if (n > 0) this.dumpNow(s, d.good, n, 0);
  }

  sessionByAccount(accountId: number): PlayerSession | null {
    return this.byAccount.get(accountId) ?? null;
  }

  sessionOf(ship: ShipEntity | null): PlayerSession | null {
    if (!ship || ship.accountId === null) return null;
    return this.byAccount.get(ship.accountId) ?? null;
  }

  shipOfAccount(accountId: number): ShipEntity | null {
    return this.byAccount.get(accountId)?.ship ?? null;
  }

  /** Would `a` attack `b`? (Used for AI and the HOSTILE flag from b's point of view.) */
  isHostile(a: ShipEntity, b: ShipEntity): boolean {
    if (a.id === b.id) return false;
    if (a.npcRole) return npcHostileTo(this, a, b);
    return (b.attackers.get(a.id) ?? -999) > this.now - 120 || (a.attackers.get(b.id) ?? -999) > this.now - 120;
  }

  areAllies(a: ShipEntity, b: ShipEntity): boolean {
    return (a.ownerId !== null && a.ownerId === b.id) || (b.ownerId !== null && b.ownerId === a.id) || (a.ownerId !== null && a.ownerId === b.ownerId) || sameGroup(this, a, b) || allied(this, a, b);
  }

  /** A captain in this world by name (any case). */
  sessionByName(name: string): PlayerSession | undefined {
    const n = name.trim().toLowerCase();
    if (!n) return undefined;
    for (const s of this.byAccount.values()) if (s.name.toLowerCase() === n && s.profile) return s;
    return undefined;
  }

  adjustRep(ship: ShipEntity, faction: FactionId, delta: number): void {
    const p = this.profileOf(ship);
    // The Crown Lion on the bow: the Crown warms to you faster.
    if (p) changeRep(p, faction, faction === 'crown' && delta > 0 && ship.hasFlag('fh_crown_lion') ? delta * 1.1 : delta);
  }

  adjustRepProfile(s: PlayerSession, faction: FactionId, delta: number): void {
    if (s.profile) changeRep(s.profile, faction, delta);
  }

  /** A change of hulls with more men than the new one sleeps (shipbuilding.ts BERTH_MEN_ASK): asked of her, not refused,
   *  with where they go (forum, Эдуард, post 72: nobody is paid off) — aboard the ship she leaves at the berth, or (a hull
   *  traded in) ashore in this port for ASHORE_DAYS. */
  private menAsk(s: PlayerSession, why: string | null, again: Extract<ServerMsg, { t: 'berth_ask' }>['again']): string | null {
    if (!why || !why.endsWith(` ${BERTH_MEN_ASK}`)) return why;
    const men = Math.max(1, parseInt(why, 10) || 1);
    const ship = s.ship;
    const traded = again.t === 'shipyard' && !again.keep && !ship?.cls.premium;
    const port = ship?.docked ? this.portById(ship.docked) : null;
    const room = ship ? Math.max(0, ship.crew - men) : undefined;
    this.sendTo(s, { t: 'berth_ask', men, again, ...(room !== undefined ? { room } : {}), ...(traded ? { ashore: { port: port?.name ?? '', days: ASHORE_DAYS } } : { stay: ship?.loadout.name ?? '' }) });
    return null;
  }

  addInfamy(ship: ShipEntity, amount: number, reason: string): void {
    const p = this.profileOf(ship);
    if (!p) return;
    if (deferCrime(this, ship, amount, reason)) return; // Nobody's Ship: only a surviving witness tells
    const before = wantedLevel(p.infamy);
    p.infamy = Math.min(900, p.infamy + amount);
    const after = wantedLevel(p.infamy);
    ship.wantedCache = after;
    if (after > before) coloursOnWanted(this, ship, p); // the law wants her: neutral colours come down (docs/24 D1)
    if (after > before) this.toastShip(ship, `Wanted ${after}: ${WANTED_TITLES[after]} (${reason}).`, 'bad');
  }

  registerBoardingCrime(a: ShipEntity, b: ShipEntity): void {
    if (!a.isPlayer) return;
    const zone = REGIONS[b.region].safety;
    const mul = zone === 'safe' ? 2 : zone === 'contested' ? 1 : 0.3;
    if (b.faction !== 'player' && FACTIONS[b.faction].lawful) this.addInfamy(a, 10 * mul, `boarded ${b.name}`);
    else if (b.isPlayer && b.wantedCache < 2) this.addInfamy(a, 12 * mul, `boarded ${b.name}`);
  }

  spendGold(ship: ShipEntity, amount: number, reason: string): void {
    const p = this.profileOf(ship);
    if (!p) return;
    p.gold = Math.max(0, p.gold - amount);
    this.db.ledger(ship.accountId!, 'spend', -amount, reason);
  }

  grantXp(s: PlayerSession, amount: number, reason: string | null, battle = false, exact = false): void {
    if (!s.profile || amount <= 0) return;
    // (docs/36: the campaign's experience is exact — the road to the 60th is its own, no bonus moves it)
    // Frontier Spirit: lawless waters teach more.
    if (!exact && s.ship && REGIONS[s.ship.region].safety === 'lawless') amount *= 1 + tval(s.ship.stats, 'frontier');
    // The shop's elixir and subscription (owner, 2026-10-15): battle experience a share more.
    if (battle && s.authed) amount *= 1 + xpBoost(this, s.accountId);
    // The live ops' «double experience» (docs/34): ×1 with none scheduled.
    if (!exact) amount *= opsXpMul(this);
    // Rest ashore (docs/11 P6): battle experience comes double while the pool lasts.
    const rest = battle ? Math.min(s.profile.rested ?? 0, amount) : 0;
    if (rest > 0) {
      s.profile.rested = (s.profile.rested ?? 0) - rest;
      amount += rest;
    }
    const ready = readyChildren(s.profile); // the tree of hulls (docs/20): what her hull could research before
    const gained = addXp(s.profile, amount);
    researchNews(this, s, ready);
    gloryNews(this, s); // docs/19 E1: ranks of glory past the cap
    seasonXp(this, s, amount);
    if (s.ship) s.ship.level = s.profile.level;
    if (reason) this.sendTo(s, { t: 'toast', msg: rest >= 1 ? `+${Math.round(amount)} XP — ${reason} (rested +${Math.round(rest)})` : `+${Math.round(amount)} XP — ${reason}`, kind: 'xp' });
    if (gained > 0) {
      this.sendTo(s, { t: 'toast', msg: `Level ${s.profile.level}! A new talent point awaits.`, kind: 'good' });
      onLevelUp(this, s);
      levelGifts(this, s, true); // a level's gift in the shop (owner, 2026-10-15)
      campaignLevelUp(this, s); // docs/36: the campaign begins at the second level; its quest waiting for the level comes
      kitLevelUp(this, s, s.profile.level - gained); // her abilities' ranks (docs/25 item 37)
      logNote(this, s, 'level', [], s.profile.level);
      // In port: the tavern's and the yard's prices go by the level — the window is sent again (docs/30: the tavern said
      // 29 a man, the level-up on the quay made it 31 and the hire took more than the button said).
      if (s.ship?.docked) this.pushPort(s);
      // Her ⚓1 waters have gone grey (docs/26): the way on said once, the Admiralty's refit to ⚓2 (refit.ts, docs/30).
      if (s.profile.level - gained < ADM_REFIT_HINT && s.profile.level >= ADM_REFIT_HINT && (s.ship?.shipLevel ?? 1) < 2 && !s.profile.admRefit) {
        this.sendTo(s, { t: 'toast', msg: ADM_REFIT_WORDS, kind: 'good' });
      }
    }
  }

  costBasis(s: PlayerSession, good: GoodId): number {
    return s.profile?.costBasis[good] ?? GOODS[good].basePrice * 0.5;
  }

  setCostBasis(s: PlayerSession, good: GoodId, v: number): void {
    if (s.profile) s.profile.costBasis[good] = v;
  }

  // ================================================================= combat outcomes

  npcOnDamaged(target: ShipEntity, source: ShipEntity | null): void {
    const brain = this.npcs.get(target.id);
    if (!brain || !source) return;
    onNpcHit(this, target, source); // a merchant under a raider's guns calls for help (docs/16 P1)
    if (brain.role === 'merchant' || brain.role === 'fisher') brain.fleeFrom = source.id;
    // Holed below the waterline: every hand to the pumps (merchants) or keep the guns manned (warships).
    if (target.leaks >= 2 && target.station !== 'damage_control' && (brain.role === 'merchant' || target.leaks >= 4)) setStation(this, target, 'damage_control');
    else if (brain.target === null) brain.target = source.id;
    // Lawful ships call for help: nearby patrols join in.
    if (target.faction !== 'player' && FACTIONS[target.faction].lawful && source.isPlayer) {
      this.forShipsNear(target.state.x, target.state.y, 2600, (o) => {
        if (o.npcRole === 'patrol' && o.id !== target.id) o.attackers.set(source.id, this.now);
      });
    }
  }

  beginSinking(ship: ShipEntity): void {
    if (ship.sinkingUntil) return;
    if (ship.surrendered) surrenderClosed(this, ship); // a struck ship going down: no terms left to take
    // Admin god mode (play-testing only): whatever the cause, she stays afloat.
    if (ship.god) {
      mend(ship);
      return;
    }
    if (ship.bossOf && bossSinking(this, ship)) return; // the deep keeps its own dead
    if (ship.zoneBoss && zoneBossSinking(this, ship)) return; // a zone boss: no wreck, the spoils by each one's part (docs/21)
    if (ship.npcRole === 'beast' && beastSlain(this, ship)) return; // a beast leaves a carcass to flense, not a wreck
    if (ship.caravanId) caravanShipLost(this, ship); // a captain's caravan hull and her share of the cargo (docs/12 P8)
    recordEcho(this, ship); // what the Abyss takes, it sends back
    if (duelIntercept(this, ship)) return; // nobody sinks in a duel: she strikes
    if (ship.isPlayer) {
      const owner = this.sessionOf(ship);
      if (owner) sagaNote(this, owner, 'sunk', [ship.loadout.name, this.nearestIslandName(ship.state.x, ship.state.y)]); // the saga (docs/12 P10 #20)
    }
    if (ship.caravanOf !== null) caravanLost(this, ship);
    this.sunkRecently.set(ship.id, this.now);
    // Salvage King: a hull that went down whole can be raised for a while.
    if (!ship.isPlayer && !ship.fleetId && !ship.abyssSpawn && ship.npcRole !== 'ghost') {
      this.sunkHulls.push({ classId: ship.loadout.classId, name: ship.name.replace(/^Raised /, ''), x: ship.state.x, y: ship.state.y, t: this.now });
      this.sunkHulls = this.sunkHulls.filter((h) => this.now - h.t < 600);
    }
    if (ship.hasFlag('scuttle_charges') && ship.isPlayer) blowMagazine(this, ship); // nobody gets her hold
    if (ship.isPlayer) {
      const sp = this.profileOf(ship);
      if (sp) wearOnSinking(sp); // a tenth off every worn item
    }
    ship.sinkingUntil = this.now + 6 + (ship.hasFlag('fh_saint_of_wrecks') ? 5 : 0); // the Saint of Wrecks holds her up
    ship.boarding = null;
    ship.repairing = false;
    ship.input = { rudder: 0, sailTarget: 0 };
    // Kill credit: the most recent attacker within 60 s.
    let killerId: number | null = null, lastT = -Infinity;
    for (const [id, t] of ship.attackers) if (t > this.now - 60 && t > lastT) {
      lastT = t;
      killerId = id;
    }
    const killer = killerId !== null ? this.ships.get(killerId) ?? null : null;
    raiderSunk(this, ship); // a raider on a merchant's call: her rescuers are paid (docs/16 P1)
    callClosed(this, ship.id);
    this.emit({ k: 'sunk', ship: ship.id, x: Math.round(ship.state.x), y: Math.round(ship.state.y), name: ship.name }, ship.state.x, ship.state.y);
    if (ship.yardOf) onYardCaptainSunk(this, ship);
    const victor = killer ? (killer.accountId ?? (killer.ownerId !== null && (killer.hiredBy === undefined || (ship.attackers.get(killer.ownerId) ?? -999) >= this.now - 60) ? this.ships.get(killer.ownerId)?.accountId ?? null : null)) : null;
    // Boarding is the way to take a ship (docs/17 H1): sunk by the guns, a ship of the sea gives up a quarter of her
    // hold and little of her purse (a captain's ship still spills her two-fifths).
    blightSinking(this, ship); // docs/40: a captain's marks in the hold inside the green water; the Heart's spoils
    if (!onboardingProtected(this.sessionOf(ship)) && !this.wreckLaid.has(ship.id)) this.dropWreckage(ship, (ship.isPlayer ? 0.4 : SINK_LOOT) * lootMul(this, killer, ship) * streakAhead(this, killer, ship), victor); // the First Watch loses nothing
    if (ship.hiredBy !== undefined) hireSunk(this, ship); // a hired guard sunk: the contract over, nothing back (seahire.ts)
    if (!ship.isPlayer) replaceDefeated(this, ship); // one like her puts out elsewhere in these waters (density.ts)
    onShipSunk(this, ship, killer);
    if (ship.dutchman) dutchmanSunk(this, ship, killer); // the Flying Dutchman laid to rest (docs/12 P10 #10)
    if (ship.isPlayer && killer && (killer.named || killer.namedMate)) nemesisSankYou(this, ship, killer); // he will remember her (docs/12 P10 #1)
    if (killer) this.creditKill(killer, ship, 'sunk');
  }

  /** Eyes of the Choir: ghost ships and worse within twice your sight, to the nearest 100 m. */
  monstersNear(ship: ShipEntity): [number, number][] {
    const out: [number, number][] = [];
    const r = ship.stats.detection * 2;
    for (const [id, b] of this.npcs) {
      if (b.role !== 'ghost') continue;
      const o = this.ships.get(id);
      if (o && o.alive && dist(o.state.x, o.state.y, ship.state.x, ship.state.y) < r) out.push([Math.round(o.state.x / 100) * 100, Math.round(o.state.y / 100) * 100]);
    }
    for (const [x, y] of bossPositions(this)) if (dist(x, y, ship.state.x, ship.state.y) < r * 2) out.push([Math.round(x / 100) * 100, Math.round(y / 100) * 100]);
    return out;
  }

  /** Everything still in her hold goes on the water (the Drowned King keeps nothing). */
  dropHold(ship: ShipEntity): void {
    const cargo: Cargo = { ...ship.cargo };
    if (!Object.keys(cargo).length) return;
    const id = this.allocId();
    this.loot.set(id, { id, x: ship.state.x, y: ship.state.y, cargo, gold: 0, expires: this.now + LOOT_LIFETIME_SEC, wreck: ship.region });
  }

  private dropWreckage(ship: ShipEntity, frac: number, victor: number | null = null, how: 'sunk' | 'boarded' = 'sunk'): void {
    const cargo: Cargo = {};
    for (const id in ship.cargo) {
      const n = Math.floor((ship.cargo[id as GoodId] ?? 0) * frac);
      if (n > 0) cargo[id as GoodId] = n;
    }
    // The hull itself breaks up into salvage.
    for (const [g, n] of Object.entries(wreckSalvage(ship))) cargo[g as GoodId] = (cargo[g as GoodId] ?? 0) + (n ?? 0);
    // A ship of the sea always leaves some silver in the water, by her size (none is a waste of a broadside).
    let gold = ship.isPlayer ? 0 : Math.max(Math.floor(ship.purse * SINK_PURSE), frac > 0 ? Math.round(hourSilver(ship.shipLevel) * WRECK_SHARE) + (ship.id % 20) : 0); // (by her waters, docs/31 §9: was 25 a hull's tier)
    if (ship.isPlayer) {
      const p = this.profileOf(ship);
      if (p) {
        gold = Math.floor(p.gold * 0.05);
        p.gold -= gold;
        if (gold && ship.accountId !== null) this.db.ledger(ship.accountId, 'loot_drop', -gold, 'wreck');
      }
    }
    // (a ship taken by boarding and then scuttled gave up her captain's gear already: the guns' share is not hers)
    const item = frac > 0 && !(how === 'sunk' && this.boardedDown.has(ship.id)) ? rollDrop(this, ship, how) : null; // gear in the water now and then (docs/12 P1): the ship's by the guns, the captain's by boarding (docs/21 §5)
    if (!Object.keys(cargo).length && gold <= 0 && !item) return;
    const id = this.allocId();
    const vs = victor !== null && gold > 0 ? this.sessionByAccount(victor) : null;
    const tithe = vs ? titheFor(this, vs, ship) : null; // a privateer's prey (patent.ts)
    this.loot.set(id, { id, x: ship.state.x, y: ship.state.y, cargo, gold, expires: this.now + LOOT_LIFETIME_SEC, wreck: ship.region, monster: isMonster(ship), claim: victor !== null ? { account: victor, until: this.now + 30 } : undefined, ...(item ? { items: [item] } : {}), ...(tithe && victor !== null ? { tithe: { account: victor, by: tithe } } : {}) });
  }

  /** A ship sunk by her hired guard alone: the group mate's share — the lesson's share and the quest's count, no prize,
   *  no wreck claimed, no bounty, no glory of the kill (owner, 2026-10-25: no more than a group mate would have). */
  private mateKill(owner: ShipEntity, victim: ShipEntity, how: 'sunk' | 'boarded'): void {
    const s = this.sessionOf(owner);
    if (!s?.profile) return;
    const vLevel = victim.onLadder ? victim.combatLevel : null;
    questEvent(this, s, how === 'sunk' ? { k: 'sink', victim } : { k: 'board', victim });
    if (!(how === 'sunk' && this.boardedDown.has(victim.id))) this.grantXp(s, prizeXp(s.profile.level, vLevel, how) * XP_UNITS.mate, `Your guard ${how === 'sunk' ? 'sank' : 'took'} ${victim.name}`, true);
  }

  private creditKill(killer: ShipEntity, victim: ShipEntity, how: 'sunk' | 'boarded'): void {
    if (killer.ghost) return this.zone?.forwardKill(killer, victim, how); // the killer sails in another zone
    const s = this.sessionOf(killer);
    if (killer.ownerId !== null) {
      const owner = this.ships.get(killer.ownerId);
      // A guard hired at sea (seahire.ts): her captain's as a group mate's kill — unless she fought that ship herself.
      if (owner && killer.hiredBy !== undefined && (victim.attackers.get(owner.id) ?? -999) < this.now - 60) return this.mateKill(owner, victim, how);
      // (forum 2026-10-30, Нефигугум: «приплыть … с 2-3 черепами» — a lawful ship her squadron sank in a quarrel of its own,
      // not one she fought herself, is no crime of hers: a mate's share, no infamy, no standing lost)
      if (owner && killer.fleetId && victim.faction !== 'player' && FACTIONS[victim.faction]?.lawful && (victim.attackers.get(owner.id) ?? -999) < this.now - 60) return this.mateKill(owner, victim, how);
      if (owner) return this.creditKill(owner, victim, how);
    }
    if (!s || !s.profile) return;
    allStop(this, s, 'sunk', '', victim.id); // owner, 2026-10-22: a ship sunk by her — the fight is over, she lies still
    ownShipsKill(this, s, victim); // her own ships near share in it (docs/15 item 4)
    const p = s.profile;
    // The colour of the prize (canon D12 as WoW's, docs/26): the captain's level against the ship's fighting level —
    // nothing for a grey one, less for a green, more for one above her. A monster, a hulk, a boss's part: off the ladder.
    const vLevel = victim.onLadder ? victim.combatLevel : null;
    // A streak of ships without making port swells it (docs/16 #4).
    const streak = onStreakKill(this, s, killer, victim);
    // A prize taken and then scuttled was paid for as taken (creditKill 'boarded'): her sinking pays no second prize,
    // no mate's share and no bounty (owner, 2026-10-17: the first prize of a new captain paid «Took» and «Sank» both).
    const paid = how === 'sunk' && this.boardedDown.has(victim.id);
    const xp = paid ? 0 : prizeXp(p.level, vLevel, how);
    if (how === 'sunk') p.stats.sunk++;
    else p.stats.boarded++;
    this.shared?.bump(how === 'sunk' ? 'sunk' : 'boarded', s.accountId, s.name, 1);
    onFightWon(this, s);
    crewOnKill(this, s, victim, how); // an officer's word, the log, the marines' practice (docs/16 #16, 18, 20)
    const sanctioned = jobSanctions(this, s, victim); // (before the job counts her: her own flag asked for it, docs/30 B)
    questEvent(this, s, how === 'sunk' ? { k: 'sink', victim } : { k: 'board', victim });
    // The taverns talk (owner, 2026-09-29: the ports should know what a captain has done).
    if (!victim.cls.monster || victim.npcRole === 'beast') {
      const where = this.nearestIslandName(victim.state.x, victim.state.y);
      this.addRumor(victim.state.x, victim.state.y, how === 'sunk' ? `${s.name} sent ${victim.name} to the bottom off ${where}.` : `${s.name} took ${victim.name} by boarding off ${where}.`);
    }
    if (victim.npcRole === 'ghost' && this.weatherOf(victim) === 'fog') tattooCount(this, s, 'fog_ghosts'); // Whispers in the Fog (docs/12 P9)
    if (how === 'sunk' && victim.npcRole === 'ghost') omenKept(this, s, 'ghost'); // the omen of the day (docs/12 P10 #9)
    if (how === 'sunk' && victim.npcRole === 'merchant') omenBroken(this, s, 'merchant');
    wantedKill(this, s, victim); // a named pirate's head, the Hunters' Guild (docs/12 P5)
    raidKill(this, s, victim, how); // a merchant raided: the Brethren's fame, the lanes' heat (docs/12 P6)
    if (how === 'sunk') holidayGhostSunk(this, s, victim); // the Night of the Drowned's cursed gifts (docs/12 P10 #18)
    if (victim.npcRole === 'beast' && victim.cls.tier >= 3) sagaNote(this, s, 'beast', [victim.name, this.nearestIslandName(victim.state.x, victim.state.y)]); // the saga (docs/12 P10 #20)
    renownKill(this, s, victim, how); // careers, feats, the week's pirates and prizes (docs/16 #26–29)
    worldGoalKill(this, s, victim, how); // the sea's goals of the week (docs/16 #32)
    invasionKill(this, s, victim); // docs/19 E16: a ship of the Choir's invasion, her part
    serviceKill(this, s, victim, how, paid); // a letter of marque: bounty, merit, orders; her own flag costs her the letter (docs/12 P10 #15)
    patentKill(this, s, victim, how); // «Каперский патент»: standing with the issuer for its enemy's ship (patent.ts)
    if (how === 'boarded') grantDeed(this, s, 'deed_first_prize');
    if (victim.loadout.classId === 'man_o_war') grantDeed(this, s, 'deed_ship_of_the_line');
    eventShipLost(this, victim);
    // The season's tables and the war of Crown and Code.
    seasonStat(this, s, 'sunk', 1);
    if ((victim.npcRole === 'pirate' || victim.npcRole === 'ghost' || victim.faction === 'confederacy') && killer.wantedCache === 0) seasonStat(this, s, 'lawful', how === 'boarded' ? 2 : 1);
    if (how === 'boarded' || (victim.faction !== 'player' && !victim.cls.monster && FACTIONS[victim.faction].lawful)) seasonStat(this, s, 'plunder', how === 'boarded' ? 2 : 1);
    if (victim.name.startsWith('Echo of')) seasonStat(this, s, 'abyss', 3);
    warKill(this, victim);
    // «Сезонная карта» (owner, 2026-10-30): a captain beaten; a boarding won against a ship not grey to her; a ship of a
    // world event's squadron (seasonpass.ts — its caps; never a plain sinking of the sea's ships)
    // (forum 2026-11-07, Эдуард: a dozen boardings a day and «Победите в 4 абордажах» at 1/4 — a grey prize, a captain
    // beaten twice taught the season nothing and so never reached the challenge either: every boarding won counts there)
    if (victim.isPlayer) {
      if (!passPvp(this, s, victim.accountId, this.profileOf(victim)?.level ?? victim.level) && how === 'boarded') passCount(this, s, 'board');
    } else if (how === 'boarded') {
      if (!paid && xpGap(p.level, vLevel) > 0) passXp(this, s, 'board');
      else passCount(this, s, 'board');
    }
    if (!victim.isPlayer && [...this.worldEvents.fleets.values()].some((f) => f.includes(victim.id))) passXp(this, s, 'event');
    onGhostSunk(this, s, victim);
    onAbyssKill(this, s, victim);
    let escorts = 0;
    for (const o of this.ships.values()) if (o.ownerId === killer.id && o.alive) escorts++;
    // Captains of your group fighting nearby count as your fleet; they share a part of the glory.
    const group = groupOfAccount(this, s.accountId);
    const mates: PlayerSession[] = [];
    if (group) {
      for (const m of group.members) {
        const ms = m === s.accountId ? null : this.byAccount.get(m);
        if (ms?.ship && ms.profile && ms.ship.alive && !ms.ship.docked && dist(ms.ship.state.x, ms.ship.state.y, victim.state.x, victim.state.y) <= CONVOY_RANGE) mates.push(ms);
      }
      escorts += mates.length;
    }
    // A group sails as one: the ship its captains fought down counts on each of their quests.
    for (const ms of mates) questEvent(this, ms, how === 'sunk' ? { k: 'sink', victim } : { k: 'board', victim });
    if (escorts >= 2) {
      grantDeed(this, s, 'deed_fleet_victory');
      questEvent(this, s, { k: 'fleet_win' });
      for (const ms of mates) questEvent(this, ms, { k: 'fleet_win' });
    }
    checkStatDeeds(this, s);
    this.grantXp(s, xp * streak, `${how === 'sunk' ? 'Sank' : 'Took'} ${victim.name}`, true);
    if (!paid) for (const ms of mates) this.grantXp(ms, prizeXp(ms.profile!.level, vLevel, how) * XP_UNITS.mate, `${s.name} ${how === 'sunk' ? 'sank' : 'took'} ${victim.name}`, true);
    // Law and reputation (monsters and hulks answer to nobody).
    // (a ship sent after her — a fireship, the campaign's foe, a band for her cargo — sunk in her own defence costs no
    // standing with its flag: fireships cost Free Harbors ten a piece until chapter 4's hub shut its quays, QA 2026-10-23)
    const hb = this.npcs.get(victim.id);
    const sentAfter = !!hb && (hb.fireship === killer.id || hb.huntFor === killer.id || hb.huntAccount === s.accountId);
    // (docs/40: in the green water no kill of a captain it has taken costs her infamy or standing)
    if (victim.faction !== 'player' && !victim.cls.monster && !sentAfter && !blightRules(this, killer, victim)) {
      const f = FACTIONS[victim.faction];
      if (f.lawful) {
        const zone = REGIONS[victim.region].safety;
        if (how === 'sunk') this.addInfamy(killer, 12 * (zone === 'safe' ? 2 : zone === 'contested' ? 1 : 0.3), `sank ${victim.name}`);
        changeRep(p, victim.faction, -10);
      } else {
        if (!sanctioned) changeRep(p, victim.faction, -6);
        // (a feud the Brethren asked her to settle is none of the Crown's: no praise from it to spill back on them)
        if (victim.faction === 'confederacy' && !sanctioned) {
          changeRep(p, 'crown', 3);
          changeRep(p, 'league', 2);
        }
      }
    }
    if (victim.isPlayer) {
      if (victim.wantedCache >= 3) grantDeed(this, s, 'deed_wanted_legend');
      // Crown and captains' bounties, repeat kills, the Shame, the right of revenge; war score.
      onPlayerKill(this, killer, victim, how);
      pvpRankKill(this, killer, victim, how, paid); // the PvP points and the month's table (pvprank.ts)
      onWarKill(this, killer, victim, how);
    }
    blightKill(this, s, killer, victim, how); // docs/40: a hunter's marks, a captain's (nothing outside the green water)
    // Contracts: a ship counts on one bounty only, and a grey one on none (docs/26: no prize paid twice).
    const bounty = !paid && xpGap(p.level, vLevel) > 0 ? p.contracts.find((c) => c.kind === 'bounty' && victim.faction === c.targetFaction && (c.progress ?? 0) < (c.kills ?? 1)) : undefined;
    if (bounty) {
      bounty.progress = (bounty.progress ?? 0) + 1;
      if ((bounty.progress ?? 0) >= (bounty.kills ?? 1)) this.completeContract(s, bounty.id);
    }
  }

  private finalizeSink(ship: ShipEntity): void {
    const s = this.sessionOf(ship);
    if (ship.isPlayer && s && s.profile) {
      if (drownedKingRises(this, s)) return;
      this.playerDeath(s, ship);
      return;
    }
    if (ship.fleetId) escortLost(this, ship);
    this.removeShip(ship.id);
  }

  private playerDeath(s: PlayerSession, ship: ShipEntity): void {
    const p = s.profile!;
    endStreak(this, s, 'sunk'); // and so does going down
    // The First Watch: a Crown patrol tows her home; nothing is lost.
    if (onboardingRescue(this, s)) {
      const home = this.portById(p.lastPort) ?? this.portById(START_PORT)!;
      this.refitAndDock(s, ship, home);
      this.sendTo(s, { t: 'sunk_self', lost: { cargoValue: 0, crew: 0, repairFee: 0 }, respawnPort: home.id, towed: true });
      this.saveSession(s);
      return;
    }
    if (ship.loadout.legendary) legendarySunk(this, s, ship); // Sunken Glory
    sunkByNote(this, s, ship); // «Хроника» (forum post 40): «а ещё кто тебя убил»
    if (!blightNoBubble(this, s.accountId)) grantBubble(this, s); // (docs/40: sunk in the green water — no bubble)
    onSunkCrew(this, s);
    questEvent(this, s, { k: 'die', region: ship.region });
    anchorFleet(this, s, 0.5); // without the flagship the squadron scatters home
    hiresEnd(this, s.accountId); // ...and a guard hired at sea goes back to her course, nothing back
    const lostValue = cargoValue(ship.cargo);
    // Lifeboats: fewer men lost, part of the lawful cargo saved.
    const boats = tval(ship.stats, 'lifeboats');
    const crewLost = Math.max(0, Math.round(ship.crew * 0.35 * Math.max(0, 1 - 0.3 * boats)));
    const saved: Cargo = {};
    if (boats > 0 && !ship.hasFlag('scuttle_charges')) {
      for (const id of Object.keys(ship.cargo) as GoodId[]) {
        if (GOODS[id].contraband) continue;
        const n = Math.floor((ship.cargo[id] ?? 0) * Math.min(1, 0.2 * boats));
        if (n > 0) saved[id] = n;
      }
    }
    const cls = SHIP_CLASSES[ship.loadout.classId];
    const claim = claimPolicy(this, s, lostValue);
    const fee = claim.feeWaived ? 0 : Math.min(Math.floor(p.gold), Math.round(cls.price * 0.1));
    p.gold -= fee;
    // A tenth of the silver in the captain's chest goes down with her; the League bank keeps the rest safe.
    const purseLost = Math.floor(p.gold * 0.1);
    p.gold -= purseLost;
    if (purseLost) this.db.ledger(s.accountId, 'sunk_purse', -purseLost, ship.loadout.classId);
    if (claim.reason) this.sendTo(s, { t: 'toast', msg: claim.reason, kind: 'bad' });
    else if (claim.payout || claim.feeWaived) {
      p.gold += claim.payout;
      this.sendTo(s, { t: 'toast', msg: `The Gilded Ledger honours your policy${claim.feeWaived ? ': salvage fee waived' : ''}${claim.payout ? `${claim.feeWaived ? ',' : ':'} ${claim.payout} silver for lost cargo` : ''}.`, kind: 'gold' });
    }
    if (purseLost) this.sendTo(s, { t: 'toast', msg: `${purseLost} silver from the captain's chest went down with her.`, kind: 'bad' });
    losePrizes(this, ship);
    p.trade.voyageProfit = 0;
    p.trade.voyageShare = 0;
    p.smuggle.brokerPassUsed = false;
    // Smuggler's Luck: some contraband turns up in the Brokers' warehouse at Fogmouth.
    const luck = tval(ship.stats, 'smugglersLuck');
    if (luck > 0) {
      for (const id of Object.keys(ship.cargo) as GoodId[]) {
        if (!GOODS[id].contraband || !this.rng.chance(luck)) continue;
        const wh = (p.warehouses.fogmouth ??= {});
        wh[id] = (wh[id] ?? 0) + (ship.cargo[id] ?? 0);
        this.sendTo(s, { t: 'toast', msg: `Your ${GOODS[id].name.toLowerCase()} waits for you in the Brokers' warehouse at Fogmouth.`, kind: 'good' });
      }
    }
    // A sinking ends the voyage.
    p.deedState.voyagePorts = [];
    p.deedState.wantedTime = 0;
    // Respawn at the last port if it will still have us, otherwise the nearest that will. Scuttled by her own hand
    // (owner, 2026-10-20): the nearest that will have her — the boats row to the nearest harbour.
    const scuttled = scuttledHome.has(ship);
    scuttledHome.delete(ship);
    let port = scuttled ? null : this.portById(p.lastPort);
    if (!port || !canDock(p, port.faction).ok) port = this.nearestPort(ship.state.x, ship.state.y, (q) => canDock(p, q.faction).ok) ?? this.portById(START_PORT)!;
    ship.cargo = saved;
    if (Object.keys(saved).length) this.sendTo(s, { t: 'toast', msg: `The boats saved ${Object.entries(saved).map(([g, n]) => `${n} ${GOODS[g as GoodId].name}`).join(', ')}.`, kind: 'good' });
    ship.voyageStart = 0;
    ship.wounded = 0;
    ship.woundedKinds = {};
    for (const a of AMMO_IDS) ship.ammo[a] = Math.floor(ship.ammo[a] * 0.5);
    ship.crew = Math.max(Math.round(ship.stats.crewMin * 0.6), ship.crew - crewLost);
    ship.morale = 50;
    this.refitAndDock(s, ship, port);
    this.db.ledger(s.accountId, 'death', -fee, `sunk; cargo ${lostValue}`);
    questCargoLost(this, s); // a job's goods on the bottom: take them on again (docs/30)
    this.sendTo(s, { t: 'sunk_self', lost: { cargoValue: lostValue, crew: crewLost, repairFee: fee }, respawnPort: port.id, ...(scuttled ? { scuttled: true } : {}) });
    this.saveSession(s);
  }

  /** The First Watch's last step (onboarding.ts): a Crown pilot takes her in — at the quay of `port` at once, as she is. */
  pilotIn(s: PlayerSession, port: Port): void {
    const ship = s.ship;
    if (!ship || !ship.alive || ship.docked || ship.boarding) return;
    stopAutosail(this, s, 'port');
    dropPaused(ship);
    stopPursuit(this, s, 'off');
    ship.state = { ...ship.state, x: port.x, y: port.y, speed: 0, sail: 0, rudder: 0 };
    ship.input = { rudder: 0, sailTarget: 0 };
    this.dockShip(s, port);
    this.pushSelf(s, true);
  }

  /** A ship back from the bottom (or towed in): patched, emptied of water and fire, at the quay. */
  private refitAndDock(s: PlayerSession, ship: ShipEntity, port: Port): void {
    ship.sinkingUntil = 0;
    ship.surrendered = false;
    ship.boarding = null;
    ship.effects = [];
    ship.companyKey = '';
    ship.fuseAt = 0;
    ship.water = 0;
    ship.leaks = 0;
    ship.station = 'balanced';
    ship.attackers.clear();
    ship.recompute(this.now);
    ship.hull = ship.stats.hullMax;
    ship.sails = ship.stats.sailHpMax;
    ship.rudderHp = 1;
    ship.gunsDisabled = { port: 0, starboard: 0 };
    ship.state = { x: port.x, y: port.y, heading: 0, speed: 0, sail: 0, rudder: 0 };
    ship.input = { rudder: 0, sailTarget: 0 };
    this.dockShip(s, port);
  }

  /** A struck ship's surrender being taken (docs/16 #3): her terms go through the boarding's result, the card of the
   *  hold shown only when the captain asked to open it. */
  private surrenderTaking: SurrenderFate | null = null;

  /** The captain takes a struck ship's surrender on her terms (docs/16 #3): her ransom and let her go, her hold opened
   *  (the plunder's card), a prize crew aboard for the court — or to keep her as a trophy (docs/16 #5). */
  acceptSurrender(s: PlayerSession, id: number, fate: SurrenderFate): string | null {
    const target = this.ships.get(id);
    const why = surrenderBlocked(this, s, target);
    // (owner, 2026-10-22: alongside, not 400 m off — the helmsman takes her there and her terms are taken on arrival)
    if (why === SURRENDER_FAR && target) return approach(this, s, { x: target.state.x, y: target.state.y, reach: SURRENDER_RANGE, r: target.stats.length / 2, where: () => (target.alive && target.surrendered ? target.state : null), near: () => !!s.ship && surrenderNear(s.ship, target, -4), slow: 4 }, why);
    if (why) return why;
    const t = target!;
    if (fate !== 'sink' && fate !== 'release') return TWO_CHOICES;
    surrenderClosed(this, t);
    this.surrenderTaking = fate;
    try {
      claimPrize(this, s.ship!, t, 0, 0, 0, 'careful');
    } finally {
      this.surrenderTaking = null;
    }
    if (!s.pendingBoarding) return null;
    const err = this.resolveLoot(s, {}, fate);
    this.pushSelf(s, true);
    return err;
  }

  onBoardingWon(a: ShipEntity, b: ShipEntity, result: BoardingResult): void {
    if (b.bossOf && bossBoarded(this, a, b)) {
      passCount(this, this.sessionOf(a), 'board'); // a boss's heart or ghost line carried: a boarding won (her hunt counts when it dies)
      return;
    }
    if (b.caravanOf !== null) caravanLost(this, b);
    surrenderClosed(this, b); // carried by boarding: no terms to offer
    const sa = this.sessionOf(a);
    if (sa) {
      const crew = prizeCrewNeeded(a, b);
      result.prize = crew !== null ? { crew, value: prizeValue(b, a) } : null;
      if (this.surrenderTaking) result.struck = true;
      // A streak of ships without making port swells the purse and the ransom (docs/16 #4).
      const smul = streakAhead(this, a, b);
      if (smul > 1) {
        result.gold = Math.round(result.gold * smul);
        result.ransom = Math.round(result.ransom * smul);
      }
      result.trophy = crew !== null && !!sa.profile && !berthsFull(sa.profile);
      // Her captain in irons: always with the Ransom talent, else one time in two (docs/12 P10 #16: he may be turned).
      result.captive = !a.hasFlag('no_quarter') && !b.isPlayer && b.npcRole !== 'ghost' && !b.cls.monster && (a.hasFlag('ransom') || this.rng.chance(0.5));
      if (result.captive) seizeCaptain(b);
      result.recruits = !b.isPlayer && sa.profile ? maxRecruits(a, b, sa.profile.company) : 0;
      // A ship of the sea: the two choices only (owner, 2026-10-18) — no ransom, no prize crew, no trophy for her.
      if (!b.isPlayer && sa.profile) {
        result.prize = null;
        result.trophy = false;
        result.ransom = 0;
        result.outcome = this.outcomeNums(sa, a, b, result.gold);
      }
      // No Quarter in contested waters: the whole sea hears of it.
      if (a.hasFlag('no_quarter') && REGIONS[a.region].safety === 'contested' && sa.profile) {
        const lvl = wantedLevel(sa.profile.infamy);
        if (lvl < 5) this.addInfamy(a, WANTED_THRESHOLDS[lvl + 1] - sa.profile.infamy + 1, 'gave no quarter');
      }
      sa.pendingBoarding = { result, targetId: b.id, at: this.now };
      // She lies to beside her prize while the spoils are shared out (the helm held her course and she sailed 3.5 km
      // off with the window open: «The prize drifted too far», the ransom and the purse lost).
      a.input = { rudder: 0, sailTarget: 0 };
      const loser = this.sessionOf(b);
      if (loser?.profile) stealMaps(this, sa, loser); // the captain's chest goes with the ship
      // A surrender on terms settled at once shows no card of the hold (docs/16 #3).
      if (this.surrenderTaking === null) this.sendTo(sa, { t: 'boarding', result });
      this.creditKill(a, b, 'boarded');
      const sb = this.sessionOf(b);
      if (sb) this.sendTo(sb, { t: 'toast', msg: `${a.captainName} has taken your ship! Pray for mercy.`, kind: 'bad' });
      return;
    }
    // An NPC won over a captain: her valuables are theirs and she is let go into the nearest port (owner,
    // 2026-10-05), not left alongside them to be grappled again.
    if (this.sessionOf(b)?.profile) {
      this.boardingLost(b, a, result.enemyCrewLost);
      return;
    }
    // An NPC won: it plunders what fits and lets the victim go.
    for (const id in b.cargo) {
      const g = id as GoodId;
      const n = b.cargo[g] ?? 0;
      a.cargo[g] = (a.cargo[g] ?? 0) + n;
    }
    b.cargo = {};
    a.purse += result.gold;
    const sb = this.sessionOf(b);
    if (sb && sb.profile) {
      const robbed = Math.min(sb.profile.gold, result.gold);
      sb.profile.gold -= robbed;
      if (robbed) this.db.ledger(sb.accountId, 'robbed', -robbed, a.name);
      this.sendTo(sb, { t: 'toast', msg: `${a.name}'s pirates stripped your hold and your purse (${result.gold} silver).`, kind: 'bad' });
    }
    b.lootLockedFor = null;
    b.surrendered = false;
    b.protectedUntil = this.now + 30;
    const brain = this.npcs.get(a.id);
    if (brain) {
      brain.target = null;
      brain.chase = null;
      brain.spared.set(b.id, this.now + 900);
      a.attackers.delete(b.id);
      b.attackers.delete(a.id);
    }
  }

  /** A captain's boarding lost, as the boarder thrown back or the ship taken by the sea's crews (owner, 2026-10-05:
   *  «при проигрыше надо в ближайший порт отправлять и забирать ценности»): the victors have what is in her hold
   *  and a share of her chest (the share a ship taken always gives up, claimPrize), her survivors are let go and limp
   *  into the nearest port that will have her — the screen of a ship lost tells it — and no grapples bite her again
   *  for BOARD_LOSS_SHIELD seconds. Her hull stays as the fight left it, patched to float; there is no salvage fee. */
  boardingLost(loser: ShipEntity, victor: ShipEntity, crewLost: number, repelled = false): void {
    const s = this.sessionOf(loser);
    const p = s?.profile;
    if (!s || !p) return;
    blightSinking(this, loser); // docs/40: taken in the green water — the marks in her hold are lost as in a sinking
    loser.boarding = null;
    loser.lootLockedFor = null;
    loser.surrendered = false;
    // The First Watch loses nothing (docs/30: the lesson's raider threw a novice's boarders back and took her hold, a
    // tenth of her chest and 22 of her 24 men): the men come back, the hold and the chest stay hers.
    const lesson = onboardingRescue(this, s);
    // The hold to the victors (a captain's hold takes what fits; the rest goes over the side).
    const taken = lesson ? 0 : cargoValue(loser.cargo);
    const vs = this.sessionOf(victor);
    let free = vs ? victor.stats.holdVolume - cargoVolume(victor.cargo, victor.stats.contrabandVolumeMul, victor.stats.materialVolumeMul, victor.stats.provisionVolumeMul, victor.stats.cursedVolumeMul) : Infinity;
    for (const id of lesson ? [] : (Object.keys(loser.cargo) as GoodId[])) {
      const n = Math.floor(loser.cargo[id] ?? 0);
      const per = GOODS[id]?.volume ?? 1;
      const k = Math.max(0, Math.min(n, Math.floor((free + 1e-6) / per)));
      if (k > 0) victor.cargo[id] = (victor.cargo[id] ?? 0) + k;
      free -= k * per;
    }
    if (!lesson) {
      loser.cargo = {};
      questCargoLost(this, s);
    }
    // A share of her chest.
    const silver = lesson ? 0 : Math.min(Math.floor(p.gold), Math.floor(p.gold * BOARD_LOSS_PURSE));
    if (silver > 0) {
      p.gold -= silver;
      this.db.ledger(s.accountId, 'robbed', -silver, victor.name);
      if (vs?.profile) {
        vs.profile.gold += silver;
        this.db.ledger(vs.accountId, 'plunder', silver, loser.name);
        this.pushSelf(vs, true);
      } else victor.purse += silver;
    }
    // The sea's victors let her be: no chase, no second grapple.
    const brain = this.npcs.get(victor.id);
    if (brain) {
      brain.target = null;
      brain.chase = null;
      brain.spared.set(loser.id, this.now + 900);
    }
    victor.attackers.delete(loser.id);
    loser.attackers.delete(victor.id);
    // Into the nearest port that will have her.
    const port = this.nearestPort(loser.state.x, loser.state.y, (q) => canDock(p, q.faction).ok) ?? this.portById(START_PORT)!;
    const hull = loser.hull, sails = loser.sails;
    this.refitAndDock(s, loser, port);
    loser.hull = Math.max(hull, loser.stats.hullMax * 0.3);
    loser.sails = Math.max(sails, loser.stats.sailHpMax * 0.3);
    loser.crew = Math.max(Math.round(loser.stats.crewMin * 0.6), loser.crew);
    loser.morale = Math.max(loser.morale, 40);
    loser.boardShieldUntil = this.now + BOARD_LOSS_SHIELD;
    this.sendTo(s, { t: 'sunk_self', lost: { cargoValue: taken, crew: lesson ? 0 : Math.max(0, Math.round(crewLost)), repairFee: 0 }, respawnPort: port.id, ...(lesson ? { towed: true } : { boarded: { by: victor.name, silver, ...(repelled ? { repelled: true } : {}) } }) }); // the First Watch's soft card
    this.pushSelf(s, true);
    this.saveSession(s);
  }

  /** QA 2026-10-22: her boarding's spoils never answered (BOARD_SETTLE_SECS): her quartermaster shares them out — a ship
   *  of the sea's all of her (A), a captain's ship let go with what of her hold fits — and the card goes. */
  settleSpoils(s: PlayerSession): void {
    const pend = s.pendingBoarding;
    if (!pend) return;
    const target = this.ships.get(pend.targetId);
    const take: Cargo = {};
    if (!pend.result.npc && target) for (const g of Object.keys(target.cargo) as GoodId[]) take[g] = target.cargo[g] ?? 0;
    const why = this.resolveLoot(s, take, pend.result.npc ? 'sink' : 'release');
    s.pendingBoarding = null; // (settled or not — a prize gone — it holds her no longer)
    // (she is not at the helm: left hove to — the sail her phone last sent would take her onto the rocks unwatched; the
    // helmsman's course, if she had one, goes on by itself)
    if (s.ship) {
      s.ship.input = { rudder: 0, sailTarget: 0 };
      holdSail(s);
    }
    this.sendTo(s, { t: 'boarding', result: null });
    this.sendTo(s, { t: 'toast', msg: why ?? 'Your quartermaster shared out the spoils of the boarding.', kind: why ? 'bad' : 'info' });
    this.pushSelf(s, true);
  }

  private resolveLoot(s: PlayerSession, take: Cargo, fateAsked: 'sink' | 'release' | 'ransom' | 'prize' | 'trophy', recruit = 0): string | null {
    // No Quarter: whatever is chosen, she goes down.
    const fate = s.ship?.hasFlag('no_quarter') ? 'sink' : fateAsked;
    const pend = s.pendingBoarding;
    const ship = s.ship;
    if (!pend || !ship || !s.profile) return 'Nothing to loot';
    // A ship of the sea: the two choices only (owner, 2026-10-18).
    if (pend.result.npc) {
      if (fate !== 'sink' && fate !== 'release') return TWO_CHOICES;
      return this.npcOutcome(s, fate);
    }
    s.pendingBoarding = null;
    const target = this.ships.get(pend.targetId);
    if (!target || target.lootLockedFor !== ship.id) return 'The prize slipped away';
    if (dist(ship.state.x, ship.state.y, target.state.x, target.state.y) > 400) return 'The prize drifted too far';
    // Move cargo within hold limits.
    let free = ship.stats.holdVolume - cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul);
    let moved = 0;
    for (const id in take) {
      const g = id as GoodId;
      if (!GOODS[g]) continue;
      const want = Math.max(0, Math.floor(take[g] ?? 0));
      const avail = target.cargo[g] ?? 0;
      const per = GOODS[g].volume * (GOODS[g].contraband ? ship.stats.contrabandVolumeMul : 1);
      const n = Math.min(want, avail, Math.floor((free + 1e-6) / per));
      if (n <= 0) continue;
      target.cargo[g] = avail - n;
      if (!target.cargo[g]) delete target.cargo[g];
      ship.cargo[g] = (ship.cargo[g] ?? 0) + n;
      s.profile.stolen[g] = (s.profile.stolen[g] ?? 0) + n;
      // Plunder has no purchase cost; keep the basis low so selling it rewards less XP than honest profit.
      const prev = (ship.cargo[g] ?? 0) - n;
      this.setCostBasis(s, g, (this.costBasis(s, g) * prev + GOODS[g].basePrice * 0.6 * n) / Math.max(1, prev + n));
      free -= n * per;
      moved += n;
    }
    for (const a of AMMO_IDS) ship.ammo[a] += pend.result.ammo[a];
    target.ammo = emptyAmmo();
    // Moving plunder across takes time alongside her (Swift Plunder and Dockhands shorten it).
    if (moved > 0) {
      const speed = Math.max(0.25, 1 - tval(ship.stats, 'transferSpeed'));
      ship.transferUntil = this.now + (3 + moved * 0.06) * speed;
      this.toastShip(ship, `Swaying ${moved} units across (${Math.ceil(ship.transferUntil - this.now)} s alongside).`, 'info');
    }
    if (fate === 'sink' || fate === 'prize' || fate === 'trophy') takeCaptive(this, s, target);
    // Prisoners who sign on.
    if (recruit > 0 && !target.isPlayer) {
      const n = recruitPrisoners(this, s, target, recruit);
      if (n) this.toastShip(ship, `${n} of her crew sign the articles (loyalty 20: former enemies).`, 'info');
    }
    // A cruel officer resents letting them go.
    if (fate === 'release' && s.profile.company.officers.some((o) => o.traits.includes('cruel'))) {
      for (const o of s.profile.company.officers) if (o.traits.includes('cruel')) o.loyalty = Math.max(0, o.loyalty - 10);
    }
    if (!target.isPlayer) mapChance(this, s, target.npcRole === 'pirate' ? 0.1 : 0.05, target.npcRole === 'pirate' ? 2 : 1, "In her captain's cabin");
    this.sharePurse(s, target, pend.result.gold);
    if (!target.isPlayer) target.purse = 0;
    target.lootLockedFor = null;
    const f = target.faction !== 'player' ? target.faction : null;
    raidFate(this, s, target, fate === 'trophy' ? 'prize' : fate);
    if (fate === 'prize' || fate === 'trophy') {
      const err2 = takePrize(this, s, target, fate === 'trophy' ? (pend.result.struck ? 'struck' : 'boarded') : undefined);
      if (!err2) {
        if (f) changeRep(s.profile, f, -6);
        return null;
      }
      this.toastShip(ship, `${err2} — she is scuttled instead.`, 'bad');
    }
    if (fate === 'sink' || fate === 'prize' || fate === 'trophy') {
      this.dropWreckage(target, 0.3, null, 'boarded'); // taken by boarding: her captain's gear (docs/21 §5)
      target.cargo = {};
      target.attackers.set(ship.id, this.now);
      this.boardedDown.add(target.id);
      this.beginSinking(target);
      this.boardedDown.delete(target.id);
      this.toastShip(ship, `${target.name} goes down with ${moved} units of her cargo in your hold.`, 'good');
    } else if (fate === 'ransom' && !target.isPlayer) {
      const keptRansom = titheOf(this, s, titheFor(this, s, target), plunderShare(this, s, pend.result.ransom)); // (patent.ts: the issuer's fifth)
      s.profile.gold += keptRansom;
      this.db.ledger(s.accountId, 'ransom', keptRansom, target.name);
      if (f) changeRep(s.profile, f, -3);
      this.releasePrize(target);
      this.toastShip(ship, `Ransom paid: ${pend.result.ransom} silver.`, 'gold');
    } else {
      if (f) changeRep(s.profile, f, 2);
      s.profile.infamy = Math.max(0, s.profile.infamy - 3);
      this.releasePrize(target);
      this.toastShip(ship, `You let ${target.name} limp away. The sea remembers mercy.`, 'info');
    }
    return null;
  }

  /** Her purse to the captain who took her: the crew's share off it, the live ops' silver event on it, a group's mates
   *  within convoy range an equal part each (owner, 2026-09-29). What the captain keeps. */
  private sharePurse(s: PlayerSession, target: ShipEntity, gold: number): number {
    let kept = titheOf(this, s, titheFor(this, s, target), plunderShare(this, s, gold)); // a privateer's: the issuer's fifth (patent.ts)
    // The live ops' silver event (docs/34): the sea's purses only, never another captain's (×1 with none scheduled).
    if (!target.isPlayer && kept > 0) kept = Math.round(kept * opsSilverMul(this));
    const g = groupOfAccount(this, s.accountId);
    const mates: PlayerSession[] = [];
    for (const acc of g?.members ?? []) {
      if (acc === s.accountId) continue;
      const ms = this.sessionByAccount(acc);
      if (ms?.ship && ms.profile && ms.ship.alive && dist(ms.ship.state.x, ms.ship.state.y, target.state.x, target.state.y) <= CONVOY_RANGE) mates.push(ms);
    }
    if (mates.length && kept > 0) {
      const part = Math.floor(kept / (mates.length + 1));
      for (const ms of mates) {
        ms.profile!.gold += part;
        this.db.ledger(ms.accountId, 'plunder', part, target.name);
        this.sendTo(ms, { t: 'toast', msg: `Your share of ${target.name}'s purse: ${part} silver.`, kind: 'gold' });
        this.pushSelf(ms, true);
      }
      kept -= part * mates.length;
    }
    s.profile!.gold += kept;
    if (gold) this.db.ledger(s.accountId, 'plunder', kept, target.name);
    return kept;
  }

  /** The goods of `from` that fit `ship`'s hold, the best silver for the room first (the card's default, docs/16). */
  private holdFit(ship: ShipEntity, from: Cargo): Cargo {
    let free = ship.stats.holdVolume - cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul);
    const out: Cargo = {};
    const goods = (Object.keys(from) as GoodId[]).filter((g) => GOODS[g] && (from[g] ?? 0) > 0);
    goods.sort((a, b) => GOODS[b].basePrice / GOODS[b].volume - GOODS[a].basePrice / GOODS[a].volume);
    for (const g of goods) {
      const per = GOODS[g].volume * (GOODS[g].contraband ? ship.stats.contrabandVolumeMul : 1);
      const n = Math.min(Math.floor(from[g] ?? 0), Math.floor((free + 1e-6) / per));
      if (n <= 0) continue;
      out[g] = n;
      free -= n * per;
    }
    return out;
  }

  /** The two choices' numbers for a ship of the sea beaten (owner, 2026-10-18; shared/src/data/outcome.ts). */
  outcomeNums(s: PlayerSession, a: ShipEntity, b: ShipEntity, gold: number): OutcomeNums {
    const room = a.stats.crewMax - a.crew;
    const cruel = !!s.profile?.company.officers.some((o) => o.traits.includes('cruel'));
    let units = 0;
    for (const g in b.cargo) units += Math.floor(b.cargo[g as GoodId] ?? 0);
    let take = 0;
    for (const n of Object.values(this.holdFit(a, b.cargo))) take += n ?? 0;
    return {
      sink: { silver: gold, take, left: units - take, timber: wreckTimber(b.cls.tier), crew: outcomeCrew(b.crew, SINK_CREW, room, cruel) },
      release: { silver: releaseSilver(gold), crew: outcomeCrew(b.crew, RELEASE_CREW, room, cruel) },
      room: Math.max(0, Math.floor(room)),
      survivors: Math.max(0, Math.floor(b.crew)),
    };
  }

  /** A ship of the sea beaten, and the captain's choice (owner, 2026-10-18: «только два выбора»):
   *  (A) 'sink' — all of her: her hold as far as yours goes, her purse, her captain's gear and a part of her men; she goes
   *  down at once and her wreck lies on the water at once, yours alone: her timbers and what did not fit.
   *  (B) 'release' — her men (a larger part) and a little of her purse; she is let go and gone at once.
   *  Either way a ship like her puts out elsewhere in these waters (density.ts). */
  private npcOutcome(s: PlayerSession, fate: OutcomeFate): string | null {
    const pend = s.pendingBoarding!;
    const ship = s.ship!;
    const p = s.profile!;
    s.pendingBoarding = null;
    const target = this.ships.get(pend.targetId);
    if (!target || target.lootLockedFor !== ship.id) return 'The prize slipped away';
    if (dist(ship.state.x, ship.state.y, target.state.x, target.state.y) > 400) return 'The prize drifted too far';
    const f = target.faction !== 'player' ? target.faction : null;
    const cruel = p.company.officers.some((o) => o.traits.includes('cruel'));
    // Her men: a part signs on (as far as the hammocks go; none to a cruel officer).
    const want = outcomeCrew(target.crew, fate === 'sink' ? SINK_CREW : RELEASE_CREW, ship.stats.crewMax - ship.crew, cruel);
    const men = want > 0 ? recruitPrisoners(this, s, target, want) : 0;
    if (fate === 'release') {
      const silver = releaseSilver(pend.result.gold);
      const kept = silver > 0 ? this.sharePurse(s, target, silver) : 0;
      target.purse = 0;
      target.lootLockedFor = null;
      // A cruel officer resents letting them go; the sea remembers mercy.
      if (cruel) for (const o of p.company.officers) if (o.traits.includes('cruel')) o.loyalty = Math.max(0, o.loyalty - 10);
      if (f) changeRep(p, f, 2);
      p.infamy = Math.max(0, p.infamy - 3);
      raidFate(this, s, target, 'release');
      questEvent(this, s, { k: 'prize' }); // a ship taken (the prize court is gone for the sea's ships)
      this.toastShip(ship, `You let ${target.name} go: ${men} of her men sign on with you, and ${kept} silver. She is gone over the horizon.`, 'good');
      // Gone at once (no sailing off), and one like her puts out elsewhere in these waters.
      surrenderClosed(this, target);
      replaceDefeated(this, target);
      this.removeShip(target.id);
      return null;
    }
    // (A) Her hold into yours as far as it goes, the best silver for the room first.
    const fit = this.holdFit(ship, target.cargo);
    let moved = 0;
    for (const id in fit) {
      const g = id as GoodId;
      const n = fit[g] ?? 0;
      target.cargo[g] = (target.cargo[g] ?? 0) - n;
      if (!target.cargo[g]) delete target.cargo[g];
      const prev = ship.cargo[g] ?? 0;
      ship.cargo[g] = prev + n;
      p.stolen[g] = (p.stolen[g] ?? 0) + n;
      // Plunder has no purchase cost; keep the basis low so selling it rewards less XP than honest profit.
      this.setCostBasis(s, g, (this.costBasis(s, g) * prev + GOODS[g].basePrice * 0.6 * n) / Math.max(1, prev + n));
      moved += n;
    }
    for (const a of AMMO_IDS) ship.ammo[a] += pend.result.ammo[a];
    target.ammo = emptyAmmo();
    takeCaptive(this, s, target);
    mapChance(this, s, target.npcRole === 'pirate' ? 0.1 : 0.05, target.npcRole === 'pirate' ? 2 : 1, "In her captain's cabin");
    this.sharePurse(s, target, pend.result.gold);
    target.purse = 0;
    target.lootLockedFor = null;
    raidFate(this, s, target, 'sink');
    questEvent(this, s, { k: 'prize' });
    // Her wreck on the water at once, hers alone to pick up (as Quick Dump's casks): her timbers, the timber she was built
    // of, what of her hold did not fit, her captain's gear, the wreck's silver (docs/31 §9).
    const cargo: Cargo = { ...target.cargo };
    for (const [g, n] of Object.entries(wreckSalvage(target))) cargo[g as GoodId] = (cargo[g as GoodId] ?? 0) + (n ?? 0);
    cargo.timber = (cargo.timber ?? 0) + wreckTimber(target.cls.tier);
    const item = rollDrop(this, target, 'boarded');
    const id = this.allocId();
    this.loot.set(id, { id, x: target.state.x, y: target.state.y, cargo, gold: Math.round(hourSilver(target.shipLevel) * WRECK_SHARE) + (target.id % 20), expires: this.now + LOOT_LIFETIME_SEC, ownerOnly: s.accountId, wreck: target.region, monster: isMonster(target), ...(item ? { items: [item] } : {}) });
    target.cargo = {};
    target.attackers.set(ship.id, this.now);
    this.boardedDown.add(target.id);
    this.wreckLaid.add(target.id);
    this.beginSinking(target);
    this.boardedDown.delete(target.id);
    this.wreckLaid.delete(target.id);
    if (target.sinkingUntil) target.sinkingUntil = Math.min(target.sinkingUntil, this.now + SCUTTLE_SINK_SEC);
    this.toastShip(ship, `${target.name} goes down with ${moved} units of her cargo in your hold and ${men} of her men in your crew. Her wreck lies on the water for you.`, 'good');
    return null;
  }

  private releasePrize(target: ShipEntity): void {
    target.surrendered = false;
    target.protectedUntil = this.now + 25;
    target.morale = Math.max(target.morale, 30);
    const brain = this.npcs.get(target.id);
    if (brain) brain.fleeFrom = null;
  }

  private pickupLoot(ship: ShipEntity, l: Loot): void {
    // Jetsam into a full hold: it floats on for another (no flotsam broken up for silver, no bubble burst every tick).
    if (l.jetsam) {
      const free = ship.stats.holdVolume - cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul);
      if (!Object.keys(l.cargo).some((g) => GOODS[g as GoodId].volume * (GOODS[g as GoodId].contraband ? ship.stats.contrabandVolumeMul : 1) <= free + 1e-6)) return;
    }
    bubbleOnLoot(this, ship, l.ownerOnly === ship.accountId);
    const s = this.sessionOf(ship);
    if (!s || !s.profile) return;
    if (l.decoy) {
      this.loot.delete(l.id);
      this.toastShip(ship, 'Empty casks, weighted to float. A decoy!', 'bad');
      return;
    }
    // A wreck field's crate: on the tally, and gone from the water whatever the hold takes of it.
    if (l.task !== undefined) {
      this.loot.delete(l.id);
      taskSalvage(this, s, l.task);
    }
    if (l.wreck && !l.salvaged) {
      l.salvaged = true; // the first salvager works the wreck over
      salvageBonus(this, s, l.cargo, l.wreck);
      // Leviathan Lore: more off a monster of the deep.
      if (l.monster && ship.hasFlag('leviathan_lore')) for (const g in l.cargo) l.cargo[g as GoodId] = Math.round((l.cargo[g as GoodId] ?? 0) * 1.2);
      // Beachcombing: something of value in the flotsam.
      if (this.rng.chance(0.05 + tval(ship.stats, 'beachcomber'))) {
        if (this.rng.chance(0.3)) mapChance(this, s, 1, 1, 'Wrapped in oilcloth in the flotsam');
        else {
          const found = this.rng.int(60, 240);
          s.profile.gold += found;
          this.db.ledger(s.accountId, 'loot', found, 'beachcomb');
          this.toastShip(ship, `A purse in the flotsam: ${found} silver.`, 'gold');
        }
      }
    }
    let free = ship.stats.holdVolume - cargoVolume(ship.cargo, ship.stats.contrabandVolumeMul, ship.stats.materialVolumeMul, ship.stats.provisionVolumeMul, ship.stats.cursedVolumeMul);
    const salvageBefore=s.profile.gold, salvageGross=l.gold, salvageItems=l.items?.length||0;
    let converted=0;
    const got: string[] = [];
    for (const id in l.cargo) {
      const g = id as GoodId;
      const per = GOODS[g].volume * (GOODS[g].contraband ? ship.stats.contrabandVolumeMul : 1);
      const n = Math.min(l.cargo[g] ?? 0, Math.floor((free + 1e-6) / per));
      if (n <= 0) continue;
      ship.cargo[g] = (ship.cargo[g] ?? 0) + n;
      l.cargo[g] = (l.cargo[g] ?? 0) - n;
      if (!l.cargo[g]) delete l.cargo[g];
      free -= n * per;
      got.push(`${n} ${GOODS[g].name}`);
    }
    if (l.gold > 0) {
      // (a privateer's prey: the issuer's fifth off the silver she fishes up — patent.ts)
      const kept = l.tithe && l.tithe.account === s.accountId ? titheOf(this, s, l.tithe.by, l.gold) : l.gold;
      s.profile.gold += kept;
      this.db.ledger(s.accountId, 'loot', kept, 'salvage');
      got.push(`${kept} silver`);
      l.gold = 0;
    }
    if (got.length) this.toastShip(ship, `Salvaged: ${got.join(', ')}.`, 'gold');
    // seaux: a full hold still takes it — what will not fit is broken up for half its worth (no piece left afloat that
    // she can never take)
    if (Object.keys(l.cargo).length && !l.decoy && !l.jetsam) {
      const v = Math.round(cargoValue(l.cargo) * 0.5);
      l.cargo = {};
      if (v > 0) {
        s.profile.gold += v;
        converted=v;this.db.ledger(s.accountId, 'loot', v, 'salvage_full');
        this.toastShip(ship, `The hold is full: the rest of the salvage is broken up for ${v} silver.`, 'gold');
      }
    }
    if (l.items?.length) {
      l.items = l.items.filter((it) => !takeItem(this, s, it));
      this.pushSelf(s, true);
    }
    const items=salvageItems-(l.items?.length||0);
    if(got.length||converted||items){this.sendTo(s,{t:'wreck_receipt',cargo:salvageGross?got.slice(0,-1):got,gross:salvageGross,net:s.profile.gold-salvageBefore-converted,converted,items});
      if(l.claim&&l.claim.until>this.now){
        const group=groupOfAccount(this,l.claim.account);
        if(group?.members.includes(s.accountId))for(const id of group.members){
          if(id===s.accountId)continue;
          const mate=this.sessionByAccount(id);
          if(mate)this.sendTo(mate,{t:'wreck_receipt',groupPickup:true,cargo:[],gross:0,net:0,converted:0,items:0});
        }
      }
    }
    if (!Object.keys(l.cargo).length && !l.items?.length) this.loot.delete(l.id);
  }

  // ================================================================= discovery

  /** Clouds on the horizon: everyone sees fronts within 15 km; the Navigator reads them 45 km out, with drift. */
  private sendFronts(s: PlayerSession): void {
    const ship = s.ship!;
    const navigator = ship.captain === 'navigator';
    const range = navigator ? 45000 : 15000;
    const list = this.fronts
      .filter((f) => Math.hypot(f.x - ship.state.x, f.y - ship.state.y) < range + f.radius)
      .map((f) => ({ id: f.id, kind: f.kind, x: Math.round(f.x), y: Math.round(f.y), r: Math.round(f.radius), vx: Math.round(f.vx * 10) / 10, vy: Math.round(f.vy * 10) / 10, ttl: navigator ? Math.round(f.until - this.now) : 0 }));
    // Everyone reads which way the clouds drift (docs/16 #10); a storm front on her course is called out once, with
    // the choice: go round it, or ride it out for what the sea pays those who stay.
    let warn: FrontWarn | null = null;
    if (!ship.docked && ship.alive) {
      const v = headingVec(ship.state.heading), sp = ship.state.speed * SPEED_SCALE;
      const hit = frontOnCourse(this.fronts.filter((f) => list.some((l) => l.id === f.id)), this.now, ship.state.x, ship.state.y, v.x * sp, v.y * sp);
      if (hit) {
        const f = hit.front;
        const bearing = Math.atan2(f.x - ship.state.x, -(f.y - ship.state.y));
        warn = { id: f.id, kind: f.kind as FrontWarn['kind'], sec: Math.round(hit.sec), bearing: Math.round(bearing * 100) / 100 };
        const told = this.frontsTold.get(s) ?? new Set<number>();
        this.frontsTold.set(s, told);
        if (!told.has(f.id)) {
          told.add(f.id);
          const min = Math.max(1, Math.round(hit.sec / 60));
          this.sendTo(s, { t: 'toast', msg: f.kind === 'black_storm' ? `A black storm will cross your course in about ${min} min, from the ${compassPoint(bearing)}. Go round it — or ride it out for the storm's reward.` : `A storm front will cross your course in about ${min} min, from the ${compassPoint(bearing)}. Go round it — or ride it out for the storm's reward.`, kind: 'bad' });
        }
      }
    }
    this.sendTo(s, { t: 'fronts', list, forecast: navigator, warn });
  }
  /** The storm fronts each captain has been warned of (docs/16 #10). */
  private frontsTold = new WeakMap<PlayerSession, Set<number>>();

  /** Notable ships the captain has laid eyes on are logged with time and place for the chart. */
  /** Ships worth a lookout's shout (ghosts, hunters, notorious captains): listed once a second, not per captain. */
  private notables: { o: ShipEntity; kind: 'ghost' | 'hunter' | 'notorious' }[] = [];
  private notablesAt = -1;

  private recordSightings(s: PlayerSession): void {
    const ship = s.ship!;
    const p = s.profile!;
    if (this.notablesAt !== Math.floor(this.now)) {
      this.notablesAt = Math.floor(this.now);
      this.notables = [];
      for (const o of this.ships.values()) {
        const kind = o.npcRole === 'ghost' ? 'ghost' : o.npcRole === 'hunter' ? 'hunter' : o.isPlayer && o.wantedCache >= 3 ? 'notorious' : null;
        if (kind && o.alive) this.notables.push({ o, kind });
      }
    }
    const range = Math.min(INTEREST_RADIUS, ship.stats.detection);
    // (load test, docs/33: with more than 25 notables in view the log of 25 thrashed — every one of them evicted and
    // logged anew, a toast each, every second for every captain: a fifth of the server's time at 200 captains in one
    // harbour. Now: the 25 nearest; a known one's mark moved only when she has gone 500 m or a minute has passed; the
    // lookout's cry once per ship per ten minutes, and one cry a second at most.)
    const near: { o: ShipEntity; kind: string; d: number }[] = [];
    for (const { o, kind } of this.notables) {
      if (o.id === ship.id || o.docked || o.hasFlag('hidden')) continue;
      const d = dist(o.state.x, o.state.y, ship.state.x, ship.state.y);
      if (d <= range) near.push({ o, kind, d });
    }
    if (!near.length) return;
    if (near.length > 25) near.sort((a, b) => a.d - b.d).length = 25;
    let cried = false;
    for (const { o, kind } of near) {
      const name = o.isPlayer ? `${o.captainName} (${o.name})` : o.name;
      const rec = { name, kind, x: Math.round(o.state.x), y: Math.round(o.state.y), t: Math.round(this.now) };
      const i = p.sightings.findIndex((q) => q.name === name);
      if (i >= 0) {
        const q = p.sightings[i];
        if (this.now - q.t < 60 && Math.hypot(q.x - rec.x, q.y - rec.y) < 500) continue;
        p.sightings[i] = rec;
      } else {
        p.sightings.push(rec);
        if (p.sightings.length > 25) p.sightings.shift();
        const last = s.sightCries.get(name);
        if (!cried && (last === undefined || this.now - last > 600)) {
          cried = true;
          if (s.sightCries.size > 200) s.sightCries.clear();
          s.sightCries.set(name, this.now);
          this.sendTo(s, { t: 'toast', msg: kind === 'ghost' ? `Lookout: a ship with no lights… ${o.name}.` : `Lookout: ${name} sighted.`, kind: 'info' });
        }
      }
    }
  }

  /** Share of the normal sighting range left by fog and storm murk (Dead Reckoning and Storm Rider see through). */
  sightFactor(ship: ShipEntity): number {
    const w = this.weatherOf(ship);
    let f = w === 'fog' ? 0.6 : w === 'storm' || w === 'black_storm' ? 0.8 : 1;
    if (ship.hasFlag('dead_reckoning')) f = 1 - (1 - f) / 2;
    if (ship.hasFlag('fog_born') && w === 'fog') f *= 1.1;
    if (w === 'fog') f *= 1 + tval(ship.stats, 'fogSight'); // Drowned Eyes
    if (ship.hasFlag('storm_rider') && (w === 'storm' || w === 'black_storm')) f = 1 - (1 - f) / 2;
    if (tval(ship.stats, 'eyeOfStorm') >= 1 && (w === 'storm' || w === 'black_storm')) f = 1; // Eye of the Storm
    return f;
  }

  private discover(s: PlayerSession): void {
    const ship = s.ship!;
    const r = Math.min(1700, ship.stats.detection * 0.9) * this.sightFactor(ship);
    const before = s.discovered.size;
    const [cx, cy] = chunkOf(ship.state.x, ship.state.y);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = this.world.chunks.get(chunkKey(cx + dx, cy + dy));
        if (!list) continue;
        for (const id of list) {
          if (s.discovered.has(id)) continue;
          const is = this.world.islands[id];
          if (is.minor || is.hidden) continue; // a sea stack is seen, not charted (docs/16 P3); a hidden island not by sight (docs/18 #30)
          if (dist(is.x, is.y, ship.state.x, ship.state.y) > r + is.radius * 0.6) continue;
          this.markDiscovered(s, is);
        }
      }
    }
    if (s.discovered.size !== before) checkChartDeed(this, s);
  }

  /** Add an island to the captain's chart without discovery experience (bought or copied charts). */
  chartIsland(s: PlayerSession, is: Island): void {
    if (s.discovered.has(is.id)) return;
    s.discovered.add(is.id);
    s.profile!.discovered.push(is.id);
    fogReveal(this, s, is.x, is.y, is.radius + 800); // a charted island's waters are out of the fog
    this.sendIslands(s, [is.id]);
    this.sendTo(s, { t: 'ev', list: [{ k: 'discover', islandId: is.id, name: is.name, region: is.region, quiet: true }] });
    if (is.hidden) {
      onHiddenCharted(this, s, is); // docs/18 #30
      // (forum post 174, 2026-12-01: a hidden island is never charted by sight — a lookout, a watchtower, a map, an
      // obelisk finds it — so its charting is her own finding: it counts for «chart N islands» as one seen does; a
      // common island off a bought chart does not)
      questEvent(this, s, { k: 'chart' });
      this.shared?.bump('charted', s.accountId, s.name, 1);
    }
  }

  markDiscovered(s: PlayerSession, is: Island): void {
    s.discovered.add(is.id);
    s.profile!.discovered.push(is.id);
    fogReveal(this, s, is.x, is.y, is.radius + 800); // a charted island's waters are out of the fog
    questEvent(this, s, { k: 'chart' });
    this.shared?.bump('charted', s.accountId, s.name, 1);
    const strange = REGIONS[is.region].strangeness;
    const xp = 12 + Math.min(40, is.radius / 40) + strange * 60 + (is.features.includes('ruins') ? 25 : 0);
    this.sendTo(s, { t: 'ev', list: [{ k: 'discover', islandId: is.id, name: is.name, region: is.region }] });
    const ship = s.ship;
    this.grantXp(s, pointsXp(s.profile!.level, xp * (1 + (ship ? tval(ship.stats, 'cartography') : 0))), null);
    // Pathfinder: a new landfall lifts the crew (and any charting since forum post 40: charting.ts).
    charted(this, s, 'island');
  }

  revealAround(ship: ShipEntity, r: number): number {
    const s = this.sessionOf(ship);
    if (!s) return 0;
    let n = 0;
    fogReveal(this, s, ship.state.x, ship.state.y, r); // the star fix's sea out of the fog
    for (const is of this.world.islands) {
      if (s.discovered.has(is.id) || is.minor || is.hidden) continue;
      if (dist(is.x, is.y, ship.state.x, ship.state.y) > r) continue;
      this.markDiscovered(s, is);
      n++;
    }
    // Also stream their chunks so the chart can draw them.
    this.sendIslands(s, this.world.islands.filter((is) => dist(is.x, is.y, ship.state.x, ship.state.y) <= r).map((is) => is.id));
    return n;
  }

  private streamChunks(s: PlayerSession): void {
    const ship = s.ship!;
    const [cx, cy] = chunkOf(ship.state.x, ship.state.y);
    for (let dy = -CHUNK_STREAM_RADIUS; dy <= CHUNK_STREAM_RADIUS; dy++) {
      for (let dx = -CHUNK_STREAM_RADIUS; dx <= CHUNK_STREAM_RADIUS; dx++) {
        const k = chunkKey(cx + dx, cy + dy);
        if (cx + dx < 0 || cy + dy < 0 || s.knownChunks.has(k)) continue;
        s.knownChunks.add(k);
        const list = this.world.chunks.get(k) ?? [];
        const reefs = (this.world.reefChunks.get(k) ?? []).map((id) => {
          const rf = this.world.reefs[id];
          return { id: rf.id, x: Math.round(rf.x), y: Math.round(rf.y), r: Math.round(rf.radius), poly: rf.poly.map((v) => Math.round(v)), depth: rf.depth };
        });
        const marks = (this.world.markChunks.get(k) ?? []).map((id) => {
          const m = this.world.marks[id];
          return { id: m.id, kind: m.kind, x: Math.round(m.x), y: Math.round(m.y), r: Math.round(m.r), rot: Math.round(m.rot * 100) / 100, seed: m.seed };
        });
        const ways = waysForChunk(this, k); // docs/35: the floating waystations
        this.sendTo(s, { t: 'chunk', key: k, islands: list.map((id) => islandFor(this, s, this.world.islands[id])), reefs, ...(marks.length ? { marks } : {}), ...(ways.length ? { ways } : {}) });
      }
    }
  }

  private sendIslands(s: PlayerSession, ids: number[]): void {
    if (!ids.length) return;
    this.sendTo(s, { t: 'chunk', key: -1, islands: ids.map((id) => islandFor(this, s, this.world.islands[id])) });
  }

  private islandCache = new Map<number, IslandData>();
  islandData(is: Island): IslandData {
    let d = this.islandCache.get(is.id);
    if (!d) {
      d = { id: is.id, name: is.name, region: is.region, biome: is.biome, x: Math.round(is.x), y: Math.round(is.y), r: Math.round(is.radius), poly: is.poly.map((v) => Math.round(v)), features: is.features, portId: is.portId, ...((town) => (town ? { town } : {}))(is.portId ? undefined : portOfIsland(this.world, is.id)) /* docs/29: a step-9 harbour town on her coast */, ...(is.minor ? { minor: true } : {}), ...(is.raft ? { raft: true } : {}), ...isleExtras(this, is) };
      this.islandCache.set(is.id, d);
    }
    return d;
  }

  // ================================================================= rumours & contracts

  addRumor(x: number, y: number, text: string): void {
    this.rumors.push({ x, y, text, t: this.now });
    if (this.rumors.length > 60) this.rumors.shift();
  }

  rumorsNear(x: number, y: number, n: number): string[] {
    const near = this.rumors.filter((r) => dist(r.x, r.y, x, y) < 30000 && this.now - r.t < 3600).slice(-n).reverse().map((r) => r.text);
    const flavor = [
      'They say the Hollow Psalm was seen again past Wrecktide, lanterns burning green-blue under the water.',
      'A Crown frigate out of Gravesend is asking questions about sugar that never reached Blackwater.',
      'Whalers swear the Reach is quieter this season. Too quiet. Something ate the whales.',
      'Fog Brokers pay double for charts of the inner Archipelago. Ask for Mara if you have any.',
      'Cinderhold is buying timber. The Confederacy is building something big.',
    ];
    while (near.length < n) near.push(flavor[(near.length + Math.floor(this.now / 600)) % flavor.length]);
    return near;
  }

  contractsAt(portId: string) {
    let entry = this.contracts.get(portId);
    if (!entry || entry.refreshAt < this.now) {
      entry = { list: generateContracts(this, this.portById(portId)!), refreshAt: this.now + 900 };
      this.contracts.set(portId, entry);
    }
    entry.list = entry.list.filter((c) => c.expiresAt > this.now);
    return entry.list;
  }

  checkDeliveries(s: PlayerSession, port: Port): void {
    const p = s.profile!;
    const ship = s.ship!;
    for (const c of [...p.contracts]) {
      if (c.toPort !== port.id) continue;
      if (c.kind === 'courier') this.completeContract(s, c.id);
      else if (c.kind === 'delivery' && c.good && c.qty && (ship.cargo[c.good] ?? 0) >= c.qty) {
        ship.cargo[c.good] = (ship.cargo[c.good] ?? 0) - c.qty;
        if (!ship.cargo[c.good]) delete ship.cargo[c.good];
        const market = this.markets.get(port.id);
        const gm = market?.goods[c.good];
        if (gm) gm.stock += c.qty;
        this.completeContract(s, c.id);
      }
    }
  }

  private completeContract(s: PlayerSession, id: string): void {
    const p = s.profile!;
    const c = p.contracts.find((x) => x.id === id);
    if (!c) return;
    p.contracts = p.contracts.filter((x) => x.id !== id);
    // Contract Broker (owner, 2026-10-16: no cap on contracts, so no slot to give): +10% a rank.
    c.reward = Math.round(c.reward * brokerPay(s.ship ? tval(s.ship.stats, 'contractBroker') : 0));
    p.gold += c.reward;
    if (c.fromPort === 'harpoon_rest') {
      p.stats.harpoonContracts++;
      checkStatDeeds(this, s);
    }
    const issuer = this.portById(c.fromPort);
    if (issuer) changeRep(p, issuer.faction, 5);
    this.sendTo(s, { t: 'toast', msg: `Contract complete: ${c.title}. +${c.reward} silver.`, kind: 'gold' });
    this.grantXp(s, contractPay(p.level, c), null);
    this.db.ledger(s.accountId, 'contract', c.reward, c.title);
    passXp(this, s, 'contract'); // «Сезонная карта» (owner, 2026-10-30)
  }

  // ================================================================= sessions & messages

  attach(conn: GameConn): PlayerSession {
    const s = new PlayerSession(conn);
    this.sessions.add(s);
    conn.onMessage = (text) => this.onMessage(s, text);
    conn.onClose = () => this.onDisconnect(s);
    return s;
  }

  sendTo(s: PlayerSession, msg: ServerMsg): void {
    cardSent(this, s, msg); // owner, 2026-10-22: a modal card coming up stops her (allstop.ts)
    // (her order refused: it did nothing, so it does not stop her — Game.handle)
    if (msg.t === 'toast' && msg.kind === 'bad' && this.handling?.s === s) this.handling.refused = true;
    chronicleOf(this, s, msg); // «Хроника» (forum post 40): what is worth reading again, kept (offline too)
    if (s.conn.closed || s.disconnectedAt !== null) return;
    // Her own order refused for the shot flying or her way: held, not refused (holdOrder).
    if (msg.t === 'toast' && msg.kind === 'bad' && this.handling?.s === s) {
      if (UNDER_FIRE_WORDS.has(msg.msg)) return this.holdOrder(s, this.handling.msg);
      const way = WAY_WORDS.get(msg.msg);
      if (way !== undefined) return this.holdOrder(s, this.handling.msg, way);
    }
    this.sendText(s, JSON.stringify(msg));
  }

  /** An already-serialised message. */
  sendText(s: PlayerSession, text: string): void {
    if (s.conn.closed || s.disconnectedAt !== null) return;
    this.metrics.bytesText += text.length;
    s.conn.send(text);
  }

  /** Snapshots are the hot path: binary frames (shared/src/codec.ts). */
  private sendSnap(s: PlayerSession, msg: Extract<ServerMsg, { t: 'snap' }>): void {
    if (s.conn.closed || s.disconnectedAt !== null) return;
    const bytes = encodeSnap(msg, s.snapBase); // (field deltas against what this client holds: codec v7)
    this.metrics.bytesBinary += bytes.byteLength;
    s.conn.sendBinary(bytes);
  }

  toastShip(ship: ShipEntity | null, msg: string, kind: 'info' | 'good' | 'bad' | 'xp' | 'gold' = 'info'): void {
    const s = this.sessionOf(ship);
    if (s) this.sendTo(s, { t: 'toast', msg, kind });
  }

  toastNear(ship: ShipEntity, msg: string): void {
    for (const s of this.sessions) {
      if (s.ship && dist(s.ship.state.x, s.ship.state.y, ship.state.x, ship.state.y) < INTEREST_RADIUS) this.sendTo(s, { t: 'toast', msg, kind: 'info' });
    }
  }

  private emitRegion(region: RegionId, msg: string): void {
    for (const s of this.sessions) if (s.ship && s.ship.region === region) this.sendTo(s, { t: 'toast', msg, kind: 'info' });
  }

  emit(ev: GameEvent, x: number, y: number): void {
    this.events.push({ ev, x, y });
    this.zone?.onEvent(ev, x, y);
  }

  private onMessage(s: PlayerSession, text: string): void {
    const t = performance.now();
    if (t - s.msgWindowStart > 1000) {
      s.msgWindowStart = t;
      s.msgCount = 0;
    }
    if (++s.msgCount > 90) {
      if (s.msgCount > 400) s.conn.close(1008, 'flood');
      return;
    }
    let msg: ClientMsg;
    try {
      msg = JSON.parse(text) as ClientMsg;
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    try {
      this.handle(s, msg);
    } catch (e) {
      this.log(`[error] handling ${msg.t}: ${(e as Error).stack}`);
      this.sendTo(s, { t: 'err', msg: 'Server error' });
    }
  }

  /** A refusal to her order, in her toasts' band — once: the same words again within REFUSAL_QUIET seconds of the last
   *  are not sent (owner, 2026-10-07: «идут ошибки вечные» — an order repeated by itself, or a button pressed over and over,
   *  stacked the same refusal ×N in the band for as long as it went on). */
  refuse(s: PlayerSession, m: string, order = ''): void {
    const now = this.now;
    // (the same refusal to another order is news: a whisper and an invitation both refused for the same reason)
    if (this.handling?.s === s) this.handling.refused = true;
    const key = `${order}|${m}`;
    const again = !TOLD_EVERY_TIME.has(order) && !!s.lastRefusal && s.lastRefusal.msg === key && now - s.lastRefusal.at < REFUSAL_QUIET;
    s.lastRefusal = { msg: key, at: now }; // (the quiet runs on while it keeps coming: an order repeated by itself is told once)
    if (!again) this.sendTo(s, { t: 'toast', msg: m, kind: 'bad' });
  }

  /** Her own shot into an empty sea — no ship within `reach` she could strike — is no fight: a tap or a click on the
   *  sea (a phone's tap fired the broadside under it) left her «under fire» for 20 s, and every creature stack, lair,
   *  drift, sea mark and landing refused her the while, renewed at every tap (owner, 2026-10-07). */
  idleShot(ship: ShipEntity, before: number, reach: number): void {
    let foe = false;
    this.forShipsNear(ship.state.x, ship.state.y, reach, (o) => {
      if (!foe && o.id !== ship.id && o.alive && !o.docked && !o.sinkingUntil && !damageBlocked(this, ship, o)) foe = true;
    });
    if (!foe) ship.lastCombat = before;
  }

  /** The order being handled, and whose (an order refused only because shot is flying waits for it to stop). */
  private handling: { s: PlayerSession; msg: ClientMsg; refused?: boolean } | null = null;

  // ---- seaux (2026-10-11): sail-to on tap (approach.ts) — the order being handled, and the same order given again
  /** Her order being handled now (null outside her handler). */
  orderOf(s: PlayerSession): ClientMsg | null {
    return this.handling?.s === s ? this.handling.msg : null;
  }

  /** Her order given again (on arrival at the thing it is about). */
  redo(s: PlayerSession, msg: ClientMsg): void {
    this.handle(s, msg);
  }
  // ---- /seaux

  private handle(s: PlayerSession, msg: ClientMsg): void {
    const prev = this.handling;
    const h: { s: PlayerSession; msg: ClientMsg; refused?: boolean } = { s, msg };
    this.handling = h;
    // The same order pressed again supersedes the one held (no second purchase, no second landing when the first comes).
    if (s.whenClear && s.whenClear.msg !== msg && s.whenClear.msg.t === msg.t) s.whenClear = null;
    try {
      exitOnOrder(this, s, msg); // «Выход» (forum 45): an order that does a thing calls her safe exit off
      // Her boats or her hands sent to a place end her «Атаковать» (unless shot is flying at her: then the order waits).
      const work = !!s.ship && workOrder(msg as { t: string; action?: string });
      // A long passage (owner, 2026-10-28, passage.ts): nothing that stops, turns or fights her, nothing done at sea.
      if (s.ship && voyaging(s.ship) && voyageBlocks(msg)) {
        this.sendTo(s, { t: 'toast', msg: VOYAGE_BUSY, kind: 'info' });
        return;
      }
      if (work && pursuitOf(s.ship) && !s.ship!.underFire(this.now)) {
        stopPursuit(this, s, 'off');
        // The helmsman had the sheets: the helm's sail is not her hand (she lies to for her boats).
        s.ship!.input = { rudder: 0, sailTarget: 0 };
        holdSail(s);
      }
      this.handleMsg(s, msg);
      if (s.ship && holdForSpot(this, s)) this.pushSelf(s); // work at a spot begun: she is brought up at once, its countdown sent (spotwork.ts)
      // Owner, 2026-10-22 (allstop.ts): an order that did a thing at sea — not refused, not waiting for her arrival
      // (approach.ts) or for the shot to stop (holdOrder) — leaves her lying still.
      orderDone(this, s, msg, h.refused === true, approachOf(this, s)?.msg === msg || s.whenClear?.msg === msg);
    } finally {
      this.handling = prev;
    }
  }

  /** An order refused only because shot is flying, or for her way through the water (owner, 2026-10-07: «я должен со
   *  всем взаимодействовать, ошибок типа "не под огнём" или ещё что-то быть не должно абсолютно»): no refusal — it
   *  stands, and is given again the moment she is clear (sessionSecond), within HOLD_UNDER_FIRE seconds; for her way
   *  she takes in sail and heaves to. She is told once that it waits. */
  private holdOrder(s: PlayerSession, msg: ClientMsg, way?: number): void {
    const fresh = !s.whenClear || s.whenClear.msg.t !== msg.t;
    s.whenClear = { msg, until: this.now + HOLD_UNDER_FIRE, ...(way !== undefined ? { way } : {}) };
    const ship = s.ship;
    if (way !== undefined && ship) {
      if (pursuitOf(ship)) stopPursuit(this, s, 'off');
      // …and the helmsman's course too: he kept her under sail, she never slowed and the dock lapsed (QA 2026-10-22)
      if (autosailOf(ship)) stopAutosail(this, s, 'manual');
      ship.input = { rudder: 0, sailTarget: 0 };
      holdSail(s);
      this.pushSelf(s, true);
    }
    if (fresh) this.sendTo(s, { t: 'toast', msg: way !== undefined ? HELD_FOR_WAY : HELD_UNDER_FIRE, kind: 'info' });
  }

  private handleMsg(s: PlayerSession, msg: ClientMsg): void {
    if (msg.t === 'ping') return this.sendTo(s, { t: 'pong', c: msg.c, s: this.now });
    if (msg.t === 'hello') return this.onHello(s, msg);
    if (!s.authed) return this.sendTo(s, { t: 'err', msg: 'Not authenticated' });
    if (msg.t === 'logout') return askExit(this, s, msg.cancel === true); // «Выход» (forum 45, exit.ts)
    if (msg.t === 'create_captain') return this.onCreateCaptain(s, msg.captain, msg.shipName, msg.tutorial === true);
    if (msg.t === 'captain_shop') return captainShopMessage(this, s, msg); // premium captains cost money (owner, 2026-10-19)
    const ship = s.ship;
    const p = s.profile;
    if (!ship || !p) return this.sendTo(s, { t: 'err', msg: 'No captain' });
    const err = (m: string | null) => {
      if (m) this.refuse(s, m, msg.t);
    };
    const port = ship.docked ? this.portById(ship.docked)! : null;
    const portAction = (fn: (port: Port) => string | null) => {
      if (!port) return err('You must be in port');
      const e = fn(port);
      err(e);
      this.pushPort(s);
      this.pushSelf(s, true);
    };

    if (msg.t === 'h3') return h3Message(this, s, msg); // docs/17 H3
    if (msg.t === 'h4') return h4Message(this, s, msg); // docs/17 H4
    if (msg.t === 'isle18') return isle18Message(this, s, msg); // docs/18 #32
    if (msg.t === 'lair') return lairMessage(this, s, msg); // docs/18 II
    if (msg.t === 'drift') return driftMessage(this, s, msg); // docs/18 IV
    if (msg.t === 'throne') return throneMessage(this, s, msg); // docs/19 E1–E3
    if (msg.t === 'seamark') return seamarkMessage(this, s, msg);
    if (msg.t === 'spot') {
      // «Прервать» on the countdown (spotwork.ts)
      if (!abortSpot(this, s)) this.pushSelf(s, true);
      return;
    }
    if (msg.t === 'seafind') return findMessage(this, s, msg);
    if (msg.t === 'roam') return roamMessage(this, s, msg); // docs/19 D7
    // the web game's top-up through YooKassa (owner, 2026-10-21: «подключай кассу на сайт и в игре»)
    if (msg.t === 'premium' && (msg.action === 'checkout' || msg.action === 'checkout_check')) return gameCheckout(this, s, msg);
    if (msg.t === 'premium') return premiumMessage(this, s, msg); // the premium shop (owner, 2026-10-03)
    if (msg.t === 'cos') return cosMessage(this, s, msg); // docs/32 §12: the cosmetics
    if (msg.t === 'pvprank') return pvpRankMessage(this, s, msg); // the PvP points (owner, 2026-10-30)
    if (msg.t === 'power') return powerMessage(this, s, msg); // «Мощь» (owner, 2026-10-31)
    if (msg.t === 'spass') return passMessage(this, s, msg); // «Сезонная карта» (owner, 2026-10-30)
    if (msg.t === 'guide_read' || msg.t === 'guide_seen') return guideMessage(this, s, msg); // «Лоцманская книга» (2026-11-02)
    if (msg.t === 'scout') return scoutMessage(this, s, msg); // the island's scouts (owner, 2026-10-17)
    if (msg.t === 'way') return wayMessage(this, s, msg); // docs/35: the floating waystations, the resurrection
    if (msg.t === 'blight') return blightMessage(this, s, msg); // docs/40: the Raft's orders
    if (msg.t === 'army') return armyMessage(this, s, msg); // owner, 2026-10-28: split, merge, dismiss a stack
    switch (msg.t) {
      case 'onboarding':
        if (msg.action === 'skip_stage' || msg.action === 'skip_all' || msg.action === 'hide_goals' || msg.action === 'lesson_do') onboardingAction(this, s, msg.action);
        return;
      case 'input': {
        if (!Number.isFinite(msg.rudder) || !Number.isFinite(msg.sail)) return;
        // (the step her phone sends, whoever has the wheel: the one held off after a stop — allstop.ts)
        s.lastSail = clamp(Math.round(msg.sail), 0, SAIL_STEPS.length - 1);
        if (voyaging(ship)) {
          if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
          return; // a long passage: her helm is not hers until she arrives (passage.ts)
        }
        if (s.profile?.company.mutiny) return; // the mutineers hold the wheel
        if (s.pendingBoarding) {
          ship.input = { rudder: 0, sailTarget: 0 }; // hove to by her prize until the spoils are settled
          if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
          return;
        }
        if (pursuitInput(this, s, msg.rudder, msg.sail, msg.helm === true)) {
          if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
          return; // the helmsman pursues her mark (docs/23 item 33)
        }
        if (approachInput(this, s, msg.rudder, msg.helm === true)) {
          if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
          return; // the last metres to a thing crept in (approach.ts, owner 2026-10-22)
        }
        if (autosailInput(this, s, msg.rudder, msg.sail)) {
          if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
          return; // the helmsman has the wheel (docs/16 #36)
        }
        const step = s.lastSail;
        // Hove to by an order of hers (holdOrder): the helm's old sail is not her hand; a new one is.
        if (s.sailHold !== null && step !== s.sailHold) s.sailHold = null;
        ship.input = { rudder: clamp(msg.rudder, -1, 1), sailTarget: s.sailHold !== null ? 0 : SAIL_STEPS[step] };
        if (ship.hasFlag('unsinkable') && ship.captain !== 'drowned') ship.input.sailTarget = Math.min(ship.input.sailTarget, 0.9);
        if (Number.isInteger(msg.seq)) ship.lastInputSeq = msg.seq;
        spotInput(this, s, msg.rudder, msg.helm === true); // a sail set or the wheel put over ends the work at a spot
        return;
      }
      case 'fire':
        if (msg.side !== 'port' && msg.side !== 'starboard') return;
        {
          const before = ship.lastCombat;
          const why = fireBroadside(this, ship, msg.side, Number(msg.dist), Number.isFinite(msg.x) && Number.isFinite(msg.y) ? { x: Number(msg.x), y: Number(msg.y) } : undefined);
          if (!why) {
            lineOfBattle(this, ship, msg.side, Number.isFinite(Number(msg.dist)) ? Number(msg.dist) : 300);
            onboardingFire(s);
            this.idleShot(ship, before, 700);
          } else if (onboardingProtected(s)) onboardingFire(s); // (her press is the lesson: see 'volley')
          return err(why);
        }
      case 'attack': {
        // «Атаковать» (docs/23 item 33): the helmsman pursues the mark; `stop` gives the wheel back.
        if (msg.stop) return stopPursuit(this, s, 'manual');
        // …or a creature stack's (docs/19 D7): the helmsman sails her in, the boats go a cable off.
        if (msg.roam !== undefined) return err(startRoamRun(this, s, Math.trunc(Number(msg.roam))));
        const why = startPursuit(this, s, Math.trunc(Number(msg.target)), msg.mode === 'guns' ? 'guns' : 'board');
        // «Огонь» on a mark that does not bear lays the guns on her (the phone's «Бортами»): her hand on the guns.
        if (!why && msg.mode === 'guns') onboardingFire(s);
        // «Атаковать → абордаж» is the intercept (forum 2026-10-30, Нефигугум: «не успеваю сблизиться»): the helmsman cuts
        // her off at full sail and the grapples fly by themselves alongside — a bad fight's odds asked first, as at the rail.
        // (forum 40: «Сближение» only closes — no odds asked, no grapples of the helmsman's: «На абордаж» at 100 m is hers)
        if (!why && msg.mode !== 'guns' && msg.close !== true) {
          const run = pursuitOf(ship);
          const t = this.ships.get(Math.trunc(Number(msg.target)));
          if (run && run.mode === 'board' && t) {
            const risk = boardRisk(this, ship, t, RISK_BUDGET_MS);
            if (risk.risky) this.sendTo(s, { t: 'board_risk', risk });
            else run.grapple = true;
          }
        }
        return err(why);
      }
      case 'volley': {
        // (forum 34: her own mark goes with the order — refused for why, never another ship fired on instead)
        const why = aimedVolley(this, s, msg.target === undefined ? undefined : Math.trunc(Number(msg.target)));
        // (in the First Watch her press is the lesson, a volley refused too — out of range, the guns not bearing: the
        // newcomer's run tapped «Огонь» nine times in 19 s with the raider still closing; retention, 2026-10-25)
        if (!why || onboardingProtected(s)) onboardingFire(s);
        return err(why);
      }
      case 'gunnery':
        if (typeof msg.auto === 'boolean') s.autoFire = msg.auto;
        if (typeof msg.weak === 'boolean') s.autoWeak = msg.weak;
        if (typeof msg.expert === 'boolean') s.expert = msg.expert;
        return;
      case 'board_odds': {
        const target = this.ships.get(Math.trunc(Number(msg.id)));
        if (!target || !ship.alive || ship.docked || target.npcRole === 'beast' || target.zoneBoss || target.cls.monster || target.bossOf || target.bossPart) return;
        if (Math.hypot(target.state.x - ship.state.x, target.state.y - ship.state.y) > 2600) return;
        const odds = boardOdds(this, ship, target, ODDS_SIMS, ODDS_BUDGET_MS); // (a slice of the battles an ask: playthrough C)
        this.sendTo(s, { t: 'board_odds', id: target.id, chance: Math.round(odds.chance * 100) / 100, risky: isRisky(ship, target, odds.chance) });
        return;
      }
      case 'craft':
        return err(craft(this, s, msg.recipe, Math.trunc(Number(msg.n))));
      case 'mount': {
        const before = ship.lastCombat;
        const why = fireMount(this, ship, Number(msg.x), Number(msg.y));
        if (!why) this.idleShot(ship, before, 900);
        return err(why);
      }
      case 'aim':
        if (msg.side === 'port' || msg.side === 'starboard') holdAim(this, ship, msg.side);
        return;
      case 'cut_mast':
        err(cutMastWreck(this, ship));
        this.pushSelf(s);
        return;
      case 'dash': {
        const why = dash(this, ship);
        if (!why) this.pushSelf(s);
        return err(why);
      }
      case 'chase': {
        if (msg.end !== 'bow' && msg.end !== 'stern') return;
        const before = ship.lastCombat;
        const why = fireChaser(this, ship, msg.end, Number(msg.x), Number(msg.y));
        if (!why) this.idleShot(ship, before, 800);
        return err(why);
      }
      case 'ammo':
        if (AMMO_IDS.includes(msg.ammo) && msg.ammo !== ship.ammoSel) {
          // Drawing the loaded charge costs part of a reload; Quick Swap trims it.
          const swap = Math.max(0, 1 - tval(ship.stats, 'quickSwap'));
          for (const side of ['port', 'starboard'] as Side[]) {
            if (ship.reload[side] > 0 || ship.gunsDisabled[side] >= ship.stats.gunsPerSide) continue;
            const t = reloadTime(ship, side, this.now) * 0.3 * swap;
            if (t <= 0.05) continue;
            ship.reload[side] = t;
            ship.lastReloadTotal[side] = t;
          }
          ship.swapBonus = ship.rank('gun_quick_swap') > 0;
          ship.ammoSel = msg.ammo;
        }
        return;
      case 'fire_mode':
        ship.rollingFire = !!msg.rolling;
        this.toastShip(ship, ship.rollingFire ? 'Rolling fire: guns fire down the side as they bear.' : 'Broadside fire: every gun at once.', 'info');
        this.pushSelf(s, true);
        return;
      case 'talent_active':
        return err(useTalentActive(this, s, String(msg.id), Number.isFinite(msg.x) ? Number(msg.x) : undefined, Number.isFinite(msg.y) ? Number(msg.y) : undefined));
      case 'escort':
        if (msg.action === 'hire') return portAction((pt) => hireEscort(this, s, pt, msg.classId as ShipClassId));
        if (msg.action === 'dismiss') return portAction(() => dismissEscort(this, s, String(msg.id)));
        return;
      case 'quest':
        // A job offered on an island's beach, or shared by a groupmate, is answered where it was offered.
        if (s.questOffer?.id === String(msg.id) && (msg.action === 'accept' || msg.action === 'decline')) {
          err(answerOffer(this, s, String(msg.id), msg.action === 'accept', msg.pay));
          this.pushSelf(s, true);
          return;
        }
        if (msg.action === 'share') return err(shareQuest(this, s, String(msg.id)));
        // the opening's lessons of the shops: «Пропустить шаг», the last resort (owner, 2026-10-21)
        if (msg.action === 'skip_step') {
          err(skipGuideStep(this, s, String(msg.id)));
          if (s.ship?.docked) this.pushPort(s);
          this.pushSelf(s, true);
          return;
        }
        // owner, 2026-10-23: a passage due, asked by her client once she is at sea with nothing open and no fight
        if (msg.action === 'passage') {
          campaignPassage(this, s);
          return;
        }
        // owner, 2026-10-23: a step done in port by her own button («Расспросить», «Сдать груз»…)
        if (msg.action === 'here') {
          err(questHere(this, s, String(msg.id)));
          if (s.ship?.docked) this.pushPort(s);
          this.pushSelf(s, true);
          return;
        }
        if (msg.action === 'decline') return;
        // docs/36: the campaign's quest is taken anywhere — a port's «Кампания», «Цели и вести» at sea
        if (msg.action === 'accept' && QUESTS_BY_ID[String(msg.id)]?.kind === 'campaign') {
          err(acceptCampaign(this, s, String(msg.id)));
          if (s.ship?.docked) this.pushPort(s);
          this.pushSelf(s, true);
          return;
        }
        if (msg.action === 'accept') return portAction((pt) => acceptQuest(this, s, pt, String(msg.id), msg.pay));
        if (msg.action === 'abandon') {
          err(abandonQuest(this, s, String(msg.id)));
          this.pushSelf(s, true);
        }
        return;
      case 'path':
        return portAction((pt) => switchPath(this, s, pt, msg.to));
      case 'oath':
        return portAction((pt) => swearOath(this, s, pt, msg.oath === 'code' ? 'code' : 'marque'));
      case 'build':
        return portAction((pt) => orderBuild(this, s, pt, msg.req));
      case 'build_launch':
        return portAction((pt) => launchBuild(this, s, pt, String(msg.id)));
      case 'research': {
        // The yard's tree of hulls (docs/20): the experience her hulls have earned, and silver and goods at a shipyard (owner, 2026-11-23).
        const why = research(this, s, msg.classId);
        if (why) this.sendTo(s, { t: 'toast', msg: why, kind: 'bad' });
        return;
      }
      case 'berth':
        // «Причал» (forum 2026-10-30): one more berth for doubloons, anywhere ashore or afloat.
        if (msg.action === 'buy') {
          err(buyBerth(this, s));
          this.pushSelf(s, true);
          return;
        }
        // «Перегнать сюда» (forum, Эдуард, post 70): a ship berthed elsewhere sailed round to this harbour.
        if (msg.action === 'move') return portAction((pt) => moveBerth(this, s, pt, Math.trunc(Number(msg.index))));
        return portAction((pt) => (msg.action === 'sell' ? sellBerth(this, s, pt, Math.trunc(Number(msg.index))) : this.menAsk(s, callBerth(this, s, pt, Math.trunc(Number(msg.index)), msg.force === true), { t: 'berth', action: 'swap', index: Math.trunc(Number(msg.index)) })));
      case 'crew_ashore':
        // «Ваши люди на берегу» (forum post 72): her men waiting in this port, back aboard free.
        return portAction((pt) => rehireAshore(this, s, pt));
      case 'plan_buy':
        return portAction((pt) => buyPlan(this, s, pt, msg.classId));
      case 'figurehead_buy':
        return portAction((pt) => buyFigurehead(this, s, pt, typeof msg.id === 'string' ? msg.id : undefined));
      case 'formation':
        err(setFormation(this, s, msg.formation));
        this.pushSelf(s, true);
        return;
      case 'ability':
        return err(useAbility(this, ship, String(msg.id), msg.x, msg.y));
      case 'facet':
        // docs/25 item 38: a facet of an ability at its rank — free the first time, anywhere; a change in a port, for silver.
        return err(chooseFacet(this, s, String(msg.id), Math.trunc(Number(msg.rank)), msg.pick === 'b' ? 'b' : 'a'));
      case 'board': {
        const target = this.ships.get(Number(msg.target));
        if (!target) return err('No such ship');
        const monster = bossBoardOrder(this, ship, target);
        if (monster !== undefined) return err(monster);
        const agg = msg.aggression === 'careful' || msg.aggression === 'brutal' ? msg.aggression : 'standard';
        // Owner 2026-10-30 («абордаж должен быть доступен на расстоянии 100м … показать после кнопки сближение кораблей»):
        // within BOARD_OFFER of her hull the grapples fly and the two are hauled alongside (grapple.ts), then the battle;
        // farther, «Подойдите ближе» — her «Атаковать → абордаж» sails her in (the intercept, pursuit.ts).
        const why = grappleWhy(this, ship, target);
        if (why) return err(why);
        // A senior, or a slim chance (docs/23 items 49–51): the odds first, «Рискнуть» or «Отступить».
        if (msg.risk !== true) {
          const risk = boardRisk(this, ship, target, RISK_BUDGET_MS);
          if (risk.risky) return this.sendTo(s, { t: 'board_risk', risk });
        }
        // (already alongside — the hulls within the grapples' few metres, side by side, the way matched: nothing to close,
        // the battle at once, as before)
        if (canBoard(this, ship, target) === null) {
          startBoarding(this, ship, target, agg);
          return;
        }
        stopPursuit(this, s, 'board');
        startGrapple(this, ship, target, agg);
        return;
      }
      case 'board_cut':
        // (the battle she is in takes the order: a boarding's before a fight ashore — owner, 2026-10-22, the two never
        // stand together now, inbattle.ts, but an order must never go to a battle over while a live one waits)
        if (landFighting(this, s) && !ship.boarding) return err(landTac(this, s, 'cut')); // back to the boats from a lair (docs/18 II)
        if (cutGrappling(this, ship)) return; // (the lines thrown at 100 m, not yet alongside: owner 2026-10-30)
        return err(cutGrapples(this, ship));
      case 'board_tactic':
        return err(setTactic(this, ship, msg.tactic));
      case 'board_duel':
        return err(duelAction(this, ship, msg.action, typeof msg.at === 'number' ? msg.at : undefined));
      case 'tac':
        if (landFighting(this, s) && !ship.boarding && ship.boardAlly === null) return err(landTac(this, s, msg.act)); // the battle ashore (docs/18 II)
        return err(tacAction(this, ship, msg.act));
      case 'tac_done':
        battleCardClosed(this, ship); // owner, 2026-10-22: the reckoning put away — a moment's grace more, then the sea
        return;
      case 'chron':
        sendChronicle(this, s); // «Хроника» (forum post 40): the whole chronicle, once
        return;
      case 'board_result':
        // QA 2026-10-22: the page asks again for spoils waiting for her answer (back from the background, its watchdog)
        this.sendTo(s, { t: 'boarding', result: s.pendingBoarding?.result ?? null });
        return;
      case 'tac_replay':
        // Owner, 2026-10-16 («Повтор»): a fight of her last twenty played again, or their list.
        if (!s.authed) return;
        if (typeof msg.id === 'string' && msg.id) this.sendTo(s, replayOf(this, s.accountId, msg.id.slice(0, 16)));
        else this.sendTo(s, { t: 'tac_replay', list: replayList(this, s.accountId).map(({ id, at, vs, won, pvp, rounds }) => ({ id, at, vs, won, pvp, ...(rounds ? { rounds } : {}) })) });
        return;
      case 'board_pref':
        s.classicBoarding = msg.classic === true;
        if (typeof msg.deploy === 'boolean') s.deployStacks = msg.deploy;
        return;
      // docs/25 item 64: come aboard a group mate's boarding; come at once next time (and with what).
      case 'board_join':
        return err(joinBoarding(this, s, Number(msg.with), Array.isArray(msg.bring) ? msg.bring.map(String) : undefined, msg.no === true));
      case 'board_assist':
        return assistPref(this, s, msg.auto === true, Array.isArray(msg.bring) ? msg.bring.map(String) : undefined);
      case 'scuttle':
        return err(lightFuse(this, ship));
      case 'scuttle_home':
        // owner 2026-10-20: «Затопить и вернуться в порт» — out of the fight, once in ten minutes (adrift.ts)
        return err(scuttleHome(this, s));
      case 'captive':
        // Ransomed, handed over — or turned into an officer or a caravan skipper (docs/12 P10 #16).
        if (msg.mode === 'officer' || msg.mode === 'skipper') return portAction(() => turnCaptive(this, s, Math.trunc(Number(msg.index)), msg.mode as 'officer'));
        return portAction((pt) => captiveAction(this, s, pt, Math.trunc(Number(msg.index)), msg.mode === 'hand_over' ? 'hand_over' : 'ransom'));
      case 'ceasefire':
        ceasefireMessage(this, s, msg);
        return;
      case 'seahire':
        seaHireMessage(this, s, msg);
        return;
      case 'surrender':
        err(msg.fate === 'sink' || msg.fate === 'release' ? this.acceptSurrender(s, Math.trunc(Number(msg.id)), msg.fate) : TWO_CHOICES);
        this.pushSelf(s, true);
        return;
      case 'loot_take':
        err(this.resolveLoot(s, msg.take ?? {}, msg.fate === 'prize' || msg.fate === 'trophy' || msg.fate === 'ransom' || msg.fate === 'release' ? msg.fate : 'sink', Math.max(0, Math.trunc(Number(msg.recruit) || 0))));
        this.sendTo(s, { t: 'boarding', result: null });
        this.pushSelf(s, true);
        return;
      case 'repair':
        // In port the yard mends her whole for silver; at sea the carpenters, or plain words of what they lack (searepair.ts).
        if (ship.docked && msg.on) return portAction((pt) => (pt.shipyardTier > 0 ? shipyardRepair(this, s) : 'No shipyard here'));
        repairOrder(this, s, !!msg.on, ship.hasFlag('cove_knowledge') && coveAt(this, ship) !== null);
        this.pushSelf(s, true);
        return;
      case 'dock':
        return err(this.tryDock(s, !!msg.bribe, !!msg.smuggle));
      case 'jettison':
        return err(this.jettison(s, msg.good, Math.trunc(Number(msg.qty))));
      case 'treasure':
        return portAction((pt) => (msg.action === 'buy' ? tavernMap(this, s, pt.id) : cartographerAction(this, s, msg.action === 'assemble' ? 'assemble' : 'merge', Math.trunc(Number(msg.tier)))));
      case 'fence_sell':
        return portAction((pt) => {
          const f = portFence(this, ship, pt);
          if (f === null) return 'No fence here for you';
          return fenceSale(this, s, msg.good, Math.trunc(Number(msg.qty)), f, pt.id);
        });
      case 'undock':
        return err(this.undock(s));
      case 'ferry':
        // owner, 2026-10-30 (ferry.ts): «Переход» from a hub port to another, ×10, for silver, once an hour
        return err(ferryGo(this, s, msg.to));
      case 'halt':
        return this.halt(s);
      case 'fleet_order':return err(fleetOrder(this,s,msg));
      case 'basket': {
        if (!port) return err('You must be in port');
        const problem=basket(this,s,port,msg,g=>shopEvent(this,s,port,g));
        if(problem)err(problem);
        if(msg.action==='pay'&&!problem){this.pushPort(s);this.pushSelf(s,true);}
        return;
      }
      case 'trade':
        return portAction((pt) => {
          const qty = Math.trunc(Number(msg.qty));
          const e = trade(this, s, pt, msg.good, qty);
          if (!e && qty > 0) shopEvent(this, s, pt, msg.good); // the opening's lesson of the shops (owner, 2026-10-19)
          return e;
        });
      case 'sellbuy':
        // the advisor's «Продать и купить» (owner, 2026-10-21): room made by selling here, then the purchase
        return portAction((pt) => {
          const qty = Math.trunc(Number(msg.qty));
          const e = sellAndBuy(this, s, pt, msg.good, qty);
          if (!e) shopEvent(this, s, pt, msg.good);
          return e;
        });
      case 'buy_ammo':
        return portAction((pt) => buyAmmo(this, s, pt, msg.ammo, Math.trunc(Number(msg.qty))));
      case 'hire_crew':
        if (Number(msg.qty) > 0 && port && hireBlocked(this, port)) return err(hireBlocked(this, port));
        return portAction((pt) => {
          const qty = Math.trunc(Number(msg.qty));
          const e = hireCrew(this, s, pt, qty, msg.prof && PROFESSIONS.includes(msg.prof) ? msg.prof : 'sailor', !!msg.dregs);
          if (!e && qty > 0) questEvent(this, s, { k: 'buy', shop: 'arms', port: pt.id }); // hands at the tavern (the opening)
          return e;
        });
      case 'press_gang':
        return portAction((pt) => pressGang(this, s, pt, Math.trunc(Number(msg.qty))));
      case 'officer':
        if (msg.action === 'order') return err(officerOrder(this, s, String(msg.id)));
        if (msg.action === 'hire') return portAction((pt) => hireOfficer(this, s, pt, String(msg.id)));
        if (msg.action === 'dismiss') return portAction(() => dismissOfficer(this, s, String(msg.id)));
        if (msg.action === 'fulfil') {
          err(fulfilRequest(this, s, String(msg.id)));
          return this.pushSelf(s, true);
        }
        return;
      case 'codex': {
        const share = Math.round(Number(msg.share));
        if (!Number.isFinite(share)) return;
        s.profile!.company.share = Math.max(0, Math.min(50, share));
        this.pushSelf(s, true);
        return;
      }
      case 'mutiny':
        if (!['pay', 'suppress', 'yield', 'duel'].includes(msg.choice)) return;
        err(resolveMutiny(this, s, msg.choice));
        this.pushSelf(s, true);
        return;
      case 'encounter': {
        const why = chooseEncounter(this, s, Number(msg.id), String(msg.choice));
        // (forum, 2026-10-31: a card whose moment had passed hung on the screen with its buttons greyed — it closes)
        if (why === 'That moment has passed' || why === 'No such choice') this.sendTo(s, { t: 'encounter', view: null });
        return err(why);
      }
      case 'minigame':
        return err(playMinigame(this, s, Number(msg.id), String(msg.pick), msg.ms, msg.seq));
      case 'trek':
        return err(playTrek(this, s, String(msg.pick)));
      case 'mapsell':
        return err(sellMap(this, s, String(msg.map), Number(msg.to), Number(msg.price), !!msg.copy));
      case 'mapdeal':
        return err(answerMapOffer(this, s, Number(msg.id), !!msg.accept));
      case 'tattoo':
        if (msg.action === 'set' && fresh(s.profile)) err(FRESH_REFUSAL); // docs/23 item 83
        else if (msg.action === 'set') err(setTattoo(this, s, Math.trunc(Number(msg.slot)), msg.id === null ? null : String(msg.id)));
        return sendTattoos(this, s);
      case 'choice':
        err(takeChoice(this, s, Math.trunc(Number(msg.index))));
        return this.pushSelf(s, true);
      case 'dice': {
        if ((msg.action === 'open' || msg.action === 'join') && fresh(s.profile)) return err(FRESH_REFUSAL); // docs/23 item 83
        const r = msg.action === 'open' ? diceOpen(this, s, Math.trunc(Number(msg.stake)), !!msg.davy)
          : msg.action === 'join' ? diceJoin(this, s, Math.trunc(Number(msg.id)))
          : msg.action === 'start' ? diceStart(this, s)
          : msg.action === 'bid' ? diceBid(this, s, Number(msg.q), Number(msg.f))
          : msg.action === 'liar' ? diceLiar(this, s)
          : msg.action === 'leave' ? diceLeave(this, s) : 'Unknown order';
        err(r);
        return this.pushPort(s);
      }
      case 'saga':
        return err(shareSaga(this, s, Math.trunc(Number(msg.id))));
      case 'bazaar':
        // The Floating Bazaar (docs/12 P10 #19): all of it in port.
        return portAction((pt) => {
          switch (msg.action) {
            case 'open': return openStall(this, s, pt);
            case 'close': return closeStall(this, s, pt);
            case 'add_good': return addGood(this, s, pt, msg.good, Number(msg.qty), Number(msg.price));
            case 'add_item': return addItem(this, s, pt, Math.trunc(Number(msg.uid)), Number(msg.price));
            case 'remove': return removeLine(this, s, pt, msg.kind === 'item' ? 'item' : 'good', Math.trunc(Number(msg.index)));
            case 'buy': return buyAtStall(this, s, pt, Math.trunc(Number(msg.owner)), msg.kind === 'item' ? 'item' : 'good', Math.trunc(Number(msg.index)), Number(msg.qty));
            default: return 'Unknown order';
          }
        });
      case 'descent':
        return err(msg.action === 'choose' ? chooseBoon(this, s, msg.pick) : leaveDescent(this, s));
      case 'service':
        // Letters of marque (docs/12 P10 #15): leaving the service anywhere, the rest at a port of the flag.
        if (msg.action === 'resign') return err(resign(this, s));
        return portAction((pt) => msg.action === 'enlist' ? enlist(this, s, pt)
          : msg.action === 'order' ? takeOrder(this, s, pt)
          : msg.action === 'livery' ? flyLivery(this, s)
          : msg.action === 'buy' ? buyServiceWare(this, s, pt, Math.trunc(Number(msg.index)))
          : 'Unknown order');
      case 'guest': {
        const isl = Math.trunc(Number((msg as { island?: number }).island));
        const res = msg.action === 'call' ? callOn(this, s, isl)
          : msg.action === 'drink' ? drink(this, s, isl)
          : msg.action === 'sign' ? sign(this, s, isl, String((msg as { text?: string }).text ?? ''))
          : invite(this, s, String((msg as { name?: string }).name ?? ''), msg.action === 'invite');
        if (typeof res === 'string') return err(res);
        if (msg.action === 'invite' || msg.action === 'uninvite') {
          const own = Object.values(this.holdings.map(this)).find((h) => h.owned && h.owner.kind === 'player' && h.owner.id === s.accountId);
          if (own) this.sendTo(s, { t: 'hall', view: hallView(this, s, own) });
          return;
        }
        if (res) return this.sendTo(s, { t: 'hall', view: res });
        const h = this.holdings.onIsland(this, isl).find((x) => x.owner.id !== s.accountId) ?? this.holdings.get(this, isl, s.accountId); // docs/29
        if (h) this.sendTo(s, { t: 'hall', view: hallView(this, s, h) });
        return;
      }
      case 'look':
        return err(setLook(this, s, String(msg.look ?? '')));
      case 'omen':
        err(nailCoin(this, s));
        return this.pushPort(s);
      case 'wonder':
        return err(nameWonder(this, s, String(msg.id ?? ''), String(msg.name ?? '')));
      case 'chest':
        return err(buryChest(this, s, Number(msg.silver), String(msg.riddle ?? ''), (msg.good ?? null) as never, Number(msg.qty)));
      case 'mapboard':
        err(boardAction(this, s, String(msg.action), String(msg.id ?? ''), Number(msg.price), !!msg.copy));
        return this.pushPort(s);
      case 'bottle':
        return err(throwBottle(this, s, String(msg.note ?? ''), Number(msg.silver)));
      case 'regatta':
        err(regattaSignUp(this, s));
        return this.pushPort(s);
      case 'pet':
        err(petAction(this, s, String(msg.action), msg.pet === null || msg.pet === undefined ? null : String(msg.pet)));
        return this.pushPort(s);
      case 'companion':
        return err(companionAction(this, s, String(msg.action), msg.arg === null || msg.arg === undefined ? null : String(msg.arg)));
      case 'caravan': {
        let e: string | null;
        if (msg.action === 'launch') e = launchCaravan(this, s, msg);
        else e = caravanOrder(this, s, String(msg.id), msg.action);
        err(e);
        sendCaravans(this, s, true);
        this.pushSelf(s, true);
        return;
      }
      case 'estate': {
        const done = (e: string | null) => {
          err(e);
          this.sendTo(s, { t: 'estate', view: estateView(this, s) });
          sendCaravans(this, s, true);
          this.sendTo(s, { t: 'holdings', ...holdingsFor(this, s) });
          this.pushSelf(s, true);
        };
        switch (msg.action) {
          case 'view':
            return done(null);
          case 'buy':
            return done(buyIsland(this, s, Math.trunc(Number(msg.island)), msg.move)); // docs/29: a move's leave and payment
          case 'level': {
            const h = ownIsland(this, s.accountId);
            return done(h ? isleLevelUp(this, s, h.island) : 'You have no island of your own.');
          }
          case 'home':
            return done(goHome(this, s));
          // Moving house, and robbers in lawless water (docs/15 item 6).
          case 'abandon':
            return done(abandonIsland(this, s));
          case 'rob_isle':
            return done(robIsland(this, s, Math.trunc(Number(msg.island))));
          case 'hire':
            return done(hireResident(this, s));
          case 'assign':
            return done(assignResident(this, s, Math.trunc(Number(msg.id)), String(msg.where)));
          case 'found':
            return done(foundOutpost(this, s, msg.kind));
          case 'outpost':
            return done(outpostOrder(this, s, String(msg.id), String(msg.order), msg.arg));
          case 'visit': {
            // Guests on the island (docs/12 P10 #13): the whole hall, not a line.
            const v = callOn(this, s, Math.trunc(Number(msg.island)));
            if (typeof v === 'string') return err(v);
            return this.sendTo(s, { t: 'hall', view: v });
          }
        }
        return;
      }
      case 'base': {
        // One's own island as a base (docs/15 items 1–3).
        const done = (e: string | null) => {
          err(e);
          this.sendTo(s, { t: 'base', view: baseView(this, s) });
          this.pushSelf(s, true);
        };
        switch (msg.action) {
          case 'view':
            return done(null);
          case 'collect':
            return done(collectYard(this, s));
          case 'barge':
            return done(orderBarge(this, s));
          case 'deposit':
            return done(depositTreasury(this, s, Number(msg.n)));
          case 'withdraw':
            return done(withdrawTreasury(this, s, Number(msg.n)));
          case 'unload':
            return done(unloadToYard(this, s, String(msg.good) as GoodId, Math.trunc(Number(msg.n))));
          case 'build':
            return done(startBuild(this, s, Math.trunc(Number(msg.plot)), String(msg.what)));
          case 'upgrade':
            return done(upgradeAt(this, s, Math.trunc(Number(msg.plot))));
          case 'raze':
            return done(raze(this, s, typeof msg.town === 'string' ? { town: msg.town as TownId } : { plot: Math.trunc(Number(msg.plot)) }));
          case 'move':
            return done(moveTo(this, s, Math.trunc(Number(msg.plot)), Math.trunc(Number(msg.to))));
          case 'speedup':
            return done(speedup(this, s, Math.trunc(Number(msg.job)), String(msg.pay)));
          // The island's shipyard (docs/15 item 4).
          case 'ship_build':
            return done(shipBuild(this, s, msg.role));
          case 'ship_launch':
            return done(shipLaunch(this, s, String(msg.ship)));
          case 'ship_recall':
            return done(shipRecall(this, s, String(msg.ship)));
          case 'ship_repair':
            return done(shipRepair(this, s, String(msg.ship)));
          case 'ship_upgrade':
            return done(shipUpgrade(this, s, String(msg.ship)));
        }
        return;
      }
      case 'appraise': {
        const v = appraise(this, s, Number(msg.id));
        // The target frame's own asking (every few seconds): its «too far for the glass» is no news (it came as a toast
        // every four seconds of every fight, and only the client's filter kept it off the screen).
        if (typeof v === 'string') return msg.quiet ? undefined : err(v);
        this.sendTo(s, { t: 'appraisal', view: v });
        return;
      }
      case 'tribute':
        return err(demandTribute(this, s, Number(msg.id)));
      case 'run':
        // A merchant house's chained run (docs/16 #12).
        return portAction((pt) => (msg.action === 'abandon' ? abandonRun(this, s, String(msg.id)) : acceptRun(this, s, pt, String(msg.id))));
      case 'auction':
        // The trophy auction of a free port (docs/16 #13); shut in a captain's first quarter of an hour (docs/23 item 83).
        if (fresh(s.profile)) return err(FRESH_REFUSAL);
        return portAction((pt) => (msg.action === 'bid' ? auctionBid(this, s, pt, String(msg.id), Number(msg.amount)) : putUp(this, s, pt, Math.trunc(Number(msg.uid)), Number(msg.reserve))));
      case 'hearsay':
        // A whisper for silver in the tavern (docs/16 #14); one may be forgotten at sea too.
        if (msg.action === 'forget') {
          err(forgetHearsay(this, s, String(msg.id)));
          return this.pushSelf(s, true);
        }
        return portAction((pt) => buyHearsay(this, s, pt, String(msg.id)));
      case 'tip': {
        const port = ship.docked ? this.portById(ship.docked) : undefined;
        if (!port) return err('Only a tavern knows where the wanted are.');
        const e = msg.action === 'clerk' ? bribeClerk(this, s, port) : buyTip(this, s, port, String(msg.id));
        if (!e) this.sendTo(s, { t: 'port', view: buildPortView(this, s, port) });
        return err(e);
      }
      case 'wanted': {
        const port = ship.docked ? this.portById(ship.docked) : undefined;
        if (!port) return err('Only a tavern knows where the wanted are.');
        return err(payInformant(this, s, port, String(msg.id)));
      }
      case 'hunt':
        return err(huntOrder(this, s, String(msg.action), 'id' in msg ? Number(msg.id) : undefined));
      case 'fishing':
        switch (msg.action) {
          case 'fight':
            return err(endFight(this, s, Number(msg.id), msg.holds));
          case 'trap':
            return err(setTrap(this, s));
          case 'haul':
            return err(haulTrap(this, s));
          case 'deep':
            return err(dropDeepLine(this, s));
          case 'salt':
            return err(saltCatch(this, s));
          case 'cast':
            return err(castNet(this, s));
          case 'net':
            return err(endHaul(this, s, Number(msg.id), msg.pulls));
          default:
            return err('Unknown order');
        }
      case 'gear': {
        // At a port, or off one's own island with a forge (docs/12 P7).
        const gearPort = port ?? isleForge(this, s);
        const gearAction = (fn: (pt: Port) => string | null) => {
          if (!gearPort) return err('You must be in port');
          err(fn(gearPort));
          this.pushPort(s);
          this.pushSelf(s, true);
        };
        switch (msg.action) {
          // docs/19 E12: a relic assembled or taken apart by what she put on or took off.
          case 'equip': {
            const why = equip(this, s, Number(msg.uid));
            if (!why) relicCheck(this, s);
            return err(why);
          }
          case 'unequip': {
            const why = unequip(this, s, msg.slot);
            if (!why) relicCheck(this, s);
            return err(why);
          }
          case 'sell':
            return portAction(() => sellItem(this, s, Number(msg.uid)));
          case 'salvage':
            return gearAction((pt) => salvageItem(this, s, pt, Number(msg.uid)));
          case 'mend':
            return gearAction((pt) => mendGear(this, s, pt));
          case 'buy':
            return portAction((pt) => buyWare(this, s, pt, Math.trunc(Number(msg.index))));
          case 'temper':
            return gearAction((pt) => temperItem(this, s, pt, Number(msg.uid)));
          case 'reforge':
            return gearAction((pt) => reforgeItem(this, s, pt, Number(msg.uid), Math.trunc(Number(msg.line))));
          case 'storm':
            return gearAction((pt) => forgeStorm(this, s, pt, msg.slot));
          default:
            return err('Unknown order');
        }
      }
      case 'shipyard':
        return portAction((pt) => {
          // Modular Refit: fittings change in any port.
          const fitting = msg.action === 'module' || msg.action === 'unfit';
          if (pt.shipyardTier <= 0 && !(fitting && ship.hasFlag('modular_refit'))) return 'No shipyard here';
          switch (msg.action) {
            case 'unfit':
              return shipyardUnfit(this, s, msg.module);
            case 'keel':
              return layKeel(this, s);
            case 'repair':
              return shipyardRepair(this, s);
            case 'repair_escorts':
              // «Починить сопровождение» (forum 2026-10-30): the squadron alone.
              return escortRepairCost(this, s) <= 0 ? 'Your escorts are sound' : repairEscorts(this, s) > 0 ? null : `Repairs cost ${escortRepairCost(this, s)} silver`;
            case 'module':
              return shipyardModule(this, s, pt, msg.module);
            case 'guns': {
              const e = shipyardGuns(this, s, pt, msg.side, msg.gun);
              if (!e) questEvent(this, s, { k: 'buy', shop: 'arms', port: pt.id }); // a battery at the yard (the opening)
              return e;
            }
            case 'buy_ship':
              return this.menAsk(s, shipyardBuy(this, s, pt, msg.classId, msg.keep === true, msg.force === true), { t: 'shipyard', action: 'buy_ship', classId: msg.classId, keep: msg.keep === true });
            case 'mount':
              return shipyardMount(this, s, pt, msg.mount);
            case 'refit':
              return orderRefit(this, s, pt);
            default:
              return 'Unknown order';
          }
        });
      case 'contract':
        return portAction((pt) => {
          if (msg.action === 'abandon') {
            p.contracts = p.contracts.filter((c) => c.id !== msg.id);
            return null;
          }
          if (ship.hasFlag('black_ledger') && pt.faction === 'league') return 'The Gilded Ledger has no work for the Black Ledger';
          const hot = p.smuggle.hotRun;
          if (hot && hot.id === msg.id) {
            p.contracts.push({ ...hot, progress: 0 });
            p.smuggle.hotRun = null;
            return null;
          }
          // Owner, 2026-10-16: a port's contracts are for ships of its band (a ⚓1 in the last waters takes none).
          const band = bandRefusal(p, portBand(this, pt));
          if (band) return band;
          // Owner, 2026-10-16 («можно брать сколько угодно»): no cap but the band; a ceiling against a runaway ledger.
          if (p.contracts.length >= MAX_CONTRACTS) return `You can hold at most ${MAX_CONTRACTS} contracts`;
          const list = this.contractsAt(pt.id);
          const c = list.find((x) => x.id === msg.id);
          if (!c) return 'That contract is gone';
          if (c.kind === 'bounty' && !FACTIONS[pt.faction].lawful) return 'Bounties are paid by lawful ports only';
          // Letters or goods for a harbour that will not let her in (docs/30, band 2: letters for Pyremaw taken by a
          // captain the Red Tide holds an enemy — she sailed there and lay off its quay for ever).
          const dest = c.toPort ? this.portById(c.toPort) : undefined;
          const entry = dest ? canDock(p, dest.faction) : null;
          if (entry && !entry.ok) return entry.reason ?? 'That harbour will not have you';
          const e = this.contracts.get(pt.id)!;
          e.list = e.list.filter((x) => x.id !== c.id);
          p.contracts.push({ ...c, progress: 0 });
          return null;
        });
      case 'pardon':
        return portAction((pt) => pardon(this, s, pt));
      case 'rights':
        return portAction((pt) => buyRights(this, s, pt, String(msg.site)));
      case 'warehouse':
        return portAction((pt) => warehouseAction(this, s, pt, msg.good, Math.trunc(Number(msg.qty))));
      case 'licence':
        return portAction((pt) => buyLicence(this, s, pt));
      case 'cleanse':
        return portAction((pt) => cleanse(this, s, pt));
      case 'station':
        if (!STATIONS.includes(msg.station)) return;
        setStation(this, ship, msg.station);
        this.sendTo(s, { t: 'toast', msg: STATION_NAMES[msg.station], kind: 'info' });
        return;
      case 'map':
        err(mapAction(this, s, port, String(msg.action), msg.id, msg.to));
        this.pushSelf(s, true);
        return;
      case 'season':
        err(seasonAction(this, s, String(msg.action), msg.value, msg.islandId !== undefined ? Number(msg.islandId) : undefined));
        this.sendTo(s, { t: 'legends', view: legendsView(this, s) });
        if (msg.action === 'title') {
          sendRenown(this, s, true);
          this.pushSelf(s, true);
        }
        return;
      case 'empire':
        if (msg.action !== 'view') err(empireAction(this, s, port, msg));
        this.sendTo(s, { t: 'empire', view: empireView(this, s) });
        return;
      case 'legends':
        this.sendTo(s, { t: 'legends', view: legendsView(this, s) });
        return;
      case 'renown':
        sendRenown(this, s, true);
        return;
      case 'signal':
        return err(sendSignal(this, s, msg.kind, msg.intent));
      case 'hero':
        return err(heroAction(this, s, msg)); // docs/17 H2
      case 'autosail':
        // The helmsman takes her to her mark, or gives the wheel back (docs/16 #36).
        cancelApproach(this, s); // seaux: her own mark or the pill's stop drops an order waiting for arrival
        cancelRoute(this, s); // route: and the run to a goal's nearest place
        if (msg.stop) return stopAutosail(this, s, 'manual');
        return err(startAutosail(this, s, Number(msg.x), Number(msg.y), msg.sail === undefined ? undefined : Number(msg.sail), Number.isFinite(Number(msg.near)) && msg.near !== undefined ? Math.max(msg.shore===true ? 6 : 20, Math.min(150, Number(msg.near))) : undefined));
      case 'goto':
        // route (owner 2026-10-15): a goal of hers — the nearest place it is done, and the helmsman takes her there
        cancelApproach(this, s);
        {
          const e = gotoGoal(this, s, String(msg.key ?? ''));
          if (!e) mendUnderWay(this, s); // hurt, the carpenters at work on the way (searepair.ts)
          return err(e);
        }
      case 'portInfo':
        return sendPortInfo(this, s, msg.port); // the port card (owner, 2026-10-30)
      case 'wgoals':
        return sendWorldGoals(this, s);
      case 'gyard': {
        // The guild's shipyard on the admiral's island (docs/16 #34).
        if (msg.action === 'start') err(gyardStart(this, s, msg.kind as 'ship'));
        else if (msg.action === 'cancel') err(gyardCancel(this, s));
        else if (msg.action === 'give') err(gyardGive(this, s, msg.good, Math.trunc(Number(msg.qty) || 0), Math.trunc(Number(msg.silver) || 0)));
        pushGuild(this, s);
        const bv = baseView(this, s);
        if (bv) this.sendTo(s, { t: 'base', view: bv });
        return;
      }
      case 'away':
        if (msg.action === 'take') err(awayTake(this, s));
        return;
      case 'abyss':
        err(raisingRitual(this, s));
        this.pushSelf(s, true);
        return;
      case 'dive_move':
        return err(diveMove(this, s, String(msg.dir)));
      case 'dive_surface':
        return err(diveSurface(this, s));
      case 'warrant':
        return portAction((pt) => warrantHandIn(this, s, pt));
      case 'legendary':
        portAction((pt) => deliver(this, s, pt, msg.id as LegendaryId));
        this.sendTo(s, { t: 'legends', view: legendsView(this, s) });
        return;
      case 'land': {
        if (!ship.docked && inBattle(this, ship)) return err(SELF_IN_BATTLE_WHY); // one thing at a time in a battle (owner, 2026-10-22)
        // Off a dark lighthouse at dusk: pay its keeper (docs/16 #23).
        if (!ship.docked && s.landable?.action === 'keeper') {
          err(payKeeper(this, s));
          this.pushSelf(s, true);
          return;
        }
        // By a League convoy: sign on as its escort (docs/16 #6).
        if (!ship.docked && s.landable?.action === 'escort') {
          err(signEscort(this, s));
          this.pushSelf(s, true);
          return;
        }
        // The Maelstrom Stair: the land key goes down (docs/12 P10 #17).
        if (!ship.docked && descentLandable(this, s)) {
          err(startDescent(this, s));
          this.pushSelf(s, true);
          return;
        }
        const raised = ship.docked ? undefined : raiseLegend(this, s);
        if (raised !== undefined) return err(raised);
      }
        if (!ship.docked && cityHere(this, ship) && !this.expeditions.runOf(s.accountId)) return err(startDive(this, s));
        err(coveAt(this, ship) && Object.keys(ship.cargo).some((g) => GOODS[g as GoodId].contraband) ? coveSell(this, s) : startLanding(this, s));
        this.pushSelf(s, true);
        return;
      case 'chart':
        return portAction((pt) => (msg.action === 'sell' ? sellCharts(this, s, pt) : buyChart(this, s, pt, msg.region)));
      case 'insure':
        return portAction((pt) => buyPolicy(this, s, pt, msg.tier === 'cargo' || msg.tier === 'full' ? msg.tier : 'hull'));
      case 'option':
        return portAction((pt) => buyOption(this, s, pt, msg.good, Math.trunc(Number(msg.qty)), priceMods(ship, pt, p, this.now, this)));
      case 'option_exercise':
        return portAction((pt) => exerciseOption(this, s, pt, Math.trunc(Number(msg.index))));
      case 'forward':
        return portAction((pt) => acceptForward(this, s, pt, String(msg.id)));
      case 'order':
        return portAction((pt) => {
          if (msg.action === 'post') return postOrder(this, s, pt, msg.good, Math.trunc(Number(msg.qty)), Math.trunc(Number(msg.price)));
          if (msg.action === 'fill') return fillOrder(this, s, pt, String(msg.id), Math.trunc(Number(msg.qty)));
          if (msg.action === 'cancel') return cancelOrder(this, s, pt, String(msg.id));
          return 'Bad order';
        });
      case 'bank':
        return portAction((pt) => {
          if (!['deposit', 'withdraw', 'borrow', 'repay'].includes(msg.action)) return 'Bad request';
          return bankAction(this, s, pt, msg.action, Math.trunc(Number(msg.amount)));
        });
      case 'learn_talent': {
        const why = canLearn(p.talents, String(msg.id), this.talentPoints(p), learnContext(p));
        if (why) return err(why);
        if (ship.underFire(this.now)) return err('Not in the heat of battle');
        p.talents[msg.id] = (p.talents[msg.id] ?? 0) + 1;
        ship.talents = p.talents;
        ship.recompute(this.now);
        this.sendTo(s, { t: 'toast', msg: `Learned ${TALENTS_BY_ID[msg.id].name}.`, kind: 'good' });
        this.pushSelf(s, true);
        return;
      }
      case 'respec':
        return portAction(() => {
          if (ship.underFire(this.now)) return 'Not in the heat of battle';
          const mode: RespecMode = msg.mode === 'forget' || msg.mode === 'token' ? msg.mode : 'full';
          return respec(this, s, mode, msg.id);
        });
      case 'loadout':
        return portAction(() => switchLoadout(this, s, Math.trunc(Number(msg.slot))));
      case 'group':
        switch (msg.action) {
          case 'invite':
            return err(groupInvite(this, s, msg.name));
          case 'kick':
            return err(groupKick(this, s, msg.name));
          case 'lead':
            return err(groupLead(this, s, msg.name));
          case 'accept':
          case 'decline':
            return err(groupAnswer(this, s, Math.trunc(Number(msg.id)), msg.action === 'accept'));
          case 'leave':
            return err(groupLeave(this, s));
          case 'convoy':
            return err(groupConvoy(this, s, !!msg.on));
          case 'say':
            return err(groupSay(this, s, msg.text));
          case 'lfg':
            return err(lfgPost(this, s, msg.note, msg.goal, msg.lo, msg.hi));
          case 'ask':
            return err(groupAsk(this, s, msg.name));
          case 'lfg_clear':
            return lfgClear(this, s);
        }
        return;
      case 'who':
        return this.sendTo(s, { t: 'who', ...whoList(this, s, msg.q, !!msg.here, !!msg.fresh) });
      case 'inspect': {
        const v = inspectView(this, s, msg.name);
        return typeof v === 'string' ? err(v) : this.sendTo(s, { t: 'inspect', view: v });
      }
      case 'friend':
        if (msg.action === 'add') return err(friendAdd(this, s, msg.name));
        if (msg.action === 'remove') return err(friendRemove(this, s, msg.name));
        if (msg.action === 'ignore') return err(ignoreAdd(this, s, msg.name));
        if (msg.action === 'unignore') return err(ignoreRemove(this, s, msg.name));
        return pushFriends(this, s);
      case 'barter':
        switch (msg.action) {
          case 'propose':
            return err(barterPropose(this, s, msg.name));
          case 'offer':
            return err(barterOffer(this, s, msg.gold, msg.cargo, msg.items, msg.beasts));
          case 'lock':
          case 'unlock':
            return err(barterLock(this, s, msg.action === 'lock'));
          case 'ready':
            return err(barterReady(this, s, msg.rev));
          case 'cancel': {
            const b = this.social.barters.get(s.accountId);
            if (b) cancelBarter(this, b, `${s.name} walked away`);
            return;
          }
        }
        return;
      case 'mail':
        switch (msg.action) {
          case 'list':
            return sendMail(this, s);
          case 'send':
            err(mailSend(this, s, msg.to, msg.subject, msg.body, msg.gold));
            return this.pushSelf(s, true);
          case 'read':
            return err(mailRead(this, s, Math.trunc(Number(msg.id))));
          case 'take':
            err(mailTake(this, s, Math.trunc(Number(msg.id))));
            return this.pushSelf(s, true);
          case 'delete':
            return err(mailDelete(this, s, Math.trunc(Number(msg.id))));
        }
        return;
      case 'market': {
        const from = msg.action !== 'list' && 'from' in msg && msg.from === 'warehouse' ? 'warehouse' : 'hold';
        const int = (v: unknown) => Math.trunc(Number(v));
        switch (msg.action) {
          case 'list':
            if (!port) return err('The market board is in port');
            return sendMarket(this, s, port);
          case 'sell':
            return portAction((pt) => marketSell(this, s, pt, msg.good, int(msg.qty), int(msg.price), from));
          case 'buy_order':
            return portAction((pt) => marketBuyOrder(this, s, pt, msg.good, int(msg.qty), int(msg.price)));
          case 'auction':
            if (fresh(s.profile)) return err(FRESH_REFUSAL); // docs/23 item 83
            return portAction((pt) => marketAuction(this, s, pt, msg.good, int(msg.qty), int(msg.price), int(msg.buyout), int(msg.hours), from));
          case 'fill':
            return portAction((pt) => marketFill(this, s, pt, int(msg.id), int(msg.qty)));
          case 'bid':
            if (fresh(s.profile)) return err(FRESH_REFUSAL); // docs/23 item 83
            return portAction((pt) => marketBid(this, s, pt, int(msg.id), int(msg.price)));
          case 'cancel':
            return portAction((pt) => marketCancel(this, s, pt, int(msg.id)));
        }
        return;
      }
      case 'pvp':
        switch (msg.action) {
          case 'black_flag':
            return err(setBlackFlag(this, s, !!msg.on));
          case 'colours': // docs/24 D1–D2: in port, a minute after the order
            return err(isColours(msg.flag) ? setColours(this, s, msg.flag) : 'No such colours');
          case 'no_board': // docs/24 C1: in port
            return err(setNoBoard(this, s, !!msg.on));
          case 'patent': // «Каперский патент» (owner, 2026-11-02): in a lawful harbour
            return err(buyPatent(this, s, msg.confirm === true));
          case 'duel':
            return err(challengeDuel(this, s, msg.name, !!msg.fleet));
          case 'duel_answer':
            err(answerDuel(this, s, Math.trunc(Number(msg.id)), !!msg.accept));
            return this.pushSelf(s, true);
          case 'forfeit':
            return err(forfeitDuel(this, s));
          case 'bounty':
            err(postBounty(this, s, msg.name, Number(msg.amount)));
            return this.pushSelf(s, true);
          case 'bounties':
            return sendBounties(this, s);
        }
        return;
      case 'isle': {
        const id = Math.trunc(Number('island' in msg ? msg.island : -1));
        const done = (e: string | null) => {
          err(e);
          this.sendTo(s, { t: 'holdings', ...holdingsFor(this, s) });
    pushGuild(this, s);
    if (s.ship) s.ship.guildTag = this.guilds.of(this, s.accountId)?.tag ?? null;
          this.pushSelf(s, true);
        };
        switch (msg.action) {
          case 'list':
            return done(null);
          case 'rent':
            return done(rentIsland(this, s, id, Math.trunc(Number(msg.days))));
          case 'auto':
            return done(setAutoRenew(this, s, id, !!msg.on));
          case 'treasury':
            return done(treasuryMove(this, s, id, Number(msg.amount)));
          case 'build':
            return done(build(this, s, id, msg.building));
          case 'demolish':
            return done(demolish(this, s, id, Math.trunc(Number(msg.index))));
          case 'store':
            return done(storeMove(this, s, id, msg.good, Math.trunc(Number(msg.qty))));
          case 'service':
            return done(islandService(this, s, id, msg.what, msg.arg ?? ''));
          case 'window':
            return done(setWindow(this, s, id, Number(msg.hour)));
          case 'siege':
            return done(declareSiege(this, s, id));
          case 'fortify':
            return done(fortify(this, s, id));
          case 'siege_choice':
            return done(chooseOutcome(this, s, id, msg.choice));
          case 'yard_order': {
            const yard = islandYard(this, s, id);
            return done(typeof yard === 'string' ? yard : orderBuild(this, s, yard, msg.req));
          }
          case 'yard_launch': {
            const yard = islandYard(this, s, id);
            return done(typeof yard === 'string' ? yard : launchBuild(this, s, yard, String(msg.id)));
          }
          case 'yard_berth': {
            const yard = islandYard(this, s, id);
            // (at her island at once: the men over the hull's hammocks stay aboard the one she leaves — forum post 72)
            return done(typeof yard === 'string' ? yard : swapBerth(this, s, yard, Math.trunc(Number(msg.index)), true));
          }
        }
        return;
      }
      case 'guild': {
        const done = (e: string | null) => {
          err(e);
          pushGuild(this, s);
          this.pushSelf(s, true);
        };
        const tag = 'tag' in msg ? String(msg.tag ?? '') : '';
        // A guild is not for a captain's first quarter of an hour (docs/23 item 83).
        if ((msg.action === 'found' || msg.action === 'apply' || (msg.action === 'answer' && msg.accept)) && fresh(s.profile)) return done(FRESH_REFUSAL);
        switch (msg.action) {
          case 'view':
            return done(null);
          case 'found':
            return done(foundGuild(this, s, msg.name, msg.tag));
          case 'invite':
            return done(guildInvite(this, s, msg.name));
          case 'answer':
            return done(answerInvite(this, s, Math.trunc(Number(msg.id)), !!msg.accept));
          case 'recruit':
            return done(setRecruit(this, s, msg.note === null ? null : String(msg.note ?? '')));
          case 'meet':return done(planMeet(this,s,msg.at,msg.kind));
          case 'motd':
            return done(setMotd(this, s, String(msg.text ?? '')));
          case 'apply':
            return done(applyTo(this, s, Math.trunc(Number(msg.id)), String(msg.note ?? '')));
          case 'request':
            return done(answerRequest(this, s, Math.trunc(Number(msg.account)), !!msg.accept));
          case 'leave':
            return done(leaveGuild(this, s));
          case 'disband':
            return done(disbandGuild(this, s));
          case 'office':
            return done(openOffice(this, s));
          case 'return_ship':
            return done(returnShip(this, s));
          case 'kick':
            return done(guildKick(this, s, Math.trunc(Number(msg.account))));
          case 'rank':
            return done(setRank(this, s, Math.trunc(Number(msg.account)), msg.rank));
          case 'treasury':
            return done(guildTreasury(this, s, Number(msg.amount)));
          case 'tax':
            return done(setTax(this, s, Number(msg.pct)));
          case 'store':
            return done(guildStore(this, s, msg.good, Math.trunc(Number(msg.qty))));
          case 'contract':
            return done(postContract(this, s, msg.good, Math.trunc(Number(msg.qty)), Math.trunc(Number(msg.reward))));
          case 'drop_contract':
            return done(dropContract(this, s, Math.trunc(Number(msg.id))));
          case 'give_ship':
            return done(giveShip(this, s, Math.trunc(Number(msg.berth))));
          case 'borrow_ship':
            return done(borrowShip(this, s, Math.trunc(Number(msg.id))));
          case 'flagship':
            return done(setFlagship(this, s, msg.account === null ? null : Math.trunc(Number(msg.account))));
          case 'war':
            return done(declareWar(this, s, tag));
          case 'peace':
            return done(proposePeace(this, s, tag, Number(msg.tribute)));
          case 'alliance':
          case 'pact':
            return done(offerTreaty(this, s, msg.action, tag));
          case 'break_alliance':
            return done(breakTreaty(this, s, 'alliance', tag));
          case 'break_pact':
            return done(breakTreaty(this, s, 'pact', tag));
          case 'toll':
            return done(setToll(this, s, Math.trunc(Number(msg.island)), Number(msg.pct)));
          case 'base':
            return done(raiseBase(this, s, Math.trunc(Number(msg.island))));
          case 'lease':
            err(rentIsland(this, s, Math.trunc(Number(msg.island)), Math.trunc(Number(msg.days)), true));
            this.sendTo(s, { t: 'holdings', ...holdingsFor(this, s) });
            return done(null);
          case 'say':
            return err(guildSay(this, s, msg.text)); // docs/28
        }
        return;
      }
      // ---- docs/28, the chat (server/src/game/chat.ts); the tester's commands stay here
      case 'chat': {
        const text = cleanChat(msg.text);
        // forum post 66: the names the filter refuses, listed and fixed by the server's admins on any server (names.ts)
        if (!msg.ch && /^\/names(?:\s|$)/i.test(text) && (adminEnabled() || namesStaff(s.accountId))) {
          this.sendTo(s, { t: 'toast', msg: namesAdmin(this, text.trim().split(/\s+/).slice(1)), kind: 'info' });
          return;
        }
        if (!msg.ch && text.startsWith('/') && adminEnabled() && !chatCommand(text)) {
          const reply = runAdmin(this, s, text);
          if (reply) this.sendTo(s, { t: 'toast', msg: reply, kind: 'info' });
          return;
        }
        return err(chatIn(this, s, msg));
      }
      case 'rename': {
        // forum post 66: her free rename (names.ts)
        const why = renameCaptain(this, s, msg.name);
        return this.sendTo(s, why ? { t: 'renamed', ok: false, error: why } : { t: 'renamed', ok: true, name: s.name });
      }
      case 'chat_hist':
        return chatHist(this, s, typeof msg.peer === 'string' ? msg.peer : undefined);
      case 'chat_read':
        return chatRead(this, s, String(msg.peer ?? ''));
      case 'chat_report':
        return err(chatReport(this, s, String(msg.name ?? ''), typeof msg.text === 'string' ? msg.text : undefined));
      // ---- (docs/28 ends)
      default:
        return;
    }
  }

  talentPoints(p: Profile): number {
    return unspentPoints(p);
  }

  private onHello(s: PlayerSession, msg: { v: number; token?: string; name?: string }): void {
    if (msg.v !== PROTOCOL_VERSION) {
      this.sendTo(s, { t: 'err', msg: `Client out of date (protocol ${msg.v}, server ${PROTOCOL_VERSION}). Reload the page.` });
      // …and the socket shut as the gateway shuts it (4002: no reconnecting, a reload): left open, a tab kept across a
      // deploy stood frozen — no snapshots, «Вход не выполнен» at every input — until the flood guard cut it and it
      // reconnected into the same wall (docs/23 item 96).
      s.conn.close(4002, 'outdated');
      return;
    }
    if (s.authed) return;
    let auth = msg.token ? this.auth.resume(msg.token) : null;
    if (!auth) {
      if (!msg.name) return this.sendTo(s, { t: 'err', msg: 'auth_required' });
      const r = this.auth.register(msg.name);
      if ('error' in r) return this.sendTo(s, { t: 'err', msg: r.error });
      auth = r;
    }
    // Single session per account: take over a lingering or duplicate session.
    const existing = this.byAccount.get(auth.accountId);
    if (existing && existing !== s) {
      if (existing.disconnectedAt === null) {
        this.sendTo(existing, { t: 'err', msg: 'Logged in elsewhere.' });
        existing.conn.onClose = () => {};
        existing.conn.close(4000, 'replaced');
        this.sessions.delete(existing);
      }
      s.profile = existing.profile;
      s.ship = existing.ship;
      s.discovered = existing.discovered;
      s.pendingBoarding = existing.pendingBoarding;
      // (forum 45: her lingering ship's orders are hers again — her gun crews' switches with her helmsman's course)
      s.autoFire = existing.autoFire;
      s.autoWeak = existing.autoWeak;
      s.expert = existing.expert;
    }
    s.accountId = auth.accountId;
    s.name = auth.name;
    s.token = auth.token;
    this.byAccount.set(s.accountId, s);
    // Crossing from another zone: the captain as they left it, not as last saved.
    const handoff = this.zone?.takePending(s.accountId) ?? null;
    if (handoff && !s.profile) {
      s.profile = sanitizeProfile(handoff.profile);
      s.discovered = new Set(s.profile.discovered);
      this.spawnPlayerShip(s, handoff.ship.x, handoff.ship.y, handoff.ship.heading, handoff.ship.id);
      const sh = s.ship!;
      if (!sh.docked) {
        sh.state.speed = handoff.ship.speed;
        sh.state.sail = handoff.ship.sail;
        sh.input = { rudder: handoff.ship.rudder, sailTarget: handoff.ship.sailTarget };
        sh.protectedUntil = 0;
      }
      this.zone!.landOwned(handoff, sh.id);
    }
    if (!s.profile) {
      const row = this.db.loadCaptain(s.accountId);
      if (row) {
        s.profile = sanitizeProfile(JSON.parse(row.data) as Profile);
        s.discovered = new Set(s.profile.discovered);
        this.spawnPlayerShip(s, row.x, row.y, row.heading);
      }
    }
    if (s.profile && s.ship) restoreHires(this, s); // her guards hired at sea, after a restart or a relog (seahire.ts)
    if (s.profile) claimBerths(this, s); // the caravans' hulls that came home while she was away (docs/12 P8)
    if (s.profile) claimSkippers(this, s); // and their skippers (docs/12 P10 #16)
    if (s.profile) claimBazaar(this, s); // and what a closed stall left (docs/12 P10 #19)
    if (s.profile) claimAuction(this, s); // and what the auction house holds for her (docs/16 #13)
    this.sendTo(s, { t: 'welcome', v: PROTOCOL_VERSION, token: auth.token, accountId: s.accountId, name: s.name, hasCaptain: !!s.profile, worldSize: WORLD_SIZE, time: this.now });
    if (s.profile) this.sendInit(s);
    if (s.profile && s.ship) campaignNext(this, s); // docs/36: the campaign's quest comes aboard with her (a migrated captain's too)
  }

  private onCreateCaptain(s: PlayerSession, captain: CaptainId, rawShipName: string, tutorial = false): void {
    if (s.profile) return this.sendTo(s, { t: 'err', msg: 'You already have a captain' });
    if (!CAPTAIN_IDS.includes(captain)) return this.sendTo(s, { t: 'err', msg: 'Unknown captain' });
    // owner, 2026-10-19: a premium captain is bought first (captainshop.ts); a captain saved before keeps hers
    if (!ownsCaptain(this, s.accountId, captain)) return this.sendTo(s, { t: 'err', msg: 'That captain is sold for doubloons' });
    // forum post 66: a coarse ship's name is refused, not quietly replaced (she chooses another)
    if (badName(String(rawShipName ?? ''))) return this.sendTo(s, { t: 'err', msg: NAME_BAD });
    const shipName = sanitizeName(rawShipName ?? '') ?? CAPTAINS[captain].epithet;
    const port = this.portById(START_PORT)!;
    s.profile = newProfile(captain, shipName, port.id, this.now);
    onboardingStart(this, s, tutorial);
    trackEvent(this, s.accountId, 'captain'); // docs/34: the funnel
    this.spawnPlayerShip(s, port.x, port.y, 0);
    this.saveSession(s);
    this.sendInit(s);
    campaignNext(this, s); // docs/36: the campaign's first quest under way from the first level (owner, 2026-10-18)
    this.log(`[account] ${s.name} became ${CAPTAINS[captain].archetype}`);
  }

  private spawnPlayerShip(s: PlayerSession, x: number, y: number, heading: number, id?: number): void {
    const p = s.profile!;
    if (s.ship && this.ships.has(s.ship.id)) return;
    const ship = new ShipEntity({
      id: id ?? this.allocId(), name: p.shipName, captainName: s.name, captain: p.captain, faction: 'player', accountId: s.accountId,
      loadout: p.loadout, talents: p.talents, x, y, heading,
    });
    ship.level = p.level;
    ship.worn = Object.values(p.captainGear ?? {}).filter((x): x is Item => !!x);
    ship.hero = heroSource(p); // docs/17 H2
    ship.recompute(this.now);
    ship.cargo = p.cargo;
    ship.ammo = p.ammo;
    ship.ammoSel = p.ammoSel;
    ship.setArmy(p.army ?? []);
    ship.crew = Math.min(p.crew, ship.stats.crewMax); // the head count rules: a save's stacks made whole against it
    ship.morale = p.morale;
    ship.sanity = p.sanity;
    ship.pressure = p.pressure;
    ship.title = p.title;
    ship.pennant = p.pennant;
    ship.look = lookOf(p); // her colours (docs/12 P10 #12)
    ship.cos = cosWire(this, s.accountId); // docs/32 §12: what she wears
    ship.hull = p.hull < 0 ? ship.stats.hullMax : Math.max(1, Math.min(p.hull, ship.stats.hullMax));
    ship.sails = p.sails < 0 ? ship.stats.sailHpMax : Math.min(p.sails, ship.stats.sailHpMax);
    ship.rudderHp = p.rudderHp;
    ship.gunsDisabled = { ...p.gunsDisabled };
    ship.curse = p.curse;
    ship.wantedCache = wantedLevel(p.infamy);
    ship.region = regionAt(this.world, x, y);
    this.ships.set(ship.id, ship);
    this.grid.upsert(ship.id, x, y);
    s.ship = ship;
    if (p.docked) {
      const port = this.portById(p.docked);
      if (port) {
        ship.docked = port.id;
        ship.state.x = port.x;
        ship.state.y = port.y;
        recordIntel(this, s, port);
      } else p.docked = null;
    } else {
      ship.protectedUntil = this.now + 15;
    }
  }

  private sendInit(s: PlayerSession): void {
    const away = awayReturn(this, s, crewAwayOnLogin(this, s)); // back after a long time ashore (docs/16 #30); her crew's reckoning (forum post 45)
    restReturn(this, s);
    commonCollect(this, s);
    worldGoalsCollect(this, s);
    guildGoalCollect(this, s);
    motdOnLogin(this, s);
    const ports: PortPublic[] = this.world.ports.map((p) => ({
      id: p.id, name: p.name, region: p.region, faction: p.faction, x: Math.round(p.x), y: Math.round(p.y), size: p.size,
      shipyardTier: p.shipyardTier, blackMarket: p.blackMarket, description: p.description, ...(p.raft ? { raft: true } : {}),
    }));
    s.knownEntities.clear();
    s.sentRows.clear();
    if(s.ship)s.ship.warnedBoarder=0;
    s.snapBase.reset(); // (the client starts its own anew at 'init')
    s.knownChunks.clear();
    this.lastSelf.delete(s); // the init carries the whole private state
    this.sendTo(s, {
      t: 'init', self: { ...toPrivateState(s, this.now, this.worldView(s)), boosts: boostsView(this, s) }, ports, currents: this.world.currents, whirlpools: this.world.whirlpools, discovered: [...s.discovered], time: this.now, entityId: s.ship!.id,
      sectors: sectorGrid(this.world).map((x) => (x.pocket ? { l: x.level, p: x.pocket } : { l: x.level })), // the squares of the sea (docs/16 P2)
    });
    // Islands the captain has charted are sent up front so the world map is complete.
    this.sendIslands(s, [...s.discovered]);
    recallLookouts(this, s); // the waters her lookouts charted (docs/16 #24)
    fogInit(this, s); // her fog of war and her scouts (owner, 2026-10-17)
    if (s.ship && !s.ship.docked) sendIsles(this, s, true);
    this.streamChunks(s);
    if (s.ship && !s.ship.docked) this.sendFronts(s);
    s.lastRegion = '';
    if (s.ship?.docked) this.pushPort(s);
    if (s.pendingBoarding) this.sendTo(s, { t: 'boarding', result: s.pendingBoarding.result });
    sendEvents(this, s);
    pushTasks(this, s);
    onboardingSeen(this, s);
    this.sendTo(s, { t: 'onboarding', view: onboardingView(s.profile!) });
    applyPantheon(this, s);
    ensureLegendary(this, s);
    if (s.profile) warrantSeen(s.profile); // the ⚓9–10 ships held on the day the warrants came stay hers
    warrantRefundEarly(this, s); // a fortune handed in before its experience was earned, given back
    sendSites(this, s);
    pushParty(this, s);
    friendsPresence(this, s, true);
    pushFriends(this, s);
    mailOnLogin(this, s);
    chatOnLogin(this, s); // docs/28: the chat's history, private words kept while she was away
    this.sendTo(s, { t: 'holdings', ...holdingsFor(this, s) });
    sendRenown(this, s, true);
    sendWorldGoals(this, s); // the sea's goals of the week (docs/16 #32)
    sendBalance(this, s); // her account's doubloons (the premium shop)
    sendGift(this, s); // her daily login calendar (owner, 2026-10-16): first, the offers' carousel waits for it
    sendGuide(this, s); // «Лоцманская книга»: what she has read, the tips she has seen (2026-11-02)
    passOnLogin(this, s); // «Сезонная карта» (owner, 2026-10-30): a season gone closed, last season's rewards that waited
    sendPromo(this, s); // her personal offers and the entry carousel (owner, 2026-10-15)
    // docs/32 §12: her wardrobe read afresh (another zone may have changed it), her ship dressed, the view sent
    forgetCos(this, s.accountId);
    dressShip(this, s);
    sendCos(this, s);
    noticesAboard(this, s); // her Telegram notices' switches; «давно не заходили» may come again
    adviceOnLogin(this, s); // the advice mailer's letter, if a hint is due (owner, 2026-10-28)
    if (away) this.sendTo(s, { t: 'away', view: away });
    // Back at the helm in the middle of a fight (a reload, a dropped line): the fight as it stands, or it went on unseen.
    // (one battle at a time, inbattle.ts: a live boarding's view is never laid over by a fight ashore's reckoning)
    if (s.ship && (s.ship.boarding || s.ship.boardAlly !== null)) resendBoarding(this, s.ship);
    else resendLandFight(this, s);
    voyageResend(this, s); // back aboard mid-passage: its line and its pill (passage.ts)
  }

  private onDisconnect(s: PlayerSession): void {
    this.sessions.delete(s);
    if (!s.authed || this.byAccount.get(s.accountId) !== s) return;
    s.disconnectedAt = this.now;
    // Rest ashore begins (docs/11 P6): full in port, a quarter at sea.
    if (s.profile) {
      s.profile.ashoreAt = this.wallNow();
      awayMark(this, s); // what happens while she is away is told when she is back (docs/16 #30)
      noticesAway(this, s); // the Telegram notices know she is away from now (owner, 2026-10-16)
      s.profile.ashoreInPort = !!s.ship?.docked;
    }
    const barter = this.social.barters.get(s.accountId);
    if (barter) cancelBarter(this, barter, `${s.name} has gone`);
    // Ships at sea linger (anti combat-logging; forum 45: two minutes, her last order on — exit.ts); docked ships, and a
    // ship whose captain left by «Выход», leave at once.
    s.lingerUntil = s.ship && !s.ship.docked && s.ship.alive && !s.leaving ? this.now + LOGOUT_TIMER_SEC : this.now;
    s.exitAt = 0;
    // (the helmsman's course, «Атаковать» and her gun crews go on — Game.helmSessions; by her own hand, her course held
    // with the sails as they were)
    if (s.ship) s.ship.input = { rudder: 0, sailTarget: s.ship.input.sailTarget };
    this.saveSession(s);
    if (s.lingerUntil <= this.now) this.retireSession(s);
  }

  /** She leaves the sea now (forum 45, exit.ts: «Выход» in port, or its safe half-minute at sea run out): her screen told
   *  («Вы вышли»), her ship out of the world at once — no lingering — and her line closed with no reconnect (4003). */
  leaveWorld(s: PlayerSession): void {
    if (s.leaving || !this.sessions.has(s)) return;
    this.sendTo(s, { t: 'exit', until: 0, done: true });
    s.leaving = true;
    s.exitAt = 0;
    s.conn.onClose = () => {};
    this.onDisconnect(s);
    s.conn.close(4003, 'exit');
  }

  /** The captains at their helms: those aboard and those whose ship lingers at sea after a dropped line (forum 45: her
   *  helmsman's course, «Атаковать» and her gun crews go on for her). */
  *helmSessions(): Iterable<PlayerSession> {
    yield* this.sessions;
    for (const s of this.byAccount.values()) if (s.disconnectedAt !== null && !this.sessions.has(s)) yield s;
  }

  private retireSession(s: PlayerSession): void {
    this.shared?.leave(s.accountId, s.name);
    socialRetire(this, s);
    friendsPresence(this, s, false);
    if (s.profile) anchorFleet(this, s);
    hiresAway(this, s); // her hired guards go back to their courses; the profile keeps the contracts (seahire.ts)
    finishVoyage(this, s.ship); // mid-passage: put at its end before she is saved (passage.ts)
    this.saveSession(s);
    for (const c of caravansOf(this, s.accountId)) this.removeShip(c.id);
    if (s.ship) {
      losePrizes(this, s.ship);
      this.removeShip(s.ship.id);
    }
    if (this.byAccount.get(s.accountId) === s) this.byAccount.delete(s.accountId);
  }

  // ================================================================= docking

  private tryDock(s: PlayerSession, bribing = false, smuggling = false): string | null {
    const ship = s.ship!;
    const p = s.profile!;
    if (ship.docked) return 'Already in port';
    if (!ship.alive) return 'Not now';
    if (ship.boarding || ship.grappled) return 'Not in the middle of a boarding';
    // her boarding's spoils wait for her answer: their card again, and why (QA 2026-10-22)
    if (s.pendingBoarding) {
      this.sendTo(s, { t: 'boarding', result: s.pendingBoarding.result });
      return SPOILS_FIRST;
    }
    // a fight ashore over, its reckoning still up: put away by the dock itself (it held her «in battle» for 45 s)
    if (landFighting(this, s) && !landFightOn(this, s)) closeFight(this, s);
    if (inBattle(this, ship)) return SELF_IN_BATTLE_WHY; // her party fights ashore, or her group's boarding holds her (owner, 2026-10-22)
    const port = this.nearestPort(ship.state.x, ship.state.y);
    // (forum 34: a harbour that will not take her skulls says so first — under fire or not, she must go elsewhere)
    if (port && dist(port.x, port.y, ship.state.x, ship.state.y) <= PORT_DOCK_RADIUS) {
      const pre = canDock(p, port.faction);
      // «Услуга контрабандиста» (forum post 92): a quay shut for her patent or her standing offers the smuggler's boat
      if (!pre.ok && !dockOverride(ship, p, port, bribing)) {
        const why = smuggleGate(this, s, port, pre.smuggle, pre.reason!, smuggling);
        if (why) return why;
      }
    } else if (smuggling) return SMUGGLE_SAY.far;
    if (ship.underFire(this.now)) return 'The harbour chain stays up while you are in a fight';
    // Only from the harbour's approach (owner, 2026-10-22: her hull within REACH_DOCK of its anchorage or its quays —
    // shared/src/world/dock.ts); a cable or a mile off, the helmsman takes her in and she puts in there (approach.ts).
    const isl = port ? this.world.islands[port.islandId] : undefined;
    const quay = isl ? { x: isl.x, y: isl.y, r: isl.radius, poly: isl.poly } : null;
    if (!port || dist(port.x, port.y, ship.state.x, ship.state.y) > PORT_DOCK_RADIUS) return 'No harbour close enough';
    if (!dockWithin(hullOf(ship), port, quay, REACH_SLACK)) {
      return approach(this, s, { x: port.x, y: port.y, reach: REACH_DOCK, r: LANDING_R, near: () => !!s.ship && dockWithin(hullOf(s.ship), port, quay, -4), slow: DOCK_SLOW - 0.5 }, 'Come into the harbour first: up to its quays.');
    }
    if (ship.state.speed > DOCK_SLOW) return 'Take in sail before entering harbour';
    const ok = canDock(p, port.faction);
    const override = ok.ok ? null : dockOverride(ship, p, port, bribing) ?? (ok.smuggle && smugglePass(this, p, port.id) ? 'smuggler' : null);
    if (!ok.ok && !override) return ok.reason!;
    const lawful = FACTIONS[port.faction].lawful;
    // A bribe instead of a search (and, with Greased Palms, instead of the harbour master's refusal).
    if (bribing && lawful && (contrabandValue(ship) > 0 || override === 'bribe')) {
      const cost = bribeCost(ship);
      if (p.gold < cost) return lackMore(`The customs officer wants ${cost} silver`, cost, p.gold);
      p.gold -= cost;
      this.db.ledger(s.accountId, 'bribe', -cost, port.id);
      this.toastShip(ship, `${cost} silver changes hands. The customs officer admires the sky.`, 'info');
    } else if (lawful && override !== 'smuggler') {
      const carried = Object.keys(ship.cargo).some((g) => GOODS[g as GoodId].contraband && (ship.cargo[g as GoodId] ?? 0) > 0);
      const seized = customsSearch(this, s, port);
      if (carried && !seized.length) questEvent(this, s, { k: 'customs' });
      if (seized.length) this.toastShip(ship, `Customs seized ${seized.join(', ')}.`, 'bad');
      // A deep pastor aboard offends Crown customs.
      if (port.faction === 'crown' && ship.hasFlag('deep_pastor')) {
        changeRep(s.profile!, 'crown', -10);
        this.toastShip(ship, 'The Crown inspector sees your deep pastor and makes a note of it (−10 Crown standing).', 'bad');
      }
    }
    if (override === 'smuggler' && !smuggling) this.toastShip(ship, SMUGGLE_SAY.again, 'info');
    if (override === 'broker') {
      p.smuggle.brokerPassUsed = true;
      this.toastShip(ship, "The Brokers' forged licence passes. Once.", 'info');
    }
    this.dockShip(s, port);
    return null;
  }

  private dockShip(s: PlayerSession, port: Port): void {
    const ship = s.ship!;
    const p = s.profile!;
    onDockDeeds(this, s);
    endStreak(this, s, 'port'); // making port ends a streak (docs/16 #4)
    syncKeel(this, s);
    ship.voyageStart = 0;
    p.explore.hoardAboard = false;
    sellPrizes(this, s, port);
    onDockCrew(this, s, port);
    anchorFleet(this, s);
    // (the squadron's repair is no longer silent on making port: it goes with her own ship's at the yard, its price shown
    // — forum 2026-10-30, ports.ts shipyardRepair)
    lashInPort(this, s);
    onArrival(this, p, port);
    this.tavernWhispers(s);
    onDockEvents(this, s, port);
    musterInPort(this, s); // a premium hull's own creatures come back to her (docs/02 §1.A.9)
    ship.docked = port.id;
    ship.state.speed = 0;
    ship.state.sail = 0;
    ship.repairing = false;
    // Harbour pumps and caulkers see to the water and the leaks.
    ship.water = 0;
    ship.leaks = 0;
    ship.input = { rudder: 0, sailTarget: 0 };
    p.lastPort = port.id;
    p.docked = port.id;
    // Arriving is the end of a voyage: the policy expires.
    if (p.policy && ship.alive) {
      p.policy = null;
      p.insured = false;
    }
    recordIntel(this, s, port);
    hearOfPorts(this, s, port); // the quay's talk of the ports near (docs/16 #11)
    this.checkDeliveries(s, port);
    settleRuns(this, s, port); // the merchants' runs bound here (docs/16 #12)
    claimAuction(this, s); // pieces the auction house holds for her (docs/16 #13)
    settleForwards(this, s, port);
    settleOrders(this, s, port);
    collectDebt(this, s, port);
    const visitedKey = `visited:${port.id}`;
    if (!p.regionsSeen.includes(visitedKey)) {
      p.regionsSeen.push(visitedKey);
      this.grantXp(s, pointsXp(p.level, 60 + port.size * 40), `First visit to ${port.name}`);
      logNote(this, s, 'port', [port.name]); // the captain's log (docs/16 #20)
    }
    questEvent(this, s, { k: 'dock', port });
    petsOnDock(this, s, port); // the monkey works the quay (docs/12 P10 #3)
    fatesOnDock(this, s, port); // a letter home, rum for the lads, an evening with a love (docs/12 P10 #11)
    serviceOnDock(this, s, port); // a letter of marque: the day's pay, an order's goods handed over (docs/12 P10 #15)
    sendRegatta(this, s); // the next regatta, on the harbour's board (docs/12 P10 #5)
    sendOmen(this, s); // the day's omen, told in the tavern (docs/12 P10 #9)
    this.pushPort(s);
    this.pushSelf(s, true);
    this.saveSession(s);
  }

  /** Her island's screen opened (owner, 2026-10-16: «переходя на остров корабль должен останавливаться»): the sails come
   *  down and she lies still — the helmsman's course, a goal's run, an order waiting for arrival and «Атаковать» are
   *  dropped. In port, or while the mutineers or a boarding hold her, nothing changes. */
  halt(s: PlayerSession): void {
    const ship = s.ship;
    if (!ship || !ship.alive || ship.docked || ship.boarding || s.pendingBoarding || s.profile?.company.mutiny) return;
    cancelApproach(this, s);
    cancelRoute(this, s);
    stopPursuit(this, s, 'manual');
    stopAutosail(this, s, 'manual');
    s.sailHold = null;
    s.lastSail = 0;
    ship.input = { rudder: 0, sailTarget: 0 };
    ship.state.sail = 0;
    ship.state.speed = 0;
    ship.state.rudder = 0;
  }

  undock(s: PlayerSession): string | null {
    const ship = s.ship!;
    if (!ship.docked) return 'Not in port';
    const refitting = refitHolds(this, s.profile!);
    if (refitting) return refitting;
    const port = this.portById(ship.docked)!;
    // Nothing is bought on the way out by itself (owner, 2026-10-09: «не прям автодокупку…»): the window before sailing
    // (client/src/ui/depart.ts) says what is short — the carpenters' planks and sailcloth among it — and she buys it.
    const is = this.world.islands[port.islandId];
    // Leave harbour on the best point of sail within 90° of straight out to sea.
    const out = Math.atan2(port.x - is.x, -(port.y - is.y));
    const wind = windAt(this.world.seed, this.now, port.x, port.y, WEATHER_WIND[this.weatherAt(port.x, port.y)]);
    let away = out, bestEff = -1;
    for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
      const h = out + off;
      const eff = polarEfficiency(ship.stats.rig, relWindDeg(h, wind), ship.stats.noGoDeg) - Math.abs(off) * 0.08;
      if (eff > bestEff) {
        bestEff = eff;
        away = h;
      }
    }
    if (ship.docked) s.profile!.trade.lastDeparture = ship.docked;
    ship.docked = null;
    ship.voyageStart = this.now;
    delete ship.talentReady.wear;
    // Forum 221. The admiral cannot chase down a fleeing patrol. Only the
    // active campaign inspection gets a Crown search on departure.
    if (s.profile!.quests.active.some(q => QUESTS_BY_ID[q.id]?.kind === 'campaign' && QUESTS_BY_ID[q.id]?.steps[q.step]?.type === 'customs') &&
        Object.keys(ship.cargo).some(g => GOODS[g as GoodId].contraband && (ship.cargo[g as GoodId] ?? 0) > 0)) {
      const crown = this.world.ports.find(p => p.faction === 'crown');
      if (crown) {
        const seized = customsSearch(this, s, crown);
        if (seized.length) this.toastShip(ship, `Customs seized ${seized.join(', ')}.`, 'bad');
        else {
          this.toastShip(ship, 'Патруль Короны проверил трюм. Досмотр пройден.', 'good');
          questEvent(this, s, { k: 'customs' });
        }
      }
    }
    springAmbush(this, s);
    // Fair Share: a paid crew sails cheerful.
    ship.morale = Math.min(100, ship.morale + 5 * ship.rank('cmd_fair_share'));
    if (ship.hasFlag('tattoo_heart')) ship.morale = Math.min(100, ship.morale + 10); // the Heart tattoo (docs/12 P9)
    if (!catAboard(s.profile)) omenBroken(this, s, 'no_cat'); // the black cat's omen (docs/12 P10 #9)
    s.profile!.docked = null;
    const v = headingVec(away);
    // Out past the harbour's mouth, her head to the sea and some way on (owner, 2026-10-16: «отплытие по кнопкам»): the
    // farthest of these the water between is clear to, so she clears the quays and is not taken for one coming in.
    const x0 = port.x + v.x * UNDOCK_NEAR, y0 = port.y + v.y * UNDOCK_NEAR;
    const off = UNDOCK_OUT.find((d) => lineFree(this.world, x0, y0, port.x + v.x * d, port.y + v.y * d)) ?? UNDOCK_NEAR;
    ship.state = { x: port.x + v.x * off, y: port.y + v.y * off, heading: away, speed: off > UNDOCK_NEAR ? 4 : 3, sail: 0.5, rudder: 0 };
    ship.input = { rudder: 0, sailTarget: 0.5 };
    ship.protectedUntil = this.now + 20;
    bubbleOnUndock(this, s);
    coloursOnUndock(this, s); // she sailed before her new colours went up (docs/24 D2)
    berthCallOff(this, s); // …and before the ship she sent for came (forum 40)
    onUndockEvents(this, s, port);
    this.grid.upsert(ship.id, ship.state.x, ship.state.y);
    launchFleet(this, s);
    // Forum 140: a full locker said at the harbour mouth (what she finds goes to her letters till there is room).
    if (s.profile!.stash.length >= STASH_SIZE) this.sendTo(s, { t: 'toast', msg: 'Your locker is full: what you find at sea will wait in your letters.', kind: 'info' });
    this.sendTo(s, { t: 'port', view: null });
    this.pushSelf(s, true);
    return null;
  }

  pushPort(s: PlayerSession): void {
    const ship = s.ship;
    if (!ship || !ship.docked) return;
    const port = this.portById(ship.docked);
    if (port) this.sendTo(s, { t: 'port', view: buildPortView(this, s, port) });
  }

  /** A field of the private state counts as changed only by what a screen can show (docs/33 §Сеть: the odometer — shown
   *  in whole km — and the company's mods drifting in the sixth decimal sent `stats` and `effects` every second). */
  pushSelf(s: PlayerSession, force = false): void {
    if (!s.profile) return;
    const state = toPrivateState(s, this.now, this.worldView(s));
    if(s.ship){
      state.closingBoarder=s.ship.warnedBoarder??0;
      state.notesAtSea={misses:s.ship.failedActions.slice(),spirits:s.ship.spirits.slice()};
      const boat=s.ship, p=boat.sailParams(isNight(this.now),this.now),wind=this.windFor(boat);
      const full={...boat.state,sail:1};
      const speed=(override:Partial<typeof p>)=>targetSpeed(full,{...p,...override},wind)*1.943844;
      const v=speed({}),round=(n:number)=>Math.round(n*10)/10;
      state.sailReport={angle:Math.round(relWindDeg(boat.state.heading,wind)),wind:round(wind.strength),full:round(v),
        sails:round(v-speed({sailHealth:1})),load:round(v-speed({loadFactor:1})),talents:round(v-speed({talent:undefined})),
        hull:boat.hull<boat.stats.hullMax*.3&&!boat.stats.flags.has('regatta_equal')?round(v-v/.85):0};
    }
    state.boosts = boostsView(this, s); // forum 45: the effects' row by her portrait
    state.spot = spotOf(this, s); // owner, 2026-11-02: the work at a spot's countdown (spotwork.ts)
    state.boats = boatsView(this, s); // owner, 2026-11-02: «Шлюпы с острова» under way (isleboats.ts)
    state.rescue = rescueView(this, s); // forum post 93: the rescued aboard (rescue.ts)
    state.advice = captainAdvice(this, s);
    state.isleFirst = isleFirstView(this, s);
    state.noHire = !!s.ship && noHire(s, state.advice?.best); // owner, 2026-10-29: no hint drives her to hire
    const prev = this.lastSelf.get(s);
    const fields = new Map<string, string>();
    for (const [k, v] of Object.entries(state)) fields.set(k, JSON.stringify(k === 'stats' ? { ...(v as PrivateState['stats']), distance: Math.floor((v as PrivateState['stats']).distance / 1000) } : v, selfKey) ?? 'null');
    this.lastSelf.set(s, fields);
    if (!prev) return this.sendTo(s, { t: 'self', self: state });
    // Only the fields that changed (a forced push always goes out, to let the screens refresh).
    const patch: Partial<PrivateState> = {};
    let n = 0;
    for (const [k, j] of fields) if (prev.get(k) !== j) {
      (patch as Record<string, unknown>)[k] = (state as unknown as Record<string, unknown>)[k];
      n++;
    }
    if (n || force) this.sendTo(s, { t: 'self_patch', patch });
  }

  // ================================================================= snapshots (interest management)

  /** A ship's snapshot row and its delta key, as every viewer sees it (the hostile bit is added per viewer). */
  private snapRow(o: ShipEntity, frame: { rows: Map<number, { row: ShipRow; key: string }>; tethered: Set<number> }): { row: ShipRow; key: string } {
    let r = frame.rows.get(o.id);
    if (r) return r;
    const row: ShipRow = [
      o.id, Math.round(o.state.x * 10) / 10, Math.round(o.state.y * 10) / 10, Math.round(o.state.heading * 1000) / 1000,
      Math.round(o.state.speed * 10) / 10, Math.round(o.state.sail * 100) / 100,
      Math.round((o.hull / o.stats.hullMax) * 1000) / 1000, Math.round((o.sails / o.stats.sailHpMax) * 100) / 100,
      o.flagsFor(null, false, this.now) | (frame.tethered.has(o.id) ? SF.TETHERED : 0) | (o.isPlayer ? pvpFlags(this, o) | (voyaging(o) ? SF.VOYAGE : untouchable(this, o) ? SF.IN_BATTLE : 0) : 0), Math.round((o.crew / Math.max(1, o.stats.crewMax)) * 100) / 100,
    ];
    r = { row, key: `${row[1]},${row[2]},${row[3]},${row[4]},${row[5]},${row[6]},${row[7]},${row[8]},${row[9]}` };
    frame.rows.set(o.id, r);
    return r;
  }

  private sendSnapshots(): void {
    // Events are serialised once as they are flushed and kept for one snapshot period, so each captain gets
    // every event exactly once whichever tick serves them. Far off, a volley keeps only three (cosmetic) balls.
    const fresh = this.events;
    this.events = [];
    this.recentEvents.push({
      tick: this.tick,
      list: fresh.map((e) => {
        const json = JSON.stringify(e.ev);
        const far = e.ev.k === 'volley' && e.ev.balls.length > 3 ? JSON.stringify({ ...e.ev, balls: [0, Math.floor(e.ev.balls.length / 2), e.ev.balls.length - 1].map((j) => (e.ev as { balls: unknown[] }).balls[j]) }) : json;
        return { x: e.x, y: e.y, json, far };
      }),
    });
    while (this.recentEvents.length && this.recentEvents[0].tick <= this.tick - SNAP_CROWD_EVERY) this.recentEvents.shift();
    // Rows are built once per ship per snapshot, not once per viewer.
    const tethered = new Set<number>();
    for (const o of this.ships.values()) if (o.tether) {
      tethered.add(o.id);
      tethered.add(o.tether.target);
    } else if (o.grapple) tethered.add(o.id); // (the grapples' lines are drawn as a cable is)
    const frame = { rows: new Map<number, { row: ShipRow; key: string }>(), tethered };
    const vis = new Map<number, { r: number; fog: boolean }>();
    const visible = (o: ShipEntity, fogSense: boolean) => {
      let v = vis.get(o.id);
      if (v === undefined) vis.set(o.id, (v = visibleRangeBase(this, o)));
      return Math.max(125, fogSense && v.fog ? v.r * 1.5 : v.r);
    };
    for (const s of this.sessions) {
      if (!s.authed || !s.ship || s.disconnectedAt !== null) continue;
      if ((s.accountId + this.tick) % s.snapEvery !== 0) continue;
      const me = s.ship;
      s.conn.cork?.();
      const cx = me.state.x, cy = me.state.y;
      const crowsNest = me.hasEffect('crows_nest'), fogSense = me.hasFlag('fog_sense');
      const ships: ShipRow[] = [];
      const snapNo = s.snapCount++;
      const infos: EntityInfo[] = [];
      const seen = new Set<number>();
      // Candidates in range, nearest first: rank as well as distance sets how often each is sent.
      const cand: { o: ShipEntity; d: number }[] = [];
      this.grid.query(cx, cy, INTEREST_RADIUS, (id) => {
        const o = this.ships.get(id);
        if (!o) return;
        const d = dist(o.state.x, o.state.y, cx, cy);
        if (d > INTEREST_RADIUS) return;
        if (o.id !== me.id) {
          if (o.docked) return;
          const lookout = crowsNest && d <= me.stats.detection; // Crow's Nest sees through it all
          if (!lookout && d > 125 && o.hasFlag('hidden') && o.ownerId !== me.id && !sameGroup(this, o, me)) return;
          // Seen from afar only by her signature (the fog-sense of the observer stretches it in fog).
          if (!lookout && o.isPlayer && d > 125 && d > visible(o, fogSense) && !sameGroup(this, o, me)) return;
        }
        const brain = this.npcs.get(o.id);
        if (brain && !brain.active) return;
        seen.add(o.id);
        if (!s.knownEntities.has(o.id)) {
          s.knownEntities.add(o.id);
          infos.push(o.info());
        }
        if (o.id !== me.id) cand.push({ o, d });
      });
      // In a crowd: the distance of the 40th and 100th nearest (selection, not a full sort).
      // A captain in a crowd gets 5 Hz instead of 10: the client draws further in the past to keep it smooth.
      s.snapEvery = cand.length > SNAP_CROWD ? SNAP_CROWD_EVERY : SNAPSHOT_EVERY_TICKS;
      const dists = cand.length > SNAP_RANK_NEAR ? cand.map((c) => c.d) : null;
      const nearCut = dists ? kthSmallest(dists, SNAP_RANK_NEAR) : Infinity;
      const midCut = dists && cand.length > SNAP_RANK_MID ? kthSmallest(dists, SNAP_RANK_MID) : Infinity;
      for (const { o, d } of cand) {
        // Distance priority: close ships every snapshot, the middle distance every second, the far every fourth —
        // and in a crowd only the nearest few dozen at full rate.
        const byDist = d < SNAP_NEAR ? 1 : d < SNAP_MID ? 2 : 4;
        const byRank = d < nearCut ? 1 : d < midCut ? 2 : 4;
        const period = Math.max(byDist, byRank);
        const last = s.sentRows.get(o.id);
        if (last && snapNo % period !== 0) continue;
        // (her row and the hostile bit only for a ship this snapshot carries: docs/19 D6)
        const base = this.snapRow(o, frame);
        const hostile = this.isHostile(o, me);
        // Delta: an unchanged row is not sent again (but refreshed every 2 s to keep interpolation fed).
        // (the record kept and updated in place, the shared row sent as it is unless hostile: load test, docs/33)
        if (last && last.key === base.key && last.h === hostile && this.now - last.t < 2) continue;
        if (last) {
          last.key = base.key;
          last.h = hostile;
          last.t = this.now;
        } else s.sentRows.set(o.id, { key: base.key, h: hostile, t: this.now });
        if (hostile) {
          const row = base.row.slice() as ShipRow;
          row[8] = row[8] | SF.HOSTILE;
          ships.push(row);
        } else ships.push(base.row);
      }
      const loot: LootRow[] = [];
      for (const l of this.loot.values()) {
        if (dist(l.x, l.y, cx, cy) > INTEREST_RADIUS) continue;
        if (l.ownerOnly !== undefined && l.ownerOnly !== s.accountId) continue;
        seen.add(l.id);
        if (!s.knownEntities.has(l.id)) {
          s.knownEntities.add(l.id);
          infos.push({ id: l.id, kind: 'loot', value: cargoValue(l.cargo) + l.gold });
        }
        // Loot does not move: sent when first seen, refreshed every 5 s.
        const lk = `${Math.round(l.x)},${Math.round(l.y)}`;
        const ll = s.sentRows.get(l.id);
        if (ll && ll.key === lk && this.now - ll.t < 5) continue;
        s.sentRows.set(l.id, { key: lk, t: this.now });
        loot.push([l.id, Math.round(l.x), Math.round(l.y)]);
      }
      const gone: number[] = [];
      for (const id of s.knownEntities) if (!seen.has(id)) gone.push(id);
      for (const id of gone) {
        s.knownEntities.delete(id);
        s.sentRows.delete(id);
        s.snapBase.ships.delete(id);
      }
      if (infos.length) this.sendTo(s, { t: 'info', list: infos });
      if (gone.length) this.sendTo(s, { t: 'gone', ids: gone });

      const wind = this.windFor(me);
      const weather = this.weatherOf(me);
      const threat=cand.find(({o})=>o.closingBoard?.target===me.id&&o.closingBoard.until>this.now&&o.alive&&!o.boarding&&this.isHostile(o,me));
      const closingBoarder=threat?.o.id??0;
      if((me.warnedBoarder??0)!==closingBoarder){
        me.warnedBoarder=closingBoarder;
        this.sendTo(s,{t:'self_patch',patch:{closingBoarder}});
      }
      const you: SelfRow = {
        x: me.state.x, y: me.state.y, h: me.state.heading, spd: me.state.speed, sail: me.state.sail, rud: me.state.rudder, sailT: me.input.sailTarget,
        hull: Math.round(me.hull), hullMax: me.stats.hullMax, sails: Math.round(me.sails), sailsMax: me.stats.sailHpMax, rudderHp: Math.round(me.rudderHp * 100) / 100,
        crew: me.crew, crewMax: me.stats.crewMax, morale: Math.round(me.morale),
        reload: {
          port: me.reload.port <= 0 ? 1 : 1 - me.reload.port / Math.max(0.1, reloadEstimate(me, 'port')),
          starboard: me.reload.starboard <= 0 ? 1 : 1 - me.reload.starboard / Math.max(0.1, reloadEstimate(me, 'starboard')),
          bow: me.cls.bowChasers ? 1 - me.chaserReload.bow / (CHASER_RELOAD * seaReload(me)) : 0,
          stern: me.cls.sternChasers ? 1 - me.chaserReload.stern / (CHASER_RELOAD * seaReload(me)) : 0,
          mount: me.loadout.mount ? 1 - me.mountReload / mountReloadTime(me) : 0,
        },
        ammoSel: me.ammoSel, ammo: me.ammo as AmmoStock, flags: me.flagsFor(me.id, false, this.now) | (frame.tethered.has(me.id) ? SF.TETHERED : 0) | pvpFlags(this, me) | (voyaging(me) ? SF.VOYAGE : untouchable(this, me) ? SF.IN_BATTLE : 0), combat: me.inCombat(this.now), underFire: me.underFire(this.now),
        water: Math.min(1, me.water / floodCapacity(me)), leaks: me.leaks, station: me.station,
        resolve: me.resolve, dread: me.dread, sanity: me.sanity,
      };
      this.sendSnap(s, {
        t: 'snap', tick: this.tick, time: Math.round(this.now * 100) / 100, ack: me.lastInputSeq, you, ships, loot, ...(this.timeScale !== 1 ? { k: this.timeScale } : {}),
        wind: [Math.round(wind.dir * 1000) / 1000, Math.round(wind.strength * 100) / 100], weather, region: me.region, fog: Math.round(WEATHER_FOG[weather] * (0.5 + 0.5 * this.sightFactor(me)) * 100) / 100,
      });
      const mine: string[] = [];
      for (const r of this.recentEvents) {
        if (r.tick <= s.lastEvTick) continue;
        for (const e of r.list) {
          const d = dist(e.x, e.y, cx, cy);
          if (d < INTEREST_RADIUS + 400) mine.push(d < SNAP_MID ? e.json : e.far);
        }
      }
      s.lastEvTick = this.tick;
      if (mine.length) this.sendText(s, `{"t":"ev","list":[${mine.join(',')}]}`);
      s.conn.uncork?.();
    }
  }

  // ================================================================= persistence

  saveSession(s: PlayerSession): void {
    if (!s.profile || !s.authed) return;
    fogFlush(this, s); // her fog's newest squares in the profile
    const p = s.profile;
    const ship = s.ship;
    if (ship) {
      p.cargo = ship.cargo;
      p.ammo = ship.ammo;
      p.ammoSel = ship.ammoSel;
      p.crew = ship.crew;
      p.army = ship.army.map((x) => ({ ...x })); // (a gift's mark and a split part's tag kept: owner, 2026-10-28)
      p.morale = ship.morale;
      p.sanity = Math.round(ship.sanity * 10) / 10;
      p.pressure = Math.round(ship.pressure * 10) / 10;
      p.hull = ship.hull;
      p.sails = ship.sails;
      p.rudderHp = ship.rudderHp;
      p.gunsDisabled = { ...ship.gunsDisabled };
      p.curse = ship.curse;
      p.loadout = ship.loadout;
      p.docked = ship.docked;
    }
    if (hiresOf(this, s.accountId).length) keepHires(this, s); // her hired guards' seconds left (seahire.ts)
    const x = ship?.state.x ?? 0, y = ship?.state.y ?? 0, h = ship?.state.heading ?? 0;
    this.db.saveCaptain(s.accountId, p, x, y, h);
    s.lastSave = this.now;
  }

  saveAll(): void {
    chatSave(this); // docs/28: the chat's channels (the shutdown's save among them)
    this.guilds.save(this); // the guilds' changes since their last half-minute write (a guild founded just before a restart)
    this.db.transaction(() => {
      for (const s of this.byAccount.values()) this.saveSession(s);
      const markets = serializeMarkets(this.markets);
      const sites = Object.fromEntries(this.sites.map((x) => [x.id, { stock: x.stock, holder: x.holder, holderName: x.holderName, until: x.until }]));
      if (!this.zone) {
        this.db.setKv('world', { time: this.now, markets });
        if (this.wallSkew) this.db.setKv('wall_skew', this.wallSkew);
        this.db.setKv('orders', this.orders);
        this.db.setKv('econ', { history: this.econHistory, rewardMul: this.econRewardMul });
        this.db.setKv('sites', sites);
        return;
      }
      // A zone writes only its own ports and sites into the shared records, keeping the other zones' entries.
      const mine = new Set(this.zonePorts().map((p) => p.id));
      const ownSite = (id: string) => this.zone!.regions.has(this.world.islands[Number(id.split(':')[0])]?.region);
      const world = this.db.getKv<{ time: number; markets: Record<string, unknown> }>('world') ?? { time: 0, markets: {} };
      for (const [id, m] of Object.entries(markets)) if (mine.has(id)) world.markets[id] = m;
      this.db.setKv('world', { time: Math.max(world.time, this.now), markets: world.markets });
      const orders = (this.db.getKv<BuyOrder[]>('orders') ?? []).filter((o) => !mine.has(o.portId));
      this.db.setKv('orders', [...orders, ...this.orders.filter((o) => mine.has(o.portId))]);
      const storedSites = this.db.getKv<Record<string, unknown>>('sites') ?? {};
      for (const [id, v] of Object.entries(sites)) if (ownSite(id)) storedSites[id] = v;
      this.db.setKv('sites', storedSites);
      if (this.zoneLead) this.db.setKv('econ', { history: this.econHistory, rewardMul: this.econRewardMul });
    });
  }

  // ================================================================= diagnostics

  stats(): Record<string, number> {
    let active = 0;
    for (const b of this.npcs.values()) if (b.active) active++;
    return { players: this.sessions.size, ships: this.ships.size, npcs: this.npcs.size, activeNpcs: active, projectiles: this.projectiles.length, loot: this.loot.size, time: Math.round(this.now), ...this.metrics.summary() };
  }
}

function reloadEstimate(ship: ShipEntity, side: 'port' | 'starboard'): number {
  return Math.max(ship.reload[side], ship.lastReloadTotal[side]);
}

/** The k-th smallest value (0-based: k = 40 gives the 41st), by quickselect. */
export function kthSmallest(a: number[], k: number): number {
  let lo = 0, hi = a.length - 1;
  while (lo < hi) {
    const pivot = a[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) {
        const t = a[i];
        a[i] = a[j];
        a[j] = t;
        i++;
        j--;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return a[k];
  }
  return a[k];
}

/** Back aboard after rest ashore (docs/11 P6): the pool grows by the hours away (full in port, a quarter at sea),
 *  and a captain with a pool worth telling of is told. */
function restReturn(game: Game, s: PlayerSession): void {
  const p = s.profile;
  if (!p || p.ashoreAt === undefined) return;
  const hours = (game.wallNow() - p.ashoreAt) / 3_600_000;
  const before = p.rested ?? 0;
  p.rested = restAfter(before, p.level, hours, !!p.ashoreInPort);
  delete p.ashoreAt;
  delete p.ashoreInPort;
  if (p.rested - before >= 1 && p.rested >= xpForLevel(p.level) * 0.02) game.sendTo(s, { t: 'toast', msg: `Rested ashore: the next ${Math.round(p.rested)} XP won in battle comes double.`, kind: 'xp' });
}
