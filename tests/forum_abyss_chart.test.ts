// Forum, 2026-12-01 (Эдуард, level 63, after the fix of post 174): «Не сработало для меня — всё равно отправляет к границе
// Бездны!» He had charted all 1293 islands of the open sea; the seven left lay in the Abyss, past the Maelstrom Wall that
// only the Last Leaf opens — and the Last Leaf's first step is «chart forty islands». The islands behind a Wall she may not
// cross are neither counted as left to chart nor pointed at: with none else left, the step is counted.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abyssCleared } from '../server/src/game/abyss.ts';
import { chartableLeft, questEvent } from '../server/src/game/quests.ts';
import { join, makeGame } from './helpers.ts';

test('a captain who charted the whole open sea: the Abyss islands do not hold the Last Leaf, and no arrow points past the Wall', () => {
  const { game } = makeGame();
  join(game, 'Atlas Done').push({ t: 'undock' });
  const s = game.sessionByName('Atlas Done')!;
  const p = s.profile!;
  p.level = 63;
  const abyss = game.world.islands.filter((i) => i.region === 'the_abyss' && !i.minor && !i.raft && !i.hidden && !i.slot);
  assert.ok(abyss.length > 0, 'islands in the Abyss');
  for (const i of game.world.islands) if (i.region !== 'the_abyss') s.discovered.add(i.id);
  assert.equal(abyssCleared(game, s), false, 'the Wall is shut to her');
  assert.equal(chartableLeft(game, s), 0, 'nothing left she may chart');
  p.quests.active.push({ id: 'q_last_leaf', step: 0, progress: 0, startedAt: game.now });
  assert.equal(game.questTargets(s).q_last_leaf?.island, undefined, 'no island past the Wall to point at');
  questEvent(game, s, { k: 'chart' }); // any quest event of hers
  const q = p.quests.active.find((x) => x.id === 'q_last_leaf');
  assert.ok(!q || q.step >= 1, 'the chart step is counted');
  // past the Wall (the Last Leaf done), the Abyss's islands are hers to chart again
  p.quests.done.push('q_last_leaf');
  assert.equal(abyssCleared(game, s), true);
  assert.ok(chartableLeft(game, s) >= abyss.length - 1);
});
