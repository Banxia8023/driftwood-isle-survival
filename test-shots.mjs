// Driftwood Isle — screenshot-scene smoke test (Node, no browser): every
// staged scene must build without throwing and leave a sane state behind.
// Run with: node test-shots.mjs
import { createRandom } from './game/src/random.js';
import { createWorld } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';

let failed = 0;
for (const name of ['day', 'gather', 'night', 'base', 'bogus']) {
  const state = createWorld(createRandom(1));
  const scene = stageShot(name, state);
  const ok =
    scene.screen === 'play' &&
    state.resources.length > 0 &&
    state.player.health > 0;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name} -> ${scene.screen} | inv: ${JSON.stringify(state.inventory)} | structures: ${state.structures.map((s) => s.kind).join(',') || 'none'} | wolves: ${state.wolves.length} | cycle: ${state.cycleTime.toFixed(1)} | score: ${state.score} | resources: ${state.resources.length}`,
  );
  if (!ok) failed += 1;
}
if (failed > 0) {
  console.log(`${failed} scenes failed`);
  process.exit(1);
}
console.log('all scenes staged without throwing');
