import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeChoices } from '../dist/math.js';
import { topics, puzzles, lookupPuzzle, generateThinking, thinkingProgress, shufflePuzzle, validThinkingQuestion } from '../dist/thinking.js';
import { validHistoryRecord, validThinkingSession } from '../dist/storage.js';
import { createBackup, parseBackup, backupSummary, restoreBackup } from '../dist/backup.js';

const round = (questions, answers) => ({
  id:'graded', mode:'thinking', grade:2, name:'小禾', elapsed:12000,
  date:'2026-12-31T11:10:00Z', ...gradeChoices(questions, answers),
});

test('240 道思维题均有唯一判分答案、星级、提示和分步解法', () => {
  assert.equal(puzzles.size,240);
  const content = new Set();
  for (const p of puzzles.values()) {
    assert.ok(Object.hasOwn(topics,p.topic));
    assert.ok(p.expression && p.hint?.trim(), p.id);
    assert.ok([1,2,3].includes(p.difficulty), p.id);
    assert.ok(p.steps.length >= 2 && p.steps.every(step => step.trim()), p.id);
    assert.equal(new Set([p.hint, ...p.steps]).size, p.steps.length+1, p.id);
    assert.ok(validThinkingQuestion(p));
    assert.equal(new Set(p.options).size,3,p.id);
    assert.equal(p.options.length,3,p.id);
    content.add(JSON.stringify([p.expression,p.figure]));
    const q = shufflePuzzle(p,()=>0);
    assert.deepEqual(q.options,[p.options[1],p.options[2],p.answer]);
    assert.equal(gradeChoices([q],[q.answer]).correct,1);
    for (const wrong of q.options.slice(0,2)) assert.equal(gradeChoices([q],[wrong]).wrong,1);
  }
  assert.equal(content.size,240);
});

test('独立核对连续数、竞赛、计数、数谜和方格的答案', () => {
  const answer = (id, value) => assert.equal(lookupPuzzle(id).answer, String(value),id);
  const key = {1:1000,2:300,3:300,4:33,5:12,6:36,7:1400,8:32,11:36,13:10,15:2,17:22,20:12};
  for (const [n,x] of Object.entries(key)) answer('y34:'+n,x);
  answer('y28:2',Array.from({length:11},(_,i)=>2*i+1).reduce((a,b)=>a+b,1900));
  answer('y28:4',(24+30-36)/2);
  answer('y28:5',36+4+2+4);
  answer('y28:9',12/(4-1)*(12-1));
  answer('y28:11',(48-6)/6*5+3);
  answer('y28:16',Math.ceil((23-5)/(5-2))+1);
  answer('y28:17',Math.floor(35/2.5)+Math.floor(35/5));
  answer('y28:18',2*(180-30));
  answer('y28:19',3000/(5*3+5));
  answer('xs:一·12',584+216-261);
  let ways=0;
  for(let a=0;a<=1;a++) for(let b=0;b<=3;b++) if(10*a+5*b<=15) ways++;
  answer('fall:一·1',ways);
  for (const p of puzzles.values()) {
    const f = p.figure;
    if (f?.kind==='fan') answer(p.id,p.expression.includes('两小块') ? f.n-1 : f.n*(f.n+1)/2);
    if (f?.kind==='squares' && f.w===f.h) {
      let count=0;
      for(let x=0;x<f.w;x++) for(let y=0;y<f.h;y++) count+=Math.min(f.w-x,f.h-y);
      answer(p.id,count);
    }
  }
});

test('综合 48 轮和各专题 8 轮优先出新题，每轮五题，完成后仍可练', () => {
  for (const topic of ['all',...Object.keys(topics)]) {
    const progress = new Map();
    const total = topic==='all'?240:40;
    for(let i=0;i<total/5;i++) {
      const qs=generateThinking(progress,topic,()=>0.75);
      assert.equal(qs.length,5);
      assert.ok(qs.filter(q=>q.options).length>=2);
      assert.ok(qs.some(q=>q.type==='fill'));
      assert.ok(qs.every(validThinkingQuestion));
      const groups=new Set(qs.map(q=>puzzles.get(q.id).topic));
      if(topic==='all') assert.equal(groups.size,5);
      else assert.deepEqual([...groups],[topic]);
      for(const q of qs) {
        assert.equal(progress.has(q.id),false);
        progress.set(q.id,{...q,correct:true});
      }
    }
    assert.equal(progress.size,total);
    const [first]=progress.values();
    first.correct=false;
    const again=generateThinking(progress,topic);
    assert.equal(again[0].id,first.id);
    assert.equal(new Set(again.map(q=>q.id)).size,5);
  }
});

test('按最近作答收录错题，换选项顺序重练后清除，不混入口算和诗词', () => {
  const questions=generateThinking(new Map());
  const answers=questions.map(q=>q.answer);
  answers[0]=questions[0].type==='fill'?'9999':questions[0].options.find(s=>s!==questions[0].answer);
  const a=round(questions,answers);
  assert.ok(validHistoryRecord(a));
  assert.equal(a.accuracy,80);
  assert.equal(a.correct,4);
  const first=questions[0];
  const b=round([shufflePuzzle(first)],[first.answer]);
  assert.ok(validHistoryRecord(b));
  const latest=thinkingProgress([{mode:'poetry'},{mode:'mixed'},b,a]);
  assert.equal(latest.size,5);
  assert.ok(latest.get(first.id).correct);
  assert.equal(thinkingProgress([a,b]).get(first.id).correct,false);
  a.details[0].correct=true;
  assert.equal(validHistoryRecord(a),false);
});

test('思维草稿和成绩跨设备恢复，兼容旧存档，拒绝无效答案、题号和重复题目', () => {
  const questions=generateThinking(new Map());
  const draft={questions,grade:2,answers:questions.map((q,i)=>i<2?q.answer:''),index:2,id:'draft',name:'小禾',elapsed:522};
  const entries=new Map();
  const store={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
  const backup=createBackup(store);
  backup.data['thinking-session']=draft;
  backup.data.history=[round(questions,questions.map(q=>q.answer))];
  restoreBackup(backup,store);
  assert.deepEqual(createBackup(store).data,backup.data);
  assert.deepEqual(backupSummary(backup).thinking,{current:3,total:5});
  assert.ok(!validThinkingSession({...draft,grade:3}));
  assert.ok(!validThinkingSession({...draft,index:5}));
  for(const change of [
    s=>s.answers[0]='', s=>s.answers[0]='错误', s=>s.questions[0].options=['错误'],
    s=>s.questions[0].id='missing', s=>s.questions[4]=s.questions[3],
  ]) {
    const bad=JSON.parse(JSON.stringify(backup));
    change(bad.data['thinking-session']);
    assert.throws(()=>parseBackup(JSON.stringify(bad)),/思维/);
  }
  delete backup.data['thinking-session'];
  restoreBackup(backup,store);
  assert.equal(createBackup(store).data['thinking-session'],null);
});

test('抽查新题的错中求解、间隔、重叠、逆推和计数结果', () => {
  const answer = (id, value) => assert.equal(puzzles.get(id).answer, String(value), id);
  answer('fix:plus',75-43+34);
  answer('fix:part',63-30+56);
  answer('fix:minus',38+19-16);
  answer('gap:stairs',12/(3-1)*(6-1));
  answer('gap:chime',[1,2,3,4,5].reduce((a,b)=>a+b)+4);
  answer('gap:cut',6/(4-1)*(7-1));
  answer('fold:cut',2**2+1);
  answer('draw:line',4*3/2);
  answer('draw:squares',3*2+2*1);
  answer('draw:edge',2*(4+2));
  answer('rank:both',6+8-1);
  answer('rank:ring',2*(5-1));
  answer('count:clubs',20+25-5);
  answer('count:pets',18+17-30);
  const pages = n => Array.from({length:n},(_,i)=>i+1).join('');
  answer('count:digits',pages(32).length);
  answer('count:write',pages(20).split('1').length-1);
  answer('daily:stamps',(36-3)*2);
  answer('daily:more',4+4*2);
  answer('daily:oil',18+20-15+12);
  answer('daily:join',12+4-6);
  answer('daily:team',(30-2)/7+2);
  answer('daily:boat',40-8*4-6);
  const boxes=['红盒','蓝盒','黄盒'];
  assert.deepEqual(boxes.filter(b=>Number(b==='红盒')+Number(b!=='黄盒')===1),[puzzles.get('clue:truth').answer]);
});

test('已替换题可续答和查看历史，不进入新题或占用当前进度', () => {
  const old = {id:'zh:一·9',options:['7920','9072','9027'],answer:'9027'};
  const questions = [old,...generateThinking(new Map()).slice(1)];
  const answers = questions.map(q=>q.answer);
  answers[0]=old.options[0];
  assert.ok(validThinkingSession({id:'draft',name:'小禾',elapsed:122,grade:2,questions,answers,index:4}));
  const result=round(questions,answers);
  assert.ok(validHistoryRecord(result));
  assert.ok(lookupPuzzle(old.id).steps.length);
  assert.ok(!puzzles.has(old.id));
  const progress=thinkingProgress([result]);
  assert.equal(progress.size,4);
  assert.ok(!progress.has(old.id));
});

test('数字填空不显示选项，保留任意有效的错误答案，重练保持题型，原选择题记录仍有效', () => {
  const questions=generateThinking(new Map(),'number',()=>0);
  const fill=questions.find(q=>q.type==='fill');
  assert.ok(fill);
  assert.equal(fill.options,undefined);
  assert.deepEqual(shufflePuzzle(fill),fill);
  const answers=questions.map(q=>q===fill?'987':q.answer);
  const draft={questions,answers,grade:2,id:'draft',index:4,name:'小禾',elapsed:200};
  assert.ok(validThinkingSession(draft));
  const record=round(questions,answers);
  assert.equal(record.correct,4);
  assert.ok(validHistoryRecord(record));
  const backup=createBackup({getItem:()=>null});
  backup.data['thinking-session']=draft;
  backup.data.history=[record];
  assert.deepEqual(parseBackup(JSON.stringify(backup)).data.history[0],record);
  const old=shufflePuzzle({id:fill.id});
  assert.ok(validHistoryRecord(round([old],[old.answer])));
  for(const value of ['<img>','01','1.5','-2','10000',' ',null,2]) {
    const changed=questions.map((q,i)=>q===fill?value:answers[i]);
    assert.equal(validThinkingSession({...draft,answers:changed}),false);
    const malformed={...record,details:record.details.map((q,i)=>({...q,userAnswer:changed[i]}))};
    assert.equal(validHistoryRecord(malformed),false);
  }
  assert.ok(!validThinkingQuestion({...fill,options:[]}));
  assert.ok(!validThinkingQuestion({...fill,type:'unknown'}));
  assert.ok(!validThinkingQuestion({id:'clue:gift',answer:'小华',type:'fill'}));
});

test('核对新试卷的数阵、图形、数谜、推理和搭配答案', () => {
  const answer=(id,n)=>assert.equal(puzzles.get(id).answer,String(n),id);
  const range=n=>Array.from({length:n},(_,i)=>i+1);
  answer('tiles:border',8*8-7*7);
  answer('tiles:petals',24/6);
  answer('tiles:cards',(20/4)*(2-1));
  answer('tiles:table',4*3+6);
  answer('infer:grid',range(4).find(x=>![4,1,3].includes(x)));
  answer('measure:chime',10/5*11);
  answer('measure:logs',3*(3-1)*3);
  answer('measure:lamps',2*(48/8+1));
  answer('solve:sharing',2*19-range(8).slice(1).reduce((a,b)=>a+b));
  answer('solve:balance',range(10).find(x=>4*3+x===4*4-x));
  answer('solve:square',range(10).find(x=>x*x-x===30));
  answer('solve:limit',range(10).filter(x=>63>7*8+x).pop());
  answer('solve:wrong',35-(53-27));
  answer('solve:sign',25+20+30);
  answer('ways:slips',[4,3,6].flatMap(a=>[5,8,0].map(b=>10*a+b)).filter(x=>x>40).length);
  answer('ways:price',[58,56,50].flatMap(a=>[18,21,16].map(b=>a+b)).filter(x=>x<=75).length);
  answer('story:peach',4*2-1);
  answer('story:back',60+20*2);
  answer('story:skipping',(7+2)*2);
});
