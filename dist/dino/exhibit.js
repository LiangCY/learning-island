import * as T from './three.js';
import { specimen, ivory, newBone, releaseSpecimens } from './skeleton.js';
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-4, 4, 2, -2, 0.1, 60);
cam.position.z = 25;
scene.add(new T.HemisphereLight(0xfff7e6, 0x63452b, 1.52));
for (const [p, c, power] of [
  [[-4, 6, 3], 0xffedce, 2.19],
  [[1, 4, -4], 0xa1fff7, 3.3],
  [[3, 0.1, 1], 0xffac54, 0.53],
]) {
  let light = new T.DirectionalLight(c, power);
  light.position.set(...p);
  scene.add(light);
}
const canvas = document.createElement('canvas');
let renderer;
try {
  const context =
    canvas.getContext('webgl2', { alpha: true, antialias: true }) ||
    canvas.getContext('webgl', { alpha: true, antialias: true });
  if (context) renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
} catch (error) {
  console.warn('切换到平面展台', error);
}
const software = renderer ? null : await import('./flat.js');
renderer?.setPixelRatio(Math.min(2, devicePixelRatio));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pivot = new T.Group();
scene.add(pivot);
let box, frame, drag, stone, shards;
function paint() {
  if (renderer) renderer.render(scene, cam);
  else if (canvas.isConnected) software.paint(canvas, scene, cam, stone);
}
function resize() {
  if (!canvas.isConnected || !box) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  if (renderer) renderer.setSize(w, h, false);
  else {
    canvas.width = w;
    canvas.height = h;
  }
  const size = box.getSize(new T.Vector3());
  const stage = canvas.parentNode.classList.contains('stage');
  const breadth = stage ? size.x : Math.hypot(size.x, size.z);
  const half = Math.max((breadth * h) / w, size.y, (size.z * h) / w) * (stage ? 0.54 : 0.61);
  pivot.position.y = stage ? size.y / 2 - half * 0.923 : 0;
  cam.top = half;
  cam.bottom = -half;
  cam.left = (-half * w) / h;
  cam.right = -cam.left;
  cam.updateProjectionMatrix();
  paint();
}
new ResizeObserver(resize).observe(canvas);
function set(target, obj, angle, tilt) {
  cancelAnimationFrame(frame);
  drag = null;
  if (stone) {
    stone.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
    stone = null;
  }
  pivot.clear();
  pivot.rotation.set(tilt, angle, 0, 'YXZ');
  pivot.scale.setScalar(1);
  box = new T.Box3().setFromObject(obj);
  obj.position.sub(box.getCenter(new T.Vector3()));

  pivot.add(obj);
  target.prepend(canvas);
  resize();
}
function animate(ms, fn, done) {
  cancelAnimationFrame(frame);
  const start = performance.now();
  function tick(t) {
    const p = reduce.matches || !renderer ? 1 : Math.min(1, (t - start) / ms);
    fn(p);
    paint();
    if (p < 1) frame = requestAnimationFrame(tick);
    else done?.();
  }
  tick(start);
}
export function turn(angle) {
  pivot.rotation.y += angle;
  paint();
}
canvas.onpointerdown = (e) => {
  if (stone || !renderer) return;
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, pivot.rotation.y, pivot.rotation.x];
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  pivot.rotation.y = drag[2] + (e.clientX - drag[0]) * 0.012;
  pivot.rotation.x = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.005, -0.32, 0.32);
  paint();
};
canvas.onlostpointercapture = () => (drag = null);
export function display(target, i, mask, arrival = -1, done) {
  const model = specimen(i, mask);
  set(target, model, 0.28, 0.045);
  if (!renderer) {
    const hint = target.parentElement.querySelector('.controls span');
    if (hint) hint.textContent = '点击转动';
  }
  if (arrival < 0) return;
  const part = model.children[arrival];
  part.material = newBone;
  const size = box.getSize(new T.Vector3());
  animate(
    1250,
    (p) => {
      part.position.y = size.y * 0.5 * Math.pow(1 - Math.min(1, p * 1.5), 3);
      part.rotation.y = part.position.y * 0.35;
      if (p > 0.86) part.material = ivory;
    },
    done,
  );
}
export function showPart(target, i, k) {
  const piece = specimen(i, 63).children[k];
  piece.material = newBone;
  set(target, piece, 0.35, 0.06);
  animate(1000, (p) => {
    pivot.rotation.y = 0.35 - 1.95 * (1 - p) ** 3;
    pivot.scale.setScalar(0.5 + 0.5 * (1 - (1 - p) ** 3));
    if (p > 0.72) piece.material = ivory;
  });
}
// All wedges share their original vertices. Separating the wedges reveals a luminous core.
export function rock(target) {
  const stoneGroup = new T.Group();
  const g = new T.IcosahedronGeometry(1, 2);
  const points = g.attributes.position;
  shards = [];
  const read = (n) => {
    let p = new T.Vector3().fromBufferAttribute(points, n);
    p.multiplyScalar(1 + 0.095 * Math.sin(9 * p.x + 5 * p.y + 8 * p.z));
    p.x *= 1.12;
    p.y *= 0.92;
    return p;
  };
  for (let j = 0; j < points.count; j += 3) {
    const a = read(j),
      b = read(j + 1),
      c = read(j + 2),
      d = new T.Vector3();
    const face = new T.BufferGeometry().setFromPoints([a, b, c, d, b, a, d, c, b, d, a, c]);
    face.computeVertexNormals();
    const mesh = new T.Mesh(
      face,
      new T.MeshStandardMaterial({
        color: new T.Color(0xb47842).multiplyScalar(0.65 + Math.sin(j) * 0.22),
        flatShading: true,
        side: T.DoubleSide,
      }),
    );
    mesh.material.onBeforeCompile = rockSurface;
    const dir = a.clone().add(b).add(c).normalize();
    mesh.userData.dir = dir;
    mesh.userData.speed = 0.76 + 0.39 * Math.sin(j * 17.18) ** 2 + 0.12 * Math.cos(j);
    mesh.userData.spin = (Math.sin(j * 12.1) + 0.22) * 3.4;
    shards.push(mesh);
    stoneGroup.add(mesh);
  }
  g.dispose();
  const core = new T.Mesh(new T.IcosahedronGeometry(0.74, 3), new T.MeshBasicMaterial({ color: 0xffdb73 }));
  stoneGroup.add(core);
  set(target, stoneGroup, 0.12, 0.08);
  stone = stoneGroup;
  animate(620, (t) => {
    pivot.rotation.y = 0.12 + 0.83 * (1 - t) ** 3;
  });
}
export function strike(n, done) {
  const breaking = n === 3;
  const gaps = [0, 0.041, 0.102];
  animate(
    breaking ? 980 : 440,
    (t) => {
      // Hold the impact, open the seams, then scatter fragments with gravity and spin.
      const u = Math.max(0, (t - 0.24) / 0.76);
      const pulse = Math.sin(Math.min(1, u * 3.2) * Math.PI);
      pivot.rotation.y = 0.12;
      pivot.rotation.z = 0.07 * Math.sin(u * 22) * (1 - u) ** 2;
      pivot.scale.setScalar(1 - 0.06 * pulse);
      const burst = breaking ? Math.max(0, (u - 0.27) / 0.73) : 0;
      const gap = breaking ? 0.102 + u * 0.14 : T.MathUtils.lerp(gaps[n - 1], gaps[n], 1 - (1 - u) ** 3);
      for (const m of shards) {
        const { dir, speed, spin } = m.userData;
        m.position.copy(dir).multiplyScalar(speed * (gap + burst * 2.35));
        m.position.y += burst * 0.53 - 1.82 * burst ** 2;
        m.rotation.set(burst * spin * 0.29, burst * spin, burst * spin * 0.5);
        m.scale.setScalar(1 - burst ** 2);
        m.material.emissive.setHex(0xff992a).multiplyScalar(pulse * 0.32 + burst * 0.52);
      }
      const core = stone.children.at(-1);
      core.scale.setScalar((1 + gap) * (1 - burst ** 3));
      core.material.color.setRGB(1, 0.52 + gap, 0.095 + 0.8 * burst);
    },
    done,
  );
}

// Object-space grain stays attached to each wedge after it breaks.
function rockSurface(shader) {
  shader.vertexShader =
    'varying vec3 rockPos;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrockPos=position;');
  shader.fragmentShader =
    'varying vec3 rockPos;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec2 p=rockPos.xy+vec2(.12,-.06);
    float grain=fract(sin(dot(floor(p*410.),vec2(31.742,18.371)))*1541.343);
    float layer=sin(p.y*71.+5.*sin(p.x*4.)+3.*rockPos.z+grain);
    float veins=abs(sin(p.x*9.+2.*sin(p.y*11.)+layer*.26+rockPos.z*6.));
    diffuseColor.rgb*=.69+.49*grain+.11*layer+.19*veins;
    if(veins<.09)diffuseColor.rgb*=vec3(1.39,1.3,1.09);
    if(rockPos.z>0.){
      float r=length(p);
      float angle=atan(p.y,p.x);
      float spiral=fract((log(max(.01,r))/.205-angle+1.65)/6.283185);
      float rim=smoothstep(.02,.13,spiral)*(1.-smoothstep(.88,.97,spiral));
      float ribs=.5+.5*cos(28.*angle+spiral*3.);
      float extent=1.-smoothstep(.545,.60,r+.065*sin(angle+.25));
      float depth=rim*(.69+.29*ribs)+.16*grain;
      vec3 shell=mix(vec3(.15,.052,.012),vec3(.97,.59,.21),depth);
      diffuseColor.rgb=mix(diffuseColor.rgb,shell,extent);
    }
  `,
    );
}

export function release() {
  cancelAnimationFrame(frame);
  if (stone)
    stone.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
  stone = shards = drag = box = null;
  pivot.clear();
  releaseSpecimens();
  canvas.remove();
  renderer?.renderLists.dispose();
}
