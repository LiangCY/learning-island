import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, inventory, update, rewardPanel, parts, species } from '../dist/dino/collection.js';
import { pendingTickets, normalizeCollection, redeem } from '../dist/cards.js';
import { specimen, releaseSpecimens } from '../dist/dino/skeleton.js';
const round = (id) => ({ id, fossilTicket: true, cardTicket: true, details: [{ userAnswer: '3' }] });

test('新交卷双奖励，按轮去重，旧记录无补发', () => {
  const old = { id: 'old', cardTicket: true };
  const history = [round('a'), round('a'), old];
  assert.equal(rewardPanel(old), '');
  assert.deepEqual(inventory(history).unused, ['a']);
  assert.deepEqual(
    pendingTickets(history, normalizeCollection({})).map((r) => r.id),
    ['old', 'a'],
  );
  const opened = update(history, { type: 'open' }, () => 0);
  assert.equal(inventory(opened).unused.length, 0);
  assert.equal(pendingTickets(opened, normalizeCollection({})).length, 2);
  const result = redeem(opened, {}, 'a', 'bluey', () => 0.3);
  assert.equal(result.draw.roundId, 'a');
  assert.equal(pendingTickets(opened, result.collection).length, 1);
  assert.deepEqual(history[0], round('a'));
});
test('指定成绩单，断点恢复，不可偷换骨片或重复拼装', () => {
  const history = [round('new'), round('old')];
  const next = update(history, { type: 'open', id: 'new' }, () => 0.5);
  const persisted = JSON.parse(JSON.stringify(next));
  assert.equal(inventory(persisted).pending.id, 'new');
  assert.deepEqual(update(persisted, { type: 'open', id: 'old' }), next);
  assert.throws(() => update(next, { type: 'install', id: 'old' }));
  const done = update(next, { type: 'install', id: 'new' });
  assert.throws(() => update(done, { type: 'install', id: 'new' }));
  assert.throws(() => update(done, { type: 'open', id: 'new' }));
  assert.deepEqual(inventory(done).unused, ['old']);
  assert.match(rewardPanel(done[0]), /查看标本/);
  assert.deepEqual(done[0].details, history[0].details);
  assert.throws(() => inventory([{ ...round('bad'), fossil: { i: 99, k: 0, installed: true } }]));
});
test('50 组随机序列均在 48 次完成整套，集满后保留余量', () => {
  for (let seed = 1; seed <= 50; seed++) {
    let n = seed,
      h = Array.from({ length: 49 }, (_, i) => round(String(i)));
    const rng = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const found = new Set();
    for (let j = 1; j <= 48; j++) {
      h = update(h, { type: 'open' }, rng);
      const { id, i, k } = inventory(h).pending;
      found.add(i + '-' + k);
      assert.equal(found.size, j);
      h = update(h, { type: 'install', id });
    }
    assert.deepEqual(inventory(h).masks, Array(8).fill(63));
    assert.throws(() => update(h, { type: 'open' }), /集齐/);
    assert.equal(inventory(h).unused.length, 1);
  }
});
test('锁内重读，连续打开只写一次，开石和拼装均可在写入失败后重试', async () => {
  let history = [round('one'), round('two')],
    fail = true,
    writes = 0;
  const storage = {
    read: () => history,
    write: (key, next) => {
      assert.equal(key, 'history');
      if (fail) return false;
      history = next;
      writes++;
      return true;
    },
  };
  let queue = Promise.resolve();
  const locks = {
    request: (key, run) => {
      assert.equal(key, 'math-island-history');
      queue = queue.catch(() => {}).then(run);
      return queue;
    },
  };
  const open = () => collect(storage, { type: 'open' }, locks);
  await assert.rejects(open(), /保存/);
  assert.equal(inventory(history).unused.length, 2);
  fail = false;
  const [a, b] = await Promise.all([open(), open()]);
  assert.deepEqual(a, b);
  assert.equal(writes, 1);
  const install = () => collect(storage, { type: 'install', id: a.pending.id }, locks);
  fail = true;
  await assert.rejects(install(), /保存/);
  assert.deepEqual(inventory(history), a);
  fail = false;
  await install();
  assert.equal(writes, 2);
  assert.equal(inventory(history).pending, null);
  await assert.rejects(collect({ read: () => null }, { type: 'open' }, null), /读取/);
});
test('8 种标本的 48 个模型都有有效的三角面及法线', () => {
  assert.equal(species.length, 8);
  for (let i = 0; i < species.length; i++) {
    const model = specimen(i, 63);
    assert.equal(model.children.length, parts.length);
    for (const m of model.children) {
      const { position, normal } = m.geometry.attributes;
      assert.ok(position.count > 0 && position.count % 3 === 0);
      assert.equal(position.count, normal.count);
      assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    }
  }
  releaseSpecimens();
});
