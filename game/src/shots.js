// The screenshot scenes behind ?shot=start|play|end. Each one starts a fresh world from the seed
// and runs the real SKYBOUND rules forward (walk, mine, flip gravity) so the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Hold the controls for `seconds` of play. */
function play(game, seconds, controls) {
  for (let t = 0; t < seconds; t += STEP) {
    game.step(STEP, controls);
  }
}

/** Walk toward the given column, moving and jumping. */
function walkToColumn(game, targetCol, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    const b = game.player.body;
    const col = Math.floor(b.x + 0.4);
    if (col === targetCol) break;
    const dir = targetCol > col ? 1 : -1;
    play(game, STEP * 2, { move: dir, jump: true });
  }
}

/** Dig down at the player's feet until we reach `targetRow`, then stop. */
function digDownTo(game, targetRow, maxDigs) {
  let digs = 0;
  while (digs < maxDigs) {
    const b = game.player.body;
    const col = Math.floor(b.x + 0.4);
    const row = Math.floor(b.y + 1.6);
    if (row >= targetRow) break;
    game.digAt(col, row);
    game.digAt(col - 1, row);
    play(game, STEP * 3, {});
    digs++;
  }
}

/** Collect the crystal at the given cell by digging it. */
function collectCrystalAt(game, cx, cy) {
  // Try the exact cell and neighbors.
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      game.digAt(cx + dx, cy + dy);
    }
  }
  play(game, STEP * 5, {});
}

/** Flip gravity by setting the flag. */
function flipGravity(game) {
  if (game.run.gravityTimer < 17.5) {
    game.run.gravityTimer = 18;
    play(game, STEP * 15, {});
  }
}

/** Place a block at the given cell. */
function placeBlock(game, cx, cy, slot) {
  game.run.slot = slot;
  game.placeAt(cx, cy);
  play(game, STEP * 2, {});
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start), returning the best time
 * the screen shows.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'end') {
    game.run.mode = MODE_TITLE;
    return 0;
  }

  game.run.mode = MODE_PLAY;

  // Scene: start-playing
  // 1. Walk right to the first crystal column.
  const crystals = game.world.state.crystals;
  if (crystals.length > 0) {
    const [firstCx, firstCy] = crystals[0];
    walkToColumn(game, firstCx, 400);
    digDownTo(game, firstCy, 80);
    walkToColumn(game, firstCx, 200);
    collectCrystalAt(game, firstCx, firstCy);
  }

  // 2. Flip gravity to show the mechanic.
  if (game.run.gravity === 0) {
    flipGravity(game);
  }

  // 3. Place a couple of blocks to show building.
  const b = game.player.body;
  const px = Math.floor(b.x + 0.4);
  const py = Math.floor(b.y) + 1;
  placeBlock(game, px, py, 0);
  placeBlock(game, px, py + 1, 0);

  // Advance time to a realistic in-game value.
  game.run.time = 187;
  game.run.message = `Crystal ${game.run.crystals} of 7`;

  if (name === 'end') {
    // Scene: end - beacon lit
    game.run.crystals = 7;
    game.run.message = 'Ready to activate the beacon (7 of 7)';
    const beaconX = game.world.state.beaconX;
    walkToColumn(game, beaconX, 400);
    play(game, STEP * 10, {});
    game.run.mode = MODE_WON;
    game.run.time = 342;
  }

  return 0;
}
