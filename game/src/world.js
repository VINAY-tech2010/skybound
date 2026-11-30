// The block grid for SKYBOUND: a deliberately designed floating island above an endless void, with
// side rock formations, crystal veins, an ancient beacon pedestal, and gravity-safe ledges. There is
// genuine empty void beneath the terrain — no ground mass fills the bottom of the map. The player
// starts on the island and must read the terrain, mine crystals, and reach the beacon. Falling off
// the island into the void respawns the player at the start ledge.
import { AIR, ANCIENT, BEACON, CLOUD_GLASS, CRYSTAL, MOSS, SKY_STONE, VOID, WORLD } from './config.js';
import { createRandom } from './random.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, crystals: [], beaconX: 0, beaconY: 0, startX: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : VOID);
  const set = (x, y, id) => { if (inside(x, y)) cells[index(x, y)] = id; };
  const solid = (x, y) => BLOCKS_STATIC[get(x, y)];

  // Crystal-bearing and beacon blocks are solid for collision even though they are not placeable.
  const BLOCKS_STATIC = [
    false, // Air
    true,  // Sky Stone
    true,  // Moss
    true,  // Ancient
    true,  // Crystal
    true,  // Cloud Glass
    false, // Void
    true,  // Beacon
  ];

  function fillRect(x0, y0, x1, y1, id) {
    for (let y = y0; y <= y1; y += 1)
      for (let x = x0; x <= x1; x += 1)
        set(x, y, id);
  }

  function generate() {
    cells.fill(AIR);
    state.crystals = [];

    const midX = Math.floor(w / 2);
    const islandTop = 12;          // the crest of the main island (low y = high on screen)
    const islandBase = islandTop + 5; // the underside of the main island mass

    // A gently rolling top surface for the main island.
    const crest = [];
    for (let x = 0; x < w; x += 1) {
      const roll = Math.sin((x - midX) * 0.32) * 1.8;
      const noise = (random() - 0.5) * 1.2;
      const top = Math.round(islandTop + roll + noise);
      crest.push(top);
    }

    // Build the island body only down to islandBase, then stop. Below that is genuine void.
    for (let x = 0; x < w; x += 1) {
      const tc = crest[x];
      // Top moss cap.
      set(x, tc, MOSS);
      // Sky stone body beneath, tapered: a few columns go deeper to suggest pillars.
      const pillarDepth = (Math.sin(x * 0.9) > 0.6) ? 4 : 2;
      for (let y = tc + 1; y <= tc + pillarDepth && y <= islandBase; y += 1) {
        set(x, y, SKY_STONE);
      }
      // Ancient trim at selected crest points.
      if ((x + 3) % 7 === 0 && tc < h - 2) set(x, tc, ANCIENT);
    }

    // Undercut the outer edges of the island so it reads as floating, not a box.
    for (let x = 0; x < w; x += 1) {
      const tc = crest[x];
      if (tc > 6 && x < 8 || tc > 6 && x > w - 9) {
        // Hollow out the underside on the coasts.
        for (let y = tc + 2; y <= tc + 4; y += 1) set(x, y, AIR);
      }
    }

    // A small central plateau where the player starts, raised above the surrounding crest.
    const plateauX0 = midX - 4;
    const plateauX1 = midX + 4;
    const plateauTop = islandTop - 2;
    for (let x = plateauX0; x <= plateauX1; x += 1) {
      set(x, plateauTop, MOSS);
      set(x, plateauTop + 1, SKY_STONE);
      set(x, plateauTop + 2, SKY_STONE);
    }
    // A moss rim around the plateau edge.
    set(plateauX0 - 1, plateauTop + 1, MOSS);
    set(plateauX1 + 1, plateauTop + 1, MOSS);

    // Side formations: small floating rocks, each a tapered mass that does NOT fill to the bottom.
    const formations = [
      { x0: 1, x1: 5, top: 17 },
      { x0: w - 6, x1: w - 2, top: 16 },
      { x0: 9, x1: 13, top: 9 },
      { x0: w - 14, x1: w - 10, top: 10 },
    ];

    for (const f of formations) {
      const top = f.top;
      // A short tapered pillar, not a full column.
      const depth = (f.x0 < 8) ? 3 : 4;
      for (let x = f.x0; x <= f.x1; x += 1) {
        set(x, top, MOSS);
        for (let y = top + 1; y <= top + depth; y += 1) set(x, y, SKY_STONE);
      }
      // A cloud-glass platform bridging toward the main island, with a deliberate gap.
      const bridgeTo = f.x0 < midX ? f.x1 + 1 : f.x0 - 1;
      const bridgeFrom = f.x0 < midX ? midX - 6 : midX + 6;
      const step = bridgeFrom > bridgeTo ? 1 : -1;
      for (let x = bridgeTo; x !== bridgeFrom + step; x += step) {
        if (x >= 0 && x < w) set(x, top + 1, CLOUD_GLASS);
      }
    }

    // A higher side formation rewarding exploration, also tapered.
    const highX0 = midX - 17;
    const highX1 = midX - 12;
    const highTop = 8;
    for (let x = highX0; x <= highX1; x += 1) {
      set(x, highTop, MOSS);
      set(x, highTop + 1, ANCIENT);
      set(x, highTop + 2, SKY_STONE);
      set(x, highTop + 3, SKY_STONE);
    }
    // Cloud-glass access ledges around the high formation.
    set(highX0 - 1, highTop + 1, CLOUD_GLASS);
    set(highX1 + 1, highTop + 1, CLOUD_GLASS);
    set(highX0, highTop - 1, CLOUD_GLASS);
    set(highX1, highTop - 1, CLOUD_GLASS);

    // Crystal deposits: embedded in the island so the player must break stone to reach them, plus
    // a couple on the high formation for the bold route. Each is a single collectible block.
    const crystalPositions = [
      [midX - 10, crest[midX - 10] + 1],
      [midX - 4, crest[midX - 4] + 2],
      [midX + 1, crest[midX + 1] + 1],
      [midX + 7, crest[midX + 7] + 2],
      [midX + 13, crest[midX + 13] + 1],
      [highX0 + 2, highTop + 2],
      [highX1 - 1, highTop + 3],
    ];

    for (const [cx, cy] of crystalPositions) {
      if (cy >= 0 && cy < h) {
        set(cx, cy, CRYSTAL);
        state.crystals.push([cx, cy]);
      }
    }

    // The ancient beacon: a pedestal on the far right side of the island, reachable after traversing
    // cloud-glass bridges and climbing. The beacon sits clearly above the pedestal so it is visible.
    const beaconX = midX + 19;
    const beaconBase = islandTop - 1;
    // Ancient stone pedestal.
    for (let x = beaconX - 2; x <= beaconX + 2; x += 1) {
      set(x, beaconBase, ANCIENT);
      set(x, beaconBase + 1, ANCIENT);
    }
    // Cloud-glass climb: a stair of glass up to the beacon.
    set(beaconX - 1, beaconBase - 1, CLOUD_GLASS);
    set(beaconX, beaconBase - 1, CLOUD_GLASS);
    set(beaconX + 1, beaconBase - 1, CLOUD_GLASS);
    set(beaconX, beaconBase - 2, CLOUD_GLASS);
    set(beaconX, beaconBase - 3, BEACON);
    state.beaconX = beaconX;
    state.beaconY = beaconBase - 3;

    // A small moss ledge near the beacon so the player can approach from below during an upward shift.
    set(beaconX - 1, beaconBase + 2, MOSS);
    set(beaconX, beaconBase + 2, MOSS);
    set(beaconX + 1, beaconBase + 2, MOSS);

    state.startX = midX;
  }

  /** Dig the cell; returns the block that was there, or AIR when nothing could be dug. Crystals and
   * the beacon are indestructible by the player so the objective remains intact. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === VOID || id === BEACON || id === CRYSTAL || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken or would bury the beacon. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    if (id === BEACON || id === CRYSTAL) return false;
    set(x, y, id);
    return true;
  }

  /** The highest solid cell at column x (used for spawn and camera bounds). */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  /** The lowest solid cell at column x, so the player can land on the underside during an upward shift. */
  function bottomAt(x) {
    for (let y = h - 1; y >= 0; y -= 1) if (solid(x, y)) return y;
    return 0;
  }

  generate();
  return { state, get, set, solid, dig, place, topAt, bottomAt, generate, width: w, height: h };
}

// Re-export a tiny helper so game.js can read the indestructible set without importing config redundantly.
export const INDESTRUCTIBLE = new Set([BEACON, CRYSTAL, VOID]);
