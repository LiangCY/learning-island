import { W, origin, neighbors, roads, fences, bridge } from './state.js';
import { project } from './grid.js';
export { drawSurfaces };

// Draw in local tile coordinates with the same projection as the map and SVG props.
function drawSurfaces(ctx, paths, visible, wide) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const palette = {
    4: ['#a89983', '#efe8d2', '#ddd6c0'],
    8: ['#965b35', '#efb76f', '#f5ce84'],
    12: ['#b35a44', '#f6916c', '#ffc08b'],
    16: ['#e1b669', '#ffdf9b', '#ecc476']
  };
  const shape = (points) => {
    ctx.beginPath();
    points.forEach(([u, v, z], i) => ctx[i ? 'lineTo' : 'moveTo'](...project(u, v, z)));
  };
  const edge = (points, color, width) => {
    shape(points);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const face = (u, v, w, h, c, z = 0) => {
    shape([
      [u, v, z],
      [u + w, v, z],
      [u + w, v + h, z],
      [u, v + h, z]
    ]);
    ctx.fillStyle = c;
    ctx.fill();
  };
  const dot = (u, v, z, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(...project(u, v, z), r, 0, Math.PI * 2);
    ctx.fill();
  };
  function road(kind) {
    const [seam, main, light] = palette[kind];
    face(0, 0, 1, 1, wide ? main : seam);
    if (wide) return;
    if (kind === 16) {
      face(0.01, 0.01, 0.98, 0.98, main);
      for (let i = 0; i < 8; i++)
        dot(0.1 + ((i * 0.31) % 0.8), 0.12 + ((i * 0.53) % 0.8), 0, i % 3 ? 1.4 : 2, i % 2 ? light : '#fff0c2');
    } else {
      const cols = kind === 8 ? 1 : 2,
        rows = kind === 8 ? 5 : kind === 12 ? 4 : 2;
      for (let j = 0; j < rows; j++) {
        const offset = kind === 12 && j % 2 ? 0.25 : 0;
        for (let i = 0; i < cols + (offset ? 1 : 0); i++) {
          const a = Math.max(0, i / cols - offset),
            b = Math.min(1, (i + 1) / cols - offset);
          face(a + 0.014, j / rows + 0.014, b - a - 0.028, 1 / rows - 0.028, (i + j) % 2 ? light : main);
        }
      }
    }
  }
  function footbridge(n) {
    const along = neighbors(n).reduce((v, k) => v + (paths[k] & 1 ? (Math.abs(k - n) === 1 ? 1 : -1) : 0), 0);
    const flip =
      along > 0 || (!along && neighbors(n).some((k) => Math.abs(k - n) === W && roads.includes(paths[k])));
    if (flip) ctx.scale(-1, 1);
    face(0, 0.12, 1, 0.76, '#71412c', 4);
    for (let i = 0; i < 6; i++) face(i / 6, 0.12, 0.148, 0.76, i % 2 ? '#e4a35e' : '#ffd991', 6);
    for (const v of [0.13, 0.87]) {
      for (const u of [0.06, 0.94]) {
        edge(
          [
            [u, v, 2],
            [u, v, 21]
          ],
          '#8f4f36',
          5
        );
        dot(u, v, 21, 3, '#ffde80');
      }
      edge(
        [
          [0, v, 15],
          [1, v, 15]
        ],
        '#a65534',
        4
      );
      edge(
        [
          [0, v, 16],
          [1, v, 16]
        ],
        '#ffd18a',
        2
      );
    }
  }
  for (const [key, kind] of Object.entries(paths)) {
    if (kind < 4) continue;
    if (fences.includes(kind) && !wide) continue;
    const n = +key,
      [x, y] = project(...origin(n));
    if (!visible(x, y, 80)) continue;
    ctx.save();
    ctx.translate(x, y);
    if (roads.includes(kind)) road(kind);
    else if (kind === bridge) footbridge(n);
    else face(0, 0, 1, 1, '#bc8244');
    ctx.restore();
  }
  ctx.restore();
}
