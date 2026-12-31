import { rewardHistory } from '../twenty-four/state.js';

// These array positions are stable save identifiers. Append new species at the end.
export const species = [
  ['霸王龙', 'Tyrannosaurus rex', '白垩纪晚期', '肉食', '观察前肢，每只手上只有两根明显的手指。'],
  ['三角龙', 'Triceratops', '白垩纪晚期', '植食', '眼睛上方有一对长角，鼻子上还有一根短角。'],
  ['剑龙', 'Stegosaurus', '侏罗纪晚期', '植食', '背上有两列骨板，尾巴末端还有尖刺。'],
  ['腕龙', 'Brachiosaurus', '侏罗纪晚期', '植食', '前腿比后腿长，肩膀高高耸起。'],
  ['迅猛龙', 'Velociraptor', '白垩纪晚期', '肉食', '后脚的第二趾上有一枚弯弯的镰刀爪。'],
  ['甲龙', 'Ankylosaurus', '白垩纪晚期', '植食', '尾巴末端的大骨块，像一把沉甸甸的锤子。'],
  ['副栉龙', 'Parasaurolophus', '白垩纪晚期', '植食', '头顶长长的冠向后伸，里面有弯曲的通道。'],
  ['棘龙', 'Spinosaurus', '白垩纪晚期', '肉食', '背椎上长长的棘突撑起了帆一样的结构。'],
];
export const parts = ['头骨', '脊柱', '胸廓', '前肢', '后肢', '尾骨'];

export const count = (mask) => parts.filter((_, k) => mask & (1 << k)).length;
export const full = (1 << parts.length) - 1;

export function isPiece(p) {
  return (
    p &&
    Number.isInteger(p.i) &&
    p.i >= 0 &&
    p.i < species.length &&
    Number.isInteger(p.k) &&
    p.k >= 0 &&
    p.k < parts.length &&
    typeof p.installed === 'boolean'
  );
}

// History is newest first. A ticket, its draw and its placement share one record.
export function inventory(history) {
  const masks = species.map(() => 0),
    unused = [],
    seen = new Set();
  let pending = null,
    latest = null;
  for (const r of history) {
    if (r.fossilTicket !== true || !r.id || seen.has(r.id)) continue;
    seen.add(r.id);
    if (r.fossil === undefined) {
      unused.push(r.id);
      continue;
    }
    if (!isPiece(r.fossil)) throw Error('化石记录无法识别，请检查设备存档。');
    const { i, k, installed } = r.fossil;
    latest ??= i;
    if (installed) masks[i] |= 1 << k;
    else pending = { id: r.id, i, k };
  }
  return { masks, unused, pending, latest };
}
export function update(history, action, random = Math.random) {
  const { masks, unused, pending } = inventory(history);
  let id, fossil;
  if (action.type === 'open') {
    if (pending) return history;
    id = action.id ?? unused.at(-1);
    if (!unused.includes(id)) throw Error('化石库存已变化，请重新打开。');
    const pool = masks.map((_, i) => i).filter((i) => masks[i] !== full);
    if (!pool.length) throw Error('所有标本都已集齐，化石已为你保留。');
    const pick = (items) => items[Math.floor(random() * items.length)];
    const i = pick(pool);
    const k = pick(parts.map((_, k) => k).filter((k) => !(masks[i] & (1 << k))));
    fossil = { i, k, installed: false };
  } else if (action.type === 'install') {
    if (!pending || action.id !== pending.id) throw Error('拼装进度已更新，请重新查看图鉴。');
    id = pending.id;
    fossil = { i: pending.i, k: pending.k, installed: true };
  } else throw Error('未知操作');
  const next = history.slice(),
    index = next.findIndex((r) => r.id === id && r.fossilTicket === true);
  next[index] = { ...next[index], fossil };
  return next;
}

export function withHistoryLock(run, locks = globalThis.navigator?.locks) {
  return locks ? locks.request('math-island-history', run) : Promise.resolve().then(run);
}

export function collect(storage, action, locks = globalThis.navigator?.locks) {
  return withHistoryLock(() => {
    const games = storage.read('games', {});
    const hasGameFossils = games?.modules?.twentyfour?.gifts?.some(g => g.choice === 'fossil');
    function commit() {
      // Both sources share the same skeleton. Only write the source that owns this piece.
      const history = storage.read('history', hasGameFossils ? [] : null);
      if (!Array.isArray(history)) throw Error('无法读取练习记录，请刷新后重试。');
      const latest = hasGameFossils ? storage.read('games', {}) : {};
      const rows = rewardHistory(history, latest);
      const next = update(rows, action);
      if (next === rows) return inventory(rows);
      const changed = next.find((row, i) => row !== rows[i]);
      const gift = latest.modules?.twentyfour?.gifts.find(g => g.id === changed.id);
      let saved;
      if (gift) {
        gift.fossil = changed.fossil;
        saved = storage.write('games', latest);
      } else {
        saved = storage.write('history', history.map(r => r.id === changed.id ? changed : r));
      }
      if (!saved) throw Error('进度没有保存，请检查存储空间后重试。');
      return inventory(next);
    }
    return hasGameFossils && locks ? locks.request('math-island-games', commit) : commit();
  }, locks);
}

export function rewardPanel(round) {
  if (round.fossilTicket !== true) return '';
  const p = round.fossil;
  const opened = isPiece(p);
  const title = opened ? species[p.i][0] + ' · ' + parts[p.k] : '化石背包 +1 块';
  const message = opened
    ? p.installed
      ? '这片骨架已经归位。'
      : '新骨片已存好，等你放回骨架。'
    : '敲开化石，发现一片新的恐龙骨架。可以攒起来慢慢开。';
  return `<section class="fossil-reward"><div class="fossil-badge" aria-hidden="true"></div><div><span class="eyebrow">恐龙考古馆</span><h2>${title}</h2><p>${message}</p></div><button id="open-fossil" class="secondary">${opened ? (p.installed ? '查看标本' : '继续拼装') : '去开化石'}</button></section>`;
}
