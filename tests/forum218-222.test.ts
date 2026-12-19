import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lairIsland } from '../server/src/game/wanted.ts';
import type { RegionId } from '../shared/src/world/regions.ts';
import type { Island } from '../shared/src/world/worldgen.ts';
import type { Game } from '../server/src/game/Game.ts';
import { buyIsland, clearOutposts, ownIsland, settleRefugees } from '../server/src/game/estate.ts';
import { medicineProgress, stepHoldings } from '../server/src/game/holdings.ts';
import type { PlayerSession } from '../server/src/game/player.ts';
import type { ShipEntity } from '../server/src/game/ship.ts';
import { join, makeGame, onHull, offCoast, type FakeConn } from './helpers.ts';
import { campaignOf } from '../server/src/game/campaign.ts';

let clock = 20_000 * 86_400_000;

function world(): Game {
  const { game } = makeGame();
  clock = 20_000 * 86_400_000;
  game.wallNow = () => clock;
  clearOutposts(game);
  return game;
}

function captain(game: Game, name: string): { c: FakeConn; s: PlayerSession; ship: ShipEntity } {
  const c = join(game, name);
  const s = game.sessionByName(name)!;
  onHull(game, s.ship!, 'brig', 5);
  s.profile!.gold = 2_000_000;
  return { c, s, ship: s.ship! };
}

/** Puts a ship at sea just off an island's shore. */
function offShore(game: Game, ship: ShipEntity, is: Island): void {
  ship.docked = null;
  assert.ok(offCoast(game, ship, is), 'water off its coast'); // (owner, 2026-10-22: her hull within thirty metres of its coast — reach.ts)
  ship.state.speed = 0;
  ship.region = is.region;
  game.grid.upsert(ship.id, ship.state.x, ship.state.y);
}

function wildIsland(game: Game, region: RegionId, pred: (is: Island) => boolean = () => true): Island {
  const is = game.world.islands.find((i) => !i.portId && i.region === region && i.radius > 150 && pred(i) && !game.holdings.get(game, i.id) && !lairIsland(game, i.id));
  assert.ok(is, `a wild island in ${region}`);
  return is!;
}

function owner(game: Game, name = 'Isle Owner'): { c: FakeConn; s: PlayerSession; ship: ShipEntity; home: Island } {
  const cap = captain(game, name);
  const home = wildIsland(game, 'gravewater');
  offShore(game, cap.ship, home);
  assert.equal(buyIsland(game, cap.s, home.id), null);
  return { ...cap, home };
}


test('219 hourly medicine reaches the island store without an extra building', () => {
  const game = world(), {s} = owner(game);
  s.profile!.refugees = 5;
  settleRefugees(game, s);
  const h = ownIsland(game,s.accountId)!;
  h.residents = [{...h.residents![0], prof:'herbalist'}];
  h.store = {};
  h.lastWork = clock;
  for(let n=1;n<=24;n++) {
    clock += 3600000;
    for(let i=0;i<10;i++){game.now++;stepHoldings(game);}
    assert.equal(h.store.medicine ?? 0,Math.floor(n/12));
    const info=medicineProgress(game,h);
    assert.equal(info.work,n%12);assert.equal(info.left,(12-n%12)*3600);assert.equal(info.full,false);
  }
});
for (const mode of ['pass','seize','empty','other']) test('221 sailing from port ' + mode, () => {
  const game=world(), {s,ship}=captain(game,'Cargo Tester');
  const q=campaignOf(game).quests.find(q=>q.id==='c05_09')!;
  const step=q.steps.findIndex(x=>x.type==='customs');
  assert.ok(step>=0);
  const rec={id:q.id,step,progress:0,startedAt:game.now};
  s.profile!.quests.active=mode==='other'?[]:[rec];
  ship.docked=game.world.ports.find(p=>p.faction!=='crown')!.id;
  ship.cargo=mode==='empty'?{}:{dreamleaf:3};
  game.rng.chance = () => mode!=='pass';
  assert.equal(game.undock(s),null);
  assert.equal(rec.step,step+(mode==='pass'?1:0));
  assert.equal(ship.cargo.dreamleaf??0,mode==='seize'||mode==='empty'?0:3);
});

