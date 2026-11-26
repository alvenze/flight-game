// input.js - keyboard and mouse, normalised into one controls object the
// flight model reads. The mouse steers by offset from the screen centre
// (a virtual stick); the keyboard always wins while a key is held.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0, // -1 (nose down) .. 1 (nose up)
    bank: 0, // -1 (left) .. 1 (right)
    throttleDelta: 0,
    mouseActive: false,
    pressed: new Set(), // one-shot keys, drained by the game each frame
  };

  const GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyG', 'KeyF', 'KeyB', 'KeyC',
    'KeyP', 'KeyR', 'Enter', 'ShiftLeft', 'ShiftRight', 'ControlLeft',
  ];

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) state.pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  let mouseX = 0;
  let mouseY = 0;
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    state.mouseActive = true;
  });
  canvas.addEventListener('mouseleave', () => {
    state.mouseActive = false;
  });
  canvas.addEventListener('mousedown', () => state.pressed.add('MouseDown'));

  function readControls() {
    let pitch = 0;
    let bank = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
    // W/S double as throttle when the player taps them with Shift held is
    // over-complex; throttle has its own keys below, arrows are pure stick.
    let throttleDelta = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('PageUp')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('PageDown')) throttleDelta -= 1;

    if (pitch === 0 && bank === 0 && state.mouseActive) {
      bank = clampUnit(mouseX * 1.15);
      pitch = clampUnit(mouseY * 0.9);
    }
    state.pitch = pitch;
    state.bank = bank;
    state.throttleDelta = throttleDelta;
    return state;
  }

  function drainPressed() {
    const out = new Set(state.pressed);
    state.pressed.clear();
    return out;
  }

  return { readControls, drainPressed };
}

function clampUnit(v) {
  return Math.max(-1, Math.min(1, v));
}
