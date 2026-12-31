import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const {pool,calculate,solve,merge}=runInNewContext(readFileSync(new URL('logic.js',import.meta.url),'utf8')+';math24');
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
 console.log(level,all.length,'组全部通过三步回放。');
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
