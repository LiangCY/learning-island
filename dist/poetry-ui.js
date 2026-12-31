import {
  library,
  labels,
  byline,
  poemName,
  linesOf,
  generatePoetry,
  mixOptions,
  gradePoetry,
  poetryMistakes,
  joinOrder,
  orderLines,
  moveLine,
  questionText,
} from './poetry.js';
import { storage, loadHistory, loadRewardHistory, loadPoetrySession } from './storage.js';
import { GRADES, formatTime } from './math.js';
import { PETS, roundGrowth } from './companions.js';
import { gameRewards } from './game-wallet.js';
import { coinRewards } from './habitat.js';
import { rewardPanel, withHistoryLock } from './dino/collection.js';

function bindOrder(list, lines, commit) {
  const rows = [...list.children];
  let drag;

  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const { from, to } = drag;
    drag = null;
    for (const [i, row] of rows.entries()) {
      row.firstElementChild.textContent = i + 1;
      row.style.transform = '';
      row.classList.remove('dragging');
    }
    if (event.type === 'pointerup' && from !== to && list.isConnected) {
      commit(moveLine(lines, from, to), to);
    }
  }
  for (const [from, row] of rows.entries()) {
    row.onpointerdown = (event) => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      row.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId,
        from,
        to: from,
        start: event.clientY,
        tops: rows.map((item) => item.getBoundingClientRect().top),
      };
      row.classList.add('dragging');
    };
    row.onpointermove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      // Keep the captured element in place in the DOM until the drop.
      const { tops, start } = drag;
      const y = Math.max(tops[0], Math.min(tops.at(-1), tops[from] + event.clientY - start));
      const to = tops.reduce((best, top, i) => (Math.abs(top - y) < Math.abs(tops[best] - y) ? i : best), 0);
      row.style.transform = `translateY(${y - tops[from]}px)`;
      if (drag.to === to) return;
      drag.to = to;
      const preview = moveLine(rows, from, to);
      rows.forEach((item, i) => {
        const position = preview.indexOf(item);
        item.firstElementChild.textContent = position + 1;
        if (item !== row) item.style.transform = `translateY(${tops[position] - tops[i]}px)`;
      });
    };
    row.onpointerup = row.onpointercancel = row.onlostpointercapture = finish;
    row.onkeydown = (event) => {
      if (drag || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const to = from + (event.key === 'ArrowUp' ? -1 : 1);
      if (rows[to]) commit(moveLine(lines, from, to), to);
    };
  }
}

export function subjectTabs(view, poetry = false) {
  const href = view === 'home' ? '#/poetry' : '#/' + view + '?subject=poetry';
  return `<div class="subject-tabs" role="group" aria-label="选择学科"><a href="#/${view}" ${poetry ? '' : 'aria-current="page"'}><b>＋</b>数学口算</a><a href="${href}" ${poetry ? 'aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15"/></svg>语文古诗词</a></div>`;
}

function ruby(chars, syllables, hide = () => false) {
  let pos = 0;
  const py = syllables.split(' ');
  return [...chars]
    .map((c) => {
      if (!/\p{Script=Han}/u.test(c)) return `<span class="pv-punct">${c}</span>`;
      const sound = py[pos++];
      return hide(pos - 1) ? '<span class="pv-hidden">□</span>' : `<ruby>${c}<rt>${sound}</rt></ruby>`;
    })
    .join('');
}
const masks = ['原文', '遮关键词', '留首字', '全部隐藏'];
function verses(p, mask) {
  let offset = 0;
  const py = p.py.split(' ');
  return linesOf(p)
    .map((line, i) => {
      const len = line.replace(/[，。！？]/g, '').length;
      const syllables = py.slice(offset, offset + len).join(' ');
      offset += len;
      return `<div class="pv-line">${ruby(line.replace('鹅鹅鹅', '鹅，鹅，鹅'), syllables, (k) => mask === 3 || (mask === 2 && k > 0) || (mask === 1 && (k === len - 1 || k === 1)))}</div>`;
    })
    .join('');
}

export function createPoetryUI({
  app,
  go,
  chime,
  confetti,
  toast,
  confirmDialog,
  escapeHtml: esc,
  cardUI,
  getPet,
  getName,
  getGrade,
}) {
  const $ = (selector) => app.querySelector(selector);
  const all = (selector) => app.querySelectorAll(selector);
  let grade,
    active,
    selected = new Set(),
    count = 10,
    mask = 0,
    showPy = true,
    session,
    started = 0;
  const gradePoems = () => [...library.values()].filter((p) => p.grade === grade);
  const firstPoem = (g) => library.get([0, 4, 9, 45, 56, 33, 72][g]);
  const history = () => loadHistory().filter((r) => r.mode === 'poetry');
  const title = (p) => `《${poemName(p)}》`;
  function open(params) {
    if (params.round) {
      const saved = loadPoetrySession();
      if (saved?.id === params.round) {
        session = saved;
        started = performance.now();
        renderQuestion();
        return { round: session.id };
      }
    }
    const p = library.get(Number(params.id));
    const target = p?.grade || grade || getGrade();
    if (grade !== target) {
      grade = target;
      active = firstPoem(grade);
      selected = new Set(gradePoems().map((poem) => poem.id));
    }
    active = p || active;
    if (selected.size <= 1) selected = new Set([active.id]);
    mask = 0;
    renderLibrary();
    return { id: active.id };
  }

  function renderLibrary() {
    const list = gradePoems(),
      p = active,
      draft = loadPoetrySession();
    const mistakes = poetryMistakes(history()).length;
    app.innerHTML = `${subjectTabs('home', true)}
   <div class="pv">
    ${draft ? `<div class="resume-banner"><div><strong>还有一轮古诗词练习</strong><small>已答 ${draft.answers.filter(Boolean).length} / ${draft.questions.length} 题</small></div><button class="secondary" id="pv-continue">继续练习</button></div>` : ''}
    <div class="pv-bar">
     <div class="pv-grades" role="group" aria-label="建议年级">${GRADES.map((g, i) => `<button aria-pressed="${grade === i + 1}" data-pgrade="${i + 1}">${g}年级</button>`).join('')}</div>
     <div class="pv-links"><a href="#/history?subject=poetry">练习记录</a><a href="#/mistakes?subject=poetry">错题背包 · ${mistakes}</a></div>
    </div>
    <div class="pv-layout">
     <aside class="panel pv-index">
      <div class="pv-row"><h2>选诗 <small>共 ${list.length} 篇</small></h2><button class="text-btn" id="pv-all">${selected.size === list.length ? '只选当前' : '全选'}</button></div>
      <p>点诗名阅读，勾选多篇混合练习</p>
      <div class="pv-list">${list.map((x) => `<div class="pv-item ${x === p ? 'current' : ''}"><button data-read="${x.id}" aria-pressed="${x === p}"><strong>${poemName(x)}</strong><small>${x.author} · ${mask ? '第 ' + x.id + ' 篇' : linesOf(x)[0].slice(0, -1)}</small></button><label><input type="checkbox" aria-label="选择${x.title}，第 ${x.id} 篇" data-select="${x.id}" ${selected.has(x.id) ? 'checked' : ''}></label></div>`).join('')}</div>
      <div class="pv-setup">
       <div class="pv-row"><b>已选 ${selected.size} 篇</b><div class="pv-toggle">${[5, 10, 20].map((n) => `<button data-count="${n}" aria-pressed="${count === n}">${n} 题</button>`).join('')}</div></div>
       <button class="primary" id="pv-start" ${!selected.size ? 'disabled' : ''}>开始练习 <span>→</span></button>
       <small>填空 · 配对 · 排序 · 找错 · 理解</small>
      </div>
     </aside>
     <section class="pv-reader">
      <div class="pv-sheet ${showPy ? '' : 'no-py'}">
       <div class="pv-row"><span class="pv-book">课标推荐 · ${String(p.id).padStart(2, '0')} / 75</span><button class="pv-pinyin" aria-pressed="${showPy}" id="pv-py">拼音 ${showPy ? '开' : '关'}</button></div>
       <h1>${ruby(p.title, p.titlePy)}${p.excerpt ? '<small>（节选）</small>' : ''}</h1>
       <div class="pv-author">${p.dynasty ? `〔${p.dynasty}〕 ` : ''}${ruby(p.author, p.authorPy)}</div>
       <div class="pv-text">${verses(p, mask)}</div>
       <div class="pv-masks"><div class="pv-toggle">${masks.map((m, i) => `<button data-mask="${i}" aria-pressed="${mask === i}">${m}</button>`).join('')}</div>
       <button id="pv-reveal" class="secondary">${mask ? '核对原文' : '试着背诵'}</button></div>
      </div>
      ${mask ? '' : `<div class="pv-notes"><div><h3>注释</h3><p>${p.note}</p></div><div><h3>译文</h3><p>${p.translation}</p></div></div>`}
     </section>
    </div>
    <p class="local-note">年级为建议分组 · 拼音标注普通话本调，朗读时“一”和“不”随语境变调。</p>
   </div>`;
    const item = $('.pv-item.current'),
      box = $('.pv-list');
    box.scrollLeft = item.offsetLeft - (box.clientWidth - item.clientWidth) / 2;
    box.scrollTop = item.offsetTop - (box.clientHeight - item.clientHeight) / 2;
    $('#pv-continue')?.addEventListener('click', () => go('poetry', { round: draft.id }));
    for (const b of all('[data-pgrade]'))
      b.onclick = () => go('poetry', { id: firstPoem(+b.dataset.pgrade).id });
    for (const b of all('[data-read]')) b.onclick = () => go('poetry', { id: b.dataset.read });
    for (const b of all('[data-select]'))
      b.onchange = () => {
        const id = +b.dataset.select;
        b.checked ? selected.add(id) : selected.delete(id);
        refresh();
      };
    function refresh() {
      const y = box.scrollTop,
        x = box.scrollLeft;
      renderLibrary();
      $('.pv-list').scrollTop = y;
      $('.pv-list').scrollLeft = x;
    }
    $('#pv-all').onclick = () => {
      selected = selected.size === list.length ? new Set([p.id]) : new Set(list.map((x) => x.id));
      refresh();
    };
    $('#pv-py').onclick = () => {
      showPy = !showPy;
      refresh();
    };
    $('#pv-reveal').onclick = () => {
      mask = mask ? 0 : 3;
      refresh();
    };
    for (const b of all('[data-mask]'))
      b.onclick = () => {
        mask = +b.dataset.mask;
        refresh();
      };
    for (const b of all('[data-count]'))
      b.onclick = () => {
        count = +b.dataset.count;
        refresh();
      };
    $('#pv-start').onclick = () => start(generatePoetry([...selected], count));
  }
  function start(questions) {
    const begin = () => {
      const id = crypto.randomUUID(),
        grade = library.get(questions[0].poemId).grade;
      const draft = {
        id,
        grade,
        petId: getPet(),
        name: getName(),
        questions,
        answers: questions.map(() => ''),
        index: 0,
        elapsed: 0,
      };
      if (storage.write('poetry-session', draft)) go('poetry', { round: id });
    };
    if (loadPoetrySession())
      confirmDialog('重新开始古诗词练习？', '这会替换尚未完成的古诗词练习。', '重新开始', begin);
    else begin();
  }
  function save() {
    if (!session) return;
    const now = performance.now();
    session.elapsed += now - started;
    started = now;
    if (loadPoetrySession()?.id === session.id) storage.write('poetry-session', session);
  }
  function leave({ saveDraft = true } = {}) {
    if (saveDraft) save();
    session = null;
  }
  window.addEventListener('pagehide', save);
  function renderQuestion() {
    const { questions, index, answers } = session,
      q = questions[index],
      p = library.get(q.poemId);
    const order = q.type === 'order',
      typo = q.type === 'typo';
    const value = answers[index];
    const options = order ? orderLines(q.options, value) : q.options;
    const tips = {
      fill: '选一个字填进方框',
      pair: '接下来是哪一句？',
      order: '拖动诗句或用 ↑ ↓ 键调整顺序',
      typo: '点出下面诗句里写错的字',
      meaning: '选出最符合诗意的一项',
    };
    app.innerHTML = `<div class="pv pv-quiz"><div class="pv-row"><button id="pv-exit" class="text-btn">← 暂存并退出</button><b>第 ${index + 1} / ${questions.length} 题</b></div>
  <progress max="${questions.length}" value="${index + 1}"></progress>
  <section class="panel"><span class="pv-tag">${labels[q.type]}</span><h2>${title(p)} · ${byline(p)}</h2>
  <p>${tips[q.type]}</p>
  ${typo ? '' : `<h1 class="${q.type === 'fill' || q.type === 'pair' ? 'pv-verse' : ''}">${esc(questionText(q))}</h1>`}
  <div class="pv-options ${typo ? 'typo' : q.type}">${options
    .map((s, i) => {
      if (order)
        return `<button aria-label="第 ${i + 1} 行，${esc(s)}，用上下方向键移动"><b>${i + 1}</b>${esc(s)}<span aria-hidden="true"></span></button>`;
      return `<button data-option="${i}" aria-pressed="${value === s}">${esc(s)}</button>`;
    })
    .join('')}</div>
  <div class="pv-row pv-actions"><button class="secondary" id="pv-prev" ${index === 0 ? 'disabled' : ''}>上一题</button><button class="primary" id="pv-next" ${value ? '' : 'disabled'}>${index === questions.length - 1 ? '交卷并批改' : '下一题 →'}</button></div></section>
  </div>`;
    if (order)
      bindOrder($('.pv-options.order'), options, (sorted, destination) => {
        answers[index] = joinOrder(sorted);
        save();
        renderQuestion();
        $('.pv-options.order').children[destination].focus({ preventScroll: true });
      });
    for (const b of all('[data-option]'))
      b.onclick = () => {
        answers[index] = q.options[+b.dataset.option];
        save();
        renderQuestion();
        app.querySelector('[data-option="' + b.dataset.option + '"]').focus({ preventScroll: true });
      };
    $('#pv-prev').onclick = () => move(-1);
    $('#pv-exit').onclick = () => go('poetry', { id: p.id });
    $('#pv-next').onclick = () => {
      if (order) answers[index] = joinOrder(options);
      return index + 1 === questions.length ? submit() : move(1);
    };
    function move(delta) {
      session.index += delta;
      save();
      renderQuestion();
      window.scrollTo(0, 0);
    }
  }
  async function submit() {
    const current = session;
    $('#pv-next').disabled = true;
    try {
      await withHistoryLock(() => {
        if (!session || current !== session) return;
        save();
        const history = loadHistory();
        if (!history.some((r) => r.id === current.id)) {
          const graded = gradePoetry(current.questions, current.answers);
          const growth = roundGrowth(loadRewardHistory(), current.petId, graded.correct);
          const record = {
            id: current.id,
            mode: 'poetry',
            grade: current.grade,
            name: current.name,
            petId: current.petId,
            elapsed: Math.round(current.elapsed),
            date: new Date().toISOString(),
            growth,
            cardTicket: true,
            fossilTicket: true,
            ...graded,
          };
          if (!storage.write('history', [record, ...history])) throw Error('存储空间不足，请稍后再交卷。');
        }
        if (loadPoetrySession()?.id === current.id) storage.remove('poetry-session');
        session = null;
        go('result', { id: current.id });
        chime(true);
        confetti();
      });
    } catch (error) {
      toast(error.message);
      if (session) renderQuestion();
    }
  }

  function detail(q) {
    const p = library.get(q.poemId);
    return `<div class="pv-detail"><div><small>${labels[q.type]} · ${title(p)}</small><h3>${esc(questionText(q))}</h3>
   <p class="${q.correct ? 'ok' : 'miss'}">${q.correct ? '✓ 答对了' : '你的答案'}　${esc(q.userAnswer)}</p>
   ${q.correct || q.type === 'typo' ? '' : `<p>正确答案　${esc(q.answer)}</p>`}
   <p>${esc(q.explanation)}</p></div><a href="#/poetry?id=${p.id}">读原诗 →</a></div>`;
  }
  function result(r) {
    const allRounds = loadHistory(),
      miss = r.details.filter((q) => !q.correct);
    const leaves = coinRewards(allRounds).find((x) => x.id === r.id)?.total || 0;
    const coins = gameRewards(allRounds).find((x) => x.id === r.id)?.total || 0;
    app.innerHTML = `<div class="pv pv-results"><section class="pv-sheet">
  <span class="pv-tag">古诗词 · ${GRADES[r.grade - 1]}年级</span>
  <h1>答对 ${r.correct} / ${r.total} 题</h1>
  <p>${r.accuracy}% 正确率　·　用时 ${formatTime(r.elapsed)}</p>
  <div class="pv-earn"><a href="#/pets">${PETS[r.petId]?.name || '伙伴'} +${r.correct} 成长积分</a><a href="#/pets">+${leaves} 叶子币</a><a href="#/games">+${coins} 游戏币</a></div>
  <div class="pv-buttons"><button class="secondary" id="pv-back">回诗词库</button>${miss.length ? `<button class="primary" id="pv-retry">重练错题 · ${miss.length}</button>` : ''}</div>
  </section>${cardUI.ticketPanel(r)}${rewardPanel(r)}
  <section class="panel"><h2>逐题回顾</h2>${r.details.map(detail).join('')}</section></div>`;
    cardUI.bindTicket(r);
    $('#pv-back').onclick = () => go('poetry', { id: r.details[0].poemId });
    $('#pv-retry')?.addEventListener('click', () => start(miss.map(mixOptions)));
  }
  function mistakes() {
    const pending = poetryMistakes(history());
    app.innerHTML = `${subjectTabs('mistakes', true)}<div class="pv pv-results"><h1>古诗词错题背包</h1>
  ${
    pending.length
      ? GRADES.map((g, i) => {
          const list = pending.filter((q) => library.get(q.poemId).grade === i + 1);
          return list.length
            ? `<section class="panel"><div class="pv-row"><h2>${g}年级 · ${list.length} 道题</h2><button class="primary" data-retry="${i + 1}">${list.length > 20 ? '重练前 20 题' : '重练这些题'}</button></div>${list.map(detail).join('')}</section>`
            : '';
        }).join('')
      : '<section class="panel">暂时没有待巩固的诗词题。 <a href="#/poetry">去读诗 →</a></section>'
  }</div>`;
    for (const b of all('[data-retry]'))
      b.onclick = () =>
        start(
          pending
            .filter((q) => library.get(q.poemId).grade === +b.dataset.retry)
            .slice(0, 20)
            .map(mixOptions),
        );
  }
  return { open, leave, save, mistakes, result };
}
