// Gobble Dash — boot + game loop. In normal play the loop reads the
// keyboard/mouse, steps the world at a fixed 60 Hz and draws every frame.
// With ?shot=<name>&seed=<n> in the URL it stages one screenshot scene
// instead (the shots module plays the real rules forward) and sets
// window.__shotReady when the frame is drawn, so a headless browser can
// capture exactly that frame.
import { VIEW, STEP } from './config.js';
import { createWorld, resetWorld, stepWorld, EVENT_ESCAPED, EVENT_OVER, EVENT_STUMBLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawGame } from './render.js';
import { createInput } from './input.js';
import { isMuted, setMuted, sfxCaught, sfxCorn, sfxEscape, sfxGobble, sfxJump, sfxStumble, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;
const world = createWorld(seed);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let best = 0;
let paused = false;
let lastStatus = '';
let accumulator = 0;
let lastTime = performance.now();

function announce(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  status.textContent = text;
}

function startRun() {
  resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
  screen = SCREEN_PLAY;
  paused = false;
  unlockAudio();
  announce('Running! Jump the obstacles, duck the knives, reach 1000 metres.');
}

function endRun() {
  screen = SCREEN_OVER;
  best = Math.max(best, world.state.score);
  if (world.state.escaped) {
    sfxEscape();
    setTimeout(sfxGobble, 600);
    announce(`Escaped! Score ${world.state.score}. Press R to run again.`);
  } else {
    sfxCaught();
    announce(`Caught! Score ${world.state.score}. Press R to run again.`);
  }
}

function stepOnce() {
  const action = { jump: input.consumeJump(), duck: input.duckHeld() };
  const jumpsBefore = world.state.player.jumps;
  const groundedBefore = world.state.player.grounded;
  const beforeCorn = world.state.cornCollected;
  const beforeFeathers = world.state.feathersCollected;
  const events = stepWorld(world, action);
  if (action.jump && (world.state.player.jumps > jumpsBefore || (groundedBefore && !world.state.player.grounded))) sfxJump();
  if (world.state.cornCollected > beforeCorn) sfxCorn();
  if (world.state.feathersCollected > beforeFeathers) sfxGobble();
  if (events & EVENT_STUMBLE) sfxStumble();
  if (events & EVENT_OVER) endRun();
  return events;
}

let pWasHeld = false;
let mWasHeld = false;

function frame(now) {
  requestAnimationFrame(frame);
  const delta = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;

  // P toggles pause, M toggles mute — on the key press, not while held.
  const pHeld = input.held('KeyP');
  if (pHeld && !pWasHeld && screen === SCREEN_PLAY) {
    paused = !paused;
    announce(paused ? 'Paused. Press P to keep running.' : 'Running!');
  }
  pWasHeld = pHeld;
  const mHeld = input.held('KeyM');
  if (mHeld && !mWasHeld) setMuted(!isMuted());
  mWasHeld = mHeld;
  if (input.held('KeyR') && screen !== SCREEN_TITLE) startRun();

  if (screen === SCREEN_TITLE && (input.consumeAnyKey() || input.consumeJump())) {
    startRun();
  } else if (screen === SCREEN_OVER && (input.consumeJump() || input.consumeAnyKey())) {
    startRun();
  }

  if (screen === SCREEN_PLAY && !paused) {
    accumulator += delta;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepOnce();
      if (screen !== SCREEN_PLAY) break;
    }
  } else if (screen === SCREEN_TITLE) {
    // The title screen idles the world behind it so the turkey keeps running.
    accumulator += delta;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepWorld(world, { jump: false, duck: false });
      if (world.state.over) resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
    }
  }
  drawGame(ctx, world.state, screen, best);
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, signal readiness.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  drawGame(ctx, world.state, screen, best);
  window.__shotReady = true;
} else {
  announce('Gobble Dash. Press Space to run.');
  requestAnimationFrame(frame);
}
