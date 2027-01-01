import test from 'node:test';
import assert from 'node:assert/strict';
import { rewards, unlockedAvatar, avatarArt } from '../dist/avatar.js';
import {
  look as defaults,
  slots,
  themes,
  clothing,
  basket,
  sets,
  dressSet,
  swatch,
  cut,
} from '../dist/avatar/catalog.js';
import {
  saveAvatar,
  normalizeHabitat,
  buyItem,
  ownedItems,
  wallet,
  ITEM_BY_ID,
  homeMilestones,
} from '../dist/habitat.js';
import { CARDS_BY_DECK } from '../dist/cards.js';

test('卡组按不同角色计数，恐龙按已安装部位解锁，已有记录可直接佩戴和回看', () => {
  const draws = CARDS_BY_DECK.myths.map(({ id }, i) => ({
    cardId: id,
    roundId: String(i),
    date: '2027-01-01',
    intensity: 20,
  }));
  const history = Array.from({ length: 6 }, (_, k) => ({
    id: String(k),
    fossilTicket: true,
    fossil: { i: 0, k, installed: k < 5 },
  }));
  const look = { ...defaults(), pin: 'myths', charm: 0 };
  const almost = rewards({ draws: [...draws.slice(1), { ...draws[1], roundId: 'copy' }] }, history);
  assert.deepEqual(unlockedAvatar(look, almost), defaults());
  history[5].fossil.installed = true;
  const complete = rewards({ draws }, history);
  assert.equal(complete.pin.length, 10);
  assert.equal(complete.charm.length, 8);
  assert.deepEqual(unlockedAvatar(look, complete), look);
  assert.match(avatarArt(look), /中国神话徽章，霸王龙挂件/);
  assert.equal(avatarArt(null), '');
  assert.deepEqual(unlockedAvatar({ style: 42, pin: '__proto__', charm: -1 }, complete), defaults());
  assert.doesNotMatch(avatarArt({ hair: 1, pin: '<b>', charm: 'constructor' }), /<b>|constructor/);
});

test('衣柜只按款式计数，颜色和取下不计入款式，畸形存档不能解锁付费衣服', () => {
  assert.ok(Object.values(slots).reduce((n, s) => n + s.options.filter((name) => name !== '无').length, 0) > 1000);
  for (const names of Object.values(themes)) assert.equal(names.split(' ').length, 12);
  assert.equal(basket(defaults(), new Set()).length, 0);
  for (const [key, s] of Object.entries(slots)) {
    assert.equal(s.options.length, new Set(s.options).size, key);
    if (Number.isFinite(s.free)) assert.equal(s.colors.length, 20);
    for (const i of [null, Infinity, 9000, -1, 1.1, 'constructor', { toString: null }]) {
      assert.equal(defaults({ [key]: i })[key], s.start);
    }
  }
  assert.equal(normalizeHabitat({ avatar: { coat: 5 } }).avatar.coat, slots.coat.start);
  assert.equal(defaults({ eyeSize: 12 }).eyeSize, 0);
  assert.equal(defaults({ eyeY: -5 }).eyeY, -5);
});
test('购买与换装一起保存，共享余额，换色免费，不改变伙伴衣柜、收藏及成就', () => {
  const history = Array.from({ length: 10 }, (_, i) => ({
    id: 'fund' + i,
    date: '2026-10-03T01:00:00.000Z',
    details: Array.from({ length: 60 }, () => ({ userAnswer: '7' })),
  }));
  const start = normalizeHabitat({}, history),
    next = defaults({ hat: 5, coat: 5, coatColor: 19 });
  assert.throws(() => saveAvatar(start, [], next, 200), /不够/);
  assert.throws(() => saveAvatar(start, history, next, 0), /变化/);
  const bought = saveAvatar(start, history, next, 200);
  assert.equal(wallet(start, history).balance - wallet(bought, history).balance, 200);
  assert.equal(bought.purchases.length, 2);
  assert.deepEqual(homeMilestones(bought), homeMilestones(start));
  assert.deepEqual(bought.outfits, start.outfits);
  assert.deepEqual(ownedItems(bought), ownedItems(start));
  assert.throws(() => saveAvatar(bought, history, next, 200), /变化/);
  const recolored = saveAvatar(bought, history, { ...next, hatColor: 15 }, 0);
  assert.equal(recolored.avatar.hatColor, 15);
  assert.deepEqual(recolored.purchases, bought.purchases);
  const petItem = Object.values(ITEM_BY_ID).find((item) => item.price && item.price < 300);
  assert.deepEqual(buyItem(recolored, history, petItem.id).avatar, recolored.avatar);
  const garment = Object.keys(clothing)[0];
  assert.throws(() => buyItem(start, history, garment), /没有找到/);
});

test('每件衣物可选 20 种颜色，默认配色与版型按款式区分', () => {
  for (const [key, s] of Object.entries(slots)) {
    if (!Number.isFinite(s.free)) continue;
    for (const [i, name] of s.options.entries()) {
      if (name === '无') continue;
      const colors = s.colors.map((_, j) => swatch(key, i, j));
      assert.equal(new Set(colors.map((c) => c.main)).size, 20, name);
      for (const c of colors) for (const v of [c.main, c.contrast, c.accent]) assert.match(v, /^#[a-f0-9]{6}$/);
      assert.ok(s.options[cut(key, i)], name);
    }
  }
  assert.equal(cut('bag', slots.bag.base + 3), 9);
  assert.equal(slots.coat.options[64], '海豚棒球服');
  assert.equal(slots.top.options[67], '风筝衫');
  assert.equal(slots.hand.options[95], '魔法书棒');
  assert.equal(new Set([1, 2, 3, 5].map((i) => swatch('coat', i, slots.coat.tint).family)).size, 4);
});
test('整套试穿只换穿搭和配饰，保留捏脸、发饰与奖励，已有单品免扣费', () => {
  const saved = { ...defaults({ hair: 3, face: 4, clip: 2, eyeGap: 5 }), pin: 'myths', charm: 0 };
  assert.equal(sets.length, 12);
  const looks = new Set();
  for (const [, parts] of sets) {
    const a = dressSet(saved, parts);
    looks.add(JSON.stringify(a));
    for (const k of ['face', 'hair', 'clip', 'eyeGap', 'pin', 'charm']) assert.equal(a[k], saved[k]);
    assert.deepEqual({ ...defaults(a), pin: saved.pin, charm: saved.charm }, a);
    const owned = new Set(basket(a, new Set()).map((item) => item.id));
    assert.deepEqual(basket(a, owned), []);
  }
  assert.equal(looks.size, sets.length);
  assert.deepEqual(basket(dressSet(saved, sets[0][1]), new Set()), []);
});

test('手部模型在全身和缩略图中均封闭，空手和握持姿态有正确的握柄孔', async () => {
  const { handMesh } = await import('../dist/avatar/hands.js');
  for (const grip of [false, true])
    for (const low of [false, true]) {
      const hand = handMesh(grip, low);
      const vertices = hand.attributes.position;
      const edges = new Map();
      const index = hand.index.array;
      assert.ok(vertices.array.every(Number.isFinite));
      for (let i = 0; i < index.length; i++) {
        const a = index[i],
          b = index[i % 3 === 2 ? i - 2 : i + 1];
        const key = Math.min(a, b) * vertices.count + Math.max(a, b);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
      for (const n of edges.values()) assert.equal(n, 2);
      // Euler characteristic of a closed surface with zero or one handle.
      assert.equal(vertices.count - edges.size + index.length / 3, grip ? 0 : 2);
    }
});
