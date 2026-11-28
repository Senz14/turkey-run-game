// Everything the player sees, drawn on one 2D canvas with vector shapes —
// no image files, so the game loads with zero network requests. The
// renderer reads the world state and the screen (title / play / over) and
// draws it; it never changes the world.
import { FARMER_GAP_MAX, GROUND_Y, PALETTE, VIEW } from './config.js';
import { KIND_CORN, KIND_FEATHER, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_LOG, KIND_OVEN, KIND_PUDDLE, KIND_PUMPKIN, stageFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Sky + sun + drifting clouds + distant silhouettes, tinted per stage. */
function drawBackground(ctx, state) {
  const stage = stageFor(state.distanceM);
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  if (stage.name === 'The Kitchen') {
    sky.addColorStop(0, PALETTE.skyKitchenTop);
    sky.addColorStop(1, PALETTE.skyKitchenBottom);
  } else if (stage.name === 'The Woods') {
    sky.addColorStop(0, PALETTE.skyWoodsTop);
    sky.addColorStop(1, PALETTE.skyWoodsBottom);
  } else {
    sky.addColorStop(0, PALETTE.skyFarmTop);
    sky.addColorStop(1, PALETTE.skyFarmBottom);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);

  // Low autumn sun (or the kitchen window's glow).
  ctx.fillStyle = stage.name === 'The Woods' ? '#f5e6b8' : '#fff2c8';
  ellipse(ctx, 1080, 120, 52, 52);
  ctx.fillStyle = 'rgba(255, 242, 200, 0.35)';
  ellipse(ctx, 1080, 120, 74, 74);

  // Clouds drift with the world clock.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + 120 - state.distancePx * 0.12) % 1500 + 1500) % 1500 - 110;
    const cy = 70 + i * 46;
    ellipse(ctx, cx, cy, 58, 18);
    ellipse(ctx, cx + 34, cy + 6, 44, 15);
  }

  // Distant barn, trees and fence posts, parallax-slow.
  const far = state.distancePx * 0.25;
  ctx.fillStyle = stage.name === 'The Kitchen' ? '#7a4a30' : '#7a4a22';
  if (stage.name !== 'The Kitchen') {
    const barnX = 940 - (far % 1600);
    ctx.fillRect(barnX, 420, 150, 110);
    ctx.beginPath();
    ctx.moveTo(barnX - 12, 420);
    ctx.lineTo(barnX + 75, 350);
    ctx.lineTo(barnX + 162, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(barnX + 58, 470, 34, 60);
  }
  ctx.fillStyle = stage.name === 'The Woods' ? '#2c4a2e' : '#5a7a35';
  for (let i = 0; i < 7; i += 1) {
    const tx = ((i * 210 + 60 - far) % 1500 + 1500) % 1500 - 80;
    ctx.beginPath();
    ctx.moveTo(tx, GROUND_Y - 10);
    ctx.lineTo(tx + 34, GROUND_Y - 130);
    ctx.lineTo(tx + 68, GROUND_Y - 10);
    ctx.closePath();
    ctx.fill();
  }

  // Ground.
  ctx.fillStyle = stage.name === 'The Farmyard' ? PALETTE.groundFarm
    : stage.name === 'The Kitchen' ? PALETTE.groundKitchen : PALETTE.groundWoods;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 6);
  // Ground texture: dashes scrolling with the world.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  for (let i = 0; i < 12; i += 1) {
    const gx = ((i * 130 - state.distancePx) % 1560 + 1560) % 1560 - 40;
    ctx.fillRect(gx, GROUND_Y + 34, 54, 5);
  }
}

function drawTurkey(ctx, player, time) {
  const { x, y, width, height } = player;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const ducking = player.ducking;
  const legSwing = player.grounded ? Math.sin(player.runPhase * 6) * 10 : 0;
  const bob = player.grounded ? Math.abs(Math.sin(player.runPhase * 6)) * 3 : 0;

  ctx.save();
  if (player.stumbleTimer > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  // Tail feathers, fanned behind.
  const tailColors = [PALETTE.tailA, PALETTE.tailB, PALETTE.tailC, PALETTE.tailB, PALETTE.tailA];
  for (let i = 0; i < 5; i += 1) {
    const angle = -0.9 + i * 0.45;
    ctx.save();
    ctx.translate(cx - 22, cy + 6 - bob);
    ctx.rotate(angle);
    ctx.fillStyle = tailColors[i];
    ellipse(ctx, -26, 0, 26, 9);
    ctx.restore();
  }

  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  ellipse(ctx, cx, cy + 4 - bob, ducking ? 34 : 30, ducking ? 18 : 26);
  // Wing, flapping while airborne.
  ctx.fillStyle = PALETTE.turkeyWing;
  const wingLift = player.grounded ? 0 : -14;
  ctx.save();
  ctx.translate(cx - 2, cy - bob + wingLift);
  ctx.rotate(player.grounded ? Math.sin(player.runPhase * 6) * 0.15 : -0.7);
  ellipse(ctx, -6, 0, 20, 11);
  ctx.restore();

  // Head, beak and wattle.
  const headX = cx + 24;
  const headY = cy - (ducking ? 8 : 22) - bob;
  ctx.fillStyle = PALETTE.turkeyHead;
  ellipse(ctx, headX, headY, 13, 12);
  ctx.fillStyle = PALETTE.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(headX + 10, headY - 2);
  ctx.lineTo(headX + 26, headY + 3);
  ctx.lineTo(headX + 10, headY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.turkeyWattle;
  ellipse(ctx, headX + 12, headY + 11, 4, 7);
  ctx.fillStyle = '#222';
  ellipse(ctx, headX + 4, headY - 4, 2.5, 2.5);

  // Legs, running — tucked under the body while airborne.
  const legEndY = player.grounded ? GROUND_Y : cy + 34 - bob;
  ctx.strokeStyle = '#e8912d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 24 - bob);
  ctx.lineTo(cx - 8 + legSwing, legEndY);
  ctx.moveTo(cx + 8, cy + 24 - bob);
  ctx.lineTo(cx + 8 - legSwing, legEndY);
  ctx.stroke();
  ctx.restore();
}

function drawFarmer(ctx, state) {
  const gap = state.farmerGap;
  const fx = Math.max(6, state.player.x - gap - 46);
  const fy = GROUND_Y - 96;
  const phase = state.time * 9;
  const legSwing = Math.sin(phase) * 12;

  ctx.save();
  // Straw hat.
  ctx.fillStyle = PALETTE.farmerHat;
  ellipse(ctx, fx + 23, fy + 8, 26, 7);
  ctx.fillRect(fx + 8, fy - 12, 30, 20);
  // Head, angry eyes, moustache.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, fx + 23, fy + 22, 15, 15);
  ctx.fillStyle = '#fff';
  ellipse(ctx, fx + 18, fy + 18, 4, 3);
  ellipse(ctx, fx + 28, fy + 18, 4, 3);
  ctx.fillStyle = '#222';
  ellipse(ctx, fx + 19, fy + 19, 1.6, 1.6);
  ellipse(ctx, fx + 29, fy + 19, 1.6, 1.6);
  ctx.fillStyle = '#6e451f';
  ctx.fillRect(fx + 14, fy + 30, 18, 5);
  // Shirt + overalls, running.
  ctx.fillStyle = PALETTE.farmerShirt;
  ctx.fillRect(fx + 6, fy + 38, 34, 26);
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(fx + 8, fy + 58, 30, 38);
  ctx.fillStyle = '#222';
  ctx.fillRect(fx + 6, fy + 58, 34, 5);
  // Legs.
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx + 14, fy + 92);
  ctx.lineTo(fx + 14 + legSwing, GROUND_Y);
  ctx.moveTo(fx + 32, fy + 92);
  ctx.lineTo(fx + 32 - legSwing, GROUND_Y);
  ctx.stroke();
  // Reaching arm, grabbing for the turkey.
  ctx.strokeStyle = PALETTE.farmerShirt;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(fx + 36, fy + 44);
  ctx.lineTo(fx + 52 + Math.sin(phase) * 4, fy + 52);
  ctx.stroke();
  // "!" when he is close.
  if (gap < 110) {
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', fx + 23, fy - 22);
  }
  ctx.restore();
}

function drawObstacle(ctx, obstacle) {
  const { x, y, width, height, kind } = obstacle;
  ctx.save();
  if (kind === KIND_FENCE) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x, y + 10, 6, height - 10);
    ctx.fillRect(x + width - 6, y + 10, 6, height - 10);
    ctx.fillRect(x - 6, y + 16, width + 12, 8);
    ctx.fillRect(x - 6, y + 44, width + 12, 8);
  } else if (kind === KIND_HAY) {
    ctx.fillStyle = '#d9a441';
    ellipse(ctx, x + width / 2, y + height / 2, width / 2, height / 2);
    ctx.strokeStyle = '#a87c1f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, width / 2 - 8, height / 2 - 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === KIND_PUMPKIN) {
    ctx.fillStyle = '#e67e22';
    ellipse(ctx, x + width / 2, y + height / 2, width / 2, height / 2);
    ctx.strokeStyle = '#b95a10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + width / 2 - 10, y + 4);
    ctx.quadraticCurveTo(x + width / 2, y + height / 2, x + width / 2 - 10, y + height - 4);
    ctx.moveTo(x + width / 2 + 10, y + 4);
    ctx.quadraticCurveTo(x + width / 2, y + height / 2, x + width / 2 + 10, y + height - 4);
    ctx.stroke();
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(x + width / 2 - 3, y - 8, 6, 12);
  } else if (kind === KIND_PUDDLE) {
    ctx.fillStyle = '#7fb3d5';
    ellipse(ctx, x + width / 2, y + height / 2, width / 2, height / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ellipse(ctx, x + width / 2 - 14, y + height / 2 - 2, 20, 3);
  } else if (kind === KIND_OVEN) {
    ctx.fillStyle = PALETTE.oven;
    roundRect(ctx, x, y, width, height, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.ovenGlow;
    roundRect(ctx, x + 10, y + 14, width - 20, 34, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ellipse(ctx, x + width / 2, y + 31, 16, 8);
    ctx.fillStyle = '#222';
    ctx.fillRect(x + 12, y + height - 22, width - 24, 6);
    ctx.fillStyle = '#dfe6ea';
    ellipse(ctx, x + 18, y + 62, 4, 4);
    ellipse(ctx, x + 32, y + 62, 4, 4);
  } else if (kind === KIND_KNIFE) {
    // Swings from a hook above; the blade hangs low — duck under it.
    const swing = Math.sin(obstacle.swing) * 0.35;
    ctx.translate(x + width / 2, y - 6);
    ctx.rotate(swing);
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(-4, 0, 8, 26);
    ctx.fillStyle = '#5a4630';
    ctx.fillRect(-7, 24, 14, 12);
    ctx.fillStyle = PALETTE.knife;
    ctx.beginPath();
    ctx.moveTo(-11, 36);
    ctx.lineTo(11, 36);
    ctx.lineTo(0, 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(-6, 40);
    ctx.lineTo(2, 40);
    ctx.lineTo(-2, 80);
    ctx.closePath();
    ctx.fill();
  } else if (kind === KIND_LOG) {
    ctx.fillStyle = '#6e4a2f';
    roundRect(ctx, x, y, width, height, 20);
    ctx.fill();
    ctx.fillStyle = '#a9713d';
    ellipse(ctx, x + width - 4, y + height / 2, 8, height / 2 - 4);
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + width - 4, y + height / 2, 8, height / 2 - 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPickup(ctx, pickup, time) {
  const bobY = Math.sin(pickup.bob + time) * 4;
  const { x, y } = pickup;
  ctx.save();
  if (pickup.kind === KIND_CORN) {
    ctx.fillStyle = PALETTE.corn;
    ellipse(ctx, x + 13, y + 13 + bobY, 11, 14);
    ctx.fillStyle = '#c9a227';
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(x + 9 + i * 5, y + 2 + bobY, 2, 22);
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.moveTo(x + 13, y + bobY);
    ctx.lineTo(x + 2, y - 8 + bobY);
    ctx.lineTo(x + 24, y - 8 + bobY);
    ctx.closePath();
    ctx.fill();
  } else if (pickup.kind === KIND_FEATHER) {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(x + 15, y + 15 + bobY, 8, 16, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4a017';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 15, y + bobY);
    ctx.lineTo(x + 15, y + 30 + bobY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  const stage = stageFor(state.distanceM);
  ctx.save();
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 16, 14, 560, 86, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`SCORE ${state.score}`, 32, 48);
  ctx.font = '20px sans-serif';
  ctx.fillText(`${Math.floor(state.distanceM)} m  ·  ${stage.name}  ·  ${ESCAPE_TEXT}`, 32, 78);
  // Lives as hearts.
  for (let i = 0; i < 3; i += 1) {
    const hx = 500 + i * 34;
    const hy = 52;
    ctx.fillStyle = i < state.lives ? '#e74c3c' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 8);
    ctx.bezierCurveTo(hx - 12, hy - 4, hx - 6, hy - 12, hx, hy - 4);
    ctx.bezierCurveTo(hx + 6, hy - 12, hx + 12, hy - 4, hx, hy + 8);
    ctx.fill();
  }
  // Farmer gap bar: how close the farmer is.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, VIEW.width - 296, 14, 280, 86, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FARMER', VIEW.width - 280, 40);
  const gapFrac = state.farmerGap / FARMER_GAP_MAX;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, VIEW.width - 280, 50, 248, 16, 8);
  ctx.fill();
  ctx.fillStyle = gapFrac > 0.65 ? '#7ed957' : gapFrac > 0.35 ? '#ffb02d' : '#e74c3c';
  roundRect(ctx, VIEW.width - 280, 50, 248 * gapFrac, 16, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px sans-serif';
  ctx.fillText(gapFrac > 0.65 ? 'far behind — keep running!' : gapFrac > 0.35 ? 'he is gaining!' : 'RUN!', VIEW.width - 280, 86);
  ctx.restore();
}

const ESCAPE_TEXT = 'escape at 1000 m';

function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(30, 16, 4, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GOBBLE DASH', VIEW.width / 2, 190);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('The Great Turkey Escape', VIEW.width / 2, 240);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText('Thanksgiving is coming. The farmer wants dinner. You are dinner.', VIEW.width / 2, 300);
  ctx.fillText('Jump the fences, hay and ovens — duck the carving knives.', VIEW.width / 2, 332);
  ctx.fillText('Grab corn, keep the farmer behind you, reach the woods at 1000 m.', VIEW.width / 2, 364);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('SPACE / CLICK — jump (twice for a double jump)   ·   ↓ — duck', VIEW.width / 2, 430);
  ctx.fillText('P — pause   ·   M — mute   ·   R — restart', VIEW.width / 2, 464);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#fff';
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) ctx.fillText('— Press SPACE to run —', VIEW.width / 2, 540);
  if (best > 0) {
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 590);
  }
  ctx.restore();
}

function drawOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = state.escaped ? 'rgba(20, 50, 25, 0.55)' : 'rgba(40, 10, 5, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  if (state.escaped) {
    ctx.fillStyle = '#a8e063';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('ESCAPED!', VIEW.width / 2, 250);
    ctx.fillStyle = '#fff3d6';
    ctx.font = '28px sans-serif';
    ctx.fillText('You made it to the woods — no Thanksgiving dinner today.', VIEW.width / 2, 310);
    ctx.fillText('Gobble gobble. Freedom tastes better than stuffing.', VIEW.width / 2, 348);
  } else {
    ctx.fillStyle = '#ff8a5c';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('CAUGHT!', VIEW.width / 2, 250);
    ctx.fillStyle = '#fff3d6';
    ctx.font = '28px sans-serif';
    ctx.fillText('The farmer got his Thanksgiving dinner after all.', VIEW.width / 2, 310);
    ctx.fillText('The oven was preheated. The knife was sharpened. You were delicious.', VIEW.width / 2, 348);
  }
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`Score ${state.score}   ·   ${Math.floor(state.distanceM)} m   ·   ${state.cornCollected} corn`, VIEW.width / 2, 420);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#fff';
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) ctx.fillText('— Press R or SPACE to run again —', VIEW.width / 2, 500);
  ctx.restore();
}

/** Draw one frame. `screen` is one of SCREEN_TITLE / SCREEN_PLAY / SCREEN_OVER. */
export function drawGame(ctx, state, screen, best) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackground(ctx, state);
  for (const obstacle of state.obstacles) drawObstacle(ctx, obstacle);
  for (const pickup of state.pickups) drawPickup(ctx, pickup, state.time);
  if (screen !== SCREEN_TITLE) drawFarmer(ctx, state);
  drawTurkey(ctx, state.player, state.time);
  drawParticles(ctx, state.particles);
  if (screen === SCREEN_PLAY || screen === SCREEN_OVER) drawHud(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
  if (screen === SCREEN_OVER) drawOver(ctx, state);
}
