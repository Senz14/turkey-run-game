// Keyboard + mouse input, reduced to the three things the game reads each
// frame: jump (edge-triggered), duck (held) and the one-shot menu keys.
// Space / ArrowUp / click / tap jump; ArrowDown / S ducks; P pauses,
// M mutes, R restarts, Enter starts.
export function createInput(canvas) {
  const keys = new Set();
  let jumpQueued = false;
  let anyKeyQueued = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
      jumpQueued = true;
      event.preventDefault();
    }
    if (event.code === 'ArrowDown' || event.code === 'Space') event.preventDefault();
    anyKeyQueued = true;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerDown(event) {
    event.preventDefault();
    jumpQueued = true;
    anyKeyQueued = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** True while the duck key is held. */
    duckHeld() {
      return keys.has('ArrowDown') || keys.has('KeyS');
    },
    /** True once per jump press / click, then consumed. */
    consumeJump() {
      const value = jumpQueued;
      jumpQueued = false;
      return value;
    },
    /** True once per any key press / click, then consumed. */
    consumeAnyKey() {
      const value = anyKeyQueued;
      anyKeyQueued = false;
      return value;
    },
    /** True while the named code is held (for pause / mute / restart). */
    held(code) {
      return keys.has(code);
    },
  };
}
