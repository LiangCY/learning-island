import test from 'node:test';
import assert from 'node:assert/strict';
import {math24} from '../dist/twenty-four/logic.js';
import {levels, replay, normalize24, saveTurn, chooseGift, giftStatus, rewardHistory} from '../dist/twenty-four/state.js';
import {gameEarnings} from '../dist/game-wallet.js';
import {GAME_REGISTRY} from '../dist/game-catalog.js';
import {createGamePlatform} from '../dist/game-platform.js';
import {earnedCoins, buyItem, wallet} from '../dist/habitat.js';
import {growthFromHistory, roundGrowth} from '../dist/companions.js';
import {pendingTickets, normalizeCollection, redeem} from '../dist/cards.js';
import {inventory, collect} from '../dist/dino/collection.js';
import {createBackup, parseBackup, backupSummary} from '../dist/backup.js';
import {BOARDS} from '../dist/coloring-boards.js';
import {DECOR_GAMES} from '../dist/decor-catalog.js';
import {FRAMES} from '../dist/art-frames.js';

const {solve, merge, pool, calculate} = math24;
test('24 点每手牌均有合法三步解，基础题只需个位数乘除和百以内加减',()=>{
for(const [level,expected] of [['basic',381],['advanced',556]]){
 const all=pool(level);
 assert.equal(all.length,expected);
 assert.equal(new Set(all.map(a=>a.join(','))).size,expected);
 for (const values of all){
  let cards=values.map((n,hue)=>({n,hue}));
  if(level==='basic')assert.ok(values.every(n=>n>=1&&n<=9));
  const steps=solve(values,level);
  assert.equal(steps.length,3);
  for (const [i,op,j] of steps){
    assert.notEqual(i,j);
    const x=cards[i].n, y=cards[j].n;
    const result={'+':x+y,'−':x-y,'×':x*y,'÷':x/y}[op];
    assert.ok(Number.isInteger(result)&&result>=0);
    if(level==='basic'){
      assert.ok(result<=100);
      if(op==='×'||op==='÷')assert.ok(x<10&&y<10);
    }
    cards=merge(cards,i,op,j,level);
    assert.equal(cards[i-Number(i>j)].n,result);
  }
  assert.equal(cards.length,1);assert.equal(cards[0].n,24);
 }
}
assert.equal(solve([2,2,2,5],'basic'),null);
assert.ok(solve([2,2,2,5],'advanced'));
assert.equal(solve([12,2],'basic'),null);
assert.ok(solve([12,2],'advanced'));
for(const [a,op,b,expected] of [[12,'×',2,24],[2,'×',12,24],[24,'÷',4,6],[24,'÷',12,2],[81,'+',25,106]]){
 const cards=[{n:a},{n:b}];
 assert.equal(merge(cards,0,op,1,'basic'),null);
 assert.equal(merge(cards,0,op,1,'advanced')[0].n,expected);
}
assert.equal(calculate(6,'×',4,'basic'),24);
assert.equal(calculate(8,'÷',2,'basic'),4);
assert.equal(calculate(81,'+',19,'basic'),100);
assert.equal(calculate(1,'−',2),null);
assert.equal(calculate(4,'÷',0),null);
assert.equal(calculate(3,'÷',2),null);
assert.equal(calculate(0,'÷',2),0);
assert.equal(solve([3,3,8,8]),null);
assert.equal(solve([1,1,1,1]),null);
assert.equal(merge([{n:2},{n:2}],0,'+',0),null);
assert.equal(merge([{n:2},{n:2}],0,'+',1)[0].n,4);
});

const date='2026-06-24T15:59:59Z',tomorrow='2026-06-24T16:00:00Z';
function turn(level='basic',timed=true,steps=3){
 const values=levels[level].first;
 return {level,timed,petId:'rabbit',date,hand:{values,moves:solve(values,level).slice(0,steps)}};
}
function win(state, n, options={}){
 for(let i=0;i<n;i++)saveTurn(state,state.revision,{...turn(),...options});
 return state;
}
function rows(state,previous=[]){return rewardHistory(previous,{modules:{twentyfour:state}})}
test('单题撤销、重置、换题、错误答案没有奖励，刷新恢复，重复结算与旧标签不发奖',()=>{
 const state=normalize24();
 for(const n of [1,2,1,0,1,2]) saveTurn(state,state.revision,turn('basic',false,n));
 const bad={...turn('basic',false),hand:{values:[2,4,5,1],moves:[[0,'+',1],[1,'+',2],[0,'+',1]]}};
 saveTurn(state,state.revision,bad);
 assert.equal(rows(state).length,0);
 saveTurn(state,state.revision,turn('basic',false,2));
 const rev=state.revision;
 saveTurn(state,rev,turn('basic',false));
 assert.throws(()=>saveTurn(state,rev,turn('basic',false)),/同步/);
 assert.throws(()=>saveTurn(structuredClone(state),state.revision,turn('basic',false)),/变了/);
 const saved=normalize24(JSON.parse(JSON.stringify(state)));
 assert.equal(replay(saved.free.basic,'basic').won,true);
 assert.equal(saved.free.basic.count,1);
 assert.equal(saved.free.basic.earnedBy,'rabbit');
 assert.equal(gameEarnings(rows(saved)),124);
 assert.equal(replay({values:[2,4,5,1],moves:[[0,'+',0]]},'basic'),null);
 assert.equal(replay({values:[2,2,2,5],moves:[]},'basic'),null);
});
test('按上海日期跨天续进度，礼物上限按解锁日计算，满额后仍给单题收益',()=>{
 const state=win(normalize24(),4);
 win(state,1,{date:tomorrow});
 assert.equal(state.gifts.length,1);
 assert.equal(giftStatus(state,date).pending.length,1);
 win(state,9,{date:tomorrow});
 assert.equal(state.gifts.length,2);
 assert.equal(giftStatus(state,tomorrow).full,false);
 win(state,5,{date:tomorrow});
 assert.equal(state.gifts.length,3);
 assert.ok(giftStatus(state,tomorrow).full);
 win(state,5,{date:tomorrow});
 assert.equal(state.gifts.length,3);
 assert.equal(state.progress,0);
 assert.ok(giftStatus(state,tomorrow).full);
 assert.equal(gameEarnings(rows(state)),120+24*4);
 assert.equal(earnedCoins(rows(state)),80+24*2);
 assert.equal(growthFromHistory(rows(state)).rabbit.points,24);
 const next='2026-06-26T01:00:00Z';
 assert.equal(giftStatus(state,next).full,false);
 chooseGift(state,state.gifts[0].id,'card');
 win(state,15,{date:next});
 assert.equal(state.gifts.length,6);
 assert.equal(giftStatus(state,next).pending.length,5);
 assert.equal(giftStatus(state,next).full,true);
});
test('旧版当天两份礼物仍可继续答题解锁第三份，领取不重置上限',()=>{
 const old=win(normalize24(),10);
 chooseGift(old,old.gifts[1].id,'card');
 const state=normalize24(JSON.parse(JSON.stringify(old)));
 assert.equal(giftStatus(state,date).full,false);
 win(state,4,turn('advanced'));
 assert.equal(state.progress,4);
 for(let n=1;n<=3;n++)saveTurn(state,state.revision,turn('basic',false,n));
 assert.equal(state.gifts.length,3);
 chooseGift(state,state.gifts[1].id,'fossil');
 chooseGift(state,state.gifts[0].id,'puzzle');
 assert.deepEqual(giftStatus(state,date),{pending:[],full:true});
 win(state,5);
 assert.deepEqual(state.gifts.map(g=>g.choice),['puzzle','fossil','card']);
 assert.equal(state.progress,0);
});
test('两种模式与难度共用进度，成长跟随伙伴，奖励不触发练习首轮加成',()=>{
 const state=win(normalize24(),4);
 for(let n=1;n<=3;n++)saveTurn(state,state.revision,{...turn('advanced',false,n),petId:'cat'});
 const history=[{id:'old',date,petId:'cat',details:Array(20).fill({userAnswer:'3',correct:true})}];
 const all=rows(state,history);
 assert.equal(state.gifts.length,1);
 assert.equal(history.length,1);
 assert.equal(gameEarnings(all),120+40+16+6);
 assert.equal(earnedCoins(all),80+40+8+3);
 assert.equal(roundGrowth(all,'cat',1).points,23);
 assert.equal(growthFromHistory(all).rabbit.points,4);
 assert.equal(growthFromHistory(all).fox.points,0);
 assert.equal(inventory(all).unused.length,0);
 assert.equal(pendingTickets(all,normalizeCollection({})).length,0);
});
test('礼物三选一，抽卡单次兑换，化石与练习共用骨架，只写入所属存档，失败可重试',async()=>{
 const state=win(normalize24(),10);
 const [a,b]=state.gifts;
 chooseGift(state,a.id,'card');
 assert.throws(()=>chooseGift(state,a.id,'fossil'),/选过/);
 chooseGift(state,b.id,'fossil');
 const first=redeem(rows(state),{},a.id,'bluey',()=>0);
 assert.equal(first.draw.intensity,5);
 assert.throws(()=>redeem(rows(state),first.collection,a.id,'bluey'),/已经/);
 assert.throws(()=>redeem(rows(state),first.collection,b.id,'bluey'),/没有/);
 const data={games:{version:3,wallet:{purchases:[]},modules:{twentyfour:state}}};
 let fail=true;
 const storage={read:(k,f)=>structuredClone(data[k]??f),write(k,value){if(fail)return false;data[k]=value;return true}};
 await assert.rejects(collect(storage,{type:'open'},null),/保存/);
 assert.deepEqual(inventory(rows(state)).unused,[b.id]);
 fail=false;
 const opened=await collect(storage,{type:'open'},null);
 assert.equal(opened.pending.id,b.id);
 assert.equal(data.history,undefined);
 data.history=[{id:'practice',date,fossilTicket:true}];
 assert.deepEqual((await collect(storage,{type:'open'},null)).pending,opened.pending);
 await collect(storage,{type:'install',id:b.id},null);
 assert.equal(data.games.modules.twentyfour.gifts[1].fossil.installed,true);
 assert.equal((await collect(storage,{type:'open'},null)).pending.id,'practice');
 assert.equal(data.history.length,1);
 const backup=createBackup({getItem:key=>key.endsWith(':games')?JSON.stringify(data.games):null});
 assert.equal(backupSummary(parseBackup(JSON.stringify(backup))).fossils,1);
 assert.equal(backupSummary(backup).rounds,0);
 backup.data.games.modules.twentyfour.gifts[1].fossil.i=88;
 assert.throws(()=>parseBackup(JSON.stringify(backup)),/24 点/);
});
test('实际货架与钱包：5 题基础可选 10 款，10 题可给小屋买发夹，写失败不发币',async()=>{
 let saved={},fail=true;
 const storage={read:()=>structuredClone(saved),write(k,v){if(fail)return false;saved=structuredClone(v);return true}};
 const history=()=>rewardHistory([],saved);
 const service=createGamePlatform({storage,history,registry:GAME_REGISTRY,locks:null});
 const game=service.forGame('twentyfour');
 await assert.rejects(game.update(s=>win(s,5)),/保存/);
 assert.equal(service.wallet().balance,120);
 fail=false;
 await game.update(s=>win(s,5));
 const amount=service.wallet().balance-120;
 const shop=[...DECOR_GAMES.garden.items,...DECOR_GAMES.aquarium.items,...BOARDS,...FRAMES];
 assert.equal(shop.filter(i=>i.price>0&&i.price<=amount).length,10);
 await service.forGame('garden').purchase({id:'item-mushroom',paid:20},s=>s);
 assert.equal(service.wallet().balance,120);
 await game.update(s=>win(s,5));
 const house=buyItem({},history(),'head-flower');
 assert.equal(wallet(house,history()).balance,0);
 assert.equal(service.wallet().balance,140);
 assert.equal(game.read().gifts.length,2);
});

test('24 点选拼图只得一块，能和八轮练习合成套装，失败与刷新均不重复领取', async () => {
  const { placePiece, puzzleInventory } = await import('../dist/avatar/puzzles.js');
  const { rewards, unlockedAvatar } = await import('../dist/avatar.js');
  const state=win(normalize24(),5);
  const id=state.gifts[0].id;
  chooseGift(state,id,'puzzle');
  for (const choice of ['card','fossil','puzzle']) assert.throws(()=>chooseGift(state,id,choice),/选过/);
  const data={games:{version:3,wallet:{purchases:[]},modules:{twentyfour:state}}};
  const store={read:(k,f)=>structuredClone(data[k]??f),write(k,value){assert.equal(k,'games');data[k]=value;return true}};
  assert.equal(pendingTickets(rows(state),normalizeCollection({})).length,0);
  assert.deepEqual(inventory(rows(state)).unused,[]);
  assert.deepEqual(puzzleInventory(rows(state)).unused,[id]);
  await assert.rejects(placePiece({...store,write:()=>false},'jelly',id,null),/未使用/);
  assert.equal(data.games.modules.twentyfour.gifts[0].puzzle,undefined);
  const eight=Array.from({length:8},(_,i)=>({id:String(i),puzzle:'jelly'}));
  data.history=eight;
  assert.equal((await placePiece(store,'jelly',id,null)).counts.jelly,9);
  await assert.rejects(placePiece(store,'berry',id,null));
  assert.deepEqual(data.history,eight);
  assert.equal(unlockedAvatar({suit:'jelly'},rewards({},rewardHistory(eight,data.games))).suit,'jelly');
  const backup=createBackup({getItem:k=>k.endsWith(':games')?JSON.stringify(data.games):null});
  assert.equal(backupSummary(parseBackup(JSON.stringify(backup))).pieces,1);
  backup.data.games.modules.twentyfour.gifts[0].choice='card';
  assert.throws(()=>parseBackup(JSON.stringify(backup)),/24 点/);
});
