// Keyboard and pointer input. Held keys give the reel state; one-shot presses (start, pause,
// shop, bait, restart, reel-in) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Pointer clicks carry their logical
// position, so a click on the water casts there and a click on a shop row buys that item.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;
export const ACTION_RESTART = 8;
export const ACTION_BAIT1 = 16;
export const ACTION_BAIT2 = 32;
export const ACTION_BAIT3 = 64;
export const ACTION_REELIN = 128;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, toLogical) {
  let actions = 0;
  let reelHeld = false;
  let mouseX = -1;
  let mouseY = -1;
  let click = null;
  const clicks = [];

  function logical(event) {
    return toLogical(event.clientX, event.clientY);
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      reelHeld = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_REELIN;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_BAIT1;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_BAIT2;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_BAIT3;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (CONFIRM.has(event.code)) reelHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    reelHeld = false;
  });

  target.addEventListener('pointermove', (event) => {
    const p = logical(event);
    mouseX = p.x;
    mouseY = p.y;
  });
  target.addEventListener('pointerdown', (event) => {
    const p = logical(event);
    mouseX = p.x;
    mouseY = p.y;
    reelHeld = true;
    click = { x: p.x, y: p.y };
    clicks.push(click);
  });
  target.addEventListener('pointerup', () => {
    reelHeld = false;
  });
  target.addEventListener('pointerleave', () => {
    mouseX = -1;
    mouseY = -1;
  });

  return {
    /** Whether Space or the mouse button is held right now (reeling). */
    reel() {
      return reelHeld;
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** The clicks since the last call, in order, each {x, y} in logical coordinates. */
    takeClicks() {
      const taken = clicks.splice(0, clicks.length);
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
