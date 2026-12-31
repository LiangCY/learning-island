import * as T from './three.js';
const v = (...a) => new T.Vector3(...a),
  up = v(0, 1, 0);
const ivory = new T.MeshStandardMaterial({ color: 0xffe3b5, roughness: 0.75, side: T.DoubleSide });
const shade = new T.MeshStandardMaterial({
  color: 0x94d6d1,
  transparent: true,
  opacity: 0.47,
  depthWrite: true,
});
const newBone = new T.MeshStandardMaterial({
  color: 0xffc761,
  emissive: 0xff9b25,
  emissiveIntensity: 0.46,
  side: T.DoubleSide,
});
export { ivory, newBone, shade };
const ball = new T.SphereGeometry(1, 12, 9).toNonIndexed();
ivory.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 fossil;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfossil=position;');
  shader.fragmentShader =
    'varying vec3 fossil;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float grain=fract(sin(dot(floor(fossil*112.),vec3(33.41,17.23,8.32)))*932.2);
    float vein=sin(fossil.x*81.+fossil.y*16.+sin(fossil.z*52.)+2.*sin(fossil.y*24.));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.92,.846,.77),smoothstep(.74,1.,vein));
    float patina=sin(29.*fossil.x+sin(fossil.y*21.))*cos(fossil.y*24.+fossil.z*8.);
    diffuseColor.rgb*=(.9+.17*grain+.058*patina)*(.87+.13*smoothstep(-.4,.3,fossil.z));
  `,
    );
};
const cache = new Map();
// Bake the small bones into six independently movable specimen sections.
function build(id) {
  const buffers = Array.from({ length: 6 }, () => ({ position: [], normal: [] }));
  let part = 1;
  function add(geo, p, rotation, scale) {
    const m = new T.Matrix4().compose(p, rotation, scale);
    const n = new T.Matrix3().getNormalMatrix(m),
      out = buffers[part];
    const a = geo.attributes,
      pt = v();
    for (let i = 0; i < a.position.count; i++) {
      pt.fromBufferAttribute(a.position, i).applyMatrix4(m);
      out.position.push(pt.x, pt.y, pt.z);
      pt.fromBufferAttribute(a.normal, i).applyMatrix3(n).normalize();
      out.normal.push(pt.x, pt.y, pt.z);
    }
  }
  const rot = (r = 0) => new T.Quaternion().setFromAxisAngle(v(0, 0, 1), r);
  function oval(p, x, y = x, z = x, r = 0) {
    add(ball, v(...p), rot(r), v(x, y, z));
  }
  function rod(a, b, r, t = r, knob = false) {
    let u = v(...a),
      w = v(...b),
      axis = w.clone().sub(u);
    const g = new T.CylinderGeometry(t, r, axis.length(), 10).toNonIndexed();
    add(g, u.lerp(w, 0.5), new T.Quaternion().setFromUnitVectors(up, axis.normalize()), v(1, 1, 1));
    if (knob) {
      oval(a, r * 1.26);
      oval(b, t * 1.28);
    }
  }
  function limb(a, b, r, t = r) {
    const from = v(...a),
      to = v(...b);
    // Flared articular ends, a bowed shaft and a small longitudinal ridge.
    const axis = to.clone().sub(from),
      length = axis.length();
    const profile = [
      [0, 0.25],
      [0.015, 0.84],
      [0.05, 1.07],
      [0.1, 0.99],
      [0.18, 0.8],
      [0.32, 0.69],
      [0.52, 0.63],
      [0.73, 0.73],
      [0.87, 0.94],
      [0.94, 1.05],
      [0.987, 0.84],
      [1, 0.25],
    ];
    const shaft = new T.LatheGeometry(
      profile.map(([u, f]) => new T.Vector2(f * T.MathUtils.lerp(r, t, u), u * length)),
      16,
    );
    const pos = shaft.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const u = pos.getY(j) / length,
        ring = Math.atan2(pos.getZ(j), pos.getX(j));
      const relief = 1 + 0.065 * Math.cos(3 * ring + u) + 0.04 * Math.sin(6 * ring - 3 * u);
      pos.setX(j, pos.getX(j) * relief - 0.065 * length * Math.sin(Math.PI * u));
      pos.setZ(j, pos.getZ(j) * relief);
    }
    shaft.computeVertexNormals();
    add(shaft.toNonIndexed(), from, new T.Quaternion().setFromUnitVectors(up, axis.normalize()), v(1, 1, 1));
    for (const sign of [-1, 1]) {
      oval([a[0], a[1], a[2] + sign * r * 0.4], r, r * 0.85, r * 0.74);
      oval([b[0], b[1], b[2] + sign * t * 0.48], t * 1.04, t * 0.85, t * 0.77);
    }
  }
  function curve(points, r, end = r) {
    const path = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    const g = new T.TubeGeometry(path, 14, 1, 8, false);
    const pos = g.attributes.position;
    for (let j = 0; j <= 14; j++) {
      const center = path.getPointAt(j / 14),
        rad = r + ((end - r) * j) / 14;
      for (let k = 0; k <= 8; k++) {
        let i = j * 9 + k,
          pt = v().fromBufferAttribute(pos, i).sub(center).multiplyScalar(rad).add(center);
        pos.setXYZ(i, ...pt.toArray());
      }
    }
    g.computeVertexNormals();
    add(g.toNonIndexed(), v(), rot(), v(1, 1, 1));
  }
  function plate(outline, holes, z, d, offset, angle = 0, sx = 1, sy = 1) {
    const pts = (arr) => arr.map(([x, y]) => new T.Vector2(x * sx, y * sy));
    const path = new T.Shape(pts(outline));
    holes.forEach((h) => path.holes.push(new T.Path(pts(h))));
    const g = new T.ExtrudeGeometry(path, {
      depth: d,
      bevelSize: 0.015,
      bevelThickness: 0.018,
      bevelSegments: 3,
      steps: 1,
    });
    add(g, v(offset[0], offset[1], z - d / 2), rot(angle), v(1, 1, 1));
  }
  const rex = id === 0,
    tri = id === 1,
    steg = id === 2,
    long = id === 3,
    rap = id === 4,
    club = id === 5,
    duck = id === 6,
    sail = id === 7;
  const quad = tri || steg || long || club || duck;
  const hip = long ? 2.23 : sail ? 1.49 : quad ? 1.59 : 1.96;
  const h = club ? 1.19 : steg ? 1.2 : long ? 2.65 : tri ? 1.58 : sail ? 1.82 : duck ? 1.74 : 2.28;
  const head = long
    ? [-2.44, 4.55]
    : tri
      ? [-1.46, 1.37]
      : steg
        ? [-1.93, 0.88]
        : club
          ? [-1.59, 1.07]
          : duck
            ? [-1.77, 2.33]
            : sail
              ? [-1.91, 2.16]
              : [-1.72, 2.8];
  const wide = club ? 0.76 : quad ? 0.6 : rap ? 0.36 : 0.49;
  const shaft = new T.CatmullRomCurve3(
    [
      [...head, 0],
      [-1.41, (head[1] + h) / 2 + 0.1, 0],
      [-1.04, h, 0],
      [0.05, (hip + h) / 2 + 0.13, 0],
      [0.95, hip + 0.09, 0],
      [1.7, hip - 0.21, 0.04],
      [2.96, hip - 0.68, 0.32],
      [club ? 3.6 : long ? 5.22 : 4.68, hip - (steg ? 0.28 : 0.61), 0.02],
    ].map((p) => v(...p)),
  );
  const samples = shaft.getPoints(70);
  for (let j = 0; j < 70; j++) {
    part = j >= 44 ? 5 : 1;
    const p = samples[j],
      next = samples[j + 1],
      r = (j < 20 ? 0.082 : 0.104) * (j >= 44 ? 1 - (j - 43) / 33 : 1);
    const { x, y, z } = p;
    rod(p.toArray(), next.toArray(), r * 0.79, r * 0.86);
    oval([x, y, z], r * 0.72, r * 1.14, r * 1.15);
    // Paired zygapophyses, then tapering chevrons on the underside of the tail.
    if (j < 47) {
      for (const side of [-1, 1]) {
        const joint = [x + r * 0.38, y + r * 0.59, z + side * r * 0.82];
        rod([x - r * 0.46, y + r * 0.15, z], joint, r * 0.46, r * 0.32);
        rod(joint, [next.x + r * 0.19, next.y + r * 0.38, next.z + side * r * 0.59], r * 0.28, r * 0.22);
      }
    } else if (j < 66) {
      const tip = [x + r * 1.3, y - r * (sail ? 5.6 : 2.55), z];
      for (const side of [-1, 1]) rod([x, y, z + side * r * 0.63], tip, r * 0.35, r * 0.11);
    }
    if (j < (sail ? 68 : 64)) {
      const length =
        sail && j >= 17 && j <= 51
          ? 0.15 + 1.18 * Math.sin((Math.PI * (j - 17)) / 34) ** 0.65
          : sail && j > 51
            ? 0.07 + 0.28 * Math.sin((Math.PI * (j - 51)) / 17)
            : r * (j < 18 ? 1.55 : 2.14);
      rod([x, y, z], [x + r * 0.75, y + length, z], r * 0.55, r * 0.26);
      if (j >= 18 && j <= 51) rod([x, y, z - r * 1.75], [x, y, z + r * 1.75], r * 0.35);
    }
    if (steg && j > 12 && j < 57 && j % 3 === 0) {
      const size = 0.16 + 0.69 * Math.sin(((j - 12) / 45) * Math.PI);
      plate(
        [
          [-0.13, 0],
          [-0.22, 0.44],
          [-0.12, 0.79],
          [0.09, 1],
          [0.24, 0.55],
          [0.12, 0],
        ],
        [],
        j % 2 ? 0.09 : -0.09,
        0.065,
        [x, y + 0.07],
        -0.23,
        size * 1.25,
        size,
      );
    }
    if (club && j >= 17 && j < 46 && j % 3 === 0) {
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.38,
          pt = [x, y - 0.34 + 0.67 * Math.cos(a), 0.74 * Math.sin(a)];
        oval(pt, 0.15, 0.08, 0.15);
        rod(pt, [x + 0.1, pt[1] + 0.23 * Math.cos(a), pt[2] + 0.27 * Math.sin(a)], 0.1, 0);
      }
    }
  }
  part = 5;
  if (club) oval(samples[70].toArray(), 0.46, 0.235, 0.37);
  if (steg)
    for (const j of [64, 68])
      for (const s of [-1, 1]) {
        const { x, y, z } = samples[j];
        rod([x, y, z], [x + 0.3, y + 0.47, z + s * 0.53], 0.09, 0);
      }
  part = 2;
  if (rex || rap || sail) {
    // Wishbone and paired rows of slender belly ribs.
    curve(
      [
        [-0.94, h - 0.39, -wide * 0.8],
        [-1.19, h - 0.69, 0],
        [-0.94, h - 0.39, wide * 0.8],
      ],
      0.052,
      0.046,
    );
    for (let j = 0; j < 8; j++) {
      const x = -0.66 + j * 0.135,
        y = h - (rap ? 0.87 : 1.08) + 0.06 * Math.cos(j * 0.8);
      for (const side of [-1, 1])
        curve(
          [
            [x, y, 0.01 * side],
            [x + 0.08, y + 0.03, side * wide * 0.36],
            [x + 0.19, y + 0.145, side * wide * 0.61],
          ],
          0.022,
          0.009,
        );
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 19; j <= 36; j += 1.45) {
      const { x, y } = shaft.getPoint(j / 70),
        f = (j - 19) / 17;
      const a = wide * (0.65 + 0.39 * Math.sin(f * Math.PI)),
        b = (0.74 + 0.38 * Math.sin(f * Math.PI)) * (1 - 0.58 * f * f) * (rap ? 0.8 : 1);
      curve(
        [
          [x, y, 0.08 * s],
          [x + 0.1, y - 0.13, s * a * 0.79],
          [x + 0.2, y - b * 0.53, s * a],
          [x + 0.26, y - b * 0.88, s * a * 0.69],
          [x + 0.22, y - b, s * a * 0.24],
        ],
        0.046,
        0.019,
      );
    }
    oval([-0.72, h - 0.24, s * wide * 0.93], 0.51, 0.093, 0.058, 0.52);
    rod([-0.97, h - 0.36, s * wide * 0.78], [-1.15, h - 0.69, s * 0.18], 0.068, 0.042);
  }
  for (const s of [-1, 1]) {
    part = 4;
    const z = wide * 0.85 * s,
      stride = s * (quad ? 0.135 : 0.31);
    oval([0.89, hip - 0.065, z * 0.74], 0.6, 0.18, 0.12, -0.06);
    curve(
      [
        [0.68, hip, z],
        [0.58, hip - 0.19, z],
        [0.88, hip - 0.36, z],
        [1.12, hip - 0.17, z],
        [1.2, hip, z],
      ],
      0.093,
      0.065,
    );
    rod([0.82, hip - 0.23, z], [0.32, hip - 0.8, z * 0.46], 0.075, 0.064, true);
    rod([1.03, hip - 0.2, z], [1.46, hip - 0.64, z * 0.49], 0.064, 0.04);
    const knee = [(quad ? 0.68 : 0.45) + stride * 0.72, hip * 0.54, z * 1.11],
      ankle = [1.04 + stride, 0.38, z * 1.2],
      heel = [0.81 + stride * 1.75, 0.109, z * 1.2];
    const r = rap ? 0.075 : long ? 0.158 : quad ? 0.123 : 0.113;
    limb([0.91, hip - 0.14, z], knee, r * 1.15, r * 1.11);
    limb(knee, ankle, r, r * 0.8);
    rod(
      [knee[0] + 0.09, knee[1], knee[2] + 0.06 * s],
      [ankle[0] + 0.06, 0.41, ankle[2] + 0.03 * s],
      r * 0.32,
      r * 0.24,
    );
    for (let k = -1; k <= 1; k++) {
      let toe = [heel[0] - 0.24 + 0.065 * Math.abs(k), 0.068, heel[2] + k * 0.145];
      let base = [heel[0], 0.095, heel[2] + k * 0.075];
      rod(ankle, base, 0.039, 0.047, true);
      rod(base, toe, 0.052, 0.044, true);
      if (rap && k === -s)
        curve([toe, [toe[0] - 0.1, 0.29, toe[2]], [toe[0] - 0.22, 0.19, toe[2]]], 0.061, 0.006);
      else rod(toe, [toe[0] - 0.16, 0.03, toe[2] + 0.045 * k], 0.057, 0);
    }
    part = 3;
    const arm = [-1.07, h - 0.41, z],
      elbow = [-0.87 - stride * 0.19, quad ? h * 0.54 : h - (rap || sail ? 0.96 : 0.73), z * 1.16],
      wrist = [-1.14 + stride * 0.86, quad ? 0.22 : h - (rap || sail ? 1.31 : 0.92), z * 1.16];
    const a = quad ? (long ? 0.125 : 0.087) : sail ? 0.072 : 0.052;
    limb(arm, elbow, a * 1.1, a);
    limb(elbow, wrist, a * 0.93, a * 0.74);
    rod([elbow[0] + 0.09, elbow[1], elbow[2]], [wrist[0] + 0.052, wrist[1], wrist[2]], a * 0.36);
    for (let k = -1; k < (rex ? 1 : 2); k++) {
      const f = [wrist[0] - (quad ? 0.05 : 0.16), quad ? 0.066 : wrist[1] - 0.057, wrist[2] + k * 0.07];
      rod(wrist, f, a * 0.53, a * 0.44, true);
      if (quad) rod(f, [f[0] - 0.115, 0.024, f[2] + k * 0.029], a * 0.56, 0);
      else
        curve(
          [
            f,
            [f[0] - 0.085, f[1] - 0.032, f[2] + k * 0.015],
            [f[0] - (sail ? 0.17 : 0.109), f[1] - (sail ? 0.19 : 0.124), f[2] + k * 0.03],
          ],
          a * 0.68,
          0.003,
        );
    }
  }
  part = 0;
  const scale = rex ? 1 : tri ? 0.89 : rap ? 0.65 : sail ? 0.76 : club ? 0.57 : duck ? 0.54 : 0.39;
  const sx = scale * (sail ? 1.55 : tri ? 0.84 : duck ? 1.21 : 1),
    sy = scale * (sail ? 0.71 : tri ? 1.24 : 1);
  function skull(x, y, z) {
    return [head[0] + x * sx, head[1] + y * sy, z * scale];
  }
  oval(skull(-0.14, -0.01, 0), 0.24 * sx, 0.27 * sy, 0.295 * scale);
  oval(skull(-0.87, 0.155, 0), 0.61 * sx, 0.096 * sy, 0.194 * scale, -0.14);
  oval(skull(-1.4, -0.026, 0), 0.12 * sx, 0.149 * sy, 0.207 * scale);
  for (const s of [-1, 1]) {
    const z = s * 0.21 * scale;
    plate(
      [
        [0.045, 0.16],
        [-0.16, 0.37],
        [-0.44, 0.399],
        [-0.66, 0.292],
        [-1.28, 0.176],
        [-1.48, 0.095],
        [-1.53, -0.035],
        [-1.459, -0.174],
        [-1.15, -0.19],
        [-0.83, -0.172],
        [-0.61, -0.099],
        [-0.37, -0.14],
        [-0.19, -0.29],
        [0.03, -0.165],
      ],
      [
        [
          [-0.22, 0.175],
          [-0.35, 0.292],
          [-0.48, 0.259],
          [-0.536, 0.13],
          [-0.448, -0.055],
          [-0.316, -0.021],
        ],
        [
          [-0.61, 0.11],
          [-0.71, 0.194],
          [-0.98, 0.119],
          [-1.106, -0.062],
          [-0.79, -0.084],
        ],
        [
          [-1.17, 0.092],
          [-1.372, 0.045],
          [-1.399, -0.036],
          [-1.229, -0.033],
        ],
      ],
      z,
      0.085 * scale,
      head,
      0,
      sx,
      sy,
    );
    const gape = quad && !sail ? 0.025 : rap ? 0.26 : 0.34;
    const hinge = skull(-0.13, -0.19, 0);
    plate(
      [
        [0, 0],
        [-0.36, -0.073],
        [-0.99, -0.03],
        [-1.25, 0],
        [-1.28, -0.073],
        [-1.15, -0.151],
        [-0.62, -0.228],
        [-0.31, -0.25],
        [0.021, -0.122],
      ],
      [
        [
          [-0.25, -0.125],
          [-0.59, -0.134],
          [-0.54, -0.175],
          [-0.28, -0.19],
        ],
      ],
      z,
      0.075 * scale,
      hinge,
      gape,
      sx,
      sy,
    );
    const side = (x, y, depth = 0.272) => skull(x, y, s * depth);
    // Rounded orbital margin, jugal arch, nasal ridge and dentary crest.
    curve(
      [
        side(-0.2, 0.17),
        side(-0.32, 0.311),
        side(-0.464, 0.29),
        side(-0.557, 0.14),
        side(-0.47, -0.06),
        side(-0.31, -0.062),
        side(-0.2, 0.17),
      ],
      0.035 * scale,
      0.027 * scale,
    );
    curve(
      [side(-0.08, -0.145), side(-0.31, -0.085), side(-0.55, -0.07), side(-0.77, -0.133)],
      0.053 * scale,
      0.023 * scale,
    );
    curve(
      [side(-0.49, 0.29, 0.2), side(-0.82, 0.25, 0.206), side(-1.31, 0.141, 0.19), side(-1.47, 0.042, 0.2)],
      0.038 * scale,
      0.023 * scale,
    );
    for (let j = 0; j < 9; j++) {
      let u = -1.18 + j * 0.107;
      const edge = [
        hinge[0] + u * sx * Math.cos(gape) + 0.05 * sy * Math.sin(gape),
        hinge[1] + u * sx * Math.sin(gape) - 0.05 * sy * Math.cos(gape),
        z + s * 0.047 * scale,
      ];
      oval(edge, 0.043 * scale, 0.022 * scale, 0.023 * scale, gape);
    }
    if (rex || rap || sail) {
      curve(
        [
          skull(-1.48, -0.08, 0.22 * s),
          skull(-1.29, -0.141, 0.247 * s),
          skull(-0.91, -0.137, 0.237 * s),
          skull(-0.62, -0.088, 0.23 * s),
        ],
        0.039 * scale,
        0.034 * scale,
      );
      curve(
        [
          skull(-0.11, 0.23, 0.22 * s),
          skull(-0.19, 0.065, 0.274 * s),
          skull(-0.24, -0.11, 0.24 * s),
          skull(-0.085, -0.25, 0.2 * s),
        ],
        0.065 * scale,
        0.043 * scale,
      );
      for (let j = 0; j < 12; j++) {
        let x = -1.44 + j * 0.072,
          y = -0.151 + Math.max(0, j - 7) * 0.015;
        const length = 0.117 + 0.04 * Math.sin(j * 0.7);
        oval(side(x, y, 0.217), 0.044 * scale, 0.037 * scale, 0.048 * scale);
        curve(
          [side(x, y, 0.21), side(x - 0.007, y - length * 0.64, 0.205), side(x + 0.028, y - length, 0.203)],
          0.036 * scale,
          0.002,
        );
        let xx = -(1.19 - j * 0.07) * sx;
        let p = [hinge[0] + xx * Math.cos(gape), hinge[1] + xx * Math.sin(gape) - 0.042 * sy, z];
        rod(p, [p[0] + 0.023, p[1] + 0.116 * sy, z], 0.033 * scale, 0);
      }
      oval(skull(-0.39, 0.35, 0.23 * s), 0.158 * sx, 0.07 * sy, 0.09 * scale, -0.09);
    }
    if (tri) {
      oval(skull(0.04, 0.38, 0.31 * s), 0.19, 0.586, 0.373, 0.46);
      oval(skull(-1.42, -0.15, 0), 0.109, 0.18, 0.21, 0.18);
      curve(
        [side(-0.46, 0.28, 0.23), side(-0.68, 0.545, 0.31), side(-0.95, 0.729, 0.36), side(-1.32, 0.9, 0.43)],
        0.133,
        0.003,
      );
      for (let j = 0; j < 6; j++)
        curve(
          [side(-0.14, 0.1, 0.17), side(0.02, 0.48, 0.38), side(0.18, 0.83 - j * 0.085, 0.18 + j * 0.096)],
          0.035,
          0.026,
        );
      for (let j = 0; j < 5; j++) oval(skull(0.17, 0.89 - j * 0.1, s * (0.11 + j * 0.133)), 0.085);
    }
    if (club) rod(skull(-0.09, 0.2, s * 0.19), skull(0.28, 0.43, s * 0.77), 0.097, 0);
  }
  if (tri) rod(skull(-1.28, 0.09, 0), skull(-1.45, 0.57, 0), 0.119, 0);
  if (duck)
    curve(
      [skull(-0.62, 0.24, 0), skull(-0.12, 0.63, 0), skull(1.02, 1.01, 0), skull(1.31, 0.98, 0)],
      0.113,
      0.07,
    );
  return buffers.map((buf) => {
    const g = new T.BufferGeometry();
    for (const key in buf) g.setAttribute(key, new T.Float32BufferAttribute(buf[key], 3));
    return g;
  });
}
export function specimen(i, mask) {
  // Bound both GPU buffers and CPU arrays on tablets.
  if (!cache.has(i)) {
    if (cache.size >= 2) {
      const oldest = cache.keys().next().value;
      cache.get(oldest).forEach((g) => g.dispose());
      cache.delete(oldest);
    }
    cache.set(i, build(i));
  }
  const group = new T.Group();
  cache.get(i).forEach((geo, j) => group.add(new T.Mesh(geo, mask & (1 << j) ? ivory : shade)));
  return group;
}

export function releaseSpecimens() {
  for (const geos of cache.values()) geos.forEach((g) => g.dispose());
  cache.clear();
}
