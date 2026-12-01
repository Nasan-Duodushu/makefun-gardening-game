// Pests: aphids that stall a crop, and ladybirds that eat them.
// One job: the little dramas on the beds. The Game calls update() every
// frame and spawnCheck() at the end of each day.

import { isWarded } from './garden.js';

// Try to put aphids on a random bed with a leafy-or-older crop. Marigold
// wards keep aphids off a bed and its neighbours, so a guarded garden
// rarely sees them. Returns the bed hit, or null.
export function spawnAphids(game) {
  const candidates = game.beds.filter((bed) => {
    if (!bed.crop || bed.crop.aphids > 0) return false;
    if (bed.crop.progress < 0.4) return false; // sprouts are too small to bother
    if (isWarded(game.beds, bed)) return false;
    return true;
  });
  if (candidates.length === 0) return null;
  if (!game.rng.chance(0.3)) return null;
  const bed = game.rng.pick(candidates);
  bed.crop.aphids = game.rng.int(2, 4);
  return bed;
}

// Ladybirds patrol: each one wanders, and once a day eats the aphids off
// a single infested bed. Returns the beds cleared, for the toast line.
export function ladybirdPatrol(game) {
  const cleared = [];
  for (const bird of game.ladybirds) {
    const infested = game.beds.filter((bed) => bed.crop && bed.crop.aphids > 0);
    if (infested.length === 0) break;
    const bed = game.rng.pick(infested);
    bed.crop.aphids = 0;
    cleared.push(bed);
    // The bird settles on the bed it just cleaned.
    bird.tx = bed.x + bed.w / 2;
    bird.ty = bed.y + bed.h / 2;
  }
  return cleared;
}

// Move every ladybird a little towards its target spot.
export function updateLadybirds(game, dt) {
  for (const bird of game.ladybirds) {
    const dx = bird.tx - bird.x;
    const dy = bird.ty - bird.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const speed = 26 * dt;
      bird.x += (dx / dist) * speed;
      bird.y += (dy / dist) * speed;
    } else if (game.rng.chance(0.002)) {
      // Wander to a new random bed now and then.
      const bed = game.rng.pick(game.beds);
      bird.tx = bed.x + game.rng.range(20, bed.w - 20);
      bird.ty = bed.y + game.rng.range(20, bed.h - 20);
    }
    bird.wing = (bird.wing + dt * 6) % (Math.PI * 2);
  }
}

// A new ladybird, bought at the stall, starts at the stall and picks a
// bed to patrol.
export function makeLadybird(game) {
  const bed = game.rng.pick(game.beds);
  return {
    x: 1080, y: 380,
    tx: bed.x + bed.w / 2, ty: bed.y + bed.h / 2,
    wing: 0,
  };
}
