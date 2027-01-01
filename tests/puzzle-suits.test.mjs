import test from 'node:test';
import assert from 'node:assert/strict';
import { suits, puzzleInventory, placePiece } from '../dist/avatar/puzzles.js';
import { rewards, unlockedAvatar, avatarArt } from '../dist/avatar.js';
import { dressSet, look, basket } from '../dist/avatar/catalog.js';
import { saveAvatar, normalizeHabitat } from '../dist/habitat.js';
import { parseRoute } from '../dist/router.js';
import { parseBackup, createBackup } from '../dist/backup.js';
import { generateQuestions, gradeQuestions } from '../dist/math.js';

const rounds = (n) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), puzzle: '', cardTicket: true, fossilTicket: true }));
function memory(rows) {
  return {
    read: (key = 'history', fallback) => key === 'history' ? rows : fallback,
    write: (key, next) => {
      assert.equal(key, 'history');
      rows = next;
      return true;
    },
  };
}

test('拼图按练习编号去重，旧记录不补发，切换套装与重复点击不吞碎片', async () => {
  assert.equal(parseRoute('#/puzzles?suit=jelly').params.suit, 'jelly');
  const rows = rounds(3);
  assert.deepEqual(puzzleInventory([{ id: 'old' }, ...rows, rows[1]]).unused, ['0', '1', '2']);
  const store = memory(rows);
  await placePiece(store, 'jelly', '0', null);
  await assert.rejects(placePiece(store, 'berry', '0', null));
  await assert.rejects(placePiece(store, 'constructor', '1', null));
  await assert.rejects(placePiece({ ...store, write: () => false }, 'berry', '1', null));
  const state = await placePiece(store, 'bamboo', '2', null);
  assert.deepEqual(state.unused, ['1']);
  assert.equal(state.counts.jelly, 1);
  assert.equal(state.counts.bamboo, 1);
  assert.deepEqual(store.read()[0], { ...rows[0], puzzle: 'jelly' });
});

test('九块解锁对应套装，历史快照与换装保留捏脸、普通装扮和余额', async () => {
  for (const { id, name } of suits) {
    const store = memory(rounds(10));
    const face = look({ hair: 6, eyes: 4, coat: 3 });
    const styled = { ...face, suit: id };
    for (let i = 0; i < 9; i++) {
      assert.deepEqual(unlockedAvatar(styled, rewards({}, store.read())), face);
      await placePiece(store, id, String(i), null);
    }
    await assert.rejects(placePiece(store, id, '9', null));
    const history = store.read(),
      items = rewards({}, history);
    assert.deepEqual(unlockedAvatar(styled, items), styled);
    assert.deepEqual(basket(styled, new Set()), []);
    const state = saveAvatar({}, history, styled, 0);
    assert.deepEqual(normalizeHabitat(state, history).avatar, styled);
    assert.deepEqual(state.purchases, []);
    assert.ok(avatarArt(styled).includes(name));
    assert.equal(dressSet(styled, { top: 1 }).suit, undefined);
    assert.deepEqual(look({ ...face, suit: '__proto__' }), face);
  }
});

test('拼图随备份恢复，拒绝未知套装和超过九块的异常记录', () => {
  const qs = generateQuestions({ grade: 2, count: 20 });
  const sample = {
    grade: 2,
    date: new Date().toISOString(),
    elapsed: 2000,
    name: '小小探险家',
    ...gradeQuestions(
      qs,
      qs.map((q) => String(q.answer)),
    ),
  };
  const backup = createBackup({ getItem: () => null });
  backup.data.history = rounds(10).map((r, i) => ({ ...r, ...sample, puzzle: i === 9 ? '' : 'berry' }));
  const read = () => parseBackup(JSON.stringify(backup));
  assert.deepEqual(read().data.history, backup.data.history);
  backup.data.history[9].puzzle = 'berry';
  assert.throws(read, /九块/);
  backup.data.history[9].puzzle = null;
  assert.throws(read, /拼图/);
});

test('拼图和化石按相同顺序锁定练习与游戏，等待中被用掉的碎片不能再用', async () => {
  const store = memory(rounds(1));
  const held = [];
  const locks = {
    async request(key, run) {
      held.push(key);
      if (key === 'math-island-games') await placePiece(store, 'berry', '0', null);
      return run();
    },
  };
  await assert.rejects(placePiece(store, 'jelly', '0', locks), /已更新/);
  assert.deepEqual(held, ['math-island-history', 'math-island-games']);
  assert.equal(store.read()[0].puzzle, 'berry');
});
