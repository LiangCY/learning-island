// Map models use the same horizontal axes and vertical scale as the terrain.
// Front-facing illustrations are retained in the interactive close-up.
import { items } from './state.js';
import { project, mapFrame, gridFrame } from './grid.js';
import {
  art,
  colored,
  vec,
  g,
  r,
  p,
  oval,
  line,
  star,
  slab,
  polygon,
  pet,
  pine,
  palm,
  umbrella,
  tree,
  shrub,
  shop,
  carousel,
  ship,
  moving,
  cream,
  red,
  gold,
  mint,
  copper,
  navy,
  rose,
  each,
  colors
} from './art.js';

export { model };

const at = (x, y, z, body, s = 1) => g(...project(x, y, z), s, body);
const beam = (a, b, color, width) => line(`M${project(...a)}L${project(...b)}`, color, width);
const pad = (w, h, top = '#ffe393', side = '#cb9050') =>
  slab(0.045, 0.045, w - 0.09, h - 0.09, 0, 4, top, side, side);
const lawn = (w, h) => pad(w, h, '#96d567', '#65ae61');
const flag = (x, y, z) => at(x, y, z, line('M0 0V-25', copper, 2.4) + p('M0 -24L20 -18 0 -12Z', red));
const disc = (x, y, z, radius, c) => at(x, y, z, oval(0, 0, radius, radius * 0.605, c));
const water = '#4cd3e4';
const facade = (x, y, z, body, side = false) =>
  `<g transform="translate(${project(x, y, z)}) matrix(${side ? -1 : 1} ${23 / 38} 0 1 0 0)">${body}</g>`;

const cache = new Map();
function model(it) {
  const id = it.id;
  if (gridFrame(id) && !(id === 'pool' && it.up)) return colored(it);
  const key = id + (it.up ? '-up' : '');
  if (!cache.has(key)) {
    const { w, h, tab } = items[id];
    const draw = [ride, stall, garden, coaster, sea, building, waters, decoration][tab];
    const body = id === 'pool' ? slidePool() : draw(id, w, h, it.up);
    cache.set(key, vec(mapFrame(it).box, body));
  }
  return colored({ id, tone: it.tone }, cache.get(key));
}

function hip(x, y, w, h, z, rise, top = red, sun = '#ffac59', shade = '#d95639') {
  const ridge = (a, b) => [x + a, y + b, z + rise];
  const a = ridge(Math.min(w, h) * 0.48, h / 2),
    b = ridge(w - Math.min(w, h) * 0.48, h / 2);
  return (
    polygon([[x, y, z], [x + w, y, z], b, a], top) +
    polygon([[x, y, z], a, [x, y + h, z]], sun) +
    polygon([[x, y + h, z], a, b, [x + w, y + h, z]], top) +
    polygon([[x + w, y, z], b, [x + w, y + h, z]], shade) +
    beam(a, b, sun, 3)
  );
}
function stall(id, w, h) {
  const c = {
    ice: rose,
    pop: '#fa7c45',
    balloon: mint,
    donut: '#f88da9',
    pizza: red,
    juice: '#51c6b5',
    burger: gold,
    cake: '#ed83a4',
    candy: '#ae91e6'
  }[id];
  const sign =
    id === 'ice'
      ? p('M-26 0H26L0 45Z', gold, copper, 3) +
        oval(0, -8, 31, 25, rose) +
        oval(0, -31, 21, 16, cream) +
        oval(4, -46, 8, 8, red)
      : id === 'pop'
      ? p('M-38 -12H38L28 38H-28Z', red) +
        each(3, (i) => r(-23 + 19 * i, -10, 9, 45, 0, cream)) +
        each(7, (i) => oval(-29 + i * 10, -18 - (i % 2) * 10, 11, 12, i % 2 ? gold : cream))
      : id === 'balloon'
      ? each(
          3,
          (i) =>
            line(`M0 28L${i * 28 - 28} -15`, navy, 3) + oval(i * 28 - 28, -11 - (i % 2) * 21, 21, 27, colors[i])
        )
      : shop(id, true);
  const width = w - 0.32,
    depth = h - 0.32,
    z = w === 1 ? 42 : 52;
  let s = pad(w, h, '#ffdd94') + slab(0.16, 0.16, width, depth, 4, z, cream, '#ffe1ab', '#d49257');
  const front = h - 0.16;
  s += facade(0.16, front, 4, r(0, -z, width * 38, z, 1, c) + r(3, -z + 5, width * 38 - 6, z - 19, 1, '#545052'));
  s += at(w / 2, front, z * 0.7, pet(id === 'ice' ? 2 : 3, true), w === 1 ? 0.34 : 0.49);
  s += slab(0.1, front - 0.09, w - 0.2, 0.2, 19, 4, cream, '#dd945b', '#ffb83e');
  if (id === 'ice')
    s += each(2, (i) => at(0.38 + i * 1.23, front, 6, oval(0, 0, 7, 7, navy) + oval(0, 0, 4, 4, gold)));
  const stripes = w * 4 + 1;
  s += each(stripes, (i) =>
    slab(
      0.05 + (i * (w - 0.1)) / stripes,
      0.065,
      (w - 0.1) / stripes,
      0.98 * h,
      4 + z,
      6,
      i % 2 ? cream : c,
      i % 2 ? cream : c,
      '#cf6b49'
    )
  );
  s += at(w / 2, h / 2, z + 23, sign, w === 1 ? 0.28 : 0.4);
  return s;
}
function houseBlock(x, y, w, h, levels, c = '#ffeab0', shade = '#d99d60') {
  const z = levels * 24 + 5;
  let s = slab(x, y, w, h, 4, z, c, c, shade);
  for (const side of [true, false]) {
    const span = side ? h : w,
      cols = Math.max(1, Math.round(span * 1.16)),
      unit = (span * 38) / cols;
    const rows = each(levels, (j) =>
      each(cols, (i) => {
        const door = !j && !side && i === Math.floor(cols / 2);
        return g(
          (i + 0.5) * unit,
          -j * 24,
          1,
          r(-unit * 0.29, -21, unit * 0.58, door ? 21 : 17, 3, '#a75f41') +
            r(-unit * 0.24, -19, unit * 0.48, door ? 19 : 13, 2, door ? navy : side ? '#498da1' : '#72cbda') +
            line('M-4 -16v5', cream, 1.8) +
            (door ? '' : r(-unit * 0.31, -5, unit * 0.62, 3, 1, cream))
        );
      })
    );
    s += facade(x + (side ? w : 0), y + (side ? 0 : h), 4, rows, side);
  }
  return s + slab(x - 0.05, y - 0.05, w + 0.1, h + 0.1, z + 4, 5, '#fff0b9', cream, '#ffbe72');
}
function building(id, w, h, up) {
  if (id === 'resort') return resort(up);
  const inn = ['palace', 'hotel'].includes(id),
    dine = ['bistro', 'buffet', 'diner'].includes(id);
  let s = lawn(w, h);
  const x = 0.32,
    y = 0.26,
    a = w - 0.64,
    b = h * (inn ? 0.55 : 0.68),
    floors = { palace: 5, hotel: 4, castle: 3, station: 2 }[id] || 1,
    z = floors * 24 + 14;
  if (id === 'mill') {
    s +=
      slab(0.59, 0.55, 0.82, 0.9, 4, 59, cream, '#ffe4b9', '#c48557') +
      hip(0.38, 0.38, 1.24, 1.24, 63, 31) +
      at(
        1,
        1.53,
        63,
        `<g class="spin" style="--speed:9s">${each(4, (i) =>
          g(0, 0, 1, r(-4, -42, 10, 40, 2, cream, `stroke="${copper}" stroke-width="1.6"`), i * 90)
        )}</g>` + oval(0, 0, 7, 7, red)
      );
  } else if (id === 'tent') {
    s +=
      polygon(
        [
          [0.13, h - 0.2, 5],
          [w / 2, 0.24, 88],
          [w / 2, h - 0.2, 88]
        ],
        gold
      ) +
      polygon(
        [
          [w - 0.13, h - 0.2, 5],
          [w - 0.13, 0.24, 5],
          [w / 2, 0.24, 88],
          [w / 2, h - 0.2, 88]
        ],
        red
      ) +
      polygon(
        [
          [0.13, h - 0.2, 5],
          [w - 0.13, h - 0.2, 5],
          [w / 2, h - 0.2, 88]
        ],
        gold
      ) +
      polygon(
        [
          [0.88, h - 0.2, 5],
          [w - 0.88, h - 0.2, 5],
          [w / 2, h - 0.2, 59]
        ],
        navy
      ) +
      at(w / 2, h - 0.1, 19, pet(1, true), 0.5) +
      flag(w / 2, 0.45, 87);
  } else if (id === 'theatre') {
    s +=
      slab(0.1, 0.1, w - 0.2, h - 0.2, 4, 12, '#fbd99b', '#b35b41', copper) +
      slab(0.2, 0.15, w - 0.4, 0.28, 16, 75, red, '#393670', copper);
    s += each(
      3,
      (i) => at(0.9 + i * 1.1, 1.16, 38, pet(i, true), 0.83) + at(0.9 + i * 1.1, 0.45, 70, star(0, 0, 0.68, cream))
    );
    s += each(2, (i) => slab(0.32, 1.95 + i * 0.49, w - 0.64, 0.26, 16, 9, gold, red, copper));
  } else if (id === 'diner') {
    s +=
      slab(0.08, 0.29, w - 0.16, 1.28, 14, 47, red, red, copper) +
      each(
        4,
        (i) =>
          facade(0.25 + i * 0.92, 1.57, 31, r(0, -23, 27, 24, 4, navy)) +
          at(0.6 + i * 0.92, 1.57, 41, pet(i, true), 0.39) +
          at(0.6 + i * 0.92, 1.57, 12, oval(0, 0, 8, 9, navy) + oval(0, 0, 4, 4, gold))
      ) +
      slab(0.04, 0.2, w - 0.08, 1.5, 61, 6, mint, navy, '#285b60');
  } else {
    s += houseBlock(x, y, a, b, floors, id === 'cabin' ? '#eab274' : '#ffe8ae');
    if (id === 'observatory' || id === 'house') {
      const size = w * 15;
      s += at(
        w / 2,
        h * 0.43,
        z,
        p(
          `M${-size} 0A${size} ${size} 0 0 1 ${size} 0Q0 ${size * 0.55} ${-size} 0`,
          id === 'house' ? red : '#7771b4'
        ) +
          (id === 'house'
            ? each(4, (i) => oval(i * 13 - 20, -11 - (i % 2) * 9, 4, 4, cream))
            : g(6, -18, 1, r(0, -8, 53, 16, 3, navy) + r(48, -12, 8, 24, 2, gold), -32))
      );
    } else
      s += hip(
        0.15,
        0.1,
        w - 0.3,
        b + 0.36,
        z,
        id === 'castle' ? 44 : inn ? 36 : 26,
        id === 'palace' ? '#8678cc' : id === 'buffet' ? mint : red,
        gold,
        id === 'buffet' ? navy : '#bb503c'
      );
    if (inn) {
      if (id === 'palace')
        for (const u of [0.32, w - 1.56])
          s += houseBlock(u, h * 0.42, 1.28, 1.65, 5) + hip(u - 0.1, h * 0.42 - 0.1, 1.48, 1.85, 134, 59);
      s += slab(w * 0.33, b + 0.28, w * 0.34, 0.49, 28, 6, red, '#c45546', '#b04134');
      s +=
        slab(w * 0.28, h * 0.73, w * 0.44, h * 0.22, 4, 3, cream, cream, '#cf9c58') +
        slab(w * 0.3, h * 0.75, w * 0.4, h * 0.18, 7, 1, water, navy, navy);
      s += each(2, (i) => palm(...project(0.72 + i * (w - 1.44), h - 0.55, 4), w * 0.077));
    } else if (id === 'castle') {
      for (const [u, v, l] of [
        [w * 0.42, 0.2, 141],
        [0.23, h * 0.6, 92],
        [w - 1.14, h * 0.6, 92]
      ])
        s +=
          slab(u, v, 0.9, 0.9, 4, l, cream, '#ffecb8', '#f8a755') +
          hip(u - 0.14, v - 0.14, 1.18, 1.18, l + 4, 52) +
          flag(u + 0.46, v + 0.46, l + 56);
    } else if (dine) {
      s += each(9, (i) =>
        slab(
          0.12 + (i * (w - 0.24)) / 9,
          b + 0.1,
          (w - 0.24) / 9,
          0.63,
          34,
          5,
          i % 2 ? cream : red,
          i % 2 ? cream : red,
          copper
        )
      );
      s += at(
        w / 2,
        h / 2,
        76,
        oval(0, 0, 17, 17, cream, `stroke="${copper}" stroke-width="2"`) +
          line('M-7 -9V-1H-1V-9M-4 -8V9M5 9V-8Q11 -7 6 1', copper, 2.4)
      );
      s += at(0.33, h - 0.25, 6, umbrella, 0.34);
    } else if (id === 'station')
      s += at(
        w / 2,
        y + b,
        z + 4,
        oval(0, 0, 14, 14, cream, `stroke="${copper}" stroke-width="2"`) + line('M0 -10V0L6 4', navy, 2.3)
      );
  }
  return s + shrub(...project(w - 0.26, h - 0.32, 5), Math.min(0.56, w * 0.105), 1);
}
function ride(id, w, h, up) {
  const a = w / 2,
    b = h / 2,
    center = (z, content, s) => at(a, b, z, content, s);
  if (id === 'train' || id === 'track') return coaster(id, w, h);
  let s = pad(w, h);
  if (id === 'wheel') return (up ? pad(w, h, '#bca8fa', '#8054a6') : s) + ferris(up);
  if (id === 'ship') {
    for (const v of [b - 0.47, b + 0.47])
      for (const u of [0.46, w - 0.46]) {
        s +=
          slab(u - 0.16, v - 0.16, 0.32, 0.32, 4, 8, cream, copper, gold) + beam([u, v, 9], [a, v, 119], navy, 9);
      }
    return s + center(9, `<g transform="matrix(.88 .42 0 1 0 0) translate(-180 -275)">${ship(false)}</g>`, 0.51);
  }
  if (id === 'tower') {
    const ink = art(id)
      .replace(/^<svg[^>]+>/, '')
      .slice(0, -6);
    const shaft = (u, v, second) =>
      at(
        u,
        v,
        10,
        `<g transform="translate(-180 -277)">${
          second
            ? ink
                .replaceAll('#ffbe37', '#74eaf5')
                .replaceAll('#fb8843', '#cb67c1')
                .replace('class="tower-drop"', 'class="tower-drop" style="animation-delay:-2.6s"')
            : ink
        }</g>`,
        0.525
      );
    if (!up) return s + slab(0.52, 0.52, 0.96, 0.96, 4, 9, cream, copper, red) + shaft(1, 1, false);
    return (
      s +
      slab(0.12, 0.12, 1.76, 1.76, 4, 8, '#9be0e6', navy, '#5279ad') +
      shaft(0.43, 1.54, false) +
      shaft(1.54, 0.43, true) +
      center(
        309,
        r(-55, -7, 110, 15, 6, '#754ab2') +
          each(7, (i) => star(-44 + i * 15, 0, 0.42, cream)) +
          star(0, -11, 1.3, gold)
      )
    );
  }
  if (id === 'carousel' && up) return royalCarousel();
  if (id === 'rocket' || id === 'air') {
    const ink = art(id)
      .replace(/^<svg[^>]+>/, '')
      .slice(0, -6);
    return (
      s +
      disc(a, b, 6, 65, '#f5994d') +
      disc(a, b, 10, 59, cream) +
      center(15, `<g transform="translate(-180 -254)">${ink}</g>`, 0.55)
    );
  }
  const rad = w * 24;
  s += disc(a, b, 6, rad, copper) + disc(a, b, 12, rad, gold) + disc(a, b, 15, rad - 4, cream);
  if (id === 'circus') {
    const side = each(16, (i) => {
      const x = rad * Math.cos((i * Math.PI) / 16),
        end = rad * Math.cos(((i + 1) * Math.PI) / 16),
        dy = rad * 0.605;
      const y = dy * Math.sin((i * Math.PI) / 16),
        bottom = dy * Math.sin(((i + 1) * Math.PI) / 16);
      return (
        p(`M${x} ${y}L${end} ${bottom}v-67L${x} ${y - 67}Z`, i % 2 ? cream : red) +
        p(`M${x} ${y - 67}L${end} ${bottom - 67} 0 -153Z`, i % 2 ? red : cream)
      );
    });
    return (
      s + center(12, side + p('M-21 56V19A21 21 0 0 1 21 19V56Z', navy) + star(0, -16, 1.2)) + flag(a, b, 165)
    );
  }
  if (id === 'trampoline')
    return (
      s +
      disc(a, b, 19, rad - 8, mint) +
      disc(a, b, 22, rad - 16, navy) +
      each(3, (i) =>
        at(
          0.72 + 0.77 * i,
          0.85 + (i % 2) * 0.46,
          46,
          `<g class="bob" style="animation-delay:-${i * 0.65}s">${pet(i, true)}</g>`,
          0.66
        )
      )
    );
  if (id === 'cups') {
    s += center(26, oval(0, -19, 15, 24, red) + star(0, -19, 0.65, cream) + oval(0, -41, 13, 6, gold));
    return (
      s +
      each(3, (i) =>
        at(
          0.49 + 0.52 * i,
          i === 1 ? 1.48 : 0.74,
          31,
          `<g class="tilt" style="animation-delay:-${i * 0.5}s">${
            oval(20, 0, 7, 7, cream) +
            g(0, -14, 0.56, pet(i, true)) +
            p('M-22 -7H22Q21 15 0 15Q-21 15 -22 -7Z', colors[i], copper, 2) +
            star(0, 3, 0.5, cream)
          }</g>`,
          0.79
        )
      )
    );
  }
  const fly = id === 'fly',
    height = fly ? 110 : 87;
  s += center(12, r(-8, -height, 16, height, 5, gold) + r(-4, -height, 4, height, 2, cream));
  const horse = carousel(true);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * rad * 0.62,
      y = i === 1 ? rad * 0.35 : 0;
    s += center(
      45,
      g(
        x,
        y,
        1,
        line(`M0 ${34 - height}V18`, copper, 4) +
          line(`M0 ${34 - height}V18`, cream, 2) +
          `<g class="${fly ? 'fly' : 'bob'}" style="animation-delay:-${i * 0.7}s">${
            g(0, -8, 0.49, pet(i, true)) + (fly ? r(-15, -3, 30, 14, 5, colors[i]) : g(0, 3, 0.45, horse))
          }</g>`
      )
    );
  }
  return (
    s +
    center(
      height,
      each(10, (i) => {
        const pt = (j) => [Math.cos((j * Math.PI) / 10) * rad, Math.sin((j * Math.PI) / 10) * rad * 0.4].join(' ');
        return p(`M0 -43L${pt(i)}L${pt(i + 1)}Z`, i % 2 ? cream : fly ? mint : red, copper, 0.65);
      }) +
        each(11, (i) =>
          oval(rad * Math.cos((i * Math.PI) / 10), rad * 0.4 * Math.sin((i * Math.PI) / 10), 3.5, 3.5, gold)
        )
    ) +
    flag(a, b, height + 42)
  );
}

function coaster(id, w, h) {
  const mini = id === 'train' || id === 'track',
    volcano = id === 'volcano',
    looped = ['loop', 'dragon', 'aurora'].includes(id);
  const c = {
    forest: '#299c8c',
    dive: red,
    loop: '#845dcb',
    dragon: mint,
    volcano: '#f04e36',
    aurora: '#8357c3',
    train: '#9a5a34',
    track: '#656379'
  }[id];
  const height = { forest: 80, dive: 146, loop: 134, dragon: 174, volcano: 220, aurora: 265 }[id] || 10;
  const stops = [
    [0.08, 0.24, 0.16],
    [0.2, 0.1, 1],
    [0.5, 0.09, 0.32],
    [0.77, 0.12, 0.78],
    [0.92, 0.26, 0.42],
    [0.91, 0.63, 0.2],
    [0.8, 0.89, 0.43],
    [0.47, 0.92, 0.12],
    [0.16, 0.89, 0.26],
    [0.08, 0.62, 0.13]
  ];
  const knots = stops.map(([u, v, k]) => [u * w, v * h, mini ? 10 : k * height + 10]);
  if (looped) {
    const loop = (u, v, R) =>
      Array.from({ length: 13 }, (_, i) => {
        const t = (i * Math.PI) / 6;
        return [u - (Math.sin(t) * R) / 48 - (i - 6) * 0.055, v - (i - 6) * 0.036, 22 + (1 - Math.cos(t)) * R];
      });
    knots.splice(7, 1, ...loop(w * 0.54, h * 0.78, height * 0.42));
    if (id !== 'loop') knots.splice(2, 1, ...loop(w * 0.46, h * 0.29, height * 0.36).reverse());
  }
  const points = knots.map((q) => project(...q));
  const pt = (i) => points[(i + points.length) % points.length];
  // Closed cubic spline through the track knots, retaining their elevations.
  const control = (a, b, c) => pt(a).map((v, i) => v + (pt(b)[i] - pt(c)[i]) / 6);
  const d =
    'M' +
    pt(0) +
    each(points.length, (i) => `C${control(i, i + 1, i - 1)} ${control(i + 1, i, i + 2)} ${pt(i + 1)}`) +
    'Z';
  let s =
    lawn(w, h) + each(3, (i) => tree(...project((0.24 + i * 0.21) * w, h * 0.52, 4), 0.43 + w * 0.022, i % 3));
  if (volcano)
    s += at(
      w * 0.5,
      h * 0.56,
      4,
      p('M-170 0L-40 -209H40L163 0Z', '#824536') +
        p('M-170 0L-40 -209H16L45 0Z', '#b66640') +
        p('M-88 -130L-40 -209H40L81 -142L20 -183L0 -122L-18 -174Z', red)
    );
  if (!mini)
    for (const [i, [x, y, z]] of knots.entries()) {
      if (z < 20 || (i > 4 && looped && z > 65 && i % 3)) continue;
      s +=
        slab(x - 0.13, y - 0.13, 0.26, 0.26, 4, 7, cream, copper, copper) +
        beam([x, y, 9], [x, y, z], navy, 5) +
        beam([x, y, z * 0.56], [x + 0.32, y, 6], navy, 3);
    }
  s +=
    line(d, navy, mini ? 16 : 11) +
    line(d, c, mini ? 12 : 8) +
    `<path d="${d}" fill="none" stroke="${cream}" stroke-dasharray="2 6" stroke-width="3"/>`;
  const duration = mini ? 8 : 8 + w;
  return (
    s +
    each(mini ? 3 : 5, (i) =>
      moving(
        d,
        duration,
        g(
          0,
          0,
          mini ? 0.77 : 0.82,
          g(0, -19, 0.46, pet(i % 5, true)) +
            r(-14, -14, 28, 13, 3, colors[i], `stroke="${copper}" stroke-width="2"`) +
            oval(-8, 0, 3, 3, navy) +
            oval(8, 0, 3, 3, navy)
        ),
        i * (mini ? 0.44 : 0.27)
      )
    )
  );
}
function flower(x, y, z, i) {
  return at(
    x,
    y,
    z,
    each(5, (j) => g(0, 0, 1, oval(0, -4, 3.3, 4, colors[i % 6]), j * 72)) + oval(0, 0, 3, 3, cream)
  );
}
function garden(id, w, h) {
  let s = lawn(w, h);
  const center = (z, b, n = 1) => at(w / 2, h / 2, z, b, n);
  switch (id) {
    case 'trees':
      return (
        s +
        tree(...project(0.5, 0.42, 6), 0.57, 3) +
        tree(...project(0.59, 1.39, 6), 0.5, 1) +
        shrub(...project(0.27, 1.6, 4), 0.3, 2)
      );
    case 'sakura':
      return (
        s +
        tree(...project(0.5, 0.5, 6), 0.61, 3)
          .replaceAll('#f68c67', '#ff94b6')
          .replaceAll('#ffbd78', '#ffd6e0')
          .replaceAll('#ce6d57', '#dc6586') +
        each(5, (i) => center(48 + i * 4, oval(((i % 3) - 1) * 11, 0, 2, 2, cream)))
      );
    case 'palm':
      return s + palm(...project(0.44, 0.56, 6), 0.42);
    case 'pine':
      return s + each(3, (i) => pine(...project(0.49 + i * 0.5, 0.44 + (i % 2), 4), i === 1 ? 0.53 : 0.65));
    case 'bench':
      return (
        s +
        tree(...project(0.27, 0.34, 6), 0.48, 1) +
        slab(0.63, 0.21, 1.2, 0.14, 8, 23, gold, '#cb7242', copper) +
        slab(0.63, 0.29, 1.2, 0.46, 8, 6, gold, copper, copper) +
        at(1.27, 0.47, 25, pet(4, true), 0.47)
      );
    case 'arch':
      return (
        s +
        facade(
          0.18,
          0.45,
          4,
          line('M0 0V-38A31 31 0 0 1 62 -38V0', '#26844c', 8) +
            each(11, (i) =>
              g(
                31,
                -38,
                1,
                g(0, -31, 1, oval(0, 0, 6, 5, i % 2 ? rose : cream) + oval(0, 0, 2, 2, gold)),
                i * 18 - 90
              )
            )
        )
      );
    case 'mushroom':
      return (
        s +
        each(3, (i) =>
          at(
            0.24 + i * 0.24,
            i === 1 ? 0.67 : 0.28,
            4,
            r(-3, -18, 6, 18, 2, cream) + p('M-11 -10Q0 -34 11 -10Z', red) + oval(0, -16, 2, 2, cream)
          )
        )
      );
  }
  const n = w === 1 ? 2 : 4;
  return (
    s +
    each(n * n, (i) => {
      const x = (((i % n) + 0.5) * w) / n,
        y = ((Math.floor(i / n) + 0.5) * h) / n,
        z = id === 'sunflower' ? 31 : id === 'tulip' ? 21 : 12;
      return (
        beam([x, y, 4], [x, y, z], '#47954b', 2.5) +
        (id === 'tulip'
          ? at(x, y, z, p('M-6 -6L-2 -2 0 -7 3 -2 6 -6Q6 10 0 7Q-6 10 -6 -6Z', colors[i % 6]))
          : flower(x, y, z, id === 'sunflower' ? 1 : i))
      );
    })
  );
}
function decoration(id, w, h) {
  const s = lawn(w, h);
  switch (id) {
    case 'flags':
      return (
        s +
        facade(
          0.18,
          0.5,
          4,
          line('M0 0V-64M100 0V-64', copper, 4) +
            each(2, (i) =>
              g(
                0,
                i * 17 - 60,
                1,
                line('M0 0Q50 25 100 0', copper, 1.6) +
                  each(7, (j) => p(`M${j * 14} ${12 - (j - 3) ** 2 * 1.17}l6 11 7 -11Z`, colors[(j + i) % 6]))
              )
            )
        )
      );
    case 'picnic':
      return (
        s +
        each(2, (i) => slab(0.2, 0.05 + 0.74 * i, 1.6, 0.16, 6, 5, gold, copper, copper)) +
        slab(0.15, 0.29, 1.7, 0.42, 15, 6, red, copper, copper) +
        at(0.81, 0.36, 35, pet(2, true), 0.48)
      );
    case 'lamp':
      return (
        s +
        slab(0.32, 0.32, 0.36, 0.36, 4, 7, navy, copper, copper) +
        beam([0.5, 0.5, 9], [0.5, 0.5, 54], navy, 5) +
        slab(0.24, 0.24, 0.52, 0.52, 48, 18, cream, gold, '#e39339') +
        hip(0.15, 0.15, 0.7, 0.7, 66, 14)
      );
    case 'sign':
      return (
        s +
        beam([0.5, 0.5, 6], [0.5, 0.5, 55], copper, 5) +
        facade(
          0.05,
          0.5,
          51,
          p('M0 -6H29L38 0 29 7H0Z', gold, copper, 1.5) +
            p('M0 17L9 10H35V24H9Z', red, copper, 1.5) +
            star(20, 0, 0.35, cream)
        )
      );
    case 'statue':
      return (
        s +
        slab(0.22, 0.22, 0.56, 0.56, 4, 17, cream, '#ffc673', copper) +
        at(0.5, 0.5, 43, star(0, 0, 1.81, '#d28726') + star(0, -4, 1.7, gold) + star(0, -4, 0.76, cream))
      );
    default:
      return s + at(0.5, 0.5, 7, umbrella, 0.4);
  }
}
function sea(id, w, h) {
  let s = pad(w, h, '#4ed7e4', '#24a7c1');
  const a = w / 2,
    b = h / 2;
  s += each(8, (i) =>
    at((0.16 + (i % 4) * 0.22) * w, (i < 4 ? 0.2 : 0.77) * h, 5, line('M-6 0q3 3 6 0t6 0', '#bbfcff', 1.5))
  );
  if (id === 'lighthouse') {
    return (
      s +
      slab(0.51, 0.51, 0.98, 0.98, 4, 67, cream, cream, '#f0a566') +
      slab(0.49, 0.49, 1.02, 1.02, 30, 17, red, red, copper) +
      slab(0.33, 0.33, 1.34, 1.34, 71, 6, navy, navy, copper) +
      slab(0.6, 0.6, 0.8, 0.8, 77, 23, cream, gold, '#f7934b') +
      hip(0.4, 0.4, 1.2, 1.2, 100, 28) +
      flag(1, 1, 128)
    );
  }
  if (id === 'slide') {
    const route = 'M-33 -154C81 -178 96 -110 0 -106S-80 -54 12 -54S95 8 -20 3';
    return (
      s +
      at(
        a,
        b,
        12,
        line('M-33 0V-154M33 8V-112', navy, 6) +
          each(10, (i) => line(`M-51 ${i * -14}h18`, copper, 3)) +
          line('M-51 0V-145', navy, 4) +
          line(route, red, 17) +
          line(route, gold, 12) +
          moving(route, 5, g(0, -8, 0.45, pet(1, true)))
      )
    );
  }
  if (id === 'whale')
    return (
      s +
      at(
        a,
        b,
        27,
        p('M-68 0Q-80 -52 -94 -48Q-82 -28 -69 -21Q-86 -93 20 -57Q86 -45 77 -6Q52 26 -68 0', '#4397c2', navy, 2) +
          oval(26, 3, 41, 9, cream) +
          oval(57, -22, 5, 5, navy) +
          g(0, -68, 0.7, pet(2, true))
      ) +
      slab(0.05, h - 0.54, w - 0.1, 0.48, 4, 6, gold, copper, copper)
    );
  if (id === 'surf')
    return (
      s +
      at(
        a,
        b,
        22,
        p('M-100 6Q-39 -171 66 -100Q-24 -104 81 3Z', '#299ee3', cream, 6) +
          oval(12, 3, 44, 8, gold) +
          g(12, -21, 0.91, pet(2, true))
      )
    );
  s += slab(0.14, h - 0.45, w - 0.28, 0.36, 4, 8, '#f8c186', copper, '#a35a42');
  return (
    s +
    each(2, (i) =>
      at(
        (i + 0.5) * a,
        b - 0.31,
        12,
        id === 'duck'
          ? oval(0, 0, 23, 10, gold) +
              g(4, -13, 0.45, pet(i ? 2 : 0, true)) +
              oval(-18, -10, 10, 10, gold) +
              oval(-26, -8, 6, 3, red) +
              oval(-19, -12, 1.7, 2, navy)
          : p('M-34 -7H32L20 9H-20Z', red, copper, 2) +
              line('M0 -7V-75', navy, 3) +
              p('M-4 -72L-32 -14H-4Z', cream) +
              p('M4 -62L27 -14H4Z', gold)
      )
    )
  );
}
function waters(id, w, h) {
  const a = w / 2,
    b = h / 2;
  let s =
    lawn(w, h) +
    slab(0.17, 0.17, w - 0.34, h - 0.34, 4, 5, cream, '#6bb3bd', navy) +
    slab(0.28, 0.28, w - 0.56, h - 0.56, 9, 1, water, water, water);
  switch (id) {
    case 'fountain':
      return (
        s +
        disc(a, b, 13, 27, navy) +
        disc(a, b, 16, 25, cream) +
        beam([a, b, 12], [a, b, 66], cream, 8) +
        at(
          a,
          b,
          60,
          each(4, (i) => line(`M0 0Q${(i - 1.5) * 17} -42 ${(i - 1.5) * 21} 39`, '#63cfff', 3)) +
            star(0, -5, 0.9, gold)
        )
      );
    case 'lotus':
      return (
        s +
        each(
          6,
          (i) =>
            disc(0.66 + (i % 3) * 0.78, 0.62 + Math.floor(i / 3) * 0.72, 11, 12, '#4cac6b') +
            flower(0.66 + (i % 3) * 0.78, 0.62 + Math.floor(i / 3) * 0.72, 14, 5)
        )
      );
    case 'falls':
      return (
        s +
        each(4, (i) =>
          slab(0.36 + i * 0.56, 0.17, 0.6, 0.82, 7, 66 + (i % 2) * 15, '#b0b598', '#849587', '#69887e')
        ) +
        polygon(
          [
            [0.76, 0.96, 72],
            [2.18, 0.96, 72],
            [2.18, 1.34, 10],
            [0.76, 1.34, 10]
          ],
          '#99f4ff',
          cream,
          2
        ) +
        each(5, (i) => disc(0.87 + i * 0.28, 1.39, 12, 8, cream))
      );
    case 'onsen':
      return (
        s +
        each(9, (i) => disc(a + Math.cos(i * 0.698) * 1.22, b + Math.sin(i * 0.698) * 0.78, 13, 12, '#938776')) +
        at(
          a,
          b,
          17,
          each(3, (i) => line(`M${i * 19 - 17} 0q8 -11 0 -26t0 -25`, cream, 4))
        )
      );
    default: {
      const route = [
        project(0.65, 0.65, 15),
        project(w - 0.65, 0.65, 15),
        project(w - 0.65, h - 0.65, 15),
        project(0.65, h - 0.65, 15)
      ];
      return (
        s +
        slab(1.22, 1.24, w - 2.44, h - 2.48, 10, 5, '#a3db70', cream, gold) +
        palm(...project(a, b, 15), 0.61) +
        moving('M' + route.join('L') + 'Z', 12, oval(0, 0, 20, 8, gold) + g(0, -10, 0.54, pet(0, true)))
      );
    }
  }
}
// Rotate the spokes in their vertical plane. Each gondola follows an ellipse
// in screen space so the riders remain upright as they travel around the hub.
function ferris(up) {
  const z = up ? 131 : 112,
    n = up ? 12 : 9,
    R = up ? 90 : 76,
    c = up ? '#7853bd' : red;
  const hub = (body) => at(1.5, 1.5, z, body);
  const plane = (body) => `<g transform="matrix(.85 .515 0 1 0 0)">${body}</g>`;
  const rim = (radius, stroke, size) =>
    oval(0, 0, radius, radius, 'none', `stroke="${stroke}" stroke-width="${size}"`);
  // Give every cabin a real position even before SVG animations start.
  // Counter-rotate the car and undo the wheel's projection so riders stay upright.
  const cabins = each(n, (i) => {
    const angle = (i * 2 * Math.PI) / n;
    const car =
      line('M0 -3V4', navy, 2) +
      r(-12, 3, 24, 20, 6, cream, `stroke="${navy}" stroke-width="1.5"`) +
      g(0, 13, 0.31, pet(i % 5, true)) +
      r(-14, 1, 28, 5, 2, colors[i % 6]) +
      r(-13, 15, 26, 9, 4, colors[i % 6]) +
      star(0, 19, 0.32, cream);
    return g(
      R * Math.sin(angle),
      -R * Math.cos(angle),
      1,
      `<g class="back cabin"><g transform="matrix(${1 / 0.85} ${-0.515 / 0.85} 0 1 0 0)">${car}</g></g>`
    );
  });
  const legs = (v, tint) =>
    [0.53, 2.47]
      .map(
        (u) =>
          slab(u - 0.16, v - 0.16, 0.32, 0.32, 4, 8, cream, copper, gold) +
          beam([u, v, 10], [1.5, v, z], navy, 12) +
          beam([u, v, 10], [1.5, v, z], tint, 7)
      )
      .join('');
  return (
    legs(1.13, up ? '#c160d0' : '#40988b') +
    at(1.5, 1.25, z, plane(rim(R, navy, 6))) +
    hub(
      plane(
        rim(R, c, 8) +
          rim(R, cream, 2) +
          rim(R * 0.7, up ? mint : gold, 4) +
          `<g class="spin" style="--speed:36s">${each(n, (i) =>
            g(
              0,
              0,
              1,
              line(`M0 0V${-R}M0 ${-R}L${R * 0.42} ${-R * 0.55}`, up ? '#8357c7' : '#dc8842', 2.4) +
                star(0, -R * 0.68, 0.48, cream),
              (i * 360) / n
            )
          )}</g>` +
          (up
            ? rim(R * 0.44, '#ff69a2', 8) +
              each(12, (i) => g(0, 0, 1, star(0, -R * 0.7, 0.67, i % 2 ? gold : cream), i * 30)) +
              each(32, (i) => g(0, 0, 1, oval(0, -R * 0.44, 2, 2, cream), i * 11.25))
            : '')
      )
    ) +
    legs(1.82, up ? '#a88bf9' : mint) +
    at(
      1.5,
      1.82,
      z,
      up
        ? oval(0, 0, 33, 33, '#56328c') +
            p('M12 -25A27 27 0 1 0 25 10A23 23 0 0 1 12 -25Z', gold) +
            star(5, -6, 1.14, cream)
        : oval(0, 0, 15, 15, c) + star(0, 0, 0.92, cream)
    ) +
    hub(plane(`<g class="spin" style="--speed:36s">${cabins}</g>`))
  );
}
function royalCarousel() {
  let s = pad(2, 2, '#d2bcfe') + beam([1, 1, 8], [1, 1, 133], gold, 18);
  for (const h of [13, 66]) {
    s += disc(1, 1, h, 50, '#62419a') + disc(1, 1, h + 6, 50, gold) + disc(1, 1, h + 8, 46, cream);
    s += each(3, (i) =>
      at(
        1,
        1,
        h + 19,
        g(
          (i - 1) * 31,
          16 - Math.abs(i - 1) * 14,
          1,
          line('M0 -42V9', copper, 4) +
            line('M0 -42V9', gold, 2) +
            `<g class="bob" style="animation-delay:-${i * 0.65 + h}s">${
              g(0, -6, 0.36, pet((i + h) % 5, true)) + g(0, 6, 0.38, carousel(true))
            }</g>`
        )
      )
    );
  }
  return (
    s +
    at(
      1,
      1,
      126,
      each(10, (i) =>
        p(`M0 -39L${i * 10 - 50} 0Q${i * 10 - 45} 11 ${i * 10 - 40} 0Z`, i % 2 ? '#7057b8' : '#4cbed1', gold, 1.6)
      ) +
        line('M-50 0H50', gold, 6) +
        each(7, (i) => star(i * 14 - 42, 0, 0.4, cream)) +
        p('M-14 -40L-19 -57 -7 -50 0 -64 7 -50 19 -57 14 -40Z', gold, copper, 1.6)
    )
  );
}
function slidePool() {
  const body = art('pool')
    .replace(/^<svg[^>]+>/, '')
    .slice(0, -6);
  const d = 'M-32 -97C60 -117 69 -67 0 -62S-57 -24 7 -22Q37 -22 26 4';
  return (
    body +
    at(
      2.37,
      0.82,
      11,
      line('M-32 -97V0M-8 -82V-8M29 -72V-16', navy, 5) +
        line(d, '#d14d39', 17) +
        line(d, gold, 13) +
        line(d, '#90efff', 7) +
        moving(d, 4.6, g(0, -8, 0.38, pet(1, true)))
    )
  );
}

function resort(up) {
  let s = lawn(9, 6) + slab(0.24, 0.15, 8.52, 4.1, 4, 3, '#ffe3bc', '#dd956b', '#bc7440');
  const block = (x, y, w, h, levels) => {
    const z = 14 + levels * 24;
    return (
      houseBlock(x, y, w, h, levels, '#fff0c7', '#f0b069') +
      slab(x - 0.09, y - 0.09, w + 0.18, h + 0.18, z, 8, mint, navy, '#248084') +
      slab(x + 0.1, y + 0.1, w - 0.2, h - 0.2, z + 8, 3, '#baf1ed', '#70c4be', '#35857e')
    );
  };
  // At level two the wings rise above the lobby, leaving open sky beneath the bridge.
  s += block(0.43, 0.29, 8.14, 2.33, 4);
  const n = up ? 5 : 7,
    z = 14 + 24 * n;
  const lobby =
    block(2.78, 0.43, 3.44, 2.99, n) +
    facade(2.69, 3.51, z, r(0, -18, 138, 22, 3, navy) + each(5, (i) => star(17 + i * 26, -7, 0.65, gold)));
  if (up) {
    const wing = (x) =>
      block(x, 0.48, 1.7, 3.37, 10) +
      slab(x + 0.04, 0.6, 1.62, 3.12, 265, 6, '#8ed868', cream, '#49a355') +
      palm(...project(x + 0.76, 1.5, 271), 0.46) +
      at(x + 0.75, 3, 271, umbrella, 0.32);
    s +=
      wing(0.44) +
      lobby +
      slab(2.95, 0.67, 3.04, 2.45, z + 11, 6, '#88ce69', cream, '#559165') +
      slab(3.25, 1.12, 2.45, 1.54, z + 17, 4, cream, navy, mint) +
      slab(3.35, 1.22, 2.25, 1.34, z + 21, 1, water, water, water);
    s +=
      slab(2.12, 1.54, 4.76, 1.22, 222, 8, gold, navy, navy) +
      slab(2.12, 1.54, 4.76, 1.22, 230, 29, mint, '#42b5ce', navy) +
      each(10, (i) => beam([2.22 + i * 0.5, 2.76, 230], [2.22 + i * 0.5, 2.76, 259], cream, 4)) +
      slab(2.09, 1.43, 4.82, 1.44, 259, 8, '#95db63', gold, navy) +
      each(4, (i) => shrub(...project(2.56 + i * 1.24, 2.13, 267), 0.44, i % 2)) +
      flag(4.74, 2.12, 267) +
      wing(6.86);
  } else
    s +=
      block(0.44, 0.48, 1.7, 3.37, 4) +
      block(6.86, 0.48, 1.7, 3.37, 4) +
      lobby +
      slab(3.31, 1.02, 2.33, 1.64, z + 11, 10, '#e2fcf7', mint, '#4a9f96');
  s +=
    slab(3.28, 3.4, 2.44, 0.66, 29, 7, red, '#b84738', copper) +
    each(2, (i) => beam([3.37 + i * 2.24, 3.97, 6], [3.37 + i * 2.24, 3.97, 29], cream, 5));
  s +=
    slab(2.33, 4.36, 4.34, 1.42, 4, 5, cream, '#f9bc6a', copper) +
    slab(2.49, 4.5, 4.02, 1.14, 9, 2, water, mint, mint) +
    each(5, (i) => at(2.95 + i * 0.71, 5.09, 11, line('M-7 0q4 4 8 0t8 0', cream, 2)));
  for (const x of [1.12, 7.87]) {
    s +=
      shrub(...project(x, 5.52, 5), 0.5, 0) +
      palm(...project(x, 4.93, 5), 0.63) +
      at(x + 0.53, 5.42, 7, umbrella, 0.32);
  }
  return s;
}
