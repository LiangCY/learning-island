import { BufferGeometry, Float32BufferAttribute } from '../dino/three.js';

// One continuous surface per pose. Cache the four templates, not the material
// or the GPU buffers, which belong to a particular wardrobe tile.
const forms = new Map();
export function handMesh(grip, low) {
  const key = Number(grip) + 2 * Number(low);
  if (!forms.has(key)) forms.set(key, sculpt(grip, low));
  return forms.get(key).clone();
}

function sculpt(grip, low) {
  const step = low ? 0.0189 : 0.008;
  const n = 2 * Math.ceil(0.318 / step),
    plane = n * n;
  const field = new Float32Array(plane * n).fill(1);
  // Blend tapered segments only where the joints meet. Fingertips stay separate.
  function sweep(blend, ...points) {
    for (let j = 1; j < points.length; j++) {
      const [x, y, z, r] = points[j - 1],
        [u, v, w, q] = points[j];
      const a = u - x,
        b = v - y,
        c = w - z,
        length = a * a + b * b + c * c;
      const pad = Math.max(r, q) + blend + step;
      const start = (p, t) => Math.floor((Math.min(p, t) - pad) / step) + n / 2;
      const end = (p, t) => Math.ceil((Math.max(p, t) + pad) / step) + n / 2;
      for (let k = start(z, w); k <= end(z, w); k++)
        for (let h = start(y, v); h <= end(y, v); h++)
          for (let i = start(x, u); i <= end(x, u); i++) {
            const dx = (i - n / 2) * step - x,
              dy = (h - n / 2) * step - y,
              dz = (k - n / 2) * step - z;
            const t = Math.max(0, Math.min(1, (dx * a + dy * b + dz * c) / length));
            const d = Math.sqrt((dx - t * a) ** 2 + (dy - t * b) ** 2 + (dz - t * c) ** 2) - r - (q - r) * t;
            const index = i + n * h + plane * k,
              old = field[index];
            field[index] = Math.min(old, d) - Math.max(0, blend - Math.abs(old - d)) ** 2 / (4 * blend);
          }
    }
  }
  if (grip) {
    // The shaft is the Y axis. Four curled fingers enclose it opposite the thumb.
    sweep(0.028, [-0.111, 0.064, -0.128, 0.086], [-0.064, 0.018, -0.096, 0.093], [0.032, -0.018, -0.082, 0.073]);
    sweep(0.024, [0.007, 0.058, -0.093, 0.064], [0.012, -0.067, -0.086, 0.052]);
    for (let j = 0; j < 4; j++) {
      const y = 0.081 - 0.054 * j,
        r = 0.031 - j * 0.001;
      sweep(
        0.011,
        [0.019, y, -0.084, r * 1.36],
        [0.077, y, -0.041, r * 1.27],
        [0.069, y - 0.006, 0.028, r * 1.12],
        [0.034, y - 0.011, 0.063, r],
        [-0.029 + j * 0.006, y - 0.013, 0.065, r * 0.96],
      );
    }
    sweep(
      0.022,
      [-0.066, 0.044, -0.068, 0.061],
      [-0.083, 0.077, -0.001, 0.046],
      [-0.064, 0.057, 0.067, 0.039],
      [-0.008, 0.028, 0.1, 0.035],
    );
  } else {
    sweep(0.029, [0, 0.063, 0, 0.095], [0, -0.036, 0, 0.094], [0, -0.103, 0, 0.068]);
    sweep(0.022, [-0.062, -0.084, 0, 0.064], [0.066, -0.079, 0, 0.058]);
    sweep(0.022, [-0.069, -0.042, 0.027, 0.055], [-0.123, -0.079, 0.039, 0.044], [-0.159, -0.125, 0.063, 0.035]);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.057,
        r = 0.0325 - 0.001 * j,
        len = [0.116, 0.127, 0.111, 0.085][j];
      const curl = 0.021 + j * 0.009;
      sweep(
        0.012,
        [x * 0.84, -0.094, 0.002, r * 1.26],
        [x, -0.12 - len * 0.32, 0.006, r * 1.06],
        [x * 1.014, -0.121 - len * 0.74, curl * 0.44, r],
        [x * 1.048, -0.111 - len, curl, r * 0.94],
      );
    }
  }
  // Surface nets: a vertex per crossing cell, a quad around each crossed edge.
  const vertices = [],
    indices = [],
    cells = new Int32Array(field.length),
    strides = [1, n, plane];
  const corners = [0, 1, n, n + 1, plane, plane + 1, plane + n, plane + n + 1];
  for (let z = 0; z < n - 1; z++)
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const at = x + n * y + plane * z,
          inside = field[at] < 0;
        let j = 1;
        while (j < 8 && field[at + corners[j]] < 0 === inside) j++;
        if (j === 8) continue;
        const centre = [0, 0, 0];
        let count = 0;
        for (let k = 0; k < 8; k++) {
          const value = field[at + corners[k]];
          for (let axis = 0; axis < 3; axis++) {
            if (k & (1 << axis)) continue;
            const next = field[at + corners[k] + strides[axis]];
            if (value < 0 === next < 0) continue;
            centre[0] += k & 1;
            centre[1] += (k >> 1) & 1;
            centre[2] += k >> 2;
            centre[axis] += value / (value - next);
            count++;
          }
        }
        const a = (cells[at] = vertices.length / 3);
        vertices.push(
          (x + centre[0] / count - n / 2) * step,
          (y + centre[1] / count - n / 2) * step,
          (z + centre[2] / count - n / 2) * step,
        );
        for (let i = 0; i < 3; i++) {
          if (field[at + strides[i]] < 0 === inside) continue;
          const b = at - strides[(i + 1) % 3],
            d = at - strides[(i + 2) % 3],
            c = cells[b + d - at];
          if (inside) indices.push(a, cells[b], c, a, c, cells[d]);
          else indices.push(a, c, cells[b], a, cells[d], c);
        }
      }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}
