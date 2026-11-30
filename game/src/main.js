// main.js — the game itself: state, the loop, the day-night clock,
// spawning, gathering, crafting, eating, and the win/lose arc. The
// renderer draws it; this file decides what happens next.

import {
  CAMPFIRE_COOK_RADIUS,
  CAMPFIRE_LIGHT_RADIUS,
  DAY_LENGTH_SECONDS,
  HOUND_SPAWN_PER_NIGHT,
  NIGHT_CHILL_DAMAGE_PER_SECOND,
  NIGHT_END,
  NIGHT_START,
  PLAYER_MAX_HUNGER,
  HUNGER_DRAIN_NIGHT_MULTIPLIER,
  HUNGER_DRAIN_PER_SECOND,
  HUNGER_DRAIN_SPRINT_MULTIPLIER,
  STARVING_DAMAGE_PER_SECOND,
  TORCH_LIGHT_RADIUS,
} from './config.js';
import { generateWorld, propAt, randomSpawnPoint, removeProp, KIND_BUSH, KIND_TREE_PINE } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import {
  addResource,
  applyCraft,
  craftingRecipes,
  createInventory,
  eatBerry,
  eatMeal,
  TOOL_AXE,
  TOOL_BERRY,
  TOOL_MEAL,
  TOOL_SPEAR,
  TOOL_TORCH,
} from './inventory.js';
import {
  createCampfire,
  createHound,
  createParticles,
  createPlayer,
  createRabbit,
  resolveSwing,
  spawnParticles,
  updateHound,
  updateParticles,
  updatePlayer,
  updateRabbit,
  updateTorch,
} from './entities.js';
import { drawFrame, prerenderTerrain } from './render.js';
import { applyShotScene } from './shots.js';
import { mulberry32 } from './random.js';

const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 800;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const rng = mulberry32(seed);

const audio = createAudio();
const input = createInput(canvas);

const world = generateWorld(seed);
const terrain = prerenderTerrain(world);

const game = {
  state: 'title', // title | playing | gameover
  started: false,
  world,
  player: createPlayer(world.camp.x, world.camp.y),
  inventory: createInventory(),
  fires: [],
  creatures: [],
  particles: createParticles(),
  floaters: [],
  day: 1,
  timeOfDay: 0.12, // morning of day one
  weather: 'clear',
  weatherTimer: 40,
  houndsSlain: 0,
  houndsSpawnedTonight: 0,
  nightSpawnTimer: 0,
  score: 0,
  mealsCooked: 0,
  craftOpen: false,
  nearFire: false,
  nightWarning: 0,
  toast: null,
  objective: { title: 'First light', text: 'Wood 0/5 · stone 0/3 — press C to craft.' },
  deathCause: '',
  lastDamage: '',
  timeLabel: 'Morning',
};

// Rabbits at dawn, so day one already has something to hunt.
for (let i = 0; i < 4; i++) {
  const p = randomSpawnPoint(rng, world);
  game.creatures.push(createRabbit(p.x, p.y));
}

applyShotScene(game);

let lastNow = performance.now();

function showToast(text) {
  game.toast = { text, born: performance.now() / 1000 };
}

function addFloater(x, y, text, color) {
  game.floaters.push({ x, y, text, color: color || '#f2e6c8', born: performance.now() / 1000 });
  if (game.floaters.length > 24) game.floaters.shift();
}

function timeLabelFor(t) {
  if (t < 0.08) return 'Dawn';
  if (t < 0.3) return 'Morning';
  if (t < 0.5) return 'Midday';
  if (t < 0.62) return 'Afternoon';
  if (t < 0.72) return 'Dusk';
  if (t < 0.9) return 'Night';
  return 'Deep night';
}

function isNightNow() {
  return game.timeOfDay >= NIGHT_START && game.timeOfDay < NIGHT_END;
}

function nearestFireDistance(x, y) {
  let best = Infinity;
  for (const f of game.fires) best = Math.min(best, Math.hypot(x - f.x, y - f.y));
  return best;
}

function inLight(x, y) {
  if (nearestFireDistance(x, y) < CAMPFIRE_LIGHT_RADIUS * 0.62) return true;
  const inv = game.inventory;
  if (inv.torchOwned && inv.torchFuel > 0 && inv.tool === TOOL_TORCH) {
    if (Math.hypot(x - game.player.x, y - game.player.y) < TORCH_LIGHT_RADIUS) return true;
  }
  return false;
}

function updateObjective() {
  const inv = game.inventory;
  if (game.state !== 'playing') return;
  if (game.fires.length === 0) {
    game.objective = {
      title: 'First light',
      text: `Wood ${inv.wood}/5 · stone ${inv.stone}/3 — press C to craft.`,
    };
  } else if (isNightNow()) {
    game.objective = {
      title: 'Survive the night',
      text: 'Stay in the firelight. Spear the rest.',
    };
  } else if (!inv.spearOwned) {
    game.objective = {
      title: 'Arm yourself',
      text: 'Craft a stone spear: 3 wood + 2 stone.',
    };
  } else {
    game.objective = {
      title: 'Live off the vale',
      text: 'Hunt, roast at the fire, see another dawn.',
    };
  }
}

function spawnNightHounds(count) {
  for (let i = 0; i < count; i++) {
    const p = randomSpawnPoint(rng, world);
    const hound = createHound(p.x, p.y, true);
    game.creatures.push(hound);
    game.houndsSpawnedTonight++;
  }
  audio.howl();
}

function startNight() {
  game.nightWarning = 2.5;
  const count = HOUND_SPAWN_PER_NIGHT + Math.min(4, game.day - 1);
  spawnNightHounds(count);
  game.nightSpawnTimer = 18;
  showToast(`Night ${game.day} — the gloomhounds wake`);
  audio.setNightDrone(true);
}

function startDay() {
  game.day++;
  game.houndsSpawnedTonight = 0;
  game.score += 100;
  // At dawn the hounds break and run for the treeline.
  for (const c of game.creatures) {
    if (c.kind === 'hound') c.state = 'flee';
  }
  showToast(`Day ${game.day} — you survived the night`);
  audio.dawn();
  audio.setNightDrone(false);
  // Fresh rabbits with the morning.
  let rabbits = game.creatures.filter((c) => c.kind === 'rabbit').length;
  while (rabbits < 5) {
    const p = randomSpawnPoint(rng, world);
    game.creatures.push(createRabbit(p.x, p.y));
    rabbits++;
  }
}

function gatherWithHands() {
  const player = game.player;
  const bush = propAt(world, player.x, player.y, 64);
  if (bush && bush.kind === KIND_BUSH && bush.hits === 0) {
    bush.hits = 1;
    bush.regrow = 45;
    addResource(game.inventory, 'berry', 2);
    addFloater(player.x, player.y - 24, '+2 🫐 berries', '#e58bb1');
    spawnParticles(game.particles, bush.x, bush.y - 8, 'leaf', 8);
    audio.pickup();
    return;
  }
  if (bush && bush.kind === KIND_TREE_PINE && bush.tint === 1 && !bush.resinTimer) {
    bush.resinTimer = 30;
    addResource(game.inventory, 'resin', 1);
    addFloater(player.x, player.y - 24, '+1 🌲 resin', '#e8b64c');
    audio.pickup();
    return;
  }
  // Nothing to gather here: say so, once, quietly.
  addFloater(player.x, player.y - 24, 'nothing to gather', 'rgba(242,230,200,0.6)');
}

function resolvePlayerSwing() {
  const player = game.player;
  const result = resolveSwing(player, game, world);
  if (result.hit === 'creature') {
    const c = result.creature;
    spawnParticles(game.particles, c.x, c.y, 'blood', 10);
    audio.rockHit();
    if (c.health <= 0) {
      if (c.kind === 'hound') {
        game.houndsSlain++;
        game.score += 25;
        addResource(game.inventory, 'meat', 1);
        addFloater(c.x, c.y - 20, '+1 🍖 meat', '#e8b64c');
        showToast('Hound slain — its meat can be roasted at the fire');
        audio.houndDie();
      } else {
        addResource(game.inventory, 'meat', 1);
        addFloater(c.x, c.y - 20, '+1 🍖 meat', '#e8b64c');
        audio.houndDie();
      }
      game.creatures.splice(game.creatures.indexOf(c), 1);
    }
    return;
  }
  if (result.hit === 'prop') {
    const { prop, resource, hits } = result.target;
    prop.hits++;
    prop.hitFlash = performance.now() / 1000;
    if (resource === 'wood') {
      spawnParticles(game.particles, prop.x, prop.y - 10, 'chip', 10);
      audio.chop();
    } else {
      spawnParticles(game.particles, prop.x, prop.y - 10, 'stone', 8);
      audio.rockHit();
    }
    if (prop.hits >= hits) {
      if (resource === 'wood') {
        addResource(game.inventory, 'wood', 3);
        addFloater(prop.x, prop.y - 40, '+3 🪵 wood', '#d8b25e');
        game.score += 5;
        removeProp(world, prop);
        world.props.push({ kind: 'stump', x: prop.x, y: prop.y, radius: 10, hits: 0, sway: 0, tint: 0 });
      } else if (resource === 'stone') {
        addResource(game.inventory, 'stone', 3);
        addFloater(prop.x, prop.y - 40, '+3 🪨 stone', '#c8ccd4');
        game.score += 5;
        removeProp(world, prop);
      } else if (resource === 'berry') {
        addResource(game.inventory, 'berry', 2);
        addFloater(prop.x, prop.y - 40, '+2 🫐 berries', '#e58bb1');
        prop.hits = 1;
        prop.regrow = 45;
      }
    }
    return;
  }
  // Swung at air: a soft whoosh, nothing more.
  audio.rockHit();
}

function tryCraft(index) {
  const recipes = craftingRecipes(game.inventory, game.nearFire);
  const recipe = recipes[index];
  if (!recipe || !recipe.can) return;
  const made = applyCraft(game.inventory, recipe.id);
  if (made === 'campfire') {
    const fx = game.player.x + game.player.faceX * 46;
    const fy = game.player.y + game.player.faceY * 46;
    game.fires.push(createCampfire(fx, fy));
    showToast('Campfire lit — the night has a wall now');
    audio.fireLight();
  } else if (made === 'torch') {
    showToast('Resin torch lit — it burns while you carry it');
    audio.fireLight();
  } else if (made === 'spear') {
    showToast('Stone spear crafted — reach for the hounds');
    audio.craft();
  } else if (made === 'meal') {
    game.mealsCooked++;
    game.score += 10;
    showToast('Roasted over the fire — a proper meal');
    audio.craft();
  }
}

function handleKeys() {
  if (input.wasPressed('KeyM')) {
    audio.toggleMute();
    showToast(audio.isMuted() ? 'Sound off' : 'Sound on');
  }
  if (game.state === 'gameover') {
    if (input.wasPressed('KeyR')) location.reload();
    return;
  }
  if (game.state === 'title') {
    if (input.mouse.clicked || input.wasPressed('Enter') || input.wasPressed('Space')) {
      game.state = 'playing';
      game.started = true;
      audio.unlock();
      audio.startDrone();
      showToast('Day 1 — gather before dark');
    }
    return;
  }
  // Playing.
  if (input.wasPressed('KeyC') || input.wasPressed('Tab')) {
    game.craftOpen = !game.craftOpen;
    audio.click();
  }
  if (input.wasPressed('Escape')) game.craftOpen = false;
  if (game.craftOpen) {
    const craftKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
    craftKeys.forEach((code, i) => {
      if (input.wasPressed(code)) tryCraft(i);
    });
    if (input.mouse.clicked) {
      const recipes = craftingRecipes(game.inventory, game.nearFire);
      const pw = 460;
      const ph = 90 + recipes.length * 62;
      const px = VIEW_WIDTH - pw - 24;
      const py = (VIEW_HEIGHT - ph) / 2;
      const mx = input.mouse.x;
      const my = input.mouse.y;
      let y = py + 78;
      recipes.forEach((r, i) => {
        if (mx >= px + 14 && mx <= px + pw - 14 && my >= y - 18 && my <= y + 34) tryCraft(i);
        y += 62;
      });
    }
    return;
  }
  if (input.wasPressed('Digit1')) game.inventory.tool = TOOL_AXE;
  if (input.wasPressed('Digit2') && game.inventory.spearOwned) game.inventory.tool = TOOL_SPEAR;
  if (input.wasPressed('Digit3') && game.inventory.torchOwned) game.inventory.tool = TOOL_TORCH;
  if (input.wasPressed('Digit4')) {
    if (eatBerry(game.inventory, game.player)) {
      audio.eat();
      addFloater(game.player.x, game.player.y - 28, '+14 🍗', '#d68910');
    }
  }
  if (input.wasPressed('Digit5')) {
    if (eatMeal(game.inventory, game.player)) {
      audio.eat();
      addFloater(game.player.x, game.player.y - 28, '+55 🍗  +12 ❤', '#d68910');
    }
  }
  if (input.wasPressed('KeyE')) gatherWithHands();
  if (input.wasPressed('KeyF') && game.inventory.meat > 0) {
    // F eats raw meat in a pinch: poor food, but food.
    game.inventory.meat -= 1;
    game.player.hunger = Math.min(PLAYER_MAX_HUNGER, game.player.hunger + 8);
    audio.eat();
    addFloater(game.player.x, game.player.y - 28, '+8 🍗 (raw)', '#d68910');
  }
}

function update(dt) {
  const player = game.player;
  const inv = game.inventory;
  const now = performance.now() / 1000;

  // Mouse position in world space, for aiming.
  const cam = currentCamera();
  input.mouse.worldX = input.mouse.x + cam.x;
  input.mouse.worldY = input.mouse.y + cam.y;

  if (game.state === 'title') {
    // The title drifts over the vale like a slow pan.
    game.timeOfDay = 0.3 + Math.sin(now * 0.02) * 0.1;
    return;
  }
  if (game.state === 'gameover') return;

  // --- the clock -------------------------------------------------------
  const wasNight = isNightNow();
  game.timeOfDay += dt / DAY_LENGTH_SECONDS;
  if (game.timeOfDay >= 1) {
    game.timeOfDay -= 1;
    startDay();
  }
  game.timeLabel = timeLabelFor(game.timeOfDay);
  if (!wasNight && isNightNow()) startNight();

  // --- weather ---------------------------------------------------------
  game.weatherTimer -= dt;
  if (game.weatherTimer <= 0) {
    game.weatherTimer = 35 + Math.random() * 30;
    const roll = Math.random();
    game.weather = roll < 0.5 ? 'clear' : roll < 0.7 ? 'rain' : roll < 0.85 ? 'fog' : 'wind';
  }

  // --- the body --------------------------------------------------------
  const night = isNightNow();
  let drain = HUNGER_DRAIN_PER_SECOND;
  if (night) drain *= HUNGER_DRAIN_NIGHT_MULTIPLIER;
  if (player.sprinting) drain *= HUNGER_DRAIN_SPRINT_MULTIPLIER;
  player.hunger -= drain * dt;
  if (player.hunger <= 0) {
    player.hunger = 0;
    player.health -= STARVING_DAMAGE_PER_SECOND * dt;
    game.lastDamage = 'starve';
  }
  if (night && !inLight(player.x, player.y)) {
    player.health -= NIGHT_CHILL_DAMAGE_PER_SECOND * dt;
    game.lastDamage = 'chill';
  }
  game.nearFire = nearestFireDistance(player.x, player.y) < CAMPFIRE_COOK_RADIUS;
  if (game.nightWarning > 0) game.nightWarning -= dt;

  // --- the player ------------------------------------------------------
  const events = updatePlayer(player, input, dt, world, game);
  if (events.includes('swung')) {
    player.swingPending = true;
  }
  if (player.swingPending && player.swingTimer <= 0) {
    player.swingPending = false;
    resolvePlayerSwing();
  }
  const torchEvent = updateTorch(inv, dt);
  if (torchEvent === 'torch-out') showToast('Your torch guttered out — find resin');
  if (game.lastDamage === '' && player.hurtTimer > 0) game.lastDamage = 'hound';

  // Bushes regrow their berries; pines ooze new resin.
  for (const p of world.props) {
    if (p.regrow !== undefined && p.regrow > 0) {
      p.regrow -= dt;
      if (p.regrow <= 0) p.hits = 0;
    }
    if (p.resinTimer !== undefined && p.resinTimer > 0) p.resinTimer -= dt;
  }

  // --- the night's hunters ---------------------------------------------
  if (night && game.houndsSpawnedTonight < HOUND_SPAWN_PER_NIGHT + Math.min(4, game.day - 1) + 2) {
    game.nightSpawnTimer -= dt;
    if (game.nightSpawnTimer <= 0) {
      game.nightSpawnTimer = 20;
      spawnNightHounds(1);
    }
  }
  for (let i = game.creatures.length - 1; i >= 0; i--) {
    const c = game.creatures[i];
    if (c.kind === 'hound') {
      const bit = updateHound(c, dt, game, world);
      if (bit === 'bit-player') {
        game.lastDamage = 'hound';
        audio.hurt();
        spawnParticles(game.particles, player.x, player.y, 'blood', 8);
      }
      // Dawn sends them running; off the map's edge they are gone.
      if (c.state === 'flee' && Math.hypot(c.x - player.x, c.y - player.y) > 700) {
        game.creatures.splice(i, 1);
      }
    } else {
      updateRabbit(c, dt, game, world);
    }
  }

  updateParticles(game.particles, dt);
  game.floaters = game.floaters.filter((f) => now - f.born < 1.2);
  updateObjective();

  // --- death -----------------------------------------------------------
  if (player.health <= 0) {
    player.health = 0;
    game.state = 'gameover';
    game.deathCause =
      game.lastDamage === 'starve'
        ? 'Hunger took you before the hounds could.'
        : game.lastDamage === 'chill'
          ? 'The cold dark took you — the fire was too far.'
          : 'Torn apart by gloomhounds in the dark.';
    audio.gameOver();
  }
}

function currentCamera() {
  const player = game.player;
  const w = VIEW_WIDTH;
  const h = VIEW_HEIGHT;
  const x = Math.max(0, Math.min(world.width - w, player.x - w / 2));
  const y = Math.max(0, Math.min(world.height - h, player.y - h / 2));
  return { x, y, width: w, height: h };
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  const now = nowMs / 1000;

  handleKeys();
  if (game.state !== 'title') update(dt);
  else update(0);

  const view = { width: VIEW_WIDTH, height: VIEW_HEIGHT, camera: currentCamera() };
  drawFrame(ctx, view, terrain, game, now);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
