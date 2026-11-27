// Lantern Ridge — the pilot's hands.
//
// Keyboard and mouse both fly the aeroplane: the keyboard for the throttle and
// the rudder, the mouse for the stick, so a player can use whichever suits
// them. Arrow keys and W A S D mirror the mouse.

const keys = new Set();

export const input = {
  pitch: 0,
  roll: 0,
  yaw: 0,
  throttle: 0,
  // The mouse's position on the screen, -1..1 either side of the centre.
  mouseX: 0,
  mouseY: 0,
  usingMouse: false,
  pressed: new Set(),
};

/** Has this key been pressed since the last frame? */
export function wasPressed(code) {
  return input.pressed.has(code);
}

/** Read the keyboard and the mouse into the control axes. */
export function readInput(dt) {
  const k = (code) => keys.has(code);

  // The mouse is the stick when it has been moved; the keyboard overrides it.
  // Pitch is positive when the nose goes up: W and the arrow up climb, S and
  // the arrow down dive, and the mouse is the stick with its nose up top.
  const kbPitch = (k('ArrowUp') || k('KeyW') ? 1 : 0) - (k('ArrowDown') || k('KeyS') ? 1 : 0);
  const kbRoll = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
  const kbYaw = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0);
  const kbThrottle = (k('ShiftLeft') || k('ShiftRight') ? 1 : 0) - (k('ControlLeft') || k('ControlRight') ? 1 : 0);

  if (input.usingMouse) {
    // The mouse is the stick: up is up, right is right.
    input.pitch = -clampAxis(input.mouseY);
    input.roll = clampAxis(input.mouseX);
  } else {
    input.pitch = kbPitch;
    input.roll = kbRoll;
  }
  input.yaw = kbYaw;
  input.throttle = kbThrottle;
  input.pressed.clear();
  return input;
}

function clampAxis(v) {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

/** Attach the keyboard and the mouse to the page. */
export function bindControls(canvas, onKey) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      keys.add(event.code);
      return;
    }
    keys.add(event.code);
    input.pressed.add(event.code);
    if (onKey) onKey(event.code, event);
    // The arrow keys and the space bar are the game's, not the page's.
    if (
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'Space'
    ) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    input.usingMouse = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.pressed.add('Mouse');
    if (onKey) onKey('Mouse', event);
  });
}

/** The keys currently held, for the controls page. */
export function heldKeys() {
  return keys;
}
