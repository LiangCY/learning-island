import * as T from '../dino/three.js';
import { paint } from './software.js';
import { doll, bodyScale, headCenter } from './model.js';
import { pins, sheets, groups, cut } from './catalog.js';

const canvas = document.createElement('canvas'),
  scene = new T.Scene(),
  camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 40);
let renderer;
try {
  const context =
    canvas.getContext('webgl2', { alpha: true, antialias: true }) ||
    canvas.getContext('webgl', { alpha: true, antialias: true });
  if (context) renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
} catch (e) {
  console.warn('使用兼容绘制模式', e);
}
scene.add(new T.HemisphereLight(0xfff4ee, 0xffdccb, 1.67));
for (const [x, y, z, color, power] of [
  [-4, 5, 6, 0xffece1, 1.79],
  [4, 1, 4, 0xffeee4, 0.89],
  [-3, 4, -3, 0xffe0be, 6.8],
  [2, 4, -4, 0xffefd2, 2.7],
]) {
  const light = new T.DirectionalLight(color, power);
  light.position.set(x, y, z);
  scene.add(light);
  if (x === -4 && renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    light.castShadow = true;
    light.target.position.set(0, 2.5, 0);
    scene.add(light.target);
    Object.assign(light.shadow.camera, { top: 3, bottom: -3, left: -3, right: 3, near: 0.5, far: 16 });
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.normalBias = 0.018;
    light.shadow.bias = -0.0004;
  }
}
// A depth pass softens the contacts at the hairline, chin, seams and cuffs.
// Keep the small wardrobe tiles on the single-pass path.
let stage;
function lightPortrait(width, height, span) {
  if (!stage) {
    const target = new T.WebGLRenderTarget(width, height, {
      colorSpace: T.SRGBColorSpace,
      depthTexture: new T.DepthTexture(width, height),
      samples: 4,
    });
    const uniforms = {
      photo: { value: target.texture },
      depth: { value: target.depthTexture },
      pixel: { value: new T.Vector2() },
      scale: { value: 1 },
    };
    const pass = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 st;
        void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 st;
        uniform sampler2D photo,depth;
        uniform vec2 pixel;
        uniform float scale;
        float z(vec2 p){return texture2D(depth,p).x*${(camera.far - camera.near).toFixed(2)};}
        void main(){
          vec4 color=texture2D(photo,st);
          float center=z(st);
          vec2 gradient=clamp(vec2(dFdx(center),dFdy(center))/scale,-1.65,1.65);
          if(color.a<.003)discard;
          float a=.216*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          vec2 dir=vec2(cos(a),sin(a));
          float ao=0.;
          for(int i=0;i<32;i++){
            float t=(float(i)+.5)/32.;
            float radius=.004+.143*t*t;
            float delta=center-z(st+pixel*dir*radius/scale);
            float occ=delta+radius*dot(dir,gradient);
            ao+=smoothstep(.006,radius*.92+.012,occ)*(1.-smoothstep(.059,.37,abs(delta)));
            dir=mat2(-.737,.675,-.675,-.737)*dir;
          }
          vec3 rgb=color.rgb/color.a;
          // Slight diffusion from the broad key light.
          vec4 nearby=texture2D(photo,st+pixel*vec2(-1.,0.))+texture2D(photo,st+pixel*vec2(1.,0.))
                    +texture2D(photo,st+pixel*vec2(0.,1.))+texture2D(photo,st+pixel*vec2(0.,-1.));
          rgb=mix(rgb,nearby.rgb/max(nearby.a,.01),.38);
          rgb+=.163*max(rgb-.265,0.);
          rgb*=vec3(1.,1.018,1.035);
          rgb*=exp(-ao*vec3(.043,.068,.083));
          gl_FragColor=vec4(rgb,color.a);
          #include <colorspace_fragment>
          gl_FragColor.rgb*=color.a;
        }`,
      }),
    );
    pass.frustumCulled = false;
    stage = { target, pass, uniforms };
  }
  const { target, pass, uniforms } = stage;
  target.setSize(width, height);
  uniforms.pixel.value.set(1 / width, 1 / height);
  uniforms.scale.value = span / height;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(pass, camera);
}
const images = {},
  maps = new Map();
export async function prepare(a) {
  await Promise.allSettled(
    Object.keys(sheets)
      .filter((k) => a[k] != null)
      .map((k) => {
        if (!images[k] || (images[k].complete && !images[k].naturalWidth)) {
          const img = (images[k] = new Image());
          img.src = sheets[k].src;
        }
        if (!images[k].complete || !images[k].naturalWidth) return images[k].decode();
      }),
  );
  return availableLook(a);
}
// Reward sheets are optional downloads. Never change the saved outfit when offline.
function availableLook(a) {
  let visible = a;
  for (const key of Object.keys(sheets)) {
    if (a[key] != null && !images[key]?.naturalWidth) {
      if (visible === a) visible = { ...a };
      delete visible[key];
    }
  }
  return visible;
}
function badge(key, value) {
  const id = key + value;
  if (!maps.has(id)) {
    const sheet = images[key],
      cols = sheets[key].cols,
      i = key === 'pin' ? pins.indexOf(value) : value;
    const tile = document.createElement('canvas');
    tile.width = tile.height = 192;
    tile
      .getContext('2d')
      .drawImage(
        sheet,
        ((i % cols) * sheet.width) / cols,
        (Math.floor(i / cols) * sheet.height) / 2,
        sheet.width / cols,
        sheet.height / 2,
        0,
        0,
        192,
        192,
      );
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    maps.set(id, map);
  }
  return maps.get(id);
}
function build(a, small, isolate) {
  const model = doll(a, small);
  model.traverse((m) => {
    if (!m.isMesh) return;
    if (isolate) m.visible = m.userData.layer === isolate;
    const key = m.userData.slot;
    if (key && images[key]?.naturalWidth)
      m.material = new T.MeshBasicMaterial({ map: badge(key, a[key]), alphaTest: 0.22 });
  });
  return model;
}
function release(model) {
  const resources = new Set();
  model.traverse((m) => {
    if (m.isMesh) {
      resources.add(m.geometry);
      resources.add(m.material);
    }
  });
  for (const resource of resources) resource.dispose();
}
export function focus(slot, a) {
  const f = headCenter(a);
  const scale = bodyScale(a);
  if (slot === 'portrait') return [0, f - 0.49, 1.992, 0];
  if (slot === 'eyes') return [0, f - 0.071, 1.324, 0];
  if (slot === 'body') return [0, f * 0.65, f * 1.19, 0];
  if (slot === 'pin' || slot === 'charm') return [0, 1.78 * scale, 2.361, 0];
  if (slot === 'bag') return [0, 1.81 * scale, 2.982, cut('bag', a.bag) === 9 ? -0.34 : 2.739];
  if (slot === 'hand') return [1.17, 2.283 * scale, 2.921 * scale, 0];
  if (slot === 'neck') return [0, 2.286 * scale, 1.669, 0];
  if (slot === 'earring' || slot === 'ears') return [0.655, f - 0.173, 0.778, -0.53];
  if (slot === 'hat') return [0, f + 0.421, 2.21, -0.124];
  if (slot === 'hair' || slot === 'clip' || slot === 'bang')
    return [0, f + 0.024, slot === 'hair' ? 2.22 : 1.759, -0.179];
  if (slot === 'glasses' || groups['捏脸'].includes(slot))
    return [0, f - 0.114, slot === 'face' ? 1.683 : slot === 'nose' || slot === 'mouth' ? 0.968 : 1.368, 0];
  if (slot === 'shoes' || slot === 'socks') return [0, 0.488, 1.542, -0.398];
  return [0, (slot === 'bottom' ? 1.016 : 1.872) * scale, 2.19 * Math.max(1, scale), -0.163];
}
let main, mainKey, mainBox, headBox;
export function draw(target, a, angle = 0, zoom = false, slot = '', small = false) {
  a = availableLook(a);
  const id = JSON.stringify(a);
  if (!small && id !== mainKey) {
    if (main) release(main);
    main = build(a, false);
    mainKey = id;
    mainBox = new T.Box3().setFromObject(main, true);
    headBox = null;
  }
  const isolated =
    small &&
    ['coat', 'top', 'shoes', 'socks', 'bottom', 'hat', 'glasses', 'bag', 'neck', 'hand', 'clip'].includes(slot);
  const model = small ? build(a, true, isolated ? slot : null) : main;
  const box = small ? (zoom && slot ? null : new T.Box3().setFromObject(model, true)) : mainBox;
  const ratio = target.width / target.height;
  const full = box && Math.max(box.max.y * 1.065, (2.095 * Math.max(box.max.x, -box.min.x)) / ratio);
  let [x, y, span, rot] = (zoom && focus(slot, a)) || [0, box.max.y / 2, full, 0];
  let half = span * 0.5 * (zoom && ratio < 1 ? 1 / ratio : 1);
  if (isolated) {
    rot =
      slot === 'bag' && cut('bag', a.bag) !== 9
        ? Math.PI - 0.22
        : slot === 'shoes'
          ? -0.68
          : slot === 'hat'
            ? -0.21
            : 0;
    model.rotation.y = rot;
    model.updateMatrixWorld(true);
    const bounds = new T.Box3();
    model.traverseVisible((m) => {
      if (m.isMesh) bounds.expandByObject(m, true);
    });
    const center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    x = center.x;
    y = center.y;
    half = 0.542 * Math.max(size.y, size.x / ratio, 0.112);
  } else if (small && slot === 'eyes') {
    half = 0.303;
    y += 0.079;
  } else if (slot === 'portrait' && zoom) {
    const bounds = small
      ? new T.Box3().setFromObject(model.getObjectByName('head'), true)
      : (headBox ??= new T.Box3().setFromObject(main.getObjectByName('head'), true));
    const top = Math.max(headCenter(a) + 0.964, bounds.max.y + 0.082);
    half = Math.max(
      1.105,
      (top - headCenter(a) + 1.18) / 2,
      Math.max(0.893, 1.04 * Math.max(bounds.max.x, -bounds.min.x)) / ratio,
    );
    y = top - half;
  }
  camera.left = -half * ratio;
  camera.right = half * ratio;
  camera.top = half;
  camera.bottom = -half;
  camera.position.set(x, y + (isolated && slot === 'shoes' ? 4 : slot === 'portrait' ? 0.12 : 0.661), 14);
  camera.lookAt(x, y, 0);
  camera.updateProjectionMatrix();
  model.rotation.y = angle + rot;
  scene.add(model);
  const ctx = target.getContext('2d');
  ctx.clearRect(0, 0, target.width, target.height);
  if (renderer) {
    if (canvas.width !== target.width || canvas.height !== target.height)
      renderer.setSize(target.width, target.height, false);
    renderer.shadowMap.enabled = !small;
    if (!small && target.height >= 320 && renderer.capabilities.isWebGL2)
      lightPortrait(target.width, target.height, half * 2);
    else renderer.render(scene, camera);
    ctx.drawImage(canvas, 0, 0);
  } else {
    paint(target, scene, camera);
  }
  scene.remove(model);
  if (small) release(model);
  else if (!zoom) return y / span;
}
const cache = new Map();
export async function portrait(a) {
  a = await prepare(a);
  const id = JSON.stringify(a);
  if (!cache.has(id)) {
    if (cache.size >= 40) cache.delete(cache.keys().next().value);
    cache.set(
      id,
      (async () => {
        const target = document.createElement('canvas');
        target.width = 264;
        target.height = 352;
        draw(target, a, -0.125);
        const img = new Image();
        img.src = target.toDataURL();
        await img.decode();
        return img;
      })().catch((error) => {
        cache.delete(id);
        throw error;
      }),
    );
  }
  return cache.get(id);
}
