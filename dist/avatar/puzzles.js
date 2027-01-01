import { rewardHistory } from '../twenty-four/state.js';
import { withHistoryLock } from '../dino/collection.js';

export const suits = [
  { id: 'wisteria', name: '紫藤晚礼服', detail: '水晶花冠 · 层叠花瓣裙', tint: '#eee4ff' },
  { id: 'jelly', name: '流光水母', detail: '珍珠水母帽 · 海月裙', tint: '#d7f5fb' },
  { id: 'berry', name: '草莓甜点师', detail: '草莓厨师帽 · 花边围裙', tint: '#ffe4eb' },
  { id: 'bamboo', name: '竹林小侠', detail: '竹编斗笠 · 青竹侠衣', tint: '#e2f2dc' },
];
export const suitFor = (id) => suits.find((s) => s.id === id);

// One new practice record holds one piece. An empty string means it is still in the pouch.
export function puzzleInventory(history) {
  const counts = Object.fromEntries(suits.map(({ id }) => [id, 0]));
  const unused = [],
    seen = new Set();
  let latest;
  for (const r of history) {
    if (r.puzzle === undefined || !r.id || seen.has(r.id)) continue;
    seen.add(r.id);
    if (r.puzzle === '') unused.push(r.id);
    else if (suitFor(r.puzzle)) {
      latest ??= r.puzzle;
      counts[r.puzzle]++;
    }
  }
  return { counts, unused, latest };
}

export function placePiece(storage, id, ticket, locks = globalThis.navigator?.locks) {
  function commit() {
    const history = storage.read('history', []);
    const games = storage.read('games', {});
    if (!Array.isArray(history)) throw Error('无法读取练习记录，请刷新后重试。');
    const rows = rewardHistory(history, games);
    const { counts, unused } = puzzleInventory(rows);
    if (!suitFor(id) || counts[id] >= 9 || !unused.includes(ticket))
      throw Error('拼图进度已更新，请再试一次。');
    const row = rows.find((r) => r.id === ticket && r.puzzle === '');
    const fromGame = row.mode === 'twentyfour';
    const source = fromGame ? games.modules.twentyfour.gifts : history;
    const next = source.map((r) => (r.id === ticket ? { ...r, puzzle: id } : r));
    // Storage reads are detached. Write only the record source, never the merged reward view.
    if (fromGame) games.modules.twentyfour.gifts = next;
    const saved = fromGame ? storage.write('games', games) : storage.write('history', next);
    if (!saved) throw Error('碎片未使用，请检查存储空间后重试。');
    return puzzleInventory(rewardHistory(fromGame ? history : next, games));
  }
  return withHistoryLock(() => (locks ? locks.request('math-island-games', commit) : commit()), locks);
}
