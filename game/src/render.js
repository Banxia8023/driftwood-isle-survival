// Driftwood Isle — the renderer: paints the island, its creatures and the
// HUD on a 2D canvas, plus the title, pause and game-over screens. Every
// animated thing reads state.animTime, so a fixed number of steps always
// paints the same frame.

import {
  BUILD,
  CAMPFIRE,
  FIELD,
  FONT,
  HOTBAR,
  PALETTE,
  PLAYER,
  TERRAIN,
  TILE,
  WORLD,
} from './config.js';
import { darknessAt, phaseAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic 0..1 hash of integer coords (grass tufts, fireflies). */
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * dpr);
    canvas.height = Math.round(FIELD.height * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function view(state) {
    const worldW = WORLD.cols * TILE;
    const worldH = WORLD.rows * TILE;
    const camX = clamp(state.player.x - FIELD.width / 2, 0, worldW - FIELD.width);
    const camY = clamp(state.player.y - FIELD.height / 2, 0, worldH - FIELD.height);
    const scale = canvas.width / FIELD.width;
    return { camX, camY, scale };
  }

  function toScreen(v, wx, wy) {
    return { x: (wx - v.camX) * v.scale, y: (wy - v.camY) * v.scale };
  }

  function drawTerrain(state, v) {
    const x0 = Math.max(0, Math.floor(v.camX / TILE));
    const x1 = Math.min(WORLD.cols - 1, Math.ceil((v.camX + FIELD.width) / TILE));
    const y0 = Math.max(0, Math.floor(v.camY / TILE));
    const y1 = Math.min(WORLD.rows - 1, Math.ceil((v.camY + FIELD.height) / TILE));
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const t = state.terrain[ty * WORLD.cols + tx];
        const px = tx * TILE - v.camX;
        const py = ty * TILE - v.camY;
        const h = hash2(tx, ty);
        if (t === TERRAIN.WATER) {
          ctx.fillStyle = h > 0.5 ? PALETTE.water : PALETTE.waterDeep;
          ctx.fillRect(px, py, TILE + 1, TILE + 1);
          // Slow shimmer: a wave line that drifts with animTime.
          const wob = Math.sin(state.animTime * 0.9 + (tx + ty) * 1.3) * 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.10)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 12 + wob);
          ctx.quadraticCurveTo(px + TILE / 2, py + 8 + wob, px + TILE - 6, py + 12 + wob);
          ctx.stroke();
        } else if (t === TERRAIN.SAND) {
          ctx.fillStyle = h > 0.5 ? PALETTE.sand : PALETTE.sandDark;
          ctx.fillRect(px, py, TILE + 1, TILE + 1);
        } else {
          ctx.fillStyle = t === TERRAIN.FOREST ? PALETTE.forest : h > 0.6 ? PALETTE.grassLight : h > 0.25 ? PALETTE.grass : PALETTE.grassDark;
          ctx.fillRect(px, py, TILE + 1, TILE + 1);
          // Grass tufts, placed by hash so they never move.
          if (t !== TERRAIN.FOREST && h > 0.35) {
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.lineWidth = 1.5;
            const gx = px + 8 + h * 24;
            const gy = py + 10 + hash2(tx * 3, ty * 7) * 20;
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx - 3, gy - 7);
            ctx.moveTo(gx + 3, gy);
            ctx.lineTo(gx + 5, gy - 8);
            ctx.stroke();
          }
        }
      }
    }
  }

  function drawTree(state, v, r) {
    const p = toScreen(v, r.x, r.y);
    const s = 1 + (r.seed - 0.5) * 0.16;
    const shakeX = r.shake > 0 ? Math.sin(state.animTime * 40) * 3 * r.shake : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(p.x - 3 * s + shakeX, p.y - 6 * s, 6 * s, 20 * s);
    ctx.fillStyle = PALETTE.treeCanopyDark;
    ctx.beginPath();
    ctx.arc(p.x - 8 * s + shakeX, p.y - 8 * s, 11 * s, 0, Math.PI * 2);
    ctx.arc(p.x + 9 * s + shakeX, p.y - 6 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeCanopy;
    ctx.beginPath();
    ctx.arc(p.x + shakeX, p.y - 16 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeCanopyLight;
    ctx.beginPath();
    ctx.arc(p.x - 4 * s + shakeX, p.y - 20 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    if (r.hp < r.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 12, p.y - 34, 24, 4);
      ctx.fillStyle = '#ffd54a';
      ctx.fillRect(p.x - 12, p.y - 34, 24 * (r.hp / r.maxHp), 4);
    }
  }

  function drawRock(state, v, r) {
    const p = toScreen(v, r.x, r.y);
    const s = 1 + (r.seed - 0.5) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10 * s, 15 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(p.x - 14 * s, p.y + 8 * s);
    ctx.lineTo(p.x - 10 * s, p.y - 10 * s);
    ctx.lineTo(p.x + 2 * s, p.y - 14 * s);
    ctx.lineTo(p.x + 13 * s, p.y - 4 * s);
    ctx.lineTo(p.x + 11 * s, p.y + 9 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(p.x - 9 * s, p.y - 8 * s);
    ctx.lineTo(p.x + 2 * s, p.y - 13 * s);
    ctx.lineTo(p.x + 10 * s, p.y - 5 * s);
    ctx.lineTo(p.x + 2 * s, p.y + 2 * s);
    ctx.closePath();
    ctx.fill();
    if (r.hp < r.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 12, p.y - 22, 24, 4);
      ctx.fillStyle = '#ffd54a';
      ctx.fillRect(p.x - 12, p.y - 22, 24 * (r.hp / r.maxHp), 4);
    }
  }

  function drawBush(state, v, r) {
    const p = toScreen(v, r.x, r.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(p.x - 7, p.y - 2, 9, 0, Math.PI * 2);
    ctx.arc(p.x + 7, p.y - 3, 9, 0, Math.PI * 2);
    ctx.arc(p.x, p.y - 9, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < 5; i += 1) {
      const a = hash2(Math.floor(r.seed * 1000) + i, 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 8, p.y - 4 + Math.sin(a) * 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFiber(state, v, r) {
    const p = toScreen(v, r.x, r.y);
    ctx.strokeStyle = PALETTE.fiber;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      const lean = (hash2(Math.floor(r.seed * 1000) + i, 3) - 0.5) * 10;
      ctx.beginPath();
      ctx.moveTo(p.x + i * 4, p.y + 8);
      ctx.quadraticCurveTo(p.x + i * 4 + lean, p.y - 4, p.x + i * 4 + lean * 1.6, p.y - 12);
      ctx.stroke();
    }
  }

  function flameHeight(t, seed) {
    return 10 + Math.sin(t * 9 + seed * 20) * 3 + Math.sin(t * 23 + seed * 40) * 1.5;
  }

  function drawCampfire(state, v, s) {
    const p = toScreen(v, s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 15, p.y + Math.sin(a) * 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + 6);
    ctx.lineTo(p.x + 10, p.y - 2);
    ctx.moveTo(p.x + 10, p.y + 6);
    ctx.lineTo(p.x - 10, p.y - 2);
    ctx.stroke();
    const fh = flameHeight(state.animTime, s.seed);
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y + 4);
    ctx.quadraticCurveTo(p.x - 9, p.y - fh, p.x, p.y - fh - 6);
    ctx.quadraticCurveTo(p.x + 9, p.y - fh, p.x + 8, p.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y + 4);
    ctx.quadraticCurveTo(p.x - 5, p.y - fh * 0.7, p.x, p.y - fh * 0.7 - 4);
    ctx.quadraticCurveTo(p.x + 5, p.y - fh * 0.7, p.x + 5, p.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWall(state, v, s) {
    const p = toScreen(v, s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(p.x - 18, p.y + 8, 36, 6);
    ctx.fillStyle = PALETTE.wallDark;
    ctx.fillRect(p.x - 19, p.y - 12, 38, 20);
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(p.x - 19, p.y - 14, 38, 6);
    ctx.fillRect(p.x - 19, p.y - 4, 38, 6);
    ctx.fillRect(p.x - 19, p.y + 6, 38, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(p.x - 19, p.y - 14, 38, 2);
  }

  function drawWorkbench(state, v, s) {
    const p = toScreen(v, s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(p.x - 14, p.y - 2, 4, 14);
    ctx.fillRect(p.x + 10, p.y - 2, 4, 14);
    ctx.fillStyle = PALETTE.bench;
    ctx.fillRect(p.x - 17, p.y - 8, 34, 8);
    ctx.fillStyle = '#a8845c';
    ctx.fillRect(p.x - 17, p.y - 8, 34, 2);
    ctx.fillStyle = PALETTE.rock;
    ctx.fillRect(p.x - 6, p.y - 14, 7, 6);
    ctx.fillStyle = '#c9b458';
    ctx.fillRect(p.x + 4, p.y - 13, 8, 3);
  }

  function drawTorch(state, v, s) {
    const p = toScreen(v, s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 10);
    ctx.lineTo(p.x, p.y - 8);
    ctx.stroke();
    const fh = flameHeight(state.animTime, s.seed + 0.5);
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10 - fh * 0.3, 5 + fh * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWolf(state, v, w) {
    const p = toScreen(v, w.x, w.y);
    const bob = w.moving ? Math.sin(state.animTime * 12 + w.seed * 30) * 1.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const facing = state.player.x >= w.x ? 1 : -1;
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.ellipse(p.x - facing * 12, p.y - 2 + bob, 10, 6, facing * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + bob, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x + facing * 13, p.y - 6 + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x + facing * 9, p.y - 11 + bob);
    ctx.lineTo(p.x + facing * 12, p.y - 17 + bob);
    ctx.lineTo(p.x + facing * 15, p.y - 11 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(p.x + facing * 15, p.y - 7 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < 30) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 12, p.y - 22, 24, 4);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(p.x - 12, p.y - 22, 24 * (w.hp / 30), 4);
    }
  }

  function drawPlayer(state, v) {
    const p = toScreen(v, state.player.x, state.player.y);
    const pl = state.player;
    const walk = pl.moving ? Math.sin(state.animTime * 11) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const blink = pl.hurt > 0 && Math.floor(state.animTime * 14) % 2 === 0;
    ctx.fillStyle = blink ? '#f2f0e6' : PALETTE.playerDark;
    ctx.fillRect(p.x - 7, p.y + 2 + walk * 0.4, 5, 9);
    ctx.fillRect(p.x + 2, p.y + 2 - walk * 0.4, 5, 9);
    ctx.fillStyle = blink ? '#f2f0e6' : PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(p.x + pl.dirX * 3, p.y - 8 + pl.dirY * 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d8a0';
    ctx.beginPath();
    ctx.arc(p.x + pl.dirX * 4, p.y - 7 + pl.dirY * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (pl.swing > 0) {
      const a0 = Math.atan2(pl.dirY, pl.dirX) - 1.1;
      const a1 = Math.atan2(pl.dirY, pl.dirX) + 1.1;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 2, 26, a0, a1);
      ctx.stroke();
    }
  }

  function drawParticles(state, v) {
    for (const pt of state.particles) {
      const p = toScreen(v, pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(p.x - pt.size / 2, p.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state, v) {
    ctx.textAlign = 'center';
    ctx.font = `bold ${14 * v.scale}px ${FONT}`;
    for (const f of state.floaters) {
      const p = toScreen(v, f.x, f.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.6));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawLighting(state, v) {
    const darkness = darknessAt(state.cycleTime);
    if (darkness <= 0) return;
    ctx.fillStyle = `rgba(8, 14, 34, ${0.72 * darkness})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    const lights = [];
    for (const s of state.structures) {
      const spec = BUILD[s.kind];
      if (spec && spec.light > 0) lights.push({ x: s.x, y: s.y, r: spec.light });
    }
    lights.push({ x: state.player.x, y: state.player.y, r: 90 });
    for (const light of lights) {
      const p = toScreen(v, light.x, light.y);
      const r = light.r * v.scale;
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r);
      g.addColorStop(0, `rgba(255, 176, 80, ${0.5 * darkness + 0.15})`);
      g.addColorStop(0.55, `rgba(255, 140, 50, ${0.22 * darkness + 0.06})`);
      g.addColorStop(1, 'rgba(255, 140, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Fireflies drift in the dark.
    for (let i = 0; i < 26; i += 1) {
      const fx = hash2(i, 11) * FIELD.width;
      const fy = hash2(i, 23) * FIELD.height;
      const drift = Math.sin(state.animTime * 0.7 + i * 2.1) * 14;
      const alpha = 0.25 + 0.55 * Math.max(0, Math.sin(state.animTime * 1.3 + i * 1.7));
      ctx.globalAlpha = alpha * darkness;
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc((fx + drift) * v.scale, fy * v.scale, 1.8 * v.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${11 * (canvas.width / FIELD.width)}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 5, y + h - 4);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawHud(state, v) {
    const s = canvas.width / FIELD.width;
    const pl = state.player;
    const phase = phaseAt(state.cycleTime);
    const darkness = darknessAt(state.cycleTime);

    // Top-left: day, phase and the cycle dial.
    panel(12 * s, 12 * s, 218 * s, 64 * s);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${19 * s}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${state.day} — ${phase}`, 24 * s, 36 * s);
    ctx.font = `${13 * s}px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Score ${state.score} · Best ${state.best}`, 24 * s, 58 * s);
    // Dial: a small sun/moon arc for the cycle.
    const dialX = 208 * s;
    const dialY = 40 * s;
    const dialR = 15 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(dialX, dialY, dialR, 0, Math.PI * 2);
    ctx.stroke();
    const ang = (state.cycleTime / CYCLE_TOTAL) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = darkness > 0.5 ? '#e8e4d0' : '#ffd54a';
    ctx.beginPath();
    ctx.arc(dialX + Math.cos(ang) * dialR, dialY + Math.sin(ang) * dialR, 5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Top-right: vitals.
    const bw = 210 * s;
    const bx = FIELD.width * s - bw - 12 * s;
    panel(bx, 12 * s, bw, 64 * s);
    bar(bx + 8 * s, 20 * s, bw - 16 * s, 13 * s, pl.health / PLAYER.maxHealth, PALETTE.health, `HP ${Math.ceil(pl.health)}`);
    bar(bx + 8 * s, 37 * s, bw - 16 * s, 13 * s, pl.hunger / PLAYER.maxHunger, PALETTE.hunger, `Food ${Math.ceil(pl.hunger)}`);
    bar(bx + 8 * s, 54 * s, bw - 16 * s, 13 * s, pl.stamina / PLAYER.maxStamina, PALETTE.stamina, `Energy ${Math.ceil(pl.stamina)}`);

    // Inventory strip under the day panel.
    const inv = state.inventory;
    panel(12 * s, 84 * s, 218 * s, 26 * s);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `${13 * s}px ${FONT}`;
    ctx.fillText(`Wood ${inv.wood} · Stone ${inv.stone} · Fiber ${inv.fiber} · Berries ${inv.berries} · Meat ${inv.meat}`, 22 * s, 102 * s);

    // Objective pill, top centre.
    const obj = state.objectiveText || '';
    if (obj) {
      ctx.font = `${14 * s}px ${FONT}`;
      const w = ctx.measureText(obj).width + 28 * s;
      panel((FIELD.width * s - w) / 2, 12 * s, w, 26 * s);
      ctx.fillStyle = '#ffe9b0';
      ctx.textAlign = 'center';
      ctx.fillText(obj, FIELD.width * s / 2, 30 * s);
      ctx.textAlign = 'left';
    }

    // Message toast.
    if (state.messageTime > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageTime);
      ctx.font = `bold ${14 * s}px ${FONT}`;
      const w = ctx.measureText(state.message).width + 28 * s;
      panel((FIELD.width * s - w) / 2, 46 * s, w, 26 * s);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width * s / 2, 64 * s);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // Hotbar along the bottom.
    const slot = 86 * s;
    const gap = 8 * s;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    let hx = (FIELD.width * s - total) / 2;
    const hy = FIELD.height * s - slot - 12 * s;
    HOTBAR.forEach((item, i) => {
      const selected = state.selected === item.id;
      ctx.fillStyle = selected ? 'rgba(255, 213, 74, 0.28)' : PALETTE.panel;
      ctx.fillRect(hx, hy, slot, slot);
      ctx.strokeStyle = selected ? '#ffd54a' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(hx + 0.5, hy + 0.5, slot - 1, slot - 1);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold ${13 * s}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(item.label, hx + slot / 2, hy + 22 * s);
      ctx.font = `${11 * s}px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      const count =
        item.id === 'berries'
          ? `${inv.berries}`
          : BUILD[item.id]
            ? Object.entries(BUILD[item.id].cost).map(([k, n]) => `${n} ${k}`).join(' + ')
            : item.hint;
      ctx.fillText(count, hx + slot / 2, hy + 40 * s);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `${11 * s}px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(item.key, hx + 6 * s, hy + 14 * s);
      hx += slot + gap;
    });
    ctx.textAlign = 'left';
  }

  function drawTitle(state, v) {
    ctx.fillStyle = 'rgba(6, 10, 20, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width / FIELD.width;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54a';
    ctx.font = `bold ${64 * s}px ${FONT}`;
    ctx.fillText('DRIFTWOOD ISLE', FIELD.width * s / 2, 190 * s);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `${21 * s}px ${FONT}`;
    ctx.fillText('Gather by day. Build by dusk. Survive the night.', FIELD.width * s / 2, 232 * s);
    ctx.font = `${16 * s}px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const lines = [
      'WASD / Arrows — move      Shift — sprint      Mouse — chop, mine, fight, build',
      '1–6 — choose tool      E — eat berries      P — pause',
      'Chop trees for wood, crack rocks for stone, pick berries to eat.',
      'Raise a campfire before dark: its light heals you and holds the wolves back.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width * s / 2, 292 * s + i * 28 * s));
    if (state.best > 0) {
      ctx.fillStyle = '#ffd54a';
      ctx.font = `bold ${16 * s}px ${FONT}`;
      ctx.fillText(`Best run: ${state.best} days`, FIELD.width * s / 2, 292 * s + 4 * 28 * s + 12 * s);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${20 * s}px ${FONT}`;
    const pulse = 0.65 + 0.35 * Math.sin(state.animTime * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press SPACE or click to begin', FIELD.width * s / 2, 480 * s);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawPaused(state, v) {
    ctx.fillStyle = 'rgba(6, 10, 20, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width / FIELD.width;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${44 * s}px ${FONT}`;
    ctx.fillText('Paused', FIELD.width * s / 2, 330 * s);
    ctx.font = `${18 * s}px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep playing', FIELD.width * s / 2, 368 * s);
    ctx.textAlign = 'left';
  }

  function drawOver(state, v) {
    ctx.fillStyle = 'rgba(10, 6, 8, 0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width / FIELD.width;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5534b';
    ctx.font = `bold ${52 * s}px ${FONT}`;
    ctx.fillText('YOU DID NOT SURVIVE', FIELD.width * s / 2, 250 * s);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `${21 * s}px ${FONT}`;
    ctx.fillText(state.overReason || '', FIELD.width * s / 2, 292 * s);
    ctx.font = `${19 * s}px ${FONT}`;
    ctx.fillText(
      `Survived ${Math.max(0, state.day - 1)} day${state.day - 1 === 1 ? '' : 's'} · Score ${state.score} · Wolves beaten ${state.wolvesDown} · Built ${state.structuresBuilt}`,
      FIELD.width * s / 2,
      336 * s,
    );
    if (state.best > 0) {
      ctx.fillStyle = '#ffd54a';
      ctx.fillText(`Best run: ${state.best} days`, FIELD.width * s / 2, 372 * s);
    }
    ctx.fillStyle = PALETTE.text;
    const pulse = 0.65 + 0.35 * Math.sin(state.animTime * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press SPACE to try again', FIELD.width * s / 2, 430 * s);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    const v = view(state);
    const s = v.scale;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    drawTerrain(state, v);
    for (const r of state.resources) {
      if (r.kind === 'tree') drawTree(state, v, r);
      else if (r.kind === 'rock') drawRock(state, v, r);
      else if (r.kind === 'bush') drawBush(state, v, r);
      else drawFiber(state, v, r);
    }
    for (const st of state.structures) {
      if (st.kind === 'campfire') drawCampfire(state, v, st);
      else if (st.kind === 'wall') drawWall(state, v, st);
      else if (st.kind === 'workbench') drawWorkbench(state, v, st);
      else drawTorch(state, v, st);
    }
    // Nearest gatherable in reach gets a soft ring, so the player sees it.
    if (screen === SCREEN_PLAY) {
      let near = null;
      let nearD = PLAYER.gatherRange;
      for (const r of state.resources) {
        const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
        if (d < nearD) {
          nearD = d;
          near = r;
        }
      }
      if (near) {
        const p = toScreen(v, near.x, near.y);
        ctx.strokeStyle = 'rgba(255, 213, 74, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (const w of state.wolves) drawWolf(state, v, w);
    drawPlayer(state, v);
    drawParticles(state, v);
    drawFloaters(state, v);
    drawLighting(state, v);

    // Vignette, always on, for depth.
    const vg = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.45,
      FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.85,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, v);
    if (screen === SCREEN_TITLE) drawTitle(state, v);
    else if (screen === SCREEN_PAUSED) drawPaused(state, v);
    else if (screen === SCREEN_OVER) drawOver(state, v);
  }

  return { draw, resize };
}
