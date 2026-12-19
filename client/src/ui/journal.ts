// The quest journal (docs/11 P6), the first tab of «Журнал» (docs/23 item 74, logbook.ts): the quests under way in a
// list and the chosen one in full — the giver's face and words, every step (done, now, ahead), the pay — with
// «Follow», «Share» (in a group) and «Set aside»; the day's orders and the common cause beside them; the saga, the
// captain's log and the tattoos as chips of the second row.

import { WEEK_MS, PAGES } from '../../../shared/src/data/dutchman.ts';
import type { DutchmanView } from '../../../shared/src/protocol.ts';
import { placeName } from './maps.ts';
import { OMENS } from '../../../shared/src/data/omens.ts';
import type { OmenId } from '../../../shared/src/data/omens.ts';
import { WONDER_KINDS } from '../../../shared/src/data/wonders.ts';
import type { WonderKind } from '../../../shared/src/data/wonders.ts';
import type { WondersView } from '../../../shared/src/protocol.ts';
import { nemesisLog } from './nemesis.ts';
import { BRETHREN_NAMES } from '../../../shared/src/data/raiding.ts';
import type { RaidView } from '../../../shared/src/protocol.ts';
import { namedPirates } from '../../../shared/src/data/pirates.ts';
import type { WantedView } from '../../../shared/src/protocol.ts';
import { REGIONS } from '../../../shared/src/world/regions.ts';
import type { RegionId } from '../../../shared/src/world/regions.ts';
import { BEASTS, BEAST_IDS } from '../../../shared/src/data/beasts.ts';
import type { BeastId } from '../../../shared/src/data/beasts.ts';
import { levelChip } from './levels.ts';
import type { ClientMsg, FishingView } from '../../../shared/src/protocol.ts';
import { dict, lang } from '../i18n.ts';
import { SEA_LETTERS } from '../../../shared/src/data/encounters.ts';
import { FISH, FISH_IDS } from '../../../shared/src/data/fishing.ts';
import { cmpText, serverText } from '../lang/server.ts';
const serverTextOf = serverText;
import type { ClientState } from '../state.ts';
import { ask } from './confirm.ts';
import { commonLog, dailyLog } from './daily.ts';
import { invasionLog } from './invasion.ts'; // docs/19 E16
import { dec1, esc, fishIcon, icon, portraitUrl, xpBadge } from './dom.ts';
import { EN as REN, RU as RRU } from '../lang/ui/render.ts';
import { logFrame } from './logbook.ts';
import type { LogTab } from './logbook.ts';
import { paidHtml } from './giver.ts';
import { tasksLog } from './worldmap.ts';
import { setTracked, trackedQuest } from './track.ts';
import { sagaButton } from './saga.ts';
import { LC } from './crewlife.ts';
import { weeklyLog } from './renown.ts';
import { worldGoalsLog } from './social.ts';
import { bindGoalTaps } from './goaltap.ts'; // route: a goal's line sails to its nearest place
import { classWord, questClass } from './questclass.ts'; // docs/36 §1: the one taxonomy's words
import { bindBlightChapter } from './blight.ts'; // docs/40
import { bookChapters, bookWord, campaignBookHtml } from './campaignbook.ts'; // docs/36: the «Кампания» page
import { actButton, hereAct } from './questact.ts'; // owner, 2026-10-23: a step done in this port has its own button

const EN = {
  title: 'Quest journal',
  sub: 'Take as many quests as you like, of your ship’s level band: on the boards in port («Quests») and from the people on the islands.',
  none: 'No quests under way. A port’s «Quests» has work.',
  contract: 'Contract',
  contractTo: 'To {port}',
  bounty: 'Ships sunk: {n} of {need}',
  abandonContract: 'Abandon',
  confirmContract: 'Abandon this contract?',
  sailRow: 'Sail there',
  steps: 'The steps',
  letters: 'Letters of the sea ({n} of {max})',
  fishing: 'Fishing: craft {n} — {k} of {max} kinds taken',
  fishRow: '{fish}: {n} taken, heaviest {kg} kg',
  fishUnknown: 'not yet taken',
  beasts: 'The hunt: {n} beasts taken',
  guild: 'Hunters’ Guild: rank {rank} ({n} of {next} points)',
  brethren: 'The Brethren of the Coast: {rank} ({n} of {next} fame)',
  brethrenStats: 'Tributes taken: {t} · convoys broken: {c} · honour: {h}',
  brethrenPerks: 'Rank 1: the havens’ fences pay 66% · 2: a raid cheers the crew more · 3: the Code at any haven · 4: fences pay 75% · 5: the title',
  heat: 'Hot lanes: {list}',
  guildCaps: 'Named captains sunk: {n}',
  guildSea: '{sea}: {n} of 3 captains — {baron}',
  guildBaron: 'the baron hunts you',
  guildBaronNot: 'the baron keeps hidden',
  guildInformed: 'The informant’s word: {name} ({n} s)',
  guildPerks: 'Rank 3: the wanted on the chart within 5 km · 5: +15% bounty · 7: the pennant · 10: the title',
  beastRow: '{beast}: {n}',
  pay: 'Pay',
  follow: 'Follow',
  following: 'Followed',
  onMap: 'Show on chart',
  onMapT: 'Open the chart on the place this step asks for',
  sail: 'Sail there',
  sailHint: 'The helmsman takes her there, puts in or lands the party as the step asks, and goes on to the next step',
  sailPort: 'Sail after casting off',
  noPlace: 'This step has no place on the chart',
  share: 'Share with the group',
  abandon: 'Set aside',
  skipStep: 'Skip step',
  confirmAbandon: 'Set this quest aside? Its progress is lost.',
  fast: 'A quarter more if done within {m} min',
  done: 'Quests done: {n}',
  lfg: 'Look for a group',
  lfgHint: 'Put this contract on the board of captains looking for a group',
  mates: 'In your group on it too',
  mateStep: '{name}, step {step}',
  tattoos: 'Tattoos',
  wonders: 'Atlas of Sea Wonders ({n} of {max})',
  wFirst: 'first found by {name}',
  wName: 'Name it',
  wNamePh: 'Your name for it',
  omen: 'The omen of the day',
  omenCoin: 'Nail a coin under the mast (50 silver)',
  dTitle: 'The Flying Dutchman: pages of his log ({n} of 5)',
  dSeen: 'Seen near {island}: a green lantern on the water.',
  dNext: 'The next page shows in {h} h.',
  dBattle: 'All five pages: he waits off {island}.',
  dWon: 'This week he went down to {name}.',
  gStory: 'Story',
  gContracts: 'Contracts',
  gDaily: 'Daily',
  gPort: 'Port {name}',
  gIsle: 'Island {name}',
  gHand: 'hand in here',
  gFar: '{d} away',
  gHere: 'you are here',
};
const RU: typeof EN = {
  title: 'Журнал заданий',
  sub: 'Заданий можно брать сколько угодно — своего диапазона уровня: на досках в портах («Задания») и у жителей островов.',
  none: 'Заданий нет. Работа есть в «Заданиях» любого порта.',
  contract: 'Контракт',
  contractTo: 'В порт {port}',
  bounty: 'Потоплено кораблей: {n} из {need}',
  abandonContract: 'Отказаться',
  confirmContract: 'Отказаться от этого контракта?',
  sailRow: 'Плыть туда',
  steps: 'Шаги',
  letters: 'Письма моря ({n} из {max})',
  fishing: 'Промысел: навык {n} — поймано видов {k} из {max}',
  fishRow: '{fish}: поймано {n}, самая тяжёлая — {kg} кг',
  fishUnknown: 'ещё не поймана',
  beasts: 'Охота: добыто зверей — {n}',
  guild: 'Гильдия охотников: звание {rank} ({n} из {next} очков)',
  brethren: 'Береговое братство: {rank} ({n} из {next} славы)',
  brethrenStats: 'Взято даней: {t} · разбито конвоев: {c} · честь: {h}',
  brethrenPerks: 'Звание 1: скупщики гаваней платят 66% · 2: набег сильнее поднимает дух команды · 3: Кодекс в любой гавани · 4: скупщики платят 75% · 5: титул',
  heat: 'Жаркие трассы: {list}',
  guildCaps: 'Потоплено именных капитанов: {n}',
  guildSea: '{sea}: капитанов {n} из 3 — {baron}',
  guildBaron: 'барон охотится за вами',
  guildBaronNot: 'барон прячется',
  guildInformed: 'Слово осведомителя: {name} ({n} с)',
  guildPerks: 'Звание 3: разыскиваемые на карте в 5 км · 5: +15% к награде · 7: вымпел · 10: титул',
  beastRow: '{beast}: {n}',
  pay: 'Плата',
  follow: 'Следовать',
  following: 'Отслеживается',
  onMap: 'Показать на карте',
  onMapT: 'Открыть карту на месте, куда ведёт этот шаг',
  sail: 'Плыть',
  sailHint: 'Рулевой поведёт корабль к месту, сам зайдёт в порт или высадит десант, как просит шаг, и поведёт к следующему шагу',
  sailPort: 'Плыть после выхода',
  noPlace: 'У этого шага нет места на карте',
  share: 'Поделиться с группой',
  abandon: 'Отложить',
  skipStep: 'Пропустить шаг',
  confirmAbandon: 'Отложить это задание? Сделанное по нему пропадёт.',
  fast: 'На четверть больше, если управитесь за {m} мин',
  done: 'Выполнено заданий: {n}',
  lfg: 'Искать отряд',
  lfgHint: 'Написать этот контракт в поиске группы',
  mates: 'В отряде тоже взялись',
  mateStep: '{name}, шаг {step}',
  tattoos: 'Татуировки',
  wonders: 'Атлас чудес моря ({n} из {max})',
  wFirst: 'первым нашёл: {name}',
  wName: 'Назвать',
  wNamePh: 'Ваше имя для него',
  omen: 'Примета дня',
  omenCoin: 'Прибить монету под мачту (50 серебра)',
  dTitle: 'Летучий Голландец: страницы его журнала ({n} из 5)',
  dSeen: 'Видели у острова {island}: на воде зелёный фонарь.',
  dNext: 'Следующая страница появится через {h} ч.',
  dBattle: 'Все пять страниц: он ждёт у острова {island}.',
  dWon: 'На этой неделе его упокоил капитан {name}.',
  gStory: 'Сюжет',
  gContracts: 'Контракты',
  gDaily: 'Ежедневные',
  gPort: 'Порт {name}',
  gIsle: 'Остров {name}',
  gHand: 'сдавать здесь',
  gFar: 'до него {d}',
  gHere: 'вы здесь',
};
const L = dict(EN, RU);
const RL = dict(REN, RRU);
/** A distance as the sea's marks say it («2,4 км», «380 м»). */
export const distWords = (d: number): string => (d >= 1000 ? RL('dist.km', { n: dec1(d / 1000) }) : RL('dist.m', { n: Math.round(d / 10) * 10 }));

type Quest = NonNullable<ClientState['self']>['quests'][number];
type Contract = NonNullable<ClientState['self']>['contracts'][number];

/** A campaign quest's chapter and place in it, from its id (`c03_05`). */
export function campaignPlace(id: string): { ch: number; k: number } | null {
  const m = /^c(\d{2})_(\d{2})b?$/.exec(id);
  return m ? { ch: Number(m[1]), k: Number(m[2]) - 1 } : null;
}

export class Journal {
  private chosen: string | null = null;
  /** docs/36: the «Кампания» page shown instead of the quests. */
  private book = false;
  /** Opens the tattoos window (docs/12 P9). */
  openTattoos: (() => void) | null = null;
  /** Opens her saga (docs/12 P10 #20). */
  openSaga: (() => void) | null = null;
  /** Opens the captain's log (docs/16 #20). */
  openLog: (() => void) | null = null;
  /** «Плыть» (ux2): the course to the quest's place, and on to its next steps (main.ts, goalrun.ts). */
  onSail: (key: string) => void = () => {};
  /** «Показать на карте» (Эдуард, forum post 65: an officer's «отвези меня на остров…»): the chart open on the step's place. */
  onShowMap: (x: number, y: number) => void = () => {};
  /** A port's page for a quest step done there («В лавку», «На рынок», «Нанять»): main.ts opens the port window on it. */
  onPortTab: (tab: string) => void = () => {};
  /** Another tab of «Журнал»: the company's pages (main.ts). */
  onTab: (t: Exclude<LogTab, 'quests'>) => void = () => {};
  private send: (m: ClientMsg) => void;
  constructor(send: (m: ClientMsg) => void) {
    this.send = send;
  }

  render(root: HTMLElement, state: ClientState): void {
    const self = state.self;
    // docs/36 (owner, 2026-10-18: «пусть она всегда будет в журнале»): the campaign's quest heads the list
    const quests = [...(self?.quests ?? [])].sort((a, b) => Number(b.kind === 'campaign') - Number(a.kind === 'campaign'));
    // Owner, 2026-10-16 («в журнале у меня нет заданий вообще»): the port's contracts are hers too — they stand in the
    // list beside the quests (they never did: only the quests were listed).
    const contracts = self?.contracts ?? [];
    const tracked = trackedQuest(quests, state.ownDisplay)?.id ?? null;
    const has = (k: string | null) => !!k && (k.startsWith('c:') ? contracts.some((c) => `c:${c.id}` === k) : quests.some((x) => x.id === k));
    if (!has(this.chosen)) this.chosen = tracked ?? quests[0]?.id ?? (contracts[0] ? `c:${contracts[0].id}` : null);
    const q = quests.find((x) => x.id === this.chosen) ?? null;
    const ct = this.chosen?.startsWith('c:') ? contracts.find((c) => `c:${c.id}` === this.chosen) ?? null : null;
    const inGroup = (state.party?.members.length ?? 0) > 1;
    // The saga and the tattoos: chips that open their own windows (the day's log is the rail's «Хроника» now, forum post 40).
    const chips = [
      { id: 'cmp', icon: 'tab_legends', label: bookWord('tab'), hint: bookWord('tabHint') },
      { id: 'saga', icon: 'tab_legends', label: sagaButton(), badge: self?.saga?.length ?? 0 },
      { id: 'tattoos', icon: 'tattoo_needle', label: L('tattoos'), badge: state.tattoos?.pending.length ?? 0 },
    ];
    if (this.book) {
      root.innerHTML = logFrame('quests', state, chips, 'cmp', campaignBookHtml(self?.campaign, bookChapters(() => this.book && this.render(root, state)), self?.blight));
      this.bindChips(root);
      bindBlightChapter(root, (m) => this.send(m)); // docs/40: the chapter's «Взять» and «Сдать»
      return;
    }
    root.innerHTML = logFrame('quests', state, chips, '', `<div class="journal">
        <div class="jr-side">
          ${this.campaignTop(state)}<div class="jr-list">${quests.length || contracts.length ? this.groups(quests, contracts, tracked, state) : `<p class="muted">${esc(L('none'))}</p>`}${((d) => (d ? `<section class="jr-grp jr-grp-daily"><h4 class="jr-grp-h">${icon('tab_letters', '', 'ico-sm')}<b>${esc(L('gDaily'))}</b></h4>${d}</section>` : ''))(dailyLog(self?.daily))}</div>
          <div class="jr-day">${weeklyLog(state.renown?.weekly)}${commonLog(self?.common)}${invasionLog(self?.invasion, false)}${worldGoalsLog(state)}${tasksLog(state, false)}${omenLog(state.omen)}${dutchmanLog(state.dutchman, self?.name)}${wondersLog(state.wonders)}${nemesisLog(state.wanted?.nemeses, state.wanted?.heads ?? 0)}${hunterLog(state.wanted)}${brethrenLog(state.raid)}${fishingLog(self?.fishing)}${beastLog(self?.beasts)}${lettersLog(self?.seaLetters ?? [])}</div>
          ${self?.questsDone.length ? `<details class="jr-done"><summary>${esc(L('done', { n: self.questsDone.length }))}</summary><ol>${(self.questsRecent ?? []).map((n) => `<li>${esc(serverText(n))}</li>`).join('')}</ol></details>` : ''}
        </div>
        <div class="jr-detail">${q ? this.detail(q, q.id === tracked, inGroup, state) : ct ? this.contractDetail(ct, state) : ''}</div>
      </div>`);
    this.bindChips(root, state);
    root.querySelectorAll<HTMLElement>('[data-jq]').forEach((b) => (b.onclick = () => {
      this.chosen = b.dataset.jq!;
      this.render(root, state);
      root.querySelector('.jr-detail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }));
    root.querySelectorAll<HTMLElement>('[data-wname]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.wname!;
      const name = root.querySelector<HTMLInputElement>(`input[data-wfor="${id}"]`)?.value ?? '';
      this.send({ t: 'wonder', id, name });
    }));
    root.querySelector<HTMLElement>('[data-jmap]')?.addEventListener('click', () => {
      const t = q?.target;
      if (!t) return;
      setTracked(q.id);
      this.onShowMap(t.x, t.y);
    });
    root.querySelector<HTMLElement>('[data-follow]')?.addEventListener('click', () => {
      setTracked(this.chosen);
      this.render(root, state);
    });
    root.querySelector<HTMLElement>('[data-jsail]')?.addEventListener('click', () => {
      if (!this.chosen) return;
      if (this.chosen.startsWith('c:')) return this.onSail(this.chosen);
      setTracked(this.chosen);
      this.onSail(`q:${this.chosen}`);
    });
    // «Плыть» on a row of the list: the run to its place at once
    root.querySelectorAll<HTMLElement>('[data-jgo]').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const k = b.dataset.jgo!;
      if (k.startsWith('q:')) setTracked(k.slice(2));
      this.onSail(k);
    }));
    // A step done in this port: its verb («Расспросить», «Сдать груз»…) does it, or opens the port's page for it.
    root.querySelectorAll<HTMLElement>('[data-act="quest_here"]').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      this.send({ t: 'quest', action: 'here', id: b.dataset.id! });
    }));
    root.querySelectorAll<HTMLElement>('[data-act="quest_tab"]').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      this.onPortTab(b.dataset.tab ?? 'market');
    }));
    root.querySelector<HTMLElement>('[data-jcabandon]')?.addEventListener('click', () => {
      const id = ct?.id;
      if (id) void ask(L('confirmContract')).then((ok) => ok && this.send({ t: 'contract', action: 'abandon', id }));
    });
    bindGoalTaps(root, (k) => this.onSail(k));
    // a fork of the campaign: her way chosen (the only choice it asks)
    root.querySelectorAll<HTMLElement>('[data-jtake]').forEach((b) => (b.onclick = () => this.send({ t: 'quest', action: 'accept', id: b.dataset.jtake! }))); // route: every goal's line — the nearest place it is done
    root.querySelector<HTMLElement>('[data-share]')?.addEventListener('click', () => this.chosen && this.send({ t: 'quest', action: 'share', id: this.chosen }));
    // A group contract: on the board of those looking for a group, by its name.
    root.querySelector<HTMLElement>('[data-lfg]')?.addEventListener('click', () => q && this.send({ t: 'group', action: 'lfg', note: serverText(q.name) }));
    // the opening's lesson of the shops: «Пропустить шаг», the last resort (owner, 2026-10-21)
    root.querySelector<HTMLElement>('[data-jskip]')?.addEventListener('click', () => this.chosen && this.send({ t: 'quest', action: 'skip_step', id: this.chosen }));
    root.querySelector<HTMLElement>('[data-abandon]')?.addEventListener('click', () => {
      const id = this.chosen;
      if (id) void ask(L('confirmAbandon')).then((ok) => ok && this.send({ t: 'quest', action: 'abandon', id }));
    });
  }

  /** The rail's tabs and the second row's chips: the campaign's page (a toggle), the log, the saga, the tattoos. */
  private bindChips(root: HTMLElement, state?: ClientState): void {
    root.querySelectorAll<HTMLElement>('[data-jtab]').forEach((b) => (b.onclick = () => {
      if (b.dataset.jtab === 'quests') {
        if (this.book && state) {
          this.book = false;
          this.render(root, state);
        }
        return;
      }
      this.onTab(b.dataset.jtab as Exclude<LogTab, 'quests'>);
    }));
    root.querySelector<HTMLElement>('[data-jchip="cmp"]')?.addEventListener('click', () => {
      this.book = !this.book;
      this.onBook?.();
    });
    root.querySelector<HTMLElement>('[data-jchip="log"]')?.addEventListener('click', () => this.openLog?.());
    root.querySelector<HTMLElement>('[data-jchip="saga"]')?.addEventListener('click', () => this.openSaga?.());
    root.querySelector<HTMLElement>('[data-jchip="tattoos"]')?.addEventListener('click', () => this.openTattoos?.());
  }

  /** Draw again (main.ts: the journal's own redraw, with the state of now). */
  onBook: (() => void) | null = null;

  /** Open on the campaign's page (a tap on the campaign's block elsewhere). */
  showBook(on = true): void {
    this.book = on;
  }

  /** Forum post 45: the quests grouped by where they were taken — and so where they are handed in: «Сюжет» first,
   *  then each port and island (the nearest first) with its distance, the givers without a place, «Контракты». */
  private groups(quests: Quest[], contracts: Contract[], tracked: string | null, state: ClientState): string {
    const own = state.ownDisplay;
    const docked = state.self?.dockedAt ?? null;
    const far = (x: number, y: number) => (own ? Math.hypot(x - own.x, y - own.y) : null);
    type G = { key: string; icon: string; name: string; d: number | null; here: boolean; rows: string[]; order: number };
    const gs = new Map<string, G>();
    const put = (key: string, mk: () => Omit<G, 'rows' | 'key'>, row: string) => {
      let g = gs.get(key);
      if (!g) gs.set(key, (g = { key, rows: [], ...mk() }));
      g.rows.push(row);
    };
    for (const q of quests) {
      const row = this.row(q, q.id === this.chosen, q.id === tracked, docked, state);
      const isl = q.from?.island !== undefined ? state.islands.get(q.from.island) : undefined;
      const port = q.from?.port ? state.ports.find((p) => p.id === q.from!.port) : undefined;
      if (q.kind === 'campaign') put('story', () => ({ icon: 'tab_legends', name: L('gStory'), d: null, here: false, order: 0 }), row);
      else if (isl) put(`i:${isl.id}`, () => ({ icon: 'tab_isles', name: L('gIsle', { name: placeName(isl.name) }), d: far(isl.x, isl.y), here: false, order: 1 }), row);
      else if (port) put(`p:${port.id}`, () => ({ icon: 'anchor', name: L('gPort', { name: placeName(port.name) }), d: far(port.x, port.y), here: docked === port.id, order: 1 }), row);
      else put(`m:${q.mentor}`, () => ({ icon: 'goal', name: serverText(q.mentor), d: null, here: false, order: 2 }), row);
    }
    for (const c of contracts) put('contracts', () => ({ icon: 'tab_market', name: L('gContracts'), d: null, here: false, order: 3 }), this.contractRow(c, `c:${c.id}` === this.chosen, state));
    const list = [...gs.values()].sort((a, b) => a.order - b.order || (a.here ? -1 : b.here ? 1 : (a.d ?? Infinity) - (b.d ?? Infinity)));
    return list.map((g) => {
      const where = g.here ? L('gHere') : g.d !== null ? L('gFar', { d: distWords(g.d) }) : '';
      const hand = g.order === 1 ? `<span class="jr-grp-hand muted">${esc(L('gHand'))}${where ? ` · ${esc(where)}` : ''}</span>` : '';
      return `<section class="jr-grp" data-grp="${esc(g.key)}"><h4 class="jr-grp-h">${icon(g.icon, '', 'ico-sm')}<b>${esc(g.name)}</b>${hand}</h4>${g.rows.join('')}</section>`;
    }).join('');
  }

  private row(q: Quest, on: boolean, tracked: boolean, docked?: string | null, state?: ClientState): string {
    const here = hereAct(q, docked);
    const own = state?.ownDisplay;
    // forum post 45: how far her current goal lies (the island, the point at sea, the port to hand it in)
    const d = q.target && own ? Math.hypot(q.target.x - own.x, q.target.y - own.y) : null;
    const count = `${q.need > 1 ? ` · ${q.progress}/${q.need}` : ''}${d !== null ? ` · <span class="jr-dist">${q.target?.region ? '~' : ''}${esc(distWords(d))}</span>` : ''}`; // (a sea's waters: about)
    return `<div class="jr-item"><button class="jr-row${on ? ' on' : ''}${tracked ? ' tracked' : ''}" data-jq="${esc(q.id)}">
      <b>${tracked ? icon('goal', '◆', 'ico-sm') : ''}${esc((q.kind === 'campaign' ? cmpText : serverText)(q.name))}${q.ship ? ` ${levelChip(q.ship)}` : ''}</b>
      <span class="muted">${esc(classWord(questClass(q)))} · ${q.step}/${q.steps}${count}${q.mates?.length ? ` · ${icon('tab_group', '⚑', 'ico-sm')}${q.mates.length}` : ''}</span></button>${here ? actButton(q.id, here, 'jr-go jr-here') : q.target ? this.goBtn(`q:${q.id}`) : ''}</div>`;
  }

  /** The campaign when its quest is not under way: the next with its level to come, or a fork's two ways to choose. */
  private campaignTop(state: ClientState): string {
    const c = state.self?.campaign;
    if (!c || c.done || c.active || !c.ways?.length) return '';
    const where = bookWord('where', { ch: c.ch, n: c.k + 1, of: c.size });
    if (c.blocked) return `<div class="jr-cmp"><b>${esc(classWord('campaign'))}</b><span class="muted">${esc(where)} · ${esc(cmpText(c.ways[0].name))} — ${esc(bookWord('nextAt', { n: c.gate ?? 0 }))}</span></div>`;
    if (c.ways.length < 2) return '';
    return `<div class="jr-cmp"><b>${esc(classWord('campaign'))} · ${esc(where)}</b>${c.ways.map((w) => `<button type="button" class="btn btn-small btn-primary" data-jtake="${esc(w.id)}">${esc(cmpText(w.label ?? w.name))}</button>`).join('')}</div>`;
  }

  /** «Плыть» beside a row: a finger-sized sail. */
  private goBtn(key: string): string {
    return `<button type="button" class="jr-go" data-jgo="${esc(key)}" aria-label="${esc(L('sailRow'))}" title="${esc(L('sailRow'))}">${icon('stat_sails', '', 'ico-sm')}</button>`;
  }

  /** A port's contract in the list: its title, where it goes or the ships it asks, «Плыть». */
  private contractRow(c: Contract, on: boolean, state: ClientState): string {
    const to = c.toPort ? state.ports.find((p) => p.id === c.toPort) : undefined;
    const what = c.kind === 'bounty' ? L('bounty', { n: c.progress ?? 0, need: c.kills ?? 0 }) : L('contractTo', { port: placeName(to?.name ?? '') });
    const own = state.ownDisplay;
    const d = to && own ? ` · <span class="jr-dist">${esc(distWords(Math.hypot(to.x - own.x, to.y - own.y)))}</span>` : '';
    return `<div class="jr-item"><button class="jr-row${on ? ' on' : ''}" data-jq="c:${esc(c.id)}">
      <b>${esc(serverText(c.title))}</b><span class="muted">${esc(L('contract'))} · ${esc(what)}${d}</span></button>${to ? this.goBtn(`c:${c.id}`) : ''}</div>`;
  }

  /** A contract in full: what it asks, the pay, «Плыть», abandon. */
  private contractDetail(c: Contract, state: ClientState): string {
    const own = state.ownDisplay;
    const to = c.toPort ? state.ports.find((p) => p.id === c.toPort) : undefined;
    const far = to && own ? Math.hypot(to.x - own.x, to.y - own.y) : null;
    const docked = !!state.self?.dockedAt;
    const what = c.kind === 'bounty' ? L('bounty', { n: c.progress ?? 0, need: c.kills ?? 0 }) : L('contractTo', { port: placeName(to?.name ?? '') });
    return `<div class="giver"><div class="giver-words"><h3 class="giver-name">${esc(serverText(c.title))}</h3><div class="giver-who muted">${esc(L('contract'))}</div>
        <p class="giver-say">${esc(serverText(c.description))}</p></div></div>
      <div class="giver-steps"><div class="giver-h">${esc(L('steps'))}</div><ol class="jr-steps"><li class="now"><span class="jr-mark now">◆</span><span>${esc(what)}</span></li></ol></div>
      <div class="giver-pay"><span class="giver-h">${esc(L('pay'))}</span>${paidHtml(c.reward)}${xpBadge(c.xp ?? 0)}</div>
      <div class="jr-acts">${to ? `<button class="btn btn-small btn-primary jr-sail" data-jsail title="${esc(L('sailHint'))}">${icon('stat_sails', '', 'ico-sm')}${esc(L(docked ? 'sailPort' : 'sail'))}${far !== null ? ` · ${esc(distWords(far))}` : ''}</button>` : ''}
        <button class="btn btn-small btn-danger" data-jcabandon>${esc(L('abandonContract'))}</button></div>`;
  }

  private detail(q: Quest, tracked: boolean, inGroup: boolean, state: ClientState): string {
    const serverText = q.kind === 'campaign' ? cmpText : serverTextOf; // docs/36: never English while the campaign's words load
    const own = state.ownDisplay;
    const docked = !!state.self?.dockedAt;
    const far = q.target && own ? Math.hypot(q.target.x - own.x, q.target.y - own.y) : null;
    const face = q.portrait ? portraitUrl(q.portrait) : null;
    const texts = q.stepTexts ?? [q.text];
    const steps = texts.map((t, i) => {
      const n = i + 1;
      const state = n < q.step ? 'done' : n === q.step ? 'now' : 'ahead';
      const count = state === 'now' && q.need > 1 ? ` <span class="jr-count">${q.progress}/${q.need}</span>` : '';
      return `<li class="${state}">${state === 'done' ? '<span class="jr-mark">✓</span>' : state === 'now' ? '<span class="jr-mark now">◆</span>' : '<span class="jr-mark">·</span>'}<span>${esc(serverText(t))}${count}</span></li>`;
    }).join('');
    const canShare = inGroup && (q.kind === 'job' || q.kind === 'story');
    return `<div class="giver">
        ${face ? `<div class="giver-face" style="background-image:url('${face}')"></div>` : ''}
        <div class="giver-words">
          <h3 class="giver-name">${esc(serverText(q.name))}</h3>
          <div class="giver-who muted">${esc(serverText(q.mentor))}</div>
          <div class="giver-who jr-class">${esc(classWord(questClass(q)))}${((p) => (p ? ` · ${esc(bookWord('where', { ch: p.ch, n: p.k + 1, of: state.self?.campaign?.size ?? 0 }))}` : ''))(q.kind === 'campaign' ? campaignPlace(q.id) : null)}</div>
          ${q.summary ? `<p class="giver-say">«${esc(serverText(q.summary))}»</p>` : ''}
        </div></div>
      <div class="giver-steps"><div class="giver-h">${esc(L('steps'))}</div><ol class="jr-steps">${steps}</ol></div>
      ${q.mates?.length ? `<div class="jr-mates"><span class="giver-h">${esc(L('mates'))}</span>${q.mates.map((m) => `<span class="jr-mate">${esc(L('mateStep', { name: m.name, step: m.step }))}</span>`).join('')}</div>` : ''}
      ${q.silver !== undefined ? `<div class="giver-pay"><span class="giver-h">${esc(L('pay'))}</span>${paidHtml(q.silver, q.pay, q.paid)}${xpBadge(q.xp ?? 0)}${q.fastIn ? `<span class="jr-fast">${esc(L('fast', { m: Math.max(1, Math.ceil(q.fastIn / 60)) }))}</span>` : ''}</div>` : ''}
      <div class="jr-acts">
        ${((a) => (a ? actButton(q.id, a, 'btn btn-small btn-primary') : ''))(hereAct(q, state.self?.dockedAt))}
        ${hereAct(q, state.self?.dockedAt) ? '' : `<button class="btn btn-small btn-primary jr-sail" data-jsail data-hint="${esc(L('sailHint'))}" title="${esc(L('sailHint'))}">${icon('stat_sails', '', 'ico-sm')}${esc(L(docked ? 'sailPort' : 'sail'))}${far !== null && !q.target?.region ? ` · ${esc(distWords(far))}` : ''}</button>`}
        ${q.target ? `<button class="btn btn-small jr-map" data-jmap title="${esc(L('onMapT'))}">${icon('menu_map', '', 'ico-sm')}${esc(L('onMap'))}</button>` : ''}
        <button class="btn btn-small${tracked ? ' on' : ''}" data-follow ${tracked ? 'disabled' : ''}>${esc(L(tracked ? 'following' : 'follow'))}</button>
        ${canShare ? `<button class="btn btn-small" data-share>${esc(L('share'))}</button>` : ''}
        ${q.category === 'elite' && !inGroup ? `<button class="btn btn-small" data-lfg title="${esc(L('lfgHint'))}">${esc(L('lfg'))}</button>` : ''}
        ${q.op?.startsWith('buy:') ? `<button class="btn btn-small" data-jskip>${esc(L('skipStep'))}</button>` : ''}
        ${q.kind === 'job' || q.kind === 'story' ? `<button class="btn btn-small btn-danger" data-abandon>${esc(L('abandon'))}</button>` : ''}
      </div>`;
  }
}

/** The Flying Dutchman's week (docs/12 P10 #10): the pages taken, where the others were seen, his island. */
function dutchmanLog(v: DutchmanView | null, captain?: string): string {
  if (!v) return '';
  const taken = v.pages.filter((p) => p.taken).length;
  const ru = lang() === 'ru';
  const available = v.pages.length - taken;
  const future = Math.max(0, PAGES - v.pages.length);
  const reset = new Date((v.week + 1) * WEEK_MS).toLocaleString(ru ? 'ru-RU' : 'en-GB',
    { weekday: 'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
  const counts = ru ? `Найдено ${taken} · можно найти ${available} · появится позже ${future}`
    : `Found ${taken} · available ${available} · coming later ${future}`;
  let archive: string[] = [];
  let stored = false;
  if (captain) {
    const key = 'gt.journal2.' + captain;
    try {
      const raw = localStorage.getItem(key);
      const past = JSON.parse(raw || '[]');
      if (Array.isArray(past)) archive = past.filter(t => typeof t === 'string').slice(-120);
      const found = v.pages.flatMap(p => p.taken && p.text ? [p.text] : []);
      if (found.some(t => !archive.includes(t))) {
        const updated = Array.from(new Set([...archive, ...found])).slice(-120);
        localStorage.setItem(key, JSON.stringify(updated));
        archive = updated;
      }
      stored = true;
    } catch { /* Storage disabled or full. Keep the current week's text visible. */ }
  }
  const notice = ru ? `Сброс недели · ${reset} по времени устройства. Обрывки текущей недели исчезнут. ` +
    (stored ? 'Прочитанные тексты останутся в архиве на этом устройстве.' : 'Сохранение архива недоступно.')
    : `Weekly reset · ${reset} local time. This week’s fragments will disappear. ` +
    (stored ? 'Read pages stay in the archive on this device.' : 'Archive storage unavailable.');
  const summary = `<p class="jr-fish">${esc(counts)}</p><p class="jr-fish muted">${esc(notice)}</p>`;
  const history = archive.length ? `<details><summary>${ru ? 'Архив журнала' : 'Journal archive'} · ${archive.length}</summary>${archive.map(t => `<p class="jr-letter">${esc(serverText(t))}</p>`).join('')}</details>` : '';
  const lines = v.pages.map((p) => p.taken ? `<p class="jr-letter">${esc(serverText(p.text ?? ''))}</p>` : `<p class="jr-fish muted">${esc(L('dSeen', { island: placeName(p.island) }))}</p>`).join('');
  const next = v.nextIn !== null ? `<p class="jr-fish muted">${esc(L('dNext', { h: Math.max(1, Math.ceil(v.nextIn / 3600)) }))}</p>` : '';
  const battle = v.battle ? `<p class="jr-fish dutch-go">${esc(L('dBattle', { island: placeName(v.battle.island) }))}</p>` : '';
  const won = v.winner ? `<p class="jr-fish">${esc(L('dWon', { name: v.winner }))}</p>` : '';
  return `<div class="jr-fishing jr-dutchman"><div class="giver-h">${esc(L('dTitle', { n: taken }))}</div>${summary}${lines}${next}${battle}${v.battle ? '<p class="jr-fish">'+(ru ? 'Потопите Голландца в морском бою или после победы на абордаже выберите «Потопить». Первая победа недели на сервере даёт носовую фигуру и титул. Вернитесь за эхом — за победу над ним дают 3 000 серебра.' : 'Sink him at sea or choose Sink after winning a boarding. The first victory on the server each week earns the figurehead and title. Return and defeat his echo for 3,000 silver.')+'</p>' : ''}${won}${history}</div>`;
}

/** The omen of the day (docs/12 P10 #9). */
export function omenLog(id: OmenId | null, coin = false): string {
  if (!id) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const o = OMENS[id];
  return `<div class="jr-fishing jr-omen"><div class="giver-h with-ico">${icon(`omen_${id}`, '', 'ico-md')}${esc(L('omen'))}: ${esc(o.name[ru])}</div><p class="jr-fish">${esc(o.text[ru])}</p>${coin && o.keep === 'coin' ? `<button class="btn btn-small" data-act="omen_coin">${esc(L('omenCoin'))}</button>` : ''}</div>`;
}

/** The Atlas of Sea Wonders (docs/12 P10 #8): the wonders found, who found them first, and a name to give. */
function wondersLog(v: WondersView | null): string {
  if (!v || !v.found.length) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const rows = v.found.map((w) => `<div class="jr-wonder">${icon(`wonder_${w.kind}`, '', 'ico-md') || icon(WONDER_ICON[w.kind], '✦', 'ico-md')}<div class="nem-text"><b>${esc(serverText(w.name))}</b>
      <span class="muted">${esc(WONDER_KINDS[w.kind].text[ru])}</span><span class="muted">${esc(REGIONS[w.region].name)}${w.first ? ` · ${esc(L('wFirst', { name: w.first }))}` : ''}</span>
      ${w.canName ? `<span class="jr-wname"><input class="field" data-wfor="${esc(w.id)}" maxlength="24" placeholder="${esc(L('wNamePh'))}"><button class="btn btn-small" data-wname="${esc(w.id)}">${esc(L('wName'))}</button></span>` : ''}</div></div>`).join('');
  return `<div class="jr-fishing jr-wonders"><div class="giver-h">${esc(L('wonders', { n: v.found.length, max: v.total }))}</div>${rows}</div>`;
}
const WONDER_ICON: Record<WonderKind, string> = { lagoon: 'map_whirlpool', bones: 'good_leviathan_bone', arch: 'map_cove', cathedral: 'map_city', geyser: 'fire', ice: 'weather_storm', coral: 'good_pearls', singing: 'opt_sound' };

/** The letters of the sea found in bottles (docs/12 P2): a keepsake collection. */
function lettersLog(found: number[]): string {
  if (!found.length) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  return `<div class="jr-letters"><div class="giver-h">${esc(L('letters', { n: found.length, max: SEA_LETTERS.length }))}</div>${found.map((i) => `<p class="jr-letter">${esc(SEA_LETTERS[i]?.[ru] ?? '')}</p>`).join('')}</div>`;
}

/** The fishing atlas (docs/12 P3): every kind of fish, taken or not, with the heaviest. */
function fishingLog(f: FishingView | undefined): string {
  if (!f || (!Object.keys(f.caught).length && !f.method)) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const kinds = FISH_IDS.filter((id) => id !== 'goldfish' || f.caught.goldfish);
  const rows = kinds.map((id) => {
    const c = f.caught[id];
    return `<p class="jr-fish jr-catch${c ? '' : ' muted unknown'}">${fishIcon(id)}${c ? esc(L('fishRow', { fish: FISH[id].name[ru], n: c.n, kg: c.best.toLocaleString(ru ? 'ru-RU' : 'en-GB') })) : `${esc(FISH[id].name[ru])} — ${esc(L('fishUnknown'))}`}</p>`;
  }).join('');
  return `<div class="jr-fishing"><div class="giver-h"${f.method ? ' data-goal="f"' : ''}>${esc(L('fishing', { n: f.skill, k: Object.keys(f.caught).length, max: kinds.length }))}</div>${rows}</div>`;
}

/** The hunt's tally (docs/12 P4): the beasts taken, by kind. */
function beastLog(b: Partial<Record<BeastId, number>> | undefined): string {
  const kinds = BEAST_IDS.filter((id) => (b?.[id] ?? 0) > 0);
  if (!kinds.length) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const total = kinds.reduce((a, id) => a + (b![id] ?? 0), 0);
  return `<div class="jr-fishing"><div class="giver-h" data-goal="b:any">${esc(L('beasts', { n: total }))}</div>${kinds.map((id) => `<p class="jr-fish">${esc(L('beastRow', { beast: BEASTS[id].name[ru], n: b![id] ?? 0 }))}</p>`).join('')}</div>`;
}

/** The Hunters' Guild (docs/12 P5): the rank, the heads, each sea's way to its baron, the informant's word. */
function hunterLog(w: WantedView | null): string {
  if (!w || (!w.points && !w.informed)) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const seas = (Object.entries(w.seas) as [RegionId, number][]).filter(([, n]) => n > 0).map(([sea, n]) => `<p class="jr-fish">${esc(L('guildSea', { sea: REGIONS[sea].name, n: Math.min(3, n), baron: L(n >= 3 ? 'guildBaron' : 'guildBaronNot') }))}</p>`).join('');
  const inf = w.informed ? namedPirates().find((p) => p.id === w.informed!.id) : undefined;
  return `<div class="jr-fishing"><div class="giver-h">${esc(L('guild', { rank: w.rank, n: w.points, next: w.next }))}</div>
    <p class="jr-fish">${esc(L('guildCaps', { n: w.captains }))}</p>${seas}
    ${inf ? `<p class="jr-fish">${esc(L('guildInformed', { name: inf.name[ru], n: w.informed!.sec }))}</p>` : ''}
    <p class="jr-fish muted">${esc(L('guildPerks'))}</p></div>`;
}

/** The Brethren of the Coast (docs/12 P6): the raider's rank and deeds, and the seas whose lanes run hot. */
function brethrenLog(r: RaidView | null): string {
  if (!r) return '';
  const ru = lang() === 'ru' ? 1 : 0;
  const hot = (Object.entries(r.heat) as [RegionId, number][]).filter(([, h]) => h >= 10).map(([sea, h]) => `${REGIONS[sea].name} ${h}%`).join(', ');
  if (!r.fame && !hot) return '';
  return `<div class="jr-fishing"><div class="giver-h">${esc(L('brethren', { rank: BRETHREN_NAMES[r.rank][ru], n: r.fame, next: r.next }))}</div>
    <p class="jr-fish">${esc(L('brethrenStats', { t: r.tributes, c: r.convoys, h: r.honour }))}</p>
    ${hot ? `<p class="jr-fish">${esc(L('heat', { list: hot }))}</p>` : ''}
    <p class="jr-fish muted">${esc(L('brethrenPerks'))}</p></div>`;
}
