// inventory.js — the pack: five resources, the hotbar tools, and the
// crafting recipes. Gathering leads to crafting, and crafting answers
// the night: fire keeps the hounds off, a spear kills them, a meal
// cooked at the fire is worth three raw berries.

import {
  BERRY_HUNGER_RESTORE,
  CAMPFIRE_STONE_COST,
  CAMPFIRE_WOOD_COST,
  MEAL_BERRY_COST,
  MEAL_HEALTH_RESTORE,
  MEAL_HUNGER_RESTORE,
  MEAL_MEAT_COST,
  MEAT_HUNGER_RESTORE,
  SPEAR_STONE_COST,
  SPEAR_WOOD_COST,
  TORCH_RESIN_COST,
  TORCH_WOOD_COST,
} from './config.js';

export const TOOL_AXE = 'axe';
export const TOOL_SPEAR = 'spear';
export const TOOL_TORCH = 'torch';
export const TOOL_BERRY = 'berry';
export const TOOL_MEAL = 'meal';

export function createInventory() {
  return {
    wood: 0,
    stone: 0,
    berry: 1,
    resin: 0,
    meat: 0,
    meal: 0,
    spearOwned: false,
    torchOwned: false,
    torchFuel: 0,
    tool: TOOL_AXE,
  };
}

export function addResource(inv, kind, amount) {
  if (kind === 'wood') inv.wood += amount;
  else if (kind === 'stone') inv.stone += amount;
  else if (kind === 'berry') inv.berry += amount;
  else if (kind === 'resin') inv.resin += amount;
  else if (kind === 'meat') inv.meat += amount;
  else if (kind === 'meal') inv.meal += amount;
}

export function resourceCount(inv, kind) {
  if (kind === 'wood') return inv.wood;
  if (kind === 'stone') return inv.stone;
  if (kind === 'berry') return inv.berry;
  if (kind === 'resin') return inv.resin;
  if (kind === 'meat') return inv.meat;
  if (kind === 'meal') return inv.meal;
  return 0;
}

// The recipes the crafting panel shows, in the order it shows them.
// `needsFire` means the recipe only works standing by a lit campfire.
export function craftingRecipes(inv, nearFire) {
  return [
    {
      id: 'campfire',
      name: 'Campfire',
      desc: 'Light that holds the night back. Hounds will not cross it.',
      cost: [
        { kind: 'wood', n: CAMPFIRE_WOOD_COST },
        { kind: 'stone', n: CAMPFIRE_STONE_COST },
      ],
      can: inv.wood >= CAMPFIRE_WOOD_COST && inv.stone >= CAMPFIRE_STONE_COST,
      needsFire: false,
    },
    {
      id: 'torch',
      name: 'Resin Torch',
      desc: 'A carried flame. Pushes hounds back and keeps the chill off.',
      cost: [
        { kind: 'wood', n: TORCH_WOOD_COST },
        { kind: 'resin', n: TORCH_RESIN_COST },
      ],
      can: inv.wood >= TORCH_WOOD_COST && inv.resin >= TORCH_RESIN_COST,
      needsFire: false,
    },
    {
      id: 'spear',
      name: 'Stone Spear',
      desc: 'Long reach, hard hit. The only way to answer a hound.',
      cost: [
        { kind: 'wood', n: SPEAR_WOOD_COST },
        { kind: 'stone', n: SPEAR_STONE_COST },
      ],
      can: !inv.spearOwned && inv.wood >= SPEAR_WOOD_COST && inv.stone >= SPEAR_STONE_COST,
      needsFire: false,
    },
    {
      id: 'meal-berry',
      name: 'Roast Berries',
      desc: 'Three berries, slow-roasted. Fills the belly properly.',
      cost: [{ kind: 'berry', n: MEAL_BERRY_COST }],
      can: nearFire && inv.berry >= MEAL_BERRY_COST,
      needsFire: true,
    },
    {
      id: 'meal-meat',
      name: 'Roast Meat',
      desc: 'Hound or rabbit, cooked over flame. The best meal in the vale.',
      cost: [{ kind: 'meat', n: MEAL_MEAT_COST }],
      can: nearFire && inv.meat >= MEAL_MEAT_COST,
      needsFire: true,
    },
  ];
}

export function applyCraft(inv, recipeId) {
  if (recipeId === 'campfire') {
    inv.wood -= CAMPFIRE_WOOD_COST;
    inv.stone -= CAMPFIRE_STONE_COST;
    return 'campfire';
  }
  if (recipeId === 'torch') {
    inv.wood -= TORCH_WOOD_COST;
    inv.resin -= TORCH_RESIN_COST;
    inv.torchOwned = true;
    inv.torchFuel = 150;
    inv.tool = TOOL_TORCH;
    return 'torch';
  }
  if (recipeId === 'spear') {
    inv.wood -= SPEAR_WOOD_COST;
    inv.stone -= SPEAR_STONE_COST;
    inv.spearOwned = true;
    inv.tool = TOOL_SPEAR;
    return 'spear';
  }
  if (recipeId === 'meal-berry') {
    inv.berry -= MEAL_BERRY_COST;
    inv.meal += 1;
    return 'meal';
  }
  if (recipeId === 'meal-meat') {
    inv.meat -= MEAL_MEAT_COST;
    inv.meal += 1;
    return 'meal';
  }
  return null;
}

// Eating spends one resource to save another: food now, or health later.
export function eatBerry(inv, player) {
  if (inv.berry <= 0) return false;
  inv.berry -= 1;
  player.hunger = Math.min(100, player.hunger + BERRY_HUNGER_RESTORE);
  return true;
}

export function eatMeal(inv, player) {
  if (inv.meal <= 0) return false;
  inv.meal -= 1;
  player.hunger = Math.min(100, player.hunger + MEAL_HUNGER_RESTORE);
  player.health = Math.min(100, player.health + MEAL_HEALTH_RESTORE);
  return true;
}

export function eatRawMeat(inv, player) {
  if (inv.meat <= 0) return false;
  inv.meat -= 1;
  player.hunger = Math.min(100, player.hunger + MEAT_HUNGER_RESTORE);
  return true;
}

export function hotbarSlots(inv) {
  const slots = [
    { tool: TOOL_AXE, label: 'Axe', key: '1', count: null, owned: true },
    { tool: TOOL_SPEAR, label: 'Spear', key: '2', count: null, owned: inv.spearOwned },
    { tool: TOOL_TORCH, label: 'Torch', key: '3', count: inv.torchOwned ? Math.ceil(inv.torchFuel) : null, owned: inv.torchOwned },
    { tool: TOOL_BERRY, label: 'Berry', key: '4', count: inv.berry, owned: inv.berry > 0 },
    { tool: TOOL_MEAL, label: 'Meal', key: '5', count: inv.meal, owned: inv.meal > 0 },
  ];
  return slots;
}
