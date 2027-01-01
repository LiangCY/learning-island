// Shapes share the doll's head, arm and torso coordinates so they follow body adjustments.
import * as T from '../dino/three.js';

const pearl = '#fff6dc',
  gold = '#eab657',
  leaf = '#478763',
  red = '#d52549';
const sides = [-1, 1];
export const costumes = {
  wisteria: { top: '#ae77ce', bottom: '#8456b2', shoes: '#d2abdb' },
  jelly: { top: '#8ad9e6', bottom: '#7aafd8', shoes: '#51b4c8' },
  berry: { top: '#f58296', bottom: '#eb4c68', shoes: '#c42640' },
  bamboo: { top: '#175845', bottom: '#293434', shoes: '#423237' },
};

export function costume(id, low, { ball, dress, path, hoop, sign, bead, ribbon, mesh, polish, ring, lock }) {
  const colors = costumes[id];
  function strawberry(x, y, z, r) {
    ball(red, x, y, z, r * 0.8, r, r * 0.73);
    for (const s of sides)
      ball(leaf, x + s * r * 0.39, y + r * 0.85, z + r * 0.26, r * 0.55, r * 0.22, r * 0.32, s * 0.3);
    if (!low)
      for (const [u, v] of [
        [-0.36, 0.26],
        [0.34, 0.23],
        [0, -0.32],
      ])
        ball(pearl, x + u * r, y + v * r, z + 0.65 * r, 0.095 * r);
  }
  function hat() {
    if (id === 'wisteria') {
      const silver = '#f5d8a9';
      hoop(silver, 0, 1.013, 0.088, 0.797, 0.045).rotation.x = Math.PI / 2;
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.23,
          y = 1.51 - 0.12 * Math.abs(j),
          z = 0.886 - x * x * 0.65;
        for (const s of sides) path(silver, 0.022, [x, 1.02, z], [x + s * 0.12, (1.08 + y) / 2, z], [x, y, z]);
        bead(j % 2 ? pearl : '#c188f6', x, y, z, 0.057);
      }
      bead('#8a54c0', 0, 1.231, 0.899, 0.089);
      for (let j = 0; j < 6; j++) {
        const x = 0.52 + j * 0.104,
          y = 1.03 - j * 0.139,
          z = 0.847 - j * 0.059;
        sign('flower', j % 2 ? '#bd77dc' : '#f4c4fd', x, y, z, 0.182 - j * 0.011);
        bead(gold, x, y, z + 0.073, 0.032);
      }
      for (let j = 0; j < 3; j++) bead('#bd92f3', 1.064, 0.247 - 0.101 * j, 0.46, 0.066 - j * 0.01);
    } else if (id === 'jelly') {
      polish(
        mesh(
          new T.SphereGeometry(1, low ? 20 : 48, 18, 0, Math.PI * 2, 0, Math.PI / 2),
          '#83d8e5',
          0,
          0.765,
          0,
          1.37,
          0.918,
          1.316,
        ),
      );
      ring(14, (t, i) => {
        const x = Math.sin(t),
          z = Math.cos(t);
        const lobe = ball(i % 2 ? '#b4b5f6' : '#b4ecf0', 1.185 * x, 0.782, 1.175 * z, 0.337, 0.259, 0.23);
        lobe.rotation.y = t;
        bead(pearl, x * 1.395, 0.753, z * 1.383, 0.052);
        if (!low) {
          path(
            '#e2fbff',
            0.014,
            ...[0, 0.3, 0.6, 0.9, 1.2, 1.46].map((u) => [
              1.379 * x * Math.cos(u),
              0.765 + 0.926 * Math.sin(u),
              1.327 * z * Math.cos(u),
            ]),
          );
          bead(pearl, x * 1.202, 1.245, z * 1.145, 0.035);
        }
      });
      for (const s of sides)
        for (let j = 0; j < 2; j++) {
          const x = s * (1.27 - j * 0.154),
            y = -0.59 + j * 0.25,
            z = 0.31 + j * 0.4;
          path(gold, 0.012, [x, 0.7, z], [x - s * 0.043, 0.17, z], [x, y, z]);
          for (let k = 0; k < 6; k++)
            bead(pearl, x - s * 0.04 * Math.sin(k * 0.63), 0.6 - (k * (0.6 - y)) / 5, z, 0.045);
          polish(ball('#84d3ee', x, y - 0.113, z, 0.074, 0.106, 0.074));
        }
      ribbon('#f7a5bf', 0.858, 0.866, 1.179, 0.247);
    } else if (id === 'berry') {
      dress(
        pearl,
        [
          [0.73, 1.02],
          [0.78, 1.1],
          [1.064, 1.14],
          [1.1, 1.03],
        ],
        1,
      );
      dress(
        '#ef4864',
        [
          [0.818, 1.122],
          [0.908, 1.135],
        ],
        1,
      );
      ball(pearl, 0, 1.28, 0, 1.123, 0.546, 1.12);
      ring(10, (t) => ball('#fff1df', Math.sin(t) * 0.86, 1.287, Math.cos(t) * 0.86, 0.466, 0.473, 0.461));
      strawberry(0.705, 0.97, 0.971, 0.18);
      sign('flower', pearl, 0.96, 0.862, 0.852, 0.151);
      bead(gold, 0.96, 0.862, 0.92, 0.039);
    } else {
      dress(
        '#d6a251',
        [
          [0.624, 1.72],
          [0.68, 1.742],
          [1.249, 0.41],
          [1.303, 0],
        ],
        1,
      );
      hoop('#86602d', 0, 0.655, 0, 1.732, 0.036).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++)
        hoop('#b87832', 0, 1.238 - 0.101 * i, 0, 0.46 + 0.236 * i, 0.013).rotation.x = Math.PI / 2;
      ring(low ? 12 : 32, (t) =>
        path(
          '#ffcf74',
          0.012,
          [0.35 * Math.sin(t), 1.283, 0.35 * Math.cos(t)],
          [1.734 * Math.sin(t), 0.674, 1.734 * Math.cos(t)],
        ),
      );
      ball('#235842', 0, 1.291, 0, 0.275, 0.111, 0.275);
      path('#936537', 0.021, [-1.31, 0.66, 1.04], [-1.31, -0.098, 1.04]);
      bead(gold, -1.31, 0.311, 1.04, 0.084);
      bead('#75bc83', -1.31, 0.136, 1.04, 0.123);
      dress(
        '#255f47',
        [
          [-0.574, 0.108],
          [-0.113, 0.051],
          [-0.082, 0],
        ],
        1,
        -1.31,
      ).position.z = 1.04;
    }
  }
  function sleeves() {
    if (id === 'bamboo') {
      dress(
        pearl,
        [
          [-1.053, 0.289],
          [-1.026, 0.31],
          [-0.513, 0.239],
          [-0.187, 0.219],
        ],
        1,
      );
      dress(
        leaf,
        [
          [-1.026, 0.316],
          [-0.98, 0.31],
        ],
        1,
      );
      for (let j = 0; j < 3; j++)
        ball(
          leaf,
          0.064 * j - 0.09,
          -0.78 + j * 0.092,
          0.283 - j * 0.013,
          0.034,
          0.092,
          0.018,
          j % 2 ? 0.51 : -0.64,
        );
    } else {
      ball(id === 'jelly' ? '#bfddfa' : colors.top, 0, -0.131, 0, 0.29, 0.332, 0.285);
      if (id === 'jelly') {
        ball('#cbdef4', 0, -0.56, 0, 0.244, 0.439, 0.238);
        ball('#74cfdb', 0, -0.939, 0, 0.177, 0.079, 0.173);
      }
      ring(10, (t) => ball(pearl, 0.206 * Math.sin(t), -0.42, 0.206 * Math.cos(t), 0.039));
    }
  }
  function tier(y, width, top, radius, c, trim) {
    const slope = (width - radius) / (top - y);
    const drape = (m) => {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const angle = Math.atan2(p.getX(i), p.getZ(i));
        p.setY(i, p.getY(i) + (0.046 * (1 - Math.cos(8 * angle)) * (top - p.getY(i))) / (top - y));
      }
      m.geometry.computeVertexNormals();
    };
    drape(
      dress(
        c,
        [
          [y + 0.023, width - 0.063],
          [y, width],
          [y + 0.075, width - 0.075 * slope],
          [top, radius],
        ],
        0.69,
        0,
        0.036,
      ),
    );
    drape(
      dress(
        trim,
        [
          [y - 0.006, width + 0.003],
          [y + 0.026, width + 0.003 - 0.026 * slope],
        ],
        0.691,
        0,
        0.036,
      ),
    );
  }
  function body() {
    if (id === 'wisteria') {
      tier(0.47, 1.123, 1.42, 0.509, '#925bbd', '#ebcaff');
      tier(0.734, 1.041, 1.531, 0.525, '#b579d7', '#f7d6f6');
      tier(1.03, 0.915, 1.665, 0.533, '#cd96e9', pearl);
      tier(1.297, 0.754, 1.732, 0.536, '#deb4f6', pearl);
      for (const s of sides)
        for (let j = 0; j < 5; j++) {
          const x = s * (0.18 + 0.09 * j),
            y = 1.59 - 0.16 * j + (s === 1 ? 0.09 : 0),
            z = 0.46 + 0.034 * j;
          sign('flower', j % 2 ? '#fcd1fd' : '#b268db', x, y, z, 0.126);
          bead(gold, x, y, z + 0.055, 0.026);
        }
      ribbon('#efd1f8', 0, 1.733, 0.437, 0.194);
      for (let j = -4; j <= 4; j++) bead(pearl, j * 0.089, 2.14 + 0.013 * j * j, 0.42 - 0.006 * j * j, 0.038);
      bead('#8f4cb5', 0, 2.065, 0.432, 0.069);
    } else if (id === 'jelly') {
      tier(0.85, 0.846, 1.404, 0.529, '#70cedc', pearl);
      tier(1.073, 0.825, 1.62, 0.52, '#a294dd', '#f9cbff');
      tier(1.329, 0.73, 1.83, 0.509, '#59bace', pearl);
      tier(1.869, 0.677, 2.402, 0.448, '#b3b4ed', pearl);
      for (const s of sides)
        for (let j = 0; j < 4; j++)
          bead(pearl, s * (0.245 + j * 0.089), 1.198 + 0.063 * Math.sin(j), 0.556 - 0.021 * j, 0.031);
      for (const s of sides) {
        path(pearl, 0.012, [s * 0.39, 1.014, 0.543], [s * 0.438, 1.12, 0.529], [s * 0.417, 1.29, 0.468]);
        path(pearl, 0.011, [s * 0.429, 1.093, 0.537], [s * 0.522, 1.146, 0.475], [s * 0.55, 1.234, 0.437]);
        bead('#f8ca93', s * 0.418, 1.296, 0.471, 0.029);
      }
      for (let j = -2; j <= 2; j++) ball('#ffdb96', j * 0.061, 2.133, 0.498, 0.05, 0.136, 0.062, -0.27 * j);
      bead(pearl, 0, 1.964, 0.512, 0.073);
    } else if (id === 'berry') {
      tier(0.819, 0.827, 1.625, 0.53, '#dc3e5a', pearl);
      tier(0.955, 0.845, 1.714, 0.536, '#ff90a0', pearl);
      ball(pearl, 0, 1.385, 0.438, 0.545, 0.451, 0.09).rotation.x = -0.297;
      for (let j = -5; j <= 5; j++) {
        const t = j * 0.263;
        ball(
          pearl,
          0.501 * Math.sin(t),
          1.398 - 0.414 * Math.cos(t),
          0.481 + 0.097 * Math.cos(t),
          0.079,
          0.079,
          0.035,
        );
      }
      ball('#f5939b', 0.179, 1.455, 0.549, 0.183, 0.158, 0.048);
      strawberry(0.18, 1.458, 0.593, 0.103);
      for (let j = -2; j <= 2; j++) {
        const t = j * 0.385;
        sign(
          'flower',
          j % 2 ? '#ec7d88' : '#f6b233',
          0.407 * Math.sin(t),
          1.414 - 0.319 * Math.cos(t),
          0.528 + 0.086 * Math.cos(t),
          0.06,
        );
      }
      for (const s of sides)
        path(pearl, 0.052, [s * 0.27, 1.66, 0.414], [s * 0.31, 2.11, 0.332], [s * 0.402, 2.366, 0.266]);
      ribbon(red, 0, 2.194, 0.453, 0.228);
      for (const s of sides) bead(gold, s * 0.28, 1.895, 0.402, 0.049);
      // A miniature cake on a handled dessert stand.
      path(gold, 0.032, [0.853, 1.069, 0.248], [1.077, 1.73, 0.248]);
      ball(pearl, 1.077, 1.716, 0.248, 0.359, 0.044, 0.353);
      for (let j = 0; j < 3; j++)
        ball(j === 1 ? red : '#ffcf8c', 1.077, 1.8 + j * 0.075, 0.248, 0.223, 0.064, 0.223);
      ring(7, (t) => ball(pearl, 1.077 + 0.149 * Math.sin(t), 2.015, 0.248 + 0.149 * Math.cos(t), 0.078));
      strawberry(1.077, 2.119, 0.248, 0.13);
    } else {
      dress(
        '#144e40',
        [
          [0.846, 0.774],
          [1.68, 0.552],
        ],
        0.74,
      );
      dress(
        gold,
        [
          [0.843, 0.785],
          [0.884, 0.773],
        ],
        0.74,
      );
      for (const s of sides) {
        path(
          s === 1 ? '#84bf86' : pearl,
          0.076,
          [s * 0.312, 2.391, 0.308],
          [s * 0.028, 2.055, 0.439],
          [-s * 0.257, 1.739, 0.373],
        );
        path(gold, 0.012, [s * 0.312, 2.391, 0.388], [s * 0.028, 2.055, 0.516], [-s * 0.257, 1.739, 0.453]);
      }
      dress(
        '#372d29',
        [
          [1.537, 0.612],
          [1.743, 0.566],
        ],
        0.84,
      );
      dress(
        gold,
        [
          [1.595, 0.61],
          [1.635, 0.605],
        ],
        0.853,
      );
      bead('#79c994', 0.256, 1.612, 0.495, 0.111);
      path(gold, 0.016, [0.256, 1.605, 0.516], [0.323, 1.232, 0.558]);
      bead(pearl, 0.323, 1.238, 0.558, 0.057);
      // Brush-like strokes on the coat and across the fan.
      function bamboo(x, y, z, scale, c) {
        const p = (u, v) => [x + u * scale, y + v * scale, z];
        path(c, 0.009 * scale, p(-0.17, -0.26), p(-0.03, 0.05), p(0.19, 0.22));
        for (const [u, v, du, dv] of [
          [-0.08, -0.03, -0.15, 0.19],
          [-0.08, -0.03, 0.2, -0.06],
          [-0.01, 0.06, -0.05, 0.19],
          [0.07, 0.13, 0.19, -0.04],
          [0.07, 0.13, 0.05, -0.17],
          [0.14, 0.18, 0.12, 0.07],
        ]) {
          lock(c, 0.021 * scale, [p(u, v), p(u + du * 0.45, v + dv * 0.59 + 0.025), p(u + du, v + dv)]);
        }
      }
      bamboo(-0.224, 1.195, 0.53, 1, '#dbd48c');
      // The pivot is in the closed hand, the ribs spread above the wrist.
      const pivot = [0.91, 1.247, 0.251];
      const fan = mesh(new T.RingGeometry(0.284, 0.87, 32, 1, 0.233, 1.918), pearl, ...pivot);
      fan.position.z -= 0.018;
      mesh(new T.RingGeometry(0.827, 0.874, 32, 1, 0.233, 1.918), gold, ...pivot);
      for (let j = 0; j <= 10; j++) {
        const t = 0.233 + j * 0.1918;
        path('#b27c46', 0.011, pivot, [0.91 + 0.831 * Math.cos(t), 1.247 + 0.831 * Math.sin(t), 0.252]);
      }
      bamboo(1.246, 1.747, 0.277, 0.77, leaf);
      ball('#dd6241', 1.083, 1.878, 0.276, 0.062, 0.062, 0.012);
      path('#885325', 0.035, [0.838, 1.047, 0.246], [1.014, 1.521, 0.25]);
    }
  }
  return { hat, sleeves, body };
}
