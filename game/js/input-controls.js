// input-controls.js — mouse, touch and keyboard, all feeding steerX/Y.
// Keyboard alone is enough to win; the mouse steers toward the cursor
// while held or moved, touch drags. Double-tap A/D barrel-rolls.
'use strict';
SC.createInput = function createInput(canvas, hooks) {
  const keys = {};
  const input = { keys, pointerX: null, pointerY: null, pointerDown: false,
    // Forget the parked cursor: a run must not bank toward wherever the
    // CLICK TO FLY click happened. Hover steering resumes on next move.
    resetPointer() { input.pointerX = null; input.pointerY = null; } };
  const toGame = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (SC.W / rect.width),
             y: (e.clientY - rect.top) * (SC.H / rect.height) };
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) hooks.onKeyDown(e.code);
    keys[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  // A key released while another window has focus never sends keyup
  // here; without this the plane keeps banking/boosting on return.
  window.addEventListener('blur', () => {
    for (const code of Object.keys(keys)) keys[code] = false;
    input.pointerDown = false;
    input.resetPointer();
  });
  window.addEventListener('pointercancel', () => { input.pointerDown = false; });
  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e); input.pointerX = p.x; input.pointerY = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e); input.pointerX = p.x; input.pointerY = p.y; input.pointerDown = true;
    hooks.onPointerDown(p.x, p.y);
  });
  window.addEventListener('pointerup', () => { input.pointerDown = false; });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  return input;
};

// applyInputToSteering(state, input): keyboard wins, else pointer offset
// from screen centre becomes the steering target.
SC.applyInputToSteering = function applyInputToSteering(state, input) {
  const k = input.keys;
  let sx = 0, sy = 0;
  if (k.KeyA || k.ArrowLeft) sx -= 1;
  if (k.KeyD || k.ArrowRight) sx += 1;
  if (k.KeyW || k.ArrowUp) sy += 1;      // W = climb (non-inverted)
  if (k.KeyS || k.ArrowDown) sy -= 1;
  if (sx === 0 && sy === 0 && input.pointerX !== null && state.mode === 'play') {
    sx = SC.clamp((input.pointerX - 640) / 330, -1, 1);
    sy = SC.clamp((400 - input.pointerY) / 250, -1, 1);
    if (Math.abs(sx) < 0.10) sx = 0;
    if (Math.abs(sy) < 0.10) sy = 0;
  }
  state.steerX = sx; state.steerY = sy;
  state.boost = !!(k.ShiftLeft || k.ShiftRight);
  state.brake = !!k.Space;
};
