export const math24 = (() => {
 const ops = ['+', '−', '×', '÷'];
 function calculate(a, op, b, level='advanced') {
   if (level==='basic') {
     if ((op==='×'||op==='÷') && (a>9||b>9)) return null;
     if (op==='+' && a+b>100) return null;
   }
   if (op === '+') return a + b;
   if (op === '−' && a >= b) return a - b;
   if (op === '×') return a * b;
   if (op === '÷' && b !== 0 && a % b === 0) return a / b;
   return null;
 }
 // A card's index identifies it even if two values match. Merges keep the first slot.
 function merge(cards, i, op, j, level) {
   if (i===j || !cards[i] || !cards[j]) return null;
   const a=cards[i], b=cards[j], n=calculate(a.n,op,b.n,level);
   if (n===null) return null;
   const part=x=>x.expr?'('+x.expr+')':x.n;
   const result={n, hue:a.hue, from:[a.n,op,b.n].join(' '), expr:part(a)+' '+op+' '+part(b)};
   return cards.map((card,k)=>k===i?result:card).filter((card,k)=>k!==j);
 }
 function solve(values, level='advanced', dead=new Set()) {
   if (values.length===1) return values[0]===24?[]:null;
   const key=[...values].sort((a,b)=>a-b).join(',');
   if (dead.has(key)) return null;
   for(const op of ['×','+','−','÷']) {
     for(let i=0;i<values.length;i++) for(let j=0;j<values.length;j++){
       if(i===j || (j<i && (op==='+' || op==='×'))) continue;
       const result=calculate(values[i],op,values[j],level);
       if(result===null) continue;
       const next=values.map((n,k)=>k===i?result:n).filter((_,k)=>k!==j);
       const tail=solve(next,level,dead);
       if(tail) return [[i,op,j],...tail];
     }
   }
   dead.add(key);
   return null;
 }
 function pool(level='advanced') {
   const list=[],max=level==='basic'?9:10;
   for(let a=1;a<=max;a++)for(let b=a;b<=max;b++)for(let c=b;c<=max;c++)for(let d=c;d<=max;d++){
     const hand=[a,b,c,d];
     if(solve(hand,level))list.push(hand);
   }
   return list;
 }
 function shuffle(items){
   const a=items.slice();
   for(let i=a.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [a[i],a[j]]=[a[j],a[i]];
   }
   return a;
 }
 return {ops,calculate,merge,solve,pool,shuffle};
})();
