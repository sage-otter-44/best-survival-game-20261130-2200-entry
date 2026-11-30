// shots.js — deterministic scene presets for the entry's screenshots.
// `?shot=cover` (and the other names below) jumps the game straight to
// a real, playable state the game itself can reach: the same update loop,
// the same renderer, no staged art. The cover is the game's best frame:
// HUD, character, world, threat and golden-hour light in one shot.

import { createCampfire, createHound, createRabbit } from './entities.js';

const SCENES = {
  // Golden hour, day one: the warden by a fresh campfire, axe in hand,
  // a hound already sniffing at the treeline, pack half full.
  cover: (game) => {
    game.timeOfDay = 0.55;
    game.weather = 'clear';
    game.inventory.wood = 6;
    game.inventory.stone = 4;
    game.inventory.berry = 5;
    game.inventory.resin = 2;
    game.inventory.spearOwned = true;
    game.inventory.tool = 'axe';
    game.fires.push(createCampfire(game.player.x + 70, game.player.y + 46));
    game.creatures.push(createHound(game.player.x + 330, game.player.y - 120, false));
    game.creatures.push(createHound(game.player.x - 380, game.player.y + 90, false));
    game.creatures.push(createRabbit(game.player.x - 160, game.player.y + 150));
    game.creatures.push(createRabbit(game.player.x + 210, game.player.y + 170));
  },
  // Deep night: the fire is the only warm thing, three hounds circle it,
  // torch lit, stars out.
  night: (game) => {
    game.timeOfDay = 0.82;
    game.weather = 'clear';
    game.inventory.wood = 11;
    game.inventory.stone = 7;
    game.inventory.berry = 3;
    game.inventory.resin = 1;
    game.inventory.meat = 2;
    game.inventory.meal = 1;
    game.inventory.torchOwned = true;
    game.inventory.torchFuel = 120;
    game.inventory.tool = 'torch';
    game.day = 2;
    game.fires.push(createCampfire(game.player.x + 60, game.player.y + 40));
    game.creatures.push(createHound(game.player.x + 220, game.player.y - 90, true));
    game.creatures.push(createHound(game.player.x - 240, game.player.y - 60, true));
    game.creatures.push(createHound(game.player.x - 120, game.player.y + 230, true));
    game.houndsSlain = 3;
    game.score = 175;
  },
  // Midday work: chopping an oak with the crafting panel open — the
  // gather-to-craft loop, shown in one frame.
  gather: (game) => {
    game.timeOfDay = 0.3;
    game.weather = 'wind';
    game.inventory.wood = 8;
    game.inventory.stone = 5;
    game.inventory.berry = 4;
    game.inventory.resin = 1;
    game.inventory.tool = 'axe';
    game.craftOpen = true;
    const oak = game.world.props.find((p) => p.kind === 'oak');
    if (oak) {
      game.player.x = oak.x - 60;
      game.player.y = oak.y + 30;
      game.player.faceX = 1;
      game.player.faceY = 0;
    }
    game.creatures.push(createRabbit(game.player.x + 260, game.player.y - 140));
    game.creatures.push(createRabbit(game.player.x - 280, game.player.y + 120));
  },
  // Rain at dusk: spear out, a hound lunging at the edge of the
  // firelight, the pond catching the last light.
  rain: (game) => {
    game.timeOfDay = 0.63;
    game.weather = 'rain';
    game.inventory.wood = 4;
    game.inventory.stone = 2;
    game.inventory.berry = 2;
    game.inventory.resin = 0;
    game.inventory.spearOwned = true;
    game.inventory.tool = 'spear';
    game.day = 3;
    game.player.x = game.world.pond.x - 260;
    game.player.y = game.world.pond.y + 190;
    game.fires.push(createCampfire(game.player.x + 80, game.player.y + 50));
    const hound = createHound(game.player.x + 240, game.player.y - 80, true);
    hound.state = 'lunge';
    hound.lungeTimer = 0.4;
    game.creatures.push(hound);
    game.creatures.push(createHound(game.player.x - 300, game.player.y - 100, true));
    game.houndsSlain = 5;
    game.score = 325;
  },
};

export function applyShotScene(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || !SCENES[shot]) return null;
  game.state = 'playing';
  game.started = true;
  SCENES[shot](game);
  return shot;
}

export function shotNames() {
  return Object.keys(SCENES);
}
