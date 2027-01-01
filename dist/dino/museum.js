import { species, parts, count, inventory, collect } from './collection.js';
import { display, showPart, rock, strike, turn, release } from './exhibit.js';
import { loadRewardHistory, storage } from '../storage.js';
import { normalizeCollection, pendingTickets } from '../cards.js';
const symbols = {
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  trophy: '<path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5M7 21h10"/>',
  gift: '<path d="M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C-2 8 7-5 12 8c14 0 5-13 0 0Z"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  rotate: '<path d="M7 17c-9-2-6-10 5-10 12 0 14 10 0 10m3-3-3 3 3 3"/>',
  bone: '<path d="M6 14 14 6a3 3 0 1 1 6-1 3 3 0 1 1-2 5l-8 8a3 3 0 1 1-6 1 3 3 0 1 1 2-5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  card: '<rect x="6" y="2" width="14" height="18" rx="3"/><path d="m13 6 3 5-3 5-3-5zM3 6v13q0 3 3 3h10"/>',
};
const icon = (id) => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + symbols[id] + '</svg>';
const logo =
  '<svg class="logo" viewBox="0 0 54 54" aria-hidden="true"><circle fill="#145645" cx="27" cy="27" r="26"/><g transform="rotate(-12 27 27)" fill="#fff0c6"><path fill-rule="evenodd" d="M7 22 12 15 22 10 31 12 40 19 46 24 46 31 42 30 40 34 38 30 34 33 32 28 29 31 26 26 22 26 16 31 10 29ZM16 19Q16 14 22 15T23 23Q15 25 16 19M28 18L36 24 28 23ZM40 24l3 2-3 1Z"/><path d="M13 33 18 31 26 35 29 33 31 37 35 35 36 38 42 37 38 42 30 42Z"/></g></svg>';
const stoneIcon =
  '<svg viewBox="0 0 44 44" class="stone" aria-hidden="true"><path fill="#7f472d" d="M2 27 7 13 21 4 34 7 43 23 38 36 17 41 6 36Z"/><path fill="#c07c40" d="M3 26 8 14 21 5 33 8 40 23 31 32 16 36Z"/><path fill="#f5bb64" d="M3 26 8 14 21 5 33 8 23 10 12 18Z"/><path fill="none" stroke="#ffe09d" stroke-width="2.7" stroke-linecap="round" d="M13 27Q9 16 21 14C36 11 36 29 24 30S16 19 22 19Q30 19 24 25l-2-1"/></svg>';

export function mount({ root, params, go, sync, signal, chime }) {
  const $ = (s) => root.querySelector(s);
  root.querySelector('p').remove();
  const content = document.createElement('div');
  content.innerHTML =
    '<nav aria-label="考古馆工具"></nav><main></main><dialog aria-labelledby="popup"></dialog><div role="status" id="toast"></div>';
  root.append(content);
  const main = $('main'),
    dialog = $('dialog'),
    nav = $('nav');
  let state = inventory(loadRewardHistory()),
    selected = state.latest ?? 0,
    detail = false,
    filter = 0,
    hits = 0,
    busy = false,
    queued = 0,
    timer;
  let target = state.unused.includes(params.open) ? params.open : null;
  const requested = Number(params.specimen);
  if (Number.isInteger(requested) && species[requested]) {
    selected = requested;
    detail = true;
  }
  function refresh() {
    state = inventory(loadRewardHistory());
    if (!busy && !dialog.open) show();
  }
  window.addEventListener(
    'storage',
    (e) => {
      if (e.key === 'math-island-v1:history' || e.key === 'math-island-v1:games' || e.key === null) {
        if (!busy && !dialog.open) refresh();
      }
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      dialog.close();
      release();
    },
    { once: true },
  );
  function fail(error) {
    if (signal.aborted) return;
    busy = false;
    dialog.close();
    refresh();
    notify(error.message);
  }
  const total = () => state.masks.map(count).reduce((x, y) => x + y, 0);
  const left = () => state.unused.length;
  const no = (i) => 'NO. ' + String(i + 1).padStart(3, '0');
  const complete = () => state.masks.filter((x) => x === 63).length;
  const bars = (n) =>
    '<div class="bars">' +
    parts.map((_, i) => '<i class="' + (i < n ? 'lit' : '') + '"></i>').join('') +
    '</div>';
  const portrait = (i) =>
    '<div class="portrait" style="background-position:' +
    ((i % 4) * 100) / 3 +
    '% ' +
    (i < 4 ? 0 : 100) +
    '%"></div>';
  function notify(msg) {
    $('#toast').textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => ($('#toast').textContent = ''), 2600);
  }
  function heading() {
    nav.innerHTML =
      '<button class="brand" data-do="home">' +
      logo +
      '恐龙考古馆</button><div class="tools"><button class="help" data-do="help" aria-label="玩法说明">' +
      icon('help') +
      '</button><button class="rewards" data-do="rewards">' +
      icon('gift') +
      '我的奖励</button><button class="gold" data-do="open">' +
      stoneIcon +
      (state.pending ? '去拼装' : '开化石 <b>' + left() + '</b>') +
      '</button></div>';
  }
  function shelf() {
    const labels = ['全部', '修复中', '已集齐', '未发现'];
    const list = species
      .map((d, i) => {
        const n = count(state.masks[i]);
        if (filter && filter !== (n === 0 ? 3 : n === 6 ? 2 : 1)) return '';
        return (
          '<button data-do="select" data-index="' +
          i +
          '" class="card ' +
          (n ? '' : 'unknown') +
          '"><div class="picture">' +
          portrait(i) +
          '<span class="tag">' +
          no(i) +
          '</span>' +
          (n === 6 ? '<span class="seal">' + icon('trophy') + '已集齐</span>' : '') +
          '</div><div class="line"><strong>' +
          d[0] +
          '</strong><span>' +
          (n ? icon('bone') + ' ' + n + ' / 6' : '未发现') +
          '</span></div>' +
          bars(n) +
          '</button>'
        );
      })
      .join('');
    $('#below').innerHTML =
      '<div class="section"><h2>' +
      icon('book') +
      '恐龙图鉴</h2><span class="counter">已集齐 <b>' +
      complete() +
      ' / 8</b></span><div class="filters">' +
      labels
        .map(
          (l, i) =>
            '<button data-do="filter" data-index="' +
            i +
            '" aria-pressed="' +
            (filter === i) +
            '">' +
            l +
            '</button>',
        )
        .join('') +
      '</div></div><div class="grid">' +
      (list || '<p>这里还没有标本，试试其他分类吧。</p>') +
      '</div>';
  }
  function show(i = selected, open = detail, arrival = -1) {
    if (open !== detail || i !== selected) sync(open ? { specimen: i } : {});

    selected = i;
    detail = open;
    heading();
    const [name, latin, age, food, fact] = species[i];
    const mask = state.masks[i],
      n = count(mask);
    main.innerHTML =
      '<section class="hero"><div class="info"><div class="serial">' +
      no(i) +
      ' <i></i> ' +
      age +
      ' · ' +
      food +
      '</div><h1>' +
      name +
      '</h1><em>' +
      latin +
      '</em><div class="progress"><div class="line"><span>' +
      icon('bone') +
      '骨架收集</span><b>' +
      n +
      ' / 6</b></div>' +
      bars(n) +
      '</div><button class="light" data-do="' +
      (open ? 'home' : 'detail') +
      '">' +
      (open ? icon('back') + '返回图鉴' : '查看标本' + icon('next')) +
      '</button></div><div class="stage" tabindex="0" aria-label="' +
      name +
      '骨架，拖动或按左右键旋转"></div><div class="controls"><button aria-label="向左转" data-do="left">' +
      icon('back') +
      '</button><span>' +
      icon('rotate') +
      '拖动旋转</span><button aria-label="向右转" data-do="right">' +
      icon('next') +
      '</button></div></section><section id="below"></section>';
    if (open) {
      $('#below').innerHTML =
        '<div class="section"><h2>' +
        icon('bone') +
        '骨架拼图</h2><span class="counter">' +
        (n === 6 ? '已集齐' : '还差 ' + (6 - n) + ' 片') +
        '</span><div class="switch"><button data-do="prev">' +
        icon('back') +
        '上一种</button><button data-do="next">下一种' +
        icon('next') +
        '</button></div></div><div class="parts">' +
        parts
          .map(
            (l, j) =>
              '<button data-do="part" data-index="' +
              j +
              '" class="' +
              (mask & (1 << j) ? 'owned' : '') +
              '"><small>0' +
              (j + 1) +
              '</small>' +
              l +
              icon(mask & (1 << j) ? 'check' : 'help') +
              '</button>',
          )
          .join('') +
        '</div><article>' +
        portrait(i) +
        '<div><h3>观察笔记</h3><p>' +
        fact +
        '</p><small>骨架为游戏示意，各标本按展台大小缩放。</small></div></article>';
    } else shelf();
    busy = arrival !== -1;
    display($('.stage'), i, mask, arrival, () => {
      busy = false;
      if (n === 6) victory(i);
      else notify(parts[arrival] + '已归位，还差 ' + (6 - n) + ' 片！');
    });
    $('.stage').onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        turn(e.key === 'ArrowRight' ? 0.4 : -0.4);
      }
    };
  }
  function modal(content, dark = false) {
    dialog.className = dark ? 'dark' : '';
    dialog.innerHTML =
      '<button class="close" data-do="close" aria-label="关闭">' + icon('close') + '</button>' + content;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.wide')?.focus({ preventScroll: true });
  }
  function dismiss() {
    dialog.close();
    refresh();
  }
  function rewards() {
    const tickets = pendingTickets(loadRewardHistory(), normalizeCollection(storage.read('cards', {}))).length;
    modal(`<div class="medal">${icon('gift')}</div><h2 id="popup">我的奖励</h2>
   <p>每轮练习送 1 次抽卡和 1 块化石。玩 24 点每答对 5 题也能选其中一份，每天最多选两份。</p>
   <div class="duo"><div>${icon('card')}可抽卡 <b>${tickets} 次</b></div><div>${stoneIcon}未开化石 <b>${left()} 块</b></div></div>
   <button class="gold wide" data-do="open">${state.pending ? '继续拼装' : '开化石'}</button>
   <button class="sub" data-do="cards">去抽卡背包</button>`);
  }
  function mine() {
    state = inventory(loadRewardHistory());
    if (state.pending) return reveal();
    if (!left() || total() === 48) {
      modal(
        '<div class="medal">' +
          icon(total() === 48 ? 'trophy' : 'bone') +
          '</div><h2 id="popup">' +
          (total() === 48 ? '8 种恐龙全都入馆啦！' : '化石都打开啦') +
          '</h2><p>' +
          (total() === 48 ? '新化石会保留在背包，等待下一批恐龙。' : '再完成一轮练习，获得一块新化石。') +
          '</p><button class="gold wide" data-do="' +
          (total() === 48 ? 'home' : 'practice') +
          '">' +
          (total() === 48 ? '看图鉴' : '去练习') +
          '</button>',
      );
      return;
    }
    hits = 0;
    queued = 0;
    modal(
      '<div class="kicker">化石修复室</div><h2 id="popup">敲开神秘化石</h2><button class="rockview" data-do="hit" aria-label="敲击化石"></button><div class="steps"><i></i><i></i><i></i></div><button class="gold wide" data-do="hit">敲一敲</button><p>敲 3 下，看看里面藏着什么</p>',
      true,
    );
    target = state.unused.includes(target) ? target : state.unused.at(-1);
    $('.rockview').insertAdjacentHTML(
      'beforeend',
      `<span class="ring"></span><svg class="hammer" aria-hidden="true" viewBox="0 0 160 160">
   <defs><linearGradient id="steel" x2=".25" y2="1"><stop stop-color="#fcf9e6"/><stop offset=".42" stop-color="#9ab3bd"/><stop offset=".5" stop-color="#48606d"/><stop offset="1" stop-color="#283845"/></linearGradient><linearGradient id="oak" x2="1" y2="0"><stop stop-color="#804726"/><stop offset=".47" stop-color="#ffc570"/><stop offset="1" stop-color="#824327"/></linearGradient></defs>
   <g transform="rotate(-42 80 80)"><rect x="71" y="20" width="18" height="122" rx="8" fill="url(#oak)" stroke="#6c3926" stroke-width="2"/>
   <rect x="68" y="96" width="24" height="49" rx="8" fill="#583529" stroke="#271920" stroke-width="2"/>
   <path d="M69 105h22m-22 10h22m-22 10h22m-22 10h22" stroke="#a86a3e" stroke-width="4"/>
   <path d="M20 20h23l7 6h40q42 0 54 32-25-16-54-12H49l-7 6H20Z" fill="url(#steel)" stroke="#29313d" stroke-width="2"/>
   <rect x="68" y="19" width="25" height="34" rx="5" fill="#cd883a" stroke="#fae2a1" stroke-width="3"/><circle cx="80" cy="36" r="6" fill="#84502d"/></g></svg>`,
    );
    rock($('.rockview'));
  }
  async function hit() {
    if (busy || hits >= 3) return;
    busy = true;
    hits++;
    $('.steps i:nth-child(' + hits + ')').className = 'on';
    if (hits === 3) {
      try {
        state = await collect(storage, { type: 'open', id: target });
      } catch (error) {
        fail(error);
        return;
      }
      if (signal.aborted) return;
      target = null;
      heading();
    }
    const surface = $('.rockview');
    surface.dataset.step = hits;
    $('.steps + button + p').textContent = ['', '裂开了一条缝！', '里面透出了金光！', ''][hits];
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      surface
        .querySelector('.hammer')
        .animate(
          [
            { transform: 'rotate(18deg)' },
            { transform: 'rotate(-38deg)', offset: 0.3 },
            { transform: 'rotate(-24deg)', offset: 0.46 },
            { transform: 'rotate(18deg)' },
          ],
          { duration: hits === 3 ? 780 : 355, easing: 'ease-out' },
        );
      surface.querySelector('.ring').animate(
        [
          { transform: 'scale(.35)', opacity: 0.95 },
          { transform: 'scale(1.7)', opacity: 0 },
        ],
        { duration: hits === 3 ? 600 : 340, delay: hits === 3 ? 195 : 95 },
      );
    }
    $('.steps + button').textContent = ['', '再敲一下', '最后一下', '发现骨片！'][hits];
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let j = 0; j < (hits === 3 ? 54 : 18); j++) {
        const dust = document.createElement('i');
        dust.className = 'dust';
        const d = 90 + Math.random() * 145;
        dust.style.setProperty('--x', d * Math.sin(j * 2.4) + 'px');
        dust.style.setProperty('--y', d * Math.cos(j * 2.4) + 'px');
        dust.style.animationDelay = (hits === 3 ? 235 : 92) + Math.random() * 48 + 'ms';
        dust.style.background = j % 3 === 0 ? '#b57538' : '#ffe097';
        surface.append(dust);
        dust.onanimationend = () => dust.remove();
      }
    }
    strike(hits, () => {
      busy = false;
      if (hits === 3) {
        chime();
        reveal();
      } else if (queued) {
        queued--;
        hit();
      }
    });
  }
  function reveal() {
    const { i, k } = state.pending;
    modal(
      '<div class="kicker">发现新骨片</div><h2 id="popup">' +
        species[i][0] +
        ' · ' +
        parts[k] +
        '</h2><div class="rockview prize"></div><p>' +
        (count(state.masks[i]) === 5
          ? '最后一片！马上就能拼出完整骨架'
          : '拼装后将收集 ' + (count(state.masks[i]) + 1) + ' / 6 片') +
        '</p><button class="gold wide" data-do="install">拼到骨架上 ' +
        icon('next') +
        '</button>',
      true,
    );
    showPart($('.rockview'), i, k);
  }
  function victory(i) {
    modal(
      '<div class="banner">' +
        portrait(i) +
        '</div><div class="medal">' +
        icon('trophy') +
        '</div><h2 id="popup">' +
        species[i][0] +
        '入馆啦！</h2><p>6 片骨架全部归位 · 已集齐 ' +
        complete() +
        ' / 8 种</p><button class="gold wide" data-do="close">欣赏完整骨架</button><button class="sub" data-do="charm">已解锁恐龙挂件，去佩戴</button>',
    );
  }
  function help() {
    modal(
      '<div class="medal">' +
        icon('book') +
        '</div><h2 id="popup">考古员手册</h2><div class="guide"><p>每轮交卷，抽卡机会和化石各得 1 份。化石可以攒着慢慢开。</p><p>敲 3 下得到一片还没有的骨架。金色代表新发现，半透明的部分还在等你找到。</p><p>集齐 6 片，恐龙就能入馆。点开图鉴，拖动标本看看它的特点。</p></div><button class="gold wide" data-do="close">知道了</button>',
    );
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (!busy) dismiss();
  };
  root.addEventListener(
    'click',
    async (e) => {
      const btn = e.target.closest('[data-do]');
      if (!btn) return;
      if (busy) {
        if (btn.dataset.do === 'hit' && hits + queued < 3) queued++;
        return;
      }
      const j = Number(btn.dataset.index);
      switch (btn.dataset.do) {
        case 'home':
          dialog.close();
          filter = 0;
          show(selected, false);
          window.scrollTo(0, 0);
          break;
        case 'help':
          help();
          break;
        case 'close':
          dismiss();
          break;
        case 'select':
          show(j, true);
          window.scrollTo(0, 0);
          break;
        case 'detail':
          show(selected, true);
          break;
        case 'prev':
        case 'next':
          show((selected + (btn.dataset.do === 'next' ? 1 : 7)) % 8, true);
          break;
        case 'left':
        case 'right':
          turn(btn.dataset.do === 'right' ? 0.45 : -0.45);
          break;
        case 'filter':
          filter = j;
          shelf();
          break;
        case 'part':
          modal(
            '<div class="kicker">' +
              species[selected][0] +
              '</div><h2 id="popup">' +
              parts[j] +
              '</h2><div class="rockview prize"></div><p>' +
              (state.masks[selected] & (1 << j) ? '已归位 · 拖动查看细节' : '尚未发现 · 骨片预览') +
              '</p><button class="gold wide" data-do="close">返回标本</button>',
            true,
          );
          showPart($('.rockview'), selected, j);
          break;
        case 'rewards':
          rewards();
          break;
        case 'practice':
          go('home');
          break;
        case 'charm':
          go('avatar', {slot:'charm'});
          break;
        case 'cards':
          go('cards');
          break;
        case 'open':
          mine();
          break;
        case 'hit':
          hit();
          break;
        case 'install': {
          const { i, k, id } = state.pending;
          busy = true;
          try {
            state = await collect(storage, { type: 'install', id });
          } catch (error) {
            fail(error);
            return;
          }
          if (signal.aborted) return;
          dialog.close();
          filter = 0;
          window.scrollTo(0, 0);
          chime(state.masks[i] === 63);
          show(i, true, k);
          break;
        }
      }
    },
    { signal },
  );
  show();
  if (params.open) {
    sync(detail ? { specimen: selected } : {}, { replace: true });
    if (target || state.pending) mine();
  }
}
