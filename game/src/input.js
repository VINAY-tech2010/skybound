// Keyboard and mouse. Held keys walk and jump; the mouse aims at a cell; left click digs and right
// click places; 1 to 4 pick the block. One-shot presses (start, pause, restart, flip gravity) are
// queued as bit flags and taken once by the loop so a held key never repeats an uncontrolled action.
//
// Control separation:
//   Jump         - held keys W/Up/Space  (used every frame while held).
//   Gravity flip - one-shot Space (on ground) or Enter; never repeated while held.
//   Confirm      - one-shot Space/Enter/click for menu yes.
//   Pause        - one-shot P or Escape.
//   Mining       - left mouse button (click).
//   Placement    - right mouse button (click).
//   Hotbar slot  - keys 1 to 4 (one-shot).
//   Restart      - handled by the loop from ACTION_CONFIRM on title/won/lost screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLIP_GRAVITY = 4;   // one-shot: flips gravity safely once.

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let slot = -1;
  let jumpConsumed = false;            // tracks whether the current frame already used a jump press.

  window.addEventListener('keydown', (event) => {
    // One-shot confirmation: start, pause-menu yes, won/lost restart.
    if (['Space', 'Enter'].includes(event.code) && !event.repeat) {
      actions |= ACTION_CONFIRM;
    }
    // One-shot pause.
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) {
      actions |= ACTION_PAUSE;
    }
    // One-shot gravity flip: Space (when on the ground, decided by the loop) or Enter.
    if (event.code === 'Space' && !event.repeat) {
      actions |= ACTION_FLIP_GRAVITY;
    }
    if (event.code === 'Enter' && !event.repeat) {
      actions |= ACTION_FLIP_GRAVITY;
    }
    // Hotbar: keys 1 to 4 pick a slot (one-shot).
    if (/^Digit[1-4]$/.test(event.code)) {
      slot = Number(event.code.slice(5)) - 1;
    }
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    // A mouse click also confirms menus.
    actions |= ACTION_CONFIRM;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** Held jump keys: true while W/Up/Space are held. The loop decides whether the jump actually
     * fires (only when grounded). Space held for walking does not re-trigger gravity flips because
     * those are one-shot via keydown. */
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    /** One-shot gravity toggle. The loop checks onGround before applying it so the player cannot
     * flip gravity in mid-air and immediately fall through the world. */
    flipGravity() {
      return (actions & ACTION_FLIP_GRAVITY) !== 0;
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeClicks() {
      const clicks = { dig: mouse.dig, place: mouse.place };
      mouse.dig = false;
      mouse.place = false;
      return clicks;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
