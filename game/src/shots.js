// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (jump when a jumpable obstacle is close,
// duck under a swinging knife), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { DUCK_KINDS, EVENT_OVER, JUMP_KINDS, KIND_PUDDLE, createWorld, resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { GROUND_Y, STEP } from './config.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const KITCHEN_SECONDS = 62;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/**
 * How far ahead, in seconds, the autopilot reacts: the play scenes look
 * well ahead and keep all their lives; the end scene reacts late and never
 * double-jumps, so it is caught out once the pace rises, as a hurried
 * player is.
 */
const HORIZON_PLAY = 0.38;
const HORIZON_END = 0.16;

/** The nearest obstacle ahead of the turkey, or null. */
function nextObstacle(state) {
  let best = null;
  for (const obstacle of state.obstacles) {
    if (!obstacle.active) continue;
    if (obstacle.x + obstacle.width < state.player.x) continue;
    if (best === null || obstacle.x < best.x) best = obstacle;
  }
  return best;
}

/** Decide this step's action for the staged world. A sloppy pilot runs
 * through puddles and never ducks the knives — that is how the end scene
 * gets caught, the way a hurried player is. */
function autopilot(state, horizon, allowDoubleJump, sloppy) {
  const player = state.player;
  const obstacle = nextObstacle(state);
  const action = { jump: false, duck: false };
  if (!obstacle) return action;
  const gapPx = obstacle.x - (player.x + player.width);
  const timeToReach = gapPx / Math.max(1, state.speed);
  if (JUMP_KINDS.has(obstacle.kind)) {
    // A sloppy pilot does not bother jumping puddles.
    if (sloppy && obstacle.kind === KIND_PUDDLE) return action;
    if (timeToReach < horizon) {
      if (player.grounded) action.jump = true;
      // Emergency double jump: still airborne, still high, obstacle imminent.
      else if (allowDoubleJump && player.jumps < 2 && timeToReach < 0.2 && player.y < GROUND_Y - 40) action.jump = true;
    }
  } else if (DUCK_KINDS.has(obstacle.kind)) {
    if (!sloppy && timeToReach < horizon + 0.1) action.duck = true;
  }
  return action;
}

function runFor(world, seconds, horizon, allowDoubleJump, sloppy) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, autopilot(world.state, horizon, allowDoubleJump, sloppy));
    if (events & EVENT_OVER) return true;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other
 * name is start) and return the screen to draw over it and the best score
 * to show. The kitchen scene fast-forwards the same world to the kitchen
 * stage so the shot shows the oven and the swinging knife.
 */
export function stageShot(name, world) {
  resetWorld(world, 7);
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    runFor(world, START_SECONDS, HORIZON_PLAY, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    runFor(world, KITCHEN_SECONDS, HORIZON_PLAY, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, HORIZON_PLAY, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: a slow, sloppy run until the farmer catches the turkey.
  const over = runFor(world, END_LIMIT_SECONDS, HORIZON_END, false, true);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
