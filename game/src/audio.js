// All sound is synthesised with WebAudio — no audio files, no network.
// Every effect is a short oscillator blip; the gobble is a little phrase of
// them. In headless screenshot runs there is no user gesture, so the context
// is created lazily and every call is a no-op until it exists.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create the context on the first real gesture (browsers require one). */
export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

function blip(freq, duration, type, volume, slideTo) {
  if (!ctx || muted) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Sound is garnish; a failed blip never stops the game.
  }
}

export function sfxJump() {
  blip(320, 0.16, 'square', 0.05, 640);
}

export function sfxDoubleJump() {
  blip(480, 0.14, 'square', 0.05, 920);
}

export function sfxCorn() {
  blip(880, 0.09, 'sine', 0.07, 1320);
}

export function sfxFeather() {
  blip(660, 0.12, 'triangle', 0.07, 990);
  setTimeout(() => blip(990, 0.14, 'triangle', 0.06, 1320), 90);
}

export function sfxStumble() {
  blip(180, 0.25, 'sawtooth', 0.09, 70);
}

export function sfxCaught() {
  blip(220, 0.5, 'sawtooth', 0.1, 55);
  setTimeout(() => blip(110, 0.6, 'sawtooth', 0.09, 40), 220);
}

export function sfxGobble() {
  // Gobble-gobble: four quick descending clucks.
  const notes = [420, 360, 420, 300];
  notes.forEach((freq, i) => {
    setTimeout(() => blip(freq, 0.09, 'square', 0.06, freq * 0.8), i * 95);
  });
}

export function sfxEscape() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => blip(freq, 0.22, 'triangle', 0.08), i * 130);
  });
}
