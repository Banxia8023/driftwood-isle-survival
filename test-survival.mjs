// Driftwood Isle — rules tests (Node, no browser): world generation,
// gathering, building, wolves, hunger and determinism. Run with:
//   node test-survival.mjs
import { createRandom } from './game/src/random.js';
import { CYCLE_TOTAL, PLAYER, STEP, TILE } from './game/src/config.js';
import {
  buildAt,
  chopNearest,
  createWorld,
  darknessAt,
  grant,
  phaseAt,
  setCycleTime,
  spawnWolfAt,
  stepWorld,
  teleport,
} from './game/src/world.js';

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name} ${detail}`);
  }
}

const IDLE = { mx: 0, my: 0, sprint: false, action: null, eat: false };
function steps(state, n, input = IDLE) {
  let events = 0;
  for (let i = 0; i < n; i += 1) events |= stepWorld(state, STEP, input);
  return events;
}

// 1. The same seed grows the same island.
{
  const a = createWorld(createRandom(1));
  const b = createWorld(createRandom(1));
  check('same seed, same terrain', a.terrain.join(',') === b.terrain.join(','));
  check('same seed, same resources', a.resources.length === b.resources.length
    && a.resources.every((r, i) => r.x === b.resources[i].x && r.y === b.resources[i].y && r.kind === b.resources[i].kind));
  const c = createWorld(createRandom(2));
  check('different seed, different island', c.terrain.join(',') !== a.terrain.join(','));
}

// 2. The clock: day, dusk, night, dawn, then day 2.
{
  check('phase day at 0', phaseAt(0) === 'Day');
  check('phase dusk at 155', phaseAt(155) === 'Dusk');
  check('phase night at 200', phaseAt(200) === 'Night');
  check('phase dawn at 235', phaseAt(235) === 'Dawn');
  check('darkness 0 by day', darknessAt(50) === 0);
  check('darkness 1 at night', darknessAt(200) === 1);
  check('darkness between 0 and 1 at dusk', darknessAt(159) > 0 && darknessAt(159) < 1);
  const state = createWorld(createRandom(7));
  setCycleTime(state, CYCLE_TOTAL - 1);
  steps(state, 120);
  check('day advances past midnight', state.day === 2);
}

// 3. Gathering: a tree takes 3 chops and yields 3 wood.
{
  const state = createWorld(createRandom(3));
  const tree = state.resources.find((r) => r.kind === 'tree');
  teleport(state, tree.x - 44, tree.y);
  const before = state.inventory.wood;
  chopNearest(state, 'tree');
  chopNearest(state, 'tree');
  check('two chops leave the tree standing', state.resources.includes(tree) && tree.hp === 1);
  chopNearest(state, 'tree');
  check('third chop fells it and yields wood', !state.resources.includes(tree) && state.inventory.wood === before + 3);
  check('gather counted in score', state.gathers === 1);
}

// 4. Building: a campfire costs 5 wood and 3 stone, and fails when poor.
{
  const state = createWorld(createRandom(4));
  const tx = Math.floor(state.player.x / TILE);
  const ty = Math.floor(state.player.y / TILE);
  check('campfire refused when poor', buildAt(state, 'campfire', tx + 2, ty) === 0);
  grant(state, { wood: 5, stone: 3 });
  const ok = buildAt(state, 'campfire', tx + 2, ty);
  check('campfire builds when paid', ok !== 0 && state.structures.length === 1);
  check('cost deducted', state.inventory.wood === 0 && state.inventory.stone === 0);
  check('second build on the same tile refused', buildAt(state, 'campfire', tx + 2, ty) === 0);
}

// 5. Wolves: they chase, bite, and die to the axe; meat drops.
{
  const state = createWorld(createRandom(5));
  spawnWolfAt(state, state.player.x + 60, state.player.y);
  const wolf = state.wolves[0];
  const hpBefore = state.player.health;
  steps(state, 240);
  check('wolf closes in and bites', state.player.health < hpBefore);
  // Axe it three times (10 damage each, 30 hp).
  for (let i = 0; i < 3; i += 1) {
    teleport(state, wolf.x - 40, wolf.y);
    stepWorld(state, STEP, { ...IDLE, action: { x: wolf.x, y: wolf.y } });
    steps(state, 30);
  }
  check('wolf dies and drops meat', state.wolves.length === 0 && state.inventory.meat === 1);
  check('wolf kill counted', state.wolvesDown === 1);
}

// 6. Hunger: it drains, berries refill it, starving hurts.
{
  const state = createWorld(createRandom(6));
  const h0 = state.player.hunger;
  steps(state, 600);
  check('hunger drains over time', state.player.hunger < h0);
  grant(state, { berries: 2 });
  const fed = state.player.hunger;
  stepWorld(state, STEP, { ...IDLE, eat: true });
  check('eating berries restores hunger', state.player.hunger > fed);
  state.player.hunger = 0;
  const hp0 = state.player.health;
  steps(state, 120);
  check('starving drains health', state.player.health < hp0);
}

// 7. Night spawns wolves; dawn sends them home.
{
  const state = createWorld(createRandom(8));
  setCycleTime(state, 167);
  steps(state, 60);
  check('wolves spawn at night', state.wolves.length >= 2);
  setCycleTime(state, CYCLE_TOTAL - 0.5);
  steps(state, 120);
  check('wolves leave at dawn', state.wolves.length === 0);
}

// 8. Movement: the player cannot walk into the sea.
{
  const state = createWorld(createRandom(9));
  // Find a water tile and push the player at it from dry land.
  let water = null;
  outer: for (let ty = 0; ty < 36; ty += 1) {
    for (let tx = 0; tx < 64; tx += 1) {
      if (state.terrain[ty * 64 + tx] === 0) {
        water = { tx, ty };
        break outer;
      }
    }
  }
  teleport(state, water.tx * TILE + TILE / 2, water.ty * TILE + TILE + 30);
  const y0 = state.player.y;
  steps(state, 60, { mx: 0, my: -1, sprint: false, action: null, eat: false });
  check('water blocks movement', state.player.y > water.ty * TILE + TILE - PLAYER.radius - 1 && state.player.y <= y0);
}

// 9. Determinism of a scripted playthrough.
{
  function playthrough() {
    const state = createWorld(createRandom(11));
    teleport(state, state.player.x + 100, state.player.y);
    steps(state, 600, { mx: 1, my: 0, sprint: true, action: null, eat: false });
    grant(state, { wood: 9, stone: 3 });
    buildAt(state, 'campfire', Math.floor(state.player.x / TILE) + 1, Math.floor(state.player.y / TILE));
    steps(state, 600);
    return JSON.stringify({
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      hp: Math.round(state.player.health),
      hunger: Math.round(state.player.hunger * 100) / 100,
      score: state.score,
      structures: state.structures.length,
    });
  }
  check('scripted playthrough is deterministic', playthrough() === playthrough());
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
