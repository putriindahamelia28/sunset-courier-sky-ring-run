// input-controls.js — keyboard, mouse hover and touch, all funnelled
// into one steering vector. Keyboard alone can win every route; the
// mouse steers toward the cursor's offset from screen centre, and touch
// drags do the same. Discrete actions (route pick, pause, restart,
// barrel-roll taps) are reported through hooks so this module never
// needs to know the game state machine.
'use strict';

// Keys whose browser default would scroll the page or steal focus.
const SWALLOWED_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

SC.createInput = function createInput(canvas, hooks) {
  const keys = {};
  const input = {
    keys,
    pointerX: null,
    pointerY: null,
    pointerDown: false,
    // Forget where the cursor is parked. A run must start wings-level,
    // not banking toward wherever the CLICK TO FLY click landed; hover
    // steering resumes on the next pointer move.
    resetPointer() {
      input.pointerX = null;
      input.pointerY = null;
    },
  };

  // Convert a browser event position into 1280x720 game coordinates,
  // whatever size the canvas is actually displayed at.
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (SC.W / rect.width),
      y: (event.clientY - rect.top) * (SC.H / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (SWALLOWED_KEYS.includes(event.code)) event.preventDefault();
    if (!event.repeat) hooks.onKeyDown(event.code);
    keys[event.code] = true;
  });
  window.addEventListener('keyup', (event) => { keys[event.code] = false; });

  // A key released while another window holds focus never sends keyup
  // here. Clearing everything on blur stops the plane banking or
  // boosting on its own when the pilot alt-tabs back.
  window.addEventListener('blur', () => {
    for (const code of Object.keys(keys)) keys[code] = false;
    input.pointerDown = false;
    input.resetPointer();
  });
  window.addEventListener('pointercancel', () => { input.pointerDown = false; });
  window.addEventListener('pointerup', () => { input.pointerDown = false; });

  canvas.addEventListener('pointermove', (event) => {
    const point = toGameCoords(event);
    input.pointerX = point.x;
    input.pointerY = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toGameCoords(event);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerDown = true;
    hooks.onPointerDown(point.x, point.y);
  });
  // Touch drags steer; they must not scroll the page underneath.
  canvas.addEventListener('touchmove', (event) => event.preventDefault(), { passive: false });

  return input;
};

// Fold the current devices into state.steerX/steerY (-1..1) plus the
// boost/brake flags. Any steering key overrides the pointer entirely,
// so keyboard pilots are never fighting a parked cursor. W climbs and
// S dives (non-inverted, and labelled that way on the HUD footer).
SC.applyInputToSteering = function applyInputToSteering(state, input) {
  const keys = input.keys;
  let steerX = 0;
  let steerY = 0;
  if (keys.KeyA || keys.ArrowLeft) steerX -= 1;
  if (keys.KeyD || keys.ArrowRight) steerX += 1;
  if (keys.KeyW || keys.ArrowUp) steerY += 1;
  if (keys.KeyS || keys.ArrowDown) steerY -= 1;

  const keyboardIdle = steerX === 0 && steerY === 0;
  if (keyboardIdle && input.pointerX !== null && state.mode === 'play') {
    steerX = SC.clamp((input.pointerX - 640) / 330, -1, 1);
    steerY = SC.clamp((400 - input.pointerY) / 250, -1, 1);
    // A small deadzone keeps a near-centre cursor from drifting the plane.
    if (Math.abs(steerX) < 0.10) steerX = 0;
    if (Math.abs(steerY) < 0.10) steerY = 0;
  }

  state.steerX = steerX;
  state.steerY = steerY;
  state.boost = !!(keys.ShiftLeft || keys.ShiftRight);
  state.brake = !!keys.Space;
};
