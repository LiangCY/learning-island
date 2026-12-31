import { items } from './state.js';

export const project = (u, v, z = 0) => [(u - v) * 38, (u + v) * 23 - z];

// Grounded SVGs use world pixels and put the back corner at (0,0).
// Leave vertical room above the ground for flags, trees and umbrellas.
const headroom = { pool: 54, lagoon: 82, splash: 45, gate: 107, fence: 26, path: 2, plank: 2 };
export function gridFrame(id) {
  if (!Object.hasOwn(headroom, id)) return null;
  const { w, h } = items[id];
  const [left] = project(0, h),
    [right, bottom] = project(w, 0);
  const ground = bottom + project(0, h)[1];
  const width = right - left,
    height = ground + headroom[id];
  return {
    grounded: true,
    width,
    height,
    anchor: height - ground / 2,
    box: [left, -headroom[id], width, height].join(' ')
  };
}

// Match building width to the projected footprint, allowing extra headroom for tall rides.
// A sprite's anchor is the vertical distance from its top to the centre of its base.
const widthRatio = [0.96, 0.98, 0.92, 0.85, 0.93, 0.9, 0.93, 0.93];
const ratios = {
  wheel: 1,
  carousel: 1,
  ship: 0.98,
  train: 0.89,
  track: 0.9,
  trampoline: 0.9,
  ice: 1,
  balloon: 0.96,
  candy: 0.96,
  forest: 0.92,
  dive: 0.9,
  loop: 0.88,
  aurora: 0.83,
  volcano: 0.84,
  dragon: 0.86,
  hotel: 0.93,
  castle: 0.95,
  resort: 0.87,
  palace: 0.88,
  buffet: 0.83,
  diner: 0.84,
  bistro: 0.86,
  lighthouse: 1,
  slide: 0.95,
  arch: 0.98,
  flowers: 0.86,
  picnic: 0.89,
  lamp: 0.86,
  sign: 0.84
};
const tall = {
  tower: [60, -290, 240, 610, 284, 0.54],
  rocket: [-6, -145, 372, 465, 254, 0.61],
  air: [-6, -102, 372, 422, 254, 0.61]
};
function sprite(id) {
  const frame = gridFrame(id);
  if (frame) return { ...frame, grounded: true };
  const { w, h, tab } = items[id];
  const width = (w + h) * 38 * (ratios[id] ?? widthRatio[tab]);
  const [left, top, sw, sh, base, s] = tall[id] ?? [
    -6,
    -17,
    372,
    337,
    tab === 3 ? 238 : tab === 5 ? 254 : 266,
    width / 372
  ];
  return { width: sw * s, height: sh * s, anchor: (base - top) * s, box: [left, top, sw, sh].join(' ') };
}
export const sprites = Object.fromEntries(Object.keys(items).map((id) => [id, sprite(id)]));

// Extra vertical space above the far corner, in projected map pixels.
const rise = {
  cups: 47,
  carousel: 93,
  ship: 127,
  fly: 106,
  tower: 262,
  wheel: 148,
  train: 34,
  track: 26,
  rocket: 179,
  air: 161,
  trampoline: 46,
  circus: 112,
  ice: 72,
  pop: 69,
  balloon: 74,
  donut: 74,
  juice: 70,
  pizza: 72,
  burger: 72,
  cake: 72,
  candy: 67,
  flowers: 14,
  trees: 61,
  bench: 58,
  sakura: 65,
  pine: 73,
  palm: 66,
  arch: 72,
  tulip: 24,
  sunflower: 34,
  mushroom: 28,
  forest: 68,
  dive: 125,
  loop: 146,
  dragon: 170,
  volcano: 191,
  aurora: 211,
  duck: 34,
  slide: 112,
  sail: 84,
  whale: 58,
  lighthouse: 102,
  surf: 79,
  resort: 148,
  palace: 171,
  buffet: 86,
  diner: 66,
  bistro: 80,
  castle: 152,
  hotel: 130,
  mill: 98,
  cabin: 76,
  theatre: 67,
  observatory: 92,
  tent: 70,
  station: 88,
  house: 77,
  fountain: 59,
  lotus: 10,
  falls: 74,
  onsen: 32,
  river: 44,
  lamp: 62,
  sign: 43,
  picnic: 35,
  statue: 60,
  parasol: 60,
  flags: 62
};
export const mapFrames = Object.fromEntries(
  Object.entries(items).map(([id, { w, h }]) => {
    const top = rise[id],
      width = (w + h) * 38,
      height = (w + h) * 23 + top;
    return [
      id,
      gridFrame(id) ?? {
        width,
        height,
        anchor: height - (w + h) * 11.5,
        box: [-38 * h, -top, width, height].join(' '),
        grounded: true
      }
    ];
  })
);

const extraHeight = { wheel: 32, carousel: 61, tower: 38, pool: 49, resort: 109 };
export function mapFrame(item) {
  const base = mapFrames[item.id],
    extra = item.up && extraHeight[item.id];
  if (!extra) return base;
  const [x, y] = base.box.split(' ').map(Number);
  return {
    ...base,
    height: base.height + extra,
    anchor: base.anchor + extra,
    box: [x, y - extra, base.width, base.height + extra].join(' ')
  };
}
