// The gardener: where they stand, what tool is in hand, and the can.
// One job: the little figure with the hat. Movement is WASD/arrows;
// tools are keys 1-6 (seeds), 7 (watering can) and 0 (hand/trowel).

import { CROP_ORDER, CAN_CAPACITY, FENCE } from './config.js';

export function makePlayer() {
  return {
    x: 640, y: 620, // starts on the path below the beds
    facing: 1, // 1 right, -1 left
    tool: 'can', // 'can' | 'hand' | a crop id
    walkPhase: 0,
    moving: false,
    pouring: 0, // seconds left of the pouring animation
  };
}

export function selectTool(player, key) {
  if (key >= '1' && key <= '6') {
    player.tool = CROP_ORDER[Number(key) - 1];
    return true;
  }
  if (key === '7') {
    player.tool = 'can';
    return true;
  }
  if (key === '0') {
    player.tool = 'hand';
    return true;
  }
  return false;
}

export function toolLabel(player) {
  if (player.tool === 'can') return 'Watering can';
  if (player.tool === 'hand') return 'Hand / trowel';
  return `${player.tool[0].toUpperCase()}${player.tool.slice(1)} seed`;
}

// Move with the held keys, staying inside the fenced garden. The
// gardener walks the paths, not through the beds: beds block movement.
export function movePlayer(player, keys, beds, dt) {
  const speed = 270;
  let dx = 0;
  let dy = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
  if (dx === 0 && dy === 0) {
    player.moving = false;
    return;
  }
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  const nx = player.x + dx * speed * dt;
  const ny = player.y + dy * speed * dt;
  // Stay inside the fence.
  const px = Math.max(FENCE.x + 14, Math.min(FENCE.x + FENCE.w - 14, nx));
  const py = Math.max(FENCE.y + 14, Math.min(FENCE.y + FENCE.h - 14, ny));
  // Beds block: only accept the step when the new spot is not inside a bed.
  const insideBed = beds.some(
    (b) => px > b.x - 8 && px < b.x + b.w + 8 && py > b.y - 8 && py < b.y + b.h + 8,
  );
  if (!insideBed) {
    player.x = px;
    player.y = py;
  }
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  player.moving = true;
  player.walkPhase += dt * 10;
}

// The can's water: a pour costs one unit, the well refills it free.
export function pourCan(game) {
  if (game.water <= 0) return false;
  game.water -= 1;
  game.player.pouring = 0.6;
  return true;
}

export function refillCan(game) {
  game.water = CAN_CAPACITY;
}

export function canLevel(game) {
  return game.water / CAN_CAPACITY;
}
