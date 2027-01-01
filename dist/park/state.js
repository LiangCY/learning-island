const W = 216,
  H = 152,
  SEA = 8,
  UPGRADE = 30,
  LAND_PRICE = 2;
const titles = ['游乐', '小摊', '花园', '过山车', '海上', '建筑', '水景', '布置'];
// id, name, footprint, price, base income. Shops and scenery provide local bonuses.
const groups = [
  `cups 转转茶杯 2x2 40 2
carousel 旋转木马 2x2 45 2
ship 海盗船 3x2 55 2
fly 云朵飞椅 3x3 60 3
tower 飞天跳楼机 2x2 65 3
wheel 彩虹摩天轮 3x3 70 3
train 环园小火车 6x4 135 7
track 迷你赛车 5x3 95 5
rocket 火箭发射台 3x3 85 4
air 热气球之旅 3x3 80 4
trampoline 弹跳乐园 3x2 50 2
circus 马戏大篷 4x4 120 6`,
  `ice 冰淇淋车 2x1 40
pop 爆米花铺 2x1 35
balloon 气球屋 1x1 35
donut 甜甜圈铺 2x2 38
juice 柠檬汽水站 1x2 30
pizza 披萨店 2x2 45
burger 汉堡屋 2x2 42
cake 草莓蛋糕店 2x2 46
candy 棒棒糖摊 1x1 30`,
  `flowers 小花圃 1x1 15
trees 枫叶林 1x2 15
bench 树下长椅 2x1 15
sakura 樱花树 1x1 12
pine 松树林 2x2 22
palm 椰子树 1x1 10
arch 蔷薇花门 2x1 25
tulip 郁金香田 2x2 20
sunflower 向日葵田 2x2 20
mushroom 蘑菇丛 1x1 9`,
  `forest 森林快车 4x3 100 6
dive 峡谷俯冲 5x4 150 9
loop 星环飞车 6x5 200 12
dragon 云海双环 9x6 290 17
volcano 火山大冒险 12x8 420 26
aurora 极光天际线 16x10 600 38`,
  `duck 鸭子船 3x2 65 4
slide 螺旋水滑梯 4x3 105 7
sail 帆船码头 4x3 110 6
whale 鲸鱼观光船 5x3 125 8
lighthouse 海上灯塔 2x2 55 3
surf 海浪冲冲冲 5x4 160 10`,
  `resort 海湾大酒店 9x6 320 20
palace 皇家花园酒店 8x5 270 16
buffet 海景自助餐厅 5x4 140 8
diner 火车餐厅 4x2 88 5
bistro 花园餐厅 3x3 80 5
castle 星光城堡 5x4 190 11
hotel 海风酒店 4x3 140 8
mill 荷兰风车 2x2 48 2
cabin 森林木屋 2x2 55 3
theatre 露天剧场 4x3 105 6
observatory 天文馆 3x3 95 5
tent 露营地 3x2 50 3
station 钟楼车站 3x2 88 5
house 蘑菇小屋 2x2 60 3`,
  `pool 露天泳池 4x3 90 5
lagoon 棕榈度假泳池 6x4 150 9
splash 彩虹戏水池 3x3 72 4
fountain 星星喷泉 2x2 25
lotus 荷花池 3x2 28
falls 山涧瀑布 3x3 42
onsen 石头温泉 3x2 75 4
river 漂流河 6x5 180 11`,
  `path 石板路 1x1 2
plank 木栈道 1x1 2
fence 白木围栏 2x1 6
lamp 暖光路灯 1x1 8
sign 指路牌 1x1 6
gate 彩旗大门 3x1 25
picnic 野餐桌 2x1 12
statue 星星雕塑 1x1 15
parasol 遮阳伞 1x1 9
flags 节日彩旗 3x1 10`
];
const items = Object.create(null);
const catalog = groups.map((rows, tab) =>
  rows.split('\n').map((row) => {
    const [id, name, size, price, income = 0] = row.split(' ');
    const [w, h] = size.split('x').map(Number);
    items[id] = { name, w, h, price: +price, income: +income, tab };
    return id;
  })
);
const category = (id) => items[id].tab,
  isRide = (id) => items[id].income > 0,
  wet = (id) => category(id) === 4;
const index = (x, y) => y * W + x,
  origin = (k) => [k % W, Math.floor(k / W)],
  clamp = (x, a, b) => Math.max(a, Math.min(x, b));
function sizeOf({ id, flip }) {
  const { w, h } = items[id];
  return flip ? [h, w] : [w, h];
}
function cells(k, it) {
  const [x, y] = origin(k),
    [w, h] = sizeOf(it);
  if (!Number.isInteger(k) || k < 0 || x + w > W || y + h > H) return [];
  return Array.from({ length: w * h }, (_, i) => k + (i % w) + W * Math.floor(i / w));
}
function occupied(lots, paths = {}) {
  const used = new Map(Object.keys(paths).map((n) => [+n, -1]));
  for (const [k, it] of Object.entries(lots)) for (const n of cells(+k, it)) used.set(n, +k);
  return used;
}
const titleCell = (k) => (k < W * SEA ? index(k % W, SEA) : k);
function fits(k, it, land, used) {
  const footprint = cells(k, it);
  return (
    footprint.length > 0 &&
    footprint.every((n) => wet(it.id) === n < W * SEA && land.has(titleCell(n)) && !used.has(n))
  );
}
function nearest(anchor, it, land, used) {
  const [a, b] = origin(anchor),
    [w, h] = sizeOf(it);
  let result = null,
    d = Infinity;
  function check(x, y) {
    const dist = Math.abs(a + 0.5 - x - w / 2) + Math.abs(b + 0.5 - y - h / 2);
    if (dist >= d) return;
    const k = index(x, y);
    if (fits(k, it, land, used)) {
      d = dist;
      result = k;
    }
  }
  for (const n of land) {
    const [x, y] = origin(n);
    if (!wet(it.id)) check(x, y);
    else if (y === SEA) for (let row = 0; row <= SEA - h; row++) check(x, row);
  }
  if (result !== null) return result;
  // A summed-area table finds a clear site with the fewest extra purchases.
  const stride = W + 1,
    table = new Int32Array((H + 1) * stride);
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      const n = index(x, y);
      row += used.has(n) ? 10000 : land.has(titleCell(n)) ? 0 : 1;
      table[(y + 1) * stride + x + 1] = table[y * stride + x + 1] + row;
    }
  }
  for (let y = wet(it.id) ? 0 : SEA; y + h <= (wet(it.id) ? SEA : H); y++)
    for (let x = 0; x + w <= W; x++) {
      const i = y * stride + x,
        j = i + h * stride;
      const missing = table[j + w] - table[j] - table[i + w] + table[i];
      if (missing >= 10000) continue;
      const score = missing + Math.hypot(a - x - w / 2, b - y - h / 2) * 0.4;
      if (score < d) {
        d = score;
        result = index(x, y);
      }
    }
  return result;
}
export const environment = {
  time: ['白天', '夜晚'],
  season: ['春天', '夏天', '秋天', '冬天'],
  weather: ['晴天', '多云', '下雨', '下雪']
};
function climate(value) {
  return Object.fromEntries(
    Object.entries(environment).map(([key, names]) => [
      key,
      Number.isInteger(value?.[key]) && names[value[key]] ? value[key] : key === 'season' ? 1 : 0
    ])
  );
}
function newPark() {
  const land = [];
  for (let y = SEA; y < SEA + 18; y++) for (let x = 97; x < 119; x++) land.push(index(x, y));
  return {
    version: 1,
    revision: 0,
    cash: 960,
    climate: climate(),
    land,
    paths: {},
    // Keep the lower ten rows clear for a full-size coaster.
    lots: {
      [index(103, 11)]: { id: 'wheel' },
      [index(110, 11)]: { id: 'carousel' },
      [index(107, 15)]: { id: 'ice' },
      [index(107, 12)]: { id: 'flowers' },
      [index(101, 12)]: { id: 'trees' }
    }
  };
}
function normalizePark(data) {
  if (
    data?.version !== 1 ||
    !Array.isArray(data.land) ||
    !data.lots ||
    Array.isArray(data.lots) ||
    typeof data.lots !== 'object' ||
    !Number.isSafeInteger(data.cash) ||
    data.cash < 0 ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0
  )
    return newPark();
  const land = new Set(data.land.filter((n) => Number.isInteger(n) && n >= W * SEA && n < W * H));
  if (!land.size) return newPark();
  const used = new Set(),
    lots = {};
  for (const [n, item] of Object.entries(data.lots)) {
    if (String(+n) !== n || typeof item?.id !== 'string' || !items[item.id]) continue;
    const it = { id: item.id };
    if (item.flip === true) it.flip = true;
    if (item.up === true && (isRide(it.id) || it.id === 'fence')) it.up = true;
    if ([1, 2, 3].includes(item.tone)) it.tone = item.tone;
    if (!fits(+n, it, land, used)) continue;
    lots[n] = it;
    for (const c of cells(+n, it)) used.add(c);
  }
  const paths = {};
  for (const [n, kind] of Object.entries(data.paths || {}))
    if (
      String(+n) === n &&
      land.has(+n) &&
      !used.has(+n) &&
      Number.isInteger(kind) &&
      kind > 0 &&
      Object.hasOwn(pathCosts, kind)
    )
      paths[n] = kind;
  return {
    version: 1,
    revision: data.revision,
    cash: data.cash,
    ...(Number.isSafeInteger(data.lastActiveAt) && data.lastActiveAt > 0 ? { lastActiveAt: data.lastActiveAt } : {}),
    climate: climate(data.climate),
    land: [...land],
    lots,
    paths
  };
}
function validPark(data) {
  if (
    data?.version !== 1 ||
    !Array.isArray(data.land) ||
    !data.lots ||
    typeof data.lots !== 'object' ||
    Array.isArray(data.lots)
  )
    return false;
  const clean = normalizePark(data);
  if (
    data.climate !== undefined &&
    Object.keys(environment).some((key) => data.climate?.[key] !== clean.climate[key])
  )
    return false;
  if (data.paths !== undefined && (!data.paths || typeof data.paths !== 'object' || Array.isArray(data.paths)))
    return false;
  if (data.paths && Object.keys(data.paths).length !== Object.keys(clean.paths).length) return false;
  return (
    data.cash === clean.cash &&
    data.lastActiveAt === clean.lastActiveAt &&
    data.revision === clean.revision &&
    data.land.length === clean.land.length &&
    data.land.every((n, i) => n === clean.land[i]) &&
    Object.keys(clean.lots).length === Object.keys(data.lots).length &&
    Object.entries(data.lots).every(
      ([k, it]) => it?.id === clean.lots[k]?.id && ['up', 'flip', 'tone'].every((f) => it[f] === clean.lots[k][f])
    )
  );
}
// Separate shop, scenery and restaurant bonus bits cover all tiles within four orthogonal steps.
const restaurants = new Set(['buffet', 'bistro', 'diner']);
function coverage(lots) {
  const bonuses = new Map();
  for (const [k, it] of Object.entries(lots)) {
    if (isRide(it.id) && !restaurants.has(it.id)) continue;
    const bit = restaurants.has(it.id) ? 4 : category(it.id) === 1 ? 1 : 2;
    const [x, y] = origin(k),
      [w, h] = sizeOf(it);
    for (let j = -4; j < h + 4; j++) {
      if (y + j < 0 || y + j >= H) continue;
      const reach = 4 - Math.max(-j, j - h + 1, 0);
      for (let i = -reach; i < w + reach; i++) {
        if (x + i < 0 || x + i >= W) continue;
        const cell = index(x + i, y + j);
        bonuses.set(cell, (bonuses.get(cell) || 0) | bit);
      }
    }
  }
  return bonuses;
}
function pay(k, it, bonuses) {
  if (!isRide(it.id)) return 0;
  let bits = 0;
  for (const n of cells(k, it)) bits |= bonuses.get(n) || 0;
  return (
    items[it.id].income +
    (it.up ? 2 : 0) +
    (bits & 1) +
    ((bits & 2) >> 1) +
    (!restaurants.has(it.id) && bits & 4 ? 1 : 0)
  );
}
function total(lots) {
  const bonuses = coverage(lots);
  return Object.entries(lots).reduce((sum, [k, it]) => sum + pay(+k, it, bonuses), 0);
}
export const OFFLINE_MINUTES = 10,
  OFFLINE_HOURS = 20;
export function markActive(state, now) {
  return { ...state, lastActiveAt: Math.max(state.lastActiveAt || 0, now) };
}
export function settleOffline(state, now) {
  const elapsed = Math.min(now - (state.lastActiveAt ?? now), OFFLINE_HOURS * 3600000);
  const coins = Math.floor(elapsed / (OFFLINE_MINUTES * 60000));
  const next = markActive(state, now);
  if (coins > 0 && Object.values(state.lots).some((it) => isRide(it.id))) {
    if (!Number.isSafeInteger(state.cash + coins) || !Number.isSafeInteger(state.revision + 1))
      throw Error('乐园存档数值过大，无法结算。');
    next.cash += coins;
    next.revision++;
  }
  return next;
}
export const upgrades = {
  wheel: ['星月摩天轮', '双环灯带、星月轮心和十二间新座舱'],
  carousel: ['皇家双层木马', '加盖一整层木马，换上蓝金皇冠顶'],
  tower: ['双塔跳楼机', '两座高塔交替升降，顶端连起观景廊'],
  pool: ['螺旋滑梯泳池', '加装彩色高滑梯，沿着弯道滑进泳池'],
  resort: ['空中花园酒店', '两翼升成十层高塔，空中连廊上开出花园'],
  fence: ['花藤围栏', '白木栏杆长出绿叶和鲜花']
};
export const upgradePrice = (id) => (id === 'fence' ? 6 : UPGRADE);
const cost = (it) => items[it.id].price + (it.up ? upgradePrice(it.id) : 0);
function applyAction(state, action) {
  if (state.revision !== action.rev) throw Error('其他窗口更新了乐园，已读取最新进度。');
  const { type, k, from, id } = action,
    it = state.lots[k];
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const next = { ...state, revision: state.revision + 1, lots: { ...state.lots } };
  if (type === 'climate') {
    next.climate = climate(action.value);
  } else if (type === 'path') {
    const plan = planPath(state, action.tiles, action.tool);
    check(plan.changed.length, '请选一格空地。');
    next.cash -= plan.price;
    next.paths = plan.paths;
    next.land = plan.land;
  } else if (type === 'land') {
    const land = new Set(state.land);
    for (const n of action.tiles) {
      check(Number.isInteger(n) && n >= SEA * W && n < W * H && !land.has(n), '请重新选地。');
      land.add(n);
    }
    check(land.size > state.land.length, '先点选一块地。');
    next.cash -= (land.size - state.land.length) * LAND_PRICE;
    next.land = [...land];
  } else if (type === 'place') {
    const source = state.lots[from];
    check(typeof id === 'string' && items[id] && (from == null || source?.id === id), '设施已变动。');
    if (source) delete next.lots[from];
    else next.cash -= items[id].price;
    const item = { ...source, id };
    if (action.flip) item.flip = true;
    else delete item.flip;
    const owned = new Set(next.land);
    if (action.buyMissing) {
      for (const n of cells(k, item)) {
        const tile = titleCell(n);
        if (!owned.has(tile)) {
          owned.add(tile);
          next.cash -= LAND_PRICE;
        }
      }
      next.land = [...owned];
    }
    check(fits(k, item, owned, occupied(next.lots, state.paths)), '这里放不下，换个位置。');
    next.lots[k] = item;
  } else if (type === 'collect') next.cash += total(state.lots);
  else {
    check(Number.isInteger(k) && it, '设施已变动。');
    if (type === 'refund') {
      next.cash += cost(it);
      delete next.lots[k];
    } else if (type === 'upgrade') {
      check(!it.up && Object.hasOwn(upgrades, it.id), '这座设施不能再升级。');
      next.lots[k] = { ...it, up: true };
      next.cash -= upgradePrice(it.id);
    } else if (type === 'tone') {
      check([0, 1, 2, 3].includes(action.tone), '颜色不可用。');
      next.lots[k] = { ...it };
      if (action.tone) next.lots[k].tone = action.tone;
      else delete next.lots[k].tone;
    } else throw Error('操作不可用。');
  }
  check(Number.isSafeInteger(next.cash) && next.cash >= 0, '乐园币不够，再营业一会儿吧。');
  // Land is permanent. Keep enough recoverable value for a first ride
  // if a player has sold all the attractions to redesign the park.
  if (next.land.length > state.land.length && next.cash < items.cups.price) {
    const available =
      next.cash +
      Object.values(next.lots).reduce((sum, lot) => sum + cost(lot), 0) +
      Object.values(next.paths).reduce((sum, kind) => sum + pathCosts[kind], 0);
    check(available >= items.cups.price, '少买几格吧，留够 40 枚建转转茶杯。');
  }
  return next;
}
export {
  W,
  H,
  SEA,
  UPGRADE,
  LAND_PRICE,
  titles,
  catalog,
  items,
  category,
  isRide,
  wet,
  index,
  origin,
  clamp,
  sizeOf,
  cells,
  occupied,
  titleCell,
  fits,
  nearest,
  newPark,
  normalizePark,
  validPark,
  coverage,
  pay,
  total,
  cost,
  applyAction
};
// The low two bits still mark water and rail in existing saves. A footbridge
// contains water but never carries a train. Costs include all layers.
export const roads = [4, 8, 12, 16],
  fences = [20, 24, 28],
  bridge = 5;
export const pathCosts = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 2, 5: 6, 8: 2, 12: 2, 16: 2, 20: 3, 24: 6, 28: 9 };
export const pathTools = [
  [4, '石板路', '每格 2 币，拖动铺路，经过河面会搭桥'],
  [8, '木栈道', '每格 2 币，可以换掉原来的路面'],
  [12, '红砖路', '每格 2 币，沿着设施铺一圈吧'],
  [16, '碎石路', '每格 2 币，适合花园和树林'],
  [1, '河流', '每格 1 币，拖动开一条小河'],
  [bridge, '步行桥', '点河面搭桥，每格 5 币，小动物也能过河'],
  [2, '铁轨', '每格 2 币，连铺两格就发车'],
  [20, '围栏', '每格 3 币，连起来会自动转弯'],
  [24, '升级围栏', '沿围栏拖动，每格 3 币。白木 → 花藤 → 星灯'],
  [0, '拆除', '退回费用。步行桥拆掉后保留河流']
];
function nextSurface(old, tool) {
  if (!tool) return old === bridge ? 1 : 0;
  if (tool === 24) return old === 20 || old === 24 ? old + 4 : null;
  if (tool === bridge) return old === 1 || old === bridge ? bridge : null;
  if (!old) return tool;
  if (old === tool) return old;
  if (roads.includes(tool)) {
    if (roads.includes(old)) return tool;
    if (old === 1 || old === bridge) return bridge;
  }
  if ((tool === 1 || tool === 2) && old <= 3) return old | tool;
  return null;
}
function planPath(state, tiles, tool) {
  if (!pathTools.some(([id]) => id === tool)) throw Error('请重新选择工具。');
  const land = new Set(state.land),
    blocked = occupied(state.lots),
    paths = { ...state.paths },
    changed = [];
  let price = 0,
    skipped = 0;
  for (const k of new Set(tiles)) {
    if (!Number.isInteger(k) || k < W * SEA || k >= W * H || blocked.has(k)) {
      skipped++;
      continue;
    }
    const old = paths[k] || 0,
      next = nextSurface(old, tool);
    if (next === null) {
      skipped++;
      continue;
    }
    if (old === next) continue;
    if (!land.has(k)) {
      land.add(k);
      price += LAND_PRICE;
    }
    price += pathCosts[next] - pathCosts[old];
    if (next) paths[k] = next;
    else delete paths[k];
    changed.push(k);
  }
  return { paths, land: [...land], price, changed, skipped };
}
function neighbors(k) {
  const [x, y] = origin(k);
  return [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1].filter(
    (v) => v >= 0
  );
}
// A connected, one-cell-wide stroke, even when two pointer events are far apart.
function stroke(a, b) {
  const [x, y] = origin(a),
    [u, v] = origin(b);
  let h = x,
    j = y;
  const result = [a];
  while (h !== u || j !== v) {
    if (Math.abs(u - h) >= Math.abs(v - j)) h += Math.sign(u - h);
    else j += Math.sign(v - j);
    result.push(index(h, j));
  }
  return result;
}
// Traverse each connected railway in both directions without teleporting at branches.
function routes(paths) {
  const graph = new Map(),
    trips = [];
  for (const key in paths)
    if (paths[key] & 2) {
      const k = +key;
      graph.set(
        k,
        neighbors(k).filter((n) => paths[n] & 2)
      );
    }
  for (const [start, links] of graph) {
    if (!links.length) continue;
    const stack = [start],
      route = [];
    while (stack.length) {
      const k = stack.at(-1),
        edges = graph.get(k);
      if (!edges.length) {
        route.push(stack.pop());
        continue;
      }
      const nonReturn = edges.findIndex((n) => n !== stack.at(-2));
      stack.push(edges.splice(Math.max(nonReturn, 0), 1)[0]);
    }
    trips.push(route);
  }
  return trips;
}
export { neighbors, planPath, routes, stroke, restaurants };
