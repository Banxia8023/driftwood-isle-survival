// Driftwood Isle — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=day|gather|night|base (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, FIELD, STEP, TILE, WORLD } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CRAFT,
  EVENT_DAY,
  EVENT_EAT,
  EVENT_GATHER,
  EVENT_HIT,
  EVENT_OVER,
  EVENT_WOLF_DOWN,
  createWorld,
  objective,
  stepWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  state.best = readBest();
  state.objectiveText = objective(state);
  // Paint synchronously right here, then keep repainting on animation
  // frames: the canvas is only shown once the compositor presents a frame,
  // and a headless screenshot can arrive before any frame is due, so the
  // frame must be painted early and presented often. Every repaint draws
  // the same fixed state, so the pixels stay identical.
  renderer.draw(state, scene.screen, scene.best);
  window.__shotReady = true;
  function repaint() {
    renderer.draw(state, scene.screen, scene.best);
    requestAnimationFrame(repaint);
  }
  requestAnimationFrame(repaint);
}

function runGame() {
  const input = createInput(canvas, (viewX, viewY) => {
    const worldW = WORLD.cols * TILE;
    const worldH = WORLD.rows * TILE;
    const camX = Math.max(0, Math.min(worldW - FIELD.width, state.player.x - FIELD.width / 2));
    const camY = Math.max(0, Math.min(worldH - FIELD.height, state.player.y - FIELD.height / 2));
    return { x: viewX + camX, y: viewY + camY };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  state.best = best;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const keepBest = best;
    const fresh = createWorld(createRandom(seed));
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.best = keepBest;
    best = keepBest;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone, then build a campfire before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = Math.max(0, state.day - 1);
    if (days > best) {
      best = days;
      state.best = best;
      saveBest(best);
    }
    sfx.over();
    announce(`Game over. ${state.overReason}. Survived ${days} days. Score ${state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      sfx.click();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function playSounds(events) {
    if (events & EVENT_HIT) sfx.hurt();
    if (events & EVENT_GATHER) sfx.chop();
    if (events & EVENT_CRAFT) sfx.craft();
    if (events & EVENT_EAT) sfx.eat();
    if (events & EVENT_WOLF_DOWN) sfx.wolf();
    if (events & EVENT_DAY) sfx.day();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The island idles behind the title: only the animation clock runs, so
      // the water shimmers and the trees stand still — no hunger, no wolves.
      state.animTime += STEP;
      return;
    }
    const dir = input.direction();
    const click = input.takeClick();
    const eat = input.takeEat();
    state.selected = input.selected;
    const events = stepWorld(state, STEP, {
      mx: dir.x,
      my: dir.y,
      sprint: dir.sprint,
      action: click,
      eat,
    });
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`A wolf bit you! Health ${Math.ceil(state.player.health)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    state.objectiveText = objective(state);
    renderer.draw(state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Driftwood Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
