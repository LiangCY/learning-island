import { createQuiz, subjectTabs } from './quiz-ui.js';
import { loadHistory, loadThinkingSession } from './storage.js';
import { topics, puzzles, lookupPuzzle, generateThinking, shufflePuzzle, thinkingProgress } from './thinking.js';

const symbols = { '○':'空心圆', '△':'三角形', '□':'方框', '◇':'菱形', '☆':'空心星星', '✿':'小花', '●':'实心圆', '▲':'三角形', '■':'正方形', '★':'星星', '→':'向右', '←':'向左', '↓':'向下', '↑':'向上' };
const readable = s => [...s].map(c => symbols[c] ? ' ' + symbols[c] + ' ' : c).join('');
const icons = {
  pattern:'<circle cx="5" cy="12" r="3"/><path d="M10 15l3-6 3 6z"/><circle cx="21" cy="12" r="2"/>',
  logic:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10l2 2 4-4"/>',
  shape:'<path d="M12 2L3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  number:'<path d="M3 7h7M6.5 3.5v7M15 7h6M4 15l5 5M9 15l-5 5M15 16h6M15 20h6"/>',
  match:'<path d="M3 5h2c7 0 7 14 14 14h2m-3-3 3 3-3 3M3 19h2c2 0 3-1 4-3m6-8c1-2 2-3 4-3h2m-3-3 3 3-3 3"/>',
  life:'<path d="M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7"/>',
};
const examples = {
  pattern:'数列、图案与循环', logic:'排顺序、猜一猜', shape:'数图形、找间隔',
  number:'凑整、破解数字谜', match:'有顺序地数一数', life:'分物、购物与倒推',
};

// Only render figures from the bundled bank.
function dotSequence() {
  const groups = [1,2,3].map(n => {
    const dots = Array.from({length:(n+1)**2}, (_,i)=>{
      const x=i%(n+1), y=Math.floor(i/(n+1));
      return `<circle cx="${x*17}" cy="${y*17}" r="6" stroke="currentColor" stroke-width="1.6" fill="${x===n||y===n?'white':'#182321'}"/>`;
    });
    return `<g transform="translate(${[20,95,187][n-1]} ${70-n*17})">${dots.join('')}</g>`;
  });
  return `<svg class="think-drawing" viewBox="0 0 260 88" width="360" role="img" aria-label="前三幅图分别是每边 2、3、4 个点的方阵，最下行和最右列为白点">${groups.join('')}</svg>`;
}
function figure(f) {
  if (!f) return '';
  if (typeof f === 'string')
    return `<div class="think-line${f.split('\n').some(row=>row.length>19)?' compact':''}" role="img" aria-label="${readable(f)}">${f}</div>`;
  if (f.kind === 'dots') return dotSequence();
  if (f.kind === 'matrix') return `<div class="think-matrix" role="img" aria-label="${f.rows.join('，').replaceAll('.', '空')}">
    ${[...f.rows.join('')].map(c=>`<span>${c==='.'?'·':c}</span>`).join('')}</div>`;
  if (f.kind === 'shared') return `<svg class="think-drawing" width="300" viewBox="-12 -12 224 124" role="img" aria-label="左右两个正方形共用中间的一个角，问号标在共用角上">
    <path d="M0 50L50 0L150 100L200 50L150 0L50 100Z" stroke="currentColor" stroke-width="2" fill="var(--mint)"/>
    ${[[0,50],[50,0],[50,100],[150,0],[150,100],[200,50],[100,50]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10" fill="white" stroke="currentColor" stroke-width="2"/>`).join('')}
    <text x="100" y="55" text-anchor="middle" fill="currentColor" font-weight="bold">?</text></svg>`;
  const fan = f.kind === 'fan', w = fan ? f.n : f.w, h = fan ? 2 : f.h;
  const label = fan ? `从大三角形的顶点向底边画了 ${w-1} 条内部线段` : `${h} 行 ${w} 列相连的正方形方格`;
  const lines = Array.from({length:w+1}, (_,i)=>`M${fan ? w*20 : i*40} 0L${i*40} ${h*40}`);
  for (let i=fan?h:0; i<=h; i++) lines.push(`M0 ${i*40}H${w*40}`);
  return `<svg class="think-drawing" width="${w*54+12}" viewBox="-5 -5 ${w*40+10} ${h*40+10}" role="img" aria-label="${label}">
    <path d="${fan ? `M0 80L${w*20} 0L${w*40} 80Z` : `M0 0H${w*40}V${h*40}H0Z`}" fill="var(--mint)"/>
    <path d="${lines.join('')}" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
}

function stars(level) {
  if (!level) return '';
  return `<span class="think-stars" role="img" aria-label="难度 ${level} 星，共 3 星" title="难度 ${level} 星">
    ${'★'.repeat(level)}${'☆'.repeat(3-level)}</span>`;
}

function answerArea(q, answer) {
  if (q.type === 'fill') return `<div class="think-fill">
    <label>填入答案<input id="think-number" type="text" inputmode="numeric" autocomplete="off" maxlength="4" value="${answer}" placeholder="?" aria-label="填写数字答案"></label>
  </div>`;
  return `<div class="pv-options${q.options.some(s=>s.length>4)?' long':''}">${q.options.map((s,i)=>`<button data-option="${i}" aria-pressed="${answer===s}" aria-label="${readable(s)}">${s}</button>`).join('')}</div>`;
}

export function createThinkingUI(context) {
  const {app, go, cardUI, petArt} = context;
  const $ = selector => app.querySelector(selector);
  const quiz = createQuiz(context, {mode:'thinking', title:'思维', load:loadThinkingSession, renderQuestion});
  const pending = progress => [...progress.values()].filter(q=>!q.correct);
  const retry = list => quiz.start(list.slice(0,5).map(q=>shufflePuzzle(q)), 2);

  function open(params) {
    if (quiz.resume(params.round)) return {round:params.round};
    const draft = loadThinkingSession();
    const progress = thinkingProgress(loadHistory());
    const mistakes = pending(progress).length;
    const solved = [...progress.values()].filter(q=>q.correct);
    app.innerHTML = `${subjectTabs('home','thinking')}
      <div class="think-home">
        ${draft ? `<div class="resume-banner"><div><strong>还有一轮思维练习</strong><small>已答 ${draft.answers.filter(Boolean).length} / ${draft.questions.length} 题</small></div><button class="secondary" id="think-resume">继续练习</button></div>` : ''}
        <section class="think-hero">
          <div><h1>二年级 · 思维</h1>
            <p>每轮 5 题，填一填、选一选。卡住时可以看提示。</p>
            <button class="primary" data-topic="all">开始综合练习</button>
            <span>已答对 ${solved.length} / ${puzzles.size} 题</span>
          </div>
          <div class="think-pet" aria-hidden="true">${petArt()}</div>
        </section>
        <div class="pv pv-bar"><h2>选个专题练一练</h2><div class="pv-links">
          <a href="#/history?subject=thinking">练习记录</a>
          <a href="#/mistakes?subject=thinking">错题背包 · ${mistakes}</a>
        </div></div>
        <div class="think-topics">${Object.entries(topics).map(([key,label])=>{
          const total = [...puzzles.values()].filter(p=>p.topic===key).length;
          const done = solved.filter(q=>puzzles.get(q.id).topic===key).length;
          return `<button data-topic="${key}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>
            <span><strong>${label}</strong><small>${examples[key]}</small></span>
            <span class="think-count" aria-label="已答对 ${done} 题，共 ${total} 题">${done}/${total}</span></button>`;
        }).join('')}</div>
      </div>`;
    $('#think-resume')?.addEventListener('click',()=>go('thinking',{round:draft.id}));
    for (const b of app.querySelectorAll('[data-topic]'))
      b.onclick = () => quiz.start(generateThinking(progress,b.dataset.topic), 2);
    return {};
  }

  function renderQuestion(session) {
    const {questions, index, answers} = session, q = questions[index], p = lookupPuzzle(q.id);
    app.innerHTML = `<div class="pv pv-quiz think-quiz">
      <div class="pv-row"><button id="think-exit" class="text-btn">← 暂存并退出</button><b>第 ${index+1} / ${questions.length} 题</b></div>
      <progress aria-label="当前题号" max="${questions.length}" value="${index+1}"></progress>
      <section class="panel">
        <div class="think-meta"><span class="pv-tag">${topics[p.topic]}</span>${stars(p.difficulty)}</div>
        <h1 tabindex="-1">${p.expression}</h1>${figure(p.figure)}
        ${p.hint ? `<details class="think-hint">
          <summary>看提示</summary>
          <p>${p.hint}</p>
        </details>` : ''}
        ${answerArea(q,answers[index])}
        <div class="pv-row pv-actions"><button id="think-prev" class="secondary" ${index?'':'disabled'}>上一题</button>
          <button id="think-next" class="primary" ${answers[index]?'':'disabled'}>${index+1===questions.length?'交卷并批改':'下一题 →'}</button></div>
      </section></div>`;
    const next = $('#think-next'), options = app.querySelectorAll('[data-option]');
    const quizBox = $('.think-quiz');
    requestAnimationFrame(() => {
      if (quizBox.isConnected && quizBox.getBoundingClientRect().bottom > innerHeight) {
        quizBox.scrollIntoView({block:'start'});
      }
    });
    const input = $('#think-number');
    if (input) {
      input.oninput = () => {
        const value = input.value.normalize('NFKC').replace(/\D/g,'').replace(/^0+(?=\d)/,'').slice(0,4);
        if (input.value !== value) input.value = value;
        answers[index] = value;
        next.disabled = value === '';
        quiz.save();
      };
      input.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          next.click();
        }
      };
    }
    for (const b of options) b.onclick = () => {
      answers[index] = q.options[+b.dataset.option];
      for (const item of options) item.setAttribute('aria-pressed', String(item === b));
      next.disabled = false;
      quiz.save();
    };
    function move(delta) {
      session.index += delta;
      quiz.save();
      renderQuestion(session);
      $('h1').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
    $('#think-exit').onclick = () => go('thinking');
    $('#think-prev').onclick = () => move(-1);
    next.onclick = () => index+1===questions.length ? quiz.submit(next) : move(1);
  }

  function detail(q,i) {
    const p = lookupPuzzle(q.id);
    return `<article class="pv-detail think-detail"><div><div class="think-meta"><small>第 ${i+1} 题 · ${topics[p.topic]}</small>${stars(p.difficulty)}</div>
      <h3>${p.expression}</h3>${figure(p.figure)}
      <p class="${q.correct?'ok':'miss'}">${q.correct?'✓ 答对了':'你的答案'}　${q.userAnswer}${q.correct?'':`　<span class="ok">正确答案　${p.answer}</span>`}</p>
      <div class="think-guide">
        ${p.hint ? `<p><strong>思路</strong>${p.hint}</p>` : ''}
        <ol aria-label="解题步骤">${p.steps.map(step=>`<li>${step}</li>`).join('')}</ol>
      </div></div></article>`;
  }

  function result(r) {
    const miss = r.details.filter(q=>!q.correct);
    app.innerHTML = `<div class="pv pv-results think-results">${quiz.score(r,'回到思维')}
      <section class="panel"><h2>逐题回顾</h2>${r.details.map(detail).join('')}</section></div>`;
    cardUI.bindTicket(r);
    $('#pv-back').onclick = () => go('thinking');
    $('#pv-retry')?.addEventListener('click',()=>retry(miss));
  }

  function mistakes() {
    const list = pending(thinkingProgress(loadHistory()));
    app.innerHTML = `${subjectTabs('mistakes','thinking')}<div class="pv pv-results"><section class="panel">
      <div class="pv-row"><h2>思维错题 · ${list.length}</h2>${list.length ? `<button class="primary" id="think-retry">重练${Math.min(5,list.length)}题</button>`:''}</div>
      ${list.length?list.map(detail).join(''):'<p>暂时没有待巩固的题目。 <a href="#/thinking">去练习 →</a></p>'}
      </section></div>`;
    $('#think-retry')?.addEventListener('click',()=>retry(list));
  }
  return {open, result, mistakes, save:quiz.save, leave:quiz.leave};
}
