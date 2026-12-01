// The opening's «Портовые лавки» (2026-12-01, the owner in the 3D game: «нанял матросов … квест не сдаётся»): men signed
// on for the ship's army count for «buy guns at the yard or sign on hands at the tavern», as the tavern's desk does.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questEvent } from '../server/src/game/quests.ts';
import { join, makeGame } from './helpers.ts';

test('the opening: men signed on for the army count for the guns-or-hands step', () => {
  const { game } = makeGame();
  join(game, 'Arms Probe');
  const s = game.sessionByName('Arms Probe')!;
  const q = () => s.profile!.quests.active.find((x) => x.id === 'c01_01');
  assert.ok(q(), 'the opening taken');
  q()!.step = 2; // «Купите пушки на верфи или наймите матросов в таверне»
  q()!.progress = 0;
  questEvent(game, s, { k: 'recruit', n: 0 });
  assert.equal(q()!.step, 2, 'nobody signed on: nothing');
  questEvent(game, s, { k: 'recruit', n: 3 });
  assert.equal(q()!.step, 3, 'men for the army: the step is done');
});
