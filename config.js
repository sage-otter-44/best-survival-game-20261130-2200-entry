// config.js — every tuning number for ASHENVALE in one place.
// Nothing here is read from the network; the game is fully offline.

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1900;

export const DAY_LENGTH_SECONDS = 78; // one full day
export const NIGHT_START = 0.62; // fraction of the day when dusk falls
export const NIGHT_END = 0.96; // fraction when dawn breaks

export const PLAYER_SPEED = 205; // px per second
export const PLAYER_SPRINT_MULTIPLIER = 1.55;
export const PLAYER_RADIUS = 16;

export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SECOND = 0.42;
export const HUNGER_DRAIN_NIGHT_MULTIPLIER = 1.5;
export const HUNGER_DRAIN_SPRINT_MULTIPLIER = 1.8;
export const STARVING_DAMAGE_PER_SECOND = 2.5;
export const NIGHT_CHILL_DAMAGE_PER_SECOND = 1.6; // in the dark, away from fire
export const HOUND_BITE_DAMAGE = 12;
export const HOUND_BITE_COOLDOWN_SECONDS = 0.9;

export const AXE_SWING_SECONDS = 0.34;
export const SPEAR_SWING_SECONDS = 0.42;
export const AXE_REACH = 78;
export const SPEAR_REACH = 104;
export const AXE_DAMAGE = 34;
export const SPEAR_DAMAGE = 55;

export const TREE_WOOD_YIELD = 3;
export const ROCK_STONE_YIELD = 3;
export const BUSH_BERRY_YIELD = 2;
export const PINE_RESIN_YIELD = 1;
export const TREE_HITS_TO_FELL = 3;
export const ROCK_HITS_TO_BREAK = 3;

export const CAMPFIRE_WOOD_COST = 5;
export const CAMPFIRE_STONE_COST = 3;
export const CAMPFIRE_LIGHT_RADIUS = 260;
export const CAMPFIRE_COOK_RADIUS = 120;
export const TORCH_WOOD_COST = 2;
export const TORCH_RESIN_COST = 1;
export const TORCH_LIGHT_RADIUS = 170;
export const TORCH_FUEL_SECONDS = 150;
export const SPEAR_WOOD_COST = 3;
export const SPEAR_STONE_COST = 2;
export const MEAL_BERRY_COST = 3; // cooked at a campfire
export const MEAL_MEAT_COST = 1; // cooked at a campfire

export const BERRY_HUNGER_RESTORE = 14;
export const MEAL_HUNGER_RESTORE = 55;
export const MEAL_HEALTH_RESTORE = 12;
export const MEAT_HUNGER_RESTORE = 8; // raw meat is poor food

export const HOUND_HEALTH = 60;
export const HOUND_SPEED = 148;
export const HOUND_SPEED_NIGHT = 172;
export const HOUND_SPAWN_PER_NIGHT = 4;
export const HOUND_FEAR_RADIUS = 150; // hounds will not enter lit ground
export const RABBIT_HEALTH = 20;
export const RABBIT_SPEED = 120;

export const STARTING_WOOD = 0;
export const STARTING_STONE = 0;
export const STARTING_BERRIES = 1;
export const STARTING_RESIN = 0;

export const WEATHER_CLEAR = 'clear';
export const WEATHER_RAIN = 'rain';
export const WEATHER_FOG = 'fog';
export const WEATHER_WIND = 'wind';

export const GAME_TITLE = 'ASHENVALE';
export const GAME_SUBTITLE = 'Last Light — a survival game';
