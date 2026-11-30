// world.js — grows the vale: terrain patches, the pond, trees, rocks,
// berry bushes and resin pines, all from one seed. Also answers the
// questions the game asks every frame: what is near this point, and
// what did the axe just hit?

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { makeNoiseField, mulberry32, pickFrom, rangeIntRandom, rangeRandom } from './random.js';

export const KIND_TREE_OAK = 'oak';
export const KIND_TREE_PINE = 'pine';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FLOWER = 'flower';
export const KIND_MUSHROOM = 'mushroom';
export const KIND_STUMP = 'stump';

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const grassNoise = makeNoiseField(rng, 12, 9);
  const clearingNoise = makeNoiseField(rng, 6, 5);

  const pond = {
    x: WORLD_WIDTH * 0.72,
    y: WORLD_HEIGHT * 0.30,
    rx: 210,
    ry: 130,
  };

  const camp = { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT * 0.55 };

  const props = [];
  const minGap = (a, b) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  };
  const farFromPond = (x, y, pad) => {
    const dx = (x - pond.x) / (pond.rx + pad);
    const dy = (y - pond.y) / (pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const farFromCamp = (x, y, pad) => minGap({ x, y }, camp) > pad;

  function scatter(count, kind, radius, minDist, nearCampOk) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = rangeRandom(rng, 60, WORLD_WIDTH - 60);
      const y = rangeRandom(rng, 60, WORLD_HEIGHT - 60);
      if (!farFromPond(x, y, 30)) continue;
      if (!nearCampOk && !farFromCamp(x, y, 190)) continue;
      let ok = true;
      for (const p of props) {
        if (minGap({ x, y }, p) < minDist) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      props.push({
        kind,
        x,
        y,
        radius,
        hits: 0,
        sway: rng() * Math.PI * 2,
        tint: pickFrom(rng, [0, 1, 2]),
      });
      placed++;
    }
    return placed;
  }

  scatter(64, KIND_TREE_OAK, 20, 74, false);
  scatter(52, KIND_TREE_PINE, 18, 70, false);
  scatter(30, KIND_ROCK, 20, 90, false);
  scatter(26, KIND_BUSH, 14, 80, false);
  scatter(90, KIND_FLOWER, 6, 34, true);
  scatter(18, KIND_MUSHROOM, 7, 60, true);

  // A ring of old pines hems the starting camp, so the first frame
  // already reads as a place someone chose to stay.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    props.push({
      kind: KIND_TREE_PINE,
      x: camp.x + Math.cos(a) * 240,
      y: camp.y + Math.sin(a) * 190,
      radius: 18,
      hits: 0,
      sway: rng() * Math.PI * 2,
      tint: 1,
    });
  }

  return {
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    pond,
    camp,
    props,
    grassNoise,
    clearingNoise,
    fallenTrees: 0,
    brokenRocks: 0,
  };
}

export function propAt(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const p of world.props) {
    if (p.kind === KIND_FLOWER || p.kind === KIND_MUSHROOM) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDistance + p.radius) {
      best = p;
      bestDistance = d - p.radius;
    }
  }
  return best;
}

export function harvestableAt(world, x, y, reach) {
  const p = propAt(world, x, y, reach);
  if (!p) return null;
  if (p.kind === KIND_TREE_OAK || p.kind === KIND_TREE_PINE) return { prop: p, resource: 'wood', hits: 3 };
  if (p.kind === KIND_ROCK) return { prop: p, resource: 'stone', hits: 3 };
  if (p.kind === KIND_BUSH) return { prop: p, resource: 'berry', hits: 1 };
  return null;
}

export function removeProp(world, prop) {
  const i = world.props.indexOf(prop);
  if (i >= 0) world.props.splice(i, 1);
  if (prop.kind === KIND_TREE_OAK || prop.kind === KIND_TREE_PINE) world.fallenTrees++;
  if (prop.kind === KIND_ROCK) world.brokenRocks++;
}

export function isInPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

export function clampToWorld(x, y, margin) {
  return {
    x: Math.max(margin, Math.min(WORLD_WIDTH - margin, x)),
    y: Math.max(margin, Math.min(WORLD_HEIGHT - margin, y)),
  };
}

export function randomSpawnPoint(rng, world, edge) {
  const side = rangeIntRandom(rng, 0, 3);
  const m = 70;
  if (side === 0) return { x: rangeRandom(rng, m, world.width - m), y: m };
  if (side === 1) return { x: rangeRandom(rng, m, world.width - m), y: world.height - m };
  if (side === 2) return { x: m, y: rangeRandom(rng, m, world.height - m) };
  return { x: world.width - m, y: rangeRandom(rng, m, world.height - m) };
}
