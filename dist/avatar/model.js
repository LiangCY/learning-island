import { costumes, costume } from './costumes.js';
import { handMesh } from './hands.js';
import { sculpt, ear, eyeSurface, finish, tress } from './finish.js';
import * as T from '../dino/three.js';
import { slots, swatch, cut } from './catalog.js';

const cream = '#fff3d9',
  ink = '#321e26',
  gold = '#ffbc37',
  pink = '#fa8375';
const sides = [-1, 1],
  pi = Math.PI;
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getStyle();
const dark = (c) => mix(c, '#211420', 0.48);
const light = (c) => mix(c, cream, 0.44);
const ring = (n, draw) => {
  for (let i = 0; i < n; i++) draw((2 * pi * i) / n, i);
};

export const bodyScale = (a) => [1, 0.88, 1.12, 0.96][a.body];
const faces = [
  [1, 0.95, 0.02],
  [0.93, 1, 0],
  [0.97, 0.92, 0],
  [0.94, 0.99, -0.15],
  [1.04, 0.92, 0.06],
  [1, 0.94, 0.11],
  [0.96, 0.97, 0.15],
  [0.91, 1.04, 0.03],
  [1.02, 0.938, -0.176],
  [1.051, 0.902, 0.11],
  [0.944, 1.022, -0.092],
  [0.916, 1.042, 0.157],
];
const headSize = 0.629;
// Keep the chin seated at the same height above the neckline for every face.
export const headCenter = (a) => 2.553 * bodyScale(a) + headSize * faces[a.face][1];

export function doll(a, low = false) {
  const suit = Object.hasOwn(costumes, a.suit) && costumes[a.suit];
  const bamboo = a.suit === 'bamboo';
  a = { ...a };
  if (suit)
    Object.assign(a, {
      top: 0,
      coat: 0,
      bottom: bamboo ? 9 : 7,
      socks: 1,
      shoes: bamboo || a.suit === 'jelly' ? 3 : 10,
      hat: 0,
      clip: 0,
      neck: 0,
      bag: 0,
      hand: 0,
      glasses: 0,
      earring: 0,
    });
  const motif = {};
  const fabrics = Object.fromEntries(
    Object.entries(slots)
      .filter(([, s]) => s.colors)
      .map(([k]) => [k, swatch(k, a[k], a[k + 'Color'])]),
  );
  if (suit) {
    for (const [key, value] of Object.entries(suit)) fabrics[key].main = value;
    fabrics.socks.main = '#fff7ec';
    fabrics.top.contrast = '#ffe7bd';
  }
  for (const [id, slot] of Object.entries(slots)) {
    if (a[id] >= slot.base) {
      motif[id] = a[id] - slot.base;
      a[id] = cut(id, a[id]);
    }
  }
  const root = new T.Group(),
    head = new T.Group(),
    torso = new T.Group();
  root.add(torso);
  torso.add(head);
  const height = bodyScale(a);

  torso.scale.set(a.body === 3 ? 0.96 : 0.829, height, 0.873);
  head.name = 'head';
  head.scale.set((headSize * (0.901 + 0.012 * a.width)) / torso.scale.x, headSize / height, headSize / 0.873);
  head.position.y = headCenter(a) / height;
  const colors = Object.fromEntries(
    Object.entries(slots)
      .filter(([, s]) => s.colors)
      .map(([k, s]) => [k, fabrics[k].main]),
  );
  const {
    face: skin,
    eyes: iris,
    brows,
    hair,
    clip,
    top,
    coat,
    bottom,
    socks,
    shoes,
    hat,
    glasses,
    neck,
    earring,
    bag,
    hand,
  } = colors;
  const lips = a.faceColor >= 7 && a.mouthColor === 0 ? '#f8a189' : colors.mouth;
  const materials = new Map(),
    sphere = new T.SphereGeometry(1, low ? 12 : 36, low ? 9 : 24);
  let parent = head,
    layer = 'skin';
  function materialFor(m, kind) {
    const key = kind + m.material.color.getHex();
    if (!materials.has(key)) materials.set(key, finish(m.material, kind));
    m.material = materials.get(key);
    return m;
  }
  function mesh(geo, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, tilt = 0) {
    if (!materials.has(c))
      materials.set(
        c,
        new T.MeshPhongMaterial({
          color: c,
          shininess: 24,
          specular: c === ink ? 0x292129 : 0x0c0907,
          side: T.DoubleSide,
        }),
      );
    const m = new T.Mesh(geo, materials.get(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = tilt;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    m.userData.layer = layer;
    if (layer === 'hair') materialFor(m, 'hair');
    if (['top', 'coat', 'bottom', 'socks', 'shoes', 'bag', 'hat', 'neck'].includes(layer)) materialFor(m, 'cloth');
    return m;
  }
  const ball = (c, x, y, z, w, h = w, d = w, r = 0) => mesh(sphere, c, x, y, z, w, h, d, r);
  const hoop = (c, x, y, z, r, t, aspect = 1) =>
    mesh(new T.TorusGeometry(r, t, low ? 4 : 10, low ? 16 : 42), c, x, y, z, 1, aspect);
  function path(c, r, ...points) {
    const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const m = mesh(new T.TubeGeometry(line, low ? 7 : 16, r, low ? 5 : 9, false), c);
    for (const p of [points[0], points.at(-1)]) ball(c, ...p, r);
    return m;
  }
  // A tapered lock follows its centreline, with an elliptical section.
  function lock(c, r, points, depth = 0.68) {
    if (layer === 'hair') {
      const m = mesh(tress(points, r, r * depth, low), c);
      m.castShadow = false;
      return;
    }
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const n = low ? 9 : 22,
      tube = new T.TubeGeometry(curve, n, 1, low ? 7 : 14);
    const coords = tube.attributes.position;
    for (let j = 0; j < coords.count; j++) {
      const t = Math.floor(j / (low ? 8 : 15)) / n,
        p = curve.getPointAt(t);
      const k = r * (0.012 + Math.pow(Math.sin(pi * t), 0.48) * (1.24 - 0.55 * t));
      coords.setXYZ(
        j,
        p.x + k * (coords.getX(j) - p.x),
        p.y + k * (coords.getY(j) - p.y),
        p.z + k * depth * (coords.getZ(j) - p.z),
      );
    }
    tube.computeVertexNormals();
    mesh(tube, c);
  }
  function dress(c, profile, zScale = 0.72, x = 0, pleat = 0) {
    const geo = new T.LatheGeometry(
      profile.map(([y, w]) => new T.Vector2(w, y)),
      low ? 24 : 64,
    );
    if (pleat) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + pleat * Math.cos(12 * Math.atan2(p.getX(i), p.getZ(i)));
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      geo.computeVertexNormals();
    }
    return mesh(geo, c, x, 0, 0, 1, 1, zScale);
  }
  // Keep polished fittings independent of the surrounding knit or canvas.
  const brass = '#d99743',
    porcelain = '#fff4d8';
  function polish(m) {
    const key = 'polish' + m.material.color.getHex();
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshPhongMaterial({
          color: m.material.color,
          specular: 0xa37f5c,
          shininess: 62,
          side: T.DoubleSide,
        }),
      );
    m.material = materials.get(key);
    return m;
  }
  function bead(c, x, y, z, r) {
    polish(ball(c, x, y, z, r));
    if (!low && r > 0.033)
      ball('#fffaf1', x - r * 0.31, y + r * 0.42, z + r * 0.846, r * 0.162, r * 0.132, r * 0.087).castShadow =
        false;
  }
  function ribbon(c, x, y, z, r) {
    for (const s of sides) {
      const wing = new T.Shape();
      wing.moveTo(0, 0);
      wing.bezierCurveTo(0.43, 0.3, 1.08, 0.887, 1.154, 0.497);
      wing.bezierCurveTo(1.304, -0.621, 1.101, -0.813, 0, -0.138);
      wing.closePath();
      const fold = new T.ExtrudeGeometry(wing, {
        depth: 0.223,
        bevelThickness: 0.093,
        bevelSize: 0.069,
        bevelSegments: 3,
      });
      mesh(fold, c, x, y, z, r * s, r, r);
      for (const d of sides)
        lock(d === 1 ? light(c) : dark(c), 0.052 * r, [
          [x + s * r * 0.134, y, z + r * 0.31],
          [x + s * r * 0.405, y + d * r * 0.107, z + r * 0.313],
          [x + s * r * 0.923, y + d * r * 0.271, z + r * 0.31],
        ]);
      lock(c, 0.252 * r, [
        [x, y, z],
        [x + s * r * 0.398, y - r * 0.418, z],
        [x + s * r * 0.646, y - r * 0.796, z],
        [x + s * r * 0.94, y - r * 0.897, z + r * 0.024],
      ]);
    }
    ball(c, x, y, z + r * 0.249, r * 0.324, r * 0.421, r * 0.25);
    bead(porcelain, x, y, z + r * 0.45, r * 0.151);
  }
  function sign(type, c, x, y, z, r) {
    if (type === 'star' || type === 'heart') {
      const shape = new T.Shape();
      if (type === 'star')
        ring(10, (t, i) => {
          const k = (i % 2 ? 0.49 : 1) * r;
          shape[i ? 'lineTo' : 'moveTo'](k * Math.sin(t), k * Math.cos(t));
        });
      else {
        shape.moveTo(0, -r);
        shape.bezierCurveTo(1.91 * r, 0.33 * r, 0.695 * r, 1.54 * r, 0, 0.513 * r);
        shape.bezierCurveTo(-0.695 * r, 1.54 * r, -1.91 * r, 0.33 * r, 0, -r);
      }
      shape.closePath();
      mesh(
        new T.ExtrudeGeometry(shape, {
          depth: r * 0.18,
          bevelSize: r * 0.055,
          bevelThickness: r * 0.08,
          bevelSegments: 2,
          curveSegments: 8,
        }),
        c,
        x,
        y,
        z,
      );
    } else if (type === 'bow') {
      if (r < 0.3) ribbon(c, x, y, z, r);
      else {
        for (const s of sides) ball(c, x + s * r * 0.64, y, z, 0.68 * r, 0.7 * r, 0.38 * r, -s * 0.25);
        ball(light(c), x, y, z + r * 0.26, r * 0.39);
      }
    } else if (type === 'bear') {
      ball(c, x, y, z, r, 0.9 * r, 0.45 * r);
      for (const s of sides) {
        ball(c, x + s * r * 0.72, y + 0.64 * r, z, 0.39 * r);
        ball(ink, x + 0.42 * r * s, y + 0.06 * r, z + 0.42 * r, 0.105 * r);
      }
      ball(cream, x, y - 0.28 * r, z + 0.4 * r, 0.4 * r, 0.29 * r, 0.12 * r);
      ball(ink, x, y - 0.17 * r, z + 0.52 * r, 0.13 * r);
    } else {
      ring(type === 'sun' ? 10 : 5, (t) =>
        ball(
          c,
          x + Math.sin(t) * r * 0.68,
          y + Math.cos(t) * r * 0.68,
          z,
          r * (type === 'sun' ? 0.16 : 0.42),
          r * 0.43,
          r * 0.22,
          -t,
        ),
      );
      ball(type === 'sun' ? gold : cream, x, y, z + r * 0.16, r * (type === 'sun' ? 0.71 : 0.4));
    }
  }
  function icon(i, x, y, z, r) {
    const old = parent,
      group = new T.Group();
    old.add(group);
    group.position.set(x, y, z);
    group.scale.setScalar(r);
    parent = group;
    const red = '#ed494f',
      leaf = '#479953',
      blue = '#478bd3',
      violet = '#9661cd',
      orange = '#ff8b2e',
      snow = '#fff6e7';
    const dot = (c, u, v, w, h = w, depth = 0.092, angle = 0) => ball(c, u, v, depth, w, h, 0.169, angle);
    if (i < 12) {
      const c = [
        orange,
        '#d69257',
        snow,
        snow,
        orange,
        '#efa54a',
        '#d99858',
        '#999fbb',
        gold,
        '#78bd59',
        pink,
        ink,
      ][i];
      for (const s of sides) {
        if ([0, 1, 4].includes(i))
          mesh(new T.ConeGeometry(0.39, 0.91, 5), c, 0.613 * s, 0.524, 0, 1, 1, 1, -s * 0.34);
        if (i === 2) dot(c, s * 0.357, 0.724, 0.234, 0.566, 0.067, -s * 0.195);
        if ([3, 5, 7, 9, 10].includes(i)) dot(i === 3 ? ink : c, 0.667 * s, 0.48, i === 7 ? 0.437 : 0.311);
        if (i === 6) {
          path('#84402a', 0.082, [s * 0.31, 0.489, 0], [s * 0.593, 1.027, 0], [s * 0.552, 1.291, 0]);
          dot(c, s * 0.769, 0.31, 0.331, 0.159, 0, -s * 0.399);
        }
        if (i === 8) dot(red, s * 0.147, 0.713, 0.163, 0.266);
      }
      dot(c, 0, -0.073, 0.936, 0.78, 0.131);
      for (const s of sides) {
        if ([1, 4, 11, 3].includes(i))
          dot(i === 3 ? ink : snow, s * 0.394, i === 3 ? 0.028 : -0.182, 0.39, 0.437, 0.27, s * 0.392);
        dot(i === 3 ? snow : ink, s * 0.39, 0.004, 0.091, 0.133, 0.444);
        if (i === 5) dot(ink, s * 0.3, 0.453, 0.077, 0.194, 0.239, s * 0.353);
        if (i === 0) for (const v of [-0.34, -0.192]) dot(ink, s * 0.733, v, 0.234, 0.024, 0.34);
      }
      if (i === 10) {
        dot('#eb575c', 0, -0.307, 0.413, 0.234, 0.32);
        for (const s of sides) dot(ink, s * 0.139, -0.321, 0.049, 0.08, 0.476);
      } else if (i === 9) path(ink, 0.052, [-0.34, -0.267, 0.37], [0, -0.438, 0.37], [0.34, -0.267, 0.37]);
      else dot(i === 8 || i === 11 ? orange : ink, 0, -0.234, i === 8 || i === 11 ? 0.263 : 0.138, 0.099, 0.454);
    } else if (i < 16) {
      ring([7, 11, 5, 4][i - 12], (t) =>
        dot(
          [snow, gold, pink, leaf][i - 12],
          Math.sin(t) * 0.589,
          Math.cos(t) * 0.589,
          [0.258, 0.175, 0.386, 0.41][i - 12],
          0.465,
          0,
          -t,
        ),
      );
      dot([gold, '#88452a', cream, '#abd955'][i - 12], 0, 0, 0.348, 0.348, 0.247);
    } else if (i === 16) {
      dot(leaf, 0, -0.431, 0.082, 0.519);
      for (const s of [-1, 0, 1]) dot(red, s * 0.319, 0.363, 0.274, 0.546, 0.12, -s * 0.403);
      dot(leaf, 0.257, -0.52, 0.172, 0.344, 0, -0.785);
    } else if (i === 17) {
      dot(leaf, 0, 0, 0.338, 0.924);
      for (const s of sides)
        path(leaf, 0.161, [s * 0.1, -0.244, 0], [s * 0.691, -0.129, 0], [s * 0.698, 0.348, 0]);
      sign('flower', pink, 0.256, 0.771, 0.272, 0.258);
    } else if (i === 18) {
      dot('#874122', 0, -0.759, 0.144, 0.301);
      for (let j = 0; j < 3; j++)
        mesh(
          new T.ConeGeometry(0.927 - 0.195 * j, 1.137, 6),
          j === 1 ? '#1e7b55' : leaf,
          0,
          -0.21 + j * 0.369,
          0,
          1,
          1,
          0.343,
        );
    } else if (i === 19) {
      dot(snow, 0, -0.44, 0.412, 0.56);
      dot(red, 0, 0.289, 0.989, 0.572);
      for (let j = -1; j < 2; j++) dot(snow, j * 0.503, 0.478 - j * j * 0.214, 0.115, 0.115, 0.246);
    } else if (i === 20 || i === 21) {
      if (i === 21)
        for (const [j, c] of [red, gold, leaf, blue].entries())
          mesh(new T.TorusGeometry(0.91 - j * 0.162, 0.083, 6, 24, pi), c, 0, -0.23, 0);
      for (const s of sides) dot(snow, s * 0.574, -0.242, 0.497, 0.389);
      if (i === 20) dot(snow, 0, 0.007, 0.617, 0.621);
    } else if (i === 22 || i === 23) {
      ring(i === 22 ? 6 : 9, (t) =>
        dot(i === 22 ? '#bdf4ff' : orange, 0.599 * Math.sin(t), 0.599 * Math.cos(t), 0.099, 0.431, 0.052, -t),
      );
      if (i === 23) dot(gold, 0, 0, 0.628);
      else sign('star', snow, 0, 0, 0.232, 0.511);
    } else if (i <= 27) {
      const cherry = i === 27,
        berry = i === 25,
        radius = cherry ? 0.477 : 0.573;
      for (const s of sides) {
        if (cherry) path(leaf, 0.076, [0, 0.713, 0], [0.372 * s, 0.367, 0], [0.49 * s, -0.253, 0]);
        dot(
          i === 26 ? pink : red,
          s * (cherry ? 0.48 : 0.268),
          cherry ? -0.349 : -0.098,
          radius,
          cherry ? radius : 0.696,
        );
      }
      if (berry) {
        dot(red, 0, -0.411, 0.469, 0.482);
        for (const j of [-1, 0, 1]) dot(cream, j * 0.361, -0.35 + j * j * 0.285, 0.054, 0.087, 0.254);
      }
      dot(leaf, 0.205, 0.678, 0.21, 0.416, 0.156, -0.983);
      if (!berry) dot(cream, -0.437, 0.142, 0.089, 0.162, 0.214, -0.51);
    } else if (i === 28 || i === 29) {
      dot(i === 28 ? leaf : gold, 0, 0, 0.911);
      dot(i === 28 ? red : cream, 0, 0, 0.762, 0.762, 0.213);
      ring(i === 28 ? 7 : 6, (t) =>
        dot(
          i === 28 ? ink : gold,
          0.435 * Math.sin(t),
          0.435 * Math.cos(t),
          i === 28 ? 0.049 : 0.169,
          i === 28 ? 0.116 : 0.233,
          0.325,
          -t,
        ),
      );
    } else if (i === 30) {
      dot(leaf, 0, -0.095, 0.714, 0.962);
      dot('#c9e273', 0, -0.134, 0.58, 0.731, 0.199);
      dot('#844325', 0, -0.343, 0.349, 0.349, 0.331);
    } else if (i === 31) {
      mesh(new T.ConeGeometry(0.54, 1.61, 12), orange, 0, -0.248, 0, 1, 1, 0.39, pi - 0.294);
      for (const s of sides) dot(leaf, 0.196 + s * 0.127, 0.721, 0.139, 0.329, 0, -s * 0.481);
    } else if (i === 32) {
      hoop('#cd8641', 0, 0, 0, 0.616, 0.361);
      hoop(pink, 0, 0, 0.212, 0.61, 0.271);
      ring(8, (t) => dot(snow, 0.626 * Math.sin(t), 0.626 * Math.cos(t), 0.071, 0.13, 0.43, t));
    } else if (i === 33) {
      dot(snow, 0, 0, 1, 0.72);
      dot(snow, 0.234, 0.388, 0.639, 0.522);
      dot(gold, 0, 0, 0.414, 0.414, 0.263);
    } else if (i === 34) {
      for (const s of sides) sign('bow', violet, s * 0.736, 0, 0, 0.322);
      dot(pink, 0, 0, 0.59);
      dot(cream, 0.062, 0, 0.159, 0.58, 0.176, 0.36);
    } else if (i === 35) {
      dot('#c87742', 0, -0.39, 0.728, 0.55);
      dot(snow, 0, 0.241, 0.84, 0.448);
      dot(red, 0, 0.739, 0.247, 0.247, 0.223);
    } else if (i === 36) {
      dot(orange, 0, -0.669, 0.186, 0.433);
      for (const s of sides) dot(red, s * 0.38, -0.294, 0.211, 0.431, 0, s * 0.531);
      dot(snow, 0, 0.157, 0.397, 0.866);
      dot(blue, 0, 0.22, 0.227, 0.227, 0.246);
    } else if (i === 37) {
      dot(violet, 0, 0, 0.73);
      hoop(gold, 0, 0, 0.173, 1.055, 0.121, 0.366).rotation.z = 0.431;
    } else if (i === 38) {
      dot(blue, 0, 0.219, 0.644, 0.543);
      dot(violet, 0, -0.222, 1, 0.359, 0.192);
      for (const s of [-1, 0, 1]) dot(gold, s * 0.484, -0.201, 0.108, 0.108, 0.362);
    } else if (i === 39) {
      dot(gold, -0.187, 0.008, 0.687, 0.833);
      sign('star', snow, 0.483, 0.09, 0.289, 0.514);
    } else if (i === 40) {
      dot(red, 0, -0.48, 0.939, 0.324);
      dot('#924720', 0, 0.088, 0.056, 0.773);
      mesh(new T.ConeGeometry(0.553, 0.92, 3), snow, 0.132, 0.396, 0.184, 1, 1, 0.378);
    } else if (i < 44) {
      const c = [blue, pink, orange][i - 41];
      if (i === 42) for (let j = -2; j <= 2; j++) dot(c, j * 0.352, -0.521, 0.167, 0.4, 0.021, j * 0.26);
      else sign('bow', c, 0.665, i === 41 ? 0.4 : 0, 0, 0.375);
      dot(c, -0.135, 0.04, 0.802, 0.664);
      dot(ink, -0.509, 0.117, 0.097, 0.107, 0.226);
      if (i === 42) dot(ink, 0.246, 0.117, 0.097, 0.107, 0.228);
      else if (i === 43) dot(cream, 0.068, 0.047, 0.138, 0.643, 0.234);
      else dot(cream, -0.202, -0.203, 0.388, 0.174, 0.199);
    } else if (i === 47) {
      mesh(new T.OctahedronGeometry(0.914), violet, 0, 0.17, 0, 0.782, 1, 0.242);
      path(gold, 0.064, [0, -0.549, 0], [0.111, -0.863, 0], [0.436, -1, 0]);
    } else if (i < 48) {
      for (const s of sides) {
        dot(i === 44 ? violet : i === 45 ? snow : red, s * 0.488, 0.248, 0.477, 0.656, 0.06, -s * 0.483);
        dot(i === 44 ? pink : i === 45 ? gold : red, s * 0.379, -0.384, 0.413, 0.436);
        dot(ink, s * 0.473, 0.126, 0.104, 0.126, 0.223);
      }
      dot(ink, 0, 0, 0.176, 0.69, 0.217);
      if (i === 45) for (let j = 0; j < 3; j++) dot(gold, 0, -0.477 + 0.319 * j, 0.299, 0.095, 0.33);
    } else {
      // A raised enamel outline, with the same local coordinates for a stud and a backpack.
      const aqua = '#55d5d4',
        blush = '#ffacd1',
        navy = '#243958',
        mint = '#9cd961';
      const badge = (color, z, ...points) => {
        const shape = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)));
        shape.closePath();
        return mesh(
          new T.ExtrudeGeometry(shape, {
            depth: 0.094,
            bevelSize: 0.042,
            bevelThickness: 0.036,
            bevelSegments: 2,
          }),
          color,
          0,
          0,
          z,
        );
      };
      const tile = (color, x, y, w, h, z = 0.11) => patch(color, x, y, z, w, h, Math.min(w, h, 0.121), 0);
      const stroke = (c, r, ...pts) => path(c, r, ...pts.map(([u, v]) => [u, v, 0.307]));
      const eyes = (u, v, z = 0.323) => {
        for (const s of sides) dot(ink, s * u, v, 0.069, 0.096, z);
      };
      switch (i) {
        case 48:
          badge(
            blue,
            0,
            [-0.97, 0.04],
            [-0.64, 0.44],
            [-0.37, 0.51],
            [-0.2, 0.87],
            [0.01, 0.55],
            [0.43, 0.24],
            [0.62, -0.36],
            [0.96, -0.43],
            [0.71, -0.59],
            [0.54, -0.9],
            [0.32, -0.54],
            [-0.12, -0.16],
            [-0.59, -0.14],
          );
          dot(snow, -0.201, -0.079, 0.433, 0.121, 0.165, -0.42);
          dot(ink, -0.544, 0.229, 0.085, 0.092, 0.225);
          dot(blue, -0.182, -0.225, 0.098, 0.29, 0.254, -0.49);
          break;
        case 49:
          for (const s of sides)
            for (const t of sides) dot(mint, s * 0.607, t * 0.391, 0.188, 0.389, 0.058, -s * t * 0.88);
          dot(mint, 0, 0.642, 0.32);
          dot(leaf, 0, -0.14, 0.662, 0.739);
          dot(mint, 0, -0.141, 0.391, 0.421, 0.236);
          eyes(0.137, 0.701);
          break;
        case 50:
          for (let j = -2; j <= 2; j++)
            stroke(
              j % 2 ? blush : violet,
              0.077,
              [j * 0.29, 0.16],
              [j * 0.29 + 0.143, -0.317],
              [j * 0.29, -0.894 + 0.104 * Math.abs(j)],
            );
          dot(blush, 0, 0.299, 0.797, 0.63, 0.344);
          eyes(0.281, 0.256, 0.489);
          dot(snow, -0.31, 0.614, 0.168, 0.071, 0.467, 0.41);
          break;
        case 51:
          for (const s of sides) {
            for (let j = 0; j < 3; j++)
              stroke(
                orange,
                0.062,
                [s * 0.27, -0.27],
                [s * (0.81 - 0.142 * j), -0.284 - 0.124 * j],
                [s * (0.851 - 0.148 * j), -0.438 - 0.135 * j],
              );
            dot(red, s * 0.729, 0.368, 0.241, 0.288, 0.084, s * 0.65);
            dot(red, s * 0.483, 0.519, 0.119, 0.226);
            dot(snow, s * 0.227, 0.255, 0.192);
          }
          dot(red, 0, -0.187, 0.656, 0.459, 0.204);
          eyes(0.227, 0.272);
          break;
        case 52:
          for (let j = -3; j <= 3; j++)
            dot(
              j % 2 ? blush : pink,
              0.199 * j,
              0.12 - 0.037 * j * j,
              0.234,
              0.79,
              0.144 - 0.018 * Math.abs(j),
              -0.346 * j,
            );
          dot(snow, 0, -0.478, 0.312, 0.32, 0.351);
          break;
        case 53:
          for (let j = 0; j < 4; j++) dot(orange, 0.41, 0.652 - j * 0.236, 0.191);
          stroke(
            gold,
            0.154,
            [0, 0.455],
            [0.183, 0.034],
            [-0.197, -0.304],
            [0.073, -0.782],
            [0.449, -0.621],
            [0.339, -0.389],
          );
          dot(gold, -0.057, 0.459, 0.484, 0.427, 0.287);
          dot(gold, -0.584, 0.304, 0.314, 0.128);
          dot(ink, -0.223, 0.51, 0.083, 0.094, 0.48);
          break;
        case 54:
          sign('star', orange, 0, 0, 0, 0.96);
          eyes(0.199, 0.052);
          for (const s of sides) dot(pink, s * 0.324, -0.105, 0.104, 0.062, 0.268);
          break;
        case 55:
          ring(12, (t) => dot(orange, 0.752 * Math.cos(t), 0.752 * Math.sin(t), 0.219, 0.071, 0.075, t));
          dot(gold, 0, 0, 0.766);
          dot(snow, 0, -0.303, 0.622, 0.447, 0.215);
          eyes(0.314, 0.153);
          hoop(orange, 0, -0.151, 0.409, 0.124, 0.055);
          break;
        case 56:
          badge(navy, 0, [-0.893, -0.571], [0.434, 0.889], [0.29, 0.312], [0.46, -0.201], [0.828, -0.571]);
          for (let j = -2; j <= 2; j++) dot(j % 2 ? snow : aqua, j * 0.34, -0.596, 0.334, 0.151, 0.224);
          break;
        case 57:
          dot(snow, 0, 0, 0.81, 0.771);
          eyes(0.334, 0.113);
          for (const s of sides) {
            dot('#ead5af', s * 0.154, -0.188, 0.228, 0.187, 0.221);
            for (const y of [-0.197, -0.363])
              stroke(navy, 0.027, [s * 0.261, -0.214], [s * 0.569, y], [s * 0.888, y - 0.064]);
          }
          dot(ink, 0, -0.078, 0.133, 0.1, 0.393);
          break;
        case 58:
          stroke(pink, 0.115, [0, -0.789], [-0.124, 0.102], [0.101, 0.738]);
          for (const s of sides) {
            stroke(pink, 0.115, [0, -0.507], [s * 0.491, -0.221], [s * 0.694, 0.34]);
            stroke(pink, 0.087, [s * 0.652, 0.143], [s * 0.421, 0.219], [s * 0.379, 0.488]);
            dot(gold, s * 0.694, 0.394, 0.129, 0.169, 0.323);
          }
          dot(gold, 0.107, 0.773, 0.147, 0.148, 0.323);
          break;
        case 59:
          dot(ink, 0.089, 0.431, 0.424, 0.266);
          dot(orange, 0.817, 0, 0.181, 0.412);
          dot(orange, -0.108, 0, 0.783, 0.562, 0.17);
          for (const u of [-0.224, 0.36]) {
            dot(ink, u, 0, 0.18, u < 0 ? 0.562 : 0.442, 0.226);
            dot(snow, u, 0, 0.127, u < 0 ? 0.562 : 0.428, 0.301);
          }
          dot(ink, -0.581, 0.114, 0.094, 0.103, 0.33);
          break;
        case 60:
          dot(snow, 0, 0, 0.871);
          badge(
            navy,
            0.26,
            ...Array.from({ length: 5 }, (_, j) => [
              0.337 * Math.sin(j * pi * 0.4),
              0.337 * Math.cos(j * pi * 0.4),
            ]),
          );
          ring(5, (t) => {
            dot(navy, 0.76 * Math.sin(t), 0.76 * Math.cos(t), 0.195, 0.136, 0.212, -t);
            stroke(navy, 0.031, ...[0.264, 0.431, 0.723].map((r) => [r * Math.sin(t), r * Math.cos(t)]));
          });
          break;
        case 61:
          dot(orange, 0, 0, 0.876);
          stroke(ink, 0.04, [0, -0.859], [0, 0], [0, 0.859]);
          stroke(ink, 0.04, [-0.859, 0], [0, 0], [0.859, 0]);
          for (const s of sides) stroke(ink, 0.037, [s * 0.607, -0.602], [s * 0.314, 0], [s * 0.607, 0.602]);
          group.rotation.z = 0.399;
          break;
        case 62:
          dot('#c3db39', 0, 0, 0.876);
          for (const s of sides) stroke(snow, 0.073, [s * 0.754, -0.359], [s * 0.34, 0.167], [s * 0.413, 0.711]);
          group.rotation.z = -0.67;
          break;
        case 63:
          hoop(red, 0, 0.302, 0.161, 0.497, 0.083, 1.192);
          for (const s of [-0.236, 0, 0.236]) {
            tile(snow, s, 0.316, 0.023, 0.518, 0.148);
            tile(snow, 0, 0.316 + s, 0.447, 0.021, 0.15);
          }
          tile(navy, 0, -0.565, 0.091, 0.392);
          group.rotation.z = -0.607;
          dot(mint, -0.59, 0.201, 0.236);
          break;
        case 64:
          tile(navy, 0, 0, 0.889, 0.569);
          tile(navy, 0, 0.575, 0.341, 0.152);
          tile(aqua, 0, -0.099, 0.88, 0.264, 0.163);
          dot(cream, 0, 0, 0.436, 0.436, 0.222);
          dot(navy, 0, 0, 0.332, 0.332, 0.329);
          dot(snow, -0.108, 0.098, 0.094, 0.094, 0.461);
          dot(red, 0.623, 0.398, 0.074, 0.074, 0.225);
          break;
        case 65:
          dot('#efa558', 0, 0, 0.921, 0.773, 0.068, 0.417);
          dot(navy, -0.39, -0.24, 0.141, 0.169, 0.241);
          [red, gold, leaf, blue, violet].forEach((c, j) =>
            dot(c, 0.639 * Math.cos(j - 0.96), 0.52 * Math.sin(j - 0.96), 0.151, 0.15, 0.26),
          );
          break;
        case 66:
          tile(red, 0, 0.258, 0.557, 0.383);
          for (const s of sides) {
            tile(aqua, s * 0.253, 0.303, 0.195, 0.212, 0.227);
            dot(ink, s * 0.49, -0.431, 0.257, 0.257, 0.279);
            dot(snow, s * 0.49, -0.431, 0.115, 0.115, 0.39);
          }
          tile(red, 0, -0.167, 0.911, 0.295, 0.163);
          dot(gold, 0.747, -0.131, 0.107, 0.1, 0.227);
          break;
        case 67:
          tile(blue, -0.401, -0.343, 0.38, 0.374);
          tile(gold, 0.404, -0.343, 0.38, 0.374);
          badge(red, 0.113, [-0.685, 0.116], [0, 0.829], [0.685, 0.116]);
          break;
        case 68:
          tile(gold, 0, 0.079, 0.247, 0.656);
          tile(pink, 0, 0.754, 0.242, 0.234);
          tile(navy, 0, 0.513, 0.251, 0.059, 0.17);
          badge(cream, 0.097, [-0.209, -0.519], [0, -0.953], [0.209, -0.519]);
          dot(ink, 0, -0.907, 0.085, 0.128, 0.118);
          group.rotation.z = -0.717;
          break;
        case 69:
          tile(red, 0, -0.151, 0.796, 0.578);
          stroke(
            cream,
            0.059,
            ...Array.from({ length: 5 }, (_, j) => [-0.671 + j * 0.337, j % 2 ? -0.624 : 0.336]),
          );
          for (const s of sides) {
            tile(gold, 0, -0.151 + s * 0.546, 0.844, 0.087, 0.356);
            stroke(navy, 0.043, [s * 0.243, 0.481], [s * 0.421, 0.675], [s * 0.696, 0.853]);
          }
          break;
        case 70:
          for (const s of sides) {
            const y = s * 0.133;
            dot(violet, s * 0.427 - 0.142, y - 0.477, 0.298, 0.219, 0.108, 0.299);
            tile(violet, s * 0.427 + 0.068, y + 0.084, 0.089, 0.606);
          }
          tile(violet, 0.066, 0.608, 0.492, 0.164).rotation.z = 0.299;
          break;
        case 71:
          stroke('#9a5932', 0.088, [-0.807, -0.435], [0, -0.798], [0.807, -0.435]);
          for (const s of sides) tile(red, s * 0.349, -0.404, 0.089, 0.291);
          dot('#b36531', -0.693, 0.11, 0.127, 0.365, 0.069, 0.654);
          dot(gold, 0, -0.045, 0.673, 0.329);
          dot(gold, 0.389, 0.361, 0.232, 0.531);
          dot(gold, 0.619, 0.506, 0.346, 0.241);
          dot(ink, 0.546, 0.577, 0.069, 0.076, 0.261);
          tile(red, 0, 0.107, 0.238, 0.184, 0.276);
          break;
        case 72:
          for (const s of [-1, 0, 1]) {
            const x = 0.531 * s,
              h = s ? 0 : 0.352;
            tile(s ? blush : snow, x, h - 0.201, 0.24, 0.572);
            badge(violet, 0.127, [x - 0.289, h + 0.341], [x, h + 0.799], [x + 0.289, h + 0.341]);
            tile(navy, x, h + 0.086, 0.078, 0.137, 0.193);
          }
          tile(snow, 0, -0.529, 0.402, 0.27, 0.217);
          tile('#9f514b', 0, -0.59, 0.155, 0.211, 0.267);
          break;
        case 73:
          badge(blue, 0, [-0.9, 0.262], [-0.49, 0.718], [0.49, 0.718], [0.9, 0.262], [0, -0.776]);
          badge(aqua, 0.142, [-0.43, 0.23], [0.433, 0.23], [0, -0.756]);
          badge(snow, 0.145, [-0.418, 0.347], [0, 0.689], [0.418, 0.347]);
          break;
        case 74:
          badge(
            gold,
            0,
            [-0.683, -0.576],
            [-0.856, 0.474],
            [-0.392, 0.071],
            [0, 0.716],
            [0.392, 0.071],
            [0.856, 0.474],
            [0.683, -0.576],
          );
          tile(orange, 0, -0.512, 0.743, 0.107, 0.165);
          for (const s of [-1, 0, 1]) dot(s ? aqua : red, s * 0.473, -0.191, 0.128, 0.144, 0.23);
          break;
        case 75:
          badge(violet, 0, [-0.612, -0.401], [-0.204, 0.754], [0.474, 0.91], [0.252, 0.573], [0.582, -0.401]);
          dot(navy, 0, -0.492, 0.984, 0.24);
          tile(orange, 0, -0.268, 0.58, 0.108, 0.201);
          sign('star', gold, 0, 0.193, 0.237, 0.229);
          break;
        case 76:
          dot(snow, 0, 0.184, 0.685, 0.699);
          tile(snow, 0, -0.191, 0.68, 0.343);
          for (const s of [-1, 0, 1]) dot(snow, s * 0.456, -0.537, 0.225, 0.256);
          eyes(0.25, 0.216);
          dot(ink, 0, -0.089, 0.091, 0.138, 0.239);
          break;
        case 77:
          badge(
            navy,
            0,
            [0, 0.88],
            [0.777, 0.532],
            [0.595, -0.344],
            [0, -0.891],
            [-0.595, -0.344],
            [-0.777, 0.532],
          );
          badge(
            red,
            0.163,
            [0, 0.719],
            [0.613, 0.42],
            [0.497, -0.261],
            [0, -0.694],
            [-0.497, -0.261],
            [-0.613, 0.42],
          );
          sign('star', gold, 0, 0.096, 0.324, 0.418);
          break;
        case 78:
          for (const s of sides) {
            dot(gold, s * 0.482, 0.528, 0.178, 0.409, 0, -s * 0.421);
            dot(leaf, s * 0.701, 0.087, 0.311, 0.184, 0, s * 0.436);
          }
          dot(leaf, 0, 0.055, 0.702, 0.668);
          dot(mint, 0, -0.345, 0.622, 0.393, 0.274);
          eyes(0.324, 0.177);
          for (const s of sides) dot(ink, s * 0.193, -0.296, 0.054, 0.087, 0.418);
          break;
        case 79:
          tile(aqua, 0, 0.491, 0.279, 0.321);
          tile('#ad6336', 0, 0.784, 0.269, 0.118, 0.169);
          dot(aqua, 0, -0.188, 0.691);
          dot(violet, 0, -0.243, 0.584, 0.543, 0.215);
          sign('star', snow, 0, -0.233, 0.394, 0.272);
          break;
        case 80:
          tile(snow, 0, 0, 0.923, 0.59);
          stroke(pink, 0.046, [-0.851, 0.498], [0, -0.093], [0.851, 0.498]);
          sign('heart', red, 0, -0.082, 0.399, 0.381);
          break;
        case 81:
          tile('#a44b29', 0, 0, 0.873, 0.647);
          for (const s of sides) tile(gold, s * 0.617, 0, 0.079, 0.651, 0.143);
          tile(gold, 0, 0.047, 0.882, 0.057, 0.177);
          tile(gold, 0, 0, 0.248, 0.25, 0.218);
          dot(ink, 0, 0, 0.09, 0.129, 0.287);
          break;
        case 82:
          badge(gold, 0, [-0.156, 0.413], [0, 1.018], [0.156, 0.413]);
          for (const s of sides) dot(blush, s * 0.513, 0.472, 0.153, 0.398, 0.081, -s * 0.477);
          dot(snow, 0, -0.078, 0.654, 0.692);
          dot(blush, 0, -0.45, 0.471, 0.309, 0.223);
          dot(violet, 0.064, 0.419, 0.406, 0.169, 0.213, -0.442);
          eyes(0.287, -0.029);
          break;
        case 83:
          for (const s of sides) {
            tile(violet, s * 0.453, -0.077, 0.461, 0.567).rotation.z = s * 0.134;
            tile(cream, s * 0.425, 0.031, 0.393, 0.551, 0.191).rotation.z = s * 0.134;
            if (s === 1) sign('star', gold, 0.424, 0.095, 0.239, 0.274);
            else
              for (const j of [-1, 0, 1])
                tile('#a4684a', -0.441, 0.043 + j * 0.213, 0.241, 0.038, 0.222).rotation.z = -0.134;
          }
          break;
      }
    }
    parent = old;
    return group;
  }

  const [fw, fh, chin] = faces[a.face];
  const surface = sculpt(mesh, skin, fw, fh, chin, a, low, colors.cheek);
  const ey = -0.113 + a.eyeY * 0.014,
    ex = 0.424 + a.eyeGap * 0.014,
    e = a.eyes;
  for (const s of sides) {
    const x = ex * s,
      z = surface(x, ey);
    const ew = [0.18, 0.23, 0.275, 0.14, 0.2][a.ears],
      eh = [0.23, 0.25, 0.19, 0.2, 0.3][a.ears];
    ear(
      mesh,
      skin,
      s * fw * (0.961 + chin * 0.334),
      -0.324,
      ew,
      eh * 1.01,
      -s * (a.ears === 2 ? 0.7 : 0.213),
      low,
    );
    if (a.ears === 2)
      lock(skin, 0.134, [
        [s * 0.91, -0.26, 0.01],
        [s * 1.12, -0.14, 0.31],
        [s * 1.31, 0.096, 0.267],
      ]);
    const k = 1 + a.eyeSize * 0.045;
    const [w, h, r] = [
      [0.241, 0.197, 0.021],
      [0.24, 0.132, 0.132],
      [0.239, 0.192, 0.074],
      [0.13, 0.07, 0],
      [0.101, 0.103, 0],
      [0.133, 0.04, 0],
      [0.218, 0.19, 0],
      [0.199, 0.143, 0.25],
      [0.171, 0.184, -0.116],
      [0.14, 0.06, 0],
      [0.18, s > 0 ? 0.191 : 0.159, 0],
      [0.205, 0.089, 0],
      [0.15, 0.163, 0],
      [0.155, 0.16, 0],
      [0.202, 0.217, -0.062],
      [0.248, 0.118, 0.198],
      [0.24, 0.147, -0.065],
      [0.199, 0.191, -0.16],
      [0.21, 0.196, 0.041],
      [0.21, 0.175, 0.09],
    ][e];
    const axis = new T.Group();
    head.add(axis);
    axis.position.set(x, ey, z + 0.012);
    axis.rotation.set(-ey, s * 0.424, r * s, 'YXZ');
    axis.scale.setScalar(k);
    parent = axis;
    if ([3, 5, 9].includes(e) || (e === 12 && s === 1) || (e === 19 && s === -1)) {
      const rise = e === 19 ? 0.029 : e === 9 ? -0.05 : e === 5 ? 0.012 : 0.073;
      lock(
        iris,
        0.022,
        [-1, -0.7, 0, 0.7, 1].map((t) => [t * w, rise * (1 - t * t), 0.012 - 0.016 * t * t]),
      );
      if (e !== 5)
        lock(iris, 0.011, [
          [s * w * 0.72, rise * 0.46, 0],
          [s * w * 0.951, rise * 0.247, 0.005],
          [s * w * 1.139, rise * 0.402, 0.003],
        ]);
    } else {
      const lid = eyeSurface(mesh, w, h, iris, s, e, low);
      lock(
        '#3d2016',
        e === 4 ? 0.012 : 0.021,
        Array.from({ length: 13 }, (_, i) => lid(s * Math.cos((pi * i) / 12))),
      );
      if (e !== 4) {
        const lashes = e === 2 ? 5 : e === 15 ? 2 : 3;
        for (let j = 0; j < lashes; j++) {
          const ang = 0.276 + 0.146 * j,
            p = lid(s * Math.cos(ang));
          lock('#482419', 0.0075, [
            p,
            [p[0] + s * 0.019, p[1] + 0.006, p[2] + 0.009],
            [p[0] + s * (e === 2 ? 0.051 : 0.029), p[1] + (e === 2 ? 0.063 : 0.028), p[2] + 0.014],
          ]);
        }
      }
      if (e === 15 || e === 16) {
        lock(
          mix(skin, '#803b2a', 0.41),
          0.009,
          [-0.73, -0.32, 0.15, 0.59, 0.93].map((t) => {
            const [x, y, z] = lid(t * s, e === 15);
            return [x, y + (e === 15 ? 0.046 : -0.032), z - 0.01];
          }),
        );
      }
      if (e === 18) sign('heart', '#ff677e', -s * 0.02, 0.002, 0.076, 0.082);
      else if (e === 6) sign('star', '#fffbee', -0.012, 0.011, 0.074, 0.078);
      else if (e !== 11) {
        const glint = ball('#ffffff', -s * w * 0.112 + w * 0.207, h * 0.271, 0.066, w * 0.13, w * 0.136, 0.011);
        glint.material = glint.material.clone();
        glint.material.emissive.setHex(0xffffff);
        glint.castShadow = false;
      }
      if (e === 17) ball('#fffef8', -s * w * 0.112 - w * 0.279, h * 0.183, 0.066, 0.021).castShadow = false;
      ball('#ffeace', -s * w * 0.112 - w * 0.241, -h * 0.393, 0.064, e === 17 ? 0.023 : 0.011).castShadow = false;
    }
    parent = head;
    const b = a.brows,
      by = Math.max(ey + (h + 0.061) * k, 0.246 + a.browY * 0.018) + (b === 8 && s === 1 ? 0.1 : 0),
      tilt = [0, 0, 0.067, -0.058, 0, 0.02, 0.049, 0, -0.01, 0.054, 0.012, 0.021, -0.071, 0.061][b];
    const browPt = (t, y) => {
      const xx = x + s * t * (b === 7 ? 0.078 : b === 10 ? 0.184 : b === 13 ? 0.118 : 0.155);
      return [xx, y, surface(xx, y) + 0.025];
    };
    lock(mix(brows, skin, 0.075), b === 5 ? 0.064 : b === 7 ? 0.057 : b === 10 ? 0.018 : b >= 12 ? 0.043 : 0.029, [
      browPt(-1, by - tilt),
      browPt(
        b === 11 ? 0.41 : 0.05,
        by + [0.046, 0, 0.02, 0.016, 0.087, 0.028, 0.048, 0.005, 0.051, 0.007, 0.059, 0.084, 0.039, -0.007][b],
      ),
      browPt(1, by + tilt),
    ]);
    const cx = s * 0.565,
      cy = -0.394,
      cz = surface(cx, cy),
      cc = colors.cheek;
    if (a.cheek === 1 || a.cheek === 11) {
      for (let j = 1; j <= 28; j++) {
        const xx =
          s *
          (j <= 8
            ? 0.029 + 0.146 * (0.5 + 0.5 * Math.sin(j * 38 + s))
            : 0.568 + 0.159 * Math.cos(j * 2.3) * Math.sqrt(j / 28));
        const yy =
          j <= 8
            ? -0.239 + 0.047 * Math.cos(j * 7.71 + s)
            : -0.388 + 0.089 * Math.sin(j * 2.3 + s * 0.32) * Math.sqrt(j / 28);
        const shade = mix(mix(skin, '#dc4516', 0.63), cc, 0.181 + 0.081 * Math.sin(j * 23));
        const size = 0.006 + 0.005 * (0.5 + 0.5 * Math.cos(j * 26));
        const dot = ball(shade, xx, yy, surface(xx, yy) + 0.003, size, size, 0.003);
        dot.rotation.set(-yy, s * 0.57, 0, 'YXZ');
        dot.castShadow = dot.receiveShadow = false;
      }
    }
    switch (a.cheek) {
      case 12:
        for (const [j, c] of [cc, gold, '#59c7c3'].entries()) {
          const r = 0.106 - j * 0.029;
          path(
            c,
            0.014,
            ...Array.from({ length: 7 }, (_, i) => {
              const x = cx + r * Math.cos((i * pi) / 6),
                y = cy - 0.042 + r * Math.sin((i * pi) / 6);
              return [x, y, surface(x, y) + 0.012];
            }),
          );
        }
        break;
      case 13:
        if (s > 0) {
          sign('flower', cc, cx, cy, cz + 0.046, 0.093);
          sign('flower', light(cc), cx + 0.113, cy + 0.073, cz, 0.053);
        }
        break;
      case 14:
        for (const t of [-1, 0, 1]) {
          const u = cx + 0.078 * t;
          ball(cc, u, cy, surface(u, cy) + 0.013, 0.017, 0.049, 0.015, -0.44);
        }
        break;
      case 15: {
        const points = [
          [-0.123, 0.01],
          [-0.023, -0.046],
          [0.043, 0.047],
          [0.137, 0.024],
        ].map(([u, v]) => [cx + s * u, cy + v, surface(cx + s * u, cy + v) + 0.018]);
        path(cc, 0.006, ...points);
        points.forEach((p, i) => sign('star', i % 2 ? gold : cc, ...p, i === 2 ? 0.049 : 0.031));
        break;
      }
      case 4:
      case 5:
      case 8:
        sign(a.cheek === 4 ? 'star' : a.cheek === 5 ? 'flower' : 'heart', cc, cx, cy, cz + 0.05, 0.086);
        break;
      case 6:
      case 7:
        for (let j = 0; j < 2; j++)
          path(
            cc,
            a.cheek === 6 ? 0.012 : 0.021,
            [cx - s * 0.079, cy - 0.06 * j, cz + 0.089],
            [cx, cy - 0.054 * j, cz + 0.031],
            [cx + s * 0.111, cy - 0.09 * j + 0.023, cz - 0.063],
          );
        break;
      case 9:
        ball(cc, cx, cy, cz, 0.09);
        ball(skin, cx + 0.035, cy + 0.023, cz + 0.03, 0.084);
        break;
      case 10:
        ring(6, (t) => {
          const u = cx + 0.09 * Math.sin(t),
            v = cy + 0.07 * Math.cos(t);
          ball(cc, u, v, surface(u, v), 0.024);
        });
        break;
      case 11:
        if (s === 1)
          path(
            cc,
            0.021,
            [cx + 0.044, cy + 0.076, cz + 0.06],
            [cx - 0.025, cy, cz + 0.07],
            [cx + 0.041, cy, cz + 0.041],
            [cx - 0.02, cy - 0.081, cz + 0.005],
          );
        break;
    }
    if (a.earring) {
      const stud = a.earring === 1 && motif.earring == null;
      const xx = s * (fw * (0.958 + chin * 0.334) + ew * 0.225);
      const y = -0.324 - eh * 0.477;
      const z = 0.486;
      const drop = y - 0.184;
      polish(hoop(brass, xx, y, z, 0.05, 0.011));
      bead(stud ? earring : porcelain, xx, y, z + 0.027, stud ? 0.061 : 0.046);
      if (!stud) {
        polish(hoop(brass, xx, y - 0.066, z + 0.023, 0.027, 0.009, 1.541));
        polish(hoop(brass, xx, y - 0.102, z + 0.023, 0.027, 0.008, 1.062)).rotation.y = 0.9;
      }
      if (motif.earring != null) {
        ball(earring, xx, drop, z, 0.113, 0.113, 0.03);
        polish(hoop(brass, xx, drop, z + 0.006, 0.111, 0.009));
        icon(motif.earring, xx, drop, z + 0.031, 0.096);
      } else if ([2, 3, 5].includes(a.earring)) {
        const type = ['star', 'flower', null, 'heart'][a.earring - 2];
        sign(type, brass, xx, drop, z, 0.113);
        sign(type, earring, xx, drop, z + 0.031, 0.094);
        bead(porcelain, xx, drop + 0.012, z + 0.059, 0.019);
      } else if (a.earring === 6) {
        polish(hoop(earring, xx, drop, z, 0.086, 0.017));
        bead(porcelain, xx, drop - 0.083, z + 0.012, 0.026);
      } else if (a.earring === 4 || a.earring === 7) {
        if (a.earring === 4) bead(earring, xx, drop + 0.014, z + 0.019, 0.071);
        else {
          const gem = dress(
            earring,
            [
              [drop - 0.087, 0],
              [drop - 0.068, 0.052],
              [drop - 0.02, 0.071],
              [drop + 0.031, 0.05],
              [drop + 0.112, 0],
            ],
            0.82,
            xx,
          );
          polish(gem).position.z = z + 0.011;
        }
        bead(brass, xx, drop + 0.083, z + 0.02, 0.024);
      }
      parent = head;
    }
  }
  const m = a.mouth,
    lipHeight = { 1: 0.205, 4: 0.173, 7: 0.133, 8: 0.129, 9: 0.178, 12: 0.147, 15: 0.084, 16: 0.175, 17: 0.256 }[
      m
    ],
    my = (lipHeight ? -0.565 : -0.526) + a.mouthY * 0.011,
    mw =
      (1 + a.mouthSize * 0.065) *
      [
        0.208, 0.17, 0.162, 0.126, 0.074, 0.155, 0.147, 0.182, 0.052, 0.142, 0.083, 0.126, 0.2, 0.167, 0.103, 0.12,
        0.148, 0.148,
      ][m];
  const lip = (t, v) => [t * mw, my + v, surface(t * mw, my + v) + 0.006];
  if (lipHeight) {
    const smile = m !== 4 && m !== 8;
    const geo = new T.PlaneGeometry(2, 2, low ? 28 : 58, low ? 18 : 40);
    const p = geo.attributes.position,
      colors = [];
    const inside = new T.Color(lips).multiplyScalar(0.535),
      teeth = new T.Color('#fff9ec'),
      tongue = new T.Color('#ff9083');
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = 0.5 * p.getY(i) + 0.5,
        x = mw * u;
      const arc = Math.sqrt(Math.max(0, 1 - u * u));
      const y =
        my +
        lipHeight *
          (smile
            ? 0.235 + (m === 17 ? 0.024 : 0.17) * u * u + (v - 1) * arc ** (m === 17 ? 0.88 : 1.49)
            : (v - 0.5) * arc);
      p.setXYZ(i, x, y, surface(x, y) + 0.009 + 0.006 * arc);
      const color = inside.clone().multiplyScalar(0.94 - 0.34 * v);
      if (smile) {
        let fang = 0;
        if (m === 16) fang = 0.32 * T.MathUtils.smoothstep(0.436 - Math.abs(u), 0, 0.06);
        else if (m === 9) fang = 0.286 * Math.max(0, 1 - Math.abs(u - 0.534) * 6);
        else if (m === 12) fang = 0.6;
        else if (m === 15) fang = -0.32;

        color.lerp(teeth, T.MathUtils.smoothstep(v, 0.71 + 0.124 * u * u - fang, 0.742 + 0.124 * u * u - fang));
        color.lerp(tongue, 1 - T.MathUtils.smoothstep(v + u * u * 0.636, 0.31, 0.356));
      }
      colors.push(color.r, color.g, color.b);
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mouth = mesh(geo, '#ffffff');
    mouth.material = mouth.material.clone();
    mouth.material.vertexColors = true;
    mouth.castShadow = mouth.receiveShadow = false;
  } else if (m === 13 || m === 14) {
    lock(
      lips,
      0.016,
      m === 13
        ? [lip(-1, 0.006), lip(-0.2, -0.012), lip(0.67, 0.014), lip(1, 0.074)]
        : [lip(-1, 0), lip(0, 0.008), lip(1, 0)],
    );
  } else if (m === 6 || m === 10) {
    for (const s of sides)
      path(lips, 0.02, lip(s, m === 6 ? 0.022 : -0.018), lip(s * 0.52, m === 6 ? -0.025 : 0.021), lip(0, 0.012));
  } else {
    path(
      lips,
      m === 3 ? 0.016 : 0.011,
      lip(-1, m === 5 ? -0.02 : 0.032),
      lip(-0.646, m === 3 ? 0.007 : 0.001),
      lip(0, m === 3 ? 0.006 : -0.02),
      lip(0.646, m === 3 ? 0.007 : 0.001),
      lip(1, m === 5 ? 0.072 : 0.031),
    );
    if (m === 0) for (const s of sides) ball(lips, ...lip(s, 0.032), 0.014);
    if (m === 2 || m === 11) for (const s of sides) ball(lips, ...lip(s * 1.22, 0.037), m === 2 ? 0.019 : 0.028);
  }
  const special =
    suit && costume(a.suit, low, { ball, dress, path, hoop, sign, bead, ribbon, mesh, polish, ring, lock });
  const h = a.hair,
    H = a.hat,
    cap = suit || (H && ![5, 6, 7, 11, 12, 18].includes(H));
  // Keep ears visible between the side locks.
  layer = 'hair';
  if (h !== 23) {
    const packed = a.bag && a.bag !== 9,
      long = [2, 3, 15, 17, 20].includes(h),
      short = [0, 9, 16, 21].includes(h),
      puff = h === 13;
    const radius = Math.max(h === 9 ? 1.028 : h === 1 ? 1.054 : 1.069, fw + 0.036);
    const scalp = new T.SphereGeometry(1, 64, 22, 0, 2 * pi, 0, 1.541);
    const p = scalp.attributes.position,
      uv = scalp.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = 1 - uv.getY(i),
        a = 2 * pi * uv.getX(i);
      const front = Math.max(0, Math.sin(a));
      const line =
        (h === 9 ? 0.44 : 0.536) * Math.pow(front, 2.2) + 0.05 * Math.sin(7 * a) + 0.073 * Math.cos(4 * a + 0.24);
      const theta = (1.699 - line + 0.67 * Math.max(0, -Math.sin(a))) * t;
      const stretch = 1 + Math.max(0, -chin * Math.cos(theta)) * 0.88;
      p.setXYZ(i, -Math.cos(a) * Math.sin(theta) * stretch, Math.cos(theta), Math.sin(a) * Math.sin(theta));
      uv.setXY(i, t, uv.getX(i));
    }
    scalp.computeVertexNormals();
    mesh(scalp, hair, 0, 0.006, 0, radius, h === 9 ? 1.082 : 1.161, 0.985);
    ball(hair, 0, 0.139, -0.376, radius, 1.005, 0.791);
    if (h === 1) {
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          const z = 0.422 - j * 0.126,
            k = j / 2;
          lock(hair, 0.116, [
            [0.16, 1.13, z],
            [s * 0.57, 1.111 - 0.104 * k, z],
            [s * 0.962, 0.637 - 0.109 * k, z - 0.06],
            [s * 1.128, 0.287 - 0.204 * k, z - 0.117],
            [s * (1.242 + 0.065 * k), 0.026 - 0.248 * k, z - 0.111],
            [s * (1.286 + 0.041 * k), 0.021 - 0.398 * k, z - 0.185],
          ]);
        }
    }
    if (h === 9) {
      for (const s of sides) {
        for (let i = 0; i < 4; i++) {
          const z = 0.47 - i * 0.136;
          lock(hair, 0.072, [
            [0.51 * s, 0.844, z * 0.596],
            [0.845 * s, 0.51, z * 0.764],
            [s * radius * (0.914 + 0.018 * i), 0.143, z * 0.839],
            [s * radius * (0.893 + 0.026 * i), -0.211 + i * 0.017, z * 0.842],
          ]);
        }
      }
    }
    if (h !== 1 && h !== 9) {
      const part = [3, 7].includes(a.bang) ? 0.326 : 0.087;
      for (const s of sides) {
        for (let j = 0; j < 4; j++) {
          const d = j / 3,
            bend = 0.046 * Math.sin(j * 4.26 + s + h);
          lock(
            j === 2 ? mix(hair, ink, 0.104) : hair,
            0.129 + 0.04 * d,
            [
              [part, 1.083, 0.179],
              [s * (0.362 + 0.245 * d), 1.062 + 0.064 * bend, 0.577 - 0.497 * d],
              [s * (0.729 + 0.237 * d), 0.676 + bend, 0.69 - 0.468 * d],
              [s * (0.888 + 0.16 * d), 0.343 + bend, 0.465 - 0.219 * d],
              [s * (0.985 + 0.098 * d), -0.008 - 0.162 * d, 0.271 - 0.191 * d],
              [s * (0.89 + 0.15 * d), short ? -0.173 : -0.496, 0.146 - 0.202 * d],
            ],
            0.79,
          );
        }
        if (!short)
          lock(hair, 0.048, [
            [s * 0.694, 0.655, 0.562],
            [s * 0.89, 0.221, 0.542],
            [s * 0.864, -0.198, 0.501],
            [s * 0.883, -0.549, 0.35],
          ]);
      }
    }
    if (!short)
      ball(
        hair,
        0,
        long && !packed ? -0.412 : -0.194,
        -0.421,
        1.088,
        long && !packed ? (h === 2 ? 1.04 : 1.427) : 0.72,
        0.66,
      );
    if (h === 1) {
      ball(dark(hair), 0, -0.499, -0.437, 0.946, 0.525, 0.548);
      const amber = mix(hair, '#dc844e', 0.093);
      for (const s of sides) {
        // Section the bob from the nape to the crown, leaving the ear exposed.
        for (let j = 0; j < 7; j++) {
          const t = j / 6,
            z = 0.033 - 0.773 * t,
            q = 1.052 + 0.089 * Math.sin(t * pi),
            wave = Math.sin(j * 4.27 + s);
          lock(
            j % 2 ? dark(hair) : hair,
            0.193,
            [
              [0.12, 1.035, z * 0.5],
              [s * 0.733, 0.763, z],
              [s * q, 0.118, z],
              [s * (q + 0.094 + 0.038 * wave), -0.35, z - 0.11],
              [s * (q - 0.019), -0.774 + 0.058 * wave, z - 0.141],
              [s * (0.756 - 0.331 * t), -0.923 + 0.078 * wave, z - 0.142],
              [s * (0.391 - 0.541 * t), -0.797 + 0.105 * wave, z - 0.131],
            ],
            1.02,
          );
        }
        for (let j = 0; j < 6; j++) {
          const t = j / 5,
            side = s * (1.061 + 0.123 * t),
            k = Math.sin(j * 2.117 + s),
            z = 0.102 - 0.482 * t;
          lock(
            j === 2 ? amber : hair,
            0.119 + 0.022 * Math.sin(j * 1.932),
            [
              [0.185, 1.104, 0.274 - 0.332 * t],
              [s * (0.451 + 0.258 * t), 1.033 + 0.04 * k, 0.524 - 0.502 * t],
              [s * (0.831 + 0.129 * t), 0.624 + 0.06 * k, 0.46 - 0.453 * t],
              [side, 0.135 + 0.102 * k, z + 0.161],
              [s * (1.155 + 0.14 * t + 0.067 * k), -0.156 - 0.031 * j, z + 0.116],
              [s * (1.215 + 0.063 * t + 0.078 * k), -0.527 - 0.043 * j, z + 0.033],
              [s * (1.148 + 0.091 * k), -0.743 - 0.111 * t, z + 0.027],
              [s * (0.954 + 0.135 * k), -0.753 - 0.152 * t + 0.073 * k, z + 0.041],
            ],
            0.941,
          );
        }
        // The curls turn inwards and then flick back out at the tips.
        for (let j = 0; j < 5; j++) {
          const t = j / 4,
            k = Math.cos(j * 4.778 + s);
          lock(
            j === 1 ? amber : mix(hair, ink, 0.117),
            0.112,
            [
              [s * (0.923 + 0.134 * t), -0.227, 0.076],
              [s * (1.044 - 0.19 * t), -0.541 + 0.035 * k, 0.192],
              [s * (1.019 - 0.33 * t), -0.754 - 0.16 * t, 0.21],
              [s * (0.887 - 0.294 * t), -0.869 - 0.126 * t, 0.167],
              [s * (0.653 - 0.121 * t), -0.833 - 0.147 * t + 0.108 * k, 0.087],
            ],
            0.94,
          );
        }
        lock(mix(hair, ink, 0.1), 0.099, [
          [s * 0.658, 0.58, 0.634],
          [s * 0.816, 0.331, 0.696],
          [s * 0.913, 0.164, 0.557],
          [s * 0.961, -0.132, 0.388],
        ]);
        lock(hair, 0.053, [
          [s * 0.749, 0.601, 0.569],
          [s * 0.897, 0.153, 0.641],
          [s * 0.872, -0.247, 0.561],
          [s * 0.806, -0.574, 0.428],
          [s * 0.945, -0.843, 0.271],
        ]);
        lock(dark(hair), 0.107, [
          [s * 1.093, -0.418, 0.271],
          [s * 0.893, -0.768, 0.296],
          [s * 0.731, -0.936, 0.184],
          [s * 0.646, -1.023, 0.103],
          [s * 0.568, -0.931, 0.021],
        ]);
        lock(amber, 0.036, [
          [s * 0.89, 0.44, 0.474],
          [s * 0.88, 0.077, 0.563],
          [s * 0.872, -0.237, 0.507],
          [s * 0.879, -0.605, 0.356],
          [s * 0.793, -0.728, 0.211],
        ]);
      }
    }
    if (h !== 9 && h !== 1)
      for (const s of sides) {
        const end = short ? -0.18 : long ? (h === 2 ? -1.24 : -1.83) : h === 1 ? -0.84 : -0.56;
        lock(hair, 0.235, [
          [s * 0.63, 0.86, 0.31],
          [s * 0.896, 0.49, 0.369],
          [s * 0.938, -0.026, 0.291],
          [s * 0.831, end, 0.117],
        ]);
        if (!short)
          for (let j = 0; j < 3; j++)
            lock(j === 1 ? mix(hair, ink, 0.16) : hair, 0.271, [
              [s * 0.68, 0.72, -0.36 * j],
              [s * 0.969, 0, -0.035 - 0.28 * j],
              [s * (1.024 + 0.04 * j), end * 0.81, -0.18 - 0.22 * j],
              [s * (0.82 + (h === 15 ? 0.38 : 0)), end - 0.086 * j, -0.17 - 0.23 * j],
            ]);
        if ([4, 10, 19, 12].includes(h) && (h !== 10 || s === 1)) {
          const y = h === 19 ? 0.76 : h === 12 ? -0.28 : 0.39;
          ball(gold, s * 1.03, y, -0.33, 0.19);
          lock(hair, 0.326, [
            [s * 0.98, y, -0.391],
            [s * 1.27, y + 0.066, -0.45],
            [s * 1.386, y - 0.48, -0.466],
            [s * 1.51, y - 1.21, -0.32],
          ]);
        }
        if (h === 6 || h === 18) {
          const y = h === 6 ? (cap ? 0.436 : 0.799) : -0.464;
          ball(hair, s * 0.962, y, -0.451, 0.412);
          for (let j = 0; j < 3; j++) {
            const d = 0.116 * j;
            lock(hair, 0.098, [
              [s * 0.645, y + 0.14, -0.21],
              [s * 0.943, y + 0.331 - d, -0.092],
              [s * 1.241, y + 0.16 - d, -0.121],
              [s * 1.297, y - 0.063 - d, -0.269],
              [s * 1.14, y - 0.27, -0.43],
            ]);
          }
          for (let j = -1; j <= 1; j++)
            ball(hair, s * (0.975 + 0.158 * j), y + 0.065, -0.369, 0.221, 0.36, 0.36, s * -0.28);
        }
        if (h === 14) {
          ball(gold, s * 1.03, -0.509, -0.08, 0.127);
          lock(hair, 0.248, [
            [s * 0.939, -0.396, -0.136],
            [s * 1.183, -0.79, -0.093],
            [s * 1.268, -1.102, -0.122],
            [s * 1.117, -1.372, -0.096],
          ]);
        }
        if ([11, 12, 20].includes(h)) {
          const curl = h === 12 || h === 20;
          for (let i = 0; i < 6; i++) {
            ball(
              hair,
              s * ((h === 12 ? 1.337 : 0.971) + 0.08 * (i % 2)),
              -0.356 - i * 0.19,
              -0.19 + i * (curl ? 0.024 : 0.086),
              (curl ? 0.299 : 0.203) - i * 0.012,
              0.208,
              0.178,
              s * (i % 2 ? -0.71 : 0.71),
            );
          }
          if (!curl) sign('bow', gold, s * 1.014, -1.422, 0.396, 0.139);
        }
      }
    if ([5, 7, 17, 22].includes(h)) {
      ball(hair, 0, h === 22 ? -0.539 : cap ? 0.529 : 0.986, -0.896, h === 7 ? 0.614 : 0.511);
      if (h === 5 || h === 17)
        lock(hair, 0.41, [
          [0, 1, -0.86],
          [0, 0.858, -1.344],
          [0, -0.14, -1.401],
          [packed ? 0.769 : 0.32, packed ? -0.614 : -1.05, -1.223],
        ]);
    }
    if (puff || h === 8)
      ring(puff ? 21 : 15, (t, i) => {
        const y = 0.245 + 0.763 * Math.cos(t);
        ball(
          hair,
          (puff ? 1.116 : 1.039) * Math.sin(t),
          cap ? Math.min(0.56, y) : y,
          -0.294,
          (puff ? 0.541 : 0.293) + 0.03 * (i % 3),
        );
      });
    if (!cap && h === 21)
      for (let i = 0; i < 6; i++) ball(hair, 0, 1.211 - 0.025 * i, 0.452 - i * 0.242, 0.166, 0.366, 0.24);
    if (!cap && [0, 16, 15].includes(h))
      for (let j = -2; j <= 2; j++) {
        const x = 0.205 * j;
        lock(hair, 0.137, [
          [x - 0.334, 0.751, 0.346],
          [x - 0.244, 1.109 - 0.026 * j * j, 0.333],
          [x + 0.066, 1.207 + 0.049 * Math.sin(j + h), 0.189],
          [x + 0.304, h === 16 ? 1.071 : 1.209, 0.043],
        ]);
      }
    if (!cap && h === 16) {
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          const y = 0.511 - j * 0.224;
          lock(hair, 0.145, [
            [s * 0.672, y + 0.349, 0.328],
            [s * 0.977, y + 0.201, 0.41],
            [s * 1.118, y, 0.326],
            [s * 1.273, y + 0.051, 0.102],
          ]);
        }
    }
    const f = a.bang;
    if (!f && h !== 9)
      for (const s of sides)
        for (let j = 0; j < 4; j++) {
          const d = j / 3;
          lock(hair, 0.137, [
            [0.036 * s, 0.571, 0.77],
            [s * (0.392 + 0.113 * d), 0.707 - 0.152 * d, 0.824],
            [s * (0.687 + 0.139 * d), 0.551 - 0.167 * d, 0.62],
            [s * 0.993, 0.207, 0.344],
          ]);
        }
    if (f === 1) {
      const forelocks = [
        [
          0.177,
          [
            [0.19, 1.091, 0.452],
            [-0.119, 1.132, 0.521],
            [-0.469, 0.962, 0.671],
            [-0.749, 0.549, 0.622],
            [-1.021, 0.233, 0.499],
            [-1.14, 0.188, 0.332],
          ],
        ],
        [
          0.165,
          [
            [0.143, 1.098, 0.489],
            [-0.224, 1.034, 0.702],
            [-0.448, 0.74, 0.894],
            [-0.666, 0.495, 0.815],
            [-0.91, 0.467, 0.675],
            [-1.054, 0.567, 0.522],
          ],
        ],
        [
          0.156,
          [
            [0.167, 1.112, 0.421],
            [-0.028, 0.895, 0.829],
            [-0.236, 0.587, 0.955],
            [-0.406, 0.358, 0.866],
            [-0.676, 0.247, 0.776],
          ],
        ],
        [
          0.137,
          [
            [0.193, 1.091, 0.49],
            [0.121, 0.797, 0.826],
            [0.013, 0.421, 0.978],
            [-0.115, 0.172, 0.941],
            [-0.281, 0.104, 0.882],
          ],
        ],
        [
          0.092,
          [
            [0.138, 1.071, 0.475],
            [0.185, 0.777, 0.881],
            [0.171, 0.459, 0.976],
            [0.076, 0.249, 0.967],
            [-0.05, 0.139, 0.921],
          ],
        ],
        [
          0.174,
          [
            [0.119, 1.062, 0.388],
            [0.412, 1.018, 0.644],
            [0.671, 0.708, 0.726],
            [0.863, 0.273, 0.609],
            [1.093, 0.103, 0.398],
            [1.192, 0.137, 0.205],
          ],
        ],
        [
          0.141,
          [
            [0.158, 1.094, 0.484],
            [0.311, 0.846, 0.819],
            [0.462, 0.588, 0.899],
            [0.689, 0.346, 0.774],
            [0.934, 0.231, 0.513],
          ],
        ],
        [
          0.064,
          [
            [0.146, 1.059, 0.515],
            [0.233, 0.75, 0.883],
            [0.338, 0.517, 0.929],
            [0.553, 0.361, 0.853],
            [0.714, 0.279, 0.74],
          ],
        ],
        [
          0.053,
          [
            [0.139, 1.084, 0.454],
            [-0.227, 1.126, 0.678],
            [-0.552, 0.891, 0.843],
            [-0.724, 0.569, 0.76],
            [-0.948, 0.474, 0.642],
          ],
        ],
        [
          0.072,
          [
            [0.098, 1.08, 0.493],
            [-0.196, 0.847, 0.881],
            [-0.401, 0.55, 0.894],
            [-0.583, 0.363, 0.785],
            [-0.749, 0.266, 0.693],
          ],
        ],
      ];
      for (const [i, [w, points]] of forelocks.entries())
        lock(i === 1 || i === 7 ? mix(hair, '#be6635', 0.075) : hair, w, points, 0.648);
    } else if (f) {
      if ([3, 4, 7, 9].includes(f)) {
        const split = f === 3 ? 0.438 : f === 7 ? 0.606 : f === 9 ? -0.058 : 0;
        for (const s of sides) {
          for (let j = 0; j < 3; j++) {
            const d = j / 2,
              wide = 1 - s * split,
              wave = Math.sin(j * 4.78 + s);
            const tip = s * (0.836 + 0.161 * d);
            const y = (f === 9 ? 0.205 : f === 7 ? 0.16 : f === 4 ? 0.039 : 0.221) + 0.204 * d + 0.081 * wave;
            lock(j === 1 ? mix(hair, ink, 0.12) : hair, 0.123 + 0.066 * wide, [
              [split, 1.096, 0.419],
              [split * 0.812 + s * (0.077 + 0.26 * d), 0.947 + 0.026 * wave, 0.727 - 0.096 * d],
              [split * 0.57 + s * (0.338 + 0.25 * d), 0.571 + 0.068 * d, 0.917 - 0.171 * d],
              [s * (0.671 + 0.122 * d) + split * 0.166, y + 0.141, 0.827 - 0.177 * d],
              [tip, y, 0.499],
            ]);
          }
          if (f === 9)
            lock(hair, 0.174, [
              [s * 0.286, 1.071, 0.562],
              [s * 0.165, 0.75, 0.902],
              [s * 0.221, 0.427, 0.942],
              [s * 0.412, 0.319, 0.839],
              [s * 0.541, 0.414, 0.822],
            ]);
        }
      } else {
        const count = f === 2 ? 9 : f === 6 ? 8 : 7;
        for (let j = 0; j < count; j++) {
          const u = (2 * j) / (count - 1) - 1,
            x = 0.818 * u,
            wave = Math.sin(5.6 * j + f),
            z = Math.sqrt(1 - 0.693 * x * x);
          const y =
            f === 8
              ? 0.209 + 0.137 * (j % 2)
              : f === 6
                ? 0.182 + 0.108 * u * u + 0.084 * wave
                : f === 5
                  ? 0.331 + 0.087 * wave
                  : 0.246 + 0.056 * u * u + 0.027 * wave;
          const sweep = f === 6 ? -0.201 : f === 5 ? 0.157 : 0.084 * wave;
          lock(
            j % 4 === 1 ? mix(hair, ink, 0.123) : hair,
            f === 6 ? 0.108 : f === 5 ? 0.208 : 0.17,
            [
              [x * 0.477 - sweep, 1.1, 0.334],
              [x * 0.817 - sweep, 0.851, 0.684 * z],
              [x - sweep * 0.64, 0.536, 0.958 * z],
              [x + sweep * 0.228, y + 0.117, 0.994 * z],
              [x + sweep * 0.468, y, 0.862 * z],
            ],
            f === 5 ? 0.951 : 0.651,
          );
        }
      }
    }
    layer = 'clip';
    if (a.clip || motif.clip != null) {
      const x = cap ? 0.852 : 0.753,
        y = cap ? 0.355 : 0.387,
        z = cap ? 0.904 : 0.857;
      if (a.clip !== 1) ball(clip, x, y, z - 0.119, 0.077, 0.054, 0.161);
      if (motif.clip != null) {
        polish(hoop(brass, x, y, z + 0.013, 0.214, 0.016, 0.941));
        ball(clip, x, y, z, 0.219, 0.203, 0.074);
        icon(motif.clip, x, y, z + 0.073, 0.171);
      } else if (a.clip === 1) {
        path(
          '#ffbf29',
          0.026,
          [x - 0.057, y + 0.138, z],
          [x - 0.006, y - 0.042, z + 0.029],
          [x + 0.049, y - 0.061, z + 0.033],
          [x + 0.071, y - 0.019, z + 0.028],
          [x + 0.027, y + 0.121, z],
        );
        ball(dark(clip), x - 0.013, y + 0.097, z + 0.034, 0.051);
        for (const s of sides) {
          const u = x - 0.018,
            v = y + 0.111;
          lock(clip, 0.089, [
            [u, v, z + 0.066],
            [u + s * 0.086, v + 0.052, z + 0.107],
            [u + s * 0.164, v + 0.099 + s * 0.037, z + 0.088],
            [u + s * 0.235, v + 0.211 + s * 0.064, z + 0.029],
          ]);
          lock(light(clip), 0.009, [
            [u, v, z + 0.093],
            [u + s * 0.1, v + 0.055, z + 0.164],
            [u + s * 0.184, v + 0.117 + s * 0.041, z + 0.123],
          ]);
        }
        bead(gold, x - 0.022, y + 0.117, z + 0.132, 0.036);
      } else if (a.clip === 8) {
        ring(8, (t) => ball(clip, x + 0.121 * Math.sin(t), y + 0.121 * Math.cos(t), z, 0.055, 0.103, 0.047, -t));
        bead(gold, x, y, z + 0.042, 0.072);
        ring(7, (t) => ball(brass, x + 0.073 * Math.cos(t), y + 0.073 * Math.sin(t), z + 0.07, 0.013));
      } else if (a.clip === 2)
        for (const i of [0, 1]) {
          const v = y + i * 0.108;
          polish(ball(clip, x, v, z, 0.193, 0.043, 0.064, -0.38));
          bead(porcelain, x - 0.123, v + 0.049, z + 0.045, 0.032);
        }
      else if ([7, 10, 11].includes(a.clip))
        for (let j = -1; j <= 1; j++) {
          if (a.clip === 7) {
            if (!j) continue;
            path(dark(clip), 0.014, [x, y + 0.159, z], [x + j * 0.084, y, z]);
          }
          ball(
            a.clip === 10 && !j ? cream : clip,
            x + j * 0.119,
            y - (a.clip === 11 ? 0.045 : 0.084) * Math.abs(j),
            z,
            a.clip === 11 ? 0.123 : 0.086,
          );
        }
      else {
        sign(['flower', 'bow', 'star', 'sun', null, 'flower', 'heart'][a.clip - 3], clip, x, y, z, 0.179);
        if (a.clip === 5) sign('star', gold, x + 0.225, y - 0.113, z - 0.05, 0.097);
      }
    }
  }
  layer = 'hat';
  if (special) {
    // Tuck tall locks under the conical brim without scaling the fringe or side hair.
    if (bamboo)
      for (const m of head.children) {
        if (m.userData.layer !== 'hair') continue;
        m.updateMatrix();
        const inverse = m.matrix.clone().invert();
        const point = new T.Vector3();
        if (m.geometry === sphere) m.geometry = sphere.clone();
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(m.matrix);
          const ceiling = 1.35 - 0.43 * Math.hypot(point.x, point.z);
          if (point.y <= ceiling) continue;
          point.y = ceiling;
          point.applyMatrix4(inverse);
          pos.setXYZ(i, point.x, point.y, point.z);
        }
        m.geometry.computeVertexNormals();
      }
    const headwear = new T.Group();
    head.add(headwear);
    parent = headwear;
    if (h === 23) headwear.position.y = fh - (a.suit === 'wisteria' ? 1.29 : 1.13);
    special.hat();
    parent = head;
  }
  if (H) {
    const hatGroup = new T.Group();
    head.add(hatGroup);
    parent = hatGroup;
    if (h === 23) {
      hatGroup.position.y = fh - 1.165;
      if ([5, 6, 7, 12, 18].includes(H)) {
        const band = mesh(new T.TorusGeometry(1, 0.054, 9, 44, pi), hat, 0, 0.159, 0, fw, fh, 1);
        band.rotation.x = 0.123;
      }
    }
    if (cap) {
      const brim = [3, 9, 10, 13, 16].includes(H);
      const y = H === 16 ? 0.93 : 0.917;
      const edge = mix(hat, cream, 0.34);
      if (H === 2) {
        hatGroup.rotation.z = 0.109;
        dress(
          dark(hat),
          [
            [0.697, 1.129],
            [0.724, 1.167],
            [0.817, 1.169],
            [0.846, 1.128],
          ],
          0.99,
        );
        hoop(edge, 0, 0.751, 0, 1.168, 0.012, 0.986).rotation.x = pi / 2;
        path(hat, 0.052, [0, 1.485, 0], [0.05, 1.608, 0], [0.151, 1.647, 0]);
      }
      ball(hat, 0, y + 0.099, 0, 1.269, H === 16 ? 0.821 : H === 2 ? 0.493 : 0.658, 1.231, 0);
      if (brim && H !== 10 && H !== 3)
        ball(H === 16 ? cream : hat, 0, y - 0.053, 0, H === 10 ? 1.564 : 1.357, 0.102, H === 10 ? 1.459 : 1.238);
      if (H === 1 || H === 3 || H === 10 || H === 9) {
        const ribbon = fabrics.hat.contrast;
        dress(
          ribbon,
          [
            [0.837, 1.294],
            [0.851, 1.306],
            [0.987, 1.306],
            [1.005, 1.281],
          ],
          0.996,
        );
        if (H === 10 && motif.hat == null) {
          for (let j = 0; j < 4; j++)
            dress(
              dark(hat),
              [
                [1.067 + j * 0.056, 1.265 - j * 0.018],
                [1.081 + j * 0.056, 1.265 - j * 0.018],
              ],
              0.977,
            );
          sign('flower', gold, 0.627, 0.964, 1.161, 0.239);
          ball('#864324', 0.627, 0.964, 1.254, 0.078);
        }
        if (H === 1 || H === 9)
          for (const side of sides) {
            path(
              light(hat),
              0.014,
              [0, 1.664, 0],
              [side * 0.416, 1.556, 0.596],
              [side * 0.69, 1.32, 0.86],
              [side * 0.79, 1.005, 1.012],
            );
            hoop(ribbon, side * 0.811, 1.198, 0.906, 0.048, 0.014).rotation.y = side * 0.64;
          }
      }
      if (H === 3 || H === 10) {
        dress(
          hat,
          [
            [0.664, H === 10 ? 1.459 : 1.311],
            [0.672, H === 10 ? 1.541 : 1.377],
            [0.688, H === 10 ? 1.548 : 1.377],
            [0.769, 1.303],
            [0.891, 1.187],
          ],
          0.924,
        );
      }
      if (H === 1 || H === 9) ball(hat, 0, 0.725, 0.984, 1.02, 0.083, 0.635).rotation.x = 0.142;
      if ([1, 9, 19].includes(H)) ball(dark(hat), 0, 1.632, 0, 0.11, 0.086, 0.114);
      if ([3, 4, 9, 10, 17, 19].includes(H))
        ball(H === 4 ? light(hat) : H === 17 ? cream : fabrics.hat.contrast, 0, 0.931, 0, 1.279, 0.194, 1.258);
      if ([3, 10].includes(H)) {
        for (const j of [0, 1, 2]) {
          const radius = (H === 3 ? 1.369 : 1.543) - j * (H === 3 ? 0.036 : 0.098);
          hoop(j === 0 ? dark(hat) : edge, 0, 0.686 + j * 0.034, 0, radius, 0.013, 0.924).rotation.x = pi / 2;
        }
      }
      if (H === 1 || H === 9) {
        for (const k of [0.92, 0.979])
          path(
            k === 0.92 ? edge : dark(hat),
            0.012,
            ...Array.from({ length: 15 }, (_, j) => {
              const t = (pi * j) / 14;
              return [
                1.02 * k * Math.cos(t),
                0.73 - 0.09 * k * Math.sin(t) + 0.08 * Math.sqrt(1 - k * k),
                0.984 + 0.629 * k * Math.sin(t),
              ];
            }),
          );
      }
      if (motif.hat != null) {
        const hY = H === 2 ? 1.107 : 1.234;
        ball(fabrics.hat.contrast, -0.122, hY, 1.17, 0.252, 0.249, 0.096);
        hoop(dark(hat), -0.122, hY, 1.211, 0.239, 0.014);
        icon(motif.hat, -0.122, hY, 1.264, 0.194);
      }
      if (H === 4) {
        const yarn = mix(hat, cream, 0.176);
        ball(cream, 0, 1.743, 0, 0.222);
        ring(low ? 8 : 12, (t, j) =>
          ball(
            j % 2 ? porcelain : cream,
            0.16 * Math.sin(t),
            1.79 + 0.057 * Math.cos(3 * t),
            0.16 * Math.cos(t),
            0.112,
          ),
        );
        dress(
          yarn,
          [
            [0.689, 1.169],
            [0.711, 1.27],
            [0.757, 1.302],
            [0.977, 1.303],
            [1.04, 1.274],
            [1.061, 1.207],
          ],
          0.986,
        );
        ring(low ? 34 : 58, (t) => {
          ball(yarn, 1.291 * Math.sin(t), 0.881, 1.271 * Math.cos(t), 0.06, 0.172, 0.053);
        });
        for (const y of [0.743, 1.02]) hoop(dark(yarn), 0, y, 0, 1.293, 0.016, 0.985).rotation.x = pi / 2;
        if (!low)
          ring(18, (t) =>
            path(
              edge,
              0.014,
              ...Array.from({ length: 9 }, (_, j) => {
                const a = 0.035 + j * 0.167;
                return [
                  1.268 * Math.cos(a) * Math.sin(t),
                  1.016 + 0.657 * Math.sin(a),
                  1.23 * Math.cos(a) * Math.cos(t),
                ];
              }),
            ),
          );
      }
      if (H === 13 && motif.hat == null) {
        dress(
          fabrics.hat.accent,
          [
            [0.967, 1.28],
            [1.044, 1.28],
          ],
          0.985,
        );
        for (let i = 0; i < 4; i++)
          sign('star', cream, 0.084 + 0.22 * i, 1.28 + 0.093 * Math.sin(i * 4), 1.16 - i * 0.074, 0.071);
      }
      if (H === 13 || H === 17) {
        lock(
          hat,
          0.566,
          [
            [0, 0.835, 0],
            [0, 1.346, 0],
            [0.249, 1.783, 0],
            [0.743, 1.711, 0],
            [0.935, 1.5, 0],
          ],
          1,
        );
        if (H === 13) sign('star', gold, -0.367, 1.25, 1.151, 0.223);
        else ball(cream, 0.924, 1.504, 0.213, 0.293);
      }
      if (H === 14)
        for (let i = -1; i <= 1; i++) ball(hat, i * 0.613, 1.543 - 0.171 * Math.abs(i), 0, 0.588, 0.594, 0.96);
      if (H === 8)
        for (const s of sides) {
          ball(hat, s * 0.864, 1.543, 0, 0.336);
          ball(cream, s * 0.864, 1.543, 0.239, 0.192);
        }
      if (H === 15)
        for (let i = 0; i < 6; i++) ball(light(hat), 0, 1.651 - 0.014 * i, 0.664 - 0.323 * i, 0.179, 0.288, 0.22);
      if (H === 16)
        for (let i = 0; i < 7; i++) {
          const t = i * 0.89;
          ball(cream, 1.163 * Math.sin(t), 1.232, 1.107 * Math.cos(t), 0.175);
        }
      if (H === 19) path(dark(hat), 0.046, [-0.67, 0.94, 1.061], [0, 0.894, 1.26], [0.67, 0.94, 1.061]);
      if (H === 15) {
        ball(light(hat), 0, 0.941, 1.141, 0.548, 0.202, 0.203);
        for (const s of sides) {
          ball(cream, s * 0.406, 1.271, 1.095, 0.168);
          ball(ink, s * 0.406, 1.292, 1.233, 0.08);
          ball(cream, s * 0.38, 1.326, 1.306, 0.022);
          ball(dark(hat), s * 0.147, 0.983, 1.326, 0.042);
        }
      }
      if (motif.hat == null && [1, 8, 19].includes(H))
        sign(H === 8 ? 'bear' : 'star', cream, 0, 1.125, 1.241, 0.171);
    } else if (H === 7)
      for (let j = -4; j <= 4; j++)
        sign(
          'flower',
          j % 2 ? hat : light(hat),
          1.119 * Math.sin(j * 0.36),
          0.687 - 0.15 * Math.abs(Math.sin(j * 0.36)),
          1.124 * Math.cos(j * 0.36),
          0.19,
        );
    else if (H === 11) {
      dress(
        hat,
        [
          [0.927, 0.533],
          [1.211, 0.56],
          [1.247, 0.567],
        ],
        1,
      );
      for (const y of [1.111, 1.209]) hoop(brass, 0, y, 0, 0.556, 0.022).rotation.x = pi / 2;
      ring(7, (t, j) => {
        bead(j % 2 ? porcelain : fabrics.hat.accent, 0.573 * Math.sin(t), 1.209, 0.573 * Math.cos(t), 0.059);
        const x = 0.526 * Math.sin(t),
          z = 0.526 * Math.cos(t);
        mesh(new T.ConeGeometry(0.264, 0.473, 5), hat, x, 1.363, z);
        bead(gold, x, 1.594, z, 0.071);
      });
    } else
      for (const s of sides) {
        if (H === 18) {
          hoop(hat, s * 0.342, 0.739, 1.096, 0.32, 0.069);
          ball('#456478', s * 0.342, 0.739, 1.062, 0.31, 0.31, 0.089);
        } else if (H === 12) {
          path(hat, 0.08, [s * 0.593, 0.767, 0], [s * 0.888, 1.161, 0], [s * 0.87, 1.531, 0]);
          path(hat, 0.064, [s * 0.844, 1.185, 0], [s * 1.153, 1.366, 0]);
        } else {
          const rabbit = H === 6;
          if (rabbit) {
            ball(hat, s * 0.546, 1.315, 0, 0.231, 0.683, 0.176, -s * 0.218);
            ball(light(hat), s * 0.546, 1.331, 0.077, 0.152, 0.516, 0.131, -s * 0.218);
          } else {
            mesh(new T.ConeGeometry(0.41, 0.83, 4), hat, s * 0.733, 1.095, 0, 1, 1, 1, -s * 0.381);
            ball(light(hat), s * 0.735, 1.099, 0.215, 0.147, 0.172, 0.055, -s * 0.4);
          }
        }
      }
  }
  parent = head;
  layer = 'glasses';
  const g = a.glasses;
  if (g) {
    const glassGroup = new T.Group();
    head.add(glassGroup);
    parent = glassGroup;
    const gz = 1.022,
      w = Math.min(ex - 0.041, g === 5 ? 0.347 : 0.298);
    const thickness = g === 6 ? 0.014 : g === 4 || g === 5 ? 0.033 : 0.023;
    const smoked = g === 4 || g === 11;
    polish(
      path(
        g === 8 || g === 6 ? brass : glasses,
        0.019,
        [-ex + 0.932 * w, ey, gz - 0.016],
        [0, ey + 0.042, gz],
        [ex - 0.932 * w, ey, gz - 0.016],
      ),
    );
    for (const s of sides) {
      const x = s * ex,
        r = g === 3 ? 0.201 : g === 11 ? 0.182 : w * 0.939;
      const rimPoint = (t) => {
        const u = Math.cos(t),
          v = Math.sin(t);
        const sq = (n) => ([2, 4, 8, 11].includes(g) ? Math.sign(n) * Math.sqrt(Math.abs(n)) : n);
        const k = g === 10 ? Math.pow(0.722 + 0.278 * Math.cos(5 * (t - pi / 2)), 0.46) : 1;
        const dx = g === 9 ? u ** 3 : k * sq(u);
        const dy =
          g === 9
            ? (13 * v + 5 * Math.cos(2 * t) + 2 * Math.sin(3 * t) - Math.cos(4 * t) + 2) / 16
            : k * sq(v) + (g === 7 ? 0.221 * s * u + 0.215 * Math.max(0, s * u) ** 3 : 0);
        return new T.Vector3(x + w * dx, ey + r * dy, gz - 0.023 * dx * dx - 0.012 * dy * dy);
      };
      const points = Array.from({ length: 64 }, (_, j) => rimPoint((j * pi) / 32));
      const rim = new T.CatmullRomCurve3(points, true);
      polish(mesh(new T.TubeGeometry(rim, low ? 48 : 96, thickness, low ? 6 : 10, true), glasses));
      if (g === 6 || g === 7) {
        const brow = new T.CatmullRomCurve3(points.slice(0, 33));
        polish(mesh(new T.TubeGeometry(brow, 40, 0.029, 8), glasses));
      }
      if (smoked) {
        // Triangulate the actual outline so a square frame has no daylight around the lens.
        const lens = new T.ShapeGeometry(new T.Shape(points.map((v) => new T.Vector2(v.x, v.y))));
        const p = lens.attributes.position,
          gradient = [];
        for (let i = 0; i < p.count; i++) {
          const dy = (p.getY(i) - ey) / r;
          const c = new T.Color(g === 4 ? '#1d2034' : '#16435a').lerp(
            new T.Color(g === 4 ? '#6d4c52' : '#4faab8'),
            (1 - dy) / 2,
          );
          gradient.push(c.r, c.g, c.b);
          p.setZ(i, gz - 0.024);
        }
        lens.setAttribute('color', new T.Float32BufferAttribute(gradient, 3));
        const pane = mesh(lens, '#ffffff');
        pane.material = pane.material.clone();
        pane.material.vertexColors = true;
      }
      if (g !== 10 && g !== 9)
        for (const offset of smoked ? [0, 0.058] : [0]) {
          const u = x - w * 0.477 + offset;
          lock(smoked ? '#d0e0de' : '#fff6e4', smoked ? 0.014 : 0.008, [
            [u - w * 0.22, ey + r * 0.1, gz],
            [u, ey + r * 0.446, gz + 0.001],
            [u + w * 0.23, ey + r * 0.701, gz],
          ]);
        }
      if (g === 8) polish(path(brass, 0.014, [0, ey + 0.174, gz], [s * (ex - 0.97 * w), ey + 0.154, gz - 0.012]));
      const hinge = rimPoint(s === 1 ? 0 : pi);
      const hx = hinge.x + s * 0.024,
        hy = hinge.y + 0.009;
      polish(
        path(
          glasses,
          0.021,
          [hinge.x, hy, hinge.z],
          [hx + s * 0.072, hy, 0.981],
          [s * 0.943, hy, 0.774],
          [s * (fw + 0.02), -0.079, 0.34],
          [s * fw, -0.141, 0.172],
        ),
      );
      polish(ball(brass, hx, hy, hinge.z, 0.053, 0.038, 0.03));
      bead(cream, hx, hy, hinge.z + 0.029, 0.014);
    }
    glassGroup.traverse((m) => (m.castShadow = false));
  }
  parent = torso;
  const t = a.top,
    c = a.coat,
    b = a.bottom,
    sh = a.shoes,
    sc = a.socks;
  const longPants = [1, 8, 9, 11, 15].includes(b),
    skirt = [2, 6, 7, 10, 12, 13, 14].includes(b);
  const cuffs = [1, 4, 5, 8, 11, 15].includes(b);
  for (const s of sides) {
    // Keep hips together and angle each lower leg out slightly over the shoe.
    const leg = new T.Group();
    torso.add(leg);
    leg.rotation.z = s * 0.068;
    leg.position.set(s * 0.088, -0.018, 0);
    parent = leg;
    const x = s * 0.286;
    layer = 'skin';
    dress(
      skin,
      [
        [0.194, 0.112],
        [0.376, 0.121],
        [0.534, 0.139],
        [0.594, 0.154],
        [0.659, 0.163],
        [0.713, 0.166],
        [0.777, 0.16],
        [0.81, 0.163],
        [0.835, 0.171],
        [0.873, 0.171],
        [0.977, 0.184],
        [1.23, 0.197],
        [1.52, 0.167],
      ],
      1.022,
      x,
    );
    if (a.suit === 'jelly')
      dress(
        porcelain,
        [
          [0.37, 0.178],
          [0.88, 0.187],
          [1.15, 0.205],
        ],
        1.04,
        x,
      );
    const boot = [3, 4, 7].includes(sh),
      shoeY = sh === 4 ? 0.694 : boot ? 0.523 : 0.349;
    layer = 'socks';
    const sy = [0.432, 0.522, 0.644, 0.754, 0.917, 0.71, 0.508, 0.611, 0.796, 0.559][sc];
    dress(
      socks,
      [
        [0.21, 0.145],
        [0.316, 0.152],
        [sy - 0.023, 0.175],
        [sy, 0.163],
        [sy, 0.15],
      ],
      1,
      x,
    );
    for (let j = 0; j < (sc === 2 ? 3 : sc === 8 ? 2 : 1); j++) {
      const y = sy - 0.099 * j;
      ball(
        sc === 1 || sc === 7 ? socks : fabrics.socks.contrast,
        x,
        y - 0.041,
        0,
        sc === 7 ? 0.22 : 0.182,
        sc === 7 ? 0.11 : 0.054,
        0.186,
      );
    }
    if (sc === 1 && !longPants && !boot)
      dress(
        socks,
        [
          [sy - 0.077, 0.181],
          [sy - 0.062, 0.188],
          [sy, 0.187],
          [sy + 0.018, 0.175],
          [sy + 0.02, 0.156],
        ],
        1,
        x,
        0.032,
      );
    if (sc === 5) ball(dark(socks), x, 0.435, 0, 0.211, 0.108, 0.214);
    if (sc === 9 && !boot && !longPants) sign('bow', dark(socks), x, 0.526, 0.2, 0.082);
    const foot = new T.Group();
    torso.add(foot);
    foot.position.set(s * 0.092, 0, x * Math.sin(s * 0.108));
    foot.rotation.y = s * 0.108;
    parent = foot;
    layer = 'shoes';
    const sole = sh === 9 ? 0.139 : 0.084;
    const soleGeo = dress(
      sh === 2 ? dark(shoes) : cream,
      [
        [0.006, 0.112],
        [0.009, 0.196],
        [0.019, 0.223],
        [0.04, 0.238],
        [sole + 0.031, 0.237],
        [sole + 0.044, 0.209],
      ],
      1.613,
      x,
    );
    soleGeo.position.z = 0.097;
    ball(shoes, x, sole + 0.113, 0.099, 0.257, 0.167, 0.396);
    ball(shoes, x, 0.28, -0.017, 0.244, 0.161, 0.264);
    const midsole = hoop(sh === 2 ? brass : dark(shoes), x, sole - 0.027, 0.097, 0.239, 0.008, 1.609);
    midsole.rotation.x = pi / 2;
    if (boot) {
      dress(
        shoes,
        [
          [0.222, 0.24],
          [shoeY, 0.241],
          [shoeY + 0.018, 0.212],
          [shoeY, 0.174],
        ],
        1,
        x,
      );
      ball(dark(shoes), x, shoeY, 0, 0.249, 0.055, 0.252);
    }
    const trim = suit ? (bamboo ? brass : porcelain) : fabrics.shoes.contrast;
    if ([0, 1, 6, 7, 9, 11].includes(sh))
      for (let j = 0; j < (sh === 6 ? 4 : 3); j++) {
        const y = 0.288 + 0.042 * j,
          z = 0.438 - 0.046 * j;
        if (!low)
          for (const d of sides) polish(hoop(brass, x + d * 0.113, y, z, 0.023, 0.006)).rotation.x = -0.752;
        path(
          sh === 6 ? (shoes === cream ? trim : cream) : trim,
          0.018,
          [x - 0.113, y, z],
          [x, y + 0.014, z + 0.025],
          [x + 0.113, y, z],
        );
      }
    if (sh === 1 || sh === 0) {
      for (const d of sides) {
        path(
          trim,
          0.013,
          [x, 0.381, 0.351],
          [x + d * 0.124, 0.436, 0.318],
          [x + d * 0.149, 0.392, 0.294],
          [x + 0.028 * d, 0.379, 0.329],
        );
        path(trim, 0.012, [x, 0.373, 0.347], [x + d * 0.073, 0.358, 0.395], [x + d * 0.122, 0.304, 0.41]);
      }
      ball(trim, x, 0.382, 0.357, 0.038, 0.023, 0.021);
    }
    if ([0, 1].includes(sh))
      ball(sh === 0 ? cream : mix(shoes, cream, 0.28), x, 0.191, 0.393, 0.203, 0.102, 0.114);
    if (sh === 2) {
      ball(trim, x, 0.335, 0.308, 0.189, 0.047, 0.063);
      ball(gold, x + s * 0.147, 0.344, 0.345, 0.039, 0.041, 0.025);
    }
    if (sh === 3 || sh === 4) {
      dress(
        trim,
        [
          [shoeY - 0.084, 0.243],
          [shoeY - 0.056, 0.247],
          [shoeY - 0.04, 0.244],
        ],
        1,
        x,
      );
      if (sh === 3)
        for (let i = 0; i < 2; i++)
          path(
            trim,
            0.014,
            [x - 0.123, 0.302 + i * 0.083, 0.224],
            [x, 0.319 + i * 0.083, 0.252],
            [x + 0.123, 0.302 + i * 0.083, 0.224],
          );
      else if (motif.shoes == null) sign('star', trim, x, 0.45, 0.248, 0.082);
    }
    if (sh === 1 || sh === 9)
      for (const side of sides)
        path(
          trim,
          0.016,
          [x + side * 0.19, 0.261, 0.32],
          [x + side * 0.236, 0.214, 0.183],
          [x + side * 0.232, 0.289, -0.034],
        );
    if (sh === 5) ring(10, (u) => ball(cream, x + 0.201 * Math.sin(u), 0.374, 0.218 * Math.cos(u), 0.078));
    if (motif.shoes != null) icon(motif.shoes, x, 0.269, 0.489, 0.117);
    if ([8, 10, 11].includes(sh))
      sign(sh === 8 ? 'bear' : sh === 10 ? 'bow' : 'star', trim, x, 0.281, 0.432, 0.121);
    parent = leg;
    layer = 'bottom';
    if (!skirt) {
      const y = longPants ? 0.393 : b === 4 ? 0.774 : 0.92,
        w = b === 11 ? 0.32 : b === 9 ? 0.301 : 0.271;
      dress(
        bottom,
        [
          [y, 0.165],
          [y, w - 0.02],
          [y + 0.066, w],
          [1.124, b === 4 ? 0.343 : 0.292],
          [1.483, 0.257],
          [1.493, 0.163],
        ],
        1.105,
        x,
      );
      if (!b) {
        dress(
          fabrics.bottom.contrast,
          [
            [y - 0.015, w - 0.029],
            [y, w + 0.005],
            [y + 0.021, w + 0.011],
            [y + 0.113, w + 0.013],
            [y + 0.124, w + 0.003],
          ],
          1.151,
          x,
        );
        path('#ad855a', 0.006, [x + s * 0.138, y + 0.01, 0.287], [x + s * 0.139, y + 0.105, 0.291]);
      } else if (cuffs) ball(b === 4 ? dark(bottom) : light(bottom), x, y + 0.038, 0, w + 0.008, 0.087, w * 1.174);
      if (b === 8) ball(dark(bottom), s * 0.492, 0.857, 0.111, 0.119, 0.154, 0.12);
      if (b === 15 || b === 5) path(cream, 0.027, [x + s * 0.22, y + 0.05, 0.18], [x + s * 0.221, 1.297, 0.208]);
    }
  }
  parent = torso;
  layer = 'bottom';
  dress(
    bottom,
    [
      [1.132, 0.103],
      [1.17, 0.434],
      [1.195, 0.531],
      [1.362, 0.549],
      [1.468, 0.509],
    ],
    0.698,
  );
  if (b === 0) path('#b3915b', 0.006, [0.074, 1.394, 0.384], [0.061, 1.264, 0.384], [0.013, 1.23, 0.372]);
  if (skirt && !suit) {
    const hem = b === 13 ? 0.559 : b === 14 ? 1.041 : 0.816;
    dress(
      bottom,
      [
        [hem, 0.562],
        [hem, 0.7],
        [hem + 0.054, 0.718],
        [1.446, 0.509],
        [1.48, 0.35],
      ],
      0.67,
      0,
      b === 2 || b === 10 ? 0.052 : 0,
    );
    if ((b === 10 || b === 14) && motif.bottom == null)
      for (let i = 0; i < 2; i++)
        dress(
          light(bottom),
          [
            [hem + 0.1 + i * 0.181, 0.71 - i * 0.044],
            [hem + 0.21 + i * 0.181, 0.688 - i * 0.074],
          ],
          0.68,
          0,
          0.04,
        );
    if (motif.bottom != null)
      for (const s of [-1, 0, 1]) icon(motif.bottom, s * 0.303, hem + 0.169, 0.491 - s * s * 0.037, 0.125);
    if (b === 6 || b === 12)
      for (let i = -2; i <= 2; i++)
        sign(
          b === 6 ? 'flower' : 'star',
          cream,
          0.62 * Math.sin(i * 0.54),
          0.974,
          0.464 * Math.cos(i * 0.54),
          0.08,
        );
  }
  layer = 'skin';
  const throat = dress(
    skin,
    [
      [2.264, 0.232],
      [2.359, 0.284],
      [2.408, 0.262],
      [2.439, 0.243],
      [2.469, 0.224],
      [2.501, 0.21],
      [2.532, 0.202],
      [2.566, 0.199],
      [2.598, 0.202],
      [2.634, 0.216],
      [2.707, 0.257],
      [2.763, 0.308],
      [2.813, 0.147],
    ],
    0.881,
  );
  // Match the jaw without inheriting the entire width of the round torso.
  throat.scale.x = (0.98 + 0.21 * (fw - 1) + 0.004 * a.width) * (a.body === 3 ? 0.926 : 1);
  const throatPos = throat.geometry.attributes.position,
    shadows = [];
  for (let i = 0; i < throatPos.count; i++) {
    const y = throatPos.getY(i),
      front = Math.max(0, throatPos.getZ(i));
    // The base flares sideways into the shoulders, with a softer dip at the clavicle.
    throatPos.setZ(i, throatPos.getZ(i) * (0.85 + 0.15 * T.MathUtils.smoothstep(y, 2.39, 2.538)));
    const shade = 1 - (0.391 + front * 0.419) * T.MathUtils.smoothstep(y, 2.432, 2.603);
    shadows.push(shade, shade ** 1.27, shade ** 1.34);
  }
  throat.geometry.computeVertexNormals();
  throat.geometry.setAttribute('color', new T.Float32BufferAttribute(shadows, 3));
  throat.material = throat.material.clone();
  throat.material.vertexColors = true;
  layer = 'top';
  const detail = fabrics.top.contrast;
  const { contrast: lining, accent: hardware } = fabrics.coat;
  // Add seams to a continuous surface so stripes cannot poke through the fabric.
  function striped(profile, depth, bands) {
    const rows = profile.slice();
    for (const [lo, hi] of bands) {
      for (const y of [lo - 0.001, lo + 0.001, hi - 0.001, hi + 0.001]) {
        const i = profile.findIndex(([h]) => h > y);
        if (i <= 0) continue;
        const [a, r] = profile[i - 1],
          [b, q] = profile[i];
        rows.push([y, r + ((q - r) * (y - a)) / (b - a)]);
      }
    }
    rows.sort((a, b) => a[0] - b[0]);
    const shirt = dress('#ffffff', rows, depth),
      p = shirt.geometry.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        x = p.getX(i),
        z = p.getZ(i);
      const c = new T.Color(bands.find(([lo, hi]) => lo < y && y < hi)?.[2] ?? top);
      const a = Math.atan2(x, z);
      const wave = 0.009 * Math.sin(3 * a + y * 3.46) + 0.004 * Math.cos(6 * a - y);
      p.setY(i, y + wave);
      colors.push(c.r, c.g, c.b);
    }
    shirt.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    shirt.material = shirt.material.clone();
    shirt.material.vertexColors = true;
    return shirt;
  }
  const profile = [
    [1.338, 0.406],
    [1.362, 0.551],
    [1.422, 0.562],
    [1.958, 0.504],
    [2.251, 0.548],
    [2.311, 0.541],
    [2.365, 0.516],
    [2.405, 0.473],
    [2.433, 0.412],
    [2.454, 0.338],
    [2.465, 0.246],
  ];
  const bands = Array.from({ length: 5 }, (_, j) => [
    1.496 + j * 0.184,
    1.586 + j * 0.184,
    t === 1 ? detail : ['#ea7259', gold, '#8dc574', '#5bb5da', '#aa8cdf'][j],
  ]);
  const shirt = t === 1 || t === 15 ? striped(profile, 0.742, bands) : dress(top, profile, 0.742);
  const collar = dress(
    t === 4 ? dark(top) : t === 1 ? cream : detail,
    [
      [2.412, 0.37],
      [2.44, 0.371],
      [2.46, 0.336],
      [2.476, 0.294],
      [2.485, 0.257],
      [2.476, 0.235],
      [2.46, 0.21],
      [2.421, 0.182],
    ],
    0.805,
    0,
    0.008,
  );
  for (const part of [shirt, collar]) {
    const p = part.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        front = Math.max(0, p.getZ(i) / Math.max(0.12, Math.hypot(p.getX(i), p.getZ(i))));
      p.setY(i, y - front * front * 0.074 * T.MathUtils.smoothstep(y, 2.237, 2.451));
    }
    part.geometry.computeVertexNormals();
  }
  if (motif.top != null) icon(motif.top, 0, b === 3 ? 2.043 : 1.927, b === 3 ? 0.457 : 0.394, c ? 0.141 : 0.216);
  if ([7, 8, 9, 11].includes(t))
    sign({ 7: 'bear', 8: 'heart', 9: 'star', 11: 'flower' }[t], detail, 0, 2.024, 0.389, 0.189);
  if (t === 10 || t === 14)
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 5; j++) {
        const x = i * 0.166,
          y = 1.547 + j * 0.171,
          z = 0.395 - 0.739 * x * x;
        if (t === 14) ball(cream, x, y, z, 0.039);
        else if ((i + j) % 2 === 0)
          mesh(new T.BoxGeometry(0.155, 0.154, 0.047), detail, x, y, z).rotation.y = x * 1.7;
      }
  if (t === 12) {
    for (const s of sides) ball(detail, s * 0.101, 2.162, 0.394, 0.037);
    path(detail, 0.022, [-0.143, 2, 0.393], [0, 1.935, 0.403], [0.143, 2, 0.393]);
  }
  if (t === 13 || t === 16)
    path(
      detail,
      0.034,
      ...(t === 13
        ? [
            [-0.22, 1.923, 0.38],
            [-0.07, 2.121, 0.411],
            [0.02, 2.024, 0.415],
            [0.14, 2.098, 0.399],
            [0.24, 1.916, 0.369],
          ]
        : [
            [0.07, 2.232, 0.401],
            [-0.09, 2.048, 0.423],
            [0.087, 2.048, 0.423],
            [-0.066, 1.831, 0.416],
          ]),
    );
  if (t === 17 && motif.top == null) ball(detail, 0, 1.733, 0.412, 0.204, 0.142, 0.034);
  if (t === 5 && motif.top == null)
    path(detail, 0.048, [-0.13, 2.212, 0.39], [0.108, 2.212, 0.39], [0, 1.818, 0.4]);
  if (t === 18 || b === 3) {
    if (b === 3) layer = 'bottom';
    const bib = b === 3 ? bottom : dark(top);
    ball(bib, 0, 1.591, 0.361, 0.367, 0.289, 0.094);
    for (const s of sides) {
      path(bib, 0.053, [s * 0.321, 2.378, 0.319], [s * 0.25, 2.01, 0.404], [s * 0.219, 1.759, 0.432]);
      ball(gold, s * 0.219, 1.756, 0.48, 0.04);
    }
  }
  layer = 'top';
  if (t === 4 && motif.top == null) for (let j = 0; j < 3; j++) ball(gold, 0, 2.084 - 0.14 * j, 0.386, 0.03);
  if (t === 19) sign('bow', dark(top), 0, 2.343, 0.388, 0.139);
  // The front edges of both panels follow the same seam as the piping and snaps.
  const hem = [
    0, 1.354, 1.152, 1.368, 1.246, 1.415, 1.196, 1.254, 0.987, 1.341, 1.169, 1.269, 1.274, 1.153, 1.234, 1.207,
  ][c];
  const hood = [2, 4, 6, 10, 15].includes(c);
  const trimColor = [1, 3, 7, 9, 11, 12].includes(c) ? lining : mix(coat, cream, 0.19);
  const seam = (s, y) => [
    s * (0.189 + ([3, 4, 7, 9, 11, 13].includes(c) ? 0.018 : 0.107) * (y - 2) ** 2),
    y,
    0.449 - 0.11 * Math.max(0, y - 2.215),
  ];
  layer = 'coat';
  if (c) {
    const points = [],
      uv = [],
      idx = [],
      rows = 32,
      cols = low ? 30 : 68;
    for (let j = 0; j <= rows; j++) {
      const f = j / rows,
        y = hem + (2.49 - hem) * f,
        edge = seam(1, y)[0];
      let radius = 0.646 + 0.104 * (1 - f) ** 3 - 0.038 * Math.sin(f * pi);
      if (f > 0.865) radius -= 0.215 * ((f - 0.865) / 0.135) ** 2;
      if (c === 10) radius += 0.344 * (1 - f);
      if (c === 8) radius += 0.116 * (1 - f) ** 2;
      if (c === 13 || c === 7) radius += 0.055;
      if (c === 3 || c === 9) radius += 0.083 * Math.sin(f * pi);
      const open = Math.asin(edge / radius);
      for (let i = 0; i <= cols; i++) {
        const t = i / cols,
          theta = open + t * (2 * pi - 2 * open);
        const fold =
          0.011 * Math.sin(13 * theta + f * 2) * Math.sin(pi * f) +
          0.008 * Math.cos(7 * theta + f * 4) +
          (c === 13 ? 0.046 * Math.sin(f * pi * 6) ** 2 : 0);
        const x = (radius + fold) * Math.sin(theta),
          z = (Math.cos(theta) * (0.449 + fold - 0.11 * Math.max(0, y - 2.215))) / Math.cos(open);
        points.push(x, y + 0.014 * Math.sin(theta * 4 + f * 2), z);
        uv.push(t, f);
        const p = j * (cols + 1) + i;
        if (j < rows && i < cols) idx.push(p, p + 1, p + cols + 1, p + cols + 1, p + 1, p + cols + 2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(geo, coat);
    const lower = points.slice(0, 3 * (cols + 1));
    path(trimColor, 0.012, ...Array.from({ length: cols + 1 }, (_, i) => lower.slice(3 * i, 3 * i + 3)));
    if (hood) {
      ball(coat, 0, 2.346, -0.39, 0.646, 0.272, 0.318);
      ball(dark(coat), 0, 2.473, -0.332, 0.497, 0.132, 0.293);
    }
    if (c === 10 || c === 15) sign(c === 10 ? 'bear' : 'bow', cream, -0.362, 1.871, 0.459, 0.13);
  }
  function patch(c, x, y, z, w, h, r, angle) {
    const shape = new T.Shape();
    shape.moveTo(-w + r, -h);
    for (const [u, v] of [
      [w, -h],
      [w, h],
      [-w, h],
      [-w, -h],
    ]) {
      const sign = Math.sign(u * v);
      shape.lineTo(u - r * Math.sign(u) * (sign < 0), v - r * Math.sign(v) * (sign > 0));
      shape.quadraticCurveTo(u, v, u - r * Math.sign(u) * (sign > 0), v - r * Math.sign(v) * (sign < 0));
    }
    const m = mesh(
      new T.ExtrudeGeometry(shape, {
        depth: 0.017,
        bevelSize: 0.009,
        bevelThickness: 0.012,
        bevelSegments: 3,
        curveSegments: 5,
      }),
      c,
      x,
      y,
      z,
    );
    m.rotation.y = angle;
    return m;
  }
  for (const s of sides) {
    layer = 'top';
    if (t === 6 && motif.top == null)
      path(detail, 0.039, [s * 0.384, 2.403, 0.262], [s * 0.226, 2.245, 0.387], [0, 2.09, 0.429]);
    if (t === 4 || t === 6 || t === 19) ball(detail, s * 0.159, 2.316, 0.354, 0.081, 0.198, 0.044, s * 0.684);
    const long = c && c !== 10;
    const armColor = long ? (c === 3 ? lining : coat) : [2, 5, 18].includes(t) ? skin : t === 3 ? detail : top;
    const arm = new T.Group();
    torso.add(arm);
    arm.position.set(s * 0.441, 2.248, 0.02);
    const grasp = (!!a.hand || bamboo || a.suit === 'berry') && s === 1;
    arm.rotation.set(grasp ? -0.154 : 0, 0, s * (grasp ? 0.375 : 0.468), 'ZXY');
    if (!grasp) arm.scale.y = 0.966;
    parent = arm;
    const len = long ? 1.018 : 0.446;
    if (!long) {
      layer = 'skin';
      dress(
        skin,
        [
          [grasp ? -1.078 : -1.115, 0.001],
          [grasp ? -1.068 : -1.094, 0.048],
          [-1.024, 0.088],
          [-0.997, 0.097],
          [-0.966, 0.109],
          [-0.836, 0.132],
          [-0.719, 0.148],
          [-0.643, 0.152],
          [-0.551, 0.147],
          [-0.496, 0.144],
          [-0.396, 0.153],
          [-0.246, 0.159],
          [-0.107, 0.166],
          [0.017, 0.17],
          [0.083, 0.155],
          [0.132, 0.126],
          [0.159, 0.086],
          [0.176, 0.033],
          [0.177, 0],
        ],
        1,
      );
    }
    layer = long ? 'coat' : armColor === skin ? 'skin' : 'top';
    const sleeve = long
      ? [
          [-len, 0.116],
          [-len + 0.038, 0.16],
          [-0.918, 0.16],
          [-0.894, 0.198],
          [-0.883, 0.202],
          [-0.859, 0.207],
          [-0.813, 0.226],
          [-0.746, 0.222],
          [-0.71, 0.206],
          [-0.6, 0.199],
          [-0.577, 0.178],
          [-0.551, 0.202],
          [-0.512, 0.214],
          [-0.469, 0.191],
          [-0.176, 0.205],
          [0.012, 0.231],
          [0.118, 0.179],
          [0.159, 0.11],
          [0.186, 0],
        ]
      : [
          [-len, 0.146],
          [-len, 0.201],
          [-len + 0.014, 0.211],
          [-0.249, 0.198],
          [0.013, 0.195],
          [0.068, 0.187],
          [0.116, 0.162],
          [0.153, 0.123],
          [0.178, 0.071],
          [0.188, 0],
        ];
    if (long || armColor !== skin) {
      const sleeveGeo = (
        !long && t === 1
          ? striped(sleeve, 1, [
              [-0.453, -0.362, detail],
              [-0.27, -0.179, detail],
              [-0.086, 0.007, detail],
            ])
          : dress(armColor, sleeve, 1)
      ).geometry;
      if (long) {
        const coords = sleeveGeo.attributes.position;
        for (let j = 0; j < coords.count; j++) {
          const x = coords.getX(j),
            y = coords.getY(j),
            z = coords.getZ(j),
            angle = Math.atan2(x, z);
          const cuff = Math.exp(-(((y + 0.866) / 0.12) ** 2));
          const elbow = Math.exp(-(((y + 0.568) / 0.166) ** 2));
          const fold = 1 + 0.056 * cuff * Math.sin(9 * angle + 2 * y) + 0.03 * elbow * Math.cos(7 * angle + 3 * y);
          coords.setXYZ(
            j,
            x * fold,
            y + 0.046 * elbow * Math.cos(angle * 2) + 0.022 * cuff * Math.sin(angle * 4),
            z * fold,
          );
        }
        sleeveGeo.computeVertexNormals();
      }
      if (long) {
        dress(
          [7, 11, 14].includes(c) ? lining : coat,
          [
            [-len, 0.142],
            [-len + 0.01, 0.167],
            [-len + 0.088, 0.174],
            [-len + 0.101, 0.153],
          ],
          1,
          0,
          0.035,
        );
        dress(
          trimColor,
          [
            [-0.919, 0.174],
            [-0.908, 0.174],
          ],
          1,
        );
        if ([3, 7, 9, 11].includes(c))
          dress(
            lining,
            [
              [-0.979, 0.173],
              [-0.951, 0.173],
            ],
            1,
          );
        if (c === 9)
          path(lining, 0.024, [s * 0.16, 0.037, 0.116], [s * 0.16, -0.51, 0.132], [s * 0.151, -0.869, 0.123]);
        if (c === 2) ball('#ab7245', s * 0.078, -0.953, 0.158, 0.033, 0.033, 0.015);
        if (c === 13 || c === 7)
          for (let i = 0; i < 4; i++) ball(coat, 0, -0.139 - i * 0.212, 0, 0.239, 0.173, 0.231);
        if (c === 3)
          for (const y of [-0.24, -0.34])
            dress(
              coat,
              [
                [y, 0.208],
                [y + 0.05, 0.213],
              ],
              1,
            );
        if ([5, 14].includes(c)) patch(trimColor, s * 0.081, -0.427, 0.172, 0.091, 0.11, 0.012, s * 0.429);
      }
      if (!long && armColor !== skin) {
        dress(
          t === 1 ? detail : light(armColor),
          [
            [-0.45, 0.212],
            [-0.443, 0.214],
            [-0.416, 0.214],
          ],
          1.009,
        );
      }
    }
    if (special) special.sleeves();
    layer = 'skin';
    if (grasp) {
      parent = torso;
      const fist = mesh(handMesh(true, low), skin, 0.912, 1.246, 0.247);
      fist.rotation.z = -0.327;
    } else {
      const hand = mesh(handMesh(false, low), skin, 0, -1.043, 0.002, s, 1, -1);
      hand.rotation.set(-0.068, s * 0.82, -s * 0.17, 'ZYX');
    }
    parent = torso;
    if (!c) continue;
    layer = 'coat';
    const edge = Array.from({ length: 10 }, (_, j) => seam(s, hem + ((2.458 - hem) * j) / 9));
    path(c === 3 || c === 7 ? lining : trimColor, c === 7 ? 0.058 : 0.016, ...edge);
    if (!low)
      for (let j = 0; j < 32; j++) {
        const [x, y, z] = seam(s, hem + 0.03 + j * 0.037);
        if (y < 2.413) ball(trimColor, x + s * 0.041, y, z, 0.0045, 0.011, 0.006);
      }
    if ([1, 11, 3, 9, 13, 7].includes(c)) {
      const points = Array.from({ length: 11 }, (_, j) => {
        const t = 0.33 + j * 0.18;
        return [s * 0.726 * Math.sin(t), hem + 0.034, 0.454 * Math.cos(t)];
      });
      path(c === 7 ? lining : coat, c === 7 ? 0.069 : 0.04, ...points);
      if (c === 3 || c === 9) path(lining, 0.017, ...points.map(([x, y, z]) => [1.04 * x, y + 0.027, z * 1.07]));
    }
    if (c === 3 || c === 12 || c === 9) {
      path(
        lining,
        0.066,
        [s * 0.19, 2.351, 0.398],
        [s * 0.392, 2.433, 0.246],
        [s * 0.294, 2.528, -0.173],
        [0, 2.525, -0.391],
      );
      if (c === 3 && s === 1 && motif.coat == null) {
        path(lining, 0.029, [0.302, 2.185, 0.468], [0.302, 1.929, 0.472]);
        path(
          lining,
          0.029,
          [0.304, 2.185, 0.469],
          [0.464, 2.141, 0.414],
          [0.322, 2.053, 0.474],
          [0.47, 1.995, 0.406],
          [0.305, 1.929, 0.465],
        );
      }
      if (c === 9)
        path(lining, 0.041, [s * 0.202, 1.874, 0.477], [s * 0.451, 1.992, 0.386], [s * 0.592, 2.074, 0.239]);
    }
    if (c === 1 && motif.coat == null) {
      for (const [u, v] of [
        [0.328, 1.864],
        [0.502, 1.72],
        [0.436, 2.08],
      ]) {
        const z = 0.494 - 0.343 * u * u;
        path('#69803a', 0.012, [s * (u - 0.034), v - 0.115, z], [s * u, v, z]);
        sign('flower', v > 2 ? lining : cream, s * u, v, z, 0.084);
      }
    }
    if (c === 7)
      for (let i = 0; i < 11; i++) ball(lining, s * 0.213, 1.373 + i * 0.102, 0.452, 0.073, 0.093, 0.056);
    if (c === 8)
      path(hardware, 0.045, [s * 0.246, 1.712, 0.46], [s * 0.523, 1.723, 0.347], [s * 0.65, 1.755, 0.043]);
    if (c === 10) {
      if (s === 1) sign('bow', lining, 0, 2.24, 0.552, 0.186);
      for (const u of [0.43, 0.69, 0.95])
        sign('flower', lining, s * 1.01 * Math.sin(u), hem + 0.145, 0.481 * Math.cos(u), 0.061);
    }
    if (c === 13)
      for (let j = 0; j < 5; j++) {
        const p = Array.from({ length: 13 }, (_, i) => {
          const t = 0.335 + i * 0.21;
          return [s * 0.7 * Math.sin(t), 1.32 + 0.224 * j, 0.455 * Math.cos(t)];
        });
        path(coat, 0.118, ...p);
      }
    if (hood) {
      const rim = [
        [0, 2.546, -0.411],
        [s * 0.383, 2.548, -0.312],
        [s * 0.574, 2.539, 0.033],
        [s * 0.59, 2.476, 0.278],
        [s * 0.325, 2.375, 0.422],
        [s * 0.206, 2.28, 0.45],
      ];
      path(coat, 0.082, ...rim);
      path(trimColor, 0.013, ...rim.map(([x, y, z]) => [x, y + 0.076, z + 0.073]));
      if (c !== 10 && c !== 15) {
        ball('#956937', s * 0.339, 2.385, 0.516, 0.046, 0.046, 0.025);
        path(
          lining,
          0.017,
          [s * 0.339, 2.385, 0.535],
          [s * 0.371, 2.287, 0.557],
          [s * 0.395, 2.106, 0.544],
          [s * 0.423, 2.012, 0.526],
        );
        ball(lining, s * 0.423, 2.008, 0.532, 0.046);
        ball('#d78a21', s * 0.414, 2.061, 0.544, 0.037, 0.021, 0.035);
      }
      if (c === 10 || c === 15)
        ball(coat, s * 0.415, 2.581, -0.713, 0.163, c === 10 ? 0.189 : 0.331, 0.131, s * 0.28);
    }
    if ([5, 12, 8].includes(c)) ball(light(coat), s * 0.263, 2.189, 0.443, 0.095, 0.219, 0.062, -s * 0.397);
    if ([2, 5, 8, 14].includes(c)) {
      const px = s * 0.469,
        py = c === 5 ? 2.008 : hem + 0.297;
      patch(coat, px, py, 0.389, 0.159, 0.169, 0.025, s * 0.489);
      patch(trimColor, px, py + 0.119, 0.421, 0.171, 0.058, 0.014, s * 0.474).rotation.z = -s * 0.105;
      ball(hardware, px, py + 0.103, 0.456, 0.032, 0.032, 0.018);
      path(
        trimColor,
        0.007,
        [px - s * 0.139, py + 0.052, 0.484],
        [px - s * 0.14, py - 0.148, 0.485],
        [px, py - 0.162, 0.431],
        [px + s * 0.14, py - 0.148, 0.349],
        [px + s * 0.14, py + 0.041, 0.346],
      );
    }
    if (c === 2 && s === 1) {
      const badge = new T.Group();
      torso.add(badge);
      parent = badge;
      badge.position.set(0.447, 1.889, 0.459);
      badge.rotation.y = 0.34;
      ball('#ae521f', 0, 0, 0, 0.123, 0.102, 0.032);
      for (const sign of sides) {
        mesh(new T.ConeGeometry(0.053, 0.115, 8), '#c55a21', sign * 0.078, 0.073, 0, 1, 1, 0.551, -sign * 0.289);
        ball(cream, sign * 0.046, -0.032, 0.023, 0.068, 0.055, 0.018, -sign * 0.259);
        ball(ink, sign * 0.057, -0.011, 0.045, 0.011, 0.014, 0.009);
      }
      ball(ink, 0, -0.043, 0.049, 0.015, 0.014, 0.011);
      parent = torso;
    }
    if (c === 15) {
      ball(coat, s * 0.481, 2.366, 0.541, 0.133, 0.394, 0.086, s * 0.589);
      ball(lining, s * 0.481, 2.366, 0.591, 0.077, 0.298, 0.057, s * 0.589);
    }
    if (motif.coat != null && s === -1) {
      const padded = c === 13,
        pocket = c === 5;
      const y = pocket ? 1.956 : hood ? 1.818 : 1.934;
      const z = padded ? 0.546 : pocket || c === 11 ? 0.469 : c === 9 ? 0.493 : 0.414;
      const x = pocket ? -0.451 : -0.424;
      const r = pocket ? 0.114 : 0.144;
      ball(coat, x, y, z - 0.038, r, r, 0.054).rotation.y = -0.39;
      icon(motif.coat, x, y, z + 0.015, r).rotation.y = -0.39;
    }
    if (c === 11)
      for (let j = 0; j < 5; j++)
        ball(light(coat), s * (0.289 + 0.055 * j), 1.881, 0.455 - 0.022 * j, 0.017, 0.412, 0.033);
    if (c === 6 || c === 14)
      for (let j = 0; j < 3; j++)
        ball(c === 6 ? '#80452c' : gold, s * 0.246, 1.62 + 0.224 * j, 0.467, 0.109, 0.044, 0.047);
    if (s === -1 && [1, 2, 3, 7, 8, 12].includes(c))
      for (let j = 0; j < 4; j++) {
        const [x, y, z] = seam(s, hem + 0.107 + 0.278 * j);
        ball('#855432', x + s * 0.061, y, z, 0.035, 0.035, 0.02);
        ball(c === 2 ? '#ffe8ad' : hardware, x + s * 0.061, y, z + 0.009, 0.027, 0.027, 0.021);
      }
  }
  layer = 'neck';
  const n = a.neck;
  if (n) {
    if (n === 1) sign('bow', neck, 0, 2.35, 0.59, 0.182);
    const edge = fabrics.neck.contrast;
    if ([2, 3, 5, 11].includes(n)) {
      const scarf = n === 3,
        shawl = n === 11;
      const depth = c ? 0.884 : 0.771;
      const collar = dress(
        neck,
        shawl
          ? [
              [2.137, 0.724],
              [2.158, 0.774],
              [2.19, 0.779],
              [2.328, 0.701],
              [2.441, 0.523],
              [2.476, 0.361],
              [2.464, 0.235],
            ]
          : scarf
            ? [
                [2.237, 0.544],
                [2.266, 0.632],
                [2.33, 0.637],
                [2.382, 0.593],
                [2.425, 0.63],
                [2.476, 0.616],
                [2.516, 0.532],
                [2.527, 0.248],
              ]
            : [
                [2.346, 0.427],
                [2.38, 0.508],
                [2.438, 0.486],
                [2.479, 0.411],
                [2.499, 0.254],
                [2.486, 0.206],
              ],
        depth,
      );
      const p = collar.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const front = Math.max(0, p.getZ(i));
        p.setY(i, p.getY(i) - front * front * (scarf ? 0.169 : 0.291) + 0.043 * p.getX(i));
      }
      collar.geometry.computeVertexNormals();
      if (scarf) {
        const tail = patch(neck, 0.213, 2.108, 0.566, 0.133, 0.334, 0.042, 0);
        tail.rotation.z = 0.176;
        for (const v of [1.858, 1.909])
          path(edge, 0.013, [0.038, v + 0.022, 0.602], [0.172, v, 0.608], [0.297, v - 0.024, 0.598]);
        for (let j = 0; j < 7; j++) {
          const u = 0.044 + j * 0.037,
            v = 1.807 - 0.006 * j;
          path(
            j % 2 ? neck : edge,
            0.013,
            [u, v, 0.571],
            [u + 0.014, v - 0.061, 0.57],
            [u + 0.041, v - 0.115 + Math.sin(j) * 0.02, 0.584],
          );
        }
      } else if (shawl) {
        path(
          edge,
          0.016,
          ...Array.from({ length: 13 }, (_, j) => {
            const t = (j - 6) * 0.2618;
            return [
              0.778 * Math.sin(t),
              2.191 - 0.173 * Math.cos(t) ** 2 + 0.033 * Math.sin(t),
              0.784 * depth * Math.cos(t),
            ];
          }),
        );
        ribbon(edge, 0, 2.285, 0.672, 0.133);
      } else {
        const z = c ? 0.554 : 0.435;
        for (const s of sides) {
          const fold = [
            [s * 0.398, 2.423, 0.213],
            [s * 0.261, 2.324, z - 0.021],
            [s * 0.164, 2.21, z],
            [0, 2.094, z + 0.027],
          ];
          path(neck, 0.081, ...fold);
          path(edge, 0.013, ...fold.map(([x, y, z]) => [x + s * 0.022, y + 0.009, z + 0.076]));
          lock(neck, 0.081, [
            [0, 2.114, z + 0.054],
            [s * 0.053, 2.017, z + 0.106],
            [s * 0.143, 1.898, z + 0.091],
            [s * 0.23, 1.887, z + 0.074],
          ]);
        }
        bead(n === 5 ? gold : neck, 0, 2.097, z + 0.083, 0.091);
      }
    }
    if (n === 4) {
      for (const s of sides) {
        path(
          neck,
          0.062,
          [0, 2.474, -0.342],
          [s * 0.379, 2.471, -0.162],
          [s * 0.477, 2.393, 0.208],
          [s * 0.414, 2.234, 0.48],
        );
        ball(dark(neck), s * 0.398, 2.231, 0.484, 0.174, 0.193, 0.114);
        ball(neck, s * 0.424, 2.231, 0.535, 0.141, 0.161, 0.106);
        ball(light(neck), s * 0.437, 2.231, 0.625, 0.091, 0.113, 0.021);
        polish(hoop(brass, s * 0.437, 2.231, 0.625, 0.099, 0.009, 1.19));
        for (let j = -1; j <= 1; j++)
          ball(dark(neck), s * 0.437 + j * 0.038, 2.231, 0.647, 0.008, j ? 0.028 : 0.051, 0.004);
      }
    }
    if ([6, 7, 8, 10].includes(n)) {
      const z = c ? 0.537 : 0.424;
      const strand = Array.from({ length: 19 }, (_, i) => {
        const u = (i - 9) / 9;
        return [u * 0.379, 2.156 + 0.298 * u * u, z - 0.171 * u * u];
      });
      polish(path(brass, 0.012, ...strand));
      strand.forEach(([x, y, z], i) => {
        if (n === 10) {
          if (i % 3 === 0) sign('flower', i % 2 ? neck : light(neck), x, y, z, 0.083);
          else ball('#5e9c58', x, y, z, 0.033, 0.065, 0.019, 0.745);
        } else if (i % 2 === 0) bead(i % 4 === 0 ? neck : porcelain, x, y, z, 0.029);
      });
      if (n !== 10) {
        polish(hoop(brass, 0, 2.123, z + 0.024, 0.041, 0.012, 1.326));
        if (motif.neck != null) {
          ball(neck, 0, 1.981, z + 0.034, 0.15, 0.15, 0.046);
          polish(hoop(brass, 0, 1.981, z + 0.048, 0.153, 0.012));
          icon(motif.neck, 0, 1.981, z + 0.081, 0.132);
        } else if (n === 6) {
          bead(neck, 0, 1.987, z + 0.046, 0.124);
          polish(hoop(brass, 0, 1.972, z + 0.045, 0.124, 0.018)).rotation.x = 1.44;
          ball(ink, 0, 1.937, z + 0.157, 0.024);
        } else {
          const shape = n === 7 ? 'star' : 'heart';
          sign(shape, brass, 0, 1.981, z + 0.033, 0.153);
          sign(shape, neck, 0, 1.981, z + 0.076, 0.123);
          bead(porcelain, -0.012, 2.006, z + 0.11, 0.027);
        }
      }
    }
    if (n === 9) {
      const z = c ? 0.523 : 0.415;
      const tie = new T.Shape(
        [
          [0, 0],
          [-0.076, -0.086],
          [-0.047, -0.149],
          [-0.111, -0.52],
          [0, -0.626],
          [0.111, -0.52],
          [0.047, -0.149],
          [0.076, -0.086],
        ].map(([x, y]) => new T.Vector2(x, y)),
      );
      mesh(
        new T.ExtrudeGeometry(tie, { depth: 0.028, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 2 }),
        neck,
        0,
        2.412,
        z,
      );
      for (let j = 0; j < 3; j++)
        path(
          edge,
          0.013,
          [-0.056 - j * 0.019, 2.159 - j * 0.103, z + 0.042],
          [0, 2.186 - j * 0.103, z + 0.042],
          [0.058 + j * 0.015, 2.215 - j * 0.103, z + 0.042],
        );
    }
  }
  layer = 'bag';
  const pack = a.bag;
  if (pack) {
    const panel = fabrics.bag.contrast;
    if (pack === 9) {
      const strap = [
        [-0.488, 2.393, 0.373],
        [-0.281, 2.071, 0.503],
        [0.02, 1.847, 0.56],
        [0.45, 1.494, 0.54],
      ];
      path(bag, 0.049, ...strap);
      path(panel, 0.008, ...strap.map(([x, y, z]) => [x + 0.018, y + 0.015, z + 0.043]));
      polish(hoop(brass, -0.174, 1.979, 0.541, 0.068, 0.012, 0.55)).rotation.z = 0.84;
      const pouch = patch(bag, 0.438, 1.332, 0.487, 0.301, 0.238, 0.116, 0);
      pouch.scale.z = 4;
      patch(panel, 0.438, 1.46, 0.601, 0.291, 0.116, 0.077, 0);
      if (motif.bag != null) icon(motif.bag, 0.437, 1.36, 0.638, 0.149);
      else {
        patch(bag, 0.438, 1.363, 0.632, 0.063, 0.128, 0.046, 0);
        bead(gold, 0.438, 1.306, 0.672, 0.042);
      }
    } else if ([6, 7].includes(pack)) {
      for (const s of sides) {
        if (pack === 6) {
          for (let i = 0; i < 5; i++) {
            const reach = 1.406 - i * 0.127,
              tip = 2.66 - i * 0.271;
            lock(i % 2 ? light(bag) : bag, 0.194, [
              [s * 0.133, 1.692, -0.566],
              [s * 0.491, 1.833 - i * 0.071, -0.703],
              [s * reach * 0.761, tip - 0.257, -0.722],
              [s * reach, tip, -0.619],
            ]);
          }
          for (let i = 0; i < 3; i++)
            lock(panel, 0.131, [
              [s * 0.214, 1.671, -0.68],
              [s * 0.447, 1.844 - i * 0.096, -0.816],
              [s * (0.996 - i * 0.124), 2.229 - i * 0.237, -0.774],
            ]);
        } else {
          for (const d of sides) {
            const u = s * (d > 0 ? 0.877 : 0.708),
              v = d > 0 ? 2.134 : 1.481,
              w = d > 0 ? 0.43 : 0.344,
              h = d > 0 ? 0.719 : 0.504;
            const angle = -s * d * 0.818;
            ball(dark(bag), u, v, -0.58, w, h, 0.107, angle);
            ball(bag, u, v, -0.635, w * 0.884, h * 0.912, 0.088, angle);
            ball(light(bag), u, v, -0.689, w * 0.549, h * 0.712, 0.061, angle);
            ball(panel, u + s * 0.141, v + d * 0.126, -0.735, 0.118);
            for (let j = 0; j < 4; j++) {
              const t = (0.57 + j * 0.404) * d;
              bead(
                porcelain,
                u + s * (w * Math.cos(t) * 0.6 + h * Math.sin(t) * d * 0.636),
                v + d * (h * Math.sin(t) * d * 0.585 - w * Math.cos(t) * 0.644),
                -0.662,
                0.032,
              );
            }
          }
        }
      }
      ball(bag, 0, 1.839, -0.664, 0.381, 0.277, 0.117);
      bead(gold, 0, 1.839, -0.77, 0.13);
    } else {
      const school = [1, 2, 5].includes(pack);
      if (school) {
        // A bellows body with a recessed zip and a separate front pocket.
        const body = dress(
          bag,
          [
            [1.143, 0.285],
            [1.156, 0.503],
            [1.199, 0.566],
            [1.296, 0.594],
            [1.906, 0.615],
            [2.105, 0.591],
            [2.234, 0.53],
            [2.307, 0.456],
            [2.379, 0.288],
            [2.397, 0],
          ],
          0.551,
        );
        body.position.z = -0.584;
        const zip = [
          [-0.559, 1.579, -0.676],
          [-0.552, 2.071, -0.676],
          [-0.401, 2.284, -0.676],
          [0, 2.359, -0.676],
          [0.401, 2.284, -0.676],
          [0.552, 2.071, -0.676],
          [0.559, 1.579, -0.676],
        ];
        path(dark(bag), 0.028, ...zip);
        path(panel, 0.009, ...zip.map(([x, y, z]) => [x * 1.024, y + 0.014, z - 0.009]));
        path(
          dark(bag),
          0.046,
          [-0.141, 2.362, -0.583],
          [-0.11, 2.501, -0.578],
          [0, 2.529, -0.567],
          [0.11, 2.501, -0.578],
          [0.141, 2.362, -0.583],
        );
      } else {
        ball(bag, 0, 1.815, -0.557, 0.651, 0.687, 0.333);
        ball(panel, 0, 1.581, -0.802, 0.496, 0.289, 0.13);
      }
      for (const s of sides) {
        path(
          bag,
          0.061,
          [s * 0.489, 1.673, -0.659],
          [s * 0.601, 2.21, -0.329],
          [s * 0.456, 2.407, 0.156],
          [s * 0.454, 2.179, 0.398],
          [s * 0.541, 1.643, 0.38],
          [s * 0.594, 1.462, -0.27],
        );
        if (school) {
          path(panel, 0.009, [s * 0.452, 2.187, 0.459], [s * 0.491, 1.986, 0.482], [s * 0.527, 1.751, 0.462]);
          polish(hoop(brass, s * 0.517, 1.828, 0.449, 0.077, 0.012, 0.544));
        }
        if (pack === 2 || pack === 5)
          ball(dark(bag), s * 0.562, 1.719, -0.643, 0.166, pack === 2 ? 0.379 : 0.189, 0.174);
        if (pack === 4) ball(bag, s * 0.259, 2.409, -0.911, 0.157, 0.391, 0.149, s * 0.3);
        if (pack === 8) {
          ball(cream, s * 0.443, 1.817, -0.808, 0.157, 0.497, 0.16);
          ball(gold, s * 0.443, 1.273, -0.808, 0.101, 0.242, 0.101);
        }
        if (pack === 11) ball(cream, s * 0.519, 1.957, -0.831, 0.221, 0.369, 0.084, -s * 0.556);
      }
      const back = new T.Group();
      torso.add(back);
      back.rotation.y = pi;
      parent = back;
      if (school) {
        patch(panel, 0, 1.522, 0.883, 0.454, 0.209, 0.099, 0).scale.z = 3.9;
        patch(dark(bag), 0, 1.612, 0.988, 0.403, 0.024, 0.021, 0);
        if (!low) for (let j = -9; j <= 9; j++) ball(panel, j * 0.039, 1.607, 1.016, 0.007, 0.012, 0.004);
        polish(hoop(brass, -0.289, 1.563, 1.031, 0.033, 0.009, 1.524));
        patch(bag, -0.289, 1.487, 1.029, 0.026, 0.056, 0.021, 0);
        if (pack === 5) {
          for (const s of sides) {
            patch(dark(bag), s * 0.335, 1.987, 0.892, 0.052, 0.272, 0.027, 0);
            patch(brass, s * 0.335, 1.862, 0.924, 0.076, 0.064, 0.02, 0);
            patch(bag, s * 0.335, 1.876, 0.953, 0.044, 0.029, 0.016, 0);
          }
        }
        if (motif.bag != null) icon(motif.bag, 0, 2.001, 0.925, 0.247);
        else if (pack === 1) {
          patch(dark(bag), 0, 2.054, 0.909, 0.144, 0.111, 0.044, 0);
          sign('star', gold, 0, 2.051, 0.941, 0.084);
        } else if (pack === 2)
          for (const x of [-0.189, 0.189]) {
            patch(bag, x, 2.016, 0.909, 0.153, 0.176, 0.042, 0);
            patch(panel, x, 2.106, 0.943, 0.156, 0.064, 0.031, 0);
            bead(brass, x, 2.062, 0.986, 0.029);
          }
      }
      if (pack === 4) {
        for (const s of sides) ball(ink, s * 0.164, 1.964, 0.895, 0.047);
        ball(cream, 0, 1.845, 0.915, 0.058);
      }
      if (pack === 3 || pack === 10) sign(pack === 3 ? 'bear' : 'star', cream, 0, 1.897, 0.937, 0.333);
      if (pack === 11) for (let j = 0; j < 3; j++) ball(ink, 0, 1.529 + 0.214 * j, 0.883, 0.388, 0.067, 0.063);
      parent = torso;
    }
  }
  layer = 'hand';
  const prop = a.hand;
  if (prop) {
    const x = 1.237;
    if (prop !== 6)
      path(
        prop === 1 ? gold : dark(hand),
        prop === 1 ? 0.014 : 0.036,
        [0.844, 1.045, 0.245],
        [0.983, 1.456, 0.249],
        [x, 2.214, 0.258],
      );
    if (prop !== 6 && prop !== 1) {
      for (const y of [1.079, 1.417, 1.467]) {
        polish(hoop(brass, 0.912 + 0.337 * (y - 1.246), y, 0.249, 0.04, 0.01)).rotation.set(
          pi / 2,
          -0.327,
          0,
          'YXZ',
        );
      }
      bead(brass, 0.844, 1.045, 0.245, 0.046);
    }
    if (prop === 1) {
      ribbon(hand, 1.536, 2.688, 0.435, 0.089);
      path(gold, 0.015, [x, 2.214, 0.258], [1.544, 2.819, 0.409]);
      polish(ball(hand, 1.544, 3.114, 0.409, 0.335, 0.434, 0.335));
      ball(light(hand), 1.421, 3.266, 0.687, 0.056, 0.107, 0.033, -0.423);
    }
    if (motif.hand != null) {
      ball(hand, x, 2.223, 0.246, 0.263, 0.263, 0.072);
      polish(hoop(brass, x, 2.223, 0.269, 0.259, 0.015));
      ribbon(hand, 1.13, 1.938, 0.28, 0.117);
      icon(motif.hand, x, 2.224, 0.317, 0.217);
    } else if ([2, 3, 4, 6, 9].includes(prop))
      sign(
        prop === 2 ? 'flower' : prop === 4 ? 'heart' : prop === 6 ? 'bear' : 'star',
        hand,
        prop === 6 ? 0.887 : x,
        prop === 6 ? 1.567 : 2.218,
        prop === 6 ? 0.438 : 0.286,
        prop === 6 ? 0.23 : 0.236,
      );
    if (prop === 2)
      for (const d of sides)
        lock('#64a747', 0.07, [
          [1.097, 1.839, 0.204],
          [1.087 + d * 0.141, 1.885, 0.239],
          [1.088 + d * 0.239, 1.991, 0.228],
        ]);
    if (prop === 6) {
      ball(hand, 0.887, 1.267, 0.435, 0.191, 0.211, 0.124);
      ball(cream, 0.887, 1.229, 0.53, 0.119, 0.143, 0.046);
      for (const s of sides) {
        ball(hand, 0.887 + s * 0.178, 1.326, 0.467, 0.076, 0.132, 0.075, s * 0.689);
        ball(hand, 0.887 + s * 0.116, 1.094, 0.502, 0.088, 0.103, 0.082);
        ball(cream, 0.887 + s * 0.116, 1.094, 0.564, 0.051, 0.067, 0.028);
      }
      ribbon('#b3323c', 0.887, 1.388, 0.572, 0.092);
    }
    if (prop === 5) bead(gold, x, 2.198, 0.299, 0.056);
    if (prop === 5)
      ring(4, (t, i) =>
        ball(
          i % 2 ? hand : light(hand),
          x + 0.162 * Math.sin(t),
          2.198 + 0.162 * Math.cos(t),
          0.243,
          0.094,
          0.168,
          0.048,
          -t + 0.514,
        ),
      );
    if (prop === 7) {
      const parasol = new T.Group();
      torso.add(parasol);
      parent = parasol;
      parasol.position.set(1.244, 2.202, 0.261);
      parasol.rotation.z = -0.334;
      mesh(new T.SphereGeometry(1, 40, 16, 0, pi * 2, 0, pi / 2), hand, 0, 0, 0, 0.59, 0.438, 0.59);
      ring(8, (t) => {
        path(
          cream,
          0.012,
          ...Array.from({ length: 8 }, (_, j) => [
            0.594 * Math.sin((j * pi) / 14) * Math.cos(t),
            0.443 * Math.cos((j * pi) / 14),
            0.594 * Math.sin((j * pi) / 14) * Math.sin(t),
          ]),
        );
        bead(gold, 0.592 * Math.cos(t), 0, 0.592 * Math.sin(t), 0.023);
      });
      bead(brass, 0, 0.449, 0, 0.044);
      parent = torso;
    }
    if (prop === 8) {
      polish(ball(hand, x, 2.21, 0.26, 0.223));
      path(
        cream,
        0.021,
        ...Array.from({ length: 44 }, (_, j) => {
          const r = j * 0.0046;
          return [
            x + Math.cos(j * 0.321) * r,
            2.21 + Math.sin(j * 0.321) * r,
            0.259 + Math.sqrt(0.223 ** 2 - r * r),
          ];
        }),
      );
    }
    if (prop === 9) hoop(gold, x, 2.211, 0.261, 0.334, 0.027);
    if (prop === 10) {
      mesh(new T.ConeGeometry(0.144, 0.376, 14), gold, 1.122, 1.972, 0.253, 1, 1, 1, pi - 0.441);
      ball(hand, x, 2.219, 0.262, 0.177);
      ring(9, (t) => ball(hand, x + 0.141 * Math.sin(t), 2.161, 0.262 + 0.144 * Math.cos(t), 0.053));
      ball(cream, x, 2.354, 0.263, 0.113, 0.083, 0.102);
      bead('#d33547', x + 0.017, 2.448, 0.281, 0.064);
    }
    if (prop === 11) mesh(new T.BoxGeometry(0.446, 0.278, 0.037), hand, 1.379, 2.001, 0.264, 1, 1, 1, -0.442);
  }
  if (special) {
    parent = torso;
    layer = 'top';
    special.body();
  }
  layer = 'reward';
  function medal(slot, x, y, z, r) {
    if (a[slot] == null) return;
    ball(gold, x, y, z, r * 1.07, r * 1.07, 0.054);
    polish(hoop(brass, x, y, z + 0.049, r * 1.013, r * 0.067));
    const med = mesh(new T.CircleGeometry(r, 48), cream, x, y, z + 0.057);
    med.userData.slot = slot;
  }
  if (a.charm != null) {
    path('#794720', 0.034, [-0.476, 1.537, 0.287], [-0.535, 1.483, 0.431], [-0.535, 1.376, 0.526]);
    hoop(gold, -0.535, 1.376, 0.537, 0.057, 0.016, 1.457);
  }
  if (a.pin != null) ball(gold, 0.376, 1.988, 0.367, 0.053, 0.053, 0.178);
  medal('charm', -0.535, 1.169, 0.547, 0.183);
  medal('pin', 0.376, 1.988, 0.541, 0.14);
  return root;
}
