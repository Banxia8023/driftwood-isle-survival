// Driftwood Isle — keyboard and mouse input: movement keys, the hotbar,
// eating, pausing, and clicks translated into world coordinates.

import { HOTBAR } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let eatQueued = false;
  let selected = 'axe';

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const mapped = KEYMAP[event.code];
    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
      return;
    }
    if (event.code === 'KeyE') {
      eatQueued = true;
      return;
    }
    const slot = HOTBAR.find((item) => item.key === event.key);
    if (slot) selected = slot.id;
  }

  function onKeyUp(event) {
    const mapped = KEYMAP[event.code];
    if (mapped) keys.delete(mapped);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const viewX = ((event.clientX - rect.left) / rect.width) * 1280;
    const viewY = ((event.clientY - rect.top) / rect.height) * 720;
    const world = toWorld(viewX, viewY);
    click = { x: world.x, y: world.y };
    actions |= ACTION_CONFIRM;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      return { x, y, sprint: keys.has('sprint') };
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    takeEat() {
      const e = eatQueued;
      eatQueued = false;
      return e;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    get selected() {
      return selected;
    },
    set selected(value) {
      selected = value;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
