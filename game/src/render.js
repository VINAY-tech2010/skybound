// Drawing: the visible tiles with per-block colour ramps, the explorer, the aimed cell, the HUD
// (crystal count, gravity state, clock, carried blocks) and the title, pause, win and respawn screens
// over the world. Also draws the beacon glow and atmospheric fog when play is active.
import { AIR, BLOCKS, CRYSTALS, HOTBAR, PLAYER, SKY, TILE, VIEW, GRAVITY_DOWN, GRAVITY_UP, GRAVITY_WARN_LINE, GRAVITY_ACTIVE_LINE } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Parse a 4-stop colour ramp [c1, c2, c3, c4] (each 0..1) into a CSS colour for a block face.
 * The ramp is a cheap per-block tint so each block kind reads distinctly without textures. */
function rampColor(ramp) {
  if (!ramp) return '#888888';
  const [a, b, c, d] = ramp;
  const r = Math.round(a * 255);
  const g = Math.round(b * 255);
  const bl = Math.round(c * 255);
  // d is a lighting factor applied as a subtle brightness shift.
  const bright = Math.round((0.8 + d * 0.4) * 200);
  const rr = Math.min(255, r + Math.round((bright - 200) * 0.3));
  const gg = Math.min(255, g + Math.round((bright - 200) * 0.3));
  const bb2 = Math.min(255, bl + Math.round((bright - 200) * 0.3));
  return `rgb(${rr},${gg},${bb2})`;
}

function drawSkyBackground(g) {
  // Gradient sky from deep top to warm horizon.
  const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.55, SKY.mid);
  grad.addColorStop(0.85, SKY.horizon);
  grad.addColorStop(1, SKY.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  // Subtle atmospheric fog band near the horizon.
  g.fillStyle = SKY.fog;
  g.fillRect(0, VIEW.height * 0.78, VIEW.width, VIEW.height * 0.22);

  // A few faint drifting stars in the upper sky.
  g.fillStyle = SKY.voidStars;
  g.globalAlpha = 0.4;
  const starSeed = 12345;
  for (let i = 0; i < 30; i += 1) {
    const sx = ((i * 7919 + starSeed) % VIEW.width);
    const sy = ((i * 6271 + starSeed * 3) % (VIEW.height * 0.5));
    const sz = 1 + ((i * 13) % 3);
    g.fillRect(sx, sy, sz, sz);
  }
  g.globalAlpha = 1;
}

function drawTiles(g, game) {
  const { world, camera } = game;
  const x0 = Math.floor(camera.x / TILE);
  const y0 = Math.floor(camera.y / TILE);
  for (let y = y0; y <= y0 + VIEW.height / TILE + 1; y += 1) {
    for (let x = x0; x <= x0 + VIEW.width / TILE + 1; x += 1) {
      const id = world.get(x, y);
      if (id === AIR) continue;
      const sx = Math.round(x * TILE - camera.x);
      const sy = Math.round(y * TILE - camera.y);
      // Each block has its own colour ramp for a more crafted look.
      g.fillStyle = rampColor(BLOCKS[id].ramp);
      g.fillRect(sx, sy, TILE, TILE);
      // Subtle inner bevel so blocks read as cubes.
      g.strokeStyle = 'rgba(0,0,0,0.22)';
      g.lineWidth = 1;
      g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      // Top highlight for solid blocks.
      if (BLOCKS[id].solid) {
        g.strokeStyle = 'rgba(255,255,255,0.10)';
        g.beginPath();
        g.moveTo(sx + 1, sy + 1);
        g.lineTo(sx + TILE - 2, sy + 1);
        g.stroke();
      }
    }
  }
}

function drawPlayer(g, game) {
  const b = game.player.body;
  const px = b.x * TILE - game.camera.x;
  const py = b.y * TILE - game.camera.y;
  // Explorer jacket.
  g.fillStyle = '#f2d14b';
  g.fillRect(px, py, PLAYER.width * TILE, PLAYER.height * TILE);
  // Face / eye direction.
  g.fillStyle = '#1d1d1d';
  g.fillRect(px + (b.facing > 0 ? PLAYER.width * TILE - 8 : 4), py + 8, 4, 4);
  // Gravity cue: a small arrow above the player pointing in the current gravity direction.
  const arrowY = py - 6;
  g.fillStyle = game.run.gravity === GRAVITY_UP ? '#ffd24d' : '#6fb4ff';
  g.beginPath();
  if (game.run.gravity === GRAVITY_UP) {
    g.moveTo(px + PLAYER.width * TILE / 2, arrowY);
    g.lineTo(px + PLAYER.width * TILE / 2 - 5, arrowY + 5);
    g.lineTo(px + PLAYER.width * TILE / 2 + 5, arrowY + 5);
  } else {
    g.moveTo(px + PLAYER.width * TILE / 2, arrowY + 5);
    g.lineTo(px + PLAYER.width * TILE / 2 - 5, arrowY);
    g.lineTo(px + PLAYER.width * TILE / 2 + 5, arrowY);
  }
  g.closePath();
  g.fill();
}

function drawBeacon(g, game) {
  const { world, camera, run } = game;
  const bx = world.state.beaconX;
  const by = world.state.beaconY;
  if (!run.playerReachesBeacon) return;
  const sx = Math.round(bx * TILE - camera.x);
  const sy = Math.round(by * TILE - camera.y);
  // Beacon glow pulse.
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  g.fillStyle = `rgba(255,170,40,${pulse * 0.35})`;
  g.fillRect(sx - 4, sy - 4, TILE + 8, TILE + 8);
  g.fillStyle = `rgba(255,200,80,${pulse * 0.7})`;
  g.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
  // Ready indicator when enough crystals are gathered.
  if (run.crystals >= CRYSTALS) {
    g.strokeStyle = '#ffd24d';
    g.lineWidth = 3;
    g.strokeRect(sx - 2, sy - 2, TILE + 4, TILE + 4);
  }
}

function drawAim(g, game, mouse) {
  const cell = game.cellAt(mouse.x, mouse.y);
  if (!game.player.reaches(cell.x, cell.y)) return;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  g.strokeRect(cell.x * TILE - game.camera.x + 1, cell.y * TILE - game.camera.y + 1, TILE - 2, TILE - 2);
}

function drawHud(g, game) {
  const { run } = game;
  // Background panel for HUD.
  g.fillStyle = 'rgba(10,14,22,0.55)';
  g.fillRect(0, 0, VIEW.width, 86);
  g.fillRect(0, VIEW.height - 86, VIEW.width, 86);

  // Crystal count: the primary objective.
  g.fillStyle = '#ffffff';
  g.font = `bold 22px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(`Crystals ${run.crystals} / ${CRYSTALS}`, 20, 36);

  // Gravity state with warning colour.
  const gravName = run.gravity === GRAVITY_UP ? 'Up' : 'Down';
  g.font = `18px ${FONT}`;
  g.fillStyle = run.gravityWarn ? GRAVITY_WARN_LINE : (run.gravity === GRAVITY_UP ? '#ffd24d' : '#6fb4ff');
  g.fillText(`Gravity: ${gravName}`, 20, 60);

  // Time.
  g.fillStyle = '#ffffff';
  g.font = `16px ${FONT}`;
  g.fillText(`Time ${formatTime(run.time)}`, 240, 36);

  // Hotbar: carried blocks.
  HOTBAR.forEach((id, i) => {
    const x = VIEW.width / 2 - 96 + i * 64;
    const y = VIEW.height - 72;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x, y, 56, 56);
    g.fillStyle = rampColor(BLOCKS[id].ramp);
    g.fillRect(x + 12, y + 8, 32, 32);
    g.strokeStyle = i === run.slot ? '#ffffff' : '#555555';
    g.lineWidth = 3;
    g.strokeRect(x, y, 56, 56);
    g.fillStyle = '#ffffff';
    g.font = `14px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(String(run.carried[id]), x + 28, y + 54);
  });

  // Gravity warning countdown when active.
  if (run.gravityWarn) {
    const warnSeconds = 22 - run.gravityTimer;
    g.fillStyle = GRAVITY_WARN_LINE;
    g.font = `bold 16px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(`Gravity shift in ${warnSeconds.toFixed(1)}s`, VIEW.width / 2, 82);
  }

  // Message line.
  if (run.message) {
    g.textAlign = 'center';
    g.font = `bold 18px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(run.message, VIEW.width / 2, 110);
  }

  // Controls hint.
  g.font = `13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.textAlign = 'right';
  g.fillText('A/D move · W/Up jump · Space/Enter flip gravity · 1-4 block · Click mine/place · P pause', VIEW.width - 20, VIEW.height - 20);
}

/** Paint the whole frame for `game` in its mode, `best` the best time kept (0 for none). */
function draw(g, game, mouse, best) {
  drawSkyBackground(g);
  drawTiles(g, game);
  drawPlayer(g, game);
  if (game.run.mode === MODE_PLAY) {
    drawBeacon(g, game);
    drawAim(g, game, mouse);
    drawHud(g, game);
  } else if (game.run.mode === MODE_TITLE) {
    card(g, [
      ['SKYBOUND', 64, 230],
      ['The Last Floating World', 24, 275],
      ['Explore the floating islands, gather 7 sky crystals,', 18, 320],
      ['and light the ancient beacon before gravity shifts', 18, 342],
      ['A / D move · W / Up jump · Space / Enter flip gravity', 16, 390],
      ['1 to 4 pick a block · Left click mine · Right click place', 16, 412],
      ['P or Escape pause', 16, 434],
      ['Press Space or click to begin', 22, 478],
      [best > 0 ? `Best time ${formatTime(best)}` : '', 16, 512],
    ]);
  } else if (game.run.mode === MODE_PAUSED) {
    drawHud(g, game);
    card(g, [
      ['Paused', 48, 330],
      ['Press P, Escape or Space to resume', 20, 380],
    ]);
  } else if (game.run.mode === MODE_WON) {
    const run = game.run;
    card(g, [
      ['Beacon Lit', 56, 270],
      ['The sky crystals hold the world together.', 20, 315],
      [`Time ${formatTime(run.time)}`, 30, 360],
      [`${run.dug} blocks dug, ${run.placed} placed`, 18, 400],
      [best > 0 ? `Best ${formatTime(best)}` : '', 16, 428],
      ['Press Space to explore again', 20, 470],
    ]);
  } else if (game.run.mode === MODE_LOST) {
    const run = game.run;
    card(g, [
      ['Respawned', 48, 290],
      [run.message || 'Fell into the void', 20, 330],
      [`${run.crystals} of ${CRYSTALS} crystals in ${formatTime(run.time)}`, 18, 370],
      ['Press Space to try again', 20, 420],
    ]);
  }
}

function card(g, lines) {
  g.fillStyle = 'rgba(10,14,22,0.7)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  lines.forEach(([text, size, y]) => {
    g.font = `${size >= 40 ? 'bold ' : ''}${size}px ${FONT}`;
    g.fillText(text, VIEW.width / 2, y);
  });
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  return { draw: (game, mouse, best) => draw(g, game, mouse, best) };
}
