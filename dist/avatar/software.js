// Orthographic depth buffer for devices without WebGL. Painter sorting loses
// the thin layers (eyes, hems and embroidery) where they meet curved surfaces.
import { Vector3, Matrix3, Matrix4 } from '../dino/three.js';

export function paint(canvas, scene, camera) {
  const { width: w, height: h } = canvas,
    ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h),
    out = image.data,
    depth = new Float32Array(w * h).fill(Infinity);
  camera.updateMatrixWorld();
  scene.updateMatrixWorld();
  const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const point = new Vector3(),
    normal = new Vector3(),
    light = new Vector3(-0.43, 0.64, 0.59).normalize();
  scene.traverseVisible((m) => {
    if (!m.isMesh) return;
    const mat = new Matrix4().multiplyMatrices(vp, m.matrixWorld),
      norm = new Matrix3().getNormalMatrix(m.matrixWorld);
    const { position, normal: n, uv } = m.geometry.attributes,
      idx = m.geometry.index;
    const tint = m.material.color.getHex(),
      tile = m.material.map?.isCanvasTexture && m.material.map.image;
    const texture = tile && tile.getContext('2d').getImageData(0, 0, tile.width, tile.height).data;
    const vs = [];
    for (let j = 0; j < position.count; j++) {
      point.fromBufferAttribute(position, j).applyMatrix4(mat);
      normal.fromBufferAttribute(n, j).applyMatrix3(norm).normalize();
      vs.push({
        idx: 3 * j,
        x: ((1 + point.x) * w) / 2,
        y: ((1 - point.y) * h) / 2,
        z: point.z,
        k: 0.802 + 0.236 * normal.dot(light),
        u: uv?.getX(j),
        v: uv?.getY(j),
      });
    }
    for (let i = 0; i < (idx?.count ?? vs.length); i += 3) {
      const a = vs[idx ? idx.getX(i) : i],
        b = vs[idx ? idx.getX(i + 1) : i + 1],
        c = vs[idx ? idx.getX(i + 2) : i + 2];
      const bx = b.x - a.x,
        by = b.y - a.y,
        cx = c.x - a.x,
        cy = c.y - a.y,
        area = bx * cy - by * cx;
      if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y, c.y)));
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const dx = x + 0.5 - a.x,
            dy = y + 0.5 - a.y;
          const v = (dx * cy - dy * cx) / area,
            t = (bx * dy - by * dx) / area,
            u = 1 - v - t;
          if (u < 0 || v < 0 || t < 0) continue;
          const j = y * w + x,
            z = u * a.z + v * b.z + t * c.z;
          if (z >= depth[j]) continue;
          if (texture) {
            const px = Math.round((tile.width - 1) * (u * a.u + v * b.u + t * c.u)),
              py = Math.round((tile.height - 1) * (1 - u * a.v - v * b.v - t * c.v));
            const k = (py * tile.width + px) * 4;
            if (texture[k + 3] < 90) continue;
            for (let channel = 0; channel < 3; channel++) out[j * 4 + channel] = texture[k + channel];
          } else if (m.material.vertexColors) {
            const colors = m.geometry.attributes.color.array;
            for (let ch = 0; ch < 3; ch++) {
              const k = u * colors[a.idx + ch] + v * colors[b.idx + ch] + t * colors[c.idx + ch];
              out[j * 4 + ch] = ((tint >> (16 - ch * 8)) & 255) * Math.sqrt(k) * (u * a.k + v * b.k + t * c.k);
            }
          } else {
            const k = u * a.k + v * b.k + t * c.k;
            out[j * 4] = (tint >> 16) * k;
            out[j * 4 + 1] = ((tint >> 8) & 255) * k;
            out[j * 4 + 2] = (tint & 255) * k;
          }
          depth[j] = z;
          out[j * 4 + 3] = 255;
        }
    }
  });
  ctx.putImageData(image, 0, 0);
}
