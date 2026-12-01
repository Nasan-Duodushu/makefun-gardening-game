// The beds: soil, crops, growth, water, harvest and straw covers.
// One job: everything that happens inside a bed. The Game owns the
// calendar and the coins; this module owns the dirt.

import {
  BED_COLS, BED_ROWS, BED_W, BED_H, BED_GAP_X, BED_GAP_Y,
  BED_ORIGIN_X, BED_ORIGIN_Y, CROPS, SEASONS,
} from './config.js';

// Build the 4x3 bed grid. Decorations (pebbles, tufts) are placed by the
// seeded RNG so the same seed replays the same garden.
export function makeBeds(rng) {
  const beds = [];
  for (let row = 0; row < BED_ROWS; row++) {
    for (let col = 0; col < BED_COLS; col++) {
      const pebbles = [];
      for (let i = 0; i < 5; i++) {
        pebbles.push({ x: rng.range(8, BED_W - 8), y: rng.range(8, BED_H - 8), r: rng.range(2, 4) });
      }
      beds.push({
        col, row,
        x: BED_ORIGIN_X + col * (BED_W + BED_GAP_X),
        y: BED_ORIGIN_Y + row * (BED_H + BED_GAP_Y),
        w: BED_W, h: BED_H,
        tilled: false,
        moisture: 0, // 0 dry .. 1 soaked
        crop: null, // { id, progress, ripeDays, aphids, covered, enriched }
        enriched: false, // beans fed this soil: next crop grows 1.5x
        pebbles,
      });
    }
  }
  return beds;
}

export function bedAt(beds, x, y) {
  for (const bed of beds) {
    if (x >= bed.x && x <= bed.x + bed.w && y >= bed.y && y <= bed.y + bed.h) return bed;
  }
  return null;
}

// Growth stage of a crop: 0 seed, 1 sprout, 2 leafy, 3 flowering, 4 ripe.
export function growthStage(crop) {
  if (!crop) return -1;
  if (crop.progress >= 1) return 4;
  return Math.min(3, Math.floor(crop.progress * 4));
}

// Season factor for a crop: 2x in its favourite season, 0.5x in its
// hated one, 1x otherwise.
export function seasonFactor(cropId, seasonId) {
  const crop = CROPS[cropId];
  if (crop.favSeason === seasonId) return 2;
  if (crop.hatedSeason === seasonId) return 0.5;
  return 1;
}

// Marigolds protect their neighbours: a bed is warded when any adjacent
// bed (up/down/left/right) holds a living marigold.
export function isWarded(beds, bed) {
  for (const other of beds) {
    if (other === bed || !other.crop || other.crop.id !== 'marigold') continue;
    const dc = Math.abs(other.col - bed.col);
    const dr = Math.abs(other.row - bed.row);
    if (dc + dr === 1) return true;
  }
  return false;
}

export function tillBed(bed) {
  if (bed.tilled) return false;
  bed.tilled = true;
  bed.moisture = 0.25;
  return true;
}

export function sowBed(bed, cropId) {
  if (!bed.tilled || bed.crop) return false;
  bed.crop = { id: cropId, progress: 0, ripeDays: 0, aphids: 0, covered: false };
  return true;
}

// One pour of the can. Returns false when the bed is not thirsty.
export function waterBed(bed) {
  if (!bed.tilled) return false;
  if (bed.moisture >= 0.95) return false;
  bed.moisture = Math.min(1, bed.moisture + 0.5);
  return true;
}

// Rain soaks every tilled bed for free.
export function rainOn(beds) {
  for (const bed of beds) {
    if (bed.tilled) bed.moisture = 1;
  }
}

// Straw cover: protects the bed's crop from one frost night.
export function coverBed(bed) {
  if (!bed.tilled || !bed.crop || bed.crop.covered) return false;
  bed.crop.covered = true;
  return true;
}

// Harvest a ripe crop. Returns { kind, id, count } or null.
// A crop left ripe for a full extra day has gone to seed: harvesting it
// then yields 2 seeds of that crop instead of basket produce.
export function harvestBed(bed, game) {
  const crop = bed.crop;
  if (!crop || crop.progress < 1) return null;
  const def = CROPS[crop.id];
  if (crop.ripeDays >= 1) {
    game.seeds[crop.id] = (game.seeds[crop.id] || 0) + 2;
    bed.crop = null;
    return { kind: 'seeds', id: crop.id, count: 2 };
  }
  game.basket[crop.id] = (game.basket[crop.id] || 0) + 1;
  game.harvestsTotal += 1;
  game.harvestsThisSeason += 1;
  if (def.regrowDays > 0) {
    // Regrowing crops fruit again: back to flowering, not to seed.
    crop.progress = 0.75;
    crop.ripeDays = 0;
  } else {
    if (def.enrich) bed.enriched = true;
    bed.crop = null;
  }
  return { kind: 'produce', id: crop.id, count: 1 };
}

// The end-of-day tick: every crop grows (or wilts), moisture dries,
// ripe crops age towards seed. Returns a list of short event notes for
// the toast line.
export function endOfDay(beds, seasonId, raining, frostTonight) {
  const notes = [];
  for (const bed of beds) {
    const crop = bed.crop;
    if (crop) {
      if (frostTonight && !crop.covered) {
        // Frost kills the unprotected: sprouts and ripe fruit go first.
        const stage = growthStage(crop);
        if (stage <= 1 || stage === 4) {
          bed.crop = null;
          notes.push(`Frost took the ${CROPS[crop.id].name.toLowerCase()} in bed ${bed.row * BED_COLS + bed.col + 1}`);
          bed.moisture = Math.max(0, bed.moisture - 0.2);
          continue;
        }
      }
      if (crop.aphids > 0) {
        // Aphids eat the day's growth entirely.
      } else {
        const wet = bed.moisture > 0.25;
        let rate = (1 / CROPS[crop.id].growDays) * seasonFactor(crop.id, seasonId);
        if (!wet) rate *= 0.3;
        if (bed.enriched) rate *= 1.5;
        crop.progress = Math.min(1.15, crop.progress + rate);
        if (crop.progress >= 1) crop.ripeDays += 1;
        if (crop.progress >= 1 && bed.enriched) bed.enriched = false;
      }
      crop.covered = false; // a cover lasts one frost night
    }
    bed.moisture = Math.max(0, bed.moisture - (raining ? 0 : 0.4));
  }
  return notes;
}

// How a crop looks on the bed: stage shapes are drawn by render code in
// game.js from this data — a crop is a colour, a leaf colour and a stage.
export function cropDraw(crop) {
  const def = CROPS[crop.id];
  return { def, stage: growthStage(crop), aphids: crop.aphids, covered: crop.covered };
}

export function seasonOf(game) {
  return SEASONS[game.seasonIdx];
}
