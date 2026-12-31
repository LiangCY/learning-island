// A fixed-angle canvas view for devices without WebGL. Reuse the same meshes and
// keep opening and placing pieces available even with hardware acceleration off.
import { Vector3, Matrix4 } from './three.js';
export function paint(canvas, scene, camera, stone) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  camera.updateMatrixWorld();
  scene.updateMatrixWorld();
  const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const p = new Vector3(),
    normal = new Vector3(),
    light = new Vector3(-0.45, 0.7, 0.6).normalize();
  const faces = [];
  scene.traverse((m) => {
    if (!m.isMesh) return;
    const mat = new Matrix4().multiplyMatrices(vp, m.matrixWorld);
    const a = m.geometry.attributes,
      ghost = m.material.transparent;
    for (let j = 0; j < a.position.count; j += 3) {
      normal.fromBufferAttribute(a.normal, j).transformDirection(m.matrixWorld);
      if (normal.z < 0) continue;
      const face = {
        depth: 0,
        shade: Math.round((0.69 + normal.dot(light) * 0.32) * 16) / 16,
        xy: [],
        ghost,
      };
      for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(a.position, j + k).applyMatrix4(mat);
        face.depth += p.z;
        face.xy.push((1 + p.x) * w * 0.5, (1 - p.y) * h * 0.5);
      }
      face.base = stone ? m.material.color.getHex() : ghost ? 0x588483 : 0xffe5ba;
      faces.push(face);
    }
  });
  faces.sort((a, b) => b.depth - a.depth);
  ctx.lineWidth = 0.6;
  for (const { xy, base, shade } of faces) {
    ctx.fillStyle = ctx.strokeStyle =
      'rgb(' + [16, 8, 0].map((k) => Math.round(((base >> k) & 255) * shade)).join(',') + ')';
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    ctx.lineTo(xy[2], xy[3]);
    ctx.lineTo(xy[4], xy[5]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
