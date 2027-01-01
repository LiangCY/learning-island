import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBackup,
  parseBackup,
  restoreBackup,
  backupSummary,
  SAVE_KEYS,
  MAX_BACKUP_BYTES,
} from '../dist/backup.js';
import { generateQuestions, gradeQuestions } from '../dist/math.js';
import {
  normalizeGames,
  purchaseBoard,
  saveArtwork,
  saveDrawing,
  purchaseFrame,
  hangArtwork,
} from '../dist/coloring.js';
import { normalizePlatformState, createGamePlatform } from '../dist/game-platform.js';
import { GAME_REGISTRY } from '../dist/game-catalog.js';
import { createPuzzle } from '../dist/artwork-puzzle.js';
import { redeem, normalizeCollection, pendingTickets } from '../dist/cards.js';
import { inventory, update } from '../dist/dino/collection.js';
import { generatePoetry } from '../dist/poetry.js';
const prefix = 'math-island-v1:';
const clone = (value) => JSON.parse(JSON.stringify(value));
function memory(initial = {}) {
  const entries = new Map(Object.entries(initial).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}
const questions = generateQuestions({ grade: 2, count: 20 });
const answers = questions.map((q) => String(q.answer));
const history = [
  {
    id: 'round-one',
    grade: 2,
    name: '测试探险家',
    date: '2026-10-05T12:00:00Z',
    elapsed: 10000,
    ...gradeQuestions(questions, answers),
  },
];
const session = {
  id: 'unfinished',
  grade: 2,
  name: '测试探险家',
  questions,
  answers,
  elapsed: 300,
  page: 0,
  layout: 'single',
};
const drawing = { boardId: 'cat', colors: { 'area-0': '#ffbf80' }, effect: 'sparkle' };

test('完整存档跨设备往返：作品、草稿、购买、钱包、拼图和未完成练习保持一致', () => {
  let coloring = saveDrawing(
    saveArtwork(purchaseFrame(purchaseBoard({}, history, 'cat'), history, 'cream'), history, drawing, {
      id: 'one',
      name: '测试作品',
    }),
    history,
    drawing,
  );
  coloring = hangArtwork(coloring, history, { room: 'study', slot: 'left', workId: 'one', frameId: 'cream' });
  coloring.artworkPuzzle = createPuzzle(coloring.works[0], 16);
  const source = memory({
    [prefix + 'history']: history,
    [prefix + 'session']: session,
    [prefix + 'games']: coloring,
    [prefix + 'cards']: { collection: { card: 1 } },
    [prefix + 'habitat']: { wishlist: ['lamp'] },
    [prefix + 'prefs']: { name: '测试探险家' },
    [prefix + 'appearance']: { pet: 'cat' },
    [prefix + 'game-editor']: { boardId: 'cat', workId: 'one' },
  });
  const backup = parseBackup(JSON.stringify(createBackup(source)));
  const target = memory({ [prefix + 'history']: [], [prefix + 'games']: {}, unrelated: { keep: true } });
  restoreBackup(backup, target);
  assert.deepEqual(createBackup(target).data, backup.data);
  assert.deepEqual(backupSummary(backup), {
    rounds: 1,
    fossils: 0,
    pieces: 0,
    math: { answered: 20, total: 20 },
    thinking: null,
    poetry: null,
  });
  assert.equal(target.getItem('unrelated'), '{"keep":true}');
  const adapter = (store) => ({
    read: (key) => JSON.parse(store.getItem(prefix + key)),
    write: (key, value) => {
      store.setItem(prefix + key, JSON.stringify(value));
      return true;
    },
  });
  const from = createGamePlatform({
    storage: adapter(source),
    history: () => history,
    registry: GAME_REGISTRY,
    locks: null,
  });
  const to = createGamePlatform({
    storage: adapter(target),
    history: () => history,
    registry: GAME_REGISTRY,
    locks: null,
  });
  assert.deepEqual(to.read(), from.read());
  assert.deepEqual(to.wallet(), from.wallet());
  assert.deepEqual(normalizeGames(to.read()).works, coloring.works);
});

test('拒绝不完整、损坏、其他应用及未来版本的备份，不触碰已有记录', () => {
  const target = memory({ [prefix + 'prefs']: { name: '保留' } }),
    original = [...target.entries],
    valid = createBackup(memory());
  for (const change of [
    (b) => (b.app = 'other'),
    (b) => (b.version = 999),
    (b) => delete b.data.games,
    (b) => Object.defineProperty(b.data, '__proto__', { value: {}, enumerable: true }),
    (b) => (b.data.history = [{ id: 'broken' }]),
    (b) => (b.data.session = {}),
    (b) => (b.data.games = { version: 4 }),
  ]) {
    const backup = clone(valid);
    change(backup);
    assert.throws(() => restoreBackup(backup, target));
    assert.deepEqual([...target.entries], original);
  }
  assert.throws(() => parseBackup('{bad'), /JSON/);
  assert.throws(() => parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1)), /过大/);
});

test('覆盖会删除存档中不存在的旧进度；存储空间不足时恢复原始字节', () => {
  const target = memory({
    [prefix + 'prefs']: { name: '原记录' },
    [prefix + 'cards']: { old: true },
    other: 123,
  });
  const original = [...target.entries],
    set = target.setItem;
  let failed = false;
  target.setItem = (key, value) => {
    if (!failed && key === prefix + 'games') {
      failed = true;
      throw Error('quota');
    }
    return set(key, value);
  };
  const backup = createBackup(
    memory({
      [prefix + 'prefs']: { name: '新记录' },
      [prefix + 'games']: { version: 3, wallet: { purchases: [] }, modules: {} },
    }),
  );
  assert.throws(() => restoreBackup(backup, target), /原记录已恢复/);
  assert.deepEqual([...target.entries].sort(), original.sort());
  restoreBackup(backup, target);
  assert.equal(target.getItem(prefix + 'cards'), null);
  assert.equal(target.getItem('other'), '123');
  assert.deepEqual(JSON.parse(target.getItem(prefix + 'prefs')), { name: '新记录' });
  assert.equal(SAVE_KEYS.length, 10);
  assert.ok(SAVE_KEYS.includes('poetry-session'));
});

test('恢复当前游戏钱包、两科草稿和已抽卡的待拼化石，保留已下架的卡片数据', () => {
  const games = normalizePlatformState(purchaseBoard({}, history, 'cat'), history, GAME_REGISTRY);
  assert.ok(games.wallet.purchases.length);
  const rounds = update([{ ...history[0], cardTicket: true, fossilTicket: true }], { type: 'open' }, () => 0);
  const cards = redeem(rounds, {}, rounds[0].id, 'bluey', () => 0).collection;
  cards.draws.push({ ...cards.draws[0], cardId: 'zootopia-judy', roundId: 'prior' });
  const poems = generatePoetry([9], 10);
  const draft = {
    ...session,
    id: 'poetry',
    questions: poems,
    answers: poems.map((q, i) => (i < 2 ? q.answer : '')),
    index: 2,
  };
  const source = memory({
    [prefix + 'history']: rounds,
    [prefix + 'session']: session,
    [prefix + 'poetry-session']: draft,
    [prefix + 'games']: games,
    [prefix + 'cards']: cards,
  });
  const backup = parseBackup(JSON.stringify(createBackup(source)));
  assert.deepEqual(backupSummary(backup), {
    rounds: 1,
    fossils: 1,
    pieces: 0,
    math: { answered: 20, total: 20 },
    thinking: null,
    poetry: { current: 3, total: 10 },
  });
  const target = memory();
  restoreBackup(backup, target);
  const restored = createBackup(target).data;
  assert.deepEqual(restored, backup.data);
  assert.deepEqual(normalizePlatformState(restored.games, restored.history, GAME_REGISTRY), games);
  assert.deepEqual(pendingTickets(restored.history, normalizeCollection(restored.cards)), []);
  assert.deepEqual(inventory(restored.history).pending, { id: rounds[0].id, i: 0, k: 0 });
  const installed = update(restored.history, { type: 'install', id: rounds[0].id });
  assert.equal(inventory(installed).masks[0], 1);
  assert.equal(inventory(installed).unused.length, 0);
});

test('导入前拦截重复练习、损坏的化石、抽卡或钱包，不改动目标进度', () => {
  const target = memory({ [prefix + 'history']: history }),
    before = [...target.entries];
  const valid = createBackup(target);
  for (const data of [
    { history: [...history, ...history] },
    { history: [{ ...history[0], fossilTicket: true, fossil: { i: 0, k: 6, installed: true } }] },
    { history: [{ ...history[0], fossilTicket: true, fossil: { i: 0, k: 1, installed: 'false' } }] },
    { cards: { version: 1, draws: [{ roundId: 'broken' }] } },
    { games: { version: 3, wallet: { purchases: [{ paid: 10 }] }, modules: {} } },
    { games: { version: 3, modules: {} } },
  ]) {
    assert.throws(() => restoreBackup({ ...valid, data: { ...valid.data, ...data } }, target));
    assert.deepEqual([...target.entries], before);
  }
});

test('恢复未加入诗词的旧版存档，清除目标设备旧草稿并保留口算', () => {
  const backup = createBackup(memory({ [prefix + 'session']: session }));
  delete backup.data['poetry-session'];
  const target = memory({ [prefix + 'poetry-session']: { id: 'old' } });
  restoreBackup(backup, target);
  assert.equal(target.getItem(prefix + 'poetry-session'), null);
  assert.deepEqual(JSON.parse(target.getItem(prefix + 'session')), session);
});
