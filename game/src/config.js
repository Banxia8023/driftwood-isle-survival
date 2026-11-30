// Driftwood Isle — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view; the renderer scales it to
// the window and the camera follows the player across a bigger island, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Tiles are 40px; the island is 64 x 36 tiles (2560 x 1440 world). */
export const TILE = 40;
export const WORLD = { cols: 64, rows: 36 };

/** Terrain ids stored in the world grid. */
export const TERRAIN = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3 };

/** One full day/night cycle, in seconds of play. */
export const CYCLE = {
  dayLength: 150,
  duskLength: 18,
  nightLength: 62,
  dawnLength: 10,
};
export const CYCLE_TOTAL =
  CYCLE.dayLength + CYCLE.duskLength + CYCLE.nightLength + CYCLE.dawnLength;

export const PLAYER = {
  radius: 14,
  walkSpeed: 205,
  sprintSpeed: 295,
  gatherRange: 78,
  attackRange: 82,
  attackDamage: 10,
  attackCooldown: 0.45,
  gatherCooldown: 0.55,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
};

/** Hunger drains 100 points over this many seconds at rest; night costs more. */
export const HUNGER = {
  secondsToEmpty: 330,
  nightMultiplier: 1.6,
  sprintMultiplier: 1.5,
  starveDamagePerSecond: 2.5,
  berryFood: 26,
  meatFood: 45,
};

/** Standing by a lit campfire: slow heal and no night hunger penalty. */
export const CAMPFIRE = {
  healPerSecond: 1.6,
  warmthRadius: 170,
  lightRadius: 260,
};

export const WOLF = {
  hp: 30,
  speed: 102,
  damage: 8,
  attackCooldown: 1.3,
  attackRange: 34,
  senseRadius: 520,
  meatDrop: 1,
};

/** What each resource gives, and how many hits it takes. */
export const RESOURCE = {
  tree: { hits: 3, yields: { wood: 3 } },
  rock: { hits: 3, yields: { stone: 3 } },
  bush: { hits: 1, yields: { berries: 2 } },
  fiber: { hits: 1, yields: { fiber: 2 } },
};

/** Buildables: cost, and the light they throw at night (0 = none). */
export const BUILD = {
  campfire: { cost: { wood: 5, stone: 3 }, light: 260, name: 'Campfire' },
  wall: { cost: { wood: 4 }, light: 0, name: 'Log Wall' },
  workbench: { cost: { wood: 6, stone: 2 }, light: 0, name: 'Workbench' },
  torch: { cost: { wood: 2, fiber: 1 }, light: 150, name: 'Torch' },
};

/** Hotbar slots, in order: the tool, what it does, and its key. */
export const HOTBAR = [
  { id: 'axe', label: 'Axe', key: '1', hint: 'Chop · mine · fight' },
  { id: 'campfire', label: 'Campfire', key: '2', hint: 'Warmth · light · heal' },
  { id: 'wall', label: 'Log Wall', key: '3', hint: 'Blocks wolves' },
  { id: 'workbench', label: 'Workbench', key: '4', hint: 'Crafting post' },
  { id: 'torch', label: 'Torch', key: '5', hint: 'Portable light' },
  { id: 'berries', label: 'Berries', key: '6', hint: 'Eat: +26 hunger' },
];

export const SCORE = {
  perDaySurvived: 100,
  perWolf: 25,
  perStructure: 10,
  perGather: 1,
};

export const PALETTE = {
  waterDeep: '#1d5a78',
  water: '#2e7d9e',
  waterShallow: '#4aa3bd',
  sand: '#e3cd96',
  sandDark: '#d3b982',
  grass: '#69a84f',
  grassDark: '#55853f',
  grassLight: '#7cb95f',
  forest: '#4c8a3f',
  treeTrunk: '#6b4a2f',
  treeCanopy: '#2f7a33',
  treeCanopyLight: '#43a047',
  treeCanopyDark: '#256b2b',
  rock: '#8d9299',
  rockDark: '#6e7278',
  bush: '#3e7d32',
  berry: '#d43d4f',
  fiber: '#c9b458',
  player: '#e8b64c',
  playerDark: '#8a5a2b',
  wolf: '#4a4a52',
  wolfDark: '#33333a',
  wolfEye: '#ffb02e',
  fireCore: '#ffd54a',
  fireMid: '#ff8f2e',
  fireEdge: '#e5532e',
  wall: '#7a5230',
  wallDark: '#5d3d22',
  bench: '#8d6e4a',
  panel: 'rgba(16, 22, 30, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.14)',
  text: '#f2f0e6',
  muted: '#b9c0c9',
  health: '#e5534b',
  hunger: '#f2a541',
  stamina: '#4fc3f7',
  night: '#0a1226',
  dawn: '#e8917a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'driftwood-isle.best';
