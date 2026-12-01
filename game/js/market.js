// The market stall: buy seeds, straw and ladybirds; sell the harvest.
// One job: the coins. Every function returns a short result string the
// Game shows as a toast, or null when the trade cannot happen.

import { CROPS, CROP_ORDER, PRICES } from './config.js';
import { makeLadybird } from './pests.js';

export function buySeed(game, cropId) {
  const def = CROPS[cropId];
  if (!def) return null;
  if (game.coins < def.seedPrice) return `Not enough coins for ${def.name} seeds (${def.seedPrice})`;
  game.coins -= def.seedPrice;
  game.seeds[cropId] = (game.seeds[cropId] || 0) + 1;
  return `Bought 1 ${def.name} seed · ${def.seedPrice} coins`;
}

export function buyStraw(game) {
  if (game.coins < PRICES.straw) return `Not enough coins for straw (${PRICES.straw})`;
  game.coins -= PRICES.straw;
  game.straw += 1;
  return `Bought 1 straw cover · ${PRICES.straw} coins`;
}

export function buyLadybird(game) {
  if (game.ladybirds.length >= PRICES.maxLadybirds) return 'Three ladybirds already patrol the garden';
  if (game.coins < PRICES.ladybird) return `Not enough coins for a ladybird (${PRICES.ladybird})`;
  game.coins -= PRICES.ladybird;
  game.ladybirds.push(makeLadybird(game));
  return 'A ladybird joins the garden patrol';
}

// Sell every harvested crop of one kind. Returns the coins earned.
export function sellCrop(game, cropId) {
  const count = game.basket[cropId] || 0;
  if (count <= 0) return null;
  const earned = count * CROPS[cropId].sellPrice;
  game.coins += earned;
  game.basket[cropId] = 0;
  game.soldTotal += count;
  return `Sold ${count} ${CROPS[cropId].name.toLowerCase()} for ${earned} coins`;
}

// Sell the whole basket at once.
export function sellAll(game) {
  let earned = 0;
  let count = 0;
  for (const cropId of CROP_ORDER) {
    const n = game.basket[cropId] || 0;
    if (n > 0) {
      earned += n * CROPS[cropId].sellPrice;
      count += n;
      game.basket[cropId] = 0;
    }
  }
  if (count === 0) return null;
  game.coins += earned;
  game.soldTotal += count;
  return `Sold the whole basket · ${count} crops, ${earned} coins`;
}

// The stall's shelf: what the panel lists, in order.
export function shelf() {
  const items = CROP_ORDER.map((id) => ({
    kind: 'seed', id, name: `${CROPS[id].name} seed`, price: CROPS[id].seedPrice,
  }));
  items.push({ kind: 'straw', id: 'straw', name: 'Straw cover', price: PRICES.straw });
  items.push({ kind: 'ladybird', id: 'ladybird', name: 'Ladybird', price: PRICES.ladybird });
  return items;
}
