import { mapFrame, gridFrame } from './grid.js';
import { W, H, origin, index, sizeOf, cells, neighbors, category, roads, bridge } from './state.js';

// A walking map is shared by all guests, and rebuilt only when the park changes.
export function walkingMap(land, lots, paths) {
  const open = new Set(land),
    stops = new Set(),
    fronts = [],
    passages = new Set(),
    hidden = new Set(),
    behind = new Set();
  for (const [n, kind] of Object.entries(paths)) {
    if (roads.includes(kind) || kind === bridge) stops.add(+n);
    else open.delete(+n);
  }
  for (const [key, it] of Object.entries(lots)) {
    const footprint = cells(+key, it);
    if (it.id === 'gate') {
      // The centre tile is the passage. The two outer tiles are solid pillars.
      const [first, middle, last] = footprint;
      open.delete(first);
      open.delete(last);
      passages.add(middle);
      stops.add(middle);
      for (const n of footprint) for (const m of neighbors(n)) if (m < n && m !== middle) hidden.add(m);
      continue;
    }
    if (['path', 'plank'].includes(it.id)) {
      for (const n of footprint) stops.add(n);
      continue;
    }
    for (const n of footprint) {
      open.delete(n);
      // Guests may pass behind buildings, but should not linger there.
      for (const m of neighbors(n)) if (m < n) hidden.add(m);
    }
    if (![2, 7].includes(category(it.id))) {
      fronts.push(footprint);
      // Avoid walking across the projected face of a tall ride. A paved route
      // is always traversable, even if the player builds a tower in front of it.
      const { anchor, width } = mapFrame(it);
      if (gridFrame(it.id) || anchor < 110) continue;
      const [x, y] = origin(+key),
        [w, h] = sizeOf(it);
      const half = (width * 0.33) / 38,
        reach = anchor / 23;
      for (let j = Math.max(0, Math.floor(y - reach / 2 - half)); j < Math.min(H, y + h); j++) {
        for (let i = Math.max(0, Math.floor(x - reach / 2 - half)); i < Math.min(W, x + w); i++) {
          const u = i + 0.5 - x - w / 2,
            v = j + 0.5 - y - h / 2;
          if (Math.abs(u - v) > half || u + v >= 0 || u + v < -reach) continue;
          const tile = index(i, j);
          if (!paths[tile]) behind.add(tile);
        }
      }
    }
  }
  for (const n of behind) if (!stops.has(n)) open.delete(n);
  // Prefer meeting on the two camera-facing sides of each attraction.
  for (const footprint of fronts) {
    for (const n of footprint)
      for (const m of neighbors(n)) {
        if (m > n && open.has(m)) stops.add(m);
      }
  }
  for (const n of hidden) if (!passages.has(n)) stops.delete(n);
  return { open, stops, passages, hidden };
}

// Search a local patch, even in a park that owns the entire map.
export function walkToNext({ open, stops, hidden }, start, reserved) {
  const parent = new Map([[start, null]]),
    queue = [start],
    goals = [],
    grass = [];
  for (let i = 0; i < queue.length && i < 300; i++) {
    const at = queue[i];
    for (const n of neighbors(at)) {
      if (!open.has(n) || parent.has(n)) continue;
      parent.set(n, at);
      queue.push(n);
      if (reserved.has(n) || hidden.has(n)) continue;
      grass.push(n);
      if (stops.has(n) && i >= 10) goals.push(n);
    }
  }
  // Take an occasional stroll away from the busiest attractions.
  const choices = goals.length && Math.random() < 0.8 ? goals : grass.slice(0, 120);
  if (!choices.length) return [start];
  const route = [];
  for (let at = choices[Math.floor(Math.random() * choices.length)]; at !== null; at = parent.get(at))
    route.push(at);
  return route.reverse();
}
