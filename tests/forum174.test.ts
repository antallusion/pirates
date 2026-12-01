// Forum post 174 (2026-12-01, Эдуард): «Нужно в этом задании найти 40 новых островов, это просто немыслимо на такой карте
// найти пропущенные острова … Компания тоже встала … эти острова не пошли почему-то в счёт открытых» — hidden islands
// charted by a lookout, a watchtower, a map or an obelisk count for «chart N islands» (a common island off a bought chart
// does not), and the step points at the nearest island not yet on her chart.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, makeGame } from './helpers.ts';

test('a hidden island charted counts for «chart N islands»; a common island charted off a chart does not', () => {
  const { game } = makeGame();
  join(game, 'Chart Keeper').push({ t: 'undock' });
  const s = game.sessionByName('Chart Keeper')!;
  const p = s.profile!;
  p.level = 50;
  p.quests.active.push({ id: 'q_last_leaf', step: 0, progress: 0, startedAt: game.now });
  const q = () => p.quests.active.find((x) => x.id === 'q_last_leaf')!;
  const isles = game.world.islands;
  const hidden = isles.find((i) => i.hidden && !i.minor && !s.discovered.has(i.id));
  const common = isles.find((i) => !i.hidden && !i.minor && !i.raft && !i.slot && !s.discovered.has(i.id));
  assert.ok(hidden && common, 'a hidden and a common island to chart');
  game.chartIsland(s, common!);
  assert.equal(q().progress, 0, 'a common island off a bought chart: not her finding');
  game.chartIsland(s, hidden!);
  assert.equal(q().progress, 1, 'a hidden island found: counted');
  game.chartIsland(s, hidden!);
  assert.equal(q().progress, 1, 'once');
});

test('the «chart N islands» step points at the nearest island not yet on her chart', () => {
  const { game } = makeGame();
  join(game, 'Chart Seeker').push({ t: 'undock' });
  const s = game.sessionByName('Chart Seeker')!;
  const p = s.profile!;
  p.level = 50;
  p.quests.active.push({ id: 'q_last_leaf', step: 0, progress: 0, startedAt: game.now });
  const t = game.questTargets(s).q_last_leaf;
  assert.ok(t && t.island !== undefined, 'a target');
  const is = game.world.islands[t.island!];
  assert.ok(!s.discovered.has(is.id) && !is.hidden && !is.minor, 'an island not yet charted');
  const ship = s.ship!;
  const dOf = (i: { x: number; y: number }) => Math.hypot(i.x - ship.state.x, i.y - ship.state.y);
  for (const i of game.world.islands) if (!i.minor && !i.raft && !i.hidden && !i.slot && !s.discovered.has(i.id)) assert.ok(dOf(i) >= dOf(is) - 1e-6, 'the nearest');
  game.chartIsland(s, is);
  assert.notEqual(game.questTargets(s).q_last_leaf?.island, is.id, 'charted: the next one');
});
