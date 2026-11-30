// render.js — everything the eye sees: the vale itself (prerendered
// once to an offscreen canvas), the props and creatures sorted by depth,
// the day-night light, the weather, and a HUD drawn in the same hand-
// painted art as the world. No images are loaded: every shape is drawn.

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { mulberry32 } from './random.js';
import { KIND_BUSH, KIND_FLOWER, KIND_MUSHROOM, KIND_ROCK, KIND_TREE_OAK, KIND_TREE_PINE, isInPond } from './world.js';
import { craftingRecipes, hotbarSlots } from './inventory.js';

// ---- palette ---------------------------------------------------------
const GRASS_BASE = '#5d7d43';
const GRASS_DARK = '#4c6b38';
const GRASS_LIGHT = '#6f9150';
const DIRT = '#8a6b46';
const WATER_DEEP = '#2e5d6e';
const WATER_SHALLOW = '#4d8a99';
const BARK = '#5a3d28';
const LEAF_OAK = ['#3f6b2f', '#4d7d38', '#5d8a3c'];
const LEAF_PINE = ['#2c5232', '#35603a', '#28482e'];
const ROCK_GREY = '#8d8d84';
const BERRY_RED = '#c23b4e';
const HUD_PANEL = 'rgba(24, 20, 14, 0.72)';
const HUD_EDGE = '#d8b25e';
const HUD_TEXT = '#f2e6c8';

// ---- terrain prerender ----------------------------------------------
export function prerenderTerrain(world) {
  const off = document.createElement('canvas');
  off.width = WORLD_WIDTH;
  off.height = WORLD_HEIGHT;
  const c = off.getContext('2d');

  c.fillStyle = GRASS_BASE;
  c.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Mottled grass: soft patches from the noise field, each one jittered
  // off the grid so the ground reads as meadow, not graph paper.
  const patchRng = mulberry32(world.seed + 101);
  for (let y = 0; y < WORLD_HEIGHT; y += 46) {
    for (let x = 0; x < WORLD_WIDTH; x += 46) {
      const n = world.grassNoise(x / WORLD_WIDTH, y / WORLD_HEIGHT);
      const m = world.clearingNoise(x / WORLD_WIDTH, y / WORLD_HEIGHT);
      const jx = x + 23 + (patchRng() - 0.5) * 30;
      const jy = y + 23 + (patchRng() - 0.5) * 30;
      if (patchRng() < 0.25) continue;
      if (m > 0.62) {
        c.fillStyle = 'rgba(138, 107, 70, 0.20)';
        c.beginPath();
        c.ellipse(jx, jy, 26 + patchRng() * 14, 15 + patchRng() * 8, patchRng() * 3, 0, Math.PI * 2);
        c.fill();
      } else if (n > 0.66) {
        c.fillStyle = 'rgba(111, 145, 80, 0.30)';
        c.beginPath();
        c.ellipse(jx, jy, 22 + patchRng() * 12, 13 + patchRng() * 8, patchRng() * 3, 0, Math.PI * 2);
        c.fill();
      } else if (n < 0.3) {
        c.fillStyle = 'rgba(76, 107, 56, 0.30)';
        c.beginPath();
        c.ellipse(jx, jy, 20 + patchRng() * 12, 12 + patchRng() * 8, patchRng() * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  // A few large, slow blotches break up any grid that is left.
  for (let i = 0; i < 70; i++) {
    const bx = patchRng() * WORLD_WIDTH;
    const by = patchRng() * WORLD_HEIGHT;
    c.fillStyle = patchRng() < 0.5 ? 'rgba(111, 145, 80, 0.16)' : 'rgba(76, 107, 56, 0.16)';
    c.beginPath();
    c.ellipse(bx, by, 60 + patchRng() * 90, 40 + patchRng() * 50, patchRng() * 3, 0, Math.PI * 2);
    c.fill();
  }

  // The pond, with a shallow rim and a few reeds.
  const p = world.pond;
  c.fillStyle = WATER_SHALLOW;
  c.beginPath();
  c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = WATER_DEEP;
  c.beginPath();
  c.ellipse(p.x, p.y, p.rx * 0.78, p.ry * 0.74, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(240, 244, 220, 0.35)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(p.x - 20, p.y - 10, p.rx * 0.55, p.ry * 0.5, 0, 0.4, 2.2);
  c.stroke();

  // The worn camp clearing at the start.
  c.fillStyle = 'rgba(138, 107, 70, 0.55)';
  c.beginPath();
  c.ellipse(world.camp.x, world.camp.y, 120, 84, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(90, 61, 40, 0.5)';
  c.beginPath();
  c.ellipse(world.camp.x, world.camp.y, 46, 32, 0, 0, Math.PI * 2);
  c.fill();

  return off;
}

// ---- sky and light ----------------------------------------------------
export function skyColor(timeOfDay) {
  // timeOfDay 0..1: 0 dawn, 0.31 noon, 0.62 dusk, 0.8 deep night.
  if (timeOfDay < 0.08) return { r: 232, g: 178, b: 120 }; // dawn gold
  if (timeOfDay < 0.5) return { r: 214, g: 228, b: 196 }; // day
  if (timeOfDay < 0.66) return { r: 238, g: 150, b: 92 }; // dusk ember
  if (timeOfDay < 0.8) return { r: 96, g: 84, b: 128 }; // twilight violet
  return { r: 26, g: 30, b: 58 }; // night
}

export function nightFactor(timeOfDay) {
  if (timeOfDay < 0.6) return 0;
  if (timeOfDay < 0.72) return (timeOfDay - 0.6) / 0.12;
  if (timeOfDay < 0.9) return 1;
  return 1 - (timeOfDay - 0.9) / 0.1;
}

// ---- the frame ---------------------------------------------------------
export function drawFrame(ctx, view, terrain, game, now) {
  const { width, height } = view;
  const cam = view.camera;
  ctx.clearRect(0, 0, width, height);

  // Sky tint washes the whole frame before the world is drawn.
  const sky = skyColor(game.timeOfDay);
  ctx.fillStyle = `rgb(${sky.r}, ${sky.g}, ${sky.b})`;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(terrain, 0, 0);
  drawPondRipples(ctx, game, now);

  // Depth sort: everything that stands on the ground, by its feet.
  const drawables = [];
  for (const p of game.world.props) drawables.push({ y: p.y, draw: () => drawProp(ctx, p, game, now) });
  for (const f of game.fires) drawables.push({ y: f.y, draw: () => drawCampfire(ctx, f, game, now) });
  for (const c of game.creatures) drawables.push({ y: c.y, draw: () => drawCreature(ctx, c, now) });
  drawables.push({ y: game.player.y, draw: () => drawPlayer(ctx, game.player, game, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, game.particles);
  drawFloatingTexts(ctx, game.floaters, now);
  ctx.restore();

  drawLighting(ctx, view, game, now);
  drawWeather(ctx, view, game, now);
  drawHud(ctx, view, game, now);
  if (game.state === 'title') drawTitle(ctx, view, game, now);
  if (game.state === 'gameover') drawGameOver(ctx, view, game, now);
  if (game.craftOpen) drawCraftPanel(ctx, view, game);
}

function drawPondRipples(ctx, game, now) {
  const p = game.world.pond;
  ctx.strokeStyle = 'rgba(240, 244, 220, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const phase = (now * 0.25 + i * 0.33) % 1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx * 0.5 * phase + 12, p.ry * 0.5 * phase + 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawProp(ctx, p, game, now) {
  const sway = Math.sin(now * 0.9 + p.sway) * 0.03;
  if (p.kind === KIND_TREE_OAK) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 6, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BARK;
    ctx.fillRect(p.x - 4, p.y - 26, 8, 30);
    ctx.save();
    ctx.translate(p.x, p.y - 34);
    ctx.rotate(sway);
    ctx.fillStyle = LEAF_OAK[p.tint];
    ctx.beginPath();
    ctx.arc(-14, 4, 18, 0, Math.PI * 2);
    ctx.arc(12, -4, 20, 0, Math.PI * 2);
    ctx.arc(0, -16, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 235, 160, 0.25)';
    ctx.beginPath();
    ctx.arc(-6, -12, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (p.kind === KIND_TREE_PINE) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 6, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BARK;
    ctx.fillRect(p.x - 3, p.y - 18, 6, 22);
    ctx.fillStyle = LEAF_PINE[p.tint];
    for (let i = 0; i < 3; i++) {
      const w = 30 - i * 8;
      const y = p.y - 16 - i * 18;
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, y);
      ctx.lineTo(p.x, y - 24);
      ctx.lineTo(p.x + w / 2, y);
      ctx.closePath();
      ctx.fill();
    }
    // Resin glints on some pines: the torch's fuel, if you look.
    if (p.tint === 1) {
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.arc(p.x + 5, p.y - 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === KIND_ROCK) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ROCK_GREY;
    ctx.beginPath();
    ctx.moveTo(p.x - 20, p.y + 4);
    ctx.lineTo(p.x - 12, p.y - 16);
    ctx.lineTo(p.x + 6, p.y - 20);
    ctx.lineTo(p.x + 20, p.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 16);
    ctx.lineTo(p.x + 6, p.y - 20);
    ctx.lineTo(p.x + 2, p.y - 8);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === KIND_BUSH) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33582a';
    ctx.beginPath();
    ctx.arc(p.x - 8, p.y - 4, 10, 0, Math.PI * 2);
    ctx.arc(p.x + 8, p.y - 6, 11, 0, Math.PI * 2);
    ctx.arc(p.x, p.y - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    // Berries, when the bush still holds them.
    if (p.hits === 0) {
      ctx.fillStyle = BERRY_RED;
      for (const [bx, by] of [[-8, -4], [6, -8], [0, -14], [10, -2], [-2, -6]]) {
        ctx.beginPath();
        ctx.arc(p.x + bx, p.y + by, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (p.kind === KIND_FLOWER) {
    ctx.strokeStyle = '#3d6b2f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 7);
    ctx.stroke();
    ctx.fillStyle = ['#e8e6f0', '#f2c94c', '#e58bb1'][p.tint];
    ctx.beginPath();
    ctx.arc(p.x, p.y - 9, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === KIND_MUSHROOM) {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(p.x - 1.5, p.y - 5, 3, 6);
    ctx.fillStyle = '#b0492f';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 5, 5, Math.PI, 0);
    ctx.fill();
  } else if (p.kind === 'stump') {
    // What a felled tree leaves behind.
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2c';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8845a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // A hit prop shakes and flashes: the chop reads instantly.
  if (p.hitFlash && p.hitFlash > now - 0.15) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10, p.radius + 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, fire, game, now) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 8, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#7d7d74';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 22, fire.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = BARK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y - 4);
  ctx.lineTo(fire.x + 12, fire.y + 4);
  ctx.moveTo(fire.x + 12, fire.y - 4);
  ctx.lineTo(fire.x - 12, fire.y + 4);
  ctx.stroke();
  // The flame, three tongues that never sit still.
  const flick = Math.sin(now * 11 + fire.flicker) * 2 + Math.sin(now * 23 + fire.flicker * 2);
  const flame = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(fire.x - w, fire.y);
    ctx.quadraticCurveTo(fire.x - w * 0.4, fire.y - h * 0.7, fire.x + flick * 0.4, fire.y - h);
    ctx.quadraticCurveTo(fire.x + w * 0.4, fire.y - h * 0.7, fire.x + w, fire.y);
    ctx.closePath();
    ctx.fill();
  };
  flame(13, 30, '#e8641f');
  flame(9, 22, '#f2a541');
  flame(5, 14, '#f7e08a');
  // Embers rising.
  ctx.fillStyle = 'rgba(242, 165, 65, 0.8)';
  for (let i = 0; i < 4; i++) {
    const t = (now * 0.5 + i * 0.25 + fire.flicker) % 1;
    ctx.beginPath();
    ctx.arc(fire.x + Math.sin(now * 3 + i * 2) * 8, fire.y - 8 - t * 42, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCreature(ctx, c, now) {
  if (c.kind === 'hound') {
    const bob = Math.sin(c.walkCycle) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 10, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, low and lean, built to run.
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + bob * 0.3, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const hx = c.x + c.faceX * 20;
    const hy = c.y + c.faceY * 8 + bob * 0.3;
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    // Ears and snout.
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 10);
    ctx.lineTo(hx - 3, hy - 18);
    ctx.lineTo(hx, hy - 10);
    ctx.moveTo(hx + 6, hy - 10);
    ctx.lineTo(hx + 9, hy - 18);
    ctx.lineTo(hx + 11, hy - 9);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.ellipse(hx + c.faceX * 8, hy - 2 + c.faceY * 4, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes: the only warm thing on a gloomhound, and they glow.
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(hx - 3, hy - 6, 2, 0, Math.PI * 2);
    ctx.arc(hx + 3, hy - 6, 2, 0, Math.PI * 2);
    ctx.fill();
    // Tail, up when it lunges.
    ctx.strokeStyle = '#2b2b33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(c.x - c.faceX * 18, c.y - 4);
    ctx.lineTo(c.x - c.faceX * 28, c.y - (c.state === 'lunge' ? 16 : 8));
    ctx.stroke();
    drawHealthPip(ctx, c.x, c.y - 26, c.health, 60);
  } else {
    // Rabbit: small, pale, all ears.
    const hop = Math.abs(Math.sin(c.walkCycle)) * -4;
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 6, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8cfc0';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + hop, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.x + 8, c.y - 4 + hop, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9bda9';
    ctx.beginPath();
    ctx.ellipse(c.x + 6, c.y - 14 + hop, 2, 6, -0.2, 0, Math.PI * 2);
    ctx.ellipse(c.x + 10, c.y - 14 + hop, 2, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath();
    ctx.arc(c.x + 10, c.y - 5 + hop, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHealthPip(ctx, x, y, health, max) {
  if (health >= max) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 14, y, 28, 4);
  ctx.fillStyle = '#e84c3d';
  ctx.fillRect(x - 14, y, 28 * Math.max(0, health / max), 4);
}

function drawPlayer(ctx, player, game, now) {
  const bob = player.moving ? Math.abs(Math.sin(player.walkCycle)) * -3 : 0;
  const hurt = player.hurtTimer > 0 && Math.floor(now * 14) % 2 === 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const cloak = hurt ? '#c94f43' : '#4a5d3a';
  const skin = '#e8c39a';
  // Cloak and hood: the warden of the vale.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(player.x - 11, player.y + 10);
  ctx.quadraticCurveTo(player.x - 13, player.y - 8, player.x, player.y - 12);
  ctx.quadraticCurveTo(player.x + 13, player.y - 8, player.x + 11, player.y + 10);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(player.x + player.faceX * 2, player.y - 11, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // The warden's lantern-light eyes.
  ctx.fillStyle = '#f7e08a';
  ctx.beginPath();
  ctx.arc(player.x + player.faceX * 3 - 2, player.y - 12, 1.2, 0, Math.PI * 2);
  ctx.arc(player.x + player.faceX * 3 + 2, player.y - 12, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs, stepping with the walk cycle.
  const step = player.moving ? Math.sin(player.walkCycle) * 4 : 0;
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(player.x - 4, player.y + 8);
  ctx.lineTo(player.x - 4 + step, player.y + 14);
  ctx.moveTo(player.x + 4, player.y + 8);
  ctx.lineTo(player.x + 4 - step, player.y + 14);
  ctx.stroke();

  // The equipped tool, swung on an arc while the swing lasts.
  drawTool(ctx, player, game, now);
}

function drawTool(ctx, player, game, now) {
  const tool = game.inventory.tool;
  let angle = Math.atan2(player.faceY, player.faceX);
  let reach = 26;
  if (player.swingTimer > 0) {
    const total = tool === 'spear' ? 0.42 : 0.34;
    const t = 1 - player.swingTimer / total;
    angle += (t - 0.5) * 2.4;
    reach = 30;
  }
  const hx = player.x + Math.cos(angle) * reach;
  const hy = player.y - 4 + Math.sin(angle) * reach;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle + Math.PI / 2);
  if (tool === 'axe') {
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -12);
    ctx.stroke();
    ctx.fillStyle = '#b8bcc4';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, -6);
    ctx.lineTo(10, 2);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'spear') {
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(4, -12);
    ctx.lineTo(-4, -12);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'torch') {
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -6);
    ctx.stroke();
    const fl = 4 + Math.sin(now * 13) * 1.5;
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.arc(0, -10, fl, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7e08a';
    ctx.beginPath();
    ctx.arc(0, -10, fl * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle =
      p.kind === 'leaf'
        ? `rgba(120, 160, 70, ${alpha})`
        : p.kind === 'chip'
          ? `rgba(160, 120, 70, ${alpha})`
          : p.kind === 'stone'
            ? `rgba(150, 150, 140, ${alpha})`
            : p.kind === 'blood'
              ? `rgba(180, 40, 40, ${alpha})`
              : `rgba(242, 201, 76, ${alpha})`;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
}

function drawFloatingTexts(ctx, floaters, now) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  for (const f of floaters) {
    const age = now - f.born;
    if (age > 1.2) continue;
    ctx.globalAlpha = 1 - age / 1.2;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - age * 34);
    ctx.globalAlpha = 1;
  }
}

// ---- light ---------------------------------------------------------------
// One reusable offscreen canvas for the darkness layer: allocating a
// full-screen canvas every frame would churn the garbage collector.
let lightCanvas = null;
let lightCtx = null;

function drawLighting(ctx, view, game, now) {
  const night = nightFactor(game.timeOfDay);
  if (night <= 0.02 && game.fires.length === 0) return;
  const { width, height } = view;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCtx = lightCanvas.getContext('2d');
  }
  if (lightCanvas.width !== width || lightCanvas.height !== height) {
    lightCanvas.width = width;
    lightCanvas.height = height;
  }
  const light = lightCanvas;
  const lc = lightCtx;
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, width, height);
  const darkness = 0.12 + night * 0.62;
  lc.fillStyle = `rgba(10, 12, 34, ${darkness})`;
  lc.fillRect(0, 0, width, height);
  lc.globalCompositeOperation = 'destination-out';
  const cam = view.camera;
  const cut = (wx, wy, r, strength) => {
    const g = lc.createRadialGradient(wx - cam.x, wy - cam.y, 8, wx - cam.x, wy - cam.y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(wx - cam.x, wy - cam.y, r, 0, Math.PI * 2);
    lc.fill();
  };
  for (const f of game.fires) {
    const flick = 1 + Math.sin(now * 9 + f.flicker) * 0.06;
    cut(f.x, f.y, 300 * flick, 0.96);
  }
  if (game.inventory.torchOwned && game.inventory.torchFuel > 0) {
    cut(game.player.x, game.player.y, 190, 0.9);
  }
  // The moon always lends a little.
  cut(game.player.x, game.player.y, 420, 0.22 * night);
  ctx.drawImage(light, 0, 0);

  // Warm wash over the firelight so the dark reads as fire, not fog.
  if (game.fires.length > 0 || (game.inventory.torchOwned && game.inventory.torchFuel > 0)) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of game.fires) {
      const g = ctx.createRadialGradient(f.x - cam.x, f.y - cam.y, 4, f.x - cam.x, f.y - cam.y, 200);
      g.addColorStop(0, 'rgba(242, 150, 60, 0.20)');
      g.addColorStop(1, 'rgba(242, 150, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x - cam.x, f.y - cam.y, 200, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---- weather ---------------------------------------------------------------
function drawWeather(ctx, view, game, now) {
  const { width, height } = view;
  if (game.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190, 205, 230, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + now * 900) % (width + 40)) - 20;
      const y = ((i * 97 + now * 1400) % (height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(120, 130, 160, 0.10)';
    ctx.fillRect(0, 0, width, height);
  } else if (game.weather === 'fog') {
    for (let i = 0; i < 5; i++) {
      const fx = ((now * 14 * (i + 1) + i * 420) % (width + 500)) - 250;
      const fy = 90 + i * 130;
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 260);
      g.addColorStop(0, 'rgba(220, 225, 235, 0.16)');
      g.addColorStop(1, 'rgba(220, 225, 235, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, 260, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (game.weather === 'wind') {
    ctx.fillStyle = 'rgba(140, 170, 90, 0.55)';
    for (let i = 0; i < 14; i++) {
      const x = ((i * 211 + now * 260) % (width + 60)) - 30;
      const y = (i * 67 + Math.sin(now * 2 + i) * 30 + 120) % height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(now * 2 + i);
      ctx.fillRect(-4, -1.5, 8, 3);
      ctx.restore();
    }
  }
}

// ---- HUD -------------------------------------------------------------------
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = HUD_PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = HUD_EDGE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = 'rgba(242, 230, 200, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h / 2 + 4);
}

export function drawHud(ctx, view, game, now) {
  const { width } = view;
  const player = game.player;
  const inv = game.inventory;

  // Top-left: health, hunger, and the day dial.
  panel(ctx, 14, 14, 250, 84);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${game.day}  ·  ${game.timeLabel}`, 26, 34);
  bar(ctx, 26, 42, 226, 14, player.health / 100, '#c0392b', `❤ ${Math.ceil(player.health)}`);
  bar(ctx, 26, 62, 226, 14, player.hunger / 100, '#d68910', `🍗 ${Math.ceil(player.hunger)}`);

  // The sun-and-moon dial: where the day stands, at a glance.
  const cx = 288;
  const cy = 56;
  ctx.fillStyle = HUD_PANEL;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HUD_EDGE;
  ctx.stroke();
  const ang = Math.PI + game.timeOfDay * Math.PI;
  const sunX = cx + Math.cos(ang) * 22;
  const sunY = cy + Math.sin(ang) * 22;
  const isNight = nightFactor(game.timeOfDay) > 0.5;
  ctx.fillStyle = isNight ? '#e8e6f0' : '#f2c94c';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 8, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = 'rgba(10,12,34,0.5)';
    ctx.beginPath();
    ctx.arc(sunX + 3, sunY - 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(242,230,200,0.4)';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Top-right: the current objective and the score.
  const obj = game.objective;
  const ow = 300;
  panel(ctx, width - ow - 14, 14, ow, 58);
  ctx.fillStyle = HUD_EDGE;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('◈ ' + obj.title, width - ow + 2, 34);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = '12px Georgia, serif';
  ctx.fillText(obj.text, width - ow + 2, 54);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Hounds slain ${game.houndsSlain}   ·   Score ${game.score}`, width - 16, 92);
  ctx.textAlign = 'left';

  // Bottom-left: the pack, counted.
  panel(ctx, 14, view.height - 54, 300, 40);
  ctx.font = '13px Georgia, serif';
  const counts = [
    ['🪵', inv.wood],
    ['🪨', inv.stone],
    ['🫐', inv.berry],
    ['🌲', inv.resin],
    ['🍖', inv.meat],
    ['🍲', inv.meal],
  ];
  let rx = 26;
  for (const [icon, n] of counts) {
    ctx.fillStyle = HUD_TEXT;
    ctx.fillText(`${icon} ${n}`, rx, view.height - 28);
    rx += 50;
  }

  // Bottom-centre: the hotbar.
  const slots = hotbarSlots(inv);
  const slotW = 64;
  const totalW = slots.length * slotW + (slots.length - 1) * 6;
  let sx = (width - totalW) / 2;
  const sy = view.height - 58;
  const icons = { axe: '🪓', spear: '🗡', torch: '🔥', berry: '🫐', meal: '🍲' };
  slots.forEach((slot, i) => {
    const selected = inv.tool === slot.tool;
    ctx.fillStyle = selected ? 'rgba(216, 178, 94, 0.35)' : HUD_PANEL;
    ctx.fillRect(sx, sy, slotW, 44);
    ctx.strokeStyle = selected ? HUD_EDGE : 'rgba(242, 230, 200, 0.35)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, slotW - 1, 43);
    ctx.fillStyle = slot.owned ? HUD_TEXT : 'rgba(242,230,200,0.35)';
    ctx.font = '20px serif';
    ctx.textAlign = 'center';
    ctx.fillText(icons[slot.tool], sx + slotW / 2, sy + 24);
    ctx.font = '10px Georgia, serif';
    ctx.fillText(`${slot.key} ${slot.label}`, sx + slotW / 2, sy + 38);
    if (slot.count !== null && slot.count !== undefined) {
      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(slot.count), sx + slotW - 5, sy + 13);
      ctx.textAlign = 'center';
    }
    if (!slot.owned) {
      ctx.strokeStyle = 'rgba(242,230,200,0.4)';
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy + 6);
      ctx.lineTo(sx + slotW - 6, sy + 38);
      ctx.stroke();
    }
    sx += slotW + 6;
  });

  // A hint line, only while the vale is still teaching.
  if (game.day === 1 && game.timeOfDay < 0.45 && game.state === 'playing') {
    ctx.fillStyle = 'rgba(242, 230, 200, 0.9)';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · mouse aim · click chop / fight · E gather · C craft · 1–5 tools', width / 2, view.height - 70);
    ctx.textAlign = 'left';
  }

  // The night warning, loud and once.
  if (game.nightWarning > 0) {
    ctx.fillStyle = `rgba(200, 60, 40, ${Math.min(1, game.nightWarning)})`;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌙 NIGHT FALLS — THE HOUNDS WAKE', width / 2, 150);
    ctx.textAlign = 'left';
  }

  // Centre message toasts.
  if (game.toast && now - game.toast.born < 3) {
    ctx.fillStyle = 'rgba(24, 20, 14, 0.8)';
    const tw = ctx.measureText(game.toast.text).width + 28;
    ctx.fillRect(width / 2 - tw / 2, 108, tw, 30);
    ctx.strokeStyle = HUD_EDGE;
    ctx.strokeRect(width / 2 - tw / 2 + 0.5, 108.5, tw - 1, 29);
    ctx.fillStyle = HUD_TEXT;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast.text, width / 2, 128);
    ctx.textAlign = 'left';
  }
}

function drawCraftPanel(ctx, view, game) {
  const { width, height } = view;
  const recipes = craftingRecipes(game.inventory, game.nearFire);
  const pw = 460;
  const ph = 90 + recipes.length * 62;
  // Anchored to the right: the warden and the world stay visible
  // on the left while the player chooses what to make.
  const px = width - pw - 24;
  const py = (height - ph) / 2;
  ctx.fillStyle = 'rgba(10, 8, 6, 0.55)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, px, py, pw, ph);
  ctx.fillStyle = HUD_EDGE;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚒ Crafting — what the vale gives back', px + 20, py + 30);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = '12px Georgia, serif';
  ctx.fillText(game.nearFire ? 'By the fire: roasting is open.' : 'Stand by a lit campfire to roast food.', px + 20, py + 50);
  let y = py + 78;
  recipes.forEach((r, i) => {
    const ok = r.can;
    ctx.fillStyle = ok ? 'rgba(216, 178, 94, 0.14)' : 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 14, y - 18, pw - 28, 52);
    ctx.strokeStyle = ok ? HUD_EDGE : 'rgba(242,230,200,0.25)';
    ctx.strokeRect(px + 14.5, y - 17.5, pw - 29, 51);
    ctx.fillStyle = ok ? HUD_TEXT : 'rgba(242,230,200,0.5)';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`${i + 1}. ${r.name}`, px + 26, y + 2);
    ctx.font = '12px Georgia, serif';
    ctx.fillText(r.desc, px + 26, y + 20);
    const cost = r.cost.map((c) => `${c.n} ${c.kind}`).join(' + ');
    ctx.fillStyle = ok ? HUD_EDGE : 'rgba(242,230,200,0.5)';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(cost + (r.needsFire && !game.nearFire ? '  · needs fire' : ''), px + pw - 26, y + 2);
    ctx.textAlign = 'left';
    y += 62;
  });
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText('Press 1–5 to craft, or click a row. C closes.', px + 20, py + ph - 14);
}

function drawTitle(ctx, view, game, now) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(8, 8, 18, 0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c94c';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('ASHENVALE', width / 2, height / 2 - 96);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Last Light — a survival game', width / 2, height / 2 - 58);
  ctx.font = '15px Georgia, serif';
  const lines = [
    'Gather wood, stone and berries by day. Build a campfire before dark.',
    'When night falls the gloomhounds wake — fire holds them back, a spear answers them.',
    'Eat to live. Cook at the fire to eat well. Survive as many days as you can.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 - 8 + i * 26));
  const pulse = 0.6 + Math.sin(now * 3) * 0.4;
  ctx.fillStyle = `rgba(242, 201, 76, ${pulse})`;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('— Click to begin —', width / 2, height / 2 + 108);
  ctx.fillStyle = 'rgba(242, 230, 200, 0.75)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD move · Shift sprint · mouse aim · click chop / fight · E gather · C craft · 1–5 tools · M mute', width / 2, height / 2 + 142);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, view, game, now) {
  const { width, height } = view;
  ctx.fillStyle = 'rgba(8, 6, 6, 0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e84c3d';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('THE VALE KEEPS YOU', width / 2, height / 2 - 70);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`You survived ${game.day - 1} ${game.day - 1 === 1 ? 'day' : 'days'} · ${game.houndsSlain} hounds slain · score ${game.score}`, width / 2, height / 2 - 24);
  ctx.font = '15px Georgia, serif';
  ctx.fillText(game.deathCause, width / 2, height / 2 + 8);
  const pulse = 0.6 + Math.sin(now * 3) * 0.4;
  ctx.fillStyle = `rgba(242, 201, 76, ${pulse})`;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('Press R to try the vale again', width / 2, height / 2 + 56);
  ctx.textAlign = 'left';
}
