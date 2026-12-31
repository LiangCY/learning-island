const {ops,merge,solve,pool,shuffle}=math24;
const byId=id=>document.getElementById(id);
const rack=byId('cards'),controls=byId('ops'),dialog=document.querySelector('dialog');
const suits=['heart','club','diamond','spade'];
const symbols=['M4 12H20M12 4V20','M4 12H20','M6 6L18 18M6 18L18 6','M4 12H20M12 5v.2M12 19v-.2'];
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const levels={
 basic:{name:'基础',description:'发 1～9 的牌。乘除只用个位数，加减在 100 以内。',first:[2,4,5,1]},
 advanced:{name:'进阶',description:'发 1～10 的牌。合出两位数或更大的数，也能继续乘除。',first:[2,2,2,5]}
};
const banks={};
const deck=level=>shuffle(banks[level]??=pool(level));
const duration=120000;
function hand(values){
 return {board:values.map((n,hue)=>({n,hue})),history:[],first:null,op:null,guide:null,won:false};
}
function freeGame(level){
 const first=levels[level].first,key=[...first].sort((a,b)=>a-b).join();
 return {level,...hand(first),count:0,deck:deck(level).filter(a=>a.join()!==key)};
}
const sessions={basic:freeGame('basic')};
let free=sessions.basic,game=free,deadline=0,watch,advance,locked=false;
const timed=()=>game!==free;
function next(){
 const prev=game.board.map(x=>x.n).sort((a,b)=>a-b).join();
 if(!game.deck.length)game.deck=deck(game.level);
 if(game.deck.at(-1).join()===prev)game.deck.unshift(game.deck.pop());
 Object.assign(game,hand(shuffle(game.deck.pop())));
 draw();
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
 document.querySelector('.tools').style.visibility=won?'hidden':'';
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
function choose(i){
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
 game.history.push({board,number:n,text:`${board[first].n} ${op} ${board[i].n} = ${n}`});
 game.board=after;
 clearChoice();
 game.won=after.length===1&&n===24;
 if(game.won)game.count++;
 // Score the click immediately. Motion never decides whether a timed answer counted.
 const active=game;
 function finish(){
  if(active!==game||!locked)return;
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
  if(game.won&&timed())advance=setTimeout(()=>{if(game===active&&tick())next()},650);
 }
 locked=true;
 if(reduced.matches)finish();
 else{
  const move=b.animate([{transform:'none'},{transform:'translate('+(x.left-y.left)+'px,'+(x.top-y.top)+'px) scale(.75)',opacity:.25}],{duration:185,easing:'ease-in',fill:'forwards'});
  move.finished.then(finish,finish);
 }
}
function undo(){
 if(game.first===null&&game.history.length)game.board=game.history.pop().board;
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
 modal('选择难度','两种难度各自保留当前的牌和答对的题数。',choices.map(([key,level])=>[level.name,()=>{
  free=sessions[key]??=freeGame(key);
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
 const count=game.count;
 relax();
 modal('时间到啦','这两分钟，你完成了<b>'+count+' 题</b>',[['回到自由',null],['再来一局',start]]);
 return false;
}
function start(){
 stop();game={level:free.level,...hand([]),count:0,deck:deck(free.level)};
 deadline=Date.now()+duration;next();
 tick();watch=setInterval(tick,150);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled||dialog.contains(b)||dialog.open||locked||!tick())return;
 if(b.id==='level')return selectLevel();
 if(b.id==='help'){
  modal('怎样凑出 24 点？','点一张牌，选个符号，再点另一张牌。<b>2 ＋ 4 → 6</b>两张牌会变成一张。用完四张牌，最后剩下 24 就赢啦！<br>'+levels[game.level].description+'减法不能得到负数，除法要除尽。'+(timed()?'<br>看说明时也会计时。':''),[['知道啦']]);return;
 }
 if(b.id==='race'){
   if(!timed())modal(levels[game.level].name+' · 两分钟限时赛','按开始才计时。答对自动换题，遇到难题可以跳过。自由模式的牌会帮你留着。',[['再等等'],['开始计时',start]]);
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
   if(game.history.length)game.board=game.history[0].board;
   game.history=[];clearChoice();draw();
 }else if(b.id==='skipBtn')next();
 else if(b.id==='hintBtn')hint();
});
draw();
