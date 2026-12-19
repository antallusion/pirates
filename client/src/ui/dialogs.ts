// Boarding plunder, shipwreck, ship/cargo and help dialogs.

import { detailAttr } from './detailattr.ts'; // the detail card (owner, 2026-10-30)
import { mountFallen } from './waystation.ts'; // docs/35
import { bindCompanion, bottleCard, chestCard, companionCard, petsCard } from './companion.ts';
import { FIGUREHEADS, VARIANTS } from '../../../shared/src/data/shipbuild.ts';
import { GOODS, isStore } from '../../../shared/src/data/goods.ts';
import { ask, askHtml } from './confirm.ts';
import { holdFill, holdTotal } from '../../../shared/src/data/overload.ts'; // forum 2026-10-30: the overload, the jettison's hold after
import { placeName } from './maps.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { AMMO_IDS, AMMO, KEYED_AMMO, SHIP_CLASSES, GUNS, FLEET_LISTS } from '../../../shared/src/data/ships.ts';
import type { BoardingResult, ClientMsg, OnboardingView } from '../../../shared/src/protocol.ts';
import { TALENTS_BY_ID } from '../../../shared/src/data/talents.ts';
import { KEY_PORTS, REGIONS } from '../../../shared/src/world/regions.ts';
import { dict, lang, t } from '../i18n.ts';
import { EN, RU } from '../lang/ui/dialogs.ts';
import { serverText } from '../lang/server.ts';
import { keyLabel, settings } from '../settings.ts';
import type { Action } from '../settings.ts';
import { logbookHtml } from './onboarding.ts';
import { cargoVolume, gunCrewFactor, handsSpeedMul, tx } from '../../../shared/src/sim/shipstats.ts';
import type { Cargo } from '../../../shared/src/sim/shipstats.ts';
import type { ClientState } from '../state.ts';
import { assetUrl } from '../assets.ts';
import { dec1, dec2, esc, fmt, icon, m3, money, xpBadge } from './dom.ts';
import { bindColours, coloursCard } from './flags.ts'; // docs/24 C1, D1
import { trophyCard } from './surrender.ts';
import { giftLine } from './premium.ts'; // a premium hull's gift (docs/02 §1.A.9)
import { TREE, isResearched, researchParents, researchQuote } from '../../../shared/src/data/research.ts';
import { EN as REN, RU as RRU } from '../lang/ui/research.ts';
import { EN as CEN, RU as CRU } from '../lang/ui/colours.ts';
import { EN as OEN, RU as ORU } from '../lang/ui/outcome.ts';
import { outcomeNote } from '../../../shared/src/data/outcome.ts';
import { holdMix, holdMixText } from './holdmix.ts';
import { LA } from './adrift.ts'; // owner 2026-10-20: scuttling home

const LC = dict(CEN, CRU);
const LO = dict(OEN, ORU); // the two choices (owner, 2026-10-18)

const L = dict(EN, RU);
const RL = dict(REN, RRU); // the yard's tree of hulls (docs/20)

/** The ship screen's word on the tree of hulls (docs/20): her hull's experience, the free pool, and the hulls it leads
 *  to with how near each is; the whole tree one click away. */
function researchCard(state: ClientState): string {
  const self = state.self!;
  const r = self.research ?? { xp: {}, free: 0, done: [] };
  const cur = self.loadout.classId;
  const owned = [cur, ...self.berths.map((b) => b.classId)];
  const next = FLEET_LISTS.flatMap((l) => TREE[l]).filter((c) => researchParents(c).includes(cur) && !SHIP_CLASSES[c].premium);
  const rows = next.map((c) => {
    if (isResearched(r, c, owned)) return `<div class="rs-next"><b>${esc(SHIP_CLASSES[c].name)}</b><span class="good">${esc(RL('st.known'))}</span></div>`;
    const q = researchQuote(r, c, owned);
    const have = Math.min(q.cost, q.pool), pct = q.cost ? Math.round((have / q.cost) * 100) : 0;
    return `<div class="rs-next"><b>${esc(SHIP_CLASSES[c].name)}</b><span class="muted">${esc(RL('cost', { have: fmt(have), cost: fmt(q.cost) }))}</span><div class="rs-bar"><i style="width:${pct}%"></i></div></div>`;
  }).join('');
  return `<div class="card rs-ship"><h4 class="card-h">${icon('tab_board', '', 'ico-md')}${esc(RL('title'))}</h4>
    <p class="muted">${esc(RL('xp', { n: fmt(Math.floor(r.xp[cur] ?? 0)) }))} · ${esc(RL('free', { n: fmt(Math.floor(r.free)) }))}</p>
    ${rows}<button class="btn btn-small" data-research-open>${icon('tab_board', '', 'ico-sm')}${esc(RL('open'))}</button></div>`;
}

/** The key bound to an action, as it reads on screen. */
function kb(a: Action): string {
  const [first, second] = settings().keys[a];
  const k = first || second;
  return k === ' ' ? L('key.space') : keyLabel(k);
}

const talentName = (id: string) => TALENTS_BY_ID[id]?.name ?? id;
const portName = (id: string) => placeName(KEY_PORTS.find((p) => p.id === id)?.name ?? id);

/** A fate's words, whole and in a word: a narrow phone shows the word (styles.css; 640×360 had the fifth fate under the
 *  window's foot, the prize's line in five rows). */
const two = (long: string, short: string) => `<span class="ch-long">${esc(long)}</span><span class="ch-short">${esc(short)}</span>`;

/** A ship of the sea beaten (owner, 2026-10-18: «только два выбора»): one compact card — what she had, and the two
 *  choices with their numbers: (A) take all and sink her (her wreck at once, yours alone, with her timber), (B) take her
 *  crew and let her go (gone at once). The server does the rest (Game.npcOutcome). */
function renderOutcome(root: HTMLElement, r: BoardingResult, state: ClientState, send: (m: ClientMsg) => void, close: () => void): void {
  const o = r.outcome!;
  const goods = (Object.keys(r.cargo) as GoodId[]).filter((g) => (r.cargo[g] ?? 0) > 0);
  const units = goods.reduce((n, g) => n + (r.cargo[g] ?? 0), 0);
  const report = r.report ? [L(r.report.tac ? 'board.reportTac' : 'board.report', { rounds: r.report.rounds, won: r.report.won, lost: r.report.lost }), r.report.duel === 'won' ? L('board.duelWon') : ''].filter(Boolean).join(' · ') : '';
  const choice = (fate: 'sink' | 'release', cls: string, ico: string, title: string, short: string, sub: string) =>
    `<button class="btn choice out-choice ${cls}" data-fate="${fate}" title="${esc(title)}" aria-label="${esc(title)}">${icon(ico, '', 'choice-ico')}<span><b>${two(title, short)}</b><small>${esc(sub)}</small></span></button>`;
  root.innerHTML = `<div class="modal-head"><div><h2>${esc(L('board.title', { name: placeName(r.targetName) }))}</h2><div class="sub">${esc(L('board.sub', { cls: SHIP_CLASSES[r.targetClass].name, ours: r.crewLost, theirs: r.enemyCrewLost }))}${report ? ` · ${esc(report)}` : ''}</div>${r.struck ? `<div class="sub board-report">${esc(LC('board.struck'))}</div>` : ''}</div></div>
    <div class="modal-body out-body">
      <div class="out-hold">${goods.slice(0, 8).map((g) => `<span class="out-good"${detailAttr(`good:${g}`)} title="${esc(GOODS[g].name)}">${icon(`good_${g}`, '', 'ico-sm')}<b>${r.cargo[g]}</b></span>`).join('')}<span class="muted">${esc(units ? LO('out.hold', { n: units }) : LO('out.holdEmpty'))}</span><span class="out-good">${icon('coin', '', 'ico-sm')}<b>${fmt(r.gold)}</b></span>${AMMO_IDS.filter((a) => r.ammo[a] > 0).map((a) => `<span class="out-good" title="${esc(AMMO[a].name)}">${icon(`ammo_${a}`, '', 'ico-sm')}<b>${r.ammo[a]}</b></span>`).join('')}</div>
      ${r.joined?.length ? `<p class="good out-line">${esc(L('board.joined', { n: r.joined.reduce((a, x) => a + x.n, 0) }))}</p>` : ''}
      ${r.noQuarter ? `<p class="bad out-line">${esc(L('board.noQuarter', { talent: talentName('brd_no_quarter') }))}</p>` : `<p class="muted out-line out-text">${esc(LO('out.text'))}</p>`}
      ${!r.noQuarter && outcomeNote(o) ? `<p class="muted out-line">${esc(LO(outcomeNote(o) === 'noRoom' ? 'out.noRoom' : 'out.noMen'))}</p>` : ''}
      <div data-fallen-slot></div>
      <div class="out-choices${r.noQuarter ? ' one' : ''}">
        ${choice('sink', 'btn-danger', 'fire', LO('out.sink'), LO('out.sinkShort'), LO('out.sinkSub', { silver: fmt(o.sink.silver), take: o.sink.take, crew: o.sink.crew, timber: o.sink.timber }) + (o.sink.left > 0 ? LO('out.sinkLeft', { n: o.sink.left }) : ''))}
        ${r.noQuarter ? '' : choice('release', 'btn-primary', 'stat_crew', LO('out.release'), LO('out.releaseShort'), LO('out.releaseSub', { crew: o.release.crew, silver: fmt(o.release.silver) }))}
      </div></div>`;
  root.querySelectorAll<HTMLElement>('[data-fate]').forEach((el) => (el.onclick = () => {
    send({ t: 'loot_take', take: {}, fate: el.dataset.fate as 'sink' | 'release' });
    close();
  }));
  mountFallen(root, state, send); // docs/35: the quick «Воскресить» of her fallen
}

export function renderBoarding(root: HTMLElement, r: BoardingResult, state: ClientState, send: (m: ClientMsg) => void, close: () => void): void {
  if (r.npc && r.outcome) return renderOutcome(root, r, state, send, close);
  const take: Cargo = {};
  let recruit = r.recruits;
  const mul = state.ownStats?.contrabandVolumeMul ?? 1;
  const holdMax = state.ownStats?.holdVolume ?? 0;
  const base = cargoVolume(state.self?.cargo ?? {}, mul, state.ownStats?.materialVolumeMul ?? 1, state.ownStats?.provisionVolumeMul ?? 1, state.ownStats?.cursedVolumeMul ?? 1);
  const goods = Object.keys(r.cargo) as GoodId[];
  // Default: take the most valuable goods per volume that fit.
  let free = holdMax - base;
  for (const g of [...goods].sort((a, b) => GOODS[b].basePrice / GOODS[b].volume - GOODS[a].basePrice / GOODS[a].volume)) {
    const per = GOODS[g].volume * (GOODS[g].contraband ? mul : 1);
    const n = Math.min(r.cargo[g] ?? 0, Math.floor(free / per));
    if (n > 0) {
      take[g] = n;
      free -= n * per;
    }
  }
  const draw = () => {
    const used = base + cargoVolume(take, mul);
    root.innerHTML = `<div class="modal-head"><div><h2>${esc(L('board.title', { name: placeName(r.targetName) }))}</h2><div class="sub">${esc(L('board.sub', { cls: SHIP_CLASSES[r.targetClass].name, ours: r.crewLost, theirs: r.enemyCrewLost }))}</div>${r.struck ? `<div class="sub board-report">${esc(LC('board.struck'))}</div>` : ''}${r.report ? `<div class="sub board-report">${esc([L(r.report.tac ? 'board.reportTac' : 'board.report', { rounds: r.report.rounds, won: r.report.won, lost: r.report.lost }), r.report.duel === 'won' ? L('board.duelWon') : '', r.report.moves ? L('board.moves', { n: r.report.moves }) : ''].filter(Boolean).join(' · '))}</div>` : ''}</div></div>
      <div class="modal-body"><div class="cols"><div>
        <h3 class="title-sm" style="font-size:20px">${esc(L('board.cargo'))}</h3>
        ${goods.length ? goods.map((g) => `<div class="loot-grid"><span class="dc-tap"${detailAttr(`good:${g}`)}>${icon(`good_${g}`, '', 'item-ico')}</span><div class="item-text"><b>${esc(GOODS[g].name)}</b><span class="muted">${esc(L('board.aboard', { n: r.cargo[g] ?? 0 }))}${state.self?.appraisal?.[g] ? ` · ${money(state.self.appraisal[g]!.price)}` : ''}</span></div><b class="loot-take">${take[g] ?? 0}</b>
          <input type="range" min="0" max="${r.cargo[g]}" value="${take[g] ?? 0}" data-g="${g}" /></div>`).join('') : `<p class="muted">${esc(L('board.empty'))}</p>`}
        <p class="${used > holdMax ? 'up' : 'muted'}">${esc(L('board.hold', { used: dec1(used), max: holdMax.toFixed(0) }))}</p>
        ${Object.keys(r.destroyed).length ? `<p class="muted">${esc(L('board.destroyed', { list: Object.entries(r.destroyed).map(([g, n]) => `${lang() === 'ru' ? GOODS[g as GoodId].name.toLowerCase() : GOODS[g as GoodId].name} × ${n}`).join(' · ') }))}</p>` : ''}
      </div><div>
        <div data-fallen-slot></div>
        <div class="card"><h4 class="card-h">${icon('coin', '', 'ico-md')}${esc(L('board.coin'))}</h4><div class="spoils">${money(r.gold)}${AMMO_IDS.filter((a) => r.ammo[a] > 0).map((a) => `<span class="ammo-chip"${detailAttr(`ammo:${a}`)} title="${esc(AMMO[a].name)}">${icon(`ammo_${a}`, '', 'ico-md')}<b>${r.ammo[a]}</b></span>`).join('')}</div></div>
        ${r.joined?.length || r.recruits > 0 ? `<div class="card"><h4 class="card-h">${icon('stat_crew', '', 'ico-md')}${esc(L('board.prisoners'))}</h4>${r.joined?.length ? `<p class="good">${esc(L('board.joined', { n: r.joined.reduce((a, x) => a + x.n, 0) }))}</p>` : ''}${r.recruits > 0 ? `<p>${esc(L(r.recruits === 1 ? 'board.prisonersOne' : 'board.prisonersText', { n: r.recruits }))}</p><div class="loot-row"><span>${esc(L('board.signOn'))}</span><b>${recruit}</b><input type="range" min="0" max="${r.recruits}" value="${recruit}" id="recruit" /></div>` : ''}</div>` : ''}
        <div class="card"><h4 class="card-h">${icon('tree_boarding', '', 'ico-md')}${esc(L('board.fate'))}</h4>
          ${r.noQuarter ? `<p class="bad">${esc(L('board.noQuarter', { talent: talentName('brd_no_quarter') }))}</p><div class="choice-grid one"><button class="btn btn-danger choice" data-fate="sink">${icon('fire', '', 'choice-ico')}<span>${esc(L('board.burn'))}</span></button></div>` : `
          <p>${esc(L('board.fateText'))}${r.npc ? esc(L('board.ransomOffer', { sum: fmt(r.ransom) })) : ''}${r.captive ? esc(L('board.captive')) : ''}</p>
          <div class="choice-grid one">
          <button class="btn btn-danger choice" data-fate="sink" title="${esc(L('board.scuttle'))}">${icon('fire', '', 'choice-ico')}${two(L('board.scuttle'), L('board.scuttleShort'))}</button>
          <button class="btn choice" data-fate="release" title="${esc(L('board.release'))}">${icon('anchor', '', 'choice-ico')}${two(L('board.release'), L('board.releaseShort'))}</button>
          ${r.npc ? `<button class="btn btn-primary choice" data-fate="ransom" title="${esc(L('board.ransom', { sum: fmt(r.ransom) }))}">${icon('coin', '', 'choice-ico')}${two(L('board.ransom', { sum: fmt(r.ransom) }), L('board.ransomShort', { sum: fmt(r.ransom) }))}</button>` : ''}
          ${r.prize ? `<button class="btn btn-primary choice" data-fate="prize" title="${esc(L('board.prizeTip'))}">${icon('menu_ship', '', 'choice-ico')}${two(L('board.prize', { crew: r.prize.crew, value: fmt(r.prize.value) }), L('board.prizeShort', { value: fmt(r.prize.value) }))}</button>` : ''}
          ${r.prize && r.trophy ? `<button class="btn choice" data-fate="trophy" title="${esc(LC('board.trophyTip'))}">${icon('build_trophy_hall', '', 'choice-ico')}${two(LC('board.trophy', { crew: r.prize.crew }), L('board.trophyShort'))}</button>` : ''}
          </div>`}
        </div></div></div></div>`;
    root.querySelectorAll<HTMLInputElement>('input[type=range][data-g]').forEach((el) => (el.oninput = () => {
      take[el.dataset.g as GoodId] = Number(el.value);
      draw();
    }));
    const rec = root.querySelector<HTMLInputElement>('#recruit');
    if (rec) rec.oninput = () => {
      recruit = Number(rec.value);
      draw();
    };
    root.querySelectorAll<HTMLElement>('[data-fate]').forEach((el) => (el.onclick = () => {
      send({ t: 'loot_take', take, fate: el.dataset.fate as 'sink' | 'prize', recruit });
      close();
    }));
    mountFallen(root, state, send); // docs/35: the quick «Воскресить» of her fallen
  };
  draw();
}

export function renderSunk(root: HTMLElement, lost: { cargoValue: number; crew: number; repairFee: number }, portName: string, close: () => void, towed = false, boarded?: { by: string; silver: number; repelled?: boolean }, scuttled = false): void {
  if (boarded) {
    // A boarding lost (owner, 2026-10-05): the same card — what the victors took, and the port she limped into.
    root.innerHTML = `<div class="modal-body"><div class="center-card">
      <h2 class="title-sm" style="font-size:40px">${esc(L(boarded.repelled ? 'boarded.repelledTitle' : 'boarded.title'))}</h2>
      <p style="font-family:var(--serif);font-size:18px;color:var(--fog)">${esc(L(boarded.repelled ? 'boarded.repelledBody' : 'boarded.body', { by: boarded.by, port: portName }))}</p>
      <div class="loss-list">
        <div class="loss-row">${icon('tab_market', '', 'item-ico')}<span>${esc(L('boarded.cargo'))}</span><b class="up">${money(lost.cargoValue)}</b></div>
        <div class="loss-row">${icon('coin', '', 'item-ico')}<span>${esc(L('boarded.silver'))}</span><b class="up">${money(boarded.silver)}</b></div>
        <div class="loss-row">${icon('stat_crew', '', 'item-ico')}<span>${esc(L('sunk.crew'))}</span><b class="up">${lost.crew}</b></div>
      </div>
      <p class="muted">${esc(L('boarded.note'))}</p>
      <button class="btn btn-primary">${esc(L('sunk.back'))}</button></div></div>`;
    root.querySelector('button')!.onclick = close;
    return;
  }
  if (towed) {
    // The First Watch: the soft version, so the real one is recognised later.
    root.innerHTML = `<div class="modal-body"><div class="center-card">
      <h2 class="title-sm" style="font-size:40px">${esc(t('towed.title'))}</h2>
      <p style="font-family:var(--serif);font-size:18px;color:var(--fog)">${esc(t('towed.body', { port: portName }))}</p>
      <button class="btn btn-primary">${esc(t('towed.ok'))}</button></div></div>`;
    root.querySelector('button')!.onclick = close;
    return;
  }
  root.innerHTML = `<div class="modal-body"><div class="center-card">
    <h2 class="title-sm" style="font-size:40px">${esc(scuttled ? LA('sunk.title') : L('sunk.title'))}</h2>
    <p style="font-family:var(--serif);font-size:18px;color:var(--fog)">${esc(L('sunk.body', { port: portName }))}</p>
    <div class="loss-list">
      <div class="loss-row">${icon('tab_market', '', 'item-ico')}<span>${esc(L('sunk.cargo'))}</span><b class="up">${money(lost.cargoValue)}</b></div>
      <div class="loss-row">${icon('stat_crew', '', 'item-ico')}<span>${esc(L('sunk.crew'))}</span><b class="up">${lost.crew}</b></div>
      <div class="loss-row">${icon('good_planks', '', 'item-ico')}<span>${esc(L('sunk.fee'))}</span><b class="up">${money(lost.repairFee)}</b></div>
    </div>
    <p class="muted">${esc(L('sunk.note'))}</p>
    <button class="btn btn-primary">${esc(L('sunk.back'))}</button></div></div>`;
  root.querySelector('button')!.onclick = close;
}

function yardStores(self: NonNullable<ClientState['self']>): string {
  const ru = lang() === 'ru';
  const items = self.figureheads.filter(f => FIGUREHEADS[f]);
  const plans = self.plans;
  if (!items.length && !plans.length) return '';
  const grade = { common: 'Обычный', good: 'Добротный', masterwork: 'Мастерский', legendary: 'Легендарный' };
  return `<div class="card" data-yard-stores style="overflow-wrap:anywhere">
    <h4 class="card-h">${ru ? 'Носовые фигуры и чертежи' : 'Figureheads and plans'}</h4>
    ${items.map(f => `<p><b>${esc(FIGUREHEADS[f].name)}</b> · ${ru ? 'Фигура в запасе' : 'Spare figurehead'}<br><span class="muted">${esc(FIGUREHEADS[f].description)}</span></p>`).join('')}
    ${plans.map(x => `<p><b>${esc(ru ? grade[x.quality] : x.quality)} ${ru ? 'чертёж' : 'plan'}</b> · ${x.classId ? esc(SHIP_CLASSES[x.classId]?.name ?? x.classId) : ru ? 'Любой корпус' : 'Any hull'} · ${ru ? 'Осталось' : 'Uses left'} ${x.uses > 1000 ? '∞' : x.uses}<br><span class="muted">${x.variants.map(v => esc(VARIANTS[v]?.name ?? v)).join(' · ')}</span></p>`).join('')}
    <p class="muted">${ru ? 'На верфи откройте «Постройка на заказ» и выберите фигуру или чертёж. Фигура расходуется при заказе.' : 'Select these at the shipyard under Build to order. Placing the order uses the figurehead.'}</p>
  </div>`;
}

export function renderShip(root: HTMLElement, state: ClientState, send?: (m: ClientMsg) => void, openGear?: () => void, openLook?: () => void, scuttle?: () => void): void {
  const self = state.self;
  const st = state.ownStats;
  if (!self || !st) return;
  const cls = SHIP_CLASSES[self.loadout.classId];
  // (the most room first, as the server reckons it — owner, 2026-10-19: «не понимаю … чем забит корабль»)
  const cargo = holdMix(self.cargo, st).map((p) => [p.good, p.n, p.vol] as const);
  const art = assetUrl(cls.sprite);
  // A figure with its picture: the stat tiles of the ship screen.
  const tile = (pic: string, label: string, value: string, flip = false, key = '') =>
    `<div class="stat-tile"${key ? detailAttr(key) : ''}>${icon(pic, '', flip ? 'stat-ico flip' : 'stat-ico')}<span class="stat-l">${esc(label)}</span><b class="stat-v">${value}</b></div>`;
  const hasSale = cargo.some(([g]) => self.appraisal?.[g as GoodId]);
  const used = cargoVolume(self.cargo, st.contrabandVolumeMul, st.materialVolumeMul, st.provisionVolumeMul, st.cursedVolumeMul);
  // forum post 45: a crew short of hands — the way she loses (the sails) and the guns' slower loading
  const handsCut = Math.round((1 - handsSpeedMul(st, self.crew)) * 100);
  const gunsShort = gunCrewFactor(st, self.loadout, self.crew) < 1;
  const hands = handsCut > 0 ? `<small class="ship-over ship-hands">${esc(L('ship.hands', { n: handsCut, v: dec1(st.maxSpeed * (1 - handsCut / 100)) }))}</small>` : '';
  root.innerHTML = `<div class="modal-head ship-head"><div class="ship-hero"${detailAttr(`hull:${cls.id}`)}>${art ? `<img src="${art}" alt="" draggable="false" />` : ''}</div><div><h2>${esc(self.loadout.trophy ? placeName(self.loadout.name) : self.loadout.name)}</h2><div class="sub">${esc(cls.name)} — ${esc(cls.role)}</div><div class="sub ship-passive">${icon('xp', '', 'ico-sm')}${esc(L('ship.passive', { name: cls.passive.name, text: cls.passive.description }))}</div>${giftLine(cls.id)}</div><div class="ship-head-r">${openGear ? `<button class="btn btn-small btn-primary" data-open-gear>${icon('menu_cabin', '', 'ico-sm')}${esc(L('ship.gear'))}</button>` : ''}${openLook ? `<button class="btn btn-small" data-open-look>${icon('faction_free', '', 'ico-sm')}${esc(L('ship.look'))}</button>` : ''}${scuttle && !self.dockedAt ? `<button class="btn btn-small btn-danger" data-scuttle title="${esc(LA('ship.scuttleT'))}">${icon('map_wreck', '', 'ico-sm')}${esc(LA('ship.scuttle'))}</button>` : ''}<div class="muted">${esc(L('ship.close', { key: kb('ship') }))}</div></div></div>
    <div class="modal-body"><div class="stat-grid">
      ${tile('stat_sails', L('ship.speed'), `${esc(L('ship.speedVal', { v: dec1(st.maxSpeed) }))}${self.hold?.over ? `<small class="ship-over">${esc(L('ship.over', { n: self.hold.slow, v: dec1(st.maxSpeed * (1 - self.hold.slow / 100)) }))}</small>` : ''}${hands}`)}
      ${tile('menu_ship', L('ship.turn'), esc(L('ship.turnVal', { v: dec1((st.turnRate * 180) / Math.PI) })))}
      ${tile('anchor', L('ship.draft'), `${esc(L('ship.draftVal', { v: dec1(cls.draft) }))}<small>${esc(cls.passive.id === 'shallow_runner' ? L('ship.draftShallow', { name: cls.passive.name }) : L('ship.draftDeep'))}</small>`)}
      ${tile('wind', L('ship.noGo'), esc(L('ship.noGoVal', { deg: st.noGoDeg.toFixed(0), rig: L(`rig.${cls.rig}`) })))}
      ${tile('stat_hull', L('ship.hull'), `${st.hullMax} / ${Math.round(st.armor * 100)}%`)}
      ${tile('stat_sails', L('ship.sails'), String(st.sailHpMax))}
      ${tile('stat_crew', L('ship.crew'), `${esc(L('ship.crewVal', { n: self.crew, min: st.crewMin, max: st.crewMax }))}${handsCut > 0 || gunsShort ? `<small class="ship-over ship-hands">${esc(handsCut > 0 ? L('ship.handsCrew', { n: handsCut }) : L('ship.gunsShort'))}</small>` : ''}`)}
      ${tile('tab_market', L('ship.hold'), esc(L('ship.holdVal', { used: dec1(used), max: st.holdVolume.toFixed(0), weight: st.holdWeight.toFixed(0) })))}
      ${tile(`gun_${self.loadout.guns.port}`, L('ship.port'), `${cls.gunPortsPerSide - self.gunsDisabled.port}/${cls.gunPortsPerSide}<small>${esc(GUNS[self.loadout.guns.port].name)}</small>`, true, `gun:${self.loadout.guns.port}`)}
      ${tile(`gun_${self.loadout.guns.starboard}`, L('ship.starboard'), `${cls.gunPortsPerSide - self.gunsDisabled.starboard}/${cls.gunPortsPerSide}<small>${esc(GUNS[self.loadout.guns.starboard].name)}</small>`, false, `gun:${self.loadout.guns.starboard}`)}
      ${tile('fire', L('ship.gunMuls'), `×${dec2(st.reloadMul)} / ×${dec2(st.spreadMul)} / ×${dec2(st.gunDamageMul)}`)}
      ${tile('tree_boarding', L('ship.boarding'), esc(L('ship.boardingVal', { range: st.boardingRange.toFixed(0), power: dec2(st.boardingPower) })))}
      ${tile('ab_spotters_eye', L('ship.detection'), esc(L('ship.detectionVal', { v: st.detection.toFixed(0) })))}
      ${tile('insurance', L('ship.insurance'), esc(self.insured ? L('ship.insured') : L('ship.none')))}
    </div>
    <div class="cols" style="margin-top:12px"><div>
      <h3 class="title-sm" style="font-size:20px">${esc(L('ship.hold'))} <small class="muted">${m3(used)} / ${st.holdVolume.toFixed(0)}</small>${self.hold?.over ? ` <small class="ship-over">${esc(L('ship.overHold', { at: self.hold.at, n: self.hold.slow }))}</small>` : ''}</h3>
      <div class="hold-fill" title="${esc(holdMixText(holdMix(self.cargo, st), 99))}">${holdMix(self.cargo, st).map((p) => `<i class="hf-${p.good}" style="width:${Math.max(0.5, (p.vol / Math.max(1, st.holdVolume)) * 100).toFixed(1)}%" title="${esc(GOODS[p.good].name)}"></i>`).join('')}</div>
      <div class="cargo-list${hasSale ? ' has-sale' : ''}${self.dockedAt ? '' : ' has-dump'}">${cargo.map(([g, n, v]) => {
        const a = self.appraisal?.[g as GoodId];
        const where = a ? state.ports.find((p) => p.id === a.port)?.name ?? a.port : '';
        const good = GOODS[g as GoodId];
        return `<div class="cargo-row"${detailAttr(`good:${g}`, { sell: a?.price })}>${icon(`good_${g}`, '', 'item-ico')}
          <div class="item-text"><b class="${good.contraband ? 'contra' : ''}">${esc(good.name)}</b><span class="muted">${esc(L('ship.volume'))} ${m3(v)} (${Math.round((v / Math.max(1, st.holdVolume)) * 100)}%) · ${esc(L('ship.weight'))} ${dec1((n ?? 0) * good.weight)}${a ? ` · ${esc(where)}` : ''}</span></div>
          <b class="cargo-qty">×${Math.floor(n ?? 0)}</b>
          ${hasSale ? `<span class="cargo-sale">${a ? money(a.price * Math.floor(n ?? 0)) : ''}</span>` : ''}
          ${self.dockedAt ? '' : `<button class="btn btn-small btn-danger" data-dump="${g}" title="${esc(L('ship.overboard'))}">⤓</button>`}</div>`;
      }).join('') || `<p class="muted">${esc(L('ship.emptyHold'))}</p>`}</div>
      <div class="ammo-chips">${AMMO_IDS.filter((a, i) => i < KEYED_AMMO || self.ammo[a] > 0).map((a) => `<span class="ammo-chip" title="${esc(AMMO[a].name)}">${icon(`ammo_${a}`, '', 'ico-md')}<b>${self.ammo[a]}</b></span>`).join('')}</div>
      ${self.talents.shp_field_forge && !self.dockedAt ? `<div class="card"><h4>${esc(talentName('shp_field_forge'))}</h4><p class="muted">${esc(L('ship.forgeText'))}</p>
        <div class="forge-grid"><button class="btn btn-small" data-craft="round">${icon('ammo_round', '', 'ico-sm')}${esc(L('ship.forgeRound'))}</button><button class="btn btn-small" data-craft="chain">${icon('ammo_chain', '', 'ico-sm')}${esc(L('ship.forgeChain'))}</button><button class="btn btn-small" data-craft="grape">${icon('ammo_grape', '', 'ico-sm')}${esc(L('ship.forgeGrape'))}</button><button class="btn btn-small" data-craft="planks">${icon('good_planks', '', 'ico-sm')}${esc(L('ship.forgePlanks'))}</button></div></div>` : ''}
    </div><div>
      <h3 class="title-sm" style="font-size:20px">${esc(L('ship.contracts'))}</h3>${self.contracts.map((c) => `<div class="card quest-card small">${icon(c.kind === 'bounty' ? 'wanted' : c.kind === 'delivery' && c.good ? `good_${c.good}` : 'map_contract', '', 'quest-ico')}<div class="quest-body"><b>${esc(serverText(c.title))}</b><div class="reward">${money(c.reward)}${xpBadge(c.xp)}</div></div></div>`).join('') || `<p class="muted">${esc(L('ship.noContracts'))}</p>`}
      ${yardStores(self)}${coloursCard(state)}${researchCard(state)}${self.loadout.trophy ? trophyCard(self.loadout.trophy) : ''}${companionCard(state)}${petsCard(state)}${chestCard(state)}${bottleCard(!self.dockedAt)}
    </div></div></div>`;
  root.querySelector<HTMLElement>('[data-open-gear]')?.addEventListener('click', () => openGear?.());
  root.querySelector<HTMLElement>('[data-open-look]')?.addEventListener('click', () => openLook?.());
  root.querySelector<HTMLElement>('[data-scuttle]')?.addEventListener('click', () => scuttle?.()); // owner 2026-10-20
  if (send) bindCompanion(root, send);
  if (send) bindColours(root, send); // docs/24: the colours and «Абордаж: выкл» (live in port)
  root.querySelectorAll<HTMLElement>('[data-craft]').forEach((el) => (el.onclick = () => send?.({ t: 'craft', recipe: el.dataset.craft as 'round', n: 10 })));
  root.querySelectorAll<HTMLElement>('[data-dump]').forEach((el) => (el.onclick = () => {
    const g = el.dataset.dump as GoodId;
    const n = Math.floor(self.cargo[g] ?? 0);
    if (send && n > 0) void askJettison(g, n, self.cargo, st).then((k) => k > 0 && send({ t: 'jettison', good: g, qty: k }));
  }));
}

/** The jettison's sheet (forum 2026-10-30): how many over the side, the hold after, and where it goes — a crate astern
 *  any captain may fish up (server Game.ts dumpNow). Resolves the count, 0 for «no». */
export function askJettison(g: GoodId, have: number, cargo: Cargo, st: NonNullable<ClientState['ownStats']>): Promise<number> {
  const good = GOODS[g];
  // (the hold's share as the overload reckons it — the trade goods; a ship's store moves the whole hold's: owner, 2026-11-02)
  const fill = isStore(g) ? holdTotal : holdFill;
  const pctAfter = (k: number) => Math.floor(fill({ ...cargo, [g]: Math.max(0, (cargo[g] ?? 0) - k) }, st) * 100 + 1e-6);
  const now = Math.floor(fill(cargo, st) * 100 + 1e-6);
  const unit = cargoVolume({ [g]: 1 }, st.contrabandVolumeMul, st.materialVolumeMul, st.provisionVolumeMul, st.cursedVolumeMul);
  let n = have;
  const body = `<div class="jet"><h3 class="jet-h" id="confirm-text">${esc(L('ship.jetTitle'))}</h3>
    <div class="jet-good">${icon(`good_${g}`, '', 'item-ico')}<b>${esc(good.name)}</b><span class="muted">${esc(L('ship.jetHave', { n: have, v: m3(unit) }))}</span></div>
    <div class="jet-n"><input type="range" id="jet-r" min="1" max="${have}" step="1" value="${have}" aria-label="${esc(good.name)}" /><input type="number" id="jet-v" min="1" max="${have}" step="1" value="${have}" inputmode="numeric" aria-label="${esc(good.name)}" /></div>
    <div class="jet-q">${[[0.25, '¼'], [0.5, '½'], [1, L('ship.jetAll')]].map(([f, t]) => `<button type="button" class="btn btn-small" data-jq="${f}">${esc(String(t))}</button>`).join('')}</div>
    <p class="jet-after" id="jet-after">${esc(L('ship.jetHold', { a: now, b: pctAfter(have) }))}</p>
    <p class="jet-note">${esc(L(tx(st, 'quickDump') > 0 ? 'ship.jetMarked' : 'ship.jetCrate'))}</p></div>`;
  const done = askHtml(body, L('ship.jetGo', { n }), undefined, 'jet-panel');
  const r = document.getElementById('jet-r') as HTMLInputElement | null, v = document.getElementById('jet-v') as HTMLInputElement | null;
  const set = (k: number) => {
    n = Math.max(1, Math.min(have, Math.round(k) || 1));
    if (r) r.value = String(n);
    if (v && document.activeElement !== v) v.value = String(n);
    const after = document.getElementById('jet-after');
    if (after) after.textContent = L('ship.jetHold', { a: now, b: pctAfter(n) });
    const yes = document.querySelector<HTMLElement>('#confirm [data-yes]');
    const lbl = yes?.querySelector<HTMLElement>('.k-btn-l') ?? yes;
    if (lbl) lbl.textContent = L('ship.jetGo', { n });
  };
  r?.addEventListener('input', () => set(Number(r.value)));
  v?.addEventListener('input', () => set(Number(v.value)));
  v?.addEventListener('change', () => { v.value = String(n); });
  document.querySelectorAll<HTMLElement>('#confirm [data-jq]').forEach((b) => (b.onclick = () => set(Math.ceil(have * Number(b.dataset.jq)))));
  return done.then((ok) => (ok ? n : 0));
}

export function renderHelp(root: HTMLElement, onboarding: OnboardingView | null = null): void {
  const range = (a: Action, b: Action) => `${kb(a)} – ${kb(b)}`;
  // The simple HUD on a desk plays by its keys (owner, 2026-10-07): «Огонь» on its own key, the next mark, the dash; a
  // click only picks a mark there (the detailed HUD's click still fires the side the cursor lies off).
  const simple = document.body.classList.contains('simple');
  const keys: [string, string, string][] = [
    ['stat_sails', `${kb('sailUp')} / ${kb('sailDown')}`, L('help.sail')],
    ['menu_ship', `${kb('rudderLeft')} / ${kb('rudderRight')}`, L('help.rudder')],
    ['fire', kb('fire'), L('help.volley')],
    ['ab_mark_target', kb('target'), L('help.target')],
    ['dash', kb('dash'), L('help.dash')],
    ['fire', simple ? `${kb('firePort')} / ${kb('fireStarboard')}` : `${kb('firePort')} / ${kb('fireStarboard')}, ${L('key.lmb')}`, L(simple ? 'help.fireKeys' : 'help.fire')],
    ['ammo_round', range('ammo1', 'ammo5'), L('help.ammo')],
    ['ammo_cursed', kb('cursedShot'), L('help.cursed')],
    ['mount_mortar', L('key.rmb'), L('help.mount')],
    ['chasers', kb('chasers'), L('help.chasers')],
    ['ab_double_shot', `${kb('abilityZ')} ${kb('abilityX')} ${kb('abilityC')} / ${kb('abilityV')}`, L('help.abilities')],
    ['menu_talents', range('talent1', 'talent5'), L('help.talents', { a: talentName('nav_spill_the_wind'), b: talentName('nav_anchor_pivot') })],
    ['gun_long_9', kb('fireMode'), L('help.fireMode', { talent: talentName('gun_rolling_broadside') })],
    ['ammo_chain', L('key.loaded', { keys: range('ammo1', 'ammo5') }), L('help.draw', { talent: talentName('gun_quick_swap') })],
    ['tree_boarding', kb('board'), L('help.board')],
    ['prof_marine', `Shift+${kb('board')}`, L('help.boardCareful', { ctrl: `Ctrl+${kb('board')}` })],
    ['ab_red_hook_boarding', L('key.boarding', { key: kb('board') }), L('help.cut')],
    ['tab_board', L('key.fight'), L('help.fight')],
    ['map_cove', kb('land'), L('help.land')],
    ['menu_crew', kb('orders'), L('help.orders')],
    ['good_planks', kb('repair'), L('help.repair', { talent: talentName('srv_battle_repair') })],
    ['anchor', kb('dock'), L('help.dock', { shift: `Shift+${kb('dock')}` })],
    ['ab_form_line', kb('formation'), L('help.formation', { talent: talentName('cmd_signal_flags') })],
    ['menu_map', `${kb('map')} · ${kb('talents')} · ${kb('ship')} · ${kb('crew')}`, L('help.screens')],
    ['menu_map', `${kb('journal')} · ${kb('help')} · ${kb('harbour')} · ${kb('readAloud')}`, L('help.screens2')], // (batch-pc: F3, H, P, F2 were in no list)
    ['anchor', 'Esc · Home', L('help.escHome')],
    ['ab_spotters_eye', L('key.wheel'), L('help.zoom')],
    ['opt_sound', kb('mute'), L('help.mute')],
    ['menu_company', kb('company'), L('help.company', { auction: portName('tidewrack') })],
    ['menu_chat', L('key.enter'), L('help.chat')],
  ];
  const touch: [string, string][] = [
    // docs/23 phase 2's HUD (item 95: these lines still told of the broadside buttons, the sail ± and the aimed
    // chasers the phone has not had since).
    ['menu_ship', L('help.t.stick')],
    ['goal', L('help.t.target')],
    ['fire', L('help.t.fire')],
    ['tree_boarding', L('help.t.context')],
    ['ab_double_shot', L('help.t.special')],
    ['ab_spotters_eye', L('help.t.zoom')],
    ['menu_map', L('help.t.menu')],
    ['ammo_round', L('help.ammo')],
    ['menu_crew', L('help.orders')],
  ];
  const isTouch = document.body.classList.contains('touch');
  const rows = isTouch
    ? touch.map(([pic, d]) => `<div class="help-row">${icon(pic, '', 'item-ico')}<span>${esc(d)}</span></div>`).join('')
    : keys.filter(([, k]) => k && k !== '—').map(([pic, k, d]) => `<div class="help-row">${icon(pic, '', 'item-ico')}<span><kbd>${esc(k)}</kbd> ${esc(d)}</span></div>`).join('');
  root.innerHTML = `<div class="modal-head"><div><h2>${esc(L('help.title'))}</h2><div class="sub">${esc(L('help.sub'))}</div></div>${isTouch ? '' : `<div class="muted">${esc(L('help.close', { key: kb('help') }))}</div>`}</div>
    <div class="modal-body"><div class="cols"><div class="help-list">${rows}</div>
    <div><div class="card"><h4 class="card-h">${icon('good_provisions', '', 'ico-md')}${esc(L('help.firstVoyage'))}</h4><p>${esc(L('help.firstVoyageText', { start: portName('saltmarrow'), second: portName('blackwater'), coast: REGIONS.black_coast.name.replace(/^The /, 'the '), capital: portName('gravesend') }))}</p></div>
    <div class="card"><h4 class="card-h">${icon('wanted', '', 'ico-md')}${esc(L('help.law'))}</h4><p>${esc(L('help.lawText', { a: portName('cinderhold'), b: portName('fogmouth') }))}</p></div>
    <div class="card"><h4 class="card-h">${icon('danger', '', 'ico-md')}${esc(L('help.risk'))}</h4><p>${esc(L('help.riskText', { safe: REGIONS.black_coast.name.replace(/^The /, '') }))}</p></div>${logbookHtml(onboarding)}</div></div></div>`;
}
