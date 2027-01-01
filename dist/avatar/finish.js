import * as T from '../dino/three.js';

// Shared linear textures keep strand direction and weave visible through recoloring.
const textures = new Map();
function grain(kind) {
  if (textures.has(kind)) return textures.get(kind);
  const n = 512,
    data = new Uint8Array(n * n * 4);
  let seed = 37;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const strands = Array.from({ length: n }, () => random());
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let k;
      if (kind === 'hair') {
        const v = i + 3 * Math.sin(j * 0.021 + i * 0.034) + 1.4 * Math.cos(j * 0.014 - i * 0.13);
        k =
          151 +
          ((strands[Math.floor(v + n) % n] - 0.5) * 102 +
            26 * Math.sin(v * 0.23) +
            15 * Math.sin(v * 0.07) +
            28 * Math.sin(v * 0.76)) +
          random() * 13;
      } else k = 194 + random() * 43 + 26 * Math.cos(i * 1.78) + 23 * Math.cos(j * 1.21) * Math.sin(i * 1.821);
      const p = 4 * (i * n + j);
      data[p] = data[p + 1] = data[p + 2] = Math.max(38, Math.min(255, k));
      data[p + 3] = 255;
    }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  if (kind === 'cloth') map.repeat.set(1.36, 0.34);
  map.anisotropy = 4;
  map.needsUpdate = true;
  textures.set(kind, map);
  return map;
}
export function finish(material, kind) {
  const m = material.clone();
  m.map = grain(kind);
  m.color.multiplyScalar(kind === 'hair' ? 1.209 : 1.087);
  m.specular.setHex(kind === 'hair' ? 0x251617 : 0x13110d);
  m.shininess = kind === 'hair' ? 26 : 12;
  m.bumpMap = m.map;
  m.bumpScale = kind === 'hair' ? 0.006 : 0.043;
  if (kind === 'cloth') {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
       float fuzz=pow(1.-clamp(normal.z,0.,1.),3.);
       outgoingLight+=mix(vec3(.07,.047,.029),diffuseColor.rgb,.21)*fuzz;
       #include <opaque_fragment>`,
      );
    };
  }
  if (kind === 'hair') {
    // Strand-aligned sheen and a warm rim from the studio backlight.
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 strand=normalize(dFdx(vViewPosition)*dFdy(vMapUv.y)-dFdy(vViewPosition)*dFdx(vMapUv.y)+vec3(.00000001));
      vec3 halfLight=normalize(vec3(-.69,.59,.792));
      float alignment=dot(strand,halfLight);
      float sheen=exp(-24.*alignment*alignment)*max(0.,dot(normal,halfLight));
      float rim=pow(1.-clamp(normal.z,0.,1.),1.68)*max(0.,dot(normal,vec3(-.961,.754,0.)));
      float crown=pow(max(0.,dot(normal,normalize(vec3(-.87,.64,.12)))),2.8);
      outgoingLight*=.88+.154*normal.y;
      outgoingLight+=vec3(1.,.597,.319)*crown*(.163+.56*sheen)*texture2D(map,vMapUv).r;
      outgoingLight+=vec3(1.,.655,.369)*(.142*sheen+1.912*rim)*texture2D(map,vMapUv).r;
      if(vMapUv.y>1.5)outgoingLight=diffuseColor.rgb*(.83+.59*max(0.,normal.y));
      #include <opaque_fragment>`,
      );
    };
  }
  return m;
}
const soft = (u, v) => Math.exp(-u * u - v * v);

// Use the same surface for the head and the features fitted to it.
export function sculpt(mesh, skin, fw, fh, chin, a, low, blushColor) {
  const base = new T.Color(skin);
  const tint = new T.Color(blushColor);
  const k = 1 + 0.07 * a.noseSize;
  const [width, height, depth] = [
    [0.073, 0.06, 0.076],
    [0.101, 0.087, 0.089],
    [0.058, 0.092, 0.083],
    [0.098, 0.048, 0.061],
    [0.046, 0.046, 0.036],
    [0.117, 0.067, 0.091],
    [0.055, 0.074, 0.051],
    [0.109, 0.054, 0.07],
    [0.071, 0.113, 0.098],
    [0.08, 0.072, 0.102],
  ][a.nose].map((n) => n * k);
  const breadth = (y) =>
    fw * (1 - chin * y + 0.083 * soft((y + 0.492) / 0.306, 0) + 0.147 * Math.max(0, -y - 0.52));
  function relief(x, y) {
    const u = Math.abs(x);
    const v = (y + 0.328) / height;
    const tip =
      soft(u / width, v * (v < 0 ? 1.08 : 0.93)) +
      (a.nose === 8 ? 0.47 : 0.274) * soft(u / (width * 0.79), (y + 0.236) / (height * 2.25));
    const wing =
      ([3, 5, 7].includes(a.nose) ? 0.44 : 0.207) * soft((u - width * 0.89) / (width * 0.48), v * 1.68 + 0.36);
    return (
      depth * (tip + wing) +
      0.039 * soft((u - 0.533) / 0.253, (y + 0.384) / 0.184) -
      0.021 * soft((u - 0.398) / 0.247, (y + 0.102) / 0.182) +
      0.044 * soft(u / 0.42, (y + 0.553) / 0.189) +
      0.012 * soft(u / 0.116, (y + 0.566 - a.mouthY * 0.011) / 0.036)
    );
  }
  const surface = (x, y) =>
    0.91 * Math.sqrt(Math.max(0.003, 1 - (x / breadth(y / fh)) ** 2 - (y / fh) ** 2)) + relief(x, y);
  const geo = new T.SphereGeometry(1, low ? 64 : 208, low ? 42 : 156),
    pos = geo.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    // Concentrate vertices at the nose without adding resolution to the back of the head.
    const v = pos.getY(i),
      u0 = pos.getX(i),
      z0 = pos.getZ(i);
    const angle = Math.atan2(u0, z0),
      theta = angle - 0.654 * Math.sin(angle);
    const radial = Math.hypot(u0, z0);
    const x = radial * Math.sin(theta) * breadth(v),
      y = v * fh,
      z = radial * Math.cos(theta),
      u = Math.abs(x);
    const front = T.MathUtils.smoothstep(z, 0, 0.28);
    pos.setXYZ(i, x, y, z * 0.91 + relief(x, y) * front);
    const spot = (cx, cy, w, h) => soft((u - cx) / w, (y - cy) / h);
    const rose =
      front *
      (0.921 * spot(0.582, -0.395, 0.208, 0.153) +
        0.395 * spot(0.01, -0.326, width * 1.49, 0.081) +
        0.24 * spot(0, -0.546, 0.24, 0.062) +
        0.24 * spot(0.456, 0.015, 0.31, 0.179));
    const ao =
      1 -
      front *
        (0.18 * spot(0.41, -0.044, 0.26, 0.167) +
          0.098 * spot(0, -0.328 - height * 0.766, width * 1.06, 0.025) +
          0.225 * spot(width * 0.61, -0.328 - height * 0.523, width * 0.247, height * 0.194) -
          0.271 * spot(0, -0.312, width * 0.497, 0.019) +
          0.21 * spot(0.724, 0.032, 0.227, 0.528) +
          0.33 * Math.max(0, y));
    const blush =
      a.cheek === 2 || a.cheek === 3
        ? front * 0.73 * spot(0.564, -0.393, 0.173, a.cheek === 2 ? 0.057 : 0.126)
        : 0;
    const shade = ao * (1 - blush);
    colors.push(
      (1 + 0.079 * rose) * shade + (tint.r / base.r) * blush,
      (1 - 0.535 * rose) * shade + (tint.g / base.g) * blush,
      (1 - 0.467 * rose) * shade + (tint.b / base.b) * blush,
    );
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const face = mesh(geo, skin);
  face.material = face.material.clone();
  face.material.vertexColors = true;
  face.material.specular.setHex(0x0f0905);
  face.receiveShadow = false;
  return surface;
}

export function ear(mesh, skin, x, y, ew, eh, tilt, low) {
  const geo = new T.SphereGeometry(1, low ? 20 : 48, low ? 16 : 36),
    p = geo.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i),
      z = p.getZ(i);
    const hollow = z > 0 ? soft((u - 0.071 * Math.sign(x)) / 0.524, (v - 0.08) / 0.65) : 0;
    const inner = u * Math.sign(x);
    const ridge =
      z > 0
        ? soft((inner - 0.108 + 0.45 * v * v) / 0.191, (v - 0.154) / 0.435) +
          0.692 * soft((inner + 0.203) / 0.193, (v + 0.154) / 0.166)
        : 0;
    p.setXYZ(i, u * (1 + v * 0.14), v, z - 0.71 * hollow + 0.284 * ridge);
    colors.push(1 - 0.24 * hollow, 1 - 0.54 * hollow, 1 - 0.58 * hollow);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const e = mesh(geo, skin, x, y, 0.334, ew, eh, 0.168, tilt);
  e.material = e.material.clone();
  e.material.vertexColors = true;
}

// Shape the opening from two independent lids. The iris stays circular when
// the lids close, and sits slightly behind the upper lash line.
export function eyeSurface(mesh, w, h, color, side, style, low) {
  const cols = low ? 32 : 76,
    rows = low ? 22 : 52;
  const geo = new T.PlaneGeometry(2, 2, cols, rows),
    pos = geo.attributes.position,
    colors = [];
  const iris = new T.Color(color),
    white = new T.Color('#fff7ed'),
    pupil = new T.Color('#22131b');
  const r = ({ 4: 0.922, 6: 0.819, 13: 0.554, 14: 0.887, 17: 0.777 }[style] ?? 0.653) * w;
  const lower = { 4: 0.933, 8: 0.95, 15: 0.467, 16: 0.567 }[style] ?? 0.723;
  const lid = (x, top = true) => {
    const arc = Math.sqrt(Math.max(0, 1 - x * x));
    const y = top ? arc * (style === 11 ? 0.44 : 1) : -lower * arc ** 0.742;
    return [x * w, (y - 0.097 + 0.058 * x * side) * h, 0.009 - 0.029 * x * x - 0.012 * y * y];
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      f = (pos.getY(i) + 1) * 0.5,
      top = lid(x),
      bottom = lid(x, false);
    const y = bottom[1] + f * (top[1] - bottom[1]);
    const u = (x + side * 0.112) * w,
      v = y + 0.003;
    const t = Math.hypot(u, v) / r,
      theta = Math.atan2(v, u);
    const fiber = 0.187 * Math.sin(36 * theta + 8 * t) + 0.137 * Math.cos(63 * theta - 2 * t);
    const c = iris.clone().multiplyScalar(0.486 + Math.max(0, -v / r) * 3.574 + fiber);
    c.lerp(pupil, 1 - T.MathUtils.smoothstep(t, 0.47, 0.59));
    c.lerp(pupil, T.MathUtils.smoothstep(t, 0.812, 1) * 0.738);
    const gleam = soft((t - 0.749) / 0.124, (v / r + 0.74) / 0.253);
    c.lerp(white, 0.248 * gleam);
    c.lerp(white, 0.171 * soft((u / r + 0.259) / 0.613, (v / r - 0.506) / 0.163));
    c.lerp(white, T.MathUtils.smoothstep(t, 0.989, 1.038));
    c.multiplyScalar(1 - 0.42 * Math.pow(f, 4) - 0.18 * x * x);
    const bulge = (1 - x * x) * 4 * f * (1 - f);
    pos.setXYZ(i, x * w, y, bottom[2] + f * (top[2] - bottom[2]) + 0.054 * bulge);
    colors.push(c.r, c.g, c.b);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const lens = mesh(geo, '#ffffff');
  lens.material = lens.material.clone();
  lens.material.vertexColors = true;
  lens.material.specular.setHex(0x0a0908);
  lens.receiveShadow = lens.castShadow = false;
  return lid;
}

// A flattened, tapered swept section with continuous UVs along the hair.
export function tress(points, width, depth, low) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const n = low ? 15 : 37,
    steps = low ? 12 : 28,
    vertices = [],
    indices = [],
    uv = [];
  const geo = new T.BufferGeometry();
  const flyaways = low || width < 0.11 ? 0 : 6;
  let cross = new T.Vector3(0, 0, 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = curve.getPoint(t),
      dir = curve.getTangent(t);
    const axis = new T.Vector3().crossVectors(dir, cross).normalize();
    cross = new T.Vector3().crossVectors(axis, dir).normalize();
    const taper = 0.006 + Math.pow(Math.sin(Math.PI * t), 0.693) * (1.307 - 0.627 * t);
    // Fine strips follow the same local frame as the lock, lifting off the silhouette.
    for (let j = 0; j < flyaways; j++) {
      const angle = (2 * Math.PI * j) / flyaways + 0.061 * Math.sin(j * 8 + t * 3);
      const loose = 0.028 * Math.sin(t * Math.PI) * (0.48 + 0.53 * Math.sin(8 * j + 5 * t));
      const offset = axis
        .clone()
        .multiplyScalar(Math.cos(angle) * (width * taper + loose))
        .addScaledVector(cross, Math.sin(angle) * (depth * taper + loose));
      const thick = 0.00153 * taper * (1 + 0.38 * Math.sin(22 * j));
      const at = vertices.length / 3,
        step = steps + 1 + 2 * flyaways;
      for (const sign of [-1, 1]) {
        const v = offset
          .clone()
          .multiplyScalar(1 + (sign * thick) / width)
          .add(p);
        vertices.push(v.x, v.y, v.z);
        uv.push(t, j / flyaways + sign * 0.001 + 2);
      }
      if (i < n) indices.push(at, at + step, at + 1, at + 1, at + step, at + step + 1);
    }
    for (let j = 0; j <= steps; j++) {
      const a = (2 * Math.PI * j) / steps;
      const k = taper * (1 + 0.019 * Math.sin(5 * a + 2 * t) + 0.009 * Math.sin(9 * a - t));
      const v = p
        .clone()
        .addScaledVector(axis, k * width * Math.cos(a))
        .addScaledVector(cross, k * depth * Math.sin(a));
      vertices.push(v.x, v.y, v.z);
      uv.push(t, j / steps);
      const stride = steps + 1 + 2 * flyaways,
        a0 = i * stride + 2 * flyaways + j;
      if (i < n && j < steps) indices.push(a0, a0 + stride, a0 + 1, a0 + 1, a0 + stride, a0 + stride + 1);
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
