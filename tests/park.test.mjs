import test from 'node:test';
import assert from 'node:assert/strict';
import {
  W,
  H,
  SEA,
  items,
  upgrades,
  index,
  newPark,
  markActive,
  settleOffline,
  validPark,
  applyAction,
  planPath,
  stroke,
  routes,
  neighbors,
  total,
  nearest,
  occupied,
  normalizePark,
  environment
} from '../dist/park/state.js';
import { walkingMap, walkToNext } from '../dist/park/visitors.js';
import { art, colored } from '../dist/park/art.js';
import { model } from '../dist/park/models.js';
import { sprites, gridFrame, mapFrame } from '../dist/park/grid.js';
import { overview, project, atCell, rectCells } from '../dist/park/map.js';
import { createBackup, restoreBackup, parseBackup } from '../dist/backup.js';
import { GAME_REGISTRY } from '../dist/game-catalog.js';
import { createGamePlatform } from '../dist/game-platform.js';
const act = (s, type, values = {}) => applyAction(s, { type, rev: s.revision, ...values });
test('小小游乐园 · 离线每满 10 分钟 1 枚，20 小时封顶，旧存档、空园和回拨不发币', () => {
  const now = 1800000000000, minute = 60000;
  const original = newPark(), first = settleOffline(original, now);
  assert.deepEqual(first, { ...original, lastActiveAt: now });
  assert.equal(total(first.lots), 8);
  assert.deepEqual(settleOffline(first, now - minute), first);
  assert.equal(settleOffline(first, now + 10 * minute - 1).cash, first.cash);
  assert.equal(settleOffline(first, now + 10 * minute).cash, first.cash + 1);
  assert.equal(settleOffline(first, now + 8 * 60 * minute).cash, first.cash + 48);
  assert.equal(settleOffline(first, now + 20 * 60 * minute - 1).cash, first.cash + 119);
  assert.equal(settleOffline(first, now + 20 * 60 * minute).cash, first.cash + 120);
  const leave = markActive(first, now + 60 * minute);
  assert.equal(settleOffline(leave, now + 61 * minute).cash, first.cash);
  const later = now + 30 * 24 * 60 * minute;
  const paid = settleOffline(first, later);
  assert.equal(paid.cash, first.cash + 120);
  assert.equal(paid.revision, first.revision + 1);
  assert.deepEqual(settleOffline(paid, later), paid);
  const empty = { ...first, lots: { [index(107, 12)]: { id: 'flowers' } } };
  assert.equal(settleOffline(empty, later).cash, first.cash);
  const expanded = act(first, 'upgrade', { k: index(103, 11) });
  assert.equal(settleOffline(expanded, later).cash, expanded.cash + 120);
  assert.equal(validPark({ ...first, lastActiveAt: -1 }), false);
  assert.deepEqual(normalizePark({ ...first, lastActiveAt: 'bad' }), original);
  assert.throws(() => settleOffline({ ...first, cash: Number.MAX_SAFE_INTEGER }, later), /数值过大/);
});
test('小小游乐园 · 开局两项游乐设备，自留空地足够直接建超大过山车', () => {
  const s = newPark();
  assert.deepEqual(
    Object.values(s.lots)
      .filter(({ id }) => items[id].income)
      .map(({ id }) => id),
    ['wheel', 'carousel']
  );
  assert.deepEqual(s.paths, {});
  assert.ok(total(s.lots) > 0);
  const built = act(s, 'place', { id: 'aurora', k: index(100, 16) });
  assert.deepEqual(normalizePark(built), built);
  assert.equal(built.cash, s.cash - items.aurora.price);
});
test('小小游乐园 · 每种设施都有图和起步可购买的落点', () => {
  const state = newPark(),
    all = Object.keys(items);
  assert.ok(validPark(state));
  assert.ok(all.length >= 75);
  assert.equal(new Set(all.map((k) => items[k].name)).size, all.length);
  assert.deepEqual(normalizePark(state), state);
  for (const id of all) {
    const { width, height, anchor, box } = sprites[id];
    assert.ok(width > 0 && height > anchor && anchor > 0, id);
    assert.ok(width <= 38 * (items[id].w + items[id].h), id);
    assert.ok(art(id).includes(box), id);
    assert.doesNotMatch(art(id), /NaN|undefined|Infinity/);
    assert.notEqual(colored({ id, tone: 1 }), art(id), id);
    for (const flip of [true, false]) {
      const k = nearest(index(108, 13), { id, flip }, new Set(state.land), occupied(state.lots, state.paths));
      const next = act(state, 'place', { k, id, flip, buyMissing: true });
      assert.ok(validPark(next), id);
      assert.equal(state.cash - next.cash, items[id].price + 2 * (next.land.length - state.land.length));
    }
  }
});
test('小小游乐园 · 地图坐标可逆，自由选地允许不相邻，海岸按列赠送', () => {
  for (const [x, y] of [
    [0, 0],
    [W - 1, H - 1],
    [102, SEA],
    [53, 140]
  ])
    assert.equal(atCell(...project(x + 0.5, y + 0.5)), index(x, y));
  const s = newPark(),
    tiles = [...rectCells(index(93, 11), index(91, 9)), index(0, SEA), index(W - 1, H - 1)];
  const next = act(s, 'land', { tiles });
  assert.equal(next.cash, s.cash - 22);
  assert.throws(() => act(next, 'land', { tiles }));
  assert.throws(() => act(s, 'land', { tiles: [0] }));
  assert.throws(() => act(s, 'land', { tiles: [W * H] }));
  const sea = act(next, 'place', { id: 'duck', k: index(0, 0), buyMissing: true });
  assert.equal(sea.land.length, next.land.length + 2);
  assert.throws(() => act(s, 'place', { id: 'pool', k: index(102, 0) }));
  assert.throws(() => act(s, 'place', { id: 'duck', k: index(103, SEA - 1) }));
  assert.throws(() => act(s, 'place', { id: 'hotel', k: index(W - 2, 80), buyMissing: true }));
});
test('小小游乐园 · 铺河修桥、自动补买、不可覆盖设施、拆除退款', () => {
  const s = newPark(),
    tiles = stroke(index(93, 11), index(103, 11));
  const plan = planPath(s, [...tiles, ...tiles, 0], 2);
  assert.equal(plan.changed.length, 10);
  assert.equal(plan.skipped, 2);
  assert.equal(plan.price, 28);
  const laid = act(s, 'path', { tool: 2, tiles });
  const bridge = act(laid, 'path', { tool: 1, tiles: tiles.slice(1, 3) });
  assert.equal(bridge.paths[tiles[1]], 3);
  assert.equal(s.cash - bridge.cash, 30);
  assert.throws(() => act(bridge, 'place', { k: tiles[0], id: 'sakura' }));
  assert.throws(() => act(bridge, 'path', { tool: 1, tiles: [tiles[1]] }));
  const cleared = act(bridge, 'path', { tool: 0, tiles });
  assert.deepEqual(cleared.paths, s.paths);
  assert.equal(cleared.cash, s.cash - 8);
  assert.ok(validPark(cleared));
});
test('小小游乐园 · 铁路环线、岔路和断开线路均连续，不跨边界', () => {
  const links = [
    index(0, 9),
    index(0, 10),
    index(1, 10),
    index(1, 9),
    index(2, 9),
    index(W - 1, 8),
    index(W - 1, 9),
    index(15, 11)
  ];
  const paths = Object.fromEntries(links.map((k) => [k, 2]));
  const trips = routes(paths);
  assert.equal(trips.length, 2);
  const edges = new Set(
    links.flatMap((k) =>
      neighbors(k)
        .filter((n) => paths[n])
        .map((n) => k + '-' + n)
    )
  );
  for (const trip of trips) {
    assert.equal(trip[0], trip.at(-1));
    for (let i = 1; i < trip.length; i++) assert.ok(edges.delete(trip[i - 1] + '-' + trip[i]));
  }
  assert.equal(edges.size, 0);
  const bent = stroke(index(6, 12), index(11, 8));
  assert.equal(bent.length, 10);
  assert.ok(bent.slice(1).every((k, i) => neighbors(k).includes(bent[i])));
});
test('小小游乐园 · 酒店餐厅经营、同类加成、升级搬家和收回', () => {
  const one = { [index(50, 35)]: { id: 'resort' } },
    both = { ...one, [index(59, 35)]: { id: 'buffet' } };
  assert.equal(total(one), 20);
  assert.equal(total(both), 29);
  assert.equal(total({ ...both, [index(59, 40)]: { id: 'bistro' } }), 34);
  const s = newPark(),
    k = index(103, 11);
  const up = act(s, 'upgrade', { k });
  assert.equal(total(up.lots), total(s.lots) + 2);
  const tone = act(up, 'tone', { k, tone: 2 });
  const moved = act(tone, 'place', { id: 'wheel', k: index(102, 11), from: k });
  assert.deepEqual(moved.lots[index(102, 11)], { id: 'wheel', tone: 2, up: true });
  assert.ok(!moved.lots[k]);
  const refunded = act(moved, 'refund', { k: index(102, 11) });
  assert.equal(refunded.cash, s.cash + items.wheel.price);
  assert.equal(act(s, 'collect').cash, s.cash + total(s.lots));
  assert.throws(() => act({ ...s, cash: 0 }, 'upgrade', { k }));
  assert.throws(() => act(up, 'upgrade', { k }));
});
test('小小游乐园 · 昼夜、季节和天气可独立搭配，经营不受影响', () => {
  const s = newPark();
  for (const time of environment.time.keys())
    for (const season of environment.season.keys())
      for (const weather of environment.weather.keys()) {
        const value = { time, season, weather },
          next = act(s, 'climate', { value });
        assert.deepEqual(normalizePark(next).climate, value);
        assert.ok(validPark(next));
        assert.equal(next.cash, s.cash);
        assert.equal(total(next.lots), total(s.lots));
      }
  assert.equal(validPark({ ...s, climate: { ...s.climate, season: 4 } }), false);
  delete s.climate;
  assert.deepEqual(normalizePark(s).climate, newPark().climate);
});
test('小小游乐园 · 共享存档、冲突保护、备份往返及无效地块拦截', async () => {
  const db = {},
    platform = createGamePlatform({
      storage: {
        read: (k, f) => db[k] || f,
        write: (k, v) => {
          db[k] = structuredClone(v);
          return true;
        }
      },
      registry: GAME_REGISTRY,
      history: () => [],
      locks: null
    });
  const game = platform.forGame('park'),
    before = platform.read(),
    balance = game.wallet();
  const update = () => game.update((s) => applyAction(s, { type: 'land', tiles: [index(80, 30)], rev: 0 }));
  await update();
  await assert.rejects(update(), /其他窗口/);
  const arrived = await game.update((s) => settleOffline(s, 1800000000000));
  const reopen = () => game.update((s) => settleOffline(s, arrived.lastActiveAt + 3600000));
  await Promise.all([reopen(), reopen()]);
  assert.equal(game.read().cash, arrived.cash + 6);
  assert.deepEqual(game.wallet(), balance);
  assert.deepEqual({ ...db.games.modules, park: null }, { ...before.modules, park: null });
  const memory = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  };
  const store = memory(),
    other = memory();
  store.setItem('math-island-v1:games', JSON.stringify(db.games));
  const backup = parseBackup(JSON.stringify(createBackup(store)));
  restoreBackup(backup, other);
  assert.deepEqual(createBackup(other).data, backup.data);
  backup.data.games.modules.park.paths[index(103, 11)] = 1;
  assert.throws(() => restoreBackup(backup, other), /游乐园/);
  assert.deepEqual(createBackup(other).data.games, db.games);
});
test('小小游乐园 · 游客走小路，避开建筑、河道和铁轨，修路后可绕行', () => {
  const land = new Set(rectCells(index(8, 10), index(12, 12)));
  const lots = {
    [index(9, 10)]: { id: 'path' },
    [index(10, 10)]: { id: 'sakura' },
    [index(9, 12)]: { id: 'plank' }
  };
  const paths = { [index(10, 11)]: 1, [index(10, 12)]: 3 };
  const start = index(8, 10),
    end = index(12, 10);
  const blocked = walkingMap(land, lots, paths);
  assert.equal(blocked.open.has(index(10, 10)), false);
  assert.equal(blocked.open.has(index(10, 11)), false);
  assert.equal(blocked.open.has(index(10, 12)), false);
  assert.ok(blocked.open.has(index(9, 10)));
  const reserved = new Set([...land].filter((k) => k !== end));
  assert.deepEqual(walkToNext(blocked, start, reserved), [start]);
  const open = walkingMap(land, lots, { [index(10, 11)]: 2 });
  const trip = walkToNext(open, start, reserved);
  assert.equal(trip.at(-1), end);
  assert.ok(trip.includes(index(10, 12)));
  assert.ok(trip.every((k, i) => open.open.has(k) && (!i || neighbors(trip[i - 1]).includes(k))));
});
test('小小游乐园 · 路面替换、步行桥过河与退回桥面', () => {
  const s = newPark(),
    cross = index(102, 16);
  const river = act(s, 'path', { tool: 1, tiles: [cross] });
  const land = new Set(rectCells(index(101, 16), index(103, 16)));
  assert.equal(walkingMap(land, {}, river.paths).open.has(cross), false);
  for (const tool of [4, 8, 12, 16, 5]) {
    const over = act(river, 'path', { tool, tiles: [cross] });
    assert.ok(validPark(over));
    assert.equal(over.paths[cross], 5);
    assert.equal(over.cash, river.cash - 5);
    assert.deepEqual(routes(over.paths), []);
    const layout = walkingMap(land, {}, over.paths);
    assert.deepEqual(walkToNext(layout, cross - 1, new Set([cross])), [cross - 1, cross, cross + 1]);
    const removed = act(over, 'path', { tool: 0, tiles: [cross] });
    assert.deepEqual(removed.paths, river.paths);
    assert.equal(removed.cash, river.cash);
  }
  assert.throws(() => act(s, 'path', { tool: 5, tiles: [cross] }));
  let paved = s;
  for (const tool of [4, 8, 12, 16]) {
    paved = act(paved, 'path', { tool, tiles: [cross] });
    assert.equal(paved.cash, s.cash - 2);
    assert.ok(validPark(paved));
  }
  assert.equal(act(paved, 'path', { tool: 0, tiles: [cross] }).cash, s.cash);
});
test('小小游乐园 · 连续围栏分段升级，拦住游客，满级不重复收费', () => {
  const s = newPark(),
    tiles = stroke(index(100, 17), index(105, 17));
  let next = s;
  for (const level of [20, 24, 28]) {
    next = act(next, 'path', { tool: level === 20 ? 20 : 24, tiles });
    assert.ok(validPark(next));
    assert.equal(next.paths[tiles[0]], level);
    assert.ok(!walkingMap(new Set(next.land), next.lots, next.paths).open.has(tiles[0]));
  }
  assert.throws(() => act(next, 'path', { tool: 24, tiles }));
  assert.throws(() => act(next, 'path', { tool: 4, tiles }));
  assert.equal(next.cash, s.cash - tiles.length * 9);
  assert.equal(act(next, 'path', { tool: 0, tiles }).cash, s.cash);
  const old = act(s, 'place', { id: 'fence', k: tiles[0] });
  const upgraded = act(old, 'upgrade', { k: tiles[0] });
  assert.ok(validPark(upgraded));
  assert.equal(act(upgraded, 'refund', { k: tiles[0] }).cash, s.cash);
});
test('小小游乐园 · 两个方向的大门只走门洞，泳池和门架按占地投影', () => {
  for (const flip of [true, false]) {
    const s = newPark(),
      k = index(102, 18),
      gate = { id: 'gate', flip };
    const { open, stops, passages } = walkingMap(new Set(s.land), { [k]: gate }, {});
    const step = flip ? W : 1;
    assert.ok(!open.has(k) && !open.has(k + 2 * step));
    assert.ok(stops.has(k + step) && passages.has(k + step));
  }
  for (const id of ['gate', 'pool', 'lagoon', 'splash', 'plank', 'path', 'fence']) {
    const { w, h } = items[id],
      frame = gridFrame(id);
    assert.equal(frame.width, (w + h) * 38);
    assert.equal(frame.height - frame.anchor, ((w + h) * 23) / 2);
    assert.ok(art(id).includes(frame.box));
  }
});
test('小小游乐园 · 全景只框住建成区域，空园回到已买土地', () => {
  const s = newPark(),
    view = overview(s, 1180, 820);
  assert.ok(view.scale > 1);
  const corner = index(W - 1, H - 1);
  const expanded = act(s, 'land', { tiles: [corner] });
  assert.deepEqual(overview(expanded, 1180, 820), view);
  const far = act(expanded, 'path', { tiles: [corner], tool: 20 });
  const { scale, cx, cy } = overview(far, 1180, 820);
  assert.ok(scale < view.scale);
  const [x, y] = project(W - 0.5, H - 0.5);
  assert.ok(Math.abs(x - cx) * scale < 590 && Math.abs(y - cy) * scale < 410);
  assert.ok(overview({ ...s, lots: {} }, 1180, 820).scale > 0.5);
});
test('小小游乐园 · 所有模型和地块对齐，只有五种设施和围栏可以改造', () => {
  const s = newPark();
  assert.deepEqual(Object.keys(upgrades).sort(), ['carousel', 'fence', 'pool', 'resort', 'tower', 'wheel']);
  for (const [id, { w, h }] of Object.entries(items)) {
    const it = { id },
      frame = mapFrame(it),
      svg = model(it);
    assert.ok(svg.includes(`viewBox="${frame.box}"`), id);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, id);
    assert.equal(frame.width, (w + h) * 38, id);
    assert.equal(frame.height - frame.anchor, (w + h) * 11.5, id);
    const k = nearest(index(108, 13), it, new Set(s.land), occupied(s.lots, s.paths));
    const placed = act(s, 'place', { id, k, buyMissing: true });
    if (!upgrades[id]) {
      assert.throws(() => act(placed, 'upgrade', { k }), /不能再升级/, id);
      continue;
    }
    const up = act(placed, 'upgrade', { k }),
      after = up.lots[k],
      nextFrame = mapFrame(after),
      result = model(after);
    assert.ok(validPark(up), id);
    assert.equal(placed.cash - up.cash, id === 'fence' ? 6 : 30, id);
    assert.equal(total(up.lots) - total(placed.lots), id === 'fence' ? 0 : 2, id);
    assert.notEqual(result, svg, id);
    assert.ok(result.includes(`viewBox="${nextFrame.box}"`), id);
    assert.doesNotMatch(result, /NaN|undefined|Infinity/, id);
    assert.equal(nextFrame.width, frame.width, id);
    assert.equal(nextFrame.height - nextFrame.anchor, frame.height - frame.anchor, id);
    if (id !== 'fence') assert.ok(nextFrame.height > frame.height, id);
    if (id === 'wheel') assert.equal(result.match(/class="back cabin"/g).length, 12);
    if (id === 'tower') assert.equal(result.match(/class="tower-drop"/g).length, 2);
    if (id === 'carousel') assert.equal(result.match(/class="bob"/g).length, 6);
    if (id === 'pool') assert.match(result, /<animateMotion/);
    assert.throws(() => act(up, 'upgrade', { k }), /不能再升级/, id);
  }
});
test('小小游乐园 · 已经升级的旧版海盗船保留收入和全额退款', () => {
  const k = index(101, 10),
    old = { ...newPark(), lots: { [k]: { id: 'ship', up: true } } };
  assert.ok(validPark(old));
  const restored = normalizePark(old);
  assert.equal(total(restored.lots), items.ship.income + 2);
  assert.equal(act(restored, 'refund', { k }).cash, old.cash + items.ship.price + 30);
});
test('小小游乐园 · 卖掉所有设施重建时，永久购地不会用完最后一笔开园资金', () => {
  const empty = { ...newPark(), lots: {}, cash: 42 };
  const tiles = [index(95, 10), index(96, 10)];
  assert.throws(() => act(empty, 'land', { tiles }), /转转茶杯/);
  assert.throws(() => act(empty, 'path', { tiles, tool: 1 }), /转转茶杯/);
  const last = act(empty, 'land', { tiles: tiles.slice(0, 1) });
  assert.equal(act(last, 'place', { id: 'cups', k: index(100, 10) }).cash, 0);
  const paved = act({ ...empty, cash: 44 }, 'path', { tiles, tool: 1 });
  const restored = act(paved, 'path', { tiles, tool: 0 });
  assert.equal(restored.cash, 40);
});
