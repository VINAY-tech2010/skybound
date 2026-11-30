// The explorer: a box that walks, jumps and falls through the block grid. Gravity can point down
// (normal) or up (inverted). Collision resolves the gravity-facing axis first so the player always
// settles on the face gravity is pulling toward, even during a shift. Falling off the island into the
// void respawns the player at the start ledge instead of ending the run.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1 };

  function spawn(x, spawnY) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = spawnY - PLAYER.height - 0.02;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
  }

  /** Accelerate the body along the vertical axis according to the current gravity.
   *   gravity === GRAVITY_DOWN  -> fall toward +y (down), cap the downward speed.
   *   gravity === GRAVITY_UP    -> fall toward -y (up),   cap the upward speed.
   * Jumping always accelerates opposite the current gravity. */
  function applyGravity(dt, gravity) {
    if (gravity === 1) {
      // Upward gravity: accelerate toward -y.
      body.vy = Math.max(body.vy - PLAYER.gravity * dt, -PLAYER.maxFall);
    } else {
      // Downward gravity: accelerate toward +y.
      body.vy = Math.min(body.vy + PLAYER.gravity * dt, PLAYER.maxFall);
    }
  }

  /** Horizontal movement with collision. Gravity-independent. */
  function tryMoveX(dt, move) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    const nx = body.x + body.vx * dt;
    if (!world.solid(Math.floor(nx + 0.01), Math.floor(body.y + 0.01)) &&
        !world.solid(Math.floor(nx + PLAYER.width - 0.01), Math.floor(body.y + 0.01)) &&
        !world.solid(Math.floor(nx + 0.01), Math.floor(body.y + PLAYER.height - 0.01)) &&
        !world.solid(Math.floor(nx + PLAYER.width - 0.01), Math.floor(body.y + PLAYER.height - 0.01))) {
      body.x = nx;
    } else {
      body.vx = 0;
    }
  }

  /** Vertical movement with collision. The gravity-facing direction is resolved first so the player
   * lands on the correct face immediately when gravity switches. */
  function tryMoveY(dt, gravity) {
    const ny = body.y + body.vy * dt;

    // Probe the gravity-facing side first.
    const probeY = gravity === 1 ? ny : ny;
    const facingSolid = world.solid(Math.floor(body.x + 0.01), Math.floor(probeY + 0.01)) ||
                        world.solid(Math.floor(body.x + PLAYER.width - 0.01), Math.floor(probeY + 0.01));

    if (!world.solid(Math.floor(body.x + 0.01), Math.floor(ny + 0.01)) &&
        !world.solid(Math.floor(body.x + PLAYER.width - 0.01), Math.floor(ny + 0.01)) &&
        !world.solid(Math.floor(body.x + 0.01), Math.floor(ny + PLAYER.height - 0.01)) &&
        !world.solid(Math.floor(body.x + PLAYER.width - 0.01), Math.floor(ny + PLAYER.height - 0.01))) {
      // No collision at all: move freely.
      body.y = ny;
      body.onGround = false;
      return;
    }

    // We would enter a solid cell. Determine which face we are against by probing the two sides.
    const fromBelow = !world.solid(Math.floor(body.x + 0.01), Math.floor(body.y - 0.02));
    const fromAbove = !world.solid(Math.floor(body.x + 0.01), Math.floor(body.y + PLAYER.height + 0.02));

    if (gravity === 1) {
      // Upward gravity: we are falling up. If we hit something from below (landing on a ceiling),
      // rest on the bottom face of that ceiling.
      if (fromBelow && body.vy < 0) {
        body.y = Math.floor(ny) + 0.001;
        body.vy = 0;
        body.onGround = true;
      } else {
        body.y = Math.floor(ny) + 0.001;
        body.vy = 0;
      }
    } else {
      // Downward gravity: we are falling down. Land on top of solid cells.
      if (body.vy > 0) {
        // Check if we're landing on a floor (solid cell at feet level)
        const feetCell = world.solid(Math.floor(body.x + 0.01), Math.floor(ny + PLAYER.height - 0.01)) ||
                         world.solid(Math.floor(body.x + PLAYER.width - 0.01), Math.floor(ny + PLAYER.height - 0.01));
        if (feetCell) {
          // Land on top of the floor
          const footCellY = Math.floor(ny + PLAYER.height - 0.01);
          body.y = footCellY - PLAYER.height + 0.001;
          body.vy = 0;
          body.onGround = true;
        } else {
          // Hit from below: clamp above the block
          body.y = Math.ceil(ny) - PLAYER.height + 0.001;
          body.vy = 0;
        }
      } else {
        body.y = Math.ceil(ny) - PLAYER.height + 0.001;
        body.vy = 0;
      }
    }

    // Safety: if we are still inside a solid cell, nudge out along the gravity axis.
    if (world.solid(Math.floor(body.x + 0.01), Math.floor(body.y + 0.01))) {
      if (gravity === 1) body.y += 0.03;
      else                body.y -= 0.03;
      body.vy = 0;
      body.onGround = false;
    }
  }

  /** One physics step. Returns true when the player should respawn (fell into the void). */
  function stepWithGravity(dt, move, jump, gravity) {
    applyGravity(dt, gravity);

    // Jump opposite the current gravity when grounded.
    if (jump && body.onGround) {
      if (gravity === 1) {
        body.vy = PLAYER.jump;  // jump upward (positive) when gravity is up
      } else {
        body.vy = -PLAYER.jump; // jump upward (negative) when gravity is down
      }
      body.onGround = false;
    }

    tryMoveX(dt, move);
    tryMoveY(dt, gravity);

    // Detect void: the player fell too far in the current gravity direction with no solid beneath/
    // above them. Use a wide probe so a single missing platform does not instantly kill the player.
    return inVoid(gravity);
  }

  /** Whether the player has fallen outside the playable region in the current gravity direction.
   *   Downward gravity: lost when nothing solid is under the feet for a wide band.
   *   Upward gravity:   lost when nothing solid is above the head for a wide band.
   * The wide band prevents open-sky false positives during normal exploration. */
  function inVoid(gravity) {
    if (gravity === 1) {
      // Upward gravity: the player is lost when their head is high up and there is no solid above.
      const headX = [Math.floor(body.x + 0.2), Math.floor(body.x + PLAYER.width - 0.7)];
      const headY = Math.floor(body.y - 0.4);
      if (headY < -1) return true;
      for (const cx of headX) {
        let found = false;
        for (let cy = headY; cy >= Math.max(0, headY - 6); cy -= 1) {
          if (world.solid(cx, cy)) { found = true; break; }
        }
        if (!found) return true;
      }
      return false;
    }
    // Downward gravity: the player is lost when their feet are low and there is no solid below.
    const footX = [Math.floor(body.x + 0.2), Math.floor(body.x + PLAYER.width - 0.7)];
    const footY = Math.floor(body.y + PLAYER.height - 0.2);
    if (footY >= world.height - 1) return true;
    for (const cx of footX) {
      let found = false;
      for (let cy = footY; cy < Math.min(world.height, footY + 6); cy += 1) {
        if (world.solid(cx, cy)) { found = true; break; }
      }
      if (!found) return true;
    }
    return false;
  }

  /** Whether a cell is within reach of the player's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the player's box (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, stepWithGravity, inVoid, reaches, overlaps };
}
