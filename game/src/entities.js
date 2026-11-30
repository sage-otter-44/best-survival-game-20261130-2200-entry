// entities.js — everything alive or lit in the vale: the warden, the
// gloomhounds that hunt at night, the rabbits that feed you by day,
// the campfires you build, and the particles that make a hit read.

import {
  AXE_DAMAGE,
  AXE_REACH,
  AXE_SWING_SECONDS,
  CAMPFIRE_LIGHT_RADIUS,
  HOUND_BITE_COOLDOWN_SECONDS,
  HOUND_BITE_DAMAGE,
  HOUND_FEAR_RADIUS,
  HOUND_HEALTH,
  HOUND_SPEED,
  HOUND_SPEED_NIGHT,
  PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_SPRINT_MULTIPLIER,
  RABBIT_HEALTH,
  RABBIT_SPEED,
  SPEAR_DAMAGE,
  SPEAR_REACH,
  SPEAR_SWING_SECONDS,
  TORCH_FUEL_SECONDS,
  TORCH_LIGHT_RADIUS,
} from './config.js';
import { clampToWorld, harvestableAt, isInPond } from './world.js';
import { rangeRandom } from './random.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: PLAYER_RADIUS,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    faceX: 1,
    faceY: 0,
    moving: false,
    sprinting: false,
    swingTimer: 0,
    swingKind: null,
    hurtTimer: 0,
    walkCycle: 0,
    rollTimer: 0,
  };
}

export function createHound(x, y, night) {
  return {
    kind: 'hound',
    x,
    y,
    radius: 15,
    health: HOUND_HEALTH,
    speed: night ? HOUND_SPEED_NIGHT : HOUND_SPEED,
    biteTimer: 0,
    lungeTimer: 0,
    state: 'stalk', // stalk | circle | lunge | flee
    stateTimer: 1 + Math.random() * 2,
    faceX: 0,
    faceY: 1,
    walkCycle: Math.random() * 6,
    howled: false,
  };
}

export function createRabbit(x, y) {
  return {
    kind: 'rabbit',
    x,
    y,
    radius: 9,
    health: RABBIT_HEALTH,
    speed: RABBIT_SPEED,
    hopTimer: 0,
    dirX: 0,
    dirY: 0,
    walkCycle: Math.random() * 6,
  };
}

export function createCampfire(x, y) {
  return { x, y, radius: 26, lit: true, fuel: Infinity, flicker: Math.random() * 10 };
}

export function createParticles() {
  return [];
}

export function spawnParticles(particles, x, y, kind, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 120;
    particles.push({
      kind,
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 30,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.vx *= 1 - 2.4 * dt;
  }
}

// The player moves, swings, and eats. Returns events the game loop
// turns into sound and floating text: 'swung', 'ate-berry', 'ate-meal'.
export function updatePlayer(player, input, dt, world, game) {
  const move = input.moveAxis();
  const sprinting = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && player.hunger > 5;
  const speed = PLAYER_SPEED * (sprinting ? PLAYER_SPRINT_MULTIPLIER : 1);
  player.sprinting = sprinting && (move.x !== 0 || move.y !== 0);
  player.moving = move.x !== 0 || move.y !== 0;

  let nx = player.x + move.x * speed * dt;
  let ny = player.y + move.y * speed * dt;
  const clamped = clampToWorld(nx, ny, 30);
  nx = clamped.x;
  ny = clamped.y;
  if (!isInPond(world, nx, ny)) {
    player.x = nx;
    player.y = ny;
  } else if (!isInPond(world, player.x, ny)) {
    player.y = ny;
  } else if (!isInPond(world, nx, player.y)) {
    player.x = nx;
  }
  if (player.moving) player.walkCycle += dt * (sprinting ? 13 : 9);

  // Face the mouse: the warden looks where the player looks.
  const aimX = input.mouse.worldX - player.x;
  const aimY = input.mouse.worldY - player.y;
  const aimLen = Math.hypot(aimX, aimY);
  if (aimLen > 4) {
    player.faceX = aimX / aimLen;
    player.faceY = aimY / aimLen;
  }

  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.rollTimer > 0) player.rollTimer -= dt;

  const events = [];
  if (input.mouse.clicked && player.swingTimer <= 0 && game.state === 'playing' && !game.craftOpen) {
    const tool = game.inventory.tool;
    if (tool === 'axe' || tool === 'spear') {
      player.swingTimer = tool === 'axe' ? AXE_SWING_SECONDS : SPEAR_SWING_SECONDS;
      player.swingKind = tool;
      events.push('swung');
    }
  }
  return events;
}

// The swing lands at the end of its wind-up: one arc in front of the
// warden. Returns what it hit, if anything.
export function resolveSwing(player, game, world) {
  const tool = game.inventory.tool;
  const reach = tool === 'spear' ? SPEAR_REACH : AXE_REACH;
  const damage = tool === 'spear' ? SPEAR_DAMAGE : AXE_DAMAGE;
  const cx = player.x + player.faceX * reach * 0.6;
  const cy = player.y + player.faceY * reach * 0.6;

  // Creatures first: a spear is a weapon, an axe is a poor one.
  for (const c of game.creatures) {
    const d = Math.hypot(c.x - cx, c.y - cy);
    if (d < reach * 0.55 + c.radius) {
      c.health -= damage;
      return { hit: 'creature', creature: c };
    }
  }
  // Then the world: trees, rocks, bushes.
  const target = harvestableAt(world, cx, cy, reach * 0.6);
  if (target) return { hit: 'prop', target };
  return { hit: 'air' };
}

// Hounds stalk, circle the firelight, and lunge. They will not step
// into lit ground: a campfire is a wall they cannot cross, a torch a
// wall they test. Returns 'bit-player' when a bite lands.
export function updateHound(hound, dt, game, world) {
  const player = game.player;
  const dx = player.x - hound.x;
  const dy = player.y - hound.y;
  const dist = Math.hypot(dx, dy) || 1;
  hound.faceX = dx / dist;
  hound.faceY = dy / dist;
  hound.walkCycle += dt * 8;
  if (hound.biteTimer > 0) hound.biteTimer -= dt;
  if (hound.lungeTimer > 0) hound.lungeTimer -= dt;
  hound.stateTimer -= dt;

  const litAt = (x, y) => {
    for (const fire of game.fires) {
      if (Math.hypot(x - fire.x, y - fire.y) < CAMPFIRE_LIGHT_RADIUS * 0.62) return true;
    }
    if (game.inventory.torchOwned && game.inventory.torchFuel > 0) {
      if (Math.hypot(x - player.x, y - player.y) < TORCH_LIGHT_RADIUS * 0.85) return true;
    }
    return false;
  };

  let speed = hound.speed;
  let moveX = 0;
  let moveY = 0;

  if (hound.state === 'stalk') {
    moveX = hound.faceX;
    moveY = hound.faceY;
    if (dist < HOUND_FEAR_RADIUS + 60 || hound.stateTimer <= 0) {
      hound.state = 'circle';
      hound.stateTimer = 2 + Math.random() * 2.5;
    }
  } else if (hound.state === 'circle') {
    // Orbit the warden just outside the light, looking for a gap.
    const tx = -hound.faceY;
    const ty = hound.faceX;
    moveX = tx * 0.9 + hound.faceX * 0.25;
    moveY = ty * 0.9 + hound.faceY * 0.25;
    if (dist > HOUND_FEAR_RADIUS + 130) {
      moveX += hound.faceX * 0.6;
      moveY += hound.faceY * 0.6;
    }
    if (hound.stateTimer <= 0) {
      if (!litAt(player.x, player.y) && dist < 260 && Math.random() < 0.75) {
        hound.state = 'lunge';
        hound.lungeTimer = 0.55;
        hound.stateTimer = 0.55;
      } else {
        hound.state = 'stalk';
        hound.stateTimer = 1.5 + Math.random() * 2;
      }
    }
  } else if (hound.state === 'lunge') {
    speed = hound.speed * 1.9;
    moveX = hound.faceX;
    moveY = hound.faceY;
    if (hound.lungeTimer <= 0) {
      hound.state = 'circle';
      hound.stateTimer = 1.5 + Math.random() * 2;
    }
  } else if (hound.state === 'flee') {
    moveX = -hound.faceX;
    moveY = -hound.faceY;
    speed = hound.speed * 1.3;
    if (hound.stateTimer <= 0) {
      hound.state = 'stalk';
      hound.stateTimer = 1;
    }
  }

  const nx = hound.x + moveX * speed * dt;
  const ny = hound.y + moveY * speed * dt;
  // A hound will not walk into the firelight: it slides along its edge.
  if (litAt(nx, ny) && hound.state !== 'lunge') {
    const ex = hound.x + moveX * speed * dt * 0.4;
    const ey = hound.y + moveY * speed * dt * 0.4;
    if (!litAt(ex, ey)) {
      hound.x = ex;
      hound.y = ey;
    }
  } else {
    const clamped = clampToWorld(nx, ny, 30);
    hound.x = clamped.x;
    hound.y = clamped.y;
  }

  if (dist < player.radius + hound.radius + 6 && hound.biteTimer <= 0) {
    hound.biteTimer = HOUND_BITE_COOLDOWN_SECONDS;
    player.health -= HOUND_BITE_DAMAGE;
    player.hurtTimer = 0.5;
    hound.state = 'circle';
    hound.stateTimer = 1.2;
    return 'bit-player';
  }
  return null;
}

export function updateRabbit(rabbit, dt, game, world) {
  rabbit.hopTimer -= dt;
  rabbit.walkCycle += dt * 6;
  if (rabbit.hopTimer <= 0) {
    const rng = Math.random;
    const a = rng() * Math.PI * 2;
    rabbit.dirX = Math.cos(a);
    rabbit.dirY = Math.sin(a);
    rabbit.hopTimer = 0.8 + rng() * 1.6;
    // Rabbits keep their distance from the warden and from hounds.
    const pd = Math.hypot(game.player.x - rabbit.x, game.player.y - rabbit.y);
    if (pd < 180) {
      rabbit.dirX = (rabbit.x - game.player.x) / (pd || 1);
      rabbit.dirY = (rabbit.y - game.player.y) / (pd || 1);
      rabbit.hopTimer = 0.5;
    }
  }
  const nx = rabbit.x + rabbit.dirX * rabbit.speed * dt * 0.7;
  const ny = rabbit.y + rabbit.dirY * rabbit.speed * dt * 0.7;
  const clamped = clampToWorld(nx, ny, 30);
  if (!isInPond(world, clamped.x, clamped.y)) {
    rabbit.x = clamped.x;
    rabbit.y = clamped.y;
  }
}

// Torch fuel burns while it is lit; a spent torch is just a stick.
export function updateTorch(inv, dt) {
  if (inv.torchOwned && inv.tool === 'torch' && inv.torchFuel > 0) {
    inv.torchFuel -= dt;
    if (inv.torchFuel <= 0) {
      inv.torchFuel = 0;
      inv.torchOwned = false;
      inv.tool = 'axe';
      return 'torch-out';
    }
  }
  return null;
}
