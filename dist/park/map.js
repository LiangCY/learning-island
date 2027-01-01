import { drawSurfaces } from './surfaces.js';
import { walkingMap, walkToNext } from './visitors.js';
import {
  upgrades,
  fences,
  items,
  neighbors,
  routes,
  W,
  H,
  SEA,
  category,
  cells,
  index,
  origin,
  sizeOf,
  titleCell
} from './state.js';
import { model } from './models.js';
import { portrait, fencePiece, vec } from './art.js';
// Keep the large world in grid coordinates. Only the visible patch gets rasterized.
import { project, mapFrame } from './grid.js';
function inverse(a, b) {
  return [(a / 38 + b / 23) / 2, (b / 23 - a / 38) / 2];
}
function center(k, item) {
  const [x, y] = origin(k),
    [w, h] = sizeOf(item);
  return project(x + w / 2, y + h / 2);
}
function atCell(x, y) {
  const [a, b] = inverse(x, y);
  return a < 0 || a >= W || b < 0 || b >= H ? null : index(Math.floor(a), Math.floor(b));
}
function rectCells(a, b) {
  const [x, y] = origin(a),
    [u, v] = origin(b),
    tiles = [];
  for (let j = Math.min(y, v); j <= Math.max(y, v); j++)
    for (let i = Math.min(x, u); i <= Math.max(x, u); i++) tiles.push(index(i, j));
  return tiles;
}
function dimensions(k, item) {
  const [x, y] = center(k, item);
  return { x, y, ...mapFrame(item) };
}
// Fit the player's park, including tall artwork, without framing untouched wilderness.
export function overview(state, width, height) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const include = (x, y, halfW, above, below) => {
    minX = Math.min(minX, x - halfW);
    maxX = Math.max(maxX, x + halfW);
    minY = Math.min(minY, y - above);
    maxY = Math.max(maxY, y + below);
  };
  for (const [key, item] of Object.entries(state.lots)) {
    const { x, y, width: w, height: h, anchor } = dimensions(+key, item);
    const extent = items[item.id].w + items[item.id].h;
    include(x, y, Math.max(w / 2, 19 * extent), anchor, Math.max(h - anchor, 11.5 * extent));
  }
  for (const key in state.paths) include(...routeCenter(+key), 38, 45, 23);
  if (!Number.isFinite(minX)) for (const key of state.land) include(...routeCenter(key), 38, 23, 23);
  const scale = Math.min(
    1.6,
    (width - 40) / (maxX - minX + 152),
    Math.max(120, height - 154) / (maxY - minY + 92)
  );
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, scale };
}
function building(k, item, ghost = false) {
  const { x, y, width, height, anchor, grounded } = dimensions(k, item);
  const el = document.createElement('button');
  el.className = 'building' + (ghost ? ' ghost' : '');
  el.dataset.k = k;
  if (grounded) el.classList.add('grounded');
  if (item.flip) el.classList.add('flipped');
  if (['trees', 'pine', 'palm', 'sakura'].includes(item.id)) el.dataset.tree = '';
  el.style.cssText = `left:${x}px;top:${y - anchor}px;width:${width}px;height:${height}px;z-index:${
    Math.round(y) + 1
  }`;
  el.innerHTML = model(item);
  return el;
}
// Owned and unowned ground keep different shades in every season.
const seasons = [
  ['#d4f69b', '#dbf7ac', '#9bce80', '#a7d783', ['#cd657e', '#ff9fba', '#ffd2de']],
  ['#bbe67c', '#c5eb88', '#91c66b', '#9dd16d', null],
  ['#f6ce72', '#f7d581', '#d6a458', '#ddaf63', ['#b74b29', '#ee6c38', '#ffa73b']],
  ['#eaf8ff', '#f4fcff', '#aed0de', '#b7dce5', ['#548da2', '#93c6d2', '#efffff']]
];
function createMap(root) {
  const canvas = root.getElementById('field'),
    ctx = canvas.getContext('2d');
  const layer = root.getElementById('map'),
    view = root.getElementById('view');
  const trains = new Map(),
    fenceNodes = new Map();
  const floors = new Map();
  const nodes = new Map(),
    artCache = new Map();
  let lastSeason;
  let frame = 0,
    dirty = true,
    latest;
  function treeSprite(n) {
    if (artCache.has(n)) return artCache.get(n);
    const image = document.createElement('canvas');
    image.width = 100;
    image.height = 132;
    const c = image.getContext('2d');
    const [dark, main, light] =
      (n !== 1 && seasons[lastSeason][4]) ||
      [
        ['#338969', '#55ae75', '#88d384'],
        ['#4b9344', '#6db754', '#a7da55'],
        ['#c76848', '#f2845c', '#ffb96d'],
        ['#328b8b', '#56b5a6', '#a7e093']
      ][n];
    function oval(x, y, w, h, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, 6.29);
      c.fill();
    }
    oval(51, 118, 45, 11, '#28623845');
    c.fillStyle = '#996237';
    c.fillRect(44, 66, 13, 56);
    if (n === 3) {
      for (let i = 0; i < 3; i++) {
        c.fillStyle = [dark, main, light][i];
        c.beginPath();
        c.moveTo(5 + i * 9, 98 - 20 * i);
        c.lineTo(50, 34 - i * 16);
        c.lineTo(95 - i * 9, 98 - 20 * i);
        c.fill();
      }
    } else {
      oval(49, 69, 44, 30, dark);
      oval(52, 50, 36, 42, main);
      oval(31, 57, 27, 23, main);
      oval(70, 56, 25, 25, main);
      oval(42, 27, 25, 17, light);
      oval(18, 49, 11, 7, light);
      oval(71, 37, 8, 5, light);
    }
    artCache.set(n, image);
    return image;
  }
  function removeBuilding(n) {
    nodes.get(n).remove();
    nodes.delete(n);
    floors.get(n)?.remove();
    floors.delete(n);
  }
  function paint() {
    frame = 0;
    const { climate, cx, cy, scale: s, land, lots, select, preview, paths, routePlan } = latest;
    const { season } = climate,
      grass = seasons[season];
    if (season !== lastSeason) {
      artCache.clear();
      lastSeason = season;
    }
    const w = view.clientWidth,
      h = view.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const ox = w / 2 - cx * s,
      oy = h / 2 - cy * s;
    layer.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
    layer.classList.toggle('distant', s < 0.59);
    const L = cx - w / (2 * s),
      R = cx + w / (2 * s),
      T = cy - h / (2 * s),
      B = cy + h / (2 * s);
    const visible = (x, y, m = 0) => x >= L - m && x <= R + m && y >= T - m && y <= B + m;
    ctx.setTransform(ratio * s, 0, 0, ratio * s, ox * ratio, oy * ratio);
    ctx.fillStyle = '#a3cf78';
    ctx.fillRect(L - 2, T - 2, R - L + 4, B - T + 4);
    function tile(i, j, a, b, fill, stroke, weight = 1) {
      const x = 38 * (i - j),
        y = 23 * (i + j);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 38 * a, y + 23 * a);
      ctx.lineTo(x + 38 * (a - b), y + 23 * (a + b));
      ctx.lineTo(x - 38 * b, y + 23 * b);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.lineWidth = weight;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    }
    tile(-500, -500, 1200, SEA + 500, '#78dce8');
    // Three land edges continue into meadows, a rocky ridge and evergreen woods.
    tile(-500, SEA, 500, 800, '#efcf81');
    tile(W, SEA, 500, 800, '#9dbe94');
    tile(-500, H, 1200, 500, '#5da579');
    tile(0, SEA, W, H - SEA, grass[3], '#ffe8ad', 18);
    const x0 = Math.floor(inverse(L, T)[0]) - 3,
      x1 = Math.ceil(inverse(R, B)[0]) + 3;
    const y0 = Math.floor(inverse(R, T)[1]) - 3,
      y1 = Math.ceil(inverse(L, B)[1]) + 3;
    const wide = s < 0.17,
      // Keep the silhouettes in small parks even at a phone's minimum zoom.
      simplify = wide && Object.keys(lots).length > 100,
      trees = [],
      mountains = [];
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const x = 38 * (i - j),
          y = 23 * (i + j + 1);
        if (!visible(x, y, 120)) continue;
        const seed = Math.abs((Math.sin(i * 31.73 + j * 57.31) * 1e6) | 0);
        const water = j < SEA;
        if (i < 0 || i >= W || j < 0 || j >= H) {
          if (wide && seed % 18) continue;
          if (water) {
            if (seed % 8 === 0) {
              ctx.fillStyle = '#dcfffd';
              ctx.fillRect(x - 12, y, 26, 2);
            }
          } else if (i >= W && j < H && i % 3 === 0 && j % 3 === 0) mountains.push([x, y, seed]);
          else if (j >= H && seed % 3 === 0) trees.push([x, y, 3, 0.8 + (seed % 4) * 0.11]);
          else if (i < 0 && seed % 5 === 0) trees.push([x, y, 2, 0.6]);
          continue;
        }
        const n = titleCell(index(i, j)),
          own = land.has(n),
          chosen = select?.has(n);
        if (wide && !chosen && !own) {
          if (!water && seed % 19 === 0) trees.push([x, y, seed % 3, 1.27]);
          continue;
        }
        const even = (i + j) % 2;
        const fill = chosen
          ? water
            ? '#4abbfd'
            : '#ffd454'
          : water
          ? own
            ? even
              ? '#67e4e4'
              : '#60dade'
            : '#43bed4'
          : grass[(own ? 0 : 2) + even];
        tile(
          i,
          j,
          1,
          1,
          fill,
          wide
            ? fill
            : chosen
            ? '#fff8c5'
            : own
            ? water
              ? '#dafcfa'
              : season === 3
              ? '#b2d4df'
              : '#fff6cf'
            : '#e7f8b966',
          wide ? 2 : own ? 1.65 : 1
        );
        if (wide) continue;
        if (water) {
          ctx.beginPath();
          ctx.moveTo(x - 14, y);
          ctx.quadraticCurveTo(x - 6, y + 5, x, y);
          ctx.quadraticCurveTo(x + 7, y + 4, x + 15, y);
          ctx.strokeStyle = '#ffffff9a';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (!chosen && !own && seed % 4 === 0)
          trees.push([x, y, seed % 7 === 0 ? 2 : seed % 3 === 0 ? 3 : seed % 2, 0.42 + (seed % 8) * 0.041]);
        else if (!chosen && season !== 3 && seed % 3 === 0) {
          ctx.strokeStyle = '#72b95888';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x - 5, y - 3);
          ctx.lineTo(x, y + 2);
          ctx.lineTo(x + 3, y - 5);
          ctx.stroke();
        }
      }
    for (const [x, y, n] of mountains) {
      const k = wide ? 310 + (n % 163) : 112 + (n % 72);
      ctx.fillStyle = '#748e88';
      ctx.beginPath();
      ctx.moveTo(x - 106, y);
      ctx.lineTo(x, y - k);
      ctx.lineTo(x + 107, y);
      ctx.fill();
      ctx.fillStyle = '#f6f2d5';
      ctx.beginPath();
      ctx.moveTo(x - 32, y - 0.7 * k);
      ctx.lineTo(x, y - k);
      ctx.lineTo(x + 32, y - 0.7 * k);
      ctx.lineTo(x + 8, y - 0.78 * k);
      ctx.lineTo(x - 8, y - 0.66 * k);
      ctx.fill();
    }
    if (!wide) {
      ctx.beginPath();
      ctx.moveTo(...project(0, SEA));
      ctx.lineTo(...project(W, SEA));
      ctx.strokeStyle = '#fff2bd';
      ctx.lineWidth = 7;
      ctx.stroke();
      for (const n of land) {
        const i = n % W,
          j = Math.floor(n / W);
        if (!visible(38 * (i - j), 23 * (i + j + 1), 50)) continue;
        for (const [offset, a, b] of [
          [-W, [i, j], [i + 1, j]],
          [W, [i, j + 1], [i + 1, j + 1]],
          [-1, [i, j], [i, j + 1]],
          [1, [i + 1, j], [i + 1, j + 1]]
        ]) {
          if (land.has(n + offset) && !(offset === -1 && !i) && !(offset === 1 && i === W - 1)) continue;
          ctx.beginPath();
          ctx.moveTo(...project(...a));
          ctx.lineTo(...project(...b));
          ctx.strokeStyle = '#ffffec';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      }
    }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, u] of trees) ctx.drawImage(treeSprite(t), x - 50 * u, y - 110 * u, 100 * u, 132 * u);
    paintLinks(ctx, routePlan?.paths || paths, visible, wide);
    const painted = routePlan?.paths || paths;
    drawSurfaces(ctx, painted, visible, wide);
    const shown = new Set();
    if (!wide)
      for (const [key, kind] of Object.entries(painted)) {
        if (!fences.includes(kind)) continue;
        const n = +key,
          [x, y] = routeCenter(n);
        if (!visible(x, y, 60)) continue;
        shown.add(n);
        const links = neighbors(n)
          .filter((k) => fences.includes(painted[k]))
          .map((k) => [-1, 1, -W, W].indexOf(k - n));
        const signature = [kind, ...links].join(',');
        let node = fenceNodes.get(n);
        if (!node) {
          node = document.createElement('span');
          node.className = 'fence';
          node.dataset.fence = key;
          node.style.cssText = `left:${x - 26}px;top:${y - 62}px;z-index:${y + 2}`;
          layer.append(node);
          fenceNodes.set(n, node);
        }
        if (node.dataset.signature !== signature) {
          node.dataset.signature = signature;
          node.innerHTML = vec('-26 -62 52 78', fencePiece(links, kind));
        }
      }
    for (const [key, node] of fenceNodes)
      if (!shown.has(key)) {
        node.remove();
        fenceNodes.delete(key);
      }
    if (routePlan) for (const n of routePlan.changed) tile(...origin(n), 1, 1, '#ffe59244', '#fff6bc', 3);
    const next = new Set();
    if (dirty) {
      layer.querySelectorAll('.walker').forEach((el) => el.remove());
      const keep = new Set();
      for (const trip of routes(paths)) {
        const key = trip.join(',');
        keep.add(key);
        if (!trains.has(key)) {
          const train = makeTrain(trip);
          layer.append(train);
          trains.set(key, train);
        }
      }
      for (const [key, train] of trains)
        if (!keep.has(key)) {
          train.remove();
          trains.delete(key);
        }
      addGuests(layer, walkingMap(land, lots, paths));
      dirty = false;
    }
    for (const [key, item] of Object.entries(lots)) {
      const k = +key,
        [x, y] = center(k, item),
        [a, b] = sizeOf(item);
      const { width, height, anchor } = mapFrame(item);
      if (
        x + width / 2 < L - 60 ||
        x - width / 2 > R + 60 ||
        y - anchor > B + 60 ||
        y + Math.max((a + b) * 11.5, height - anchor) < T - 60
      )
        continue;
      const tab = category(item.id);
      if (simplify && (a + b < 6 || next.size >= 100)) {
        tile(
          ...origin(k),
          a,
          b,
          ['#ffd487', '#ffbd86', '#99dc74', '#ffda84', '#29cce2', '#ffc888', '#73deda', '#e2c18d'][tab],
          '#886736',
          6
        );
        continue;
      }
      next.add(k);
      const signature = [item.id, item.flip, item.tone, item.up].join(',');
      if (nodes.has(k) && nodes.get(k).dataset.signature !== signature) removeBuilding(k);
      if (!nodes.has(k)) {
        const el = building(k, item);
        el.dataset.signature = signature;
        const name = (item.up && upgrades[item.id]?.[0]) || items[item.id].name;
        el.setAttribute('aria-label', name);
        if (item.id === 'gate') {
          // Put the paving below the feet. The arch and pillars keep their own depth.
          const floor = el.querySelector('svg').cloneNode(false);
          floor.append(el.querySelector('.gate-floor'));
          floor.style.cssText = el.style.cssText;
          floor.style.position = 'absolute';
          floor.style.pointerEvents = 'none';
          floor.style.zIndex = 0;
          floor.style.transform = 'translateX(-50%)' + (item.flip ? ' scaleX(-1)' : '');
          floor.classList.add('gate-paving');
          layer.append(floor);
          floors.set(k, floor);
        }
        if (![2, 7].includes(tab)) el.insertAdjacentHTML('beforeend', `<span class="label">${name}</span>`);
        layer.append(el);
        nodes.set(k, el);
      }
      nodes.get(k).classList.toggle('chosen', preview?.from === k);
      if (floors.has(k)) floors.get(k).style.opacity = preview?.from === k ? 0 : 1;
    }
    for (const n of nodes.keys()) if (!next.has(n)) removeBuilding(n);
    layer.querySelector('.ghost')?.remove();
    if (preview) {
      const { k, item, ok } = preview;
      for (const n of cells(k, item)) tile(...origin(n), 1, 1, ok ? '#24ca9b' : '#ff705b', '#fff', 2);
      const ghost = building(k, item, true);
      ghost.classList.toggle('invalid', !ok);
      layer.append(ghost);
    }
  }
  return {
    render(data, reset = false) {
      latest = data;
      dirty ||= reset;
      if (reset && view.clientWidth && data.scale) {
        cancelAnimationFrame(frame);
        paint();
      } else if (!frame) frame = requestAnimationFrame(paint);
    },
    stop() {
      cancelAnimationFrame(frame);
    }
  };
}
export { project, inverse, center, atCell, rectCells, createMap };
function routeCenter(k) {
  const [x, y] = origin(k);
  return project(x + 0.5, y + 0.5);
}
function addGuests(layer, layout) {
  const starts = [...layout.stops];
  const count = Math.min(20, starts.length, 3 + Math.ceil(starts.length / 8));
  const entrances = Array.from({ length: count }, (_, i) => starts[Math.floor((i * starts.length) / count)]);
  const reserved = new Set(entrances);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pose(key) {
    const [x, y] = routeCenter(key);
    // Keep the guest silhouette above nearby signs and fences. Scale to the doorway.
    const passage = layout.passages.has(key);
    return {
      transform: `translate(${x}px, ${y - (passage ? 3 : 0)}px) scale(${passage ? 0.79 : 1})`,
      zIndex: 9100 + Math.round(y / 25)
    };
  }
  for (let i = 0; i < count; i++) {
    const walker = document.createElement('span');
    walker.className = 'walker';

    walker.setAttribute('aria-hidden', 'true');
    walker.innerHTML = portrait(i % 5);
    layer.append(walker);
    function visit(at) {
      if (!walker.isConnected) return;
      reserved.delete(at);
      const route = walkToNext(layout, at, reserved);
      const end = route.at(-1);
      reserved.add(end);
      Object.assign(walker.style, pose(at));
      if (still || route.length < 2) return;
      const frames = route.map(pose);
      // Two extra beats at the destination before the next walk.
      frames.push(pose(end), pose(end));
      const walk = walker.animate(frames, {
        duration: (frames.length - 1) * (590 + 55 * (i % 5)),
        fill: 'forwards'
      });
      walk.onfinish = () => {
        walk.cancel();
        visit(end);
      };
    }
    visit(entrances[i]);
  }
}
function paintLinks(ctx, paths, visible, wide) {
  ctx.save();
  for (const bit of [1, 2]) {
    const river = new Path2D();
    for (const key in paths) {
      if (!(paths[key] & bit)) continue;
      const n = +key,
        [x, y] = routeCenter(n);
      if (!visible(x, y, 50)) continue;
      const neighborsHere = neighbors(n)
        .filter((k) => paths[k] & bit)
        .map((k) => routeCenter(k).map((p, i) => (p + (i === 0 ? x : y)) / 2));
      const track = bit === 2;
      if (!neighborsHere.length) neighborsHere.push([x - 13, y - 8], [x + 13, y + 8]);
      const pen = track ? ctx : river;
      if (track) ctx.beginPath();
      if (neighborsHere.length === 2) {
        pen.moveTo(...neighborsHere[0]);
        pen.quadraticCurveTo(x, y, ...neighborsHere[1]);
      } else
        for (const end of neighborsHere) {
          pen.moveTo(x, y);
          pen.lineTo(...end);
        }
      if (!track) continue;
      function stroke(color, width, dash = []) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        ctx.stroke();
      }
      ctx.lineCap = 'round';
      if (wide) {
        stroke('#66402c', 26);
        continue;
      }
      if (track) {
        if (paths[key] === 3) {
          stroke('#96582e', 34);
          stroke('#eeb767', 29);
        }
        ctx.lineCap = 'butt';
        stroke('#925136', 23, [4, 4]);
        stroke('#374454', 15);
        stroke('#fff8d6', 11);
        stroke('#916847', 8);
      }
    }
    if (bit === 1) {
      ctx.lineCap = 'round';
      for (const [color, width] of wide
        ? [['#2385cc', 26]]
        : [
            ['#ffe39b', 35],
            ['#289bbe', 29],
            ['#66dcef', 24],
            ['#cffffd', 2]
          ]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.setLineDash(width === 2 ? [9, 16] : []);
        ctx.stroke(river);
      }
    }
  }
  ctx.restore();
}
function makeTrain(steps) {
  const points = steps.map(routeCenter);
  const [x, y] = points[0];
  const train = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  train.dataset.train = 'yes';
  // Bound the SVG by its route so a browser cannot cull it when the first tile goes off screen.
  let left = x,
    right = x,
    top = y,
    bottom = y;
  for (const [a, b] of points) {
    left = Math.min(left, a - 44);
    right = Math.max(right, a + 44);
    top = Math.min(top, b - 44);
    bottom = Math.max(bottom, b + 44);
  }
  train.setAttribute('width', right - left);
  train.setAttribute('height', bottom - top);
  train.setAttribute('viewBox', [left - x, top - y, right - left, bottom - top].join(' '));
  train.style.cssText = `position:absolute;pointer-events:none;left:${left}px;top:${top}px;z-index:9600;overflow:visible`;
  train.innerHTML = ['#f26340', '#ffc349', '#3db6ad']
    .slice(0, Math.min(3, steps.length - 1))
    .map(
      (color, i) => `<g><g>
 <rect x="-14" y="-13" width="30" height="15" rx="4" stroke="#82472b" stroke-width="2" fill="${color}"/>
 <rect x="-13" y="-23" width="17" height="13" rx="3" fill="#ffecbd" stroke="#82472b" stroke-width="2"/>
 <rect x="-16" y="-26" width="23" height="5" rx="2" fill="${color}"/>
 <circle cx="-9" cy="1" r="4" fill="#343743"/><circle cx="10" cy="1" r="4" fill="#343743"/>
 ${i ? '' : '<path fill="#244d56" d="M7 -13V-22H5V-25H16V-22H14V-13Z"/>'}</g></g>`
    )
    .join('');
  // Use the same timeline as the walkers. SVG motion can freeze after zooming.
  const positions = points.map(([a, b]) => ({ transform: `translate(${a - x}px, ${b - y}px)` }));
  const headings = points.slice(1).map(([a, b], i) => {
    const dx = a - points[i][0],
      dy = b - points[i][1];
    // Mirror on left-going segments so the wheels always face down.
    return { transform: `rotate(${Math.atan(dy / dx)}rad) scaleX(${Math.sign(dx)})` };
  });
  headings.push(headings[0]);
  for (const [i, car] of [...train.children].entries()) {
    const timing = { duration: steps.length * 540, delay: i * 420 - 1000, iterations: Infinity };
    car.animate(positions, timing);
    car.firstElementChild.animate(headings, { ...timing, easing: 'steps(' + (points.length - 1) + ', end)' });
  }
  return train;
}
