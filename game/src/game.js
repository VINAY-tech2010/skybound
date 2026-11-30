// The rules of a run: the floating world and the explorer, the blocks carried, the sky crystals
// collected, the clock, the gravity state and the beacon objective. One step advances the explorer's
// physics, the gravity cycle, the dig and the place the mouse asked for.
import { AIR, BLOCKS, CRYSTAL, CRYSTALS, HOTBAR, PLAYER, TILE, VIEW, GRAVITY_DOWN, GRAVITY_UP } from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const run = {
    mode: MODE_TITLE,
    time: 0,
    crystals: 0,
    slot: 0,
    gravity: GRAVITY_DOWN,
    gravityTimer: 0,
    carried: { [AIR]: 0 },
    dug: 0,
    placed: 0,
    message: '',
    gravityWarn: false,
  };
  // Give the player a small starting carry of each placeable block so they can build immediately.
  for (const id of HOTBAR) run.carried[id] = 6;
  const camera = { x: 0, y: 0 };

  function reset() {
    world.generate();
    const startX = world.state.startX;
    const startY = world.topAt(startX);
    player.spawn(startX, startY);
    run.gravity = GRAVITY_DOWN;
    run.gravityTimer = 0;
    run.crystals = 0;
    run.slot = 0;
    run.dug = 0;
    run.placed = 0;
    run.message = '';
    run.gravityWarn = false;
    for (const id of HOTBAR) run.carried[id] = 6;
    follow(1);
  }

  /** Ease the camera toward the explorer, kept inside the world. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  /** Collect a crystal when the player digs it or touches it. */
  function collectCrystal(cx, cy) {
    const id = world.get(cx, cy);
    if (id !== CRYSTAL) return false;
    // Remove the crystal from the world so it cannot be double-collected.
    world.set(cx, cy, AIR);
    run.crystals += 1;
    run.message = run.crystals === CRYSTALS ? 'All crystals gathered!' : `Crystal ${run.crystals} of ${CRYSTALS}`;
    // Remove it from the world state list too.
    const idx = world.state.crystals.findIndex(([x, y]) => x === cx && y === cy);
    if (idx !== -1) world.state.crystals.splice(idx, 1);
    // Check whether the beacon can now be activated.
    if (run.crystals >= CRYSTALS) {
      run.message = `Ready to activate the beacon (${run.crystals} of ${CRYSTALS})`;
    }
    return true;
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    // Check for crystal first (crystals are indestructible but collectible).
    if (world.get(cx, cy) === CRYSTAL) {
      collectCrystal(cx, cy);
      run.dug += 1;
      return true;
    }
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    if (id in run.carried) run.carried[id] += 1;
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (id === undefined || run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    return true;
  }

  /** Try to activate the beacon when the player reaches it and has enough crystals. */
  function tryBeacon() {
    const bx = world.state.beaconX;
    const by = world.state.beaconY;
    if (player.reaches(bx, by) && run.crystals >= CRYSTALS) {
      run.mode = MODE_WON;
      run.message = `Beacon lit — ${run.crystals} crystals used`;
      return true;
    }
    return false;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;

    // Advance the gravity cycle.
    run.gravityTimer += dt;
    const cycle = 22;
    const warnAt = 4.5;
    if (run.gravityTimer >= cycle) {
      run.gravityTimer -= cycle;
      // Flip gravity.
      run.gravity = run.gravity === GRAVITY_DOWN ? GRAVITY_UP : GRAVITY_DOWN;
      run.gravityWarn = false;
      run.message = `Gravity flipped to ${run.gravity === GRAVITY_UP ? 'Up' : 'Down'}`;
    } else if (run.gravityTimer >= cycle - warnAt) {
      run.gravityWarn = true;
    } else {
      run.gravityWarn = false;
    }

    // Gravity flip input (one-shot, only when grounded).
    if (controls.flipGravity && player.body.onGround) {
      run.gravity = run.gravity === GRAVITY_DOWN ? GRAVITY_UP : GRAVITY_DOWN;
      run.gravityTimer = 0;
      run.gravityWarn = false;
      run.message = `Gravity flipped to ${run.gravity === GRAVITY_UP ? 'Up' : 'Down'}`;
    }

    // Physics step. Returns true when the player fell into the void.
    const lostToVoid = player.stepWithGravity(dt, controls.move, controls.jump, run.gravity);
    if (lostToVoid) {
      // Respawn at the start ledge instead of ending the run.
      const startX = world.state.startX;
      const startY = world.topAt(startX);
      player.spawn(startX, startY);
      run.message = 'Fell into the void — respawned at the start';
    }

    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);

    // Check beacon activation.
    tryBeacon();

    follow(0.12);
  }

  reset();
  return { world, player, run, camera, reset, step, follow, cellAt, digAt, placeAt, blockName: (id) => BLOCKS[id].name };
}
