import { math24 } from './logic.js';
import { dailyGiftLimit, levels, replay, saveTurn, giftStatus, chooseGift } from './state.js';
import { COMPANION_ART } from '../companion-art-data.js';
import { PETS, growthFromHistory } from '../companions.js';

const banks = {};
const template = `<link rel="stylesheet" href="./twenty-four/game.css">
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<defs>
 <symbol id="star" viewBox="0 0 24 24"><path d="M11 2Q12 0 13 2L16 8 22 9Q24 9 22 11L18 15 19 21Q19 23 17 22L12 19 7 22Q5 23 5 21L6 15 2 11Q0 9 2 9L8 8Z"/></symbol>
 <symbol id="time" viewBox="0 0 24 24"><circle cx="12" cy="14" r="8.5"/><path d="M12 14 16 10M9 2H15M12 2V5M19 7 21 5"/></symbol>
 <symbol id="free" viewBox="0 0 24 24"><path d="M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c4 0 8-10 12-10a5 5 0 0 1 0 10c-2 0-4-2-6-5Z"/></symbol>
 <symbol id="undo" viewBox="0 0 24 24"><path d="M9 4 3 10 9 16M3 10H15a5 5 0 1 1 0 10h-3"/></symbol>
 <symbol id="again" viewBox="0 0 24 24"><path d="M3 4V10H9M3 10a9 9 0 1 1 2 8"/></symbol>
 <symbol id="skip" viewBox="0 0 24 24"><path d="M3 7H21L17 3M21 17H3L7 21"/></symbol>
 <symbol id="idea" viewBox="0 0 24 24"><path d="M9 17C9 14 5 13 5 9A7 7 0 0 1 19 9C19 13 15 14 15 17ZM10 21H14M12 17V12L10 10M12 12 14 10"/></symbol>
 <symbol id="heart" viewBox="0 0 24 24"><path d="M12 22C9 19 1 13 1 7.8 1 1 9 0 12 5 15 0 23 1 23 7.8 23 13 15 19 12 22Z"/></symbol>
 <symbol id="diamond" viewBox="0 0 24 24"><path d="M12 0 22 12 12 24 2 12Z"/></symbol>
 <symbol id="club" viewBox="0 0 24 24"><path d="M8 23Q11 20 11 16A5.7 5.7 0 1 1 8 9A5.7 5.7 0 1 1 16 9A5.7 5.7 0 1 1 13 16Q13 20 16 23Z"/></symbol>
 <symbol id="spade" viewBox="0 0 24 24"><path d="M12 0C8 5 1 9 1 14A5.7 5.7 0 0 0 11 17Q11 20 8 23H16Q13 20 13 17A5.7 5.7 0 0 0 23 14C23 9 16 5 12 0Z"/></symbol>
 <symbol id="spark" viewBox="0 0 24 24"><path d="M12 0Q14 10 24 12Q14 14 12 24Q10 14 0 12Q10 10 12 0Z"/></symbol>
</defs>
</svg>
<header>
 <div class="brand"><button id="back" aria-label="返回游戏乐园">←</button><button id="gift"></button></div>
 <div class="modes" aria-label="游戏模式">
  <button id="relax" aria-pressed="true"><svg><use href="#free"/></svg>自由</button>
  <button id="race" aria-pressed="false"><svg><use href="#time"/></svg>限时</button>
  <button id="level" aria-haspopup="dialog"><span id="levelName">基础</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg></button>
 </div>
 <div class="stats"><span id="clock" role="timer" hidden></span><span class="score"><svg><use href="#star"/></svg><b id="score">0</b> 题</span><button id="help" aria-label="玩法说明">?</button></div>
</header>
<main>
 <h1><svg><use href="#spark"/></svg>凑出 <b>24</b> 点<svg><use href="#spark"/></svg></h1>
 <div id="cards" aria-label="数字牌"></div>
 <div id="ops" aria-label="运算符"></div>
 <div id="talk"><i class="fox" aria-hidden="true"></i><div id="message" role="status"></div></div>
 <div id="earnings" role="status" hidden></div>
 <div class="tools">
  <button id="undoBtn"><svg><use href="#undo"/></svg>撤销</button>
  <button id="resetBtn"><svg><use href="#again"/></svg>重来</button>
  <button id="skipBtn"><svg><use href="#skip"/></svg>换题</button>
  <button id="hintBtn"><svg><use href="#idea"/></svg>提示</button>
 </div>
</main>
<dialog aria-labelledby="label"><h2 id="label"></h2><div id="explain"></div><div id="actions"></div></dialog>
`;

export function createTwentyFourUI({app,game:store,isActive,go,chime,getPet,history}){
 const host=document.createElement('section');
 host.setAttribute('aria-label','24 点');
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=template;
 const pet=getPet(), art=COMPANION_ART[pet];
 function paintPet(){
  const frame=art.frames[growthFromHistory(history())[pet].level-1];
  const [x,y,w,h,W,H]=frame.window;
  Object.assign(root.querySelector('.fox').style,{
    aspectRatio:w+'/'+h,backgroundImage:'url("'+(frame.src||art.src)+'")',
    backgroundSize:W/w*100+'% '+H/h*100+'%',backgroundPosition:x/(W-w)*100+'% '+y/(H-h)*100+'%',
    clipPath:frame.clip
  });
 }
const {ops,merge,solve,pool,shuffle}=math24;
const byId=id=>root.getElementById(id);
const rack=byId('cards'),controls=byId('ops'),dialog=root.querySelector('dialog');
const suits=['heart','club','diamond','spade'];
const symbols=['M4 12H20M12 4V20','M4 12H20','M6 6L18 18M6 18L18 6','M4 12H20M12 5v.2M12 19v-.2'];
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

const deck=level=>shuffle(banks[level]??=pool(level));
const duration=120000;
function hand(values){
 return {board:values.map((n,hue)=>({n,hue})),history:[],first:null,op:null,guide:null,won:false};
}
let state=store.read();
function freeGame(level){
 const saved=state.free[level], values=saved?.values||levels[level].first;
 const key=[...values].sort((a,b)=>a-b).join();
 return {level,...hand(values),...(saved?replay(saved,level):{}),count:saved?.count||0,deck:deck(level).filter(a=>a.join()!==key)};
}
let free=freeGame(state.level),game=free;
let deadline=0,watch,advance,locked=false,saving=false;
const timed=()=>game!==free;
const rewardText=(level,count=1,recipient=pet)=>{
 const r=levels[level];
 return PETS[recipient].nickname+'成长 +'+r.points*count+'　叶子币 +'+r.leaves*count+'　游戏币 +'+r.coins*count;
};
async function commit(change){
 saving=true;
 try{
  state=await store.update(change);
  return true;
 }catch(error){
  state=store.read();
  const race=timed();
  free=freeGame(state.level);
  if(!race)game=free;
  draw();say(error.message,true);return false;
 }finally{saving=false}
}
async function apply(next){
 if(!timed()||next.won){
  const values=(next.history[0]?.board||next.board).map(x=>x.n);
  const hand={values,moves:next.history.map(h=>h.move)};
  const turn={level:game.level,hand,timed:timed(),petId:pet,date:new Date().toISOString()};
  if(!await commit(s=>saveTurn(s,state.revision,turn)))return false;
 }
 Object.assign(game,next);
 clearChoice();
 if(game.won){game.count++;chime(true);paintPet()}
 return true;
}
async function next(){
 const prev=(game.history[0]?.board||game.board).map(x=>x.n).sort((a,b)=>a-b).join();
 if(!game.deck.length)game.deck=deck(game.level);
 if(game.deck.at(-1).join()===prev)game.deck.unshift(game.deck.pop());
 if(await apply(hand(shuffle(game.deck.pop()))))draw();
}
function giftButton(){
 const {pending,full}=giftStatus(state),button=byId('gift');
 button.textContent=pending.length?'礼物 × '+pending.length:full?'今日已满':'礼物 '+state.progress+'/5';
 button.classList.toggle('ready',!!pending.length);
 button.disabled=timed();
}
function gifts(){
 const {pending,full}=giftStatus(state);
 if(!pending.length){
  modal('我的礼物', (full?'今天的 '+dailyGiftLimit+' 份礼物都拿到啦，明天再来吧！':'再答对 '+(5-state.progress)+' 题，就能从抽卡、化石和拼图碎片里选一份。')+
   '<b>每天最多 '+dailyGiftLimit+' 份</b>两种难度、两种模式一起算，不足 5 题可以留到明天。每题的成长、叶子币和游戏币照常领。',[['知道啦']]);
  return;
 }
 async function claim(choice){
  if(!await commit(s=>chooseGift(s,pending.at(-1).id,choice)))return;
  giftButton();chime(true);
  const [title,message,action,view]={
   card:['抽卡机会 +1','已存进「收集」里的「卡牌」。','去抽卡','cards'],
   fossil:['化石 +1','已存进考古馆的化石背包。','去开化石','museum'],
   puzzle:['拼图碎片 +1','已存进「收集」里的「拼图」。拼满九格就能穿上新套装。','去拼图','puzzles'],
  }[choice];
  modal(title,message,
   [[giftStatus(state).pending.length?'再选一份':'继续玩',()=>{if(giftStatus(state).pending.length)gifts()}],
    [action,()=>go(view,choice==='fossil'?{open:pending.at(-1).id}:{})]]);
 }
 modal('答对 5 题啦！','三份礼物选一份，也可以稍后再选。',
  [['抽卡一次',()=>claim('card')],['化石一块',()=>claim('fossil')],['拼图碎片',()=>claim('puzzle')],['稍后再选']]);
 byId('actions').className='gifts';
}
function say(text,error=false){
 byId('message').textContent=text;
 byId('message').classList.toggle('error',error);
}
function clearChoice(){game.first=null;game.op=null;game.guide=null}
function draw(){
 const {board,first,op,guide,won,history}=game;
 const done=board.length===1;
 byId('relax').setAttribute('aria-pressed',!timed());
 byId('race').setAttribute('aria-pressed',timed());
 byId('levelName').textContent=levels[game.level].name;
 byId('level').disabled=timed();
 byId('level').setAttribute('aria-label','难度 · '+levels[game.level].name);
 byId('score').textContent=game.count;
 byId('clock').hidden=!timed();
 rack.innerHTML=board.map(({n,hue,from},i)=>{
   const suit=suits[hue],sign=icon(suit),show=guide&&(i===guide[0]||i===guide[2]);
   return `<button data-card="${i}" data-size="${String(n).length}" aria-label="${n}${from?'，来自 '+from:''}" aria-pressed="${first===i}" class="card ${suit} ${from?'merged':''} ${first===i?'selected':''} ${show?'guide':''} ${won?'solved':''}" ${done?'disabled':''}>${sign}<strong>${n}</strong>${from?'<small>'+from+'</small>':''}${sign}</button>`;
 }).join('');
 controls.innerHTML=done?(won?(timed()?'答对啦！':'<button class="primary" data-next>下一题</button>'):'<button class="primary" data-back>退一步试试</button>'):
 ops.map((sign,i)=>`<button class="op ${op===sign?'picked':''} ${guide?.[1]===sign?'guide':''}" data-op="${i}" aria-label="${['加','减','乘','除'][i]}" aria-pressed="${op===sign}"><svg viewBox="0 0 24 24"><path d="${symbols[i]}"/></svg></button>`).join('');
 const empty=!history.length&&first===null;
 byId('undoBtn').disabled=won||empty;
 byId('resetBtn').disabled=won||empty;
 byId('skipBtn').disabled=won;
 byId('hintBtn').disabled=won;
 giftButton();
 root.querySelector('.tools').hidden=won;
 byId('earnings').hidden=!won;
 byId('earnings').textContent=won?rewardText(game.level,1,timed()?pet:state.free[game.level]?.earnedBy):'';
 if(won)say(board[0].expr+' = 24');
 else if(done)say('算出了 '+board[0].n+'，换一步试试吧。');
 else if(first!==null){
   const n=board[first].n;
   if(!op&&game.level==='basic'&&n>9)say(n+' 可以用来加或减。');
   else say(op?n+' '+op+' □　再点一张牌': '选好 '+n+' 了，再选一个运算符。');
 }
 else if(history.length){
   const last=history.at(-1);
   say(last.text+(last.number===24?'，还有牌要用哦！':''));
 }else say('四张牌都要用。先点一张牌吧！');
}
async function choose(i){
 if(game.first===i){clearChoice();draw();return}
 if(!game.op){
  game.first=i;
  if(game.guide?.[0]!==i)game.guide=null;
  draw();return;
 }
 const {board,first,op}=game;
 const after=merge(board,first,op,i,game.level);
 if(!after){
  if(op==='×'||op==='÷'){
   if(game.level==='basic'&&(board[first].n>9||board[i].n>9))return say('基础版用两个个位数做乘除，换张牌试试。');
  }
  if(op==='+')return say('加起来超过 100 啦，试试减法吧。');
  say(op==='−'?'这一步先点较大的数，再做减法吧。':board[i].n===0?'不能除以 0，换个数吧。':'除不尽，换张牌或换个符号吧。',true);
  return;
 }
 const a=rack.children[first],b=rack.children[i],x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
 const n=after[first-Number(i<first)].n;
 const step={board,move:[first,op,i],number:n,text:board[first].n+' '+op+' '+board[i].n+' = '+n};
 const giftsBefore=state.gifts.length;
 if(!await apply({history:[...game.history,step],board:after,won:after.length===1&&n===24}))return;
 // Score the click immediately. Motion never decides whether a timed answer counted.
 const active=game;
 function finish(){
  if(!isActive()||active!==game||!locked)return;
  locked=false;
  draw();
  const merged=rack.children[first-Number(i<first)];
  if(game.won&&!reduced.matches){
    for(let k=0;k<10;k++){
      const angle=k*Math.PI/5,mark=document.createElement('i');
      mark.className='spark';mark.innerHTML=icon('spark');
      merged.append(mark);
      const fly=radius=>'translate('+Math.cos(angle)*radius+'px,'+Math.sin(angle)*radius*1.22+'px)';
      const distance=merged.offsetWidth;
      const motion=mark.animate([{transform:fly(distance*.4)+' scale(.15)',opacity:0},{transform:fly(distance*.84),opacity:1,offset:.45},{transform:fly(distance*1.04)+' scale(.4)',opacity:0}],{duration:620,easing:'ease-out'});
      motion.onfinish=()=>mark.remove();
    }
   }
   if(!reduced.matches)merged.animate([{transform:'scale(.82) rotate(-3deg)'},{transform:'scale(1.07)'},{transform:'scale(1)'}],{duration:260,easing:'ease-out'});
  if(game.won&&!timed()&&state.gifts.length>giftsBefore)gifts();
  if(game.won&&timed())advance=setTimeout(()=>{if(game===active&&tick())next()},650);
 }
 locked=true;
 if(reduced.matches)finish();
 else{
  const move=b.animate([{transform:'none'},{transform:'translate('+(x.left-y.left)+'px,'+(x.top-y.top)+'px) scale(.75)',opacity:.25}],{duration:185,easing:'ease-in',fill:'forwards'});
  move.finished.then(finish,finish);
 }
}
async function undo(reset=false){
 if((reset||game.first===null)&&game.history.length){
   const index=reset?0:game.history.length-1;
   if(!await apply({board:game.history[index].board,history:game.history.slice(0,index),won:false}))return;
 }
 clearChoice();draw();
}
function hint(){
 clearChoice();
 const solution=board=>solve(board.map(x=>x.n),game.level);
 const path=solution(game.board);
 if(!path){
   const index=game.history.findLastIndex(h=>solution(h.board));
   const steps=game.history.length-index;
   draw();say('这条路走不通啦，撤销 '+steps+' 步再试试。');return;
 }
 const [i,op,j]=game.guide=path[0];
 draw();say('试试 '+game.board[i].n+' '+op+' '+game.board[j].n+'，再看剩下的牌。');
}
function modal(title,html,actions){
 if(dialog.open)dialog.close();
 byId('label').textContent=title;byId('explain').innerHTML=html;
 byId('actions').className='';
 byId('actions').replaceChildren();
 actions.forEach(([text,run],i)=>{
   const b=document.createElement('button');
   b.className=i===actions.length-1?'primary':'secondary';b.textContent=text;
   b.onclick=()=>{dialog.close();run?.()};
   byId('actions').append(b);
 });
 dialog.showModal();
}
function selectLevel(){
 const choices=Object.entries(levels);
 modal('选择难度','各自保留牌和题数，礼物一起攒。',choices.map(([key,level])=>[level.name,async()=>{
  if(!await commit(s=>({...s,level:key})))return;
  free=freeGame(key);
  game=free;draw();
 }]));
 const actions=byId('actions');
 actions.className='levels';
 choices.forEach(([key,level],i)=>{
   const button=actions.children[i];
   button.setAttribute('aria-pressed',key===game.level);
   const text=document.createElement('small');
   text.textContent=level.description;
   button.append(text);
 });
}
function stop(){clearInterval(watch);clearTimeout(advance);locked=false}
function relax(){stop();game=free;draw()}
function tick(){
 if(!timed())return true;
 const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
 const clock=byId('clock');
 clock.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 clock.classList.toggle('end',left<=10);
 if(left)return true;
 if(saving)return false;
 const count=game.count,level=game.level;
 relax();
 const pending=giftStatus(state).pending.length;
 modal('时间到啦','这两分钟，你完成了<b>'+count+' 题</b>'+(count?rewardText(level,count):'换个思路，再来试试吧！'),
  pending?[['回到自由'],['选礼物 × '+pending,gifts]]:[['回到自由'],['再来一局',start]]);
 return false;
}
function start(){
 stop();game={level:free.level,...hand([]),count:0,deck:deck(free.level)};
 deadline=Date.now()+duration;next();
 tick();watch=setInterval(tick,150);
}
function visible(){if(!document.hidden){tick();giftButton()}}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled||dialog.contains(b)||dialog.open||locked||saving||!tick())return;
 if(b.id==='back'){
  if(timed())modal('回到游戏乐园？','这局计时会结束，已经拿到的奖励都会保留。',[['继续玩'],['返回乐园',()=>go('games',{})]]);
  else go('games',{});
  return;
 }
 if(b.id==='gift')return gifts();
 if(b.id==='level')return selectLevel();
 if(b.id==='help'){
  modal('怎样凑出 24 点？','点一张牌，选个符号，再点另一张牌。<b>2 ＋ 4 → 6</b>两张牌会变成一张。用完四张牌，最后剩下 24 就赢啦！<br>'+levels[game.level].description+'减法不能得到负数，除法要除尽。<br>每答对一题，'+rewardText(game.level)+'。'+(timed()?'<br>看说明时也会计时。':''),[['知道啦']]);return;
 }
 if(b.id==='race'){
   if(!timed())modal(levels[game.level].name+' · 两分钟限时赛','按开始才计时。答对自动换题，遇到难题可以跳过。自由模式的牌会帮你留着。礼物等结束再选。',[['再等等'],['开始计时',start]]);
   return;
 }
 if(b.id==='relax'){
   if(timed())modal('结束这局限时赛？','已经完成 '+game.count+' 题。回到自由模式后，这局就结束了。',[['继续玩'],['结束本局',relax]]);
   return;
 }
 if(b.hasAttribute('data-next'))return next();
 if(game.won)return;
 if(b.hasAttribute('data-card'))choose(Number(b.dataset.card));
 else if(b.hasAttribute('data-op')){
   if(game.first===null)return say('先点一张数字牌，再选符号。');
   const op=ops[Number(b.dataset.op)];
   if(game.level==='basic'&&game.board[game.first].n>9&&(op==='×'||op==='÷')){
     game.op=null;draw();return;
   }
   game.op=game.op===op?null:op;
   if(game.guide?.[1]!==game.op)game.guide=null;
   draw();
 }else if(b.id==='undoBtn'||b.hasAttribute('data-back'))undo();
 else if(b.id==='resetBtn'){
   undo(true);
 }else if(b.id==='skipBtn')next();
 else if(b.id==='hintBtn')hint();
});

return {
 openRoute(){
  document.body.classList.add('playing24');
  app.replaceChildren(host);
  document.addEventListener('visibilitychange',visible);
  paintPet();draw();
 },
 routeParams:()=>({}),
 beforeLeave:()=>true,
 dispose(){
  stop();dialog.close();document.removeEventListener('visibilitychange',visible);
  document.body.classList.remove('playing24');
 }
};
}
