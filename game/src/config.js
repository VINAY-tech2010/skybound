// Every tuning number of SKYBOUND in one place: the floating world, the block vocabulary, the
// player's body and speed, and how far it reaches. Tiles are the unit of length; seconds the unit
// of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles. */
export const WORLD = { width: 72, height: 44 };

/** How many sky crystals the beacon requires before it will activate (the objective). */
export const CRYSTALS = 7;

/** The gravity cycle, in seconds. */
export const GRAVITY_CYCLE = 22;        // full cycle length
export const GRAVITY_WARN_AT = 4.5;     // seconds before the shift, the warning begins
export const GRAVITY_SHAKE_DURATION = 1.2; // seconds the transition shake and particles run

export const AIR = 0;
export const SKY_STONE = 1;
export const MOSS = 2;
export const ANCIENT = 3;
export const CRYSTAL = 4;
export const CLOUD_GLASS = 5;
export const VOID = 6;
export const BEACON = 7;

export const GRAVITY_DOWN = 0;
export const GRAVITY_UP = 1;

/** Each block kind: its name, its color ramp that the renderer tints per-face, whether it is solid,
 * whether it falls when nothing holds it, and whether the player can pick it up or place it. */
export const BLOCKS = [
  { name: 'Air',             ramp: null,                       solid: false, loose: false, carry: false },
  { name: 'Sky Stone',       ramp: [0.55, 0.62, 0.72, 0.30],  solid: true,  loose: false, carry: true },
  { name: 'Moss Stone',      ramp: [0.42, 0.60, 0.36, 0.52],  solid: true,  loose: false, carry: true },
  { name: 'Ancient Stone',   ramp: [0.52, 0.46, 0.58, 0.28],  solid: true,  loose: false, carry: true },
  { name: 'Sky Crystal',     ramp: [0.25, 0.82, 0.95, 1.00],  solid: true,  loose: false, carry: false },
  { name: 'Cloud Glass',     ramp: [0.82, 0.90, 0.98, 0.70],  solid: true,  loose: false, carry: true },
  { name: 'Void',            ramp: null,                       solid: false, loose: false, carry: false },
  { name: 'Sky Beacon',      ramp: [0.95, 0.70, 0.25, 1.00],  solid: true,  loose: false, carry: false },
];

/** The blocks the player can place, in hotbar order (keys 1 to 4). */
export const HOTBAR = [SKY_STONE, MOSS, ANCIENT, CLOUD_GLASS];

/** Player body and movement constants. maxFall caps the speed in the direction gravity pulls, on
 * both axes, so gravity inversion never sends the player into a runaway state. */
export const PLAYER = {
  width: 0.78,
  height: 1.7,
  speed: 6.2,
  jump: 11.8,
  gravity: 34,
  maxFall: 42,
  reach: 4.6,
};

export const BEST_KEY = 'skybound-best';

/** Colors used by the renderer for the atmospheric background and fog. */
export const SKY = {
  top: '#2a4a78',
  mid: '#6b7fa0',
  horizon: '#c8d2e6',
  fog: 'rgba(180,196,220,0.55)',
  void: '#1b2230',
  voidStars: '#9fb4d6',
};

export const GRAVITY_NAMES = {
  [GRAVITY_DOWN]: 'Gravity: Down',
  [GRAVITY_UP]:   'Gravity: Up',
};

export const GRAVITY_WARN_LINE = '#ff5a4d';
export const GRAVITY_ACTIVE_LINE = '#ffd24d';


