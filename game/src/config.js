// Gobble Dash — the great turkey escape. Tuning constants and the autumn
// palette live here, so the world, the renderer and the screenshots all
// agree on one set of numbers. Nothing here knows about the canvas.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 600;
export const STEP = 1 / 60;

// The turkey runs at a fixed screen x; the world scrolls past it.
export const TURKEY_X = 300;
export const TURKEY_W = 74;
export const TURKEY_H = 64;
export const DUCK_H = 40;

export const GRAVITY = 2600;
export const JUMP_VELOCITY = -980;
export const DOUBLE_JUMP_VELOCITY = -880;
export const BASE_SPEED = 330;
export const MAX_SPEED = 640;
export const SPEED_RAMP = 0.16; // extra px/s per metre run

export const START_LIVES = 3;
export const ESCAPE_DISTANCE_M = 1000;
export const METRES_PER_PX = 1 / 50;

// The farmer starts this far behind the turkey (px). A stumble shrinks the
// gap; clean running widens it again, up to FARMER_GAP_MAX.
export const FARMER_GAP_START = 230;
export const FARMER_GAP_MAX = 200;
export const FARMER_GAP_MIN = 0;
export const STUMBLE_GAP_LOSS = 78;
export const GAP_RECOVERY_PER_S = 14;

// Stages, by distance in metres.
export const STAGES = [
  { name: 'The Farmyard', from: 0, to: 400 },
  { name: 'The Kitchen', from: 400, to: 800 },
  { name: 'The Woods', from: 800, to: Infinity },
];

export const PALETTE = {
  skyFarmTop: '#ffd98a',
  skyFarmBottom: '#ff9e5e',
  skyKitchenTop: '#8a5a3b',
  skyKitchenBottom: '#c98a5a',
  skyWoodsTop: '#2e4d3a',
  skyWoodsBottom: '#7a9a5a',
  groundFarm: '#a9713d',
  groundKitchen: '#6e4a2f',
  groundWoods: '#4a6b35',
  turkeyBody: '#8a5a2b',
  turkeyWing: '#6e451f',
  turkeyHead: '#e8dcc8',
  turkeyBeak: '#e8912d',
  turkeyWattle: '#c0392b',
  tailA: '#b5651d',
  tailB: '#8a5a2b',
  tailC: '#d4a017',
  farmerShirt: '#3b6ea5',
  farmerOveralls: '#2f4d6e',
  farmerHat: '#d9c27a',
  farmerSkin: '#e8b98a',
  corn: '#ffd94d',
  knife: '#dfe6ea',
  oven: '#4a4a52',
  ovenGlow: '#ff7b2d',
  hudBg: 'rgba(20, 12, 6, 0.82)',
  hudText: '#fff3d6',
};
