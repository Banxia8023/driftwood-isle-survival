// Driftwood Isle — the screenshot scenes behind ?shot=day|gather|night|base.
// Each one drives the real rules forward from a fresh world for a fixed
// number of steps — gathering, building and fighting with the same functions
// the player uses — so the frame is what real play looks like, and the same
// seed always gives the same frame.

import { CYCLE, PLAYER, STEP, TILE } from './config.js';
import {
  buildAt,
  chopNearest,
  grant,
  setCycleTime,
  spawnWolfAt,
  stepWorld,
  teleport,
} from './world.js';
import { SCREEN_PLAY } from './render.js';

const IDLE = { mx: 0, my: 0, sprint: false, action: null, eat: false };

function runSteps(state, count) {
  for (let i = 0; i < count; i += 1) stepWorld(state, STEP, IDLE);
}

function playerTile(state) {
  return {
    tx: Math.floor(state.player.x / TILE),
    ty: Math.floor(state.player.y / TILE),
  };
}

/** Try building at each offset from the player until one succeeds. */
function buildNear(state, kind, offsets) {
  const { tx, ty } = playerTile(state);
  for (const [dx, dy] of offsets) {
    if (buildAt(state, kind, tx + dx, ty + dy) !== 0) return true;
  }
  return false;
}

/** Walk the player next to the nearest resource of a kind, then chop it. */
function gatherNear(state, kind, hits) {
  let target = null;
  let best = Infinity;
  for (const r of state.resources) {
    if (r.kind !== kind) continue;
    const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
    if (d < best) {
      best = d;
      target = r;
    }
  }
  if (!target) return false;
  const dx = target.x - state.player.x;
  const dy = target.y - state.player.y;
  const d = Math.hypot(dx, dy) || 1;
  teleport(state, target.x - (dx / d) * 44, target.y - (dy / d) * 44);
  for (let i = 0; i < hits; i += 1) {
    chopNearest(state, kind);
    runSteps(state, 4);
  }
  return true;
}

function stageDay(state) {
  setCycleTime(state, 34);
  state.selected = 'axe';
  gatherNear(state, 'tree', 3);
  gatherNear(state, 'bush', 1);
  runSteps(state, 24);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageGather(state) {
  setCycleTime(state, 62);
  state.selected = 'axe';
  gatherNear(state, 'tree', 1);
  runSteps(state, 5);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageNight(state) {
  setCycleTime(state, 186);
  state.selected = 'axe';
  grant(state, { wood: 12, stone: 8, fiber: 4 });
  buildNear(state, 'campfire', [[2, 0], [1, 1], [2, 1], [1, -1], [0, 2]]);
  buildNear(state, 'wall', [[3, 1], [3, 0], [2, -1], [1, 2], [3, -1]]);
  buildNear(state, 'torch', [[-2, -1], [-1, 0], [0, -1], [-1, 1]]);
  // Step back from the fire so the player reads against the dark, facing the hunt.
  teleport(state, state.player.x - 150, state.player.y - 20);
  state.wolvesSpawnedTonight = true;
  const px = state.player.x;
  const py = state.player.y;
  spawnWolfAt(state, px - 290, py - 120);
  spawnWolfAt(state, px + 310, py + 60);
  spawnWolfAt(state, px - 120, py + 300);
  runSteps(state, 45);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageBase(state) {
  setCycleTime(state, 48);
  state.selected = 'axe';
  grant(state, { wood: 40, stone: 20, fiber: 10, berries: 6 });
  buildNear(state, 'campfire', [[2, 0], [2, 1], [1, 1], [2, -1]]);
  buildNear(state, 'workbench', [[-2, 0], [-2, -1], [-1, -1], [-2, 1]]);
  buildNear(state, 'wall', [[2, 2], [3, 2], [2, -2], [1, 2]]);
  buildNear(state, 'wall', [[-2, 2], [-3, 2], [-2, -2], [-1, 2]]);
  buildNear(state, 'torch', [[0, -2], [-1, -2], [1, -2], [0, 2]]);
  runSteps(state, 30);
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Set `state` to the named scene (day, gather, night or base; any other name
 * is day) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  if (name === 'gather') return stageGather(state);
  if (name === 'night') return stageNight(state);
  if (name === 'base') return stageBase(state);
  return stageDay(state);
}
