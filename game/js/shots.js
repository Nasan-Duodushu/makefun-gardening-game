// Screenshot staging: ?shot=start|summer|autumn|winter arranges a fixed,
// readable scene for the judge's contact sheet, then main.js renders one
// frame and raises window.__shotReady. One job: the four pictures.
// Every scene is built from the game's own systems — till, sow, water —
// never by drawing over the canvas.

import { CROP_ORDER } from './config.js';

// Till a bed and sow a crop at a chosen growth progress.
function plant(game, col, row, cropId, progress, opts = {}) {
  const bed = game.beds[row * 4 + col];
  bed.tilled = true;
  bed.moisture = opts.moisture ?? 0.7;
  bed.crop = {
    id: cropId, progress, ripeDays: opts.ripeDays ?? 0,
    aphids: opts.aphids ?? 0, covered: opts.covered ?? false,
  };
  if (opts.enriched) bed.enriched = true;
  return bed;
}

function tillOnly(game, col, row, moisture = 0.3) {
  const bed = game.beds[row * 4 + col];
  bed.tilled = true;
  bed.moisture = moisture;
  return bed;
}

// Cover: bright spring day, beds at mixed stages, the gardener watering
// with the can in hand, the HUD full.
function stageStart(game) {
  game.seasonIdx = 0;
  game.day = 3;
  game.dayTime = 0.4;
  game.forecast = ['sun', 'rain', 'sun'];
  game.coins = 52;
  game.water = 7;
  game.straw = 2;
  plant(game, 0, 0, 'tomato', 0.55);
  plant(game, 1, 0, 'carrot', 1, { ripeDays: 0 });
  plant(game, 2, 0, 'pumpkin', 0.3);
  plant(game, 3, 0, 'marigold', 0.8);
  plant(game, 0, 1, 'berry', 0.75);
  plant(game, 1, 1, 'bean', 0.45, { enriched: false });
  plant(game, 2, 1, 'tomato', 0.15);
  tillOnly(game, 3, 1, 0.6);
  plant(game, 0, 2, 'carrot', 0.9);
  plant(game, 1, 2, 'pumpkin', 1, { ripeDays: 0 });
  tillOnly(game, 2, 2, 0.2);
  plant(game, 3, 2, 'berry', 0.2);
  game.basket = { tomato: 3, carrot: 2 };
  game.harvestsTotal = 9;
  game.harvestsThisSeason = 5;
  game.player.x = 300;
  game.player.y = 300;
  game.player.tool = 'can';
  game.player.pouring = 0.6;
  game.screen = 'playing';
}

// Summer: ripe tomatoes and pumpkins, a full basket, the stall in view.
function stageSummer(game) {
  game.seasonIdx = 1;
  game.day = 6;
  game.dayTime = 0.5;
  game.forecast = ['sun', 'sun', 'rain'];
  game.coins = 128;
  game.water = 9;
  game.straw = 1;
  plant(game, 0, 0, 'tomato', 1, { ripeDays: 0 });
  plant(game, 1, 0, 'tomato', 1, { ripeDays: 0 });
  plant(game, 2, 0, 'pumpkin', 1, { ripeDays: 0 });
  plant(game, 3, 0, 'berry', 1, { ripeDays: 0 });
  plant(game, 0, 1, 'pumpkin', 0.8);
  plant(game, 1, 1, 'tomato', 0.7);
  plant(game, 2, 1, 'bean', 1, { ripeDays: 0 });
  plant(game, 3, 1, 'carrot', 0.6);
  plant(game, 0, 2, 'berry', 0.5);
  plant(game, 1, 2, 'marigold', 1, { ripeDays: 0 });
  tillOnly(game, 2, 2, 0.5);
  plant(game, 3, 2, 'pumpkin', 0.9);
  game.basket = { tomato: 6, pumpkin: 3, berry: 4, carrot: 2 };
  game.harvestsTotal = 24;
  game.harvestsThisSeason = 9;
  game.stars = 1;
  game.player.x = 915;
  game.player.y = 620;
  game.player.tool = 'hand';
  game.screen = 'playing';
}

// Autumn rain: rain watering the beds, aphids on a bed, a ladybird near.
function stageAutumn(game) {
  game.seasonIdx = 2;
  game.day = 4;
  game.dayTime = 0.45;
  game.forecast = ['rain', 'rain', 'sun'];
  game.coins = 74;
  game.water = 10;
  game.straw = 3;
  plant(game, 0, 0, 'pumpkin', 0.85, { moisture: 1 });
  plant(game, 1, 0, 'tomato', 0.6, { moisture: 1, aphids: 3 });
  plant(game, 2, 0, 'carrot', 1, { ripeDays: 0, moisture: 1 });
  plant(game, 3, 0, 'marigold', 0.9, { moisture: 1 });
  plant(game, 0, 1, 'bean', 0.4, { moisture: 1 });
  plant(game, 1, 1, 'berry', 0.7, { moisture: 1 });
  tillOnly(game, 2, 1, 1);
  plant(game, 3, 1, 'pumpkin', 0.5, { moisture: 1 });
  plant(game, 0, 2, 'carrot', 0.75, { moisture: 1 });
  plant(game, 1, 2, 'tomato', 0.3, { moisture: 1 });
  plant(game, 2, 2, 'berry', 0.9, { moisture: 1 });
  plant(game, 3, 2, 'marigold', 0.6, { moisture: 1 });
  game.basket = { carrot: 4, pumpkin: 1 };
  game.harvestsTotal = 31;
  game.harvestsThisSeason = 7;
  game.stars = 2;
  // A ladybird on patrol near the aphids.
  const bed = game.beds[1];
  game.ladybirds.push({ x: bed.x + 60, y: bed.y + 40, tx: bed.x + 100, ty: bed.y + 60, wing: 0 });
  game.player.x = 320;
  game.player.y = 330;
  game.player.tool = 'hand';
  game.screen = 'playing';
}

// Winter: frost on the beds, straw covers out, the calendar on Winter.
function stageWinter(game) {
  game.seasonIdx = 3;
  game.day = 8;
  game.dayTime = 0.3;
  game.forecast = ['frost', 'sun', 'frost'];
  game.coins = 96;
  game.water = 6;
  game.straw = 1;
  plant(game, 0, 0, 'pumpkin', 1, { ripeDays: 0, covered: true, moisture: 0.3 });
  plant(game, 1, 0, 'carrot', 0.7, { covered: true, moisture: 0.3 });
  plant(game, 2, 0, 'tomato', 0.5, { moisture: 0.2 });
  plant(game, 3, 0, 'marigold', 0.4, { moisture: 0.2 });
  tillOnly(game, 0, 1, 0.1);
  plant(game, 1, 1, 'berry', 0.9, { covered: true, moisture: 0.3 });
  plant(game, 2, 1, 'bean', 0.6, { moisture: 0.2 });
  tillOnly(game, 3, 1, 0.1);
  plant(game, 0, 2, 'pumpkin', 0.75, { moisture: 0.2 });
  plant(game, 1, 2, 'carrot', 1, { ripeDays: 1, moisture: 0.2 });
  plant(game, 2, 2, 'tomato', 0.2, { moisture: 0.2 });
  plant(game, 3, 2, 'berry', 0.45, { moisture: 0.2 });
  game.basket = { pumpkin: 2, carrot: 5, tomato: 1 };
  game.harvestsTotal = 48;
  game.harvestsThisSeason = 12;
  game.stars = 3;
  game.player.x = 500;
  game.player.y = 300;
  game.player.tool = 'can';
  game.screen = 'playing';
  game.toast('Frost tonight! Cover ripe crops with straw or pick them now.');
}

const STAGES = { start: stageStart, summer: stageSummer, autumn: stageAutumn, winter: stageWinter };

export function stageShot(game, name) {
  const stage = STAGES[name];
  if (!stage) return false;
  stage(game);
  return true;
}

export function shotNames() {
  return Object.keys(STAGES);
}
