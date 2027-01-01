import { model } from './models.js';
import { mapFrame } from './grid.js';
import {
  upgrades,
  environment,
  pathTools,
  upgradePrice,
  roads,
  fences,
  bridge,
  planPath,
  stroke,
  restaurants,
  W,
  H,
  SEA,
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
  nearest,
  coverage,
  pay,
  total,
  cost,
  applyAction,
  markActive,
  settleOffline,
  OFFLINE_MINUTES,
  OFFLINE_HOURS
} from './state.js';
import { project, inverse, center, atCell, rectCells, overview, createMap } from './map.js';
import { art, colored, icon, portrait, paintDefs, palettes, p, oval, vec, colors } from './art.js';

const template = `<link rel="stylesheet" href="./park/park.css">
<main id="park" aria-label="小小游乐园">
<div id="view"><canvas id="field"></canvas><div id="map"></div><svg id="defs" width="0" height="0" aria-hidden="true"></svg></div>
<div id="weatherLayer" aria-hidden="true"></div>
<header>
<button id="leave" aria-label="返回游戏乐园" data-icon="back"></button><h1><span data-icon="tent"></span>小小游乐园</h1>
<button id="climate" aria-label="环境设置"></button>
<button id="money" aria-label="查看乐园币"><span data-icon="coin"></span><b id="cash"></b></button>
<button id="album" aria-label="经营情况"><span data-icon="stats"></span><span>经营</span></button>
<button id="help" aria-label="怎么玩"><span data-icon="help"></span></button>
</header>
<aside id="zoom"><button id="in" aria-label="放大">＋</button><button id="percent" aria-label="回到开园位置">100%</button><button id="out" aria-label="缩小">−</button></aside><footer>
<button id="overview"><span data-icon="map"></span><span>全景</span></button><button id="newRide"><span data-icon="plus"></span>建造</button><button id="lines">铺路造桥</button><button id="arrange"><span data-icon="tools"></span>布置</button>
<button id="expand">选地扩建</button>
<button id="night"><span data-icon="fire"></span>放烟花</button>
</footer><div id="placement" hidden></div>
</main>
<dialog id="sheet"></dialog>
<div id="notice" role="status"></div>
`;
export function createParkUI({ app, game, go, isActive }) {
  const host = document.createElement('section'),
    root = host.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  const $ = (id) => root.getElementById(id);
  const events = new AbortController(),
    { signal } = events;
  const sheet = $('sheet'),
    view = $('view'),
    bar = $('placement'),
    park = $('park'),
    screen = createMap(root);
  root.querySelectorAll('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
  $('defs').innerHTML = paintDefs();
  let state = game.read(),
    land,
    used,
    profit,
    delay,
    opened = false,
    saving = false;
  let draft = null;
  let cx,
    cy,
    zoom = 1,
    scale = 1,
    edit = false,
    route = null,
    select = null,
    preview = null,
    tool = 'select',
    fireFrame;
  const chip = (n) => `<span class="chip">${icon('coin')}${n}</span>`;
  function toast(msg) {
    clearTimeout(delay);
    $('notice').textContent = msg;
    delay = setTimeout(() => ($('notice').textContent = ''), 2500);
  }
  function show(title, body, money = false, shop = false) {
    sheet.classList.toggle('store', shop);
    sheet.innerHTML = `<div class="head"><h2>${title}</h2>${
      money ? chip(state.cash) : ''
    }<button class="close" aria-label="关闭" data-do="close">${icon(
      'close'
    )}</button></div><div class="content">${body}</div>`;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  function button(label, action, main = false, disabled = false) {
    return `<button class="${main ? 'primary' : ''}" data-do="${action}" ${
      disabled ? 'disabled' : ''
    }>${label}</button>`;
  }
  function render(reset = false) {
    screen.render(
      {
        climate: draft || state.climate,
        cx,
        cy,
        scale,
        land,
        lots: state.lots,
        paths: state.paths,
        routePlan: route?.plan,
        select,
        preview
      },
      reset
    );
  }
  function refresh(rebuild = true) {
    setSky();
    used = occupied(state.lots, state.paths);
    land = new Set(state.land);
    profit = total(state.lots);
    $('cash').textContent = state.cash;
    render(rebuild);
  }
  function sync(data) {
    if (data.revision === state.revision) return;
    // A payout from another tab doesn't move anything. Keep the in-progress edit.
    if (
      data.cash > state.cash &&
      ['land', 'paths', 'lots', 'climate'].every(
        (key) => JSON.stringify(data[key]) === JSON.stringify(state[key])
      )
    ) {
      state = data;
      tick = 0;
      $('cash').textContent = state.cash;
      if (route) routeBar();
      else if (select) selectBar();
      else if (preview) placement();
      if (sheet.open) {
        const tab = sheet.querySelector('.tabs .primary');
        const compare = sheet.querySelector('[data-do^="upgrade "]');
        const balance = sheet.querySelector('.head .chip');
        if (tab) {
          const top = sheet.scrollTop;
          const [, k, category] = tab.dataset.do.split(' ');
          shop(+k, +category);
          sheet.scrollTop = top;
        } else if (compare) previewUpgrade(+compare.dataset.do.split(' ')[1]);
        else if (balance) balance.outerHTML = chip(state.cash);
      }
      return;
    }
    sheet.close();
    state = data;
    cancel();
    refresh();
    toast('已同步其他窗口的乐园进度');
  }
  // Keep the arrival time until the credit and timestamp are saved together.
  let arrival = 0;
  function resume() {
    if (document.hidden) return;
    arrival ||= Date.now();
    if (!saving) commit({ type: 'resume' });
  }
  function checkpoint() {
    if (arrival || !opened) return;
    const now = Date.now();
    // A closed tab may not finish saving. Each regular payout also records activity.
    game.update((latest) => markActive(latest, now)).catch(err => {
      if (isActive()) toast(err.message);
    });
  }
  async function commit(action) {
    if (saving) return false;
    saving = true;
    host.inert = true;
    try {
      const rev = state.revision;
      const now = Date.now();
      if (arrival) {
        let earned;
        const updated = await game.update((latest) => {
          const next = settleOffline(latest, arrival);
          earned = next.cash - latest.cash;
          return next;
        });
        arrival = 0;
        if (!isActive()) return false;
        sync(updated);
        if (earned) toast(`离线营业赚了 ${earned} 枚乐园币，已到账！`);
        if (action.type === 'resume') return true;
      }
      const updated = await game.update((latest) => markActive(applyAction(latest, { ...action, rev }), now));
      if (!isActive()) return false;
      state = updated;
      if (action.type === 'collect') $('cash').textContent = state.cash;
      else {
        if (action.type === 'path') route = null;
        refresh(!['climate', 'tone'].includes(action.type));
      }
      return true;
    } catch (err) {
      if (isActive()) {
        sheet.close();
        state = game.read();
        cancel();
        refresh();
        toast(err.message);
      }
      return false;
    } finally {
      saving = false;
      host.inert = false;
    }
  }
  function hud() {
    $('arrange').innerHTML = icon('tools') + (edit ? '完成' : '布置');
    park.classList.toggle('moving', edit);
    park.classList.toggle('placing', !!(draft || route || preview || select));
    bar.hidden = !(draft || route || preview || select);
    bar.classList.toggle('climate', !!draft);
    bar.classList.toggle('paving', !!route);
  }
  function position() {
    const [a, b] = inverse(cx, cy);
    [cx, cy] = project(clamp(a, 0, W), clamp(b, 0, H));
    render();
  }
  const baseScale = () => clamp(Math.min(view.clientWidth / 1180, view.clientHeight / 820), 0.62, 1.6);
  function resize() {
    scale = baseScale() * zoom;
    $('percent').textContent = Math.round(zoom * 100) + '%';
    position();
    hud();
  }
  function home() {
    zoom = 1;
    [cx, cy] = project(108, 13);
    cy -= 65;
    resize();
  }
  function atView(x, y) {
    return [cx + (x - view.clientWidth / 2) / scale, cy + (y - view.clientHeight / 2) / scale];
  }
  function magnify(value, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    // A widely dispersed park can fit below the usual zoom floor.
    const next = clamp(value, Math.min(zoom, 0.19), 3.5);
    cx += ((x - view.clientWidth / 2) / scale) * (1 - zoom / next);
    cy += ((y - view.clientHeight / 2) / scale) * (1 - zoom / next);
    zoom = next;
    resize();
  }
  function cancel() {
    if (draft) {
      draft = null;
      setSky();
    }
    preview = null;
    select = null;
    route = null;
    edit = false;
    bar.replaceChildren();
    hud();
    render();
  }
  function shop(k, tab = 0) {
    const desc = [
      '建好就能营业，点设施还可以亲手玩。',
      '附近 4 格内的游乐设施，每轮多赚 1 枚。',
      '种树、摆花，给周围的设施加收入。',
      '从森林快车到超大过山车，记得给轨道留足空间。',
      '建在海面上。购买岸边一格，就有一列浅海。',
      '酒店、餐厅都赚钱。餐厅还能让附近设施每轮多赚 1 枚。',
      '建在陆地上，泳池和温泉也能赚币。',
      '用小路、围栏和路灯装扮乐园。'
    ];
    show(
      '建造',
      `<div class="tabs">${titles.map((name, i) => button(name, `tab ${k} ${i}`, i === tab)).join('')}</div><p>${
        desc[tab]
      }</p>
  <div class="goods">${catalog[tab]
    .map((id) => {
      const item = items[id],
        continuous = ['path', 'plank', 'fence'].includes(id),
        price = id === 'fence' ? 3 : item.price;
      return `<button class="good" data-do="buy ${k} ${id}" ${state.cash < price ? 'disabled' : ''}>${model({
        id
      })}<strong>${item.name}</strong><small>${continuous ? '每格' : item.w + '×' + item.h + ' 格'} · ${
        continuous ? '连续铺设' : item.income ? '每轮 +' + item.income : '周围 +1'
      }</small>${chip(price)}${state.cash < price ? `<small>还差 ${price - state.cash} 枚</small>` : ''}</button>`;
    })
    .join('')}</div>`,
      true,
      true
    );
  }
  function previewUpgrade(k) {
    const it = state.lots[k];
    const [name, change] = upgrades[it.id],
      price = upgradePrice(it.id);
    const after = { ...it, up: true };
    show(
      '升级预览',
      `<div class="comparison ${it.flip ? 'flipped-pair' : ''}"><div>${model(it)}${
        items[it.id].name
      }</div><span>→</span><div>${model(after)}${name}</div></div><p>${change}</p><p>占地仍是 ${sizeOf(it).join(
        '×'
      )} 格${it.id === 'fence' ? '' : ' · 每轮多赚 2 枚'}</p><div class="row">${button(
        '返回',
        'details ' + k
      )}${button(
        state.cash < price ? '还差 ' + (price - state.cash) + ' 枚' : '确认升级 ' + chip(price),
        'upgrade ' + k,
        true,
        state.cash < price
      )}</div>`,
      true
    );
  }
  function details(k) {
    const it = state.lots[k],
      id = it.id,
      cat = category(id),
      item = items[id];
    const earn = pay(k, it, coverage(state.lots));
    const upgrade = upgrades[id];
    const text =
      id === 'fence'
        ? it.up
          ? '花藤围栏 · 已升级'
          : '白木围栏 · 可升级成花藤围栏'
        : isRide(id)
        ? `每轮赚 ${earn} 枚${restaurants.has(id) ? ' · 附近设施 +1' : ''}${
            it.up ? ' · 已升级' : upgrade ? ' · 升级再加 2 枚' : ''
          }`
        : `附近 4 格内每座游乐设施多赚 1 枚，同类只算一次。`;
    const shades = palettes
      .map(
        ([name, color], i) =>
          `<button aria-label="${name}" aria-pressed="${
            (it.tone || 0) === i
          }" data-do="tone ${k} ${i}" style="--swatch:${
            color || 'linear-gradient(135deg,#f87755 50%,#fec953 50%)'
          }"></button>`
      )
      .join('');
    const play =
      cat === 3
        ? '加速出发'
        : {
            ship: '荡高一点',
            duck: '划船',
            wheel: '拍张合影',
            rocket: '发射',
            tower: '冲上云霄',
            slide: '滑下来',
            pool: it.up ? '滑下来' : '跳水',
            train: '发车'
          }[id] || '玩一玩';
    show(
      it.up && upgrade ? upgrade[0] : item.name,
      `<div class="stage">${upgrade ? model(it) : colored(it)}<div class="viewer">${portrait(
        k % 5
      )}</div></div><div class="shades">换颜色 ${shades}</div><p>${sizeOf(it).join(
        '×'
      )} 格 · ${text}</p><div class="row">${button('搬家', 'move ' + k, true)}${
        upgrade && !it.up ? button('看升级效果', 'upgradePreview ' + k) : ''
      }${button(play, 'play ' + k)}${button('收回', 'remove ' + k)}</div>`,
      true
    );
  }
  function stats() {
    const all = Object.values(state.lots),
      sea = state.land.filter((k) => k < W * (SEA + 1)).length * SEA;
    show(
      '我的游乐园',
      `<div class="detail"><b>陆地 ${
        land.size
      } 格</b><b>浅海 ${sea} 格</b><b>每轮收入 ${profit} 枚</b></div><p>地图营业时每 20 秒收一次币。附近 4 格内有小摊、景观、餐厅，各多赚 1 枚。</p>
      <p>园里有赚钱的设施，离开后每满 ${OFFLINE_MINUTES} 分钟赚 1 枚乐园币。每次最多算 ${OFFLINE_HOURS} 小时（${OFFLINE_HOURS * 60 / OFFLINE_MINUTES} 枚），回来时自动到账。</p><div class="summary">${titles
        .map(
          (name, i) =>
            `<div>${art(catalog[i][0])}${name} × ${all.filter((it) => category(it.id) === i).length}</div>`
        )
        .join('')}</div><p>园内用自己的乐园币，答题游戏币会留在大厅。</p>${button('去扩建', 'expand', true)}`,
      true
    );
  }
  function help() {
    show(
      '园长小手册',
      `<p>拖动地图，双指缩放。点「全景」让建好的乐园刚好装进屏幕，仍能拖动地图、点设施。点右边的百分比回家。</p><p>点空地选设施，拖动预览或点格子定位。绿色能建，红色要挪一挪。泳池建在草地，海上项目放在海面。</p><p>点「环境」切换白天和夜晚，选季节、换天气。收入不会变。</p><p>点「铺路造桥」可以铺路、挖河、修铁路。把路铺过河面，自动搭起步行桥。铁轨连起来就发车，过河会建铁路桥。</p><p>拖动铺围栏，选「升级围栏」再拖一遍，先开花，再亮灯。</p><p>点「选地扩建」，点一格或拖出整片。金色是选中的地，点第二次能取消。沿海一格附送 8 格水面。</p><p>摩天轮、旋转木马、跳楼机、露天泳池和海湾大酒店能升级，点设施先看效果。也可以换色、搬家或原价收回。在摊位和景观附近建游乐设施，收入更高。</p>${button(
        '去逛逛',
        'close',
        true
      )}`
    );
  }
  function startRoute(tool = 2, initial = null) {
    edit = false;
    route = { tool, tiles: new Set(), undo: [], pan: false };
    if (initial !== null) {
      route.tiles.add(initial);
      route.undo.push([initial]);
    }
    hud();
    routeBar();
  }
  function routeBar() {
    const { tool, tiles } = route;
    route.plan = planPath(state, tiles, tool);
    const { price, changed, skipped, land: next } = route.plan;
    const extra = next.length - land.size;
    const [, name, hint] = pathTools.find(([id]) => id === tool);
    const note = route.pan
      ? '拖动地图，再点一次继续铺设'
      : tiles.size
      ? `${name} · ${changed.length} 格${extra ? ' · 补买 ' + extra + ' 格' : ''}${
          skipped ? ' · 跳过 ' + skipped + ' 格' : ''
        }`
      : hint;
    const label = tool === 0 ? '退回' : tool === 24 ? '升级' : tool === bridge ? '搭桥' : '铺好';
    bar.innerHTML = `<div class="materials">${pathTools
      .map(
        ([id, text]) =>
          `<button data-do="tool ${id}" aria-pressed="${!route.pan && tool === id}" class="${
            !route.pan && tool === id ? 'primary' : ''
          }"><i data-surface="${id}"></i>${text}</button>`
      )
      .join('')}</div>
    <div class="controls"><span>${note}</span><div class="row">${button('移地图', 'pan', route.pan)}${button(
      '撤销',
      'undo',
      false,
      !route.undo.length
    )}${button('取消', 'cancel')}${button(
      price > state.cash ? '还差 ' + (price - state.cash) + ' 枚' : label + chip(Math.abs(price)),
      'pave',
      true,
      !changed.length || price > state.cash
    )}</div></div>`;
    render();
  }
  function routeStroke(a, b) {
    for (const n of stroke(a, b)) {
      if (!route.tiles.has(n)) {
        route.tiles.add(n);
        drag.added.push(n);
      }
    }
    routeBar();
  }
  function endStroke() {
    if (route && drag?.added.length) route.undo.push(drag.added);
    if (route) routeBar();
  }

  function selectBar() {
    const price = select.size * LAND_PRICE,
      water = [...select].filter((k) => k < W * (SEA + 1)).length * SEA;
    bar.innerHTML = `<span>${
      select.size
        ? `已选 ${select.size} 格${water ? '，送 ' + water + ' 格海面' : ''}`
        : '点一格或拖出一片，每格 ' + LAND_PRICE + ' 币'
    }</span><div class="row">${button('选地', 'select', tool === 'select')}${button(
      '移地图',
      'pan',
      tool === 'pan'
    )}${button('清空', 'clear', false, !select.size)}${button('取消', 'cancel')}${button(
      price > state.cash ? '还差 ' + (price - state.cash) + ' 枚' : '买地 ' + chip(price),
      'land',
      true,
      !price || price > state.cash
    )}</div>`;
    render();
  }
  function expand(k = null) {
    select = new Set();
    edit = false;
    tool = 'select';
    if (k !== null && !land.has(titleCell(k))) select.add(titleCell(k));
    if (k === null && zoom > 0.8) zoom = 0.72;
    resize();
    selectBar();
  }
  function selectArea(start, end, old) {
    const remove = old.has(titleCell(start));
    select = new Set(old);
    for (const n of rectCells(start, end)) {
      const tile = titleCell(n);
      if (!land.has(tile)) {
        if (remove) select.delete(tile);
        else select.add(tile);
      }
    }
    selectBar();
  }
  function placement() {
    const { k, item, from } = preview,
      [w, h] = sizeOf(item);
    const footprint = cells(k, item);
    const clear =
      footprint.length &&
      footprint.every((n) => wet(item.id) === n < W * SEA && (!used.has(n) || used.get(n) === from));
    const missing = new Set(footprint.map(titleCell).filter((n) => !land.has(n)));
    const price = missing.size * LAND_PRICE + (from == null ? items[item.id].price : 0);
    preview.ok = !!clear;
    const lots = { ...state.lots };
    if (from !== null) delete lots[from];
    lots[k] = item;
    const gain = total(lots) - profit;
    const text = clear
      ? `${w}×${h} 格 · 每轮 ${gain >= 0 ? '+' : ''}${gain}${
          missing.size ? ' · 补买 ' + missing.size + ' 格' : ''
        }`
      : wet(item.id)
      ? '请放在空的海面'
      : '请放在空的草地';
    const action = missing.size ? '买地并' + (from == null ? '建造' : '搬家') : from == null ? '建造' : '搬到这里';
    bar.innerHTML = `<span>${text}</span><div class="row">${button('取消', 'cancel')}${
      w === h ? '' : button('转个向', 'turn')
    }${button(
      price > state.cash ? '还差 ' + (price - state.cash) + ' 枚' : action + (price ? ' ' + chip(price) : ''),
      'place',
      true,
      !clear || price > state.cash
    )}</div>`;
    render();
  }
  function startPreview(anchor, it, from = null) {
    sheet.close();
    edit = false;
    const [w, h] = sizeOf(it),
      [a, b] = origin(anchor);
    const k =
      from ??
      nearest(anchor, it, land, used) ??
      index(clamp(a, 0, W - w), clamp(b, wet(it.id) ? 0 : SEA, wet(it.id) ? SEA - h : H - h));
    preview = { k, item: { ...it }, from };
    [cx, cy] = center(k, it);
    const frame = mapFrame(it);
    const base = baseScale();
    const verticalSpace = Math.max(160, view.clientHeight - 182);
    zoom = Math.min(
      clamp(14 / (w + h), 0.54, 1.55),
      (view.clientWidth - 60) / (frame.width * base),
      verticalSpace / (frame.height * base)
    );
    cy -= Math.max((w + h) * 9, frame.anchor - verticalSpace / (2 * zoom * base));
    resize();
    placement();
  }
  function aim(x, y) {
    const [u, v] = inverse(x, y),
      [w, h] = sizeOf(preview.item);
    const k = index(clamp(Math.round(u - w / 2), 0, W - w), clamp(Math.round(v - h / 2), 0, H - h));
    if (k !== preview.k) {
      preview.k = k;
      placement();
    }
  }
  bar.onclick = async (e) => {
    const act = e.target.closest('button')?.dataset.do;
    if (!act || saving) return;
    if (route) {
      if (act === 'cancel') cancel();
      else if (act === 'pan') {
        route.pan = !route.pan;
        routeBar();
      } else if (act === 'undo') {
        for (const n of route.undo.pop() || []) route.tiles.delete(n);
        routeBar();
      } else if (act === 'pave') {
        const type = route.tool;
        if (await commit({ type: 'path', tiles: [...route.tiles], tool: type })) {
          cancel();
          toast(
            type === 0
              ? '已拆除，费用退回了。'
              : type === 24
              ? '围栏升级啦！'
              : type === 2
              ? '铁轨铺好了，连成线就会发车！'
              : pathTools.find(([id]) => id === type)[1] + '建好啦！'
          );
        }
      } else if (act.startsWith('tool ')) {
        const newTool = +act.split(' ')[1];
        if (route.tool !== newTool && route.tiles.size) {
          route.tiles.clear();
          route.undo = [];
          toast('已清空上次预览');
        }
        route.tool = newTool;
        route.pan = false;
        routeBar();
      }
      return;
    }
    if (act === 'cancel') {
      cancel();
      return;
    }
    if (draft) {
      if (act === 'apply') {
        if (await commit({ type: 'climate', value: draft })) cancel();
      } else {
        const [key, v] = act.split(' ');
        draft[key] = +v;
        climateBar();
      }
      return;
    }
    if (select) {
      if (act === 'land') {
        const count = select.size;
        if (await commit({ type: 'land', tiles: [...select] })) {
          cancel();
          toast(`买好 ${count} 格，可以建造啦！`);
        }
      } else {
        if (act === 'clear') select.clear();
        else tool = act;
        selectBar();
      }
    } else if (preview) {
      const { item, k, from } = preview;
      if (act === 'turn') {
        item.flip = !item.flip;
        aim(...center(k, { ...item, flip: !item.flip }));
        placement();
      } else if (
        act === 'place' &&
        preview.ok &&
        (await commit({ type: 'place', id: item.id, flip: item.flip, k, from, buyMissing: true }))
      ) {
        cancel();
        toast(items[item.id].name + (from == null ? '建好啦！' : '搬好啦！'));
      }
    }
  };
  function operate(k) {
    const id = state.lots[k].id,
      stage = sheet.querySelector('.stage');
    const effect = (el, frames, ms = 1400) => el?.animate(frames, { duration: ms, easing: 'ease-in-out' });
    if (category(id) === 3 || ['train', 'track', 'slide', 'river'].includes(id)) {
      stage.querySelectorAll('animateMotion').forEach((el, i) => {
        el.setAttribute('dur', '3.8s');
        el.beginElementAt(-i * 0.13);
      });
    } else if (id === 'pool' && state.lots[k].up) {
      stage.querySelector('animateMotion')?.beginElement();
    } else if (id === 'wheel' || id === 'pool') {
      effect(stage, [{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], 480);
      effect(stage.querySelector('.viewer'), [
        { transform: 'translateY(0)' },
        { transform: 'translateY(-70%) rotate(-15deg)' },
        { transform: 'translateY(0)' }
      ]);
    } else if (id === 'tower' || id === 'rocket') {
      stage.querySelectorAll(id === 'tower' ? '.tower-drop' : '.drop').forEach((lift) =>
        lift.getAnimations().forEach((a) => {
          a.currentTime = 0;
          a.play();
        })
      );
    } else if (['cups', 'ship', 'fly', 'carousel'].includes(id)) {
      stage.querySelectorAll('.tilt,.swing,.fly,.drop,.bob').forEach((el) => {
        if (id === 'ship')
          effect(
            el,
            [-12, 55, -55, 40, -24, 0].map((a) => ({ transform: `rotate(${a}deg)` })),
            2800
          );
        else if (id === 'cups') effect(el, [{ transform: 'rotate(0)' }, { transform: 'rotate(720deg)' }], 1800);
        else if (id === 'fly')
          effect(
            el,
            [0, -34, 0].map((a) => ({ transform: `rotate(${a}deg)` }))
          );
        else
          effect(
            el,
            [0, -58, 0].map((a) => ({ transform: `translateY(${a}px)` }))
          );
      });
    } else
      effect(
        stage.firstElementChild,
        [0, 5, -5, 4, 0].map((a) => ({ transform: `rotate(${a}deg)` })),
        800
      );
    const mini = {
      ice: p('M13 22H35L24 46Z', '#d78b36') + oval(24, 16, 14, 14, '#ff9d94'),
      pop: oval(24, 23, 14, 14, '#ffcc63', 'stroke="#fff6cd" stroke-width="3"'),
      balloon: oval(22, 17, 13, 16, '#f98563') + p('M22 33V48', 'none', '#2c7277', 2),
      fountain: oval(24, 22, 8, 13, '#4dc8ff')
    };
    for (let i = 0; i < 9; i++) {
      const bit = document.createElement('span');
      bit.className = 'bit';
      bit.innerHTML = mini[id] ? vec('0 0 48 48', mini[id]) : icon('heart');
      stage.append(bit);
      let a = (i * Math.PI) / 9;
      effect(
        bit,
        [{ translate: '0 0' }, { translate: `${Math.cos(a) * 9}em ${-Math.sin(a) * 10}em`, opacity: 0 }],
        1150
      ).onfinish = () => bit.remove();
    }
  }
  function setSky() {
    const { time, season, weather } = draft || state.climate;
    park.dataset.time = time;
    park.dataset.weather = weather;
    park.dataset.season = season;
    const moon = p('M30 4 A20 20 0 1 0 44 30 A18 18 0 0 1 30 4', '#ffd757');
    const sun =
      oval(24, 24, 13, 13, '#ffb735') +
      Array.from(
        { length: 8 },
        (_, i) =>
          `<g transform="rotate(${
            45 * i
          } 24 24)"><path d="M24 2V6" stroke="#f69329" stroke-width="4" stroke-linecap="round"/></g>`
      ).join('');
    $('climate').innerHTML = vec('0 0 48 48', time ? moon : sun) + '<span>环境</span>';
    const sky = $('weatherLayer');
    if (sky.dataset.weather === String(weather)) return;
    sky.dataset.weather = weather;
    const count = [0, 5, 95, 62][weather];
    sky.innerHTML = Array.from(
      { length: count },
      (_, i) =>
        `<i style="left:${((i * 37.42) % 130) - 10}%;animation-delay:-${(i * 2.893) % 33}s;--speed:${
          [0, 30, 0.77, 7][weather] * (1 + (i % 7) * 0.1)
        }s;opacity:${0.38 + (i % 6) * 0.1}"></i>`
    ).join('');
  }
  function climateBar() {
    setSky();
    hud();
    render();
    bar.innerHTML =
      Object.entries(environment)
        .map(
          ([key, names]) =>
            `<div class="row">${names
              .map(
                (name, i) =>
                  `<button aria-pressed="${draft[key] === i}" data-do="${key} ${i}" class="${
                    draft[key] === i ? 'primary' : ''
                  }">${name}</button>`
              )
              .join('')}</div>`
        )
        .join('') + `<div class="row">${button('取消', 'cancel')}${button('就这样', 'apply', true)}</div>`;
  }
  $('climate').onclick = () => {
    edit = false;
    draft = { ...state.climate };
    climateBar();
  };
  function celebrate() {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    canvas.className = 'fireworks';
    $('park').insertBefore(canvas, $('park').querySelector('header'));
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    let sparks = [];
    function burst(x, y) {
      const color = colors[Math.floor(Math.random() * 6)];
      for (let i = 0; i < 66; i++) {
        const a = (Math.PI * 2 * i) / 66,
          speed = Math.random() * 3 + 2;
        sparks.push({
          x,
          y,
          vx: speed * Math.cos(a),
          vy: speed * Math.sin(a),
          life: 1,
          color: i % 2 ? '#fff797' : color
        });
      }
    }
    function run() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      sparks = sparks.filter((t) => t.life > 0);
      sparks.forEach((t) => {
        ctx.fillStyle = t.color;
        ctx.globalAlpha = t.life;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 3.3 * t.life, 0, Math.PI * 2);
        ctx.fill();
        t.x += t.vx;
        t.y += t.vy;
        t.vx *= 0.98;
        t.vy = t.vy * 0.98 + 0.074;
        t.life -= 0.014;
      });
      fireFrame = requestAnimationFrame(run);
    }
    canvas.onpointerdown = (e) => burst(e.clientX, e.clientY);
    burst(innerWidth * 0.37, innerHeight * 0.34);
    burst(innerWidth * 0.65, innerHeight * 0.39);
    run();
    toast('点天空，放烟花！');
    $('park').classList.add('night');
    $('night').innerHTML = icon('fire') + '结束烟花';
    $('night').onclick = () => {
      canvas.remove();
      clearTimeout(delay);
      $('notice').textContent = '';
      cancelAnimationFrame(fireFrame);
      $('park').classList.remove('night');
      $('night').innerHTML = icon('fire') + '放烟花';
      $('night').onclick = celebrate;
    };
  }
  $('night').onclick = celebrate;
  sheet.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || saving) return;
    const [act, num, arg] = b.dataset.do.split(' '),
      k = +num,
      it = state.lots[k];
    switch (act) {
      case 'close':
        sheet.close();
        break;
      case 'expand':
        sheet.close();
        expand();
        break;
      case 'tab':
        shop(k, +arg);
        break;
      case 'buy':
        if (['path', 'plank', 'fence'].includes(arg)) {
          sheet.close();
          startRoute({ path: 4, plank: 8, fence: 20 }[arg]);
          break;
        }
        startPreview(k, { id: arg });
        break;
      case 'play':
        operate(k);
        break;
      case 'details':
        details(k);
        break;
      case 'upgradePreview':
        previewUpgrade(k);
        break;
      case 'tone':
      case 'upgrade':
        if (await commit({ type: act, k, tone: +arg })) details(k);
        break;
      case 'move':
        startPreview(k, it, k);
        break;
      case 'remove': {
        const after = { ...state.lots };
        delete after[k];
        show(
          '收回' + items[it.id].name + '？',
          `<p>拿回 ${cost(it)} 枚乐园币。每轮收入 ${profit} → ${total(after)} 枚。</p><div class="row">${button(
            '留下',
            'close'
          )}${button('收回', 'refund ' + k, true)}</div>`
        );
        break;
      }
      case 'refund':
        if (await commit({ type: 'refund', k })) sheet.close();
        break;
    }
  });
  let drag = null,
    pinch = null;
  const pointers = new Map();
  function span() {
    const [a, b] = pointers.values();
    return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function tap(e, el) {
    const [x, y] = atView(e.clientX, e.clientY),
      key =
        !preview && !select && !route && el.closest('[data-fence]')
          ? +el.closest('[data-fence]').dataset.fence
          : atCell(x, y);
    if (draft) return;
    if (route) {
      if (!route.pan && key !== null) routeStroke(key, key);
      return;
    }
    if (preview) {
      if (!el.closest('.ghost')) aim(x, y);
      return;
    }
    if (select) {
      if (key !== null && tool === 'select') selectArea(key, key, select);
      return;
    }
    const node = el.closest('[data-k]'),
      k = node ? +node.dataset.k : used.get(key);
    if (k === -1) {
      const kind = state.paths[key];
      if (fences.includes(kind)) startRoute(kind === 28 ? 0 : 24, kind === 28 ? null : key);
      else if (kind === 1) startRoute(bridge, key);
      else startRoute(roads.includes(kind) ? kind : kind === bridge ? 0 : 2);
      return;
    }
    if (k !== undefined && state.lots[k]) {
      if (edit) startPreview(k, state.lots[k], k);
      else details(k);
    } else if (key != null) {
      if (!land.has(titleCell(key))) expand(key);
      else shop(key, key < W * SEA ? 4 : 0);
    }
  }
  // A touch can synthesize a click on the new dialog beneath the finger.
  view.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || saving) return;
    view.setPointerCapture(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    pointers.set(e.pointerId, { x, y });
    if (pointers.size > 1) {
      if (route && drag) {
        for (const n of drag.added) route.tiles.delete(n);
        routeBar();
      }
      if (drag?.old) {
        select = drag.old;
        selectBar();
      }
      drag = null;
      pinch = span();
      return;
    }
    const anchor = preview && e.target.closest('.ghost') ? center(preview.k, preview.item) : null;
    drag = {
      x,
      y,
      cx,
      cy,
      anchor,
      added: [],
      el: e.target,
      old: select,
      first: atCell(...atView(x, y)),
      moved: false
    };
  });
  view.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const x = e.clientX,
      y = e.clientY;
    pointers.set(e.pointerId, { x, y });
    if (pinch && pointers.size === 2) {
      const next = span();
      magnify((zoom * next.d) / pinch.d, next.x, next.y);
      pinch = next;
      return;
    }
    if (!drag) return;
    const dx = x - drag.x,
      dy = y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    if (route && !route.pan && drag.first !== null) {
      const n = atCell(...atView(x, y));
      if (n !== null && n !== drag.last) {
        routeStroke(drag.last ?? drag.first, n);
        drag.last = n;
      }
    } else if (select && tool === 'select' && drag.first !== null) {
      const last = atCell(...atView(x, y));
      if (last !== null && last !== drag.last) {
        drag.last = last;
        selectArea(drag.first, last, drag.old);
      }
    } else if (preview && drag.anchor) {
      // Keep the grabbed point under the finger, including the top of a tall tower.
      aim(drag.anchor[0] + dx / scale, drag.anchor[1] + dy / scale);
    } else {
      cx = drag.cx - dx / scale;
      cy = drag.cy - dy / scale;
      position();
    }
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    view.addEventListener(event, (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (event === 'pointerup' && drag && !drag.moved) tap(e, drag.el);
      endStroke();
      drag = null;
      pinch = null;
    });
  view.addEventListener('click', (e) => {
    const node = e.target.closest('[data-k]');
    if (node && e.detail === 0 && !preview && !select && !route && !draft) details(+node.dataset.k);
  });
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      magnify(zoom * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
    },
    { passive: false }
  );
  $('in').onclick = () => magnify(zoom * 1.25);
  $('out').onclick = () => magnify(zoom / 1.25);
  $('percent').onclick = home;
  $('overview').onclick = () => {
    const fit = overview(state, view.clientWidth, view.clientHeight);
    cx = fit.cx;
    cy = fit.cy;
    zoom = fit.scale / baseScale();
    resize();
  };
  $('newRide').onclick = () => shop(atCell(cx, cy) ?? index(108, 13));
  $('lines').onclick = () => startRoute();
  $('expand').onclick = () => expand();
  $('arrange').onclick = () => {
    edit = !edit;
    hud();
    if (edit) toast('点设施搬家，点空格建造');
  };
  $('leave').onclick = () => go('games', {});
  $('money').onclick = $('album').onclick = stats;
  $('help').onclick = help;
  let tick = 0,
    pausedTicks = 0,
    interval;
  async function incomeTick() {
    if (!isActive() || saving || document.hidden || !profit) return;
    if (sheet.open || drag || pinch || draft || route || preview || select) {
      // A long edit in a visible window is still time spent in the park.
      if (++pausedTicks === 60) {
        pausedTicks = 0;
        checkpoint();
      }
      return;
    }
    if (++tick < 20) return;
    tick = 0;
    const amount = profit;
    if (!(await commit({ type: 'collect' }))) return;
    const box = $('money').getBoundingClientRect(),
      gain = document.createElement('span');
    gain.className = 'payout';
    gain.innerHTML = icon('coin') + '+' + amount;
    gain.style.cssText = `left:${box.x + box.width / 2}px;top:${box.bottom + 44}px`;
    park.append(gain);
    gain.addEventListener('animationend', () => gain.remove(), { once: true });
  }
  const observer = new ResizeObserver(resize);
  return {
    openRoute() {
      if (opened) return;
      opened = true;
      document.body.classList.add('playing-park');
      app.replaceChildren(host);
      home();
      refresh();
      observer.observe(view);
      resume();
      document.addEventListener('visibilitychange', () => (document.hidden ? checkpoint() : resume()), { signal });
      interval = setInterval(incomeTick, 1000);
      window.addEventListener(
        'keydown',
        (e) => {
          if (sheet.open || !isActive() || saving) return;
          if (e.key === 'Escape') {
            if (park.classList.contains('night')) $('night').click();
            else cancel();
          }
          if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.key)) {
            e.preventDefault();
            cx += (((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * 150) / scale;
            cy += (((e.key === 'ArrowDown') - (e.key === 'ArrowUp')) * 150) / scale;
            position();
          }
        },
        { signal }
      );
      window.addEventListener(
        'storage',
        (e) => {
          if (e.key !== 'math-island-v1:games' || saving || !isActive()) return;
          sync(game.read());
        },
        { signal }
      );
    },
    routeParams: () => ({}),
    beforeLeave: () => !saving,
    dispose() {
      if (!document.hidden) checkpoint();
      events.abort();
      observer.disconnect();
      clearInterval(interval);
      clearTimeout(delay);
      cancelAnimationFrame(fireFrame);
      screen.stop();
      sheet.close();
      document.body.classList.remove('playing-park');
      host.remove();
    }
  };
}
