import { randomUUID } from 'node:crypto';
import type { Game } from './Game.ts';
import type { PlayerSession } from './player.ts';
import type { Port } from '../../../shared/src/world/worldgen.ts';
import type { GoodId } from '../../../shared/src/data/goods.ts';
import { GOOD_IDS, GOODS } from '../../../shared/src/data/goods.ts';
import { ownGood, ownStockOf } from './ownstock.ts';
import { holdFree, unitVolume } from './buyfail.ts';
import { quoteBuy } from './economy.ts';
import { priceMods, trade } from './ports.ts';
import { levyFor } from './empires.ts';
import type { BasketLine, ClientMsg } from '../../../shared/src/protocol.ts';

type Offer = { id: string; port: string; expires: number; rows: BasketLine[] };
const offers = new WeakMap<PlayerSession, Offer>();
function calculate(game: Game,s: PlayerSession,port: Port,items: {good: GoodId;qty: number}[]): BasketLine[] | null {
  if(!Array.isArray(items)||!items.length||items.length>12)return null;
  const ship=s.ship!,p=s.profile!,mods=priceMods(ship,port,p,game.now,game);
  let room=holdFree(ship),gold=p.gold;
  const seen=new Set<GoodId>(),rows: BasketLine[]=[];
  for(const item of items){
    if(!item||!GOOD_IDS.includes(item.good)||seen.has(item.good)||!Number.isInteger(item.qty)||item.qty<1||item.qty>500)return null;
    const {good,qty}=item;
    seen.add(good);
    const gm=ownGood(game,p,port,good);
    const allowed=gm&&(!GOODS[good].contraband||(port.blackMarket&&!ship.hasFlag('honest_merchant')));
    const unit=unitVolume(ship,good);
    const price=(n:number)=>{
      const base=n&&gm?quoteBuy(good,gm,n,mods):0;
      return base+levyFor(game,port,base);
    };
    const stock=allowed?Math.max(0,Math.floor(ownStockOf(game,p,port,good))):0;
    let lo=0,hi=Math.min(500,stock,Math.max(0,Math.floor((room+1e-6)/Math.max(1e-6,unit))));
    while(lo<hi){
      const mid=Math.ceil((lo+hi)/2);
      if(price(mid)<=gold)lo=mid;else hi=mid-1;
    }
    const n=Math.min(qty,lo),cost=price(n);
    rows.push({good,qty,max:lo,stock,cost,volume:n*unit});
    gold-=cost;room-=n*unit;
  }
  return rows;
}
export function basket(game:Game,s:PlayerSession,port:Port,msg:Extract<ClientMsg,{t:'basket'}>,lesson:(g:GoodId)=>void):string|null{
  const old=offers.get(s);
  if(msg.action==='quote'){
    offers.delete(s);
    const rows=calculate(game,s,port,msg.items);
    if(!rows)return 'Некорректный список покупок';
    const id=rows.every(r=>r.qty<=r.max)?randomUUID():'';
    if(id)offers.set(s,{id,port:port.id,expires:game.wallNow()+30000,rows});
    game.sendTo(s,{t:'basket_quote',port:port.id,id,rows});
    return null;
  }
  if(msg.action!=='pay'||!old||old.id!==msg.id)return 'Запросите новый расчёт';
  offers.delete(s);
  if(old.port!==port.id||old.expires<=game.wallNow())return 'Срок расчёта истёк';
  const fresh=calculate(game,s,port,old.rows);
  if(!fresh||fresh.some((r,i)=>r.max<r.qty||r.cost!==old.rows[i].cost||r.volume!==old.rows[i].volume))return 'Условия изменились. Пересчитайте покупки';
  // All checks and trades run synchronously on the same game tick. One line per good.
  for(const row of fresh){
    const error=trade(game,s,port,row.good,row.qty);
    if(error)return error;
  }
  for(const row of fresh)lesson(row.good);
  game.sendTo(s,{t:'basket_paid',port:port.id,id:old.id,rows:fresh});
  return null;
}
