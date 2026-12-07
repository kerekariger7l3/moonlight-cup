// Keyboard and pointer input. Held keys give a steering vector; Space is a
// shot button — tap it to pass, hold it to charge a shot and let go to fire.
// A click passes towards the clicked spot. One-shot presses (start, restart,
// pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SHOOT = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

/** Seconds of holding Space for a full-power shot. */
const FULL_CHARGE_SECONDS = 0.9;
/** A release quicker than this counts as a pass, not a shot. */
const PASS_CHARGE = 0.2;

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let spaceDownAt = -1;
  let spaceHeldSeconds = 0;
  let pendingShot = null;
  let pendingPass = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        spaceDownAt = performance.now();
        spaceHeldSeconds = 0;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (SHOOT.has(event.code) && spaceDownAt >= 0) {
      const charge = Math.min(1, spaceHeldSeconds / FULL_CHARGE_SECONDS);
      pendingShot = charge < PASS_CHARGE ? { pass: true } : { power: charge };
      spaceDownAt = -1;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
    spaceDownAt = -1;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    pendingPass = { x: event.clientX, y: event.clientY };
  });

  return {
    /** The steering vector: -1..1 on each axis, normalised to length 1 at most. */
    vector() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** 0..1 while Space is held, so the shot-power bar can show it. */
    charge() {
      if (spaceDownAt < 0) return 0;
      spaceHeldSeconds = (performance.now() - spaceDownAt) / 1000;
      return Math.min(1, spaceHeldSeconds / FULL_CHARGE_SECONDS);
    },
    /** The shot or pass released since the last call, or null. */
    takeShot() {
      const shot = pendingShot;
      pendingShot = null;
      return shot;
    },
    /** The click position (client coordinates) since the last call, or null. */
    takePassClick() {
      const click = pendingPass;
      pendingPass = null;
      return click;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Drop anything queued, so a press made mid-game cannot restart a finished match. */
    drain() {
      actions = 0;
      pendingShot = null;
      pendingPass = null;
      spaceDownAt = -1;
    },
  };
}
