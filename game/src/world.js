// Driftwood Isle — the world: island generation, survival rules, wolves,
// gathering, crafting and the day/night cycle. No DOM here: the same module
// runs in the browser and in the Node test that checks the rules.

import {
  BUILD,
  CAMPFIRE,
  CYCLE,
  CYCLE_TOTAL,
  HUNGER,
  PLAYER,
  RESOURCE,
  SCORE,
  TERRAIN,
  TILE,
  WOLF,
  WORLD,
} from './config.js';
import { createNoise } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_GATHER = 4;
export const EVENT_CRAFT = 8;
export const EVENT_DAY = 16;
export const EVENT_WOLF_DOWN = 32;
export const EVENT_EAT = 64;

const PHASES = [
  { name: 'Day', until: CYCLE.dayLength },
  { name: 'Dusk', until: CYCLE.dayLength + CYCLE.duskLength },
  { name: 'Night', until: CYCLE.dayLength + CYCLE.duskLength + CYCLE.nightLength },
  { name: 'Dawn', until: CYCLE_TOTAL },
];

export function phaseAt(cycleTime) {
  for (const phase of PHASES) {
    if (cycleTime < phase.until) return phase.name;
  }
  return 'Day';
}

/** 0 in full daylight, 1 in the depth of night (for the renderer). */
export function darknessAt(cycleTime) {
  const dayEnd = CYCLE.dayLength;
  const duskEnd = dayEnd + CYCLE.duskLength;
  const nightEnd = duskEnd + CYCLE.nightLength;
  if (cycleTime < dayEnd) return 0;
  if (cycleTime < duskEnd) return (cycleTime - dayEnd) / CYCLE.duskLength;
  if (cycleTime < nightEnd) return 1;
  return 1 - (cycleTime - nightEnd) / CYCLE.dawnLength;
}

function tileAt(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD.cols || ty >= WORLD.rows) return TERRAIN.WATER;
  return state.terrain[ty * WORLD.cols + tx];
}

function isWalkableTile(state, tx, ty) {
  return tileAt(state, tx, ty) !== TERRAIN.WATER;
}

export function createWorld(random) {
  const noise = createNoise(random, 7);
  const noise2 = createNoise(random, 3);
  const terrain = new Uint8Array(WORLD.cols * WORLD.rows);
  const cx = WORLD.cols / 2;
  const cy = WORLD.rows / 2;
  for (let ty = 0; ty < WORLD.rows; ty += 1) {
    for (let tx = 0; tx < WORLD.cols; tx += 1) {
      const dx = (tx - cx) / cx;
      const dy = (ty - cy) / cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const v = noise(tx, ty) * 0.62 + (1 - d) * 0.58 + (noise2(tx, ty) - 0.5) * 0.12;
      let t = TERRAIN.WATER;
      if (v >= 0.52) t = TERRAIN.SAND;
      if (v >= 0.62) t = TERRAIN.GRASS;
      if (v >= 0.86) t = TERRAIN.FOREST;
      terrain[ty * WORLD.cols + tx] = t;
    }
  }

  const state = {
    random,
    terrain,
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    player: {
      x: cx * TILE,
      y: cy * TILE,
      dirX: 0,
      dirY: 1,
      moving: false,
      sprinting: false,
      swing: 0,
      hurt: 0,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      stamina: PLAYER.maxStamina,
    },
    inventory: { wood: 0, stone: 0, fiber: 0, berries: 0, meat: 0 },
    selected: 'axe',
    day: 1,
    cycleTime: 8,
    animTime: 0,
    score: 0,
    gathers: 0,
    wolvesDown: 0,
    structuresBuilt: 0,
    gameOver: false,
    overReason: '',
    message: '',
    messageTime: 0,
    wolvesSpawnedTonight: false,
    attackTimer: 0,
    gatherTimer: 0,
    best: 0,
  };

  const spawnClear = (x, y) => {
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    return dx * dx + dy * dy > 130 * 130;
  };

  for (let ty = 1; ty < WORLD.rows - 1; ty += 1) {
    for (let tx = 1; tx < WORLD.cols - 1; tx += 1) {
      const t = tileAt(state, tx, ty);
      if (t === TERRAIN.WATER) continue;
      const x = tx * TILE + TILE / 2;
      const y = ty * TILE + TILE / 2;
      const r = random();
      if (!spawnClear(x, y)) continue;
      if (t === TERRAIN.FOREST && r < 0.55) {
        state.resources.push({ kind: 'tree', x, y, hp: RESOURCE.tree.hits, maxHp: RESOURCE.tree.hits, seed: random(), shake: 0 });
      } else if (t === TERRAIN.GRASS && r < 0.07) {
        state.resources.push({ kind: 'tree', x, y, hp: RESOURCE.tree.hits, maxHp: RESOURCE.tree.hits, seed: random(), shake: 0 });
      } else if (r >= 0.07 && r < 0.10 && t !== TERRAIN.SAND) {
        state.resources.push({ kind: 'rock', x, y, hp: RESOURCE.rock.hits, maxHp: RESOURCE.rock.hits, seed: random(), shake: 0 });
      } else if (r >= 0.10 && r < 0.15 && t === TERRAIN.GRASS) {
        state.resources.push({ kind: 'bush', x, y, hp: RESOURCE.bush.hits, maxHp: RESOURCE.bush.hits, seed: random(), shake: 0 });
      } else if (r >= 0.15 && r < 0.19 && t !== TERRAIN.FOREST) {
        state.resources.push({ kind: 'fiber', x, y, hp: RESOURCE.fiber.hits, maxHp: RESOURCE.fiber.hits, seed: random(), shake: 0 });
      }
    }
  }

  return state;
}

export function resetWorld(state) {
  const fresh = createWorld(state.random);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

function addParticles(state, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const v = speed * (0.4 + state.random() * 0.8);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 40,
      life: 0.55 + state.random() * 0.35,
      maxLife: 0.9,
      color,
      size: 2 + state.random() * 3,
    });
  }
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

function addFloater(state, x, y, text, color = '#f2f0e6') {
  state.floaters.push({ x, y, text, life: 1.4, maxLife: 1.4, color });
  if (state.floaters.length > 24) state.floaters.shift();
}

function say(state, message) {
  state.message = message;
  state.messageTime = 4;
}

function tileBlocked(state, tx, ty) {
  if (!isWalkableTile(state, tx, ty)) return true;
  for (const s of state.structures) {
    if (s.tx === tx && s.ty === ty) return true;
  }
  return false;
}

function resourceAtTile(state, tx, ty) {
  for (const r of state.resources) {
    const rtx = Math.floor(r.x / TILE);
    const rty = Math.floor(r.y / TILE);
    if (rtx === tx && rty === ty) return r;
  }
  return null;
}

function structureAtTile(state, tx, ty) {
  for (const s of state.structures) {
    if (s.tx === tx && s.ty === ty) return s;
  }
  return null;
}

/** Circle-vs-world collision: water and solid things block movement. */
function collides(state, x, y, radius) {
  const minTx = Math.floor((x - radius) / TILE);
  const maxTx = Math.floor((x + radius) / TILE);
  const minTy = Math.floor((y - radius) / TILE);
  const maxTy = Math.floor((y + radius) / TILE);
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (tileBlocked(state, tx, ty)) {
        const cx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
        const cy = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy < radius * radius) return true;
      }
    }
  }
  for (const r of state.resources) {
    if (r.kind !== 'tree' && r.kind !== 'rock') continue;
    const dx = x - r.x;
    const dy = y - r.y;
    const rr = radius + 13;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  return false;
}

function moveCircle(state, entity, dx, dy, radius) {
  const nx = entity.x + dx;
  if (!collides(state, nx, entity.y, radius)) entity.x = nx;
  const ny = entity.y + dy;
  if (!collides(state, entity.x, ny, radius)) entity.y = ny;
  entity.x = Math.max(radius, Math.min(WORLD.cols * TILE - radius, entity.x));
  entity.y = Math.max(radius, Math.min(WORLD.rows * TILE - radius, entity.y));
}

function nearestResource(state, x, y, maxDist, kind = null) {
  let best = null;
  let bestDist = maxDist;
  for (const r of state.resources) {
    if (kind && r.kind !== kind) continue;
    const dx = r.x - x;
    const dy = r.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

function nearestWolf(state, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const w of state.wolves) {
    const dx = w.x - x;
    const dy = w.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  return best;
}

function nearWorkbench(state) {
  for (const s of state.structures) {
    if (s.kind !== 'workbench') continue;
    const dx = s.x - state.player.x;
    const dy = s.y - state.player.y;
    if (dx * dx + dy * dy < 130 * 130) return true;
  }
  return false;
}

function nearCampfire(state) {
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const dx = s.x - state.player.x;
    const dy = s.y - state.player.y;
    if (dx * dx + dy * dy < CAMPFIRE.warmthRadius * CAMPFIRE.warmthRadius) return true;
  }
  return false;
}

function gather(state, resource) {
  const spec = RESOURCE[resource.kind];
  resource.hp -= 1;
  resource.shake = 0.25;
  const colors = { tree: '#7a5230', rock: '#9aa0a6', bush: '#d43d4f', fiber: '#c9b458' };
  addParticles(state, resource.x, resource.y - 6, colors[resource.kind], 8);
  if (resource.hp > 0) return EVENT_GATHER;
  for (const [item, amount] of Object.entries(spec.yields)) {
    state.inventory[item] = (state.inventory[item] ?? 0) + amount;
    addFloater(state, resource.x, resource.y - 24, `+${amount} ${item}`);
  }
  state.gathers += 1;
  state.resources.splice(state.resources.indexOf(resource), 1);
  return EVENT_GATHER;
}

function attackWolf(state, wolf) {
  wolf.hp -= PLAYER.attackDamage;
  addParticles(state, wolf.x, wolf.y, '#e5534b', 7);
  if (wolf.hp > 0) return EVENT_GATHER;
  state.wolves.splice(state.wolves.indexOf(wolf), 1);
  state.wolvesDown += 1;
  state.inventory.meat = (state.inventory.meat ?? 0) + WOLF.meatDrop;
  addFloater(state, wolf.x, wolf.y - 20, `Wolf down! +${WOLF.meatDrop} meat`, '#ffd54a');
  addParticles(state, wolf.x, wolf.y, '#4a4a52', 14, 130);
  return EVENT_WOLF_DOWN;
}

function tryBuild(state, kind, wx, wy) {
  const spec = BUILD[kind];
  if (!spec) return 0;
  for (const [item, amount] of Object.entries(spec.cost)) {
    if ((state.inventory[item] ?? 0) < amount) {
      say(state, `Need ${amount} ${item} for a ${spec.name} (have ${state.inventory[item] ?? 0})`);
      return 0;
    }
  }
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);
  if (!isWalkableTile(state, tx, ty) || structureAtTile(state, tx, ty) || resourceAtTile(state, tx, ty)) {
    say(state, 'Cannot build here');
    return 0;
  }
  for (const [item, amount] of Object.entries(spec.cost)) state.inventory[item] -= amount;
  const s = { kind, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, seed: state.random() };
  state.structures.push(s);
  state.structuresBuilt += 1;
  addParticles(state, s.x, s.y, '#d3b982', 12);
  addFloater(state, s.x, s.y - 24, spec.name, '#ffd54a');
  say(state, `${spec.name} built!`);
  return EVENT_CRAFT;
}

function eatBerries(state) {
  if ((state.inventory.berries ?? 0) <= 0) {
    say(state, 'No berries to eat — pick some from a bush');
    return 0;
  }
  state.inventory.berries -= 1;
  state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + HUNGER.berryFood);
  addFloater(state, state.player.x, state.player.y - 26, `+${HUNGER.berryFood} hunger`, '#f2a541');
  return EVENT_EAT;
}

function eatMeat(state) {
  if ((state.inventory.meat ?? 0) <= 0) return 0;
  state.inventory.meat -= 1;
  state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + HUNGER.meatFood);
  state.player.health = Math.min(PLAYER.maxHealth, state.player.health + 6);
  addFloater(state, state.player.x, state.player.y - 26, `+${HUNGER.meatFood} hunger`, '#f2a541');
  return EVENT_EAT;
}

function spawnWolf(state, x, y) {
  state.wolves.push({
    x,
    y,
    hp: WOLF.hp,
    attackTimer: 0,
    seed: state.random(),
    moving: false,
  });
}

function spawnNightWolves(state) {
  const count = Math.min(1 + state.day, 4);
  for (let i = 0; i < count; i += 1) {
    for (let tries = 0; tries < 24; tries += 1) {
      const angle = state.random() * Math.PI * 2;
      const dist = 420 + state.random() * 260;
      const x = state.player.x + Math.cos(angle) * dist;
      const y = state.player.y + Math.sin(angle) * dist;
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      if (isWalkableTile(state, tx, ty) && !resourceAtTile(state, tx, ty)) {
        spawnWolf(state, x, y);
        break;
      }
    }
  }
  say(state, `Night ${state.day} — wolves prowl the dark!`);
}

/** The one action the mouse performs: gather, fight or build, by selected tool. */
export function useAt(state, wx, wy) {
  const player = state.player;
  const tool = state.selected;
  if (tool === 'berries') return eatBerries(state);
  if (BUILD[tool]) return tryBuild(state, tool, wx, wy);
  // Axe: a wolf near the click takes the hit; else the nearest resource in reach.
  const wolf = nearestWolf(state, wx, wy, 80);
  const wolfDist = wolf ? Math.hypot(wolf.x - player.x, wolf.y - player.y) : Infinity;
  if (wolf && wolfDist <= PLAYER.attackRange) {
    player.swing = 0.3;
    return attackWolf(state, wolf);
  }
  const resource = nearestResource(state, wx, wy, 70) ?? nearestResource(state, player.x, player.y, PLAYER.gatherRange);
  if (resource) {
    const d = Math.hypot(resource.x - player.x, resource.y - player.y);
    if (d > PLAYER.gatherRange) {
      say(state, 'Too far — move closer');
      return 0;
    }
    player.swing = 0.3;
    return gather(state, resource);
  }
  return 0;
}

export function objective(state) {
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const phase = phaseAt(state.cycleTime);
  if (state.gameOver) return '';
  if (!hasFire && phase === 'Day') return 'Gather wood + stone, then build a campfire before nightfall';
  if (!hasFire) return 'Night is here and you have no fire — gather fast!';
  if (phase === 'Night') return 'Stay near the fire — wolves hunt in the dark';
  if (phase === 'Day') return 'Daylight: gather, build, and cook up for tonight';
  return 'Dawn breaks — another day survived';
}

export function recomputeScore(state) {
  state.score =
    (state.day - 1) * SCORE.perDaySurvived +
    state.wolvesDown * SCORE.perWolf +
    state.structuresBuilt * SCORE.perStructure +
    state.gathers * SCORE.perGather;
}

/** Advance the world one fixed step. `input` is {mx, my, sprint, action, selected, eat}. */
export function stepWorld(state, dt, input) {
  let events = 0;
  if (state.gameOver) return events;
  const player = state.player;
  state.animTime += dt;

  // Day/night clock.
  const before = phaseAt(state.cycleTime);
  state.cycleTime += dt;
  if (state.cycleTime >= CYCLE_TOTAL) {
    state.cycleTime -= CYCLE_TOTAL;
    state.day += 1;
    events |= EVENT_DAY;
    say(state, `Day ${state.day} — you survived the night!`);
  }
  const phase = phaseAt(state.cycleTime);
  if (phase === 'Night' && !state.wolvesSpawnedTonight) {
    state.wolvesSpawnedTonight = true;
    spawnNightWolves(state);
  }
  if (phase === 'Day' && before !== 'Day') {
    state.wolvesSpawnedTonight = false;
    if (state.wolves.length > 0) {
      state.wolves.length = 0;
      addFloater(state, player.x, player.y - 30, 'The wolves retreat at dawn', '#b9c0c9');
    }
  }

  // Movement.
  const mag = Math.hypot(input.mx, input.my);
  const nx = mag > 0 ? input.mx / mag : 0;
  const ny = mag > 0 ? input.my / mag : 0;
  const wantSprint = input.sprint && player.stamina > 1 && mag > 0;
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.moving = mag > 0;
  player.sprinting = wantSprint;
  if (mag > 0) {
    player.dirX = nx;
    player.dirY = ny;
  }
  moveCircle(state, player, nx * speed * dt, ny * speed * dt, PLAYER.radius);
  if (wantSprint) player.stamina = Math.max(0, player.stamina - 22 * dt);
  else player.stamina = Math.min(PLAYER.maxStamina, player.stamina + 14 * dt);

  // Timers.
  if (player.swing > 0) player.swing -= dt;
  if (player.hurt > 0) player.hurt -= dt;
  if (state.attackTimer > 0) state.attackTimer -= dt;
  if (state.gatherTimer > 0) state.gatherTimer -= dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  for (const r of state.resources) if (r.shake > 0) r.shake -= dt;

  // Hunger, warmth, health.
  const night = phase === 'Night';
  const warm = nearCampfire(state);
  let drain = (PLAYER.maxHunger / HUNGER.secondsToEmpty) * dt;
  if (night) drain *= HUNGER.nightMultiplier;
  if (warm && night) drain *= 0.5;
  if (wantSprint) drain *= HUNGER.sprintMultiplier;
  player.hunger = Math.max(0, player.hunger - drain);
  if (warm && player.hunger > 0 && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + CAMPFIRE.healPerSecond * dt);
  }
  if (player.hunger <= 0) {
    player.health -= HUNGER.starveDamagePerSecond * dt;
  }

  // The mouse action, gated by a short cooldown.
  if (input.action && state.attackTimer <= 0) {
    state.attackTimer = PLAYER.attackCooldown;
    if (nearWorkbench(state)) state.attackTimer = PLAYER.attackCooldown * 0.55;
    events |= useAt(state, input.action.x, input.action.y);
  }
  if (input.eat) events |= eatBerries(state);

  // Wolves: hunt the player, bite when close.
  for (const wolf of [...state.wolves]) {
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const d = Math.hypot(dx, dy);
    wolf.moving = d > WOLF.attackRange;
    if (d > WOLF.senseRadius) continue;
    if (d > WOLF.attackRange) {
      moveCircle(state, wolf, (dx / d) * WOLF.speed * dt, (dy / d) * WOLF.speed * dt, 12);
    } else if (wolf.attackTimer <= 0) {
      wolf.attackTimer = WOLF.attackCooldown;
      if (player.hurt <= 0) {
        player.health -= WOLF.damage;
        player.hurt = 0.8;
        addParticles(state, player.x, player.y, '#e5534b', 8);
        addFloater(state, player.x, player.y - 26, `-${WOLF.damage}`, '#e5534b');
        events |= EVENT_HIT;
      }
    }
    if (wolf.attackTimer > 0) wolf.attackTimer -= dt;
  }

  // Particles and floaters.
  for (const p of [...state.particles]) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) state.particles.splice(state.particles.indexOf(p), 1);
  }
  for (const f of [...state.floaters]) {
    f.life -= dt;
    f.y -= 22 * dt;
    if (f.life <= 0) state.floaters.splice(state.floaters.indexOf(f), 1);
  }

  if (player.health <= 0) {
    player.health = 0;
    state.gameOver = true;
    state.overReason = player.hunger <= 0 ? 'Starved on the island' : 'Taken by the wolves';
    events |= EVENT_OVER;
  }

  recomputeScore(state);
  return events;
}

// ---- staging helpers: the same rules, driven directly for screenshots ----

export function grant(state, items) {
  for (const [item, amount] of Object.entries(items)) {
    state.inventory[item] = (state.inventory[item] ?? 0) + amount;
  }
}

export function buildAt(state, kind, tx, ty) {
  return tryBuild(state, kind, tx * TILE + TILE / 2, ty * TILE + TILE / 2);
}

export function spawnWolfAt(state, x, y) {
  spawnWolf(state, x, y);
}

export function setCycleTime(state, seconds) {
  state.cycleTime = seconds % CYCLE_TOTAL;
  if (phaseAt(state.cycleTime) !== 'Night') state.wolvesSpawnedTonight = false;
}

export function teleport(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

export function chopNearest(state, kind) {
  const r = nearestResource(state, state.player.x, state.player.y, PLAYER.gatherRange + 30, kind);
  if (!r) return 0;
  state.player.swing = 0.3;
  return gather(state, r);
}

export { eatMeat };
