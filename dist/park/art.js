import { project, sprites } from './grid.js';
import { category, items } from './state.js';
// Artwork lives in a 1200 × 840 park. Each ride uses its own 360 × 320 stage.
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const vec = (box, content) =>
  `<svg viewBox="${box}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
const g = (x, y, s, items, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${items}</g>`;
const oval = (x, y, w, h, c, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}" ${more}/>`;
const r = (x, y, w, h, b, c, more = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${b}" fill="${c}" ${more}/>`;
const p = (d, c, stroke = 'none', w = 0) =>
  `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line = (d, c, w) => p(d, 'none', c, w);
const star = (x, y, s, c = '#ffdf54') =>
  g(x, y, s, p('M0 -12L4 -5 12 -4 6 2 8 11 0 7 -8 11 -6 2 -12 -4 -4 -5Z', c, c, 2));
const colors = ['#f86354', '#ffc139', '#3cb8ae', '#6994da', '#fc8e64', '#e76e96'];
const seal = (c) => `stroke="${c}" stroke-width="3"`;
const icons = {
  tent:
    p('M6 24H42V43H6Z', '#f49444') +
    r(12, 22, 24, 21, 1, '#ffeec2') +
    p('M24 24L15 43H33Z', '#235965') +
    line('M24 13V2', '#956240', 2) +
    p('M24 2L38 5 24 9Z', '#eb5340') +
    p('M24 9Q15 19 2 22Q4 30 12 26Q18 32 24 26Q31 32 36 26Q44 30 46 22Q34 19 24 9', '#ef5942') +
    p('M24 9L11 24Q18 32 24 26L24 9 36 26Q44 30 46 22Q34 19 24 9', '#ffcf54') +
    star(24, 22, 0.55, '#fffce5'),
  coin:
    oval(24, 25, 21, 21, '#d78528') +
    oval(24, 22, 21, 21, '#ffde67') +
    oval(24, 22, 16, 16, '#ffb536', seal('#ed9726')) +
    star(24, 21, 1, '#fff5aa') +
    line('M9 14Q12 8 19 6', '#fff8c7', 3),
  album: g(
    23,
    24,
    1,
    r(-17, -19, 34, 38, 5, '#de8452') +
      r(-17, -19, 34, 35, 5, '#fcab67') +
      r(-11, -13, 23, 23, 2, '#fffbe2') +
      p('M-9 7L-2 -2 2 2 6 -2 11 7Z', '#59ab85') +
      oval(5, -7, 3, 3, '#ffc036') +
      line('M-20 -10H-14M-20 0H-14M-20 10H-14', '#8b573f', 3),
    -10
  ),
  help: line('M15 15C15 3 35 3 34 16C33 23 24 21 24 29M24 38V39', '#28756d', 5),
  tools: g(
    24,
    24,
    1,
    r(-4, -9, 9, 31, 3, '#d68839', seal('#a55636')) +
      r(-15, -17, 31, 13, 3, '#91c6ca', seal('#306c73')) +
      r(-16, -18, 8, 15, 2, '#f4c260'),
    42
  ),
  fire:
    each(9, (i) =>
      g(24, 23, 1, line('M0 -8V-15', i % 2 ? '#ffdd72' : '#ff9b91', 3) + oval(0, -20, 2, 2, '#fff4ab'), 40 * i)
    ) + star(24, 23, 0.48, '#fffbe0'),
  close: line('M13 13L35 35M35 13L13 35', '#376662', 5),
  plus: line('M24 9V39M9 24H39', 'white', 7),
  camera:
    r(3, 12, 42, 30, 7, '#fff8d5') +
    r(13, 6, 21, 10, 3, '#fff8d5') +
    oval(24, 26, 10, 10, '#368f8a') +
    oval(24, 26, 6, 6, '#d4ffff'),
  heart: p('M24 43C-20 16 13 -6 24 12C35 -6 68 16 24 43', '#ff665c')
};
const icon = (id) => vec('0 0 48 48', icons[id]);
function pet(i = 0, joy = false) {
  const fur = ['#fffaf0', '#fffdf4', '#f59349', '#cd894c', '#ffcb76'][i],
    edge = ['#ba8962', '#485153', '#ae5832', '#8e502f', '#bf7532'][i],
    dark = '#41352d';
  return (
    oval(0, 25, 20, 5, '#465f4726') +
    oval(-7, 23, 6, 4, edge) +
    oval(7, 23, 6, 4, edge) +
    oval(0, 14, 14, 12, colors[(i + 2) % 6], seal(edge)) +
    r(-6, 14, 12, 9, 3, '#fff4c7') +
    [-1, 1]
      .map((s) =>
        g(
          0,
          0,
          `${s} 1`,
          i === 0
            ? g(10, -20, 1, oval(0, 0, 6, 15, fur, seal(edge)) + oval(0, 0, 3, 10, '#ffada9'), 12)
            : i === 2 || i === 4
            ? p('M3 -16L17 -26 19 -4', fur, edge, 3) + p('M8 -15L15 -21 16 -11', '#f48975')
            : oval(13, -15, 8, 8, i === 1 ? dark : fur, seal(edge)) +
              oval(13, -15, 4.5, 4.5, i === 1 ? dark : '#f5ac83')
        )
      )
      .join('') +
    oval(0, -3, 20, 16, fur, seal(edge)) +
    (i === 2 ? p('M0 4Q13 -7 19 -3Q18 12 0 12Q-17 12 -19 -3Q-12 -7 0 4', '#fff7df') : '') +
    [-1, 1]
      .map((s) =>
        g(
          0,
          0,
          `${s} 1`,
          (i === 1 ? oval(8, -4, 6.4, 7, dark) : '') +
            (joy
              ? line('M4 -2Q7 -8 10 -2', i === 1 ? 'white' : dark, 2)
              : oval(7, -4, 2.6, 3.2, dark) + oval(7.7, -5, 1, 1, 'white')) +
            oval(13, 2, 3.8, 2.1, '#ff9f94') +
            oval(14, 15, 4, 4, fur, seal(edge))
        )
      )
      .join('') +
    oval(0, 0, 2.5, 1.7, dark) +
    line('M-3 3Q0 6 3 3', dark, 1.5)
  );
}
const portrait = (i) => vec('-27 -37 54 68', pet(i, true));
function shrub(x, y, s, t = 0) {
  const [a, b, c] = [
    ['#529954', '#7dbd54', '#b5da59'],
    ['#288b6d', '#4db477', '#80d180'],
    ['#2c8162', '#56a74c', '#94ca53'],
    ['#ce6d57', '#f68c67', '#ffbd78']
  ][t];
  return g(
    x,
    y,
    s,
    oval(0, -15, 40, 19, a) +
      oval(-23, -24, 21, 20, a) +
      oval(18, -27, 26, 23, a) +
      oval(-2, -39, 28, 26, b) +
      oval(-22, -28, 22, 18, b) +
      oval(22, -28, 22, 17, b) +
      oval(-9, -51, 18, 12, c) +
      oval(-29, -36, 10, 6, c) +
      oval(18, -44, 8, 6, c) +
      oval(4, -21, 6, 4, a) +
      oval(12, -16, 3, 3, a)
  );
}
function tree(x, y, s, i) {
  return g(
    x,
    y,
    s,
    oval(2, 0, 40, 10, '#56974b55') +
      r(-7, -65, 15, 66, 6, '#925830') +
      line('M-2 -33L-20 -50M0 -20L19 -39', '#925830', 6) +
      shrub(0, -40, 1.1, i) +
      shrub(0, -68, 0.84, i) +
      line('M-3 -24V-6', '#e39c55', 3)
  );
}
function flags(x, y, n, w, drop) {
  return g(
    x,
    y,
    1,
    line(`M0 0Q${w / 2} ${drop * 2} ${w} 0`, '#805d42', 2) +
      each(n, (i) => {
        let a = (i + 0.5) / n;
        return g(
          a * w,
          4 * a * (1 - a) * drop,
          1,
          p('M-10 0H10L0 20Z', colors[i % 6]),
          Math.atan((4 * drop * (1 - 2 * a)) / w) * 57
        );
      })
  );
}
function paintDefs() {
  const grad = (id, a, b) =>
    `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return `<defs>${
    grad('sky', '#82d8fb', '#fff9cf') +
    grad('turf', '#c5e86e', '#87ce69') +
    grad('sea', '#60c9d7', '#b3f5dc') +
    grad('gold', '#ffe37c', '#efa02c') +
    grad('red', '#ff9465', '#ed4e44') +
    grad('mint', '#95ede5', '#289ca0')
  }</defs>`;
}
const copper = '#a65435',
  navy = '#2c7277',
  cream = '#fff6cd';
const base = (w = 137, y = 284) =>
  oval(181, y + 7, w + 10, 23, '#456a4436') +
  oval(180, y, w, 19, '#bc7341') +
  oval(180, y - 7, w, 19, '#ffcb58', seal('#bd7738')) +
  oval(180, y - 12, w - 6, 15, '#fff1ad');
function wheel() {
  const spokes = each(10, (i) =>
    g(
      0,
      0,
      1,
      line('M0 0V-121M-2 -116L39 -60 -39 -60Z', '#fffae1', 4) +
        line('M0 -35V-121', '#ee8d42', 3) +
        star(0, -86, 0.69),
      36 * i
    )
  );
  const arms =
    line('M106 278L180 138 254 278', navy, 24) +
    line('M106 275L180 135 254 275', '#5bc3bf', 14) +
    line('M103 275L177 135 251 275', '#baffdf', 4);
  return (
    base(114) +
    line('M139 264L180 138 221 264', '#416d85', 15) +
    g(
      180,
      138,
      1,
      oval(0, 0, 117, 117, '#ffffff24', `stroke="${copper}" stroke-width="14"`) +
        oval(0, 0, 117, 117, 'none', 'stroke="#ffce51" stroke-width="10"') +
        oval(0, 0, 81, 81, 'none', 'stroke="#e77843" stroke-width="6"') +
        oval(0, 0, 81, 81, 'none', 'stroke="#ffe699" stroke-width="3"') +
        `<g class="spin" style="--speed:42s">${spokes}</g>`
    ) +
    arms +
    g(
      180,
      138,
      1,
      oval(0, 0, 29, 29, '#f3644a', seal('#b76438')) +
        oval(0, 0, 23, 23, '#ffb132', seal('#ffe68b')) +
        star(0, 0, 1.37, '#ffffcc')
    ) +
    g(
      180,
      138,
      1,
      `<g class="spin" style="--speed:42s">${each(10, (i) => {
        let a = (i * Math.PI) / 5;
        return g(
          117 * Math.sin(a),
          -117 * Math.cos(a),
          1,
          `<g class="back">${
            line('M0 0V13', copper, 4) +
            oval(0, 0, 5, 5, cream, seal(copper)) +
            r(-22, 10, 44, 36, 12, '#daf2e6', seal(copper)) +
            g(0, 28, 0.61, pet(i % 5, true)) +
            r(-26, 8, 52, 11, 5, colors[i % 6], seal(copper)) +
            r(-24, 31, 48, 18, 8, colors[i % 6], seal(copper)) +
            line('M-18 35H18', cream, 2) +
            star(0, 41, 0.46, cream)
          }</g>`
        );
      })}</g>`
    )
  );
}
function carousel(horseOnly = false) {
  const horse =
    p('M-23 9Q-49 5 -45 26Q-42 18 -22 23', '#eb8440', copper, 3) +
    p(
      'M-30 8Q-26 -5 -6 0Q7 6 12 -17L17 -30L21 -23Q32 -23 37 -10Q37 -2 25 -4L19 12 34 18 26 29 20 27 21 21 9 20Q0 29 -18 20L-30 31 -38 26 -28 16Z',
      '#fff5cf',
      copper,
      3
    ) +
    p('M-8 -1Q-1 -24 14 -24L9 -5Q5 2 -8 -1', '#f57f47', copper, 2) +
    oval(25, -14, 2, 2, '#61392b') +
    p('M-18 0L-15 12H0L4 1Z', '#36aba6', copper, 2);
  if (horseOnly) return horse;
  const skirt = each(9, (i) => {
    let x = -144 + i * 32;
    return p(
      `M0 -104Q${x * 0.22} -51 ${x} 0Q${x + 16} 30 ${x + 32} 0Q${(x + 32) * 0.22} -51 0 -104`,
      i % 2 ? '#fff4c3' : 'url(#red)',
      '#d46b37',
      2
    );
  });
  return (
    base(155) +
    r(153, 105, 54, 162, 9, '#ee9342', seal(copper)) +
    each(6, (i) => line(`M${158 + i * 9} 127v133`, i % 2 ? cream : '#f7c957', 6)) +
    g(
      180,
      260,
      1,
      oval(0, 0, 146, 23, '#ec7846', seal(copper)) +
        oval(0, -9, 146, 23, '#ffec98', seal(copper)) +
        each(17, (i) => oval(-134 + i * 16.75, 5 + 13 * (1 - Math.pow(i - 8, 2) / 64), 3, 3, cream))
    ) +
    each(3, (i) =>
      g(
        83 + i * 97,
        214,
        1,
        line('M0 -97V47', copper, 9) +
          line('M0 -97V47', '#ffd056', 5) +
          `<g class="bob" style="animation-delay:-${i * 0.66}s">${
            g(-7, -14, 0.92, pet([2, 0, 1][i], true)) + g(0, 4, 1.16, horse)
          }</g>`
      )
    ) +
    g(
      180,
      125,
      1,
      line('M0 -104V-139', copper, 5) +
        p('M0 -135Q18 -145 51 -126L0 -111', '#eb5c44', copper, 2) +
        star(14, -124, 0.56, cream) +
        skirt +
        oval(0, -105, 10, 10, 'url(#gold)', seal(copper)) +
        r(-149, -16, 298, 20, 9, 'url(#gold)', seal(copper)) +
        each(17, (i) => oval(-134 + i * 16.8, -6, 4, 4, cream)) +
        oval(0, -9, 25, 25, '#159999', seal(copper)) +
        star(0, -10, 1.42, cream)
    )
  );
}
function ship(standing = true) {
  const beam = (d, c) => line(d, copper, 22) + line(d, c, 15) + line(d, cream, 4);
  return (
    (standing ? base(149) : '') +
    beam('M57 271L166 62H192L301 271', '#d48242') +
    line('M100 202H260', '#9b5538', 12) +
    g(
      180,
      62,
      1,
      `<g class="swing">${
        line('M-93 141L0 0 93 141', '#975733', 9) +
        line('M-93 141L0 0 93 141', '#ffe392', 4) +
        each(4, (i) => g((i - 1.5) * 48, 133 - (i - 1.5) ** 2 * 6, 0.93, pet([0, 2, 4, 3][i], true))) +
        p('M-134 96Q0 194 134 96L108 159Q0 229 -108 159Z', '#a34c30', '#7f412f', 5) +
        p('M-123 112Q0 196 123 112L108 144Q0 219 -108 144Z', '#e68a43') +
        line('M-132 97Q0 196 132 97', '#ffce54', 10) +
        each(5, (i) => oval((i - 2) * 43, 168 - (i - 2) ** 2 * 5, 9, 9, navy, seal('#ffd673'))) +
        [-1, 1].map((s) => g(0, 0, `${s} 1`, oval(131, 97, 9, 9, '#ffc754', seal(copper)))).join('')
      }</g>`
    ) +
    beam('M94 276L180 62 266 276', '#45bfb6') +
    g(
      180,
      62,
      1,
      line('M0 0V-61', '#84452b', 6) +
        p('M0 -61C26 -79 43 -42 94 -59Q87 -47 93 -26Q48 -10 0 -22Z', '#39475d', '#2e4550', 3) +
        star(33, -42, 0.93, '#fff8dc') +
        oval(0, 0, 29, 29, '#ffc956', seal(copper)) +
        oval(0, 0, 21, 21, '#249098', seal(cream)) +
        line('M0 -13V13M-6 -4H6M-13 3Q0 22 13 3', cream, 4) +
        oval(0, -10, 4, 4, 'none', seal(cream))
    )
  );
}
function cups() {
  return (
    base(150) +
    oval(180, 254, 146, 29, '#f7949a', seal(copper)) +
    oval(180, 246, 146, 26, '#ffeac1', seal(copper)) +
    g(
      180,
      187,
      1,
      oval(0, 0, 47, 52, '#fa8685', seal(copper)) +
        oval(0, -46, 40, 13, '#ffe98e', seal(copper)) +
        oval(0, -61, 10, 10, '#ffae36', seal(copper)) +
        star(0, -12, 1.7, cream)
    ) +
    each(3, (i) =>
      g(
        75 + i * 105,
        i === 1 ? 239 : 211,
        1,
        `<g class="tilt" style="animation-delay:-${i * 0.42}s">${
          oval(43, 0, 15, 13, 'none', `stroke="${copper}" stroke-width="7"`) +
          g(0, -24, 1.23, pet(i, true)) +
          p('M-47 -13H47Q42 32 17 35H-17Q-42 32 -47 -13Z', colors[i], copper, 4) +
          line('M-43 -6H43', '#fff1b0', 5) +
          star(0, 13, 1, cream)
        }</g>`
      )
    )
  );
}
function ice() {
  return (
    base(116) +
    r(94, 116, 172, 136, 8, '#a4e9dc', seal(navy)) +
    r(110, 136, 140, 76, 8, '#457a7b') +
    g(180, 187, 1.24, pet(2, true)) +
    r(81, 198, 198, 58, 9, '#f89793', seal(copper)) +
    r(73, 194, 214, 15, 7, '#fff2b4', seal(copper)) +
    each(2, (i) =>
      g(
        111 + 139 * i,
        255,
        1,
        oval(0, 0, 24, 24, '#3d8381', seal('#754f38')) + oval(0, 0, 15, 15, '#ffe284', seal(cream))
      )
    ) +
    each(9, (i) =>
      p(`M${94 + i * 19} 89h19l${-10 + (i + 1) * 2.5} 38q-12 23 -21.5 0Z`, i % 2 ? cream : '#fa7565', copper, 2)
    ) +
    g(
      180,
      58,
      0.94,
      p('M-22 1H22L0 43Z', '#f9ac4b', copper, 3) +
        oval(0, -7, 29, 26, '#ffa5b1', seal(copper)) +
        oval(0, -27, 20, 15, cream, seal(copper)) +
        oval(5, -44, 9, 9, '#ed5642', seal(copper))
    ) +
    each(3, (i) => star(144 + i * 36, 230, 1, cream))
  );
}
const pictures = {
  fountain: () => garden('fountain'),
  wheel,
  carousel,
  ship,
  cups,
  ice,
  tower,
  fly: swingRide,
  pop: () => kiosk('pop'),
  balloon: () => kiosk('balloon'),
  forest: () => coaster(0),
  dive: () => coaster(1),
  loop: () => coaster(2),
  duck: () => waterRide(true),
  slide: () => waterRide(false)
};
function art(id, up = false) {
  const frame = sprites[id];
  if (frame.grounded) {
    if (id === 'fence')
      return vec(
        frame.box,
        g(...project(0.5, 0.5), 1, fencePiece([1], up ? 24 : 20)) +
          g(...project(1.5, 0.5), 1, fencePiece([0], up ? 24 : 20))
      );
    if (id === 'path' || id === 'plank') {
      const cols = id === 'plank' ? 1 : 2,
        rows = id === 'plank' ? 5 : 2;
      return vec(
        frame.box,
        each(cols, (i) =>
          each(rows, (j) =>
            slab(
              i / cols,
              j / rows,
              1 / cols - 0.02,
              1 / rows - 0.02,
              0,
              2,
              id === 'path' ? '#efe8d2' : '#ffbd62',
              '#af774c',
              '#aa875e'
            )
          )
        )
      );
    }
    return vec(frame.box, id === 'gate' ? entrance() : swimmingPool(id));
  }
  return vec(frame.box, pictures[id] ? pictures[id]() : extra(id));
}
icons.map =
  p('M3 9L17 4 31 9 45 4V39L31 44 17 39 3 44Z', '#fff0aa', '#246d63', 3) +
  p('M17 6L31 11V42L17 37Z', '#79cbb9') +
  p('M24 34Q4 11 24 10Q44 11 24 34', '#f66a4b') +
  oval(24, 19, 4, 4, cream);
icons.stats = r(4, 21, 11, 20, 3, '#58bdb1') + r(18, 10, 11, 31, 3, '#247d74') + r(32, 15, 11, 26, 3, '#f7a349');
function tower() {
  return (
    base(104) +
    r(151, -248, 58, 516, 7, '#418eb0', seal(navy)) +
    each(14, (i) => line(`M160 ${-242 + i * 36}l39 33m0 -33l-39 33`, '#9ae0eb', 6)) +
    r(142, -248, 15, 513, 4, '#ffbe37', seal(copper)) +
    r(203, -248, 15, 513, 4, '#ffbe37', seal(copper)) +
    each(13, (i) => oval(149, -207 + i * 36, 3, 5, cream) + oval(211, -207 + i * 36, 3, 5, cream)) +
    oval(180, -246, 56, 22, '#f87356', seal(copper)) +
    star(180, -252, 2.2, cream) +
    r(119, 247, 122, 18, 5, '#ff9d46', seal(copper)) +
    `<g class="tower-drop">${
      each(3, (i) => g(126 + i * 54, 109, 1.15, pet(i, true))) +
      r(93, 113, 174, 28, 9, '#fb8843', seal(copper)) +
      each(5, (i) => star(116 + 32 * i, 126, 0.63, cream))
    }</g>`
  );
}
function swingRide() {
  return (
    base(130) +
    r(161, 62, 38, 208, 8, '#ffd55f', seal(copper)) +
    each(6, (i) => line(`M165 ${103 + i * 26}l30 -10`, '#e5783a', 7)) +
    [-1, 1]
      .map((s, i) =>
        g(
          180,
          94,
          `${s} 1`,
          `<g class="fly">${
            line('M89 0L118 102 120 0', navy, 3) +
            g(118, 102, 1.25, pet(3 - i, true)) +
            r(81, 102, 76, 23, 9, colors[i], seal(copper)) +
            star(118, 113, 0.72, cream)
          }</g>`
        )
      )
      .join('') +
    p('M44 92Q180 -45 316 92Z', '#66d6c6', navy, 4) +
    p('M110 92Q180 -45 250 92Z', '#fbf5c5') +
    oval(180, 89, 144, 25, '#e75554', seal(copper)) +
    each(11, (i) => star(53 + i * 25, 89, 0.68, cream)) +
    star(180, 21, 2, '#ffbb38')
  );
}
function kiosk(type) {
  const pop = type === 'pop',
    tint = pop ? '#fa7c45' : '#2fb8a4';
  const sign = pop
    ? g(
        180,
        60,
        1,
        p('M-40 -7H40L30 40H-30Z', '#fa5540', copper, 3) +
          each(3, (i) => r(-24 + i * 20, -2, 9, 39, 3, cream)) +
          each(9, (i) => oval(-31 + i * 8, -9 - (i % 3) * 10, 14, 14, i % 2 ? '#ffd771' : '#fff7c2'))
      )
    : g(
        180,
        34,
        1,
        each(
          3,
          (i) =>
            line(`M${i * 52 - 52} 10L0 85`, copper, 2) +
            oval(i * 52 - 52, 25 - (i % 2) * 19, 29, 38, colors[i], seal(cream)) +
            oval(i * 52 - 62, 9 - (i % 2) * 20, 6, 9, cream)
        )
      );
  return (
    base(120) +
    r(82, 106, 196, 156, 8, tint, seal(copper)) +
    r(96, 139, 168, 65, 4, '#774637') +
    g(180, 191, 1.29, pet(pop ? 1 : 0, true)) +
    r(68, 194, 224, 18, 5, '#ffcf75', seal(copper)) +
    each(4, (i) => star(111 + i * 46, 234, 1, cream)) +
    each(9, (i) => r(67 + i * 25, 103, 25, 49, 12, i % 2 ? cream : tint, seal(copper))) +
    sign
  );
}
function garden(id) {
  const flower = each(7, (i) => g(0, 0, 1, oval(0, -12, 6, 11, '#ff9383'), i * 51)) + oval(0, 0, 8, 8, '#ffdf60');
  return (
    oval(180, 272, 147, 25, '#528f5344') +
    (id === 'fountain'
      ? oval(180, 252, 135, 39, '#4a9ea4', seal(navy)) +
        oval(180, 240, 135, 37, '#7eedf2', 'stroke="#fff9cc" stroke-width="12"') +
        r(159, 122, 42, 130, 10, '#fff3d5', seal(navy)) +
        oval(180, 148, 80, 20, '#7eedf2', 'stroke="#fff9cc" stroke-width="12"') +
        each(5, (i) =>
          line(
            `M180 140Q${(i - 2) * 43 + 180} ${-5 + (i % 2) * 39} ${180 + (i - 2) * 49} ${207 - (i % 2) * 67}`,
            '#65cfe9',
            8
          )
        ) +
        star(180, 84, 2)
      : id === 'trees'
      ? tree(96, 242, 1.25, 1) +
        tree(180, 245, 1.83, 3) +
        tree(245, 266, 1.32, 0) +
        shrub(140, 277, 1, 2) +
        shrub(83, 265, 0.71, 0)
      : id === 'bench'
      ? tree(248, 250, 1.6, 1) +
        tree(151, 245, 1.35, 0) +
        r(85, 193, 159, 32, 6, '#ca7544', seal(copper)) +
        r(96, 248, 14, 28, 3, navy) +
        r(218, 248, 14, 28, 3, navy) +
        r(74, 226, 184, 22, 4, '#ffbd62', seal(copper)) +
        g(162, 197, 1.42, pet(4, true))
      : each(5, (i) => shrub(i * 50 + 78, 265 + (i % 2) * 10, 1, 0)) +
        each(10, (i) => g(i * 26 + 59, 206 + (i % 3) * 22, 0.87, flower)))
  );
}
const palettes = [
  ['原色'],
  ['莓果', '#dc518b', '#ffabd8', '#c653a0', '#ffc7a5'],
  ['薄荷', '#37b7ab', '#86edd7', '#267b97', '#a3e9d1'],
  ['蓝莓', '#6581d6', '#a4bcfa', '#574ea6', '#aecdfc']
];
function colored(item, original = art(item.id, item.up)) {
  let svg = original;
  const tone = palettes[item.tone];
  if (tone && item.tone) {
    const matches = [
      [
        '#f86354',
        '#f3644a',
        '#ef5942',
        '#f87356',
        '#f45b46',
        '#fa7565',
        '#fa7c45',
        '#ee9342',
        '#e75554',
        '#ed4e44',
        '#e68a43',
        '#ffc139',
        '#f68c67',
        '#ff9383',
        '#ffbe37',
        '#ffbd62',
        '#7eedf2',
        '#ff5577',
        '#2fb8a4',
        '#66d6c6',
        '#f89793',
        'url(#red)'
      ],
      [
        '#ffc956',
        '#ffd55f',
        '#ffce51',
        '#ffcb58',
        '#ffcf75',
        '#ffe98e',
        '#ffa5b1',
        '#ffbd78',
        '#45bfb6',
        '#5bc3bf'
      ],
      ['#249098', '#39475d', '#dc6045', '#ce6d57', '#4a9ea4', '#468fb9'],
      ['#a4e9dc', '#ffeac1', '#ffe284', '#ffec98']
    ];
    matches.forEach((list, i) => list.forEach((color) => (svg = svg.replaceAll(color, tone[i + 1]))));
  }
  if (item.tone && tone && svg === original)
    svg = svg.replace('<svg ', `<svg style="filter:hue-rotate(${[0, -72, 76, 155][item.tone]}deg)" `);
  if (item.up && !sprites[item.id].grounded)
    svg = svg.replace(
      '</svg>',
      g(
        180,
        280,
        1,
        each(11, (i) => star((i - 5) * 19, 7 - (i - 5) ** 2 * 0.27, 0.56, i % 2 ? '#fffdf0' : '#f87c40'))
      ) + '</svg>'
    );
  return svg;
}
function coaster(i) {
  const track = [
    'M40 188C78 179 70 96 116 100S164 197 199 178S253 84 302 147C357 219 281 259 205 245S115 194 70 231C29 264 2 197 40 188Z',
    'M27 229C69 193 77 46 125 45C175 44 169 204 208 200S255 98 296 117C355 144 333 248 264 251S146 155 102 218C75 259 4 249 27 229Z',
    'M30 190C76 183 81 98 110 122S141 229 200 224C308 215 304 51 207 51C110 51 102 203 221 239C319 268 361 180 314 153C253 117 276 238 180 235S131 158 66 232C39 263 5 195 30 190Z'
  ][i];
  const c = ['#1fae90', '#fa6746', '#825ec1'][i],
    rim = ['#147465', '#b2452b', '#583989'][i];
  const post = (x, y, h) =>
    g(
      x,
      y,
      1,
      line('M-13 0L0 -' + h + ' 13 0', navy, 5) +
        r(-18, -3, 36, 6, 3, '#7a6852') +
        line('M0 -' + h + 'V-7', '#ffc140', 4)
    );
  const braces = [
    [
      [59, 240, 69],
      [110, 245, 144],
      [151, 233, 94],
      [201, 249, 73],
      [271, 249, 124],
      [315, 224, 60]
    ],
    [
      [43, 235, 25],
      [85, 235, 119],
      [126, 228, 181],
      [169, 217, 81],
      [229, 241, 65],
      [290, 248, 130],
      [320, 227, 74]
    ],
    [
      [51, 248, 63],
      [94, 229, 112],
      [157, 223, 151],
      [207, 249, 195],
      [257, 242, 163],
      [305, 233, 80]
    ]
  ][i]
    .map((a) => post(...a))
    .join('');
  const deco =
    i === 0
      ? tree(143, 264, 0.57, 1) + tree(285, 264, 0.73, 2)
      : i === 1
      ? g(
          127,
          49,
          1,
          line('M0 0V-48', copper, 3) + p('M0 -48L47 -33 0 -21Z', '#f35440') + star(15, -34, 0.55, cream)
        )
      : star(202, 136, 2.38);
  const carts = each(
    3,
    (j) =>
      `<g><animateMotion path="${track}" rotate="auto" dur="${[9, 7.5, 6.6][i]}s" begin="-${
        j * 0.29
      }s" repeatCount="indefinite"/>${
        g(0, -21, 0.57, pet((i + j) % 5, true)) +
        r(-15, -21, 30, 16, 6, colors[(i + j) % 4], seal(copper)) +
        oval(-9, -3, 3.8, 3.8, '#463a41') +
        oval(9, -3, 3.8, 3.8, '#463a41')
      }</g>`
  );
  return (
    oval(181, 253, 171, 39, '#70674434') +
    oval(180, 245, 166, 37, '#b5d87c', seal('#749551')) +
    braces +
    deco +
    line(track, rim, 17) +
    line(track, c, 12) +
    `<path d="${track}" fill="none" stroke="#fff4bd" stroke-width="7" stroke-dasharray="3 7"/>` +
    carts +
    shrub(56, 262, 0.52, 1) +
    shrub(306, 261, 0.52, 0)
  );
}
function waterRide(duck) {
  const raft =
    p('M-49 -6Q-21 -9 34 -7L52 -15Q48 22 0 23Q-41 22 -49 -6', '#ffce42', copper, 3) +
    oval(-32, -18, 20, 20, '#ffdb55', seal(copper)) +
    oval(-40, -22, 3, 3, '#553725') +
    oval(-52, -13, 12, 6, '#fa7941');
  const water = oval(180, 243, 161, 48, '#2eb6d9') + oval(180, 235, 159, 46, '#66e2ef', seal('#e2fffa'));
  if (duck)
    return (
      water +
      g(112, 210, 1.36, `<g class="bob">${g(5, -21, 1, pet(0, true)) + raft}</g>`) +
      g(250, 243, '-1.22 1.22', `<g class="tilt">${g(5, -20, 1, pet(2, true)) + raft}</g>`)
    );
  const tube = 'M93 49C294 35 332 119 155 126S38 218 212 177S331 244 183 258';
  return (
    water +
    line('M74 245V42H124V245M74 83H124M74 111H124M74 139H124M74 167H124M74 195H124', navy, 9) +
    line('M260 106V230M160 125V251', navy, 8) +
    line(tube, '#de6241', 37) +
    line(tube, '#ffb43d', 29) +
    line(tube, '#78e8fe', 19) +
    `<g><animateMotion path="${tube}" dur="4s" repeatCount="indefinite"/>${g(0, -12, 0.9, pet(1, true))}</g>` +
    oval(181, 265, 32, 6, '#fcfff6')
  );
}
const red = '#f86354',
  gold = '#ffbe37',
  mint = '#66d6c6',
  sky = '#7eedf2',
  rose = '#ffa5b1';
const ball = (x, y, s, c) => oval(x, y, s, s, c, seal(copper));
const soil = () => oval(180, 261, 151, 33, '#53744040') + oval(180, 251, 146, 32, '#abd363', seal('#679950'));
const moving = (d, seconds, body, offset = 0, rotate = false) =>
  `<g><animateMotion path="${d}" dur="${seconds}s" begin="-${offset}s" ${
    rotate ? 'rotate="auto"' : ''
  } repeatCount="indefinite"/>${body}</g>`;
function rail(id) {
  const route = {
    dragon:
      'M21 226C50 84 171 70 152 174C131 299 20 106 100 75C171 37 190 224 230 223C355 200 274 8 215 93C168 152 293 301 335 207C382 40 171 246 56 254Q10 254 21 226Z',
    volcano:
      'M12 233C28 209 85 6 156 29C216 45 101 246 221 164S338 131 333 212C329 288 233 185 175 225S-2 284 12 233Z',
    aurora:
      'M16 209Q54 -14 94 66C131 145 44 184 126 196C221 216 235 2 165 44C95 85 216 224 260 156S325 19 342 164C362 300 243 166 205 233C170 285 85 212 58 248Q14 270 16 209Z',
    train: 'M28 211C28 105 322 105 332 197S35 293 28 211Z',
    track: 'M35 180C70 49 138 187 207 139C313 63 395 235 254 247S8 278 35 180Z'
  }[id];
  const short = ['train', 'track'].includes(id);
  const tint = { dragon: mint, volcano: red, aurora: '#996ade', train: '#af764c', track: '#667589' }[id];
  const color = id === 'aurora' ? '#77dbff' : cream;
  const speed = short ? 7 : id === 'dragon' ? 13 : 16;
  return (
    soil() +
    (short
      ? tree(111, 212, 0.81, 2) + tree(224, 201, 1.1, 0)
      : each(9, (i) => {
          let x = 44 + 34 * i,
            h = [148, 90, 110, 71, 114, 126, 97, 103, 140][i];
          return line(`M${x} ${h}V244l22 -54`, navy, 4) + r(x - 9, 240, 18, 6, 2, copper);
        }) +
        (id === 'volcano'
          ? p('M71 226L149 55H201L275 226Z', '#96604b', copper, 4) +
            p('M112 143L149 55H201L240 145L202 112L180 167L168 110Z', red) +
            each(6, (i) => ball(127 + i * 17, 19 + (i % 3) * 11, 6, gold))
          : each(6, (i) => star(42 + i * 54, 37 + (i % 2) * 47, 0.77, gold)))) +
    line(route, navy, short ? 24 : 13) +
    line(route, tint, short ? 19 : 9) +
    `<path d="${route}" fill="none" stroke="${color}" stroke-width="${
      id === 'track' ? 2 : 5
    }" stroke-dasharray="2 6"/>` +
    each(short ? 3 : 6, (i) =>
      moving(
        route,
        speed,
        g(
          0,
          -6,
          0.74,
          g(0, -14, 0.65, pet(i % 5, true)) +
            r(-15, -14, 31, 13, 3, colors[i % 6], seal(copper)) +
            ball(-9, 1, 3, navy) +
            ball(9, 1, 3, navy)
        ),
        i * (short ? 0.26 : 0.22),
        !short
      )
    ) +
    shrub(47, 268, 0.6, 1) +
    shrub(300, 266, 0.67, 0)
  );
}
const pine = (x, y, s) =>
  g(
    x,
    y,
    s,
    r(-9, -93, 18, 100, 4, copper) +
      each(3, (i) =>
        g(
          0,
          -i * 39,
          1 - i * 0.18,
          p('M-67 -16L0 -137 67 -16Q0 0 -67 -16Z', ['#2d8a66', '#46ab78', '#78c536'][i], navy, 2)
        )
      )
  );
const palm = (x, y, s) =>
  g(
    x,
    y,
    s,
    line('M0 0Q29 -83 -4 -146', copper, 19) +
      line('M0 0Q29 -83 -4 -146', '#dd9e51', 10) +
      each(5, (i) =>
        g(0, -140, 0.93, p('M0 0Q34 -64 86 -27Q50 -27 0 0', i % 2 ? '#3d9d58' : '#72c743', navy, 2), i * 58 - 32)
      ) +
      ball(8, -131, 10, '#b27534')
  );
const umbrella = g(
  0,
  0,
  1,
  line('M0 0V-133', copper, 7) +
    p('M-90 -110Q0 -245 90 -110Z', red, copper, 3) +
    p('M-41 -110Q0 -244 41 -110Z', cream) +
    ball(0, -179, 7, '#ffd530')
);
function plant(id) {
  if (['trees', 'bench', 'flowers', 'fountain'].includes(id)) return garden(id);
  const flower = g(
    0,
    0,
    1,
    each(7, (i) => g(0, 0, 1, oval(0, -14, 8, 17, id === 'sunflower' ? gold : rose), i * 51.43)) +
      ball(0, 0, 10, id === 'sunflower' ? copper : gold)
  );
  const bush = shrub(75, 269, 0.7, 1) + shrub(282, 256, 0.81, 2);
  const cap =
    p('M-73 -66Q0 -198 73 -66Q0 -41 -73 -66', red, copper, 4) +
    each(4, (i) => ball(i * 25 - 37, -77 - (i % 2) * 19, 8, cream));
  switch (id) {
    case 'sakura':
      return (
        soil() +
        tree(180, 247, 1.91, 3)
          .replaceAll('#f68c67', '#ffa5b1')
          .replaceAll('#ffbd78', '#ffd1dd')
          .replaceAll('#ce6d57', '#d3658a') +
        each(12, (i) => g(180 + Math.sin(i * 2) * 57, 65 + i * 11, 0.39, flower)) +
        bush
      );
    case 'pine':
      return soil() + pine(103, 235, 1) + pine(176, 253, 1.48) + pine(260, 267, 1.13);
    case 'palm':
      return soil() + palm(137, 247, 1.21) + palm(229, 259, 0.79) + bush;
    case 'arch':
      return (
        soil() +
        line('M79 257V125A101 100 0 0 1 281 125V257', '#347955', 24) +
        each(10, (i) => g(180, 126, 1, g(0, -99, 0.84, flower), i * 20 - 90)) +
        bush
      );
    case 'mushroom':
      return (
        soil() +
        each(3, (i) =>
          g(82 + i * 93, 250, i === 1 ? 1.27 : 0.72, r(-24, -77, 48, 74, 18, cream, seal(copper)) + cap)
        )
      );
    default:
      return (
        soil() +
        each(13, (i) =>
          g(
            65 + (i % 5) * 57 + (i >= 10 ? 31 : 0),
            212 + Math.floor(i / 5) * 30,
            0.87,
            line('M0 0V-74', '#438e53', 6) +
              (id === 'tulip'
                ? p('M-22 -90L-10 -83 0 -101 11 -83 22 -90Q22 -32 -18 -65Z', colors[i % 5], copper, 2)
                : g(0, -76, 1, flower))
          )
        )
      );
  }
}
function plaza(id) {
  const posts = each(2, (i) => r(44 + i * 262, 72, 11, 187, 5, copper));
  const label = (x, y) => r(x, y, 100, 35, 5, gold, seal(copper)) + star(x + 50, y + 17, 1, cream);
  return (
    soil() +
    {
      lamp:
        r(167, 58, 26, 201, 4, navy) +
        r(130, 67, 99, 79, 9, '#ffe689', seal(navy)) +
        p('M115 69L180 16 246 69Z', red, navy, 4) +
        star(180, 104, 2, cream) +
        r(140, 240, 80, 25, 5, navy),
      sign: r(164, 55, 25, 195, 6, copper) + g(99, 85, 1.3, label(0, 0), -11) + g(139, 147, 1.3, label(0, 0), 13),
      picnic:
        line('M120 168L86 263M228 168L268 263', copper, 18) +
        r(52, 145, 256, 54, 9, '#f0b168', seal(copper)) +
        r(78, 213, 212, 22, 6, red, seal(copper)) +
        g(180, 125, 0.82, pet(2, true)),
      statue:
        r(103, 219, 154, 45, 7, cream, seal(copper)) +
        r(132, 117, 96, 101, 9, '#d7c693') +
        star(180, 110, 6.5, gold) +
        star(174, 97, 3.8, cream),
      parasol: g(170, 256, 1.2, umbrella),
      flags: posts + flags(49, 78, 9, 262, 52) + flags(49, 126, 9, 262, 52)
    }[id]
  );
}
function shop(id, signOnly = false) {
  const tint = { donut: rose, pizza: red, juice: mint, burger: gold, cake: '#ed83a4', candy: '#ae91e6' }[id];
  const top = {
    donut:
      ball(0, 0, 49, '#d98846') +
      ball(0, -5, 41, rose) +
      ball(0, -5, 17, cream) +
      each(8, (i) => g(0, -5, 1, r(0, -34, 7, 12, 3, colors[i % 6]), i * 45)),
    pizza:
      p('M-53 -32Q0 -56 53 -32L0 52Z', gold, copper, 7) +
      each(4, (i) => ball(-26 + i * 15, -19 + (i % 2) * 22, 8, red)),
    juice:
      p('M-33 -23L-21 44H21L33 -23Z', gold, copper, 3) +
      line('M10 4L16 -43H43', mint, 8) +
      ball(-26, -18, 21, cream) +
      ball(-26, -18, 16, '#ffd530'),
    burger:
      r(-49, -37, 98, 73, 29, gold, seal(copper)) +
      r(-55, -9, 110, 19, 8, copper) +
      line('M-50 -14H50', '#73b94c', 10),
    cake:
      r(-55, -14, 110, 56, 8, cream, seal(copper)) +
      r(-55, 14, 110, 11, 3, rose) +
      each(3, (i) => ball(-33 + i * 33, -19, 16, red)),
    candy:
      line('M0 42V8', cream, 9) + ball(0, -12, 40, rose) + line('M0 -12C26 -25 31 22 0 15S-36 -27 3 -39', cream, 7)
  };
  if (signOnly) return top[id];
  return (
    base(127) +
    r(74, 111, 212, 149, 9, tint, seal(copper)) +
    r(85, 137, 190, 74, 6, '#653d38') +
    g(180, 190, 1.22, pet(3, true)) +
    r(64, 202, 232, 20, 7, cream, seal(copper)) +
    each(9, (i) => r(63 + 26 * i, 103, 26, 46, 11, i % 2 ? tint : cream, seal(copper))) +
    g(180, 64, 1, top[id]) +
    each(4, (i) => star(115 + i * 43, 242, 0.76, cream))
  );
}
const glass = (x, y, w, h) =>
  r(x, y, w, h, w * 0.28, '#427d8f', seal(copper)) +
  line(`M${x + w * 0.25} ${y + h * 0.44}v-${h * 0.25}`, cream, 3);
function building(id) {
  if (['resort', 'palace', 'diner', 'buffet', 'bistro'].includes(id)) return hospitality(id);
  const tower = (x, y, s) =>
    g(
      x,
      y,
      s,
      r(-30, -142, 60, 142, 6, '#f6cb81', seal(copper)) +
        glass(-12, -115, 24, 48) +
        p('M-46 -137L0 -241 46 -137Z', red, copper, 3) +
        star(0, -232, 0.83, gold)
    );
  const door = glass(157, 196, 46, 67);
  const house =
    r(87, 139, 186, 124, 8, cream, seal(copper)) + door + glass(105, 176, 31, 37) + glass(224, 176, 31, 37);
  const hut = p('M62 149L183 49 300 149Z', red, copper, 5) + star(183, 111, 1.67, cream);
  const clock = ball(180, 112, 32, cream) + line('M180 90V112L197 124', navy, 5);
  const trees = tree(60, 250, 0.94, 2) + tree(302, 247, 1.06, 0);
  const drum =
    p('M147 262L157 119H206L219 262Z', cream, copper, 3) + p('M136 122L181 61 221 122Z', red, copper, 4);
  const flag = line('M182 96V15', copper, 5) + p('M182 14L231 30 182 46Z', red);
  let image = '';
  switch (id) {
    case 'castle':
      image =
        tower(179, 256, 1.08) + house + tower(71, 262, 0.86) + tower(285, 262, 0.86) + star(180, 165, 1.9, gold);
      break;
    case 'hotel':
      image =
        trees +
        r(77, 44, 211, 219, 9, cream, seal(copper)) +
        each(4, (i) => each(5, (j) => glass(91 + j * 38, 65 + i * 39, 24, 29))) +
        r(60, 35, 235, 25, 7, red) +
        door +
        r(128, 196, 105, 19, 4, mint);
      break;
    case 'mill':
      image =
        trees +
        drum +
        glass(171, 223, 22, 40) +
        g(
          180,
          117,
          1,
          `<g class="spin" style="--speed:8s">${each(4, (i) =>
            g(0, 0, 1, line('M0 0V-110', copper, 6) + r(0, -110, 27, 80, 3, cream, seal(copper)), i * 90)
          )}</g>` + ball(0, 0, 11, gold)
        );
      break;
    case 'cabin':
      image = pine(59, 248, 1.13) + pine(268, 238, 1.3) + r(221, 65, 28, 46, 0, copper) + house + hut;
      break;
    case 'theatre':
      image =
        r(44, 97, 270, 160, 7, '#414273', seal(copper)) +
        each(60, (i) => star(60 + ((i * 71) % 218), 110 + ((i * 31) % 133), 0.27, cream)) +
        each(2, (i) => r(39 + i * 224, 80, 57, 176, 15, red, seal(copper))) +
        r(29, 68, 303, 33, 12, red, seal(copper)) +
        star(180, 78, 2, gold) +
        each(3, (i) => g(123 + 58 * i, 224, 1.08, pet(i, true)));
      break;
    case 'observatory':
      image =
        oval(180, 142, 98, 97, '#746cbe', seal(navy)) +
        house +
        g(185, 104, 1, r(-24, -21, 146, 42, 5, navy) + r(99, -29, 29, 58, 4, gold), -31) +
        star(124, 97, 1.4, cream);
      break;
    case 'station':
      image =
        house +
        hut +
        clock +
        each(2, (i) => r(33 + 224 * i, 156, 69, 99, 3, gold, seal(copper)) + glass(48 + i * 224, 177, 38, 49));
      break;
    case 'house':
      image =
        house +
        p('M42 155Q60 11 184 25Q286 23 318 155Q174 179 42 155Z', red, copper, 4) +
        each(5, (i) => ball(91 + i * 45, 119 - (i % 2) * 54, 20, cream));
      break;
    case 'tent':
      image =
        trees +
        flag +
        p('M46 249L171 70 310 242Z', gold, copper, 4) +
        p('M93 247L171 70 224 244Z', red, copper, 4) +
        g(156, 220, 1.16, pet(2, true));
      break;
    case 'circus':
      image =
        flag +
        r(70, 124, 220, 130, 5, cream, seal(copper)) +
        each(4, (i) => r(82 + i * 56, 126, 28, 129, 0, red)) +
        p('M44 149Q161 75 182 41Q230 102 318 149Z', red, copper, 4) +
        p('M144 149L182 41 219 149Z', cream) +
        glass(146, 157, 67, 100) +
        star(180, 133, 2, gold);
      break;
    case 'air':
      image =
        line('M180 256V157', copper, 3) +
        `<g class="balloon-flight">${
          line('M125 136L151 232H208L234 136', copper, 5) +
          oval(180, 102, 94, 96, red, seal(copper)) +
          oval(180, 102, 60, 96, cream) +
          oval(180, 102, 24, 96, mint) +
          g(180, 217, 0.91, pet(1, true)) +
          r(148, 223, 64, 34, 6, gold, seal(copper))
        }</g>`;
      break;
    case 'trampoline':
      image =
        each(4, (i) => r(62 + 74 * i, 163, 14, 101, 4, navy)) +
        oval(180, 222, 138, 41, mint, seal(navy)) +
        oval(180, 206, 139, 40, navy, seal(red)) +
        each(3, (i) =>
          g(94 + i * 81, 142, 1.47, `<g class="bob" style="animation-delay:-${i}s">${pet(i, true)}</g>`)
        );
      break;
    case 'rocket':
      image =
        base(121, 258) +
        line('M121 251V101M239 251V101', navy, 10) +
        each(5, (i) => line(`M121 ${108 + 28 * i}h118`, mint, 7)) +
        `<g class="drop">${
          p('M132 99L97 143H156L182 99 214 143H269L230 99', red, copper, 4) +
          oval(181, 78, 49, 80, cream, seal(copper)) +
          ball(181, 68, 30, mint) +
          star(181, 68, 1.66, cream) +
          p('M154 138L181 191 206 138Z', gold)
        }</g>`;
      break;
  }
  return soil() + image;
}
function water(id) {
  const pond =
    oval(180, 232, 163, 56, '#289bad', seal(navy)) +
    oval(180, 216, 161, 58, sky, 'stroke="#fffbde" stroke-width="10"');
  const ring = (x, y) =>
    g(
      x,
      y,
      0.79,
      `<g class="tilt">${oval(0, 0, 38, 12, red) + g(0, -17, 1, pet(0, true)) + oval(0, 4, 38, 10, gold)}</g>`
    );
  const sail = g(
    0,
    0,
    1,
    p('M-65 0H64L39 26H-42Z', red, copper, 3) +
      line('M0 0V-121', copper, 5) +
      p('M-3 -118V-7H-65Z', cream, navy, 2) +
      p('M4 -97V-6H57Z', gold, navy, 2)
  );
  switch (id) {
    case 'lotus':
      return (
        pond +
        each(8, (i) =>
          g(
            66 + i * 31,
            175 + (i % 3) * 32,
            1,
            oval(0, 0, 31, 10, '#58aa57') + each(5, (j) => g(0, -8, 1, oval(0, -5, 5, 17, rose), j * 32 - 61))
          )
        )
      );
    case 'falls':
      return (
        tree(67, 225, 1.32, 1) +
        tree(279, 203, 1.32, 0) +
        each(5, (i) => r(51 + i * 48, 66 + (i % 2) * 65, 69, 169, 22, '#79928c', seal('#53635c'))) +
        r(139, 75, 87, 159, 11, sky) +
        pond +
        each(5, (i) => oval(132 + i * 24, 198, 24, 13, cream))
      );
    case 'onsen':
      return (
        pine(267, 180, 1.1) +
        pond +
        each(12, (i) =>
          oval(180 + 147 * Math.cos(i * 0.524), 215 + 56 * Math.sin(i * 0.524), 28, 15, '#959280', seal('#706e66'))
        ) +
        each(3, (i) => line(`M${127 + 50 * i} 166q-19 -32 0 -58t0 -61`, cream, 11))
      );
    case 'river':
      return (
        pond +
        oval(180, 215, 100, 29, '#8dcc58') +
        palm(180, 208, 0.91) +
        moving('M42 209A138 46 0 1 1 318 209A138 46 0 1 1 42 209', 9, ring(0, 0))
      );
    case 'sail':
      return pond + g(108, 185, 1.15, sail) + g(245, 220, 0.95, sail);
    case 'whale':
      return (
        pond +
        p('M92 171L17 101Q7 40 55 99Q96 47 99 81Z', '#489acc', navy, 3) +
        oval(191, 159, 124, 75, '#489acc', seal(navy)) +
        oval(209, 198, 85, 30, cream) +
        ball(262, 148, 9, navy) +
        g(165, 78, 1.16, pet(2, true)) +
        line('M193 70H287', cream, 10)
      );
    case 'surf':
      return (
        pond +
        p('M43 238Q84 2 294 91Q145 116 300 234Z', '#3ab3e3', cream, 9) +
        g(164, 167, 1.47, `<g class="tilt">${pet(2, true) + oval(0, 27, 66, 9, gold)}</g>`)
      );
    case 'lighthouse':
      return (
        pond +
        shrub(120, 225, 0.95, 0) +
        p('M132 226L154 76H210L230 226Z', cream, copper, 3) +
        p('M138 171L146 122H216L223 171Z', red) +
        r(145, 51, 75, 39, 3, navy) +
        r(160, 55, 44, 31, 4, gold) +
        p('M126 49L182 8 237 49Z', red, copper, 3) +
        glass(168, 187, 26, 42)
      );
  }
}
function extra(id) {
  if (['dragon', 'volcano', 'aurora', 'train', 'track'].includes(id)) return rail(id);
  return [building, shop, plant, rail, water, building, water, plaza][category(id)](id);
}
icons.back = line('M28 9L13 24 28 39', navy, 5);
export { art, colored, icon, portrait, paintDefs, palettes, p, oval, vec, colors, each };
function hospitality(id) {
  const resort = id === 'resort',
    palace = id === 'palace';
  const windowRow = (n, x, y, step) => each(n, (i) => glass(x + i * step, y, step * 0.63, step * 0.9));
  const floor = (w, x, y, n, tint) =>
    r(x, y, w, n * 26 + 23, 6, tint, seal(copper)) +
    each(n, (j) => windowRow(Math.floor(w / 21), x + 7, y + 9 + 26 * j, 20)) +
    r(x - 6, y - 6, w + 12, 12, 4, resort ? mint : red, seal(copper));
  const entry = glass(159, 189, 42, 60) + r(133, 183, 96, 18, 5, gold, seal(copper));
  if (resort || palace) {
    const crown = palace
      ? p('M111 69L180 7 249 69Z', '#9972cf', navy, 4)
      : r(128, 21, 104, 28, 4, '#238990', seal(navy));
    const wing = floor(95, 27, 99, 4, cream) + floor(95, 238, 99, 4, cream);
    return (
      soil() +
      wing +
      floor(118, 121, palace ? 65 : 45, palace ? 6 : 7, '#ffe7ad') +
      crown +
      entry +
      each(5, (i) => star(139 + i * 20, palace ? 77 : 32, 0.59, '#ffe555')) +
      (resort
        ? palm(46, 261, 0.77) +
          palm(307, 249, 0.84) +
          oval(215, 263, 108, 24, sky, seal(cream)) +
          g(105, 269, 0.33, umbrella)
        : pine(38, 247, 0.63) +
          pine(317, 252, 0.72) +
          each(2, (i) =>
            g(83 + 198 * i, 92, 0.94, p('M-55 0L0 -75 55 0Z', red, copper, 3) + star(0, -64, 1, gold))
          ) +
          g(184, 242, 0.29, garden('fountain')))
    );
  }
  if (id === 'diner') {
    return (
      line('M9 264H348', navy, 12) +
      each(4, (i) => ball(66 + 76 * i, 239, 21, navy) + ball(66 + 76 * i, 239, 11, gold)) +
      r(27, 98, 307, 139, 16, red, seal(copper)) +
      r(16, 85, 324, 32, 14, navy) +
      r(39, 119, 283, 75, 8, cream) +
      each(5, (i) => glass(48 + i * 56, 121, 46, 64) + g(70 + i * 56, 164, 0.82, pet(i, true))) +
      each(5, (i) => star(67 + 55 * i, 217, 0.9, cream)) +
      g(180, 59, 1, ball(0, 0, 39, gold) + ball(0, 0, 30, cream) + line('M-19 -19L18 17M12 -19L-15 20', navy, 6))
    );
  }
  const buffet = id === 'buffet',
    color = buffet ? mint : rose;
  return (
    soil() +
    (buffet ? palm(48, 203, 1.06) : tree(295, 213, 1.36, 3)) +
    r(55, 99, 244, 154, 8, cream, seal(copper)) +
    glass(80, 127, 200, 96) +
    each(3, (i) => g(118 + i * 62, 187, 1.05, pet(i, true))) +
    p('M25 119L66 61H287L337 119Z', color, copper, 4) +
    each(11, (i) => r(26 + i * 28, 113, 28, 25, 11, i % 2 ? cream : color, seal(copper))) +
    ball(182, 67, 39, cream) +
    line('M168 46V87M160 46V60H176V46M195 87V48Q184 56 194 65', copper, 5) +
    r(65, 198, 222, 26, 7, gold, seal(copper)) +
    each(5, (i) => oval(90 + i * 44, 197, 20, 6, cream) + oval(90 + i * 44, 190, 14, 6, colors[i])) +
    (buffet ? g(305, 266, 0.63, umbrella) : g(64, 166, 0.48, garden('flowers')))
  );
}
// Construct faces in grid coordinates. Upright props are anchored to the same plane.
const polygon = (points, fill, edge = 'none', weight = 1) =>
  p('M' + points.map((pt) => project(...pt).join(' ')).join('L') + 'Z', fill, edge, weight);
function slab(u, v, w, h, z, rise, top, front, side) {
  const a = u + w,
    b = v + h,
    t = z + rise;
  return (
    polygon(
      [
        [u, b, z],
        [a, b, z],
        [a, b, t],
        [u, b, t]
      ],
      front
    ) +
    polygon(
      [
        [a, v, z],
        [a, b, z],
        [a, b, t],
        [a, v, t]
      ],
      side
    ) +
    polygon(
      [
        [u, v, t],
        [a, v, t],
        [a, b, t],
        [u, b, t]
      ],
      top
    )
  );
}

function swimmingPool(id) {
  const { w, h } = items[id],
    lagoon = id === 'lagoon',
    kids = id === 'splash';
  const deck = lagoon ? 0.54 : 0.39;
  const at = (u, v, z, content, scale = 1) => g(...project(u, v, z), scale, content);
  const surface = (inset, z, color) =>
    polygon(
      [
        [inset, inset, z],
        [w - inset, inset, z],
        [w - inset, h - inset, z],
        [inset, h - inset, z]
      ],
      color
    );
  let image = slab(0.04, 0.04, w - 0.08, h - 0.08, 0, 8, '#ffe2ac', '#d5995b', '#ba794b');
  // Ceramic coping, a shadow from the rear wall and shallow turquoise water.
  for (let i = 1; i < w * 2; i++) {
    for (const v of [0.05, h - deck]) {
      image += line(`M${project(i / 2, v, 8)}L${project(i / 2, v + deck - 0.05, 8)}`, '#d8ac74', 1);
    }
  }
  for (let i = 1; i < h * 2; i++) {
    for (const u of [0.05, w - deck]) {
      image += line(`M${project(u, i / 2, 8)}L${project(u + deck - 0.05, i / 2, 8)}`, '#d8ac74', 1);
    }
  }
  image +=
    surface(deck - 0.13, 8, '#fffced') +
    surface(deck, 8, '#1e91aa') +
    polygon(
      [
        [deck + 0.17, deck + 0.17, 8],
        [w - deck, deck + 0.17, 8],
        [w - deck, h - deck, 8],
        [deck + 0.17, h - deck, 8]
      ],
      '#43cde3'
    ) +
    surface(deck + 0.38, 8, '#62e1eb');
  for (let u = deck + 0.46; u < w - deck - 0.23; u += 0.73)
    for (let v = deck + 0.38; v < h - deck - 0.16; v += 0.7) {
      image += at(u, v, 8, line('M-8 0q4 4 8 0q4 4 8 0', '#c7ffff', 1.7));
    }
  if (lagoon) image += at(0.29, 1.35, 8, palm(0, 0, 0.53)) + at(2.24, 0.28, 8, palm(0, 0, 0.56));
  if (kids) {
    image += at(
      1.28,
      0.75,
      8,
      each(4, (i) => line(`M${-39 + i * 5} 0Q0 ${-117 + i * 13} ${39 - i * 5} 0`, colors[i], 5))
    );
  } else {
    image += at(0.22, h * 0.54, 8, oval(0, 0, 12, 5, '#1d728d4d') + g(0, 0, 0.39, umbrella));
  }
  const float = (i, tint) =>
    oval(0, 2, 21, 8, '#278fae') +
    oval(0, -1, 21, 8, tint) +
    g(0, -11, 0.62, pet(i, true)) +
    p('M-21 -2Q0 8 21 -2V2Q0 13 -21 2Z', tint) +
    line('M-12 2l4 1M9 3l4 -1', cream, 3);
  image += at(w * 0.51, h * 0.59, 9, `<g class="tilt">${float(0, '#ff9553')}</g>`);
  if (lagoon) image += at(4.3, 1.64, 9, `<g class="tilt">${float(1, rose)}</g>`);
  else
    image += at(
      w * 0.68,
      h * 0.32,
      9,
      oval(0, 1, 9, 5, '#298fa1') + oval(0, -6, 8, 8, red) + p('M-6 -11Q5 -11 4 0Q-1 -7 -6 -6Z', cream)
    );
  // Ladder feet stand on the deck and the rungs descend inside the pool.
  const ladder =
    line('M-12 5l17 -10M-12 12l17 -10', cream, 3) +
    each(2, (i) =>
      g(
        i * 17 - 12,
        -i * 10,
        1,
        line('M0 15V-6q0 -11 9 -6l9 6V6', '#24637a', 4.6) + line('M0 14V-6q0 -11 9 -6l9 6V5', '#dbf8f7', 2.1)
      )
    );
  return image + at(w - deck - 0.24, h * 0.51, 10, ladder, kids ? 0.72 : 0.9);
}

function entrance() {
  // Both pillars stand on the long axis of the three adjacent entrance tiles.
  const pillar = (u) => {
    const [x, y] = project(u, 0.5, 73);
    return (
      slab(u - 0.29, 0.21, 0.58, 0.58, 2, 9, red, '#ce6332', '#ac482e') +
      slab(u - 0.17, 0.33, 0.34, 0.34, 11, 58, '#ffcc65', '#ffdb7a', '#ed9644') +
      slab(u - 0.24, 0.26, 0.48, 0.48, 67, 6, cream, '#f37f45', '#ba4f36') +
      g(
        x,
        y,
        1,
        p('M-19 0L0 -25 19 0 0 10Z', mint, navy, 1.5) +
          p('M0 -25L19 0 0 10Z', '#238d93') +
          line('M0 -24V-42', copper, 2.6) +
          p('M1 -42L21 -36 1 -31Z', red)
      )
    );
  };
  const deck =
    slab(0.03, 0.03, 2.94, 0.94, 0, 3, '#ffdf94', '#df9959', '#b36d48') +
    each(6, (i) =>
      line(`M${project(0.25 + 0.5 * i, 0.04, 3)}L${project(0.25 + 0.5 * i, 0.96, 3)}`, '#f1bb72', 1.4)
    );
  // A vertical arch follows the same 23:38 slope as the grid.
  const arch =
    `<g transform="translate(38 46) matrix(1 ${23 / 38} 0 1 0 0)">` +
    p('M-45 -67Q0 -101 45 -67V-49Q0 -76 -45 -49Z', '#b04529', copper, 2) +
    p('M-45 -70Q0 -104 45 -70V-52Q0 -79 -45 -52Z', red, '#ffdf81', 3) +
    each(5, (i) => star((i - 2) * 16, -76 + 1.9 * (i - 2) ** 2, i === 2 ? 0.71 : 0.42, cream)) +
    line('M-31 -56Q0 -40 31 -56', copper, 1.5) +
    each(5, (i) => g((i - 2) * 11, -48 - 1.1 * (i - 2) ** 2, 1, p('M-5 0H5L0 9Z', colors[i]))) +
    '</g>';
  return '<g class="gate-floor">' + deck + '</g>' + pillar(0.39) + arch + pillar(2.61);
}

// Directions use the order left, right, back, front in grid space.
export function fencePiece(links, level) {
  const bloom = (x, y, c) =>
    g(x, y, 1, each(5, (i) => g(0, 0, 1, oval(0, -4, 3.2, 4, c), i * 72)) + oval(0, 0, 3, 3, '#ffe054'));
  let body = '';
  for (const side of links.length ? links : [0, 1]) {
    const [dx, dy] = [
      [-19, -11.5],
      [19, 11.5],
      [19, -11.5],
      [-19, 11.5]
    ][side];
    const rail = (h, c, w) => line(`M0 ${-h}l${dx} ${dy}`, c, w);
    if (level === 28) {
      body +=
        rail(7, '#293d69', 7) +
        rail(7, '#efa04b', 3) +
        rail(27, '#593f43', 7) +
        rail(28, '#ffcf55', 4) +
        line(`M${dx * 0.63} ${dy * 0.63 - 8}v-19`, '#344776', 4) +
        star(dx * 0.63, dy * 0.63 - 17, 0.4, cream);
    } else if (level === 24) {
      body +=
        rail(13, '#227454', 18) +
        rail(22, '#49a952', 13) +
        rail(28, '#9bd75d', 5) +
        oval(dx * 0.6, dy * 0.6 - 18, 7, 7, '#74be43') +
        bloom(dx * 0.66, dy * 0.66 - 22, dx > 0 ? '#fff8cc' : '#ff85ac');
    } else body += rail(7, '#a06b48', 8) + rail(8, '#fff8db', 5) + rail(17, '#a06b48', 8) + rail(18, '#fff8db', 5);
  }
  if (level === 28)
    return (
      body +
      r(-6, -37, 12, 40, 3, '#293867') +
      r(-8, -6, 16, 7, 2, '#fab349') +
      r(-8, -36, 16, 5, 2, gold) +
      oval(0, -43, 16, 16, '#ffdf5c66') +
      star(0, -43, 1.1, '#b66424') +
      star(0, -43, 0.96, gold) +
      star(0, -43, 0.65, '#ffffcf')
    );
  if (level === 24)
    return (
      body +
      r(-5, -29, 10, 31, 3, '#925d39') +
      oval(0, -27, 11, 11, '#30944d') +
      oval(-6, -19, 6, 10, '#69bf4d') +
      bloom(1, -30, '#ff477b') +
      bloom(5, -14, '#ffd1db')
    );
  return (
    body +
    r(-5, -22, 10, 24, 3, '#fffbe3', 'stroke="#a66b3e" stroke-width="2"') +
    p('M-6 -19L0 -27L6 -19Z', '#ffce73', '#af7443', 1.4)
  );
}

export {
  g,
  r,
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
  rose
};
