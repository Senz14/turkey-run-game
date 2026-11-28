// The game world: one turkey, one farmer, and everything the turkey must
// get past. Fixed-step simulation (STEP seconds per step) so a screenshot
// seed replays exactly. The world knows nothing about the canvas; the
// renderer reads `state` and draws it.
import {
  BASE_SPEED, DUCK_H, DOUBLE_JUMP_VELOCITY, ESCAPE_DISTANCE_M, FARMER_GAP_MAX,
  FARMER_GAP_MIN, FARMER_GAP_START, GAP_RECOVERY_PER_S, GRAVITY, GROUND_Y,
  JUMP_VELOCITY, MAX_SPEED, METRES_PER_PX, SPEED_RAMP, STAGES, START_LIVES,
  STEP, STUMBLE_GAP_LOSS, TURKEY_H, TURKEY_W, TURKEY_X, VIEW,
} from './config.js';
import { intBetween, mulberry32, pick } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_ESCAPED = 2;
export const EVENT_STUMBLE = 4;

export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_PUDDLE = 'puddle';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_LOG = 'log';
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';

// Obstacles the turkey jumps over; a knife swings low and must be ducked under.
export const JUMP_KINDS = new Set([KIND_FENCE, KIND_HAY, KIND_PUMPKIN, KIND_PUDDLE, KIND_OVEN, KIND_LOG]);
export const DUCK_KINDS = new Set([KIND_KNIFE]);

const OBSTACLE_DEFS = {
  [KIND_FENCE]: { w: 26, h: 78, score: 5 },
  [KIND_HAY]: { w: 64, h: 62, score: 5 },
  [KIND_PUMPKIN]: { w: 52, h: 44, score: 5 },
  [KIND_PUDDLE]: { w: 96, h: 14, score: 5 },
  [KIND_OVEN]: { w: 84, h: 96, score: 10 },
  [KIND_KNIFE]: { w: 30, h: 96, score: 10 },
  [KIND_LOG]: { w: 70, h: 46, score: 5 },
};

const STAGE_OBSTACLES = [
  [KIND_FENCE, KIND_HAY, KIND_PUMPKIN, KIND_PUDDLE],
  [KIND_OVEN, KIND_KNIFE, KIND_HAY, KIND_PUMPKIN],
  [KIND_LOG, KIND_FENCE, KIND_PUMPKIN, KIND_KNIFE],
];

export function stageFor(distanceM) {
  for (const stage of STAGES) {
    if (distanceM >= stage.from && distanceM < stage.to) return stage;
  }
  return STAGES[STAGES.length - 1];
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    time: 0,
    distancePx: 0,
    distanceM: 0,
    score: 0,
    lives: START_LIVES,
    speed: BASE_SPEED,
    farmerGap: FARMER_GAP_START,
    over: false,
    escaped: false,
    cause: '',
    player: {
      x: TURKEY_X, y: GROUND_Y - TURKEY_H, width: TURKEY_W, height: TURKEY_H,
      vy: 0, grounded: true, jumps: 0, ducking: false, runPhase: 0, stumbleTimer: 0,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    nextSpawnX: VIEW.width + 200,
    cornCollected: 0,
    feathersCollected: 0,
    obstaclesCleared: 0,
  };
  return { state, rng };
}

function spawnPattern(world, x) {
  const { state, rng } = world;
  const stageIndex = STAGES.indexOf(stageFor(state.distanceM));
  const kind = pick(rng, STAGE_OBSTACLES[stageIndex]);
  const def = OBSTACLE_DEFS[kind];
  const obstacle = {
    kind, x, y: GROUND_Y - def.h, width: def.w, height: def.h,
    active: true, passed: false, swing: rng() * Math.PI * 2,
  };
  state.obstacles.push(obstacle);
  // A corn arc over jumpable obstacles rewards the jump that clears them:
  // the arc sits where the turkey is at the top of its jump.
  if (JUMP_KINDS.has(kind) && rng() < 0.75) {
    const n = 3;
    for (let i = 0; i < n; i += 1) {
      state.pickups.push({
        kind: KIND_CORN,
        x: x + def.w / 2 - 30 + i * 30,
        y: GROUND_Y - def.h - 140 + Math.abs(i - 1) * 26,
        width: 26, height: 26, active: true, bob: rng() * Math.PI * 2,
      });
    }
  }
  // A rare golden feather floats high above the ground.
  if (rng() < 0.08) {
    state.pickups.push({
      kind: KIND_FEATHER,
      x: x + 140, y: GROUND_Y - 220, width: 30, height: 30, active: true, bob: 0,
    });
  }
  return x + def.w + intBetween(rng, 260, 520);
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260 - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 3 + Math.random() * 5,
    });
  }
}

/**
 * Advance the world one fixed step. `action` is { jump: bool, duck: bool }.
 * Returns a bitmask of EVENT_* flags for this step.
 */
export function stepWorld(world, action) {
  const { state } = world;
  if (state.over) return EVENT_OVER;
  let events = 0;
  state.time += STEP;

  const player = state.player;
  const speed = Math.min(MAX_SPEED, BASE_SPEED + state.distanceM * SPEED_RAMP);
  state.speed = speed;
  state.distancePx += speed * STEP;
  state.distanceM = state.distancePx * METRES_PER_PX;
  state.score = Math.floor(state.distanceM) + state.cornCollected * 10 + state.feathersCollected * 50;

  // --- player physics ---
  player.ducking = action.duck && player.grounded;
  player.height = player.ducking ? DUCK_H : TURKEY_H;
  if (player.ducking) player.y = GROUND_Y - DUCK_H;
  if (action.jump && !player.ducking) {
    if (player.grounded) {
      player.vy = JUMP_VELOCITY;
      player.grounded = false;
      player.jumps = 1;
    } else if (player.jumps < 2) {
      player.vy = DOUBLE_JUMP_VELOCITY;
      player.jumps = 2;
    }
  }
  if (!player.grounded) {
    player.vy += GRAVITY * STEP;
    player.y += player.vy * STEP;
    if (player.y >= GROUND_Y - player.height) {
      player.y = GROUND_Y - player.height;
      player.vy = 0;
      player.grounded = true;
      player.jumps = 0;
    }
  }
  player.runPhase += speed * STEP * 0.06;
  if (player.stumbleTimer > 0) player.stumbleTimer -= STEP;

  // --- the farmer: stumbles close him in, clean running opens the gap ---
  state.farmerGap = Math.min(FARMER_GAP_MAX, state.farmerGap + GAP_RECOVERY_PER_S * STEP);
  if (state.farmerGap <= FARMER_GAP_MIN) {
    state.over = true;
    state.cause = 'caught';
    return events | EVENT_OVER;
  }

  // --- spawn ahead, recycle behind ---
  // nextSpawnX is a screen-space x: it scrolls left with the world, and new
  // obstacles are spawned whenever the frontier falls short of the screen.
  const scroll = speed * STEP;
  state.nextSpawnX -= scroll;
  while (state.nextSpawnX < VIEW.width + 900) {
    state.nextSpawnX = spawnPattern(world, state.nextSpawnX);
  }
  for (const obstacle of state.obstacles) {
    obstacle.x -= scroll;
    obstacle.swing += STEP * 3;
    if (!obstacle.passed && obstacle.x + obstacle.width < player.x) {
      obstacle.passed = true;
      state.obstaclesCleared += 1;
    }
  }
  state.obstacles = state.obstacles.filter((o) => o.active && o.x + o.width > -120);
  for (const pickup of state.pickups) {
    pickup.x -= scroll;
    pickup.bob += STEP * 4;
  }
  state.pickups = state.pickups.filter((p) => p.active && p.x > -60);

  // --- collisions ---
  const hitbox = {
    x: player.x + 8, y: player.y + 6,
    width: player.width - 16, height: player.height - 10,
  };
  for (const obstacle of state.obstacles) {
    if (!obstacle.active) continue;
    // A swinging knife hangs low: only the ducking turkey slips under it.
    const box = obstacle.kind === KIND_KNIFE
      ? { x: obstacle.x + 4, y: obstacle.y + 34, width: obstacle.width - 8, height: 26 }
      : { x: obstacle.x + 6, y: obstacle.y + 6, width: obstacle.width - 12, height: obstacle.height - 8 };
    if (overlaps(hitbox, box)) {
      obstacle.active = false;
      state.lives -= 1;
      state.farmerGap = Math.max(FARMER_GAP_MIN, state.farmerGap - STUMBLE_GAP_LOSS);
      player.stumbleTimer = 0.6;
      burst(state, player.x + 30, player.y + 20, '#d4a017', 14);
      events |= EVENT_STUMBLE;
      if (state.lives <= 0) {
        state.over = true;
        state.cause = 'caught';
        return events | EVENT_OVER;
      }
    }
  }
  for (const pickup of state.pickups) {
    if (!pickup.active) continue;
    if (overlaps(hitbox, pickup)) {
      pickup.active = false;
      if (pickup.kind === KIND_CORN) state.cornCollected += 1;
      if (pickup.kind === KIND_FEATHER) {
        state.feathersCollected += 1;
        state.lives = Math.min(START_LIVES, state.lives + 1);
      }
      burst(state, pickup.x + 13, pickup.y + 13, pickup.kind === KIND_CORN ? '#ffd94d' : '#ffe9a8', 8);
    }
  }

  // --- particles ---
  for (const particle of state.particles) {
    particle.x += particle.vx * STEP;
    particle.y += particle.vy * STEP;
    particle.vy += 500 * STEP;
    particle.life -= STEP;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // --- escape: reach the woods' end and the turkey is free ---
  if (state.distanceM >= ESCAPE_DISTANCE_M) {
    state.over = true;
    state.escaped = true;
    state.cause = 'escaped';
    return events | EVENT_OVER | EVENT_ESCAPED;
  }
  return events;
}

/** Fresh world for a new run (same seed family, new random seed). */
export function resetWorld(world, seed) {
  const fresh = createWorld(seed);
  world.state = fresh.state;
  world.rng = fresh.rng;
}
