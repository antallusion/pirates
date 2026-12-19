// World map: a dark nautical chart. Only what the captain has charted is drawn — information is a resource.

import { drawHavenRing, drawHubMark, isFerryHub } from './ferry.ts'; // owner, 2026-10-30: «Переход» hubs
import { anchorSpan, yardSpan } from '../../../shared/src/data/yardhulls.ts'; // the «Верфи» filter (Нефигугум, post 26)
import { EN as HIRE_EN, RU as HIRE_RU } from '../lang/ui/seahire.ts';
import { portMark } from '../../../shared/src/data/paintart.ts';
import { drawFog, drawScouts, underFog, visibleOnChart } from '../render/fog.ts'; // the fog of war (owner, 2026-10-17)
import { LF, scoutName } from './scouts.ts';
import { drawIslesChart, drawSupplyRoutes, isleFill, isleLegend, zoneHint } from './islemap.ts'; // docs/18 III
import { socialLegend, drawLfgFlag, drawSignalFlag, lfgLabel, lfgLog, liveSignals, signalName, wireLfgRows, worldGoalsLog } from './social.ts';
import { icon } from './dom.ts';
import { drawBoatsMini } from '../render/isleboats.ts'; // «Шлюпы с острова» on the chart
import { WORLD_SIZE } from '../../../shared/src/constants.ts';
import { FACTIONS } from '../../../shared/src/data/factions.ts';
import { GOODS } from '../../../shared/src/data/goods.ts';
import { REGIONS, REGION_IDS } from '../../../shared/src/world/regions.ts';
import { bandOf, SECTOR_SIZE, SECTORS_PER_SIDE } from '../../../shared/src/world/sectors.ts';
import { THREAT_COLOR, shipLevelOf, threatOf } from '../../../shared/src/data/shiplevel.ts';
import { drawRoamsChart } from '../render/roamers.ts'; // docs/19 D7
import { drawWaysChart } from '../render/waystations.ts'; // docs/35
import { drawBlightChart } from '../render/blight.ts'; // docs/40
import { EN as ROAM_EN, RU as ROAM_RU } from '../lang/ui/roamers.ts';
/** The chart's key open or folded, as the captain left it. */
const LEGEND_KEY = 'gravetide.mapLegend';
// forum 45: the chart's bottom row — «Где я», «К острову», «Найти врага»
import { EN as FF_EN, RU as FF_RU } from '../lang/ui/foefind.ts';
const FF = dict(FF_EN, FF_RU);
/** «Где я»: her marker pulses this long (ms). */
export const WHERE_PULSE_MS = 2600;
const LROAM = dict(ROAM_EN, ROAM_RU);
import { sprite } from '../assets.ts';
import { LAIRS } from '../../../shared/src/data/lairs.ts';
import { timeWords } from './advcard.ts';
import type { ClientState } from '../state.ts';
import type { ClientMsg } from '../../../shared/src/protocol.ts';
import { compassKey, setTracked, setWaypoint, trackedQuest, waypoint } from './track.ts';
import { chartPlaces, findPlaces } from './chartfind.ts'; // «Найти» (Эдуард, forum post 65)
import type { PlaceHit, PlaceKind } from './chartfind.ts';
import { EN as EASE_EN, RU as EASE_RU } from '../lang/ui/ease.ts';
import { EN as REN, RU as RRU } from '../lang/ui/render.ts';
import { dec1 } from './dom.ts';
import { courseAhead, courseName, courseOf } from './course.ts'; // her course on the chart (Нефигугум, post 24, topic 7)
import { commonLog, dailyLog } from './daily.ts';
import { bindInvasion, invasionLog } from './invasion.ts'; // docs/19 E16
import { bindGoalTaps } from './goaltap.ts'; // route: a goal's line sails to its nearest place
import { EN as INV_EN, RU as INV_RU } from '../lang/ui/relics.ts';
import { dict, lang, plural } from '../i18n.ts';
import { EN, RU } from '../lang/ui/worldmap.ts';
import { EN as DEN, RU as DRU } from '../lang/ui/dealings.ts';
import { EN as SEN, RU as SRU } from '../lang/ui/livesea.ts';
import { EN as IEN, RU as IRU } from '../lang/ui/isles.ts';
import { SEASON_NAMES, TIDAL_NAMES } from '../../../shared/src/data/isles.ts';
import { mapCard, placeName } from './maps.ts';
import { EN as MP_EN, RU as MP_RU } from '../lang/ui/maps.ts';
import { esc } from './dom.ts';
import { serverText } from '../lang/server.ts';
import { drawMines } from './minemap.ts';
import { drawCitadelsChart } from '../render/citadels.ts'; // docs/19 E4
import { drawAdvChart, drawHeroSites, heroLegend } from './advchart.ts'; // docs/17 H4–H5
import { EN as H4_EN, RU as H4_RU } from '../lang/ui/h4.ts';
import { taskName } from '../../../shared/src/data/worldtasks.ts';
import { EN as WIN_EN, RU as WIN_RU } from '../lang/ui/win.ts';
import { chipRow, winHead } from './kit/window.ts';

const W = dict(WIN_EN, WIN_RU);

/** The chart's layers (docs/23 item 73): the essentials, or everything. «Сокровища» (Нефигугум, forum post 34): the
 *  treasure maps' search circles and the tavern's caches, out of «Цели». */
export type MapLayer = 'ports' | 'goals' | 'lairs' | 'treasure' | 'all' | 'yards';
const LAYERS_KEY = 'gravetide.mapLayers';
/** Set once the kept layers got «Сокровища» (a chart kept before the layer was: the maps were in «Цели» then). */
const LAYERS_TR_KEY = 'gravetide.mapLayers.tr';
/** Set once a kept «Всё» got «Верфи» (forum post 40: «Всё» is everything, the yards too). */
const LAYERS_YD_KEY = 'gravetide.mapLayers.yd';
/** The essentials' layers (a phone's start, and «Всё» let go). */
const ESSENTIALS: MapLayer[] = ['ports', 'goals', 'lairs', 'treasure'];
/** Layers kept from before «Сокровища»: the treasure goes on with them (its maps were shown under «Цели»). */
export function keptLayers(v: MapLayer[], migrated: boolean, yardsMigrated = true): Set<MapLayer> {
  const out = new Set<MapLayer>(v);
  if (!migrated && !out.has('all') && out.has('goals')) out.add('treasure');
  if (!yardsMigrated && out.has('all')) out.add('yards'); // forum post 40: a kept «Всё» gets «Верфи» once
  return out;
}
/** Where she stands on the chart by default: everything at a desk, the essentials on a phone. */
export function defaultLayers(phone: boolean): Set<MapLayer> {
  return new Set<MapLayer>(phone ? ESSENTIALS : ['all', 'yards']);
}
/** A layer chip tapped: «Всё» alone is everything; a single layer toggles (never none). «Верфи» (Нефигугум, post 26) is
 *  a filter of its own over the rest: on or off, whatever else is shown. */
export function toggleLayer(cur: Set<MapLayer>, l: MapLayer): Set<MapLayer> {
  if (l === 'yards') {
    const n = new Set<MapLayer>(cur);
    if (n.has('yards')) n.delete('yards');
    else n.add('yards');
    return n.size ? n : new Set<MapLayer>(['ports']);
  }
  const out = toggleBase(new Set<MapLayer>([...cur].filter((x) => x !== 'yards')), l);
  if (cur.has('yards') && !(l === 'all' && cur.has('all'))) out.add('yards');
  return out;
}
function toggleBase(cur: Set<MapLayer>, l: MapLayer): Set<MapLayer> {
  if (l === 'all') return cur.has('all') ? new Set<MapLayer>(ESSENTIALS) : new Set<MapLayer>(['all', 'yards']); // forum post 40: «Всё» is the yards too
  const next = new Set<MapLayer>([...cur].filter((x) => x !== 'all'));
  if (cur.has('all')) return new Set<MapLayer>([l]);
  if (next.has(l)) next.delete(l);
  else next.add(l);
  return next.size ? next : new Set<MapLayer>([l]);
}

/** A port on her chart (her «Порты» and «Верфи»): out of her fog, and a key port — or a village or a harbour town
 *  (docs/29: ids `<sea>_t<n>`) once its island is found. Never one she has not found (forum post 68: no yard under the
 *  fog, not even dimly); a sea's chart bought in port finds its yards (server ports.ts chartForRegion). Pure. */
export function portKnown(p: { id: string; x: number; y: number }, found: ReadonlySet<string | undefined>, seen: Uint8Array | null | undefined): boolean {
  if (underFog(seen, p.x, p.y)) return false;
  return (!p.id.includes('_v') && !/_t[0-9]+$/.test(p.id)) || found.has(p.id);
}

/** The yards the «Верфи» layer shows (forum post 68): the ports with a shipyard she has found. Pure. */
export function chartYards<P extends { id: string; x: number; y: number; shipyardTier: number }>(ports: readonly P[], found: ReadonlySet<string | undefined>, seen: Uint8Array | null | undefined): P[] {
  return ports.filter((p) => p.shipyardTier > 0 && portKnown(p, found, seen));
}

const H4L = dict(H4_EN, H4_RU);
const MP = dict(MP_EN, MP_RU); // the treasure maps' words (ui/maps.ts)
const L = dict(EN, RU);
const INV = dict(INV_EN, INV_RU); // docs/19 E16
const LI = dict(IEN, IRU);
const LS = dict(SEN, SRU);
const LHIRE = dict(HIRE_EN, HIRE_RU); // owner, 2026-10-25: her hired guards
const RL = dict(REN, RRU);
const DL = dict(DEN, DRU);
const EL = dict(EASE_EN, EASE_RU);

type Intel = NonNullable<ClientState['self']>['intel'][number];

/** By a port's crest: the goods dear there over a gold rule, the cheap ones over a blue (docs/16 #11). Talk of the
 *  quay (not seen for herself) in a dashed frame. */
function demandMarks(g: CanvasRenderingContext2D, it: Intel, x: number, y: number, size: number, fresh: number): void {
  const rows: [string[] | undefined, string, number][] = [[it.dear, '224,184,98', -size * 0.05], [it.cheap, '120,190,230', size * 1.12]];
  g.save();
  for (const [goods, rgb, dy] of rows) {
    (goods ?? []).forEach((good, i) => {
      const cx = x + i * (size + 3) + size / 2, cy = y + dy;
      g.globalAlpha = fresh;
      g.fillStyle = 'rgba(226,212,178,0.92)';
      g.strokeStyle = `rgba(${rgb},1)`;
      g.lineWidth = 1.4;
      g.setLineDash(it.heard ? [2.5, 2] : []);
      g.beginPath();
      g.arc(cx, cy, size * 0.56, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.setLineDash([]);
      const art = sprite(`icon.good_${good}`);
      if (art) g.drawImage(art.img, cx - size * 0.42, cy - size * 0.42, size * 0.84, size * 0.84);
      // An arrow: up for dear (sell here), down for cheap (buy here).
      g.fillStyle = `rgba(${rgb},1)`;
      const ax = cx + size * 0.5, ay = cy - size * 0.38, up = dy < size * 0.5 ? -1 : 1;
      g.beginPath();
      g.moveTo(ax - 3, ay + (up < 0 ? 2 : -2));
      g.lineTo(ax + 3, ay + (up < 0 ? 2 : -2));
      g.lineTo(ax, ay + (up < 0 ? -3 : 3));
      g.closePath();
      g.fill();
    });
  }
  g.restore();
}

/** Where the whispers point: a cache's island ringed, a caravan where she was seen with her heading and how far she
 *  may have sailed since; old whispers fade. */
function hearsayMarks(
  g: CanvasRenderingContext2D, list: NonNullable<ClientState['self']>['hearsay'] & object, tx: (x: number) => number, ty: (y: number) => number, k: number, ms: number, now: number,
  mark: (id: string, x: number, y: number, size?: number, rot?: number) => boolean, label: (text: string, x: number, y: number, color?: string) => void, age: (t: number) => string,
): void {
  for (const h of list) {
    const x = tx(h.x), y = ty(h.y);
    const fresh = Math.max(0.35, 1 - (now - h.t) / Math.max(60, h.expiresAt - h.t));
    g.save();
    g.globalAlpha = fresh;
    g.setLineDash([4, 4]);
    g.strokeStyle = h.kind === 'cache' ? 'rgba(232,196,106,0.95)' : 'rgba(150,210,160,0.95)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, y, Math.max(ms * 0.55, h.r * k), 0, Math.PI * 2);
    g.stroke();
    if (h.kind === 'caravan' && h.heading !== undefined) {
      const run = (h.speed ?? 6) * Math.max(0, now - h.t);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(tx(h.x + Math.sin(h.heading) * run), ty(h.y - Math.cos(h.heading) * run));
      g.stroke();
    }
    g.setLineDash([]);
    mark(h.kind === 'cache' ? 'icon.map_treasure' : 'icon.map_ship', x, y, ms * 0.85, h.kind === 'caravan' ? h.heading ?? 0 : 0);
    g.restore();
    g.font = 'italic 12px "Cormorant Garamond", serif';
    label(h.kind === 'cache' ? DL('map.cache', { name: placeName(h.name) }) : DL('map.caravan', { age: age(h.t) }), x, y - ms * 0.7, h.kind === 'cache' ? '#e8c46a' : '#a8dcb0');
  }
}

/** The chart's key, in its own symbols. */
/** Tasks of the sea (docs/11 P6): each nest, field or haunted waters, the minutes left and one's tally — under the
 *  chart (a row turns the chart to it) and in the journal. */
export function tasksLog(state: ClientState, clickable: boolean): string {
  if (!state.tasks.length) return '';
  const gone = (performance.now() - state.tasksAt) / 1000;
  const rows = state.tasks.map((t) => {
    const m = Math.max(0, Math.ceil((t.endsIn - gone) / 60));
    const inner = `<b>${esc(serverText(taskName(t.kind, t.island)))}</b><span class="muted">${esc(placeName(REGIONS[t.region].name))} · ${t.done ? esc(L('taskDone')) : esc(L('taskRow', { m, k: t.mine, n: t.need }))}</span>`;
    return clickable ? `<button class="mq-row task${t.done ? ' done' : ''}" data-task="${t.id}">${inner}</button>` : `<div class="mq-row task off${t.done ? ' done' : ''}"${t.done ? '' : ` data-goal="t:${t.id}"`}>${inner}</div>`;
  }).join('');
  return `<div class="map-quests map-tasks" title="${esc(L('tasksHint'))}"><div class="mq-head">${icon('danger', '', 'ico-sm')}${esc(L('tasks'))}</div>${rows}</div>`;
}

const LEGEND: [string, Parameters<typeof L>[0]][] = [
  ['map_ship', 'lg.you'], ['map_port', 'lg.port'], ['map_contract', 'lg.contract'], ['map_treasure', 'lg.treasure'],
  ['map_wreck', 'lg.wreck'], ['map_event', 'lg.event'], ['danger', 'lg.task'], ['map_monster', 'lg.sighting'],
];
/** docs/16 #11, #14: the chart's key for the dear/cheap goods and the whispers. */
const LEGEND_C: [string, Parameters<typeof DL>[0]][] = [['tab_market', 'lg.demand'], ['map_treasure', 'lg.hearsay']];

export class WorldMap {
  /** Batch E of docs/16 on the chart: known shoals, lit lights, lookouts, bared banks, her caches. */
  private drawIsles(g: CanvasRenderingContext2D, state: ClientState, tx: (x: number) => number, ty: (y: number) => number, k: number, ms: number, label: (text: string, x: number, y: number, color?: string) => void, mark: (id: string, x: number, y: number, size?: number) => boolean, sea = true, chests = true): void {
    const now = state.estServerTime();
    const ru = lang() === 'ru' ? 1 : 0;
    if (chests) for (const c of state.isles?.caches ?? []) {
      const x = tx(c.x), y = ty(c.y);
      if (!mark('icon.map_treasure', x, y, ms * 0.8)) {
        g.fillStyle = '#e8c46a';
        g.fillRect(x - 4, y - 4, 8, 8);
      }
      if (this.zoom >= 3) label(LI('cache.chart'), x, y - ms * 0.5, 'rgba(232,196,106,0.95)');
    }
    if (!sea) return;
    // The shoals she knows: faint, so the chart reads its islands first.
    if (this.zoom >= 2) {
      g.strokeStyle = 'rgba(110,170,160,0.45)';
      g.lineWidth = 1;
      for (const rf of state.reefs.values()) {
        g.beginPath();
        g.arc(tx(rf.x), ty(rf.y), Math.max(1.2, rf.r * k * 0.8), 0, Math.PI * 2);
        g.stroke();
      }
    }
    for (const l of state.isles?.lights ?? []) {
      if (!l.lit) continue;
      g.strokeStyle = 'rgba(245,199,122,0.35)';
      g.setLineDash([3, 4]);
      g.beginPath();
      g.arc(tx(l.x), ty(l.y), l.r * k, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#f5c77a';
      g.font = `${Math.round(ms * 0.5)}px serif`;
      g.textAlign = 'center';
      g.fillText('✶', tx(l.x), ty(l.y) + ms * 0.18);
    }
    for (const l of state.isles?.lookouts ?? []) {
      const x = tx(l.x), y = ty(l.y), r = ms * 0.22;
      g.fillStyle = l.at ? 'rgba(160,170,150,0.9)' : '#d0503a';
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y - r * 1.3);
      g.lineTo(x + r, y + r * 0.7);
      g.lineTo(x - r, y + r * 0.7);
      g.closePath();
      g.fill();
      g.stroke();
      if (l.at && this.zoom >= 2) {
        g.strokeStyle = 'rgba(160,170,150,0.35)';
        g.setLineDash([2, 5]);
        g.beginPath();
        g.arc(x, y, 5000 * k, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
      if (this.zoom >= 4) label(LI(l.at ? 'look.done' : 'look.label'), x, y - r * 1.8, l.at ? 'rgba(185,194,168,0.9)' : 'rgba(240,213,143,0.95)');
    }
    for (const b of state.isles?.tidal ?? []) {
      if (!b.up) continue;
      const x = tx(b.x), y = ty(b.y), r = Math.max(ms * 0.2, b.r * k);
      g.fillStyle = b.kind === 'season' && b.season === 3 ? '#cfd8dc' : '#cdb98a';
      g.strokeStyle = b.combed ? 'rgba(0,0,0,0.8)' : 'rgba(255,230,160,0.95)';
      g.lineWidth = b.combed ? 1.2 : 2;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      const name = TIDAL_NAMES[b.name][ru];
      const n = Math.max(1, Math.round((b.turn - now) / 60));
      const t = b.kind === 'season' ? LI('tide.seasonUp', { name, season: SEASON_NAMES[b.season][ru] }) : LI('tide.up', { name, n });
      if (this.zoom >= 1.6) label(b.combed ? `${t} · ${LI('tide.combed')}` : t, x, y - r - 6, 'rgba(239,225,184,0.95)');
    }
  }

  /** The creature lairs she has seen (forum post 40): a red mark by its might, a beaten one grey with «вернётся через …»
   *  (when it stands again); the names at a closer zoom. A turtle's rides with her (the sea's own marks show it). */
  private drawBeastLairs(g: CanvasRenderingContext2D, state: ClientState, tx: (x: number) => number, ty: (y: number) => number, ms: number, label: (text: string, x: number, y: number, color?: string, prio?: number) => void): void {
    if (this.zoom < 1.2) return;
    const now = state.estServerTime();
    const ru = lang() === 'ru' ? 1 : 0;
    for (const m of state.lairs?.list ?? []) {
      if (m.turtle !== undefined) continue;
      const x = tx(m.x), y = ty(m.y), r = Math.max(4, ms * (m.role === 'guardian' ? 0.32 : 0.26));
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = m.down ? 'rgba(140,140,130,0.65)' : m.flag === 'own' ? '#d9b45a' : '#c8604a';
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.lineWidth = 1;
      g.stroke();
      if (this.zoom < 2.5 && !m.down) continue;
      g.font = '600 10px Inter, system-ui, sans-serif';
      g.textAlign = 'center';
      const name = LAIRS[m.kind].name[ru];
      // (before the islands' names: a beaten lair's return is what she came to the chart for)
      if (m.down) label(m.back ? `${name} · ${L('lair.back', { t: timeWords(Math.max(60, m.back - now)) })}` : `${name} · ${L('lair.down')}`, x, y + r + 10, 'rgba(225,222,205,0.95)', 0);
      else label(`${name} ⚓${m.level}`, x, y + r + 10, '#f0a08a');
    }
  }

  private zoom = 1;
  private cx = WORLD_SIZE / 2;
  private cy = WORLD_SIZE / 2;
  private drag: { x: number; y: number; cx: number; cy: number } | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private centred = false;

  /** Tasks of the sea (docs/11 P6): each nest, its waters, the minutes left and one's tally. */
  private tasksLog(state: ClientState): string {
    return tasksLog(state, true);
  }

  /** Set by the shell: auto-sail to her mark (docs/16 #36). */
  onAutosail: ((wp: { x: number; y: number }) => void) | null = null;
  /** A tap on a port's crest: its card (owner, 2026-10-30: what it sells and buys; «Плыть сюда» inside — ui/portcard.ts). */
  onPortCard: ((portId: string) => void) | null = null;
  /** The Grail's chart (docs/17 H4), once an obelisk is read. */
  onPuzzle: (() => void) | null = null;
  /** Forum 45: «Найти врага» and «К острову» from the chart's bottom row. */
  onFoes: (() => void) | null = null;
  onHome: (() => void) | null = null;
  /** «Где я» (forum 45): her marker pulses until then (performance.now()). */
  private pulseUntil = 0;
  /** ux2: «Плыть» on a quest or a task of the sea — the course there and on through a quest's steps (main.ts). */
  onGoal: ((key: string) => void) | null = null;

  /** Set by the shell: a message to the server (sharing a quest with the group). */
  send: ((m: ClientMsg) => void) | null = null;
  /** The fog of war (owner, 2026-10-17): a scout waiting for her point — the next tap on the chart sends her there. */
  scoutPick: string | null = null;
  onScoutSend: ((id: string, x: number, y: number) => void) | null = null;

  /** The layers shown (docs/23 item 73); kept between visits. */
  layers: Set<MapLayer> = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(LAYERS_KEY) ?? 'null') as MapLayer[] | null;
      if (Array.isArray(v) && v.length) {
        const out = keptLayers(v, localStorage.getItem(LAYERS_TR_KEY) === '1', localStorage.getItem(LAYERS_YD_KEY) === '1');
        localStorage.setItem(LAYERS_TR_KEY, '1');
        localStorage.setItem(LAYERS_YD_KEY, '1');
        return out;
      }
    } catch { /* none kept */ }
    return defaultLayers(typeof matchMedia === 'function' && matchMedia('(max-height: 520px), (max-width: 699px)').matches);
  })();
  /** The port her mark was snapped to by the last tap (its name on «Плыть туда»). */
  /** The port a tap on the chart marked, and where (a mark set elsewhere since — the minimap's long press, «где мой
   *  уровень» — is not that port: its name went on showing on «Плыть туда», docs/23 item 94). */
  private markName = '';
  private markAt: { x: number; y: number } | null = null;
  /** «Найти» (forum post 65): the search bar open, what she typed, the place she tapped in its list. */
  private findOn = false;
  private findQ = '';
  private findPick: PlaceHit | null = null;
  private markLabel(): string {
    const wp = waypoint();
    return wp && this.markAt && Math.hypot(wp.x - this.markAt.x, wp.y - this.markAt.y) < 1 ? this.markName : '';
  }

  /** Forum 45: «Где я», «К острову», «Найти врага» — the chart's own row at its foot (with the key and her mark's). */
  private extraActs(state: ClientState): string {
    const b = (attr: string, art: string, label: string, tip: string) => `<button type="button" class="k-btn k-btn--secondary k-btn--md map-x" ${attr} title="${esc(tip)}" aria-label="${esc(tip)}">${icon(art, '', 'k-btn-ico')}<span class="k-btn-l">${esc(label)}</span></button>`;
    return b('data-mfind', 'ui_spyglass', L('find.btn'), L('find.tip'))
      + (state.ownDisplay ? b('data-mwhere', 'map_ship', FF('where'), FF('whereTip')) : '')
      + (this.onHome ? b('data-mhome', 'tab_isles', FF('home'), FF('homeTip')) : '')
      + (this.onFoes ? b('data-mfoe', 'item_black_flag', FF('btn'), FF('btnTip')) : '');
  }

  /** The chart turned onto a spot (a foe chosen in the finder: her course there drawn on it). */
  focus(state: ClientState, x: number, y: number): void {
    this.cx = x;
    this.cy = y;
    this.zoom = Math.max(this.zoom, 4);
    this.centred = true; // (a chart first opened onto a spot stays on it: not turned back onto her ship)
    this.draw(state);
  }

  /** «Где я» (forum 45): the chart on her ship, a closer look, her marker pulsing a while. */
  whereAmI(state: ClientState): void {
    const own = state.ownDisplay;
    if (!own) return;
    this.cx = own.x;
    this.cy = own.y;
    this.zoom = Math.max(this.zoom, 4);
    this.pulseUntil = performance.now() + WHERE_PULSE_MS;
    const step = () => {
      this.draw(state);
      if (performance.now() < this.pulseUntil && this.canvas?.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  open(root: HTMLElement, state: ClientState): void {
    const tracked = trackedQuest(state.self?.quests, state.ownDisplay)?.id;
    const inGroup = (state.party?.members.length ?? 0) > 1;
    // docs/23 item 73: the layers as chips of the band; a tap on the chart puts her mark there (on a port, the port)
    // and «Плыть туда» comes up big under it.
    const chips = chipRow([
      { id: 'ports', icon: 'map_port', label: W('map.ports') },
      { id: 'goals', icon: 'goal', label: W('map.goals') },
      { id: 'lairs', icon: 'danger', label: W('map.lairs') },
      { id: 'treasure', icon: 'map_treasure', label: L('layer.treasure'), hint: L('layer.treasureHint') },
      { id: 'all', icon: 'menu_map', label: W('map.all') },
      { id: 'yards', icon: 'build_shipyard', label: L('layer.yards'), hint: L('layer.yardsHint') },
    ].map((x) => ({ hint: W('map.layersHint'), ...x })), [...this.layers], 'mlayer');
    // (a redraw of the window while she types keeps the search's field as it was: its focus and caret)
    const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.id === 'map-find-q' ? document.activeElement.selectionStart : null;
    root.innerHTML = `${winHead(L('title'), { crest: 'menu_map', chips, sub: L(document.body.classList.contains('touch') ? 'subTouch' : 'sub', { islands: `${state.discovered.size} ${plural(state.discovered.size, L('island.one'), L('island.few'), L('island.many'))}` }) })}
      <div class="map-wrap"><canvas id="worldmap-canvas"></canvas>${this.pickBar(state)}${this.findBar(state)}<div class="map-bar"><details class="map-legend"${localStorage.getItem(LEGEND_KEY) === '1' ? ' open' : ''}><summary>${L('legend')}</summary><div class="lg-items">${LEGEND.map(([id, key]) => `<span>${icon(id, '', 'ico')}${L(key)}</span>`).join('')}<span><b style="color:var(--gold);font-weight:400">⚓</b>&nbsp;${L('lg.sector')}</span>${LEGEND_C.map(([id, key]) => `<span title="${esc(DL('map.demandHint'))}">${icon(id, '', 'ico')}${DL(key)}</span>`).join('')}<span><b style="color:#8fc3e8;font-weight:400">▪▪▪</b>&nbsp;${LS('key.convoy')}</span><span><b style="color:#dfe6f0;font-weight:400">➔</b>&nbsp;${LS('key.front')}</span><span><b style="color:#b0302a;font-weight:400">■</b>&nbsp;${LS('key.lair')}</span><span><b style="color:#cdb98a;font-weight:400">●</b>&nbsp;${LI('tide.legend')}</span><span><b style="color:#d0503a;font-weight:400">▲</b>&nbsp;${LI('look.legend')}</span><span><b style="color:#e8c65a;font-weight:400">◌</b>&nbsp;${L('lg.tmRing')}</span><span><b style="color:#96d2a0;font-weight:400">◌</b>&nbsp;${L('lg.rumourRing')}</span><span><b style="color:#e88c40;font-weight:400">◯</b>&nbsp;${L('lg.taskRing')}</span><span><b style="color:#cdb98a;font-weight:400">◌</b>&nbsp;${L('lg.bankRing')}</span><span><b style="color:#c8604a;font-weight:400">⬟</b>&nbsp;${L('lg.lairBeast')}</span><span><b style="color:#f5c77a;font-weight:400">✶</b>&nbsp;${LI('light.legend')}</span><span>${icon('map_treasure', '', 'ico')}${LI('cache.chart')}</span><span><b style="color:#e8ce78;font-weight:400">◆</b>&nbsp;${LROAM('lg')}</span><span><b style="color:#cfeef2;font-weight:400">▲</b>&nbsp;${LF('legend')}</span>${socialLegend()}${heroLegend()}${isleLegend()}</div></details><div class="map-wp-acts">${this.tmSail(state)}${this.onAutosail ? `<button type="button" class="k-btn k-btn--primary k-btn--lg map-wp-sail${waypoint() ? '' : ' hidden'}" data-hint="${esc(W('map.sailHint'))}" title="${esc(EL('as_goTitle'))}">${icon('stat_sails', '⛵', 'k-btn-ico')}<span class="k-btn-l">${esc(W('map.sail'))}</span><small class="map-wp-name">${esc(this.markLabel())}</small></button>` : ''}<button type="button" class="k-btn k-btn--secondary k-btn--md map-wp-clear${waypoint() ? '' : ' hidden'}" title="${esc(L('wp.clearTitle'))}">${icon('goal', '', 'k-btn-ico')}<span class="k-btn-l">${esc(L('wp.clear'))}</span></button>${this.onPuzzle && ((state.adv?.pieces ?? 0) > 0 || state.adv?.grail === 'held') ? `<button type="button" class="k-btn k-btn--secondary k-btn--md map-pz">${icon('map_treasure', '', 'k-btn-ico')}<span class="k-btn-l">${esc(H4L('puzzle.btn'))}</span></button>` : ''}${this.extraActs(state)}</div></div>
      </div>
      <div class="map-logs">${zoneHint(state)}${(state.self?.maps ?? []).length ? `<div class="map-maps">${(state.self?.maps ?? []).map((m) => mapCard(m, !!this.onGoal)).join('')}${state.self?.legendEcho.length ? `<div class="muted">${L('echo', { holders: `${state.self.legendEcho.length} ${plural(state.self.legendEcho.length, L('holder.one'), L('holder.few'), L('holder.many'))}` })}</div>` : ''}</div>` : ''}
      ${invasionLog(state.self?.invasion)}${dailyLog(state.self?.daily)}${commonLog(state.self?.common)}${worldGoalsLog(state)}${lfgLog(state)}${this.tasksLog(state)}${(state.self?.quests ?? []).length ? `<div class="map-quests"><div class="mq-head">${icon('goal', '', 'ico-sm')}${esc(L('quests'))}</div>${(state.self?.quests ?? []).map((q) => { const share = inGroup && (q.kind === 'job' || q.kind === 'story'); return `<div class="mq-item"><button class="mq-row${q.target ? '' : ' off'}${q.id === tracked ? ' tracked' : ''}${share ? ' shareable' : ''}" data-q="${esc(q.id)}" title="${esc(L('track'))}"><b>${q.id === tracked ? icon('goal', '◆', 'ico-sm') : ''}${esc(serverText(q.name))}</b><span class="muted">${q.step}/${q.steps} · ${esc(serverText(q.text))}${q.need > 1 ? ` ${q.progress}/${q.need}` : ''}</span></button>${this.onGoal ? `<button type="button" class="btn btn-small btn-primary mq-sail" data-qsail="q:${esc(q.id)}" title="${esc(W('map.sailHint'))}">${icon('stat_sails', '', 'ico-sm')}${esc(W('map.sail'))}</button>` : ''}${share ? `<button class="btn btn-small mq-share" data-share="${esc(q.id)}" title="${esc(L('shareTitle'))}">${esc(L('share'))}</button>` : ''}</div>`; }).join('')}</div>` : ''}</div>`;
    root.querySelectorAll<HTMLElement>('[data-mlayer]').forEach((b) => (b.onclick = () => {
      this.layers = toggleLayer(this.layers, b.dataset.mlayer as MapLayer);
      try { localStorage.setItem(LAYERS_KEY, JSON.stringify([...this.layers])); } catch { /* no storage */ }
      root.querySelectorAll<HTMLElement>('[data-mlayer]').forEach((x) => {
        const lit = this.layers.has(x.dataset.mlayer as MapLayer);
        x.classList.toggle('on', lit);
        x.setAttribute('aria-selected', String(lit));
      });
      this.draw(state);
    }));
    // The key stays as she left it (folded at first: open, it covered a third of the chart — QA, 2026-10-04).
    root.querySelector<HTMLDetailsElement>('.map-legend')?.addEventListener('toggle', (e) => localStorage.setItem(LEGEND_KEY, (e.currentTarget as HTMLDetailsElement).open ? '1' : '0'));
    // «Where is my level» (docs/18 #29): the chart turns to the zone, and her mark is set on it.
    root.querySelectorAll<HTMLElement>('[data-zone]').forEach((b) => (b.onclick = () => {
      const z = state.zones.find((x) => x.id === Number(b.dataset.zone));
      if (!z) return;
      this.cx = z.x;
      this.cy = z.y;
      this.zoom = Math.max(this.zoom, 3);
      setWaypoint({ x: z.x, y: z.y });
      root.querySelector('.map-wp-clear')?.classList.remove('hidden');
      root.querySelector('.map-wp-sail')?.classList.remove('hidden');
      this.draw(state);
    }));
    // A task of the sea in the log: the chart turns to its nest; a second tap on it (ux2) — the course there.
    root.querySelectorAll<HTMLElement>('[data-task]').forEach((b) => (b.onclick = () => {
      const t = state.tasks.find((x) => x.id === Number(b.dataset.task));
      if (!t) return;
      if (b.classList.contains('picked') && !t.done && this.onGoal) return this.onGoal(`t:${t.id}`);
      root.querySelectorAll('.mq-row.task.picked').forEach((r) => r.classList.remove('picked'));
      b.classList.add('picked');
      this.cx = t.x;
      this.cy = t.y;
      this.zoom = Math.max(this.zoom, 4);
      this.draw(state);
    }));
    // Those looking for company (docs/16 #31): one tap asks to join; the row turns the chart to her.
    if (this.send) wireLfgRows(root, this.send);
    root.querySelectorAll<HTMLElement>('[data-lf-at]').forEach((b) => (b.onclick = () => {
      const [x, y] = b.dataset.lfAt!.split(',').map(Number);
      this.cx = x;
      this.cy = y;
      this.zoom = Math.max(this.zoom, 4);
      this.draw(state);
    }));
    // ux2: «Плыть» on a quest — the course to its place, on through its steps; the chart shuts.
    root.querySelectorAll<HTMLElement>('[data-qsail]').forEach((b) => (b.onclick = () => this.onGoal?.(b.dataset.qsail!)));
    root.querySelectorAll<HTMLElement>('[data-tmsail]').forEach((b) => (b.onclick = () => this.onGoal?.(`tm:${b.dataset.tmsail!}`))); // «Плыть к кладу»
    // route (2026-10-15): every goal's line of the log — the nearest place it is done
    if (this.onGoal) bindGoalTaps(root, (k) => this.onGoal?.(k));
    // Share a quest with the group: each groupmate who may take it is asked.
    root.querySelectorAll<HTMLElement>('[data-share]').forEach((b) => (b.onclick = () => this.send?.({ t: 'quest', action: 'share', id: b.dataset.share! })));
    // docs/19 E16: «Проложить курс» to where the Choir comes — her mark there, and the helmsman takes her.
    bindInvasion(root, (x, y) => {
      if (this.onGoal) return this.onGoal('inv'); // route: the Choir where it is now (its ships, its gathering)
      setWaypoint({ x, y });
      this.onAutosail?.({ x, y });
      this.draw(state);
    });
    // A quest in the log: it becomes the one followed (the gold mark on the screen's rim), and the chart turns to
    // where its step points.
    root.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => (b.onclick = () => {
      const q = state.self?.quests.find((x) => x.id === b.dataset.q);
      if (!q) return;
      setTracked(q.id);
      root.querySelectorAll('.mq-row.tracked').forEach((r) => r.classList.remove('tracked'));
      b.classList.add('tracked');
      if (!q.target) return;
      this.cx = q.target.x;
      this.cy = q.target.y;
      this.zoom = Math.max(this.zoom, 4);
      this.draw(state);
    }));
    const c = root.querySelector('canvas')!;
    this.canvas = c;
    if (!this.centred && state.ownDisplay) {
      this.cx = state.ownDisplay.x;
      this.cy = state.ownDisplay.y;
      this.zoom = 3;
      this.centred = true;
    }
    // A scout's pick: the chart on her island, her whole reach in view.
    const home = this.scoutPick ? state.scouts?.home : null;
    if (home && state.scouts) {
      this.cx = home.x;
      this.cy = home.y;
      this.zoom = Math.max(1, Math.min(6, WORLD_SIZE / (state.scouts.range * 2.3)));
    }
    root.querySelector<HTMLElement>('[data-scpick-x]')?.addEventListener('click', () => {
      this.scoutPick = null;
      root.querySelector('.map-pick')?.remove();
      this.draw(state);
    });
    c.onwheel = (e) => {
      e.preventDefault();
      this.zoom = Math.max(1, Math.min(14, this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      this.draw(state);
    };
    // Mouse, pen or finger: drag to pan; two fingers pinch to zoom.
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const spread = () => {
      const [p, q] = [...pts.values()];
      return p && q ? Math.hypot(p.x - q.x, p.y - q.y) : 0;
    };
    c.style.touchAction = 'none';
    // A tap (not a pan, not a pinch) sets her mark, or takes it off when it lands on the mark.
    let tap: { id: number; x: number; y: number; t: number } | null = null;
    const clearBtn = root.querySelector<HTMLElement>('.map-wp-clear')!;
    root.querySelector<HTMLElement>('.map-pz')?.addEventListener('click', () => this.onPuzzle?.());
    root.querySelector<HTMLElement>('[data-mwhere]')?.addEventListener('click', () => this.whereAmI(state)); // forum 45
    this.bindFind(root, state, () => showClear(), typing);
    root.querySelector<HTMLElement>('[data-mhome]')?.addEventListener('click', () => this.onHome?.());
    root.querySelector<HTMLElement>('[data-mfoe]')?.addEventListener('click', () => this.onFoes?.());
    const sailBtn = root.querySelector<HTMLElement>('.map-wp-sail');
    const showClear = () => {
      clearBtn.classList.toggle('hidden', !waypoint());
      sailBtn?.classList.toggle('hidden', !waypoint()); // (in port too: the course is sailed as she casts off, 2026-10-19)
      const nm = sailBtn?.querySelector('.map-wp-name');
      if (nm) nm.textContent = this.markLabel();
    };
    // docs/16 #36: the helmsman takes her to the mark.
    if (sailBtn) sailBtn.onclick = () => {
      const wp = waypoint();
      if (wp) this.onAutosail?.(wp);
    };
    clearBtn.onclick = () => {
      setWaypoint(null);
      showClear();
      this.draw(state);
    };
    c.onpointerdown = (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tap = pts.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
      if (pts.size === 1) this.drag = { x: e.clientX, y: e.clientY, cx: this.cx, cy: this.cy };
      else {
        this.drag = null;
        pinch = spread();
      }
    };
    c.onpointermove = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap = null;
      if (pts.size >= 2) {
        const d = spread();
        if (pinch > 0 && d > 0) {
          this.zoom = Math.max(1, Math.min(14, this.zoom * (d / pinch)));
          this.draw(state);
        }
        pinch = d;
      } else if (this.drag) {
        const k = this.scale();
        this.cx = this.drag.cx - (e.clientX - this.drag.x) / k;
        this.cy = this.drag.cy - (e.clientY - this.drag.y) / k;
        this.draw(state);
      }
    };
    c.onpointerup = (e) => {
      const t = tap;
      tap = null;
      if (t && t.id === e.pointerId && pts.size === 1 && performance.now() - t.t < 600 && Math.hypot(e.clientX - t.x, e.clientY - t.y) <= 8) this.tapAt(state, e.clientX, e.clientY, showClear, e.pointerType === 'touch');
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (!pts.size) this.drag = null;
    };
    c.onpointercancel = c.onpointerleave = (e) => {
      if (tap?.id === e.pointerId) tap = null;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (!pts.size) this.drag = null;
    };
    this.draw(state);
  }

  /** A tap on the chart at a point of the screen: her mark there, or off when the tap lands on it. */
  private tapAt(state: ClientState, clientX: number, clientY: number, after: () => void, finger = false): void {
    const c = this.canvas;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const k = this.scale();
    const x = this.cx + (clientX - r.left - c.clientWidth / 2) / k;
    const y = this.cy + (clientY - r.top - c.clientHeight / 2) / k;
    if (x < 0 || y < 0 || x > WORLD_SIZE || y > WORLD_SIZE) return;
    // A scout's pick takes the tap: she sails there (the server says if it is too far or no water leads there).
    if (this.scoutPick && this.onScoutSend) return this.onScoutSend(this.scoutPick, x, y);
    const cur = waypoint();
    const hit = Math.max(18, Math.min(30, 12 + this.zoom * 2)) / k; // the mark's own size on the screen, in metres
    // A tap on a port's crest takes the port (a finger is wider than the crest: 24 px about it).
    const port = this.layers.has('all') || this.layers.has('ports')
      ? visibleOnChart(state.seen, state.ports).map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).filter((e) => e.d * k <= 24).sort((a, b) => a.d - b.d)[0]?.p
      : undefined;
    if (port && this.onPortCard) return this.onPortCard(port.id); // (its card; the course is its «Плыть сюда»)
    const off = !!cur && Math.hypot(cur.x - x, cur.y - y) < hit;
    if (this.findPick) {
      this.findPick = null;
      this.canvas?.parentElement?.querySelector('.mf-pick')?.remove();
    }
    this.markName = off ? '' : port ? placeName(port.name) : '';
    this.markAt = off ? null : port ? { x: port.x, y: port.y } : { x, y };
    setWaypoint(this.markAt);
    // A finger's mark at sea is the course at once (owner, 2026-10-29: «поставить просто пальцем точку на карту и начать
    // движение»): the helmsman takes her and the chart shuts onto the pill. In port the mark waits for «Плыть».
    if (finger && this.markAt && this.onAutosail && !state.self?.dockedAt) return this.onAutosail(this.markAt);
    after();
    this.draw(state);
  }

  /** «Найти» (Эдуард, forum post 65): every place she knows that has a name (chartfind.ts: never one not found). */
  private places(state: ClientState) {
    return chartPlaces({
      seen: state.seen, discovered: state.discovered, islands: state.islands, ports: state.ports, lights: state.isles?.lights ?? [],
      coves: (state.self?.coves ?? []).map((c) => ({ ...c, name: placeName(c.name) })), enName: (o) => state.enName(o),
    });
  }

  /** The hits for what she typed, from where she is. */
  private findHits(state: ClientState): PlaceHit[] {
    const own = state.ownDisplay;
    return findPlaces(this.places(state), this.findQ, own ? { x: own.x, y: own.y } : null);
  }

  /** How far and which way, in words («12,4 км к северо-востоку»); no ship: nothing. */
  private findWhere(state: ClientState, h: PlaceHit): string {
    if (!state.ownDisplay) return '';
    const d = h.d >= 1000 ? RL('dist.km', { n: dec1(h.d / 1000) }) : RL('dist.m', { n: Math.round(h.d / 10) * 10 });
    return h.d < 60 ? d : L('find.where', { d, dir: DL(`to.${compassKey(h.bearing)}` as 'to.north') });
  }

  private static readonly FIND_ICON: Record<PlaceKind, string> = { port: 'map_port', island: 'tab_isles', light: 'ui_spyglass', cove: 'map_cove' };

  /** The list under the field: the hits, or a word why there are none. */
  private findList(state: ClientState): string {
    if (!this.findQ.trim()) return `<p class="muted mf-none">${esc(L('find.hint'))}</p>`;
    const hits = this.findHits(state);
    if (!hits.length) return `<p class="muted mf-none">${esc(L('find.none'))}</p>`;
    return hits.map((h) => `<button type="button" class="mf-hit${this.findPick?.key === h.key ? ' on' : ''}" role="option" aria-selected="${this.findPick?.key === h.key}" data-mfgo="${esc(h.key)}">${icon(WorldMap.FIND_ICON[h.kind], '', 'ico-sm mf-ico')}<span class="mf-n">${esc(h.name)}</span><span class="mf-k">${esc(L(`find.k.${h.kind}`))}</span><span class="mf-d">${esc(this.findWhere(state, h))}</span></button>`).join('');
  }

  /** The place picked: its name, how far, and «Проложить курс». */
  private findCard(state: ClientState): string {
    const h = this.findPick;
    if (!h) return '';
    const can = h.key.startsWith('p:') ? !!this.onGoal : !!this.onAutosail;
    return `<div class="mf-pick" role="status">${icon(WorldMap.FIND_ICON[h.kind], '', 'ico-sm mf-ico')}<span class="mf-pn"><b>${esc(h.name)}</b><small>${esc(this.findWhere(state, h))}</small></span>${can ? `<button type="button" class="k-btn k-btn--primary k-btn--md mf-sail" data-mfsail title="${esc(L('find.sailTip', { name: h.name }))}">${icon('stat_sails', '', 'k-btn-ico')}<span class="k-btn-l">${esc(L('find.sail'))}</span></button>` : ''}</div>`;
  }

  /** The search over the chart's top left (shut: nothing). */
  private findBar(state: ClientState): string {
    if (!this.findOn) return '';
    return `<div class="map-find" role="search" aria-label="${esc(L('find.aria'))}"><div class="mf-top">${icon('ui_spyglass', '', 'ico-sm mf-lens')}<input id="map-find-q" class="field mf-q" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="40" placeholder="${esc(L('find.ph'))}" aria-label="${esc(L('find.aria'))}" value="${esc(this.findQ)}"><button type="button" class="dc-x mf-x" data-mfx aria-label="${esc(L('find.close'))}" title="${esc(L('find.close'))}">✕</button></div><div class="mf-list" role="listbox">${this.findList(state)}</div>${this.findCard(state)}</div>`;
  }

  /** A hit taken: the chart turned onto it, closer in, her mark there (its name on «Плыть туда»), the card. */
  private pickPlace(state: ClientState, h: PlaceHit): void {
    this.findPick = h;
    this.cx = h.x;
    this.cy = h.y;
    this.zoom = Math.max(this.zoom, 5);
    this.markName = h.name;
    this.markAt = { x: h.x, y: h.y };
    setWaypoint(this.markAt);
  }

  /** The search's field, list, card and ✕. `caret`: she was typing in it before the redraw (its caret then). */
  private bindFind(root: HTMLElement, state: ClientState, after: () => void, caret: number | null): void {
    root.querySelector<HTMLElement>('[data-mfind]')?.addEventListener('click', () => {
      this.findOn = !this.findOn;
      if (!this.findOn) this.findPick = null;
      this.open(root, state);
      if (this.findOn) root.querySelector<HTMLInputElement>('#map-find-q')?.focus();
    });
    const bar = root.querySelector<HTMLElement>('.map-find');
    if (!bar) return;
    const q = bar.querySelector<HTMLInputElement>('#map-find-q')!;
    const list = bar.querySelector<HTMLElement>('.mf-list')!;
    const card = () => {
      bar.querySelector('.mf-pick')?.remove();
      bar.insertAdjacentHTML('beforeend', this.findCard(state));
      bar.querySelector<HTMLElement>('[data-mfsail]')?.addEventListener('click', () => this.sailPick());
    };
    const take = (key: string | undefined) => {
      const h = this.findHits(state).find((x) => x.key === key);
      if (!h) return;
      this.pickPlace(state, h);
      list.innerHTML = this.findList(state);
      card();
      after();
      this.draw(state);
    };
    q.addEventListener('input', () => {
      this.findQ = q.value;
      this.findPick = null;
      list.innerHTML = this.findList(state);
      bar.querySelector('.mf-pick')?.remove();
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        take(this.findHits(state)[0]?.key);
      } else if (e.key === 'Escape' && q.value) {
        e.stopPropagation();
        q.value = this.findQ = '';
        this.findPick = null;
        list.innerHTML = this.findList(state);
        bar.querySelector('.mf-pick')?.remove();
      }
    });
    list.addEventListener('click', (e) => take((e.target as HTMLElement).closest<HTMLElement>('[data-mfgo]')?.dataset.mfgo));
    bar.querySelector<HTMLElement>('[data-mfsail]')?.addEventListener('click', () => this.sailPick());
    bar.querySelector<HTMLElement>('[data-mfx]')?.addEventListener('click', () => {
      this.findOn = false;
      this.findPick = null;
      this.open(root, state);
    });
    if (caret !== null) {
      q.focus();
      q.setSelectionRange(caret, caret);
    }
  }

  /** «Проложить курс» to the place picked: a port's run puts her in (its «Плыть сюда»), elsewhere the helmsman's course. */
  private sailPick(): void {
    const h = this.findPick;
    if (!h) return;
    if (h.key.startsWith('p:') && this.onGoal) return this.onGoal(h.key);
    this.onAutosail?.({ x: h.x, y: h.y });
  }

  /** The bar over the chart while a scout waits for her point: what to do, and «Отмена». */
  /** «Плыть к кладу» on the chart itself (Нефигугум, forum posts 26, 34): the nearest map with a circle (or its scroll in sight) — the log with
   *  the cards lies below the chart on a phone. */
  private tmSail(state: ClientState): string {
    if (!this.onGoal) return '';
    const own = state.ownDisplay;
    const maps = (state.self?.maps ?? []).filter((m) => m.spot || m.r > 0);
    if (!maps.length) return '';
    const d = (m: (typeof maps)[number]) => (own ? (m.spot ? Math.hypot(m.spot[0] - own.x, m.spot[1] - own.y) : Math.hypot(m.x - own.x, m.y - own.y)) : 0);
    const m = maps.sort((a, b) => d(a) - d(b))[0];
    return `<button type="button" class="k-btn k-btn--primary k-btn--md map-tm-sail" data-tmsail="${esc(m.id)}" title="${esc(MP('sailTip'))}">${icon('map_treasure', '', 'k-btn-ico')}<span class="k-btn-l">${esc(MP('sail'))}</span></button>`;
  }

  private pickBar(state: ClientState): string {
    const sc = this.scoutPick ? state.scouts?.list.find((x) => x.id === this.scoutPick) : null;
    if (!sc || !state.scouts) return '';
    return `<div class="map-pick" role="status">${icon('ui_spyglass', '', 'ico-sm')}<span>${esc(LF('pickHint', { name: scoutName(sc), km: Math.round(state.scouts.range / 1000) }))}</span><button type="button" class="btn btn-small" data-scpick-x>${esc(LF('cancel'))}</button></div>`;
  }

  private scale(): number {
    const c = this.canvas!;
    return (Math.min(c.clientWidth, c.clientHeight) / WORLD_SIZE) * this.zoom;
  }

  draw(state: ClientState): void {
    const c = this.canvas;
    if (!c || !c.isConnected) return;
    // Not laid out yet (the window still opening): nothing to scale the chart to.
    if (!c.clientWidth || !c.clientHeight) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = c.clientWidth, H = c.clientHeight;
    const k = this.scale();
    const keep = (v: number, half: number) => (WORLD_SIZE > 2 * half ? Math.max(half, Math.min(WORLD_SIZE - half, v)) : WORLD_SIZE / 2);
    this.cx = keep(this.cx, W / 2 / k);
    this.cy = keep(this.cy, H / 2 / k);
    const tx = (x: number) => (x - this.cx) * k + W / 2;
    const ty = (y: number) => (y - this.cy) * k + H / 2;
    // docs/23 item 73: the chart's layers — on a phone only the essentials (ports, goals, lairs about her level).
    const on = (l: MapLayer) => (l !== 'yards' && this.layers.has('all')) || this.layers.has(l);
    const ownLv = state.self ? shipLevelOf(state.self.loadout) : 1;
    // Painted chart symbols (Higgsfield `icon.map_*`, faction crests); the old ink shapes only while they load.
    const ms = Math.max(20, Math.min(34, 18 + this.zoom * 2));
    const mark = (id: string, x: number, y: number, size = ms, rot = 0): boolean => {
      const art = sprite(id);
      if (!art) return false;
      g.save();
      g.translate(x, y);
      if (rot) g.rotate(rot);
      g.drawImage(art.img, -size / 2, -size / 2, size, size);
      g.restore();
      return true;
    };
    // Labels never pile on each other: the ports and her own mark first, then the rest as they come; a later one that
    // would cover an earlier waits for a closer zoom. They are gathered and laid down over all the marks at the end —
    // the tides' and lookouts' long lines were drawn before the ports and took their names' places (QA, 2026-10-04).
    const queued: { text: string; x: number; y: number; color: string; font: string; align: CanvasTextAlign; prio: number }[] = [];
    // (the fog laid: the names after it are of her goals, over it; a name before it under the fog is not laid at all)
    let fogged = false;
    const label = (text: string, x: number, y: number, color = 'rgba(240,230,200,0.85)', prio = 1) => {
      // One whose mark is off the chart is not drawn at all (it would stand at the edge with nothing under it).
      if (x < -4 || x > W + 4) return;
      if (!fogged && underFog(state.seen, this.cx + (x - W / 2) / k, this.cy + (y - H / 2) / k)) return;
      queued.push({ text, x, y, color, font: g.font, align: g.textAlign, prio });
    };
    const layLabels = () => {
      const placed: [number, number, number, number][] = [];
      for (const q of queued.map((q, i) => ({ q, i })).sort((a, b) => a.q.prio - b.q.prio || a.i - b.i).map((e) => e.q)) {
        g.save();
        g.font = q.font;
        const w = g.measureText(q.text).width;
        // A label by the chart's edge slides inward rather than being cut by it.
        const want = q.align === 'center' ? q.x - w / 2 : q.align === 'right' ? q.x - w : q.x;
        const x0 = w + 8 < W ? Math.max(4, Math.min(W - w - 4, want)) : want;
        const box: [number, number, number, number] = [x0 - 2, q.y - 12, x0 + w + 2, q.y + 4];
        if (!placed.some((b) => box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3])) {
          placed.push(box);
          g.textAlign = 'left';
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.fillText(q.text, x0 + 1, q.y + 1);
          g.fillStyle = q.color;
          g.fillText(q.text, x0, q.y);
        }
        g.restore();
      }
    };
    const chart = sprite('tex.chart');
    g.fillStyle = '#070a0e';
    g.fillRect(0, 0, W, H);
    if (chart) {
      g.globalAlpha = 0.9;
      // The painting is wider than the square world: take its middle square, so the compass rose stays round.
      const iw = chart.img.naturalWidth || chart.img.width, ih = chart.img.naturalHeight || chart.img.height;
      const side = Math.min(iw, ih);
      g.drawImage(chart.img, (iw - side) / 2, (ih - side) / 2, side, side, tx(0), ty(0), WORLD_SIZE * k, WORLD_SIZE * k);
      g.globalAlpha = 1;
    }
    // Grid.
    g.strokeStyle = 'rgba(176,141,87,0.12)';
    g.lineWidth = 1;
    for (let v = 0; v <= WORLD_SIZE; v += 8000) {
      g.beginPath();
      g.moveTo(tx(v), ty(0));
      g.lineTo(tx(v), ty(WORLD_SIZE));
      g.moveTo(tx(0), ty(v));
      g.lineTo(tx(WORLD_SIZE), ty(v));
      g.stroke();
    }
    // The squares of the sea (docs/16 P2), faint: a wash by their level and the level in a corner, a pocket marked.
    if (on('all') && state.sectors.length) {
      const side = SECTOR_SIZE * k;
      const own = state.self ? shipLevelOf(state.self.loadout) : 1;
      g.font = `${Math.round(Math.max(9, Math.min(13, side * 0.16)))}px Inter, sans-serif`;
      g.textAlign = 'left';
      state.sectors.forEach((sec, i) => {
        const sx = i % SECTORS_PER_SIDE, sy = Math.floor(i / SECTORS_PER_SIDE);
        const x = tx(sx * SECTOR_SIZE), y = ty(sy * SECTOR_SIZE);
        if (x > W || y > H || x + side < 0 || y + side < 0) return;
        const t = (sec.l - 1) / 9;
        g.fillStyle = `rgba(${Math.round(90 + 150 * t)},${Math.round(170 - 110 * t)},${Math.round(110 - 60 * t)},0.07)`;
        g.fillRect(x, y, side, side);
        if (side < 26) return;
        const band = bandOf(sec.l);
        g.fillStyle = THREAT_COLOR[threatOf(own, sec.l)];
        g.globalAlpha = 0.55;
        g.fillText(`⚓${band[0]}–${band[1]}${sec.p === 'calm' ? ' ☼' : sec.p === 'wild' ? ' ☠' : ''}`, x + 4, y + Math.max(11, side * 0.18));
        g.globalAlpha = 1;
      });
    }
    // docs/19 E16: a region under the black tide — its squares darkened and hatched in the Choir's sea-green.
    for (const e of on('goals') || on('all') ? state.events : []) {
      if (e.kind !== 'black_tide' || !e.sectors?.length) continue;
      const side = SECTOR_SIZE * k;
      const sq = e.sectors.map((i) => [tx((i % SECTORS_PER_SIDE) * SECTOR_SIZE), ty(Math.floor(i / SECTORS_PER_SIDE) * SECTOR_SIZE)] as const).filter(([x, y]) => x < W && y < H && x + side > 0 && y + side > 0);
      g.fillStyle = 'rgba(3,16,20,0.52)';
      for (const [x, y] of sq) g.fillRect(x, y, side, side);
      g.strokeStyle = 'rgba(46,230,200,0.12)';
      g.lineWidth = 1;
      g.beginPath();
      for (const [x, y] of sq) for (let d = 8; d < side * 2; d += 12) {
        g.moveTo(x + Math.min(d, side), y + Math.max(0, d - side));
        g.lineTo(x + Math.max(0, d - side), y + Math.min(d, side));
      }
      g.stroke();
    }
    // Maelstrom wall.
    g.strokeStyle = 'rgba(142,42,42,0.28)';
    g.lineWidth = 1.2;
    g.strokeRect(tx(2500), ty(2500), (WORLD_SIZE - 5000) * k, (WORLD_SIZE - 5000) * k);
    // Currents (common sailor knowledge).
    g.strokeStyle = 'rgba(143,179,217,0.22)';
    g.fillStyle = 'rgba(143,179,217,0.4)';
    g.lineWidth = 1.2;
    g.lineJoin = 'round';
    for (const cur of on('all') ? state.currents : []) {
      g.beginPath();
      cur.points.forEach(([x, y], i) => (i ? g.lineTo(tx(x), ty(y)) : g.moveTo(tx(x), ty(y))));
      g.stroke();
      // Small chevrons show which way the water runs.
      for (let i = 1; i < cur.points.length; i += 2) {
        const [ax, ay] = cur.points[i - 1], [bx, by] = cur.points[i];
        const mx = tx((ax + bx) / 2), my = ty((ay + by) / 2), a = Math.atan2(ty(by) - ty(ay), tx(bx) - tx(ax));
        g.beginPath();
        g.moveTo(mx + Math.cos(a) * 5, my + Math.sin(a) * 5);
        g.lineTo(mx + Math.cos(a + 2.5) * 5, my + Math.sin(a + 2.5) * 5);
        g.lineTo(mx + Math.cos(a - 2.5) * 5, my + Math.sin(a - 2.5) * 5);
        g.fill();
      }
    }
    // Region names: only regions the captain has entered are named.
    g.textAlign = 'center';
    for (const id of REGION_IDS) {
      const r = REGIONS[id];
      g.font = `${Math.round(Math.max(12, 16 * Math.sqrt(this.zoom)))}px "IM Fell English SC", serif`;
      g.fillStyle = id === state.region ? 'rgba(224,184,98,0.55)' : 'rgba(216,210,196,0.22)';
      // A region's name by the chart's edge slides inward instead of being cut.
      const name = r.name.toUpperCase(), half = g.measureText(name).width / 2, x = tx(r.center[0]);
      const lx = half * 2 + 8 < W && x > 0 && x < W ? Math.max(4 + half, Math.min(W - 4 - half, x)) : x;
      g.fillText(name, lx, ty(r.center[1]));
      // The heat of its lanes (docs/12 P6): raids make the League send escorts and the goods dear.
      const heat = state.raid?.heat[id] ?? 0;
      if (heat >= 10) {
        g.font = `${Math.round(Math.max(11, 12 * Math.sqrt(this.zoom)))}px Inter, sans-serif`;
        g.fillStyle = heat >= 60 ? 'rgba(232,90,64,0.95)' : heat >= 40 ? 'rgba(232,140,64,0.9)' : 'rgba(232,190,110,0.8)';
        g.fillText(L('heatLabel', { n: heat }), lx, ty(r.center[1]) + Math.round(Math.max(14, 18 * Math.sqrt(this.zoom))));
      }
    }
    // One's own caravans (docs/12 P8): the leg under way, dashed, and where she is.
    for (const cv of on('all') ? state.caravans : []) {
      if (cv.path.length > 1) {
        g.setLineDash([6, 5]);
        g.strokeStyle = cv.attack !== null ? 'rgba(224,90,70,0.85)' : 'rgba(111,212,111,0.7)';
        g.lineWidth = 1.5;
        g.beginPath();
        cv.path.forEach(([px, py], i) => (i ? g.lineTo(tx(px), ty(py)) : g.moveTo(tx(px), ty(py))));
        g.stroke();
        g.setLineDash([]);
      }
      g.fillStyle = cv.attack !== null ? '#e05a46' : '#6fd46f';
      g.fillRect(tx(cv.x) - 4, ty(cv.y) - 4, 8, 8);
    }
    // The League convoys she knows of (docs/16 #6): heard of as they sailed, seen, or escorted — the route from port
    // to port dashed, the column where it is, its level and harbour; hers in gold, one under fire in red.
    for (const cv of on('all') ? state.raid?.known ?? [] : []) {
      const col = cv.raided ? '#e05a46' : cv.mine ? '#f2c14e' : '#8fc3e8';
      g.setLineDash([7, 5]);
      g.strokeStyle = cv.raided ? 'rgba(224,90,70,0.8)' : cv.mine ? 'rgba(242,193,78,0.8)' : 'rgba(143,195,232,0.65)';
      g.lineWidth = 1.6;
      g.beginPath();
      cv.route.forEach(([px, py], i) => (i ? g.lineTo(tx(px), ty(py)) : g.moveTo(tx(px), ty(py))));
      g.stroke();
      g.setLineDash([]);
      const [ex, ey] = cv.route[cv.route.length - 1];
      g.strokeStyle = col;
      g.beginPath();
      g.arc(tx(ex), ty(ey), 5, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1;
      g.fillStyle = col;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.rect(tx(cv.x) - 3.5 + (i - 1) * 7, ty(cv.y) - 3.5, 7, 7);
        g.fill();
        g.stroke();
      }
      g.font = '600 11px Inter, sans-serif';
      g.textAlign = 'center';
      label(`${LS('cv.label', { level: cv.level, to: placeName(cv.to) })} · ${LS('cv.hulls', { n: cv.hulls, size: cv.size })}`, tx(cv.x), ty(cv.y) - Math.max(12, ms * 0.8), col); // above her own mark when she sails with it
    }
    // The pirate lairs near her (docs/16 #7): red while its battery stands, gold when open to a landing.
    for (const l of on('lairs') ? (state.wanted?.lairs ?? []).filter((x) => on('all') || Math.abs(x.level - ownLv) <= 2) : []) {
      g.fillStyle = l.open ? '#e8c46a' : l.stormed ? '#777' : l.hp > 0 ? '#b0302a' : '#d08a40';
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.fillRect(tx(l.x) - 5, ty(l.y) - 5, 10, 10);
      g.strokeRect(tx(l.x) - 5, ty(l.y) - 5, 10, 10);
      g.font = '600 11px Inter, sans-serif';
      g.textAlign = 'center';
      if (this.zoom >= 3.5) label(LS('lair.label', { captain: serverText(l.captain), level: l.level }), tx(l.x), ty(l.y) - 9, 'rgba(232,150,130,0.95)');
    }
    // docs/19 D7: the roaming stacks about her, close in only (a small diamond in the ladder's colour; the map stays
    // readable from afar).
    if (on('lairs') && this.zoom >= 2) drawRoamsChart(g, state, tx, ty);
    if (on('ports')) drawWaysChart(g, state, tx, ty, this.zoom); // docs/35: the floating waystations about her, close in
    // Charted islands.
    for (const id of state.discovered) {
      const is = state.islands.get(id);
      if (!is || underFog(state.seen, is.x, is.y)) continue;
      g.beginPath();
      for (let i = 0; i < is.poly.length; i += 2) {
        if (i === 0) g.moveTo(tx(is.poly[i]), ty(is.poly[i + 1]));
        else g.lineTo(tx(is.poly[i]), ty(is.poly[i + 1]));
      }
      g.closePath();
      g.fillStyle = isleFill(is, REGIONS[is.region].strangeness > 0.4); // her kind's colour (docs/18 #27)
      g.fill();
      g.strokeStyle = 'rgba(216,210,196,0.5)';
      g.lineWidth = 0.8;
      g.stroke();
      if (this.zoom > 4 && is.r > 150) {
        g.font = `italic 11px "Cormorant Garamond", serif`;
        g.fillStyle = 'rgba(216,210,196,0.6)';
        g.fillText(placeName(is.name), tx(is.x), ty(is.y) + 3);
      }
    }
    // Batch E of docs/16: the shoals she knows (streamed, or charted from a lookout), the lit lights and their reach,
    // the lookouts, the banks standing above the sea now, and her own buried chests.
    if (on('all') || on('treasure')) this.drawIsles(g, state, tx, ty, k, ms, label, mark, on('all'), on('treasure')); // (her buried chests: «Сокровища», forum post 40)
    // docs/18 III: the zones of one level, the islands' levels, the hidden found, the turtles, the banks under water.
    if (on('all')) drawSupplyRoutes(g, state, tx, ty);
    if (on('lairs')) drawIslesChart(g, state, tx, ty, k, this.zoom, ms, label);
    // Ports: key ports are on every chart; villages only once found.
    // (docs/29: the harbour towns of step 9 — ids `<sea>_t<n>` — are found as the villages are)
    const found = new Set([...state.discovered].map((id) => state.islands.get(id)?.portId ?? state.islands.get(id)?.town));
    const yards = on('yards'); // «Верфи» (Нефигугум, post 26): the ports with a shipyard, its rank and its hulls' ⚓
    // «Тихая гавань» (forum post 49): the hubs' quiet water, faint, under the marks
    if (on('ports')) for (const p of visibleOnChart(state.seen, state.ports)) if (isFerryHub(p.id)) drawHavenRing(g, tx(p.x), ty(p.y), k);
    for (const p of on('ports') || yards ? visibleOnChart(state.seen, state.ports) : []) {
      if (!portKnown(p, found, state.seen)) continue;
      if (!on('ports') && p.shipyardTier <= 0) continue;
      const span = yards && p.shipyardTier > 0 ? yardSpan(p.shipyardTier, p.faction) : null;
      if (span) {
        g.font = '600 11px Inter, system-ui, sans-serif';
        label(L('yard.tag', { tier: p.shipyardTier, span: anchorSpan(span) }), tx(p.x), ty(p.y) + ms * 0.95, '#f0d48e', 0);
      }
      // her mark by her size (a capital, a town, a village, a floating town: the owner's sheet of 2026-10-24), her flag's
      // crest small at its foot; the crest alone while the mark loads
      if (mark(`icon.${portMark(p)}`, tx(p.x), ty(p.y), ms * 0.95)) mark(`icon.faction_${p.faction}`, tx(p.x) + ms * 0.34, ty(p.y) + ms * 0.3, ms * 0.48);
      else if (!mark(`icon.faction_${p.faction}`, tx(p.x), ty(p.y), ms * 0.95)) {
        g.fillStyle = FACTIONS[p.faction].lantern;
        g.fillRect(tx(p.x) - 4, ty(p.y) - 4, 8, 8);
      }
      // a hub of the «Переход» (owner, 2026-10-30, ferry.ts): the brass route badge by its top-right
      if (isFerryHub(p.id)) drawHubMark(g, tx(p.x) - ms * 0.4, ty(p.y) - ms * 0.32, Math.max(6, ms * 0.26));
      g.font = `${this.zoom > 2 ? 13 : 11}px "IM Fell English SC", serif`;
      label(placeName(p.name), tx(p.x), ty(p.y) - ms * 0.55, undefined, 0);
    }
    // The Flying Dutchman's lanterns not yet visited, and his island once she has all five pages (docs/12 P10 #10).
    for (const pg of on('goals') ? state.dutchman?.pages ?? [] : []) {
      if (pg.taken) continue;
      const x = tx(pg.x), y = ty(pg.y);
      g.fillStyle = 'rgba(120,255,160,0.9)';
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, ms * 0.22, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (on('goals') && state.dutchman?.battle) {
      const x = tx(state.dutchman.battle.x), y = ty(state.dutchman.battle.y);
      g.strokeStyle = 'rgba(120,255,160,0.95)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, ms * 0.45, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - ms * 0.25, y - ms * 0.25); g.lineTo(x + ms * 0.25, y + ms * 0.25); g.moveTo(x + ms * 0.25, y - ms * 0.25); g.lineTo(x - ms * 0.25, y + ms * 0.25); g.stroke();
    }
    // The wonders she has found (docs/12 P10 #8): a gold star each.
    for (const w of on('treasure') ? state.wonders?.found ?? [] : []) {
      const x = tx(w.x), y = ty(w.y);
      g.fillStyle = '#e8c46a';
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? ms * 0.14 : ms * 0.32;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.stroke();
      g.fill();
    }
    // Sunken cities and graveyards.
    for (const s of on('goals') ? state.pveSites : []) { // (forum post 40: the sunken cities and graveyards the quests send her to)
      if (!mark(s.kind === 'city' ? 'icon.map_city' : 'icon.map_graveyard', tx(s.x), ty(s.y))) {
        g.strokeStyle = s.kind === 'city' ? '#2ee6c8' : '#a0784f';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(tx(s.x), ty(s.y), Math.max(5, (s.kind === 'city' ? 250 : s.r) * k), 0, Math.PI * 2);
        g.stroke();
      }
      g.font = `italic 11px "Cormorant Garamond", serif`;
      label(placeName(s.name), tx(s.x), ty(s.y) - ms * 0.6, 'rgba(200,220,210,0.9)');
    }
    // World events: a flag on the place, and its title.
    for (const e of on('goals') ? state.events : []) {
      const x = tx(e.x), y = ty(e.y);
      // docs/19 E16: the Choir's invasion — its crest in a sea-green ring, its wave and the minutes; a black tide's
      // region named over its dark squares.
      if (e.kind === 'black_tide') {
        g.font = `italic 13px "Cormorant Garamond", serif`;
        label(INV('inv.tideMark', { h: Math.max(1, Math.ceil((e.endsIn - (performance.now() - state.eventsAt) / 1000) / 3600)) }), x, y - ms * 1.2, 'rgba(120,230,210,0.95)', -1);
        continue;
      }
      if (e.kind === 'invasion') {
        g.strokeStyle = 'rgba(46,230,200,0.85)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, ms * 0.95, 0, Math.PI * 2);
        g.stroke();
        mark('icon.faction_choir', x, y, ms * 1.25);
        const [n, w] = (e.stage ?? '0/3').split('/').map(Number);
        const left = Math.max(1, Math.ceil((e.endsIn - (performance.now() - state.eventsAt) / 1000) / 60));
        g.font = `italic 12px "Cormorant Garamond", serif`;
        // (above the ring and before the ports' names: the port it comes to stands just under it)
        label(n ? INV('inv.mark', { n, w, m: left }) : `${INV('inv.title')} · ${INV('inv.left', { m: left })}`, x, y - ms * 1.1, 'rgba(140,240,220,0.98)', -1);
        continue;
      }
      // A zone boss at sea (docs/21): her own mark, her name and the minutes till she leaves into the fog.
      if (e.kind === 'zone_boss') {
        if (!mark('icon.map_monster', x, y, ms * 1.3)) {
          g.strokeStyle = '#d06a5e';
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(x, y, 12, 0, Math.PI * 2);
          g.stroke();
        }
        const left = Math.max(1, Math.ceil((e.endsIn - (performance.now() - state.eventsAt) / 1000) / 60));
        g.font = `italic 12px "Cormorant Garamond", serif`;
        label(L('zb.left', { name: placeName(e.title), n: left }), x, y + ms * 0.9, 'rgba(255,170,150,0.98)', 0);
        continue;
      }
      if (!mark(e.kind === 'storm_century' ? 'icon.map_storm' : 'icon.map_event', x, y, ms * 1.1)) {
        g.strokeStyle = e.kind === 'epidemic' ? '#d8c94a' : e.kind === 'storm_century' ? '#8fb3d9' : e.kind === 'new_island' ? '#e0874a' : '#d06a5e';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 10, 0, Math.PI * 2);
        g.stroke();
      }
      g.font = `italic 12px "Cormorant Garamond", serif`;
      label(placeName(e.title), x, y + ms * 0.8, 'rgba(240,200,180,0.95)');
    }
    // Maelstroms and weather fronts; the Navigator's forecast shows where storms will be in 10 minutes.
    for (const w of state.whirlpools) {
      if (!mark('icon.map_whirlpool', tx(w.x), ty(w.y), Math.max(ms * 0.9, w.radius * k * 2))) {
        g.strokeStyle = 'rgba(208,106,94,0.7)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(tx(w.x), ty(w.y), Math.max(4, w.radius * k), 0, Math.PI * 2);
        g.stroke();
      }
      g.font = 'italic 11px "Cormorant Garamond", serif';
      label(placeName(w.name), tx(w.x), ty(w.y) - Math.max(ms * 0.5, w.radius * k) - 3, 'rgba(220,140,120,0.9)');
    }
    for (const f of on('all') ? state.fronts : []) {
      const rr = f.r * k;
      const tint = f.kind === 'black_storm' ? '46,230,200' : f.kind === 'storm' ? '150,158,178' : '170,180,185';
      const stain = g.createRadialGradient(tx(f.x), ty(f.y), 0, tx(f.x), ty(f.y), rr);
      stain.addColorStop(0, `rgba(${tint},0.2)`);
      stain.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = stain;
      g.beginPath();
      g.arc(tx(f.x), ty(f.y), rr, 0, Math.PI * 2);
      g.fill();
      if (!mark(f.kind === 'fog' ? 'icon.weather_fog' : f.kind === 'rain' ? 'icon.weather_storm' : 'icon.map_storm', tx(f.x), ty(f.y), ms)) {
        g.font = '10px Inter, sans-serif';
        g.fillStyle = 'rgba(216,210,196,0.7)';
        g.fillText(L(`front.${f.kind}`), tx(f.x), ty(f.y));
      }
      // Where it drifts (docs/16 #10): an arrow for everyone, ten minutes of it; the Navigator's forecast also marks
      // where the storm will be.
      if (f.vx || f.vy) {
        const t = state.forecast ? Math.min(600, f.ttl) : 600;
        const x0 = tx(f.x), y0 = ty(f.y), x1 = tx(f.x + f.vx * t), y1 = ty(f.y + f.vy * t);
        const a = Math.atan2(y1 - y0, x1 - x0), len = Math.max(ms * 0.9, Math.hypot(x1 - x0, y1 - y0));
        const ex = x0 + Math.cos(a) * len, ey = y0 + Math.sin(a) * len;
        const warned = state.frontWarn?.id === f.id;
        g.strokeStyle = warned ? 'rgba(255,122,90,0.95)' : f.kind === 'storm' || f.kind === 'black_storm' ? 'rgba(223,230,240,0.85)' : 'rgba(143,179,217,0.7)';
        g.fillStyle = g.strokeStyle;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x0 + Math.cos(a) * ms * 0.5, y0 + Math.sin(a) * ms * 0.5);
        g.lineTo(ex, ey);
        g.stroke();
        g.beginPath();
        g.moveTo(ex + Math.cos(a) * 7, ey + Math.sin(a) * 7);
        g.lineTo(ex + Math.cos(a + 2.5) * 8, ey + Math.sin(a + 2.5) * 8);
        g.lineTo(ex + Math.cos(a - 2.5) * 8, ey + Math.sin(a - 2.5) * 8);
        g.closePath();
        g.fill();
        g.lineWidth = 1;
        if (state.forecast) mark('icon.map_storm', x1, y1, ms * 0.7);
        if (warned) {
          g.setLineDash([6, 4]);
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x0, y0, rr, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
          g.lineWidth = 1;
          g.font = '600 12px Inter, sans-serif';
          g.textAlign = 'center';
          const n = Math.max(1, Math.round((state.frontWarn!.sec - (performance.now() - state.frontsAt) / 1000) / 60));
          label(LS('front.chart', { n }), x0, y0 + ms * 0.9, 'rgba(255,150,120,0.95)');
        }
      }
    }
    // Market knowledge: every visited port carries the age of what you know about it.
    const now = state.estServerTime();
    const age = (t: number) => {
      const m = Math.max(0, Math.round((now - t) / 60));
      return m < 1 ? L('age.now') : m < 60 ? L('age.min', { n: m }) : L('age.h', { n: Math.round(m / 60) });
    };
    g.textAlign = 'left';
    // (forum post 40: the goods by a port's crest and its prices are the «Порты» layer's)
    for (const it of on('ports') ? state.self?.intel ?? [] : []) {
      const p = state.ports.find((q) => q.id === it.portId);
      if (!p) continue;
      const fresh = Math.max(0.25, 1 - (now - it.t) / 5400); // knowledge fades over ~1.5 h
      // What is dear and cheap there (docs/16 #11): small goods by the crest, faded with the knowledge's age.
      const dm = Math.max(15, Math.min(24, 11 + this.zoom * 2));
      const marked = this.zoom >= 1.3 && !!(it.dear?.length || it.cheap?.length);
      if (marked) demandMarks(g, it, tx(p.x) + ms * 0.55, ty(p.y), dm, fresh);
      // Price notes only at a closer zoom, and only where they fit (under the marks when there are any).
      if (this.zoom < 1.6) continue;
      g.font = '10px Inter, sans-serif';
      label(it.heard ? DL('map.heard', { age: age(it.t) }) : L('prices', { age: age(it.t) }), tx(p.x) + ms * 0.55, ty(p.y) + (marked ? dm * 2.05 + 6 : ms * 0.15), `rgba(143,179,217,${0.85 * fresh})`);
      if (this.zoom > 1.8) {
        it.top.forEach(([good, price], i) => {
          g.fillStyle = `rgba(224,184,98,${0.9 * fresh})`;
          g.fillText(`${GOODS[good].name} ${price}`, tx(p.x) + ms * 0.55, ty(p.y) + (marked ? dm * 2.05 + 6 : ms * 0.15) + 12 + i * 11);
        });
      }
    }
    // Last known positions of notable ships.
    // (forum post 40: a sighting is hearsay — the «Сокровища» layer's, as the tavern's whispers)
    for (const sg of on('treasure') ? state.self?.sightings ?? [] : []) {
      const x = tx(sg.x), y = ty(sg.y);
      const fresh = Math.max(0.3, 1 - (now - sg.t) / 3600);
      g.strokeStyle = sg.kind === 'ghost' ? `rgba(46,230,200,${fresh})` : `rgba(208,106,94,${fresh})`;
      g.globalAlpha = fresh;
      const drawn = mark(sg.kind === 'ghost' ? 'icon.map_monster' : 'icon.omen_red_sky', x, y, ms * 0.85);
      g.globalAlpha = 1;
      if (!drawn) {
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x - 5, y - 5);
        g.lineTo(x + 5, y + 5);
        g.moveTo(x + 5, y - 5);
        g.lineTo(x - 5, y + 5);
        g.stroke();
      }
      g.font = 'italic 11px "Cormorant Garamond", serif';
      label(L('seen', { name: placeName(sg.name), age: age(sg.t) }), x + 8, y - 6, sg.kind === 'ghost' ? `rgba(46,230,200,${fresh})` : `rgba(208,106,94,${fresh})`);
    }
    g.textAlign = 'center';
    // Contract destinations.
    for (const ct of on('goals') ? state.self?.contracts ?? [] : []) {
      const p = state.ports.find((q) => q.id === ct.toPort);
      if (!p) continue;
      if (mark('icon.map_contract', tx(p.x) + ms * 0.6, ty(p.y) - ms * 0.6, ms * 0.8)) continue;
      g.fillStyle = '#d06a5e';
      g.beginPath();
      g.moveTo(tx(p.x), ty(p.y) - 12);
      g.lineTo(tx(p.x) + 6, ty(p.y) - 6);
      g.lineTo(tx(p.x), ty(p.y));
      g.lineTo(tx(p.x) - 6, ty(p.y) - 6);
      g.fill();
    }
    // Extraction sites you hold: a gold square with the stockpile.
    g.font = '11px "Cormorant Garamond", serif';
    for (const st of on('goals') ? state.self?.sites ?? [] : []) {
      g.fillStyle = '#d9b45a';
      g.fillRect(tx(st.x) - 4, ty(st.y) - 4, 8, 8);
      g.fillText(`${GOODS[st.good]?.name ?? st.good.replace('_', ' ')} ${st.stock}/${st.capacity}`, tx(st.x), ty(st.y) + 16);
    }
    // (treasure maps: over the fog, below)
    // The tavern's whispers she paid for (docs/16 #14) and her merchants' runs (#12).
    // (a cache's whisper is the «Сокровища» layer's, forum post 34; a caravan's stays on every chart)
    // (forum post 40: every kind of whisper — a cache's, a caravan's — is the «Сокровища» layer's, not every chart's)
    hearsayMarks(g, on('treasure') ? state.self?.hearsay ?? [] : [], tx, ty, k, ms, now, mark, label, age);
    for (const r of on('ports') || on('goals') ? state.self?.runs ?? [] : []) { // (forum post 40: a run's good by its port)
      const p = state.ports.find((q) => q.id === r.to);
      if (!p) continue;
      mark(`icon.good_${r.good}`, tx(p.x) - ms * 0.62, ty(p.y) - ms * 0.62, ms * 0.7);
      g.font = '600 11px Inter, system-ui, sans-serif';
      label(DL('map.run', { good: GOODS[r.good].name, min: Math.max(0, Math.ceil((r.deadline - now) / 60)) }), tx(p.x), ty(p.y) + ms * 0.95, '#f0d48e');
    }
    for (const w of on('goals') || on('treasure') ? state.self?.wrecks ?? [] : []) { // (forum post 40: the divers' wrecks, light blue, are goals)
      g.strokeStyle = '#78bec8';
      g.fillStyle = '#78bec8';
      if (!mark('icon.map_wreck', tx(w.x), ty(w.y), ms * 0.85)) {
        g.beginPath();
        g.moveTo(tx(w.x) - 4, ty(w.y) - 4);
        g.lineTo(tx(w.x) + 4, ty(w.y) + 4);
        g.moveTo(tx(w.x) + 4, ty(w.y) - 4);
        g.lineTo(tx(w.x) - 4, ty(w.y) + 4);
        g.stroke();
      }
      label(L('wreck', { name: placeName(w.name), depth: w.depth }), tx(w.x), ty(w.y) + ms * 0.75, '#9fd0d8');
    }
    // Hidden coves you know.
    for (const c of on('all') ? state.self?.coves ?? [] : []) {
      if (!mark('icon.map_cove', tx(c.x), ty(c.y), ms * 0.85)) {
        g.fillStyle = '#6fbf8f';
        g.beginPath();
        g.arc(tx(c.x), ty(c.y), 4, 0, Math.PI * 2);
        g.fill();
      }
      label(placeName(c.name), tx(c.x), ty(c.y) - ms * 0.55, '#8fd0a8');
    }
    if (on('all')) drawMines(g, state, tx, ty, this.zoom, ms, mark, label); // the mines and their flags (docs/17 H3)
    if (on('all') || on('goals')) drawCitadelsChart(g, state, tx, ty, this.zoom, ms, mark, label); // the citadels and their holders (docs/19 E4)
    if (on('all')) drawHeroSites(g, state, tx, ty, this.zoom, ms, mark, label); // guilds, artifact merchants, drowned shrines (docs/17 H5)
    if (on('lairs')) drawAdvChart(g, state, tx, ty, this.zoom, ms, mark, label); // the guards and the things on the map (docs/17 H4)
    if (on('lairs')) this.drawBeastLairs(g, state, tx, ty, ms, label); // the creature lairs she has seen, a beaten one's return (forum post 40)
    // The fog of war (owner, 2026-10-17; render/fog.ts): the sea she has not seen lies under a slow mist — its islands,
    // ports, lairs and the sea's things with it (their names too: laid down later, they are dropped there). Her goals,
    // her group, her mark, her scouts and her ship stand over it: a quest into the fog still leads there.
    drawFog(g, state.seen, state.seenVer, { x0: this.cx - W / 2 / k, y0: this.cy - H / 2 / k, k, w: W, h: H, time: performance.now() / 1000 });
    fogged = true;
    // docs/40: the Blighted Sea — a green disc and its name, over the fog as her goals are (it is on her chart from the
    // day the green water takes her; nothing for any other captain).
    if (state.self?.blight) drawBlightChart(g, state.self.blight, tx, ty, k, true);
    // Under her fog (Нефигугум, post 26: «новичку надо хотя бы примерно видеть, куда плыть»): a hub of the «Переход» as
    // a dim ⇄ with «Неизвестный порт-узел» — never its name (post 24: an unknown port is not told; the ferry's list keeps
    // it shut till she finds it, ferry.ts). An undiscovered yard is not drawn at all (Эдуард, forum post 68: «вы полностью
    // убили дух исследований»): it comes onto «Верфи» once found, or with the sea's chart bought in port (server ports.ts).
    if (on('ports')) for (const p of state.ports) {
      if (!underFog(state.seen, p.x, p.y) || !isFerryHub(p.id)) continue;
      g.save();
      g.globalAlpha = 0.6;
      drawHubMark(g, tx(p.x), ty(p.y), Math.max(7, ms * 0.3));
      g.restore();
      g.font = `${this.zoom > 2 ? 12 : 11}px "IM Fell English SC", serif`;
      label(L('hub.unknown'), tx(p.x), ty(p.y) - Math.max(12, ms * 0.5), 'rgba(232,196,106,0.7)', 2);
    }
    // Treasure maps (Нефигугум, forum posts 26 and 34): the «Сокровища» layer, over the fog as her goals are — each
    // map's search circle (dashed gold, a breath of gold within, the chest at its middle, «Клад: …»). The exact spot is
    // never drawn: it is a scroll on the water, found in the world (render/treasurescroll.ts). Only a circle drawn to a
    // point (Legend Seeker, the full legendary set) is a red ✕; a cursed map's needle draws nothing.
    for (const m of on('treasure') ? state.self?.maps ?? [] : []) {
      if (m.r < 0) continue;
      const x = tx(m.x), y = ty(m.y);
      const gold = m.tier >= 3 ? '#e8c65a' : '#d9b45a';
      if (m.r === 0) {
        g.save();
        g.fillStyle = 'rgba(10,8,6,0.55)';
        g.beginPath();
        g.arc(x, y, ms * 0.62, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = gold;
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        mark('icon.map_treasure', x, y, ms * 0.9);
        g.save();
        g.lineCap = 'round';
        const c = ms * 0.3;
        for (const [w, col] of [[5, 'rgba(10,8,6,0.85)'], [2.6, '#d8402e']] as const) {
          g.strokeStyle = col;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(x - c, y - c); g.lineTo(x + c, y + c);
          g.moveTo(x + c, y - c); g.lineTo(x - c, y + c);
          g.stroke();
        }
        g.restore();
        g.font = `600 ${this.zoom > 2 ? 13 : 12}px Inter, system-ui, sans-serif`;
        label(L('tm.label', { place: tmPlace(m) }), x, y - ms * 0.8, m.tier >= 3 ? '#f2d27a' : '#f0d48e', 0);
        continue;
      }
      const rr = Math.max(10, m.r * k);
      g.save();
      const area = g.createRadialGradient(x, y, 0, x, y, rr);
      area.addColorStop(0, 'rgba(217,180,90,0.05)');
      area.addColorStop(0.75, 'rgba(217,180,90,0.13)');
      area.addColorStop(1, 'rgba(217,180,90,0.22)');
      g.fillStyle = area;
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
      g.setLineDash([7, 5]);
      g.lineDashOffset = -(now * 6) % 12; // (a slow march round the ring: it reads as a place to search, not a coast)
      g.strokeStyle = 'rgba(10,8,6,0.6)';
      g.lineWidth = 3.4;
      g.stroke();
      g.strokeStyle = gold;
      g.lineWidth = 1.8;
      g.stroke();
      g.restore();
      mark('icon.map_treasure', x, y, ms * 0.85);
      g.font = `600 ${this.zoom > 2 ? 13 : 12}px Inter, system-ui, sans-serif`;
      label(L('tm.label', { place: tmPlace(m) }), x, y - ms * 0.7, m.tier >= 3 ? '#f2d27a' : '#f0d48e', 0);
      if (rr > ms * 2.2) {
        g.font = '600 11px Inter, system-ui, sans-serif';
        label(L('tm.search', { m: Math.round(m.r) }), x, y + ms * 0.75, 'rgba(240,212,142,0.85)', 0);
      }
    }
    drawScouts(g, state.scouts, state.scoutsAt, tx, ty, ms * 0.7);
    // A scout's pick: her reach from the island, a dashed ring.
    if (this.scoutPick && state.scouts?.home) {
      g.save();
      g.setLineDash([6, 6]);
      g.strokeStyle = 'rgba(150,215,225,0.75)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(tx(state.scouts.home.x), ty(state.scouts.home.y), state.scouts.range * k, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    // Tasks of the sea: the nest's reach in orange, and its name, time and tally.
    const gone = (performance.now() - state.tasksAt) / 1000;
    for (const t of on('goals') ? state.tasks : []) {
      const x = tx(t.x), y = ty(t.y);
      // Nests in orange, wreck fields in the teal of the sea's salvage.
      const [cr, cg, cb] = t.kind === 'wreck' ? [80, 200, 190] : t.kind === 'haunt' ? [170, 130, 230] : [232, 140, 64];
      g.strokeStyle = t.done ? 'rgba(150,150,150,0.6)' : `rgba(${cr},${cg},${cb},0.9)`;
      g.fillStyle = t.done ? 'rgba(120,120,120,0.08)' : `rgba(${cr},${cg},${cb},0.12)`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, Math.max(7, t.r * k), 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (!mark(t.kind === 'wreck' ? 'icon.map_wreck' : t.kind === 'haunt' ? 'icon.map_monster' : 'icon.omen_red_sky', x, y, ms * 0.9)) {
        g.fillStyle = t.kind === 'wreck' ? '#50c8be' : t.kind === 'haunt' ? '#aa82e6' : '#e88c40';
        g.font = '700 14px Inter, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('!', x, y + 5);
      }
      g.font = '600 11px Inter, system-ui, sans-serif';
      const m = Math.max(0, Math.ceil((t.endsIn - gone) / 60));
      label(`${serverText(taskName(t.kind, t.island))} · ${t.done ? L('taskDone') : L('taskRow', { m, k: t.mine, n: t.need })}`, x, y + ms * 0.9, t.done ? '#b8b8b8' : t.kind === 'wreck' ? '#8fe0d8' : t.kind === 'haunt' ? '#c9b0f0' : '#f2b27a');
    }
    // Where the quests point: a gold mark and the quest's name.
    for (const q of on('goals') ? state.self?.quests ?? [] : []) {
      if (!q.target) continue;
      const x = tx(q.target.x), y = ty(q.target.y);
      if (!mark('icon.goal', x, y, ms)) {
        g.fillStyle = '#e0b862';
        g.beginPath();
        g.moveTo(x, y - 8);
        g.lineTo(x + 6, y);
        g.lineTo(x, y + 8);
        g.lineTo(x - 6, y);
        g.closePath();
        g.fill();
      }
      g.font = '600 11px Inter, system-ui, sans-serif';
      label(serverText(q.name), x, y + ms * 0.8, '#f0d48e');
    }
    // Your islands: a gold flag.
    for (const h of on('goals') ? state.holdings.mine : []) {
      g.fillStyle = '#e0b862';
      g.beginPath();
      g.moveTo(tx(h.x), ty(h.y) - 12);
      g.lineTo(tx(h.x) + 9, ty(h.y) - 8);
      g.lineTo(tx(h.x), ty(h.y) - 4);
      g.closePath();
      g.fill();
      g.fillRect(tx(h.x) - 1, ty(h.y) - 12, 2, 12);
      label(placeName(h.name), tx(h.x), ty(h.y) + 12, '#e0b862');
    }
    // Your group.
    g.font = '12px serif';
    for (const m of state.party?.members ?? []) {
      if (m.name === state.self?.name || m.docked) continue;
      const col = m.online ? '#7fd08a' : 'rgba(127,208,138,0.45)';
      g.fillStyle = col;
      g.fillRect(tx(m.x) - 4, ty(m.y) - 4, 8, 8);
      label(m.name, tx(m.x), ty(m.y) - 9, col);
    }
    // Captains looking for company (docs/16 #31): a pennant in the goal's colour, the goal and levels under it.
    for (const e of on('all') ? state.lfg : []) {
      if (!e.goal || e.x === undefined || e.y === undefined) continue;
      const x = tx(e.x), y = ty(e.y);
      drawLfgFlag(g, x, y, e.goal, 1.3);
      if (this.zoom >= 2) label(`${e.name} · ${lfgLabel(`${e.goal}:${e.lo}-${e.hi}`) ?? ''}`, x, y + 12, e.fits === false ? 'rgba(200,190,170,0.6)' : '#efe1b8');
    }
    // Groupmates' signal flags (docs/16 #35): a pennant and a ring pulsing out while it lasts.
    for (const sg of liveSignals(state)) {
      drawSignalFlag(g, tx(sg.x), ty(sg.y), sg.kind, sg.age, 1.4, sg.intent);
      label(`${sg.from}: ${signalName(sg.kind, sg.intent)}`, tx(sg.x), ty(sg.y) - 20, '#efe1b8');
    }
    // Her guards hired at sea (owner, 2026-10-25): a gold ring and «Охрана · 12:34» over each.
    for (const e of state.hire?.escorts ?? []) {
      const live = state.ships.get(e.id);
      const x = tx(live ? live.cur.x : e.x), y = ty(live ? live.cur.y : e.y);
      g.strokeStyle = '#e8c46a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, Math.max(5, ms * 0.32), 0, Math.PI * 2);
      g.stroke();
      const left = Math.max(0, Math.ceil(e.until - state.estServerTime()));
      label(LHIRE('hr.mapLabel', { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }), x, y - Math.max(10, ms * 0.6), '#e8c46a', 0);
    }
    // Her own mark: a dashed course from the ship, a gold pennant on a pole in a pulsing ring, and the range.
    const wp = waypoint();
    const own = state.ownDisplay;
    // Reached while the chart is open: its button goes too.
    c.parentElement?.querySelector('.map-wp-clear')?.classList.toggle('hidden', !wp);
    // Her course (Нефигугум, post 24, topic 7: «не хватает моего отображения маршрута … на глобальной карте»): the way
    // the helmsman planned round the land — a run to her mark, a goal's, a hub's «Переход» — the sea's dashed gold line
    // from her ship along its turns to its end, a ring there and a pill with where to and how far by that way.
    const course = own ? courseOf(state) : null;
    const ahead = course && own ? courseAhead(course, own.x, own.y) : null;
    let pill: { text: string; x: number; y: number } | null = null;
    if (course && ahead) {
      g.save();
      g.globalAlpha = course.paused ? 0.55 : 1;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.setLineDash([7, 6]);
      g.beginPath();
      ahead.pts.forEach(([x, y], i) => (i ? g.lineTo(tx(x), ty(y)) : g.moveTo(tx(x), ty(y))));
      g.strokeStyle = 'rgba(5,8,10,0.7)';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = 'rgba(232,196,106,0.95)';
      g.lineWidth = 2;
      g.stroke();
      g.setLineDash([]);
      const ex = tx(course.to.x), ey = ty(course.to.y);
      g.strokeStyle = '#e8c46a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(ex, ey, Math.max(6, ms * 0.36), 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#e8c46a';
      g.beginPath();
      g.arc(ex, ey, 2.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
      const hub = state.voyage?.ferry ? state.ports.find((p) => p.id === state.voyage!.ferry) : undefined;
      const rt = state.route?.view;
      // (a place under her fog is not named: a mark in the mist says only «your mark»)
      const named = hub?.name ?? (rt?.name || null) ?? (underFog(state.seen, course.to.x, course.to.y) ? null : courseName(state, course.to));
      const d = ahead.left;
      const dist = d >= 1000 ? RL('dist.km', { n: dec1(d / 1000) }) : RL('dist.m', { n: Math.round(d / 10) * 10 });
      pill = { text: `${named ? placeName(named) : L('course.mark')} · ${dist}`, x: ex, y: ey - Math.max(14, ms * 0.75) };
    }
    if (own) drawBoatsMini(g, state.self?.boats, state.estServerTime(), tx, ty, own); // «Шлюпы с острова» (owner, 2026-11-02)
    if (wp) {
      const x = tx(wp.x), y = ty(wp.y);
      if (own && !course) {
        g.save();
        g.setLineDash([5, 6]);
        g.strokeStyle = 'rgba(232,196,106,0.75)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(tx(own.x), ty(own.y));
        g.lineTo(x, y);
        g.stroke();
        g.restore();
      }
      g.strokeStyle = 'rgba(232,196,106,0.9)';
      g.fillStyle = 'rgba(232,196,106,0.14)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, ms * 0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#e8c46a';
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y + ms * 0.12);
      g.lineTo(x, y - ms * 0.62);
      g.lineTo(x + ms * 0.42, y - ms * 0.47);
      g.lineTo(x, y - ms * 0.3);
      g.closePath();
      g.stroke();
      g.fill();
      g.beginPath();
      g.arc(x, y + ms * 0.12, 2.5, 0, Math.PI * 2);
      g.fill();
      const d = own ? Math.hypot(wp.x - own.x, wp.y - own.y) : 0;
      g.font = '600 12px Inter, system-ui, sans-serif';
      g.textAlign = 'center';
      if (!pill || Math.hypot(wp.x - course!.to.x, wp.y - course!.to.y) > 600) label(L('wp.label', { d: d >= 1000 ? RL('dist.km', { n: dec1(d / 1000) }) : RL('dist.m', { n: Math.round(d / 10) * 10 }) }), x, y + ms * 0.95, '#f0d48e', 0);
    }
    // «Найти» (forum post 65): the place found ringed in gold, its name over it
    const fp = this.findPick;
    if (fp) {
      const x = tx(fp.x), y = ty(fp.y), r = Math.max(16, ms * 1.1);
      g.save();
      for (const [w, col] of [[5, 'rgba(8,6,4,0.7)'], [2.2, '#f0d48e']] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
      g.font = `${this.zoom > 2 ? 14 : 12}px "IM Fell English SC", serif`;
      label(fp.name, x, y - r - 8, '#f0d48e', 0);
    }
    layLabels();
    // the course's pill over all the names: dark, gold-edged, readable on a phone
    if (pill) {
      g.save();
      g.font = '600 12px Inter, system-ui, sans-serif';
      const w = g.measureText(pill.text).width + 16, h = 22;
      const x0 = Math.max(4, Math.min(W - w - 4, pill.x - w / 2)), y0 = Math.max(4, Math.min(H - h - 4, pill.y - h / 2));
      g.fillStyle = 'rgba(12,10,6,0.86)';
      g.strokeStyle = 'rgba(232,196,106,0.85)';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(x0, y0, w, h, 11);
      g.fill();
      g.stroke();
      g.fillStyle = '#f0d48e';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(pill.text, x0 + 8, y0 + h / 2 + 0.5);
      g.restore();
    }
    // You.
    if (own) {
      // What your lookouts can see: a soft pool of light around you.
      const sight = g.createRadialGradient(tx(own.x), ty(own.y), 0, tx(own.x), ty(own.y), Math.max(12, 2200 * k));
      sight.addColorStop(0, 'rgba(240,230,200,0.12)');
      sight.addColorStop(1, 'rgba(240,230,200,0)');
      g.fillStyle = sight;
      g.beginPath();
      g.arc(tx(own.x), ty(own.y), Math.max(12, 2200 * k), 0, Math.PI * 2);
      g.fill();
      // Her own marker (forum 45: «сделать заметнее»): bigger, on a dark disc in a bright gold ring with a glow — the
      // last thing drawn, over every icon and name even with «Всё»; «Где я» sends rings out of it a while.
      const ox = tx(own.x), oy = ty(own.y), big = ms * 1.6;
      const now = performance.now();
      if (now < this.pulseUntil) {
        const t = 1 - (this.pulseUntil - now) / WHERE_PULSE_MS;
        for (const ph of [0, 0.33, 0.66]) {
          const f = (t * 3 + ph) % 1;
          g.save();
          g.strokeStyle = `rgba(255,226,140,${(1 - f) * 0.9})`;
          g.lineWidth = 3;
          g.beginPath();
          g.arc(ox, oy, big * 0.55 + f * big * 1.6, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }
      g.save();
      g.shadowColor = 'rgba(255,214,110,0.95)';
      g.shadowBlur = 14;
      g.fillStyle = 'rgba(12,10,8,0.82)';
      g.beginPath();
      g.arc(ox, oy, big * 0.56, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 10;
      g.strokeStyle = '#ffe08a';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
      g.save();
      g.strokeStyle = 'rgba(10,8,6,0.9)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(ox, oy, big * 0.56 + 2.2, 0, Math.PI * 2);
      g.stroke();
      g.restore();
      if (!mark('icon.map_ship', ox, oy, big * 0.95, own.heading)) {
        g.save();
        g.translate(tx(own.x), ty(own.y));
        g.rotate(own.heading);
        g.fillStyle = '#f0e6c8';
        g.beginPath();
        g.moveTo(0, -9);
        g.lineTo(6, 7);
        g.lineTo(-6, 7);
        g.closePath();
        g.fill();
        g.restore();
      }
    }
  }
}

/** A treasure map's place for «Клад: …»: the island of «Stained map — Isle», else the map's own name. */
function tmPlace(m: { name: string; kind: string; place?: string }): string {
  if (m.place) return placeName(m.place);
  const i = m.name.indexOf(' — ');
  return placeName(i >= 0 && (m.kind === 'circle' || m.kind === 'player') ? m.name.slice(i + 3) : m.name);
}
