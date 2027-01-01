import { suits, suitFor, puzzleInventory, placePiece } from './avatar/puzzles.js';
import { storage, loadRewardHistory } from './storage.js';

const piece =
  '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path fill="#ffd26b" stroke="#97521a" stroke-width="1.6" stroke-linejoin="round" d="M4 9h8a4.4 4.4 0 1 1 7 0h7v7a4.2 4.2 0 1 0 0 7v6h-8a4 4 0 1 0-7 0H4v-7a4 4 0 1 0 0-7Z"/></svg>';
export function puzzleReward(r) {
  const suit = suitFor(r.puzzle);
  if (!suit && r.puzzle !== '') return '';
  return `<section class="fossil-reward puzzle-reward">${piece}<div><span class="eyebrow">拼图衣橱</span>
  <h2>${suit ? suit.name + ' · 碎片已拼好' : '拼图碎片 +1 块'}</h2><p>选一套喜欢的衣服，拼满九格就能穿。</p></div>
  <a class="secondary" href="#/puzzles${suit ? '?suit=' + suit.id : ''}">${suit ? '查看拼图' : '去拼图'}</a></section>`;
}

// Reveal the face first. Each additional piece fills a different square.
const order = [1, 4, 0, 6, 2, 8, 3, 5, 7];
export function renderPuzzles({ app, params, go, toast, chime, confetti }) {
  let state = puzzleInventory(loadRewardHistory());
  const recent = suitFor(state.latest);
  const suit =
    suitFor(params.suit) ||
    (recent && state.counts[recent.id] < 9 ? recent : suits.find((s) => state.counts[s.id] < 9)) ||
    recent ||
    suits[0];
  const { id, name, detail, tint } = suit;
  function show(placed = false) {
    const { counts, unused } = state;
    const n = counts[id],
      done = n >= 9;
    const collected = suits.filter((s) => counts[s.id] >= 9).length;
    const tip =
      collected === suits.length
        ? '四套都集齐啦！多余的碎片会保留在这里。'
        : '每轮练习送一块，24 点也能选。拼满九格就能穿！';
    const tiles = order
      .map((_, i) => {
        const rank = order.indexOf(i);
        return `<i class="${rank < n ? 'found' : ''} ${placed && rank === n - 1 ? 'arrived' : ''}" style="background-position:${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%"></i>`;
      })
      .join('');
    app.innerHTML = `<section class="puzzle-room">
      <header><div><h1>拼图衣橱</h1><p>${tip}</p></div>
      <strong>${piece} 可用碎片　${unused.length}</strong></header>
      <div class="puzzle-layout">
        <nav aria-label="选择要拼的套装"><h2>我的套装 <small>已解锁 ${collected} / ${suits.length}</small></h2>
        ${suits
          .map(
            (
              s,
            ) => `<a href="#/puzzles?suit=${s.id}" style="--tint:${s.tint}" ${s.id === id ? 'aria-current="true"' : ''}>
        <img src="./assets/suits/${s.id}.webp" alt=""><span>${s.name}<small>${counts[s.id] >= 9 ? '✓ 已解锁' : counts[s.id] + ' / 9'}</small></span></a>`,
          )
          .join('')}</nav>
        <section class="puzzle-stage" style="--tint:${tint};--art:url(./assets/suits/${id}.webp)">
          <div class="puzzle-grid ${done ? 'complete' : ''}" role="img" aria-label="${name}，已拼好 ${n} 格">${tiles}</div>
          <div class="puzzle-info"><h2>${name}</h2><p>${detail}</p>
          <strong role="status">${done ? '九格集齐，套装已解锁！' : '已拼好 ' + n + ' / 9 块'}</strong>
          <progress aria-label="套装收集进度" max="9" value="${n}"></progress>
          ${
            done
              ? `<a class="primary" href="#/avatar?slot=sets&suit=${id}">去试穿</a>`
              : unused.length
                ? '<button class="primary" data-place>拼上一块</button>'
                : '<button class="primary" data-practice>去练习拿碎片</button>'
          }
          </div>
        </section>
      </div></section>`;
    const room = app.querySelector('.puzzle-room');
    const practice = room.querySelector('[data-practice]');
    if (practice) practice.onclick = () => go('home');
    const button = room.querySelector('[data-place]');
    if (placed) room.querySelector('.primary').focus({ preventScroll: true });
    if (!button) return;
    button.onclick = async () => {
      button.disabled = true;
      try {
        state = await placePiece(storage, id, unused.at(-1));
        if (!room.isConnected) return;
        show(true);
        chime(state.counts[id] === 9);
        if (state.counts[id] === 9) confetti();
      } catch (error) {
        if (!room.isConnected) return;
        state = puzzleInventory(loadRewardHistory());
        show();
        toast(error.message);
      }
    };
  }
  show();
}
