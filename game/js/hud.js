// The HUD: everything drawn over the garden — the top bar with the
// season calendar and forecast, the bottom bar with seed packets and the
// basket, the market panel and the toast line. One job: the interface.
// Click zones are exported so game.js can hit-test them.

import {
  CROPS, CROP_ORDER, SEASONS, DAYS_PER_SEASON, PALETTE, PRICES,
} from './config.js';
import { dayLabel } from './seasons.js';
import { shelf } from './market.js';

export const TOP_BAR_H = 70;
export const BOTTOM_BAR_Y = 700;

// Seed packets along the bottom bar, one per crop, in key order.
export function packetRects() {
  const rects = {};
  CROP_ORDER.forEach((id, i) => {
    rects[id] = { x: 60 + i * 108, y: BOTTOM_BAR_Y + 14, w: 96, h: 72 };
  });
  return rects;
}

export const CAN_RECT = { x: 730, y: BOTTOM_BAR_Y + 14, w: 96, h: 72 };
export const HAND_RECT = { x: 838, y: BOTTOM_BAR_Y + 14, w: 96, h: 72 };
export const WELL_RECT = { x: 985, y: 120, w: 110, h: 110 };
export const STALL_RECT = { x: 955, y: 290, w: 270, h: 190 };

// The market panel sits centred over the garden while it is open.
export const MARKET_RECT = { x: 330, y: 130, w: 620, h: 500 };

export function marketItemRects() {
  const items = shelf();
  return items.map((item, i) => ({
    item,
    rect: { x: MARKET_RECT.x + 24, y: MARKET_RECT.y + 64 + i * 46, w: MARKET_RECT.w - 48, h: 38 },
  }));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// The top bar: season and day, the calendar strip (10 day cells, today
// ringed), the 3-day forecast with icons, coins and the festival goal.
export function drawTopBar(ctx, game) {
  const season = SEASONS[game.seasonIdx];
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, 1280, TOP_BAR_H);
  text(ctx, '🌱 The Gardener\'s Year', 16, 22, 20, PALETTE.hudText, 'left', true);
  text(ctx, dayLabel(game), 16, 50, 15, '#cfe8c0');
  // Calendar strip: one cell per day of the season.
  const cellW = 26;
  const startX = 330;
  for (let d = 1; d <= DAYS_PER_SEASON; d++) {
    const x = startX + (d - 1) * (cellW + 3);
    ctx.fillStyle = d === game.day ? '#ffd94a' : (d < game.day ? '#5a7a52' : '#3d5a3a');
    roundRect(ctx, x, 14, cellW, 26, 5);
    ctx.fill();
    text(ctx, String(d), x + cellW / 2, 28, 13, d === game.day ? '#2e2a1e' : '#e8f0e0', 'center', d === game.day);
  }
  text(ctx, season.festival, startX, 56, 13, '#ffd94a', 'left', true);
  // 3-day forecast: today + the next two days.
  const icons = { sun: '☀', rain: '☂', frost: '❄', cloud: '☁' };
  text(ctx, 'Forecast', 640, 22, 13, '#cfe8c0', 'left', true);
  game.forecast.forEach((w, i) => {
    const x = 640 + i * 52;
    ctx.fillStyle = i === 0 ? '#ffd94a' : '#3d5a3a';
    roundRect(ctx, x, 32, 44, 28, 6);
    ctx.fill();
    text(ctx, icons[w] || '?', x + 22, 47, 18, i === 0 ? '#2e2a1e' : '#e8f0e0', 'center');
  });
  // Coins and the festival quota.
  text(ctx, `🪙 ${game.coins}`, 900, 26, 20, '#ffd94a', 'left', true);
  const quota = season.quota;
  text(ctx, `Festival: ${game.harvestsThisSeason}/${quota} harvests`, 900, 52, 14, '#cfe8c0');
  text(ctx, `★ ${game.stars}`, 1170, 26, 20, '#ffd94a', 'left', true);
  text(ctx, `Harvests ${game.harvestsTotal}`, 1170, 52, 13, '#cfe8c0');
}

// The bottom bar: seed packets (key, colour dot, count, selected ring),
// the watering can with its level, the hand, the basket and supplies.
export function drawBottomBar(ctx, game) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, BOTTOM_BAR_Y, 1280, 100);
  const packets = packetRects();
  for (const id of CROP_ORDER) {
    const r = packets[id];
    const def = CROPS[id];
    const selected = game.player.tool === id;
    ctx.fillStyle = selected ? '#ffd94a' : '#fdf6e3';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.arc(r.x + 20, r.y + 22, 9, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.short || def.name, r.x + 36, r.y + 20, 12, '#2e2a1e', 'left', true);
    text(ctx, `${def.key} · ×${game.seeds[id] || 0} · ${def.sellPrice}c`, r.x + 12, r.y + 48, 11, '#5a5240');
  }
  // Watering can slot.
  ctx.fillStyle = game.player.tool === 'can' ? '#ffd94a' : '#fdf6e3';
  roundRect(ctx, CAN_RECT.x, CAN_RECT.y, CAN_RECT.w, CAN_RECT.h, 8);
  ctx.fill();
  text(ctx, '🪣 Can', CAN_RECT.x + 12, CAN_RECT.y + 20, 14, '#2e2a1e', 'left', true);
  const lvl = game.water / 10;
  ctx.fillStyle = '#bcd6e8';
  ctx.fillRect(CAN_RECT.x + 12, CAN_RECT.y + 44, 72, 10);
  ctx.fillStyle = '#4aa8e8';
  ctx.fillRect(CAN_RECT.x + 12, CAN_RECT.y + 44, 72 * lvl, 10);
  text(ctx, `${game.water}/10`, CAN_RECT.x + 12, CAN_RECT.y + 64, 11, '#5a5240');
  // Hand / trowel slot.
  ctx.fillStyle = game.player.tool === 'hand' ? '#ffd94a' : '#fdf6e3';
  roundRect(ctx, HAND_RECT.x, HAND_RECT.y, HAND_RECT.w, HAND_RECT.h, 8);
  ctx.fill();
  text(ctx, '✋ Hand', HAND_RECT.x + 12, HAND_RECT.y + 20, 14, '#2e2a1e', 'left', true);
  text(ctx, 'till · pick', HAND_RECT.x + 12, HAND_RECT.y + 48, 11, '#5a5240');
  // Basket + supplies.
  const basketCount = CROP_ORDER.reduce((s, id) => s + (game.basket[id] || 0), 0);
  text(ctx, `🧺 Basket ${basketCount}`, 970, BOTTOM_BAR_Y + 34, 16, PALETTE.hudText, 'left', true);
  text(ctx, `Straw ${game.straw} · 🐞 ${game.ladybirds.length}/${PRICES.maxLadybirds}`, 970, BOTTOM_BAR_Y + 62, 14, '#cfe8c0');
  text(ctx, 'M market · P pause · 1-6 seeds · 7 can · 0 hand', 970, BOTTOM_BAR_Y + 86, 11, '#9ab894');
}

// The market panel: shelf prices on top, the basket to sell below.
export function drawMarket(ctx, game) {
  const r = MARKET_RECT;
  ctx.fillStyle = 'rgba(20, 30, 20, 0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🧺 Market Stall', r.x + 24, r.y + 30, 22, PALETTE.ink, 'left', true);
  text(ctx, `🪙 ${game.coins} coins — click to buy, Esc to close`, r.x + r.w - 24, r.y + 30, 14, '#7a6a45', 'right');
  const items = marketItemRects();
  for (const { item, rect } of items) {
    const afford = game.coins >= item.price;
    ctx.fillStyle = afford ? '#eef3df' : '#e8dcc8';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    text(ctx, item.name, rect.x + 12, rect.y + 19, 15, PALETTE.ink, 'left', true);
    text(ctx, `${item.price} coins`, rect.x + rect.w - 12, rect.y + 19, 15, afford ? '#2e7d32' : '#a33', 'right', true);
  }
  // Basket rows with Sell buttons.
  const sellY = r.y + 64 + items.length * 46 + 12;
  text(ctx, 'Your basket — click Sell to cash in', r.x + 24, sellY, 15, PALETTE.ink, 'left', true);
  let row = 0;
  for (const id of CROP_ORDER) {
    const n = game.basket[id] || 0;
    if (n <= 0) continue;
    const y = sellY + 24 + row * 34;
    const def = CROPS[id];
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.arc(r.x + 36, y + 8, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${def.name} ×${n}`, r.x + 52, y + 9, 15, PALETTE.ink);
    text(ctx, `worth ${n * def.sellPrice}c`, r.x + 300, y + 9, 14, '#7a6a45');
    const btn = { x: r.x + r.w - 124, y, w: 100, h: 28 };
    ctx.fillStyle = '#2e7d32';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
    ctx.fill();
    text(ctx, 'Sell', btn.x + 50, btn.y + 15, 14, '#fff', 'center', true);
    row++;
  }
  if (row === 0) text(ctx, 'Basket is empty — harvest something ripe first.', r.x + 24, sellY + 30, 14, '#7a6a45');
  const allY = r.y + r.h - 52;
  const total = CROP_ORDER.reduce((s, id) => s + (game.basket[id] || 0) * CROPS[id].sellPrice, 0);
  if (total > 0) {
    ctx.fillStyle = '#2e7d32';
    roundRect(ctx, r.x + r.w - 224, allY, 200, 34, 6);
    ctx.fill();
    text(ctx, `Sell all · ${total}c`, r.x + r.w - 124, allY + 18, 15, '#fff', 'center', true);
  }
  text(ctx, 'Tip: rain waters free — check the forecast before you pour.', r.x + 24, r.y + r.h - 34, 13, '#7a6a45');
}

// Sell-button rects, recomputed to match drawMarket exactly.
export function marketSellButtons(game) {
  const items = shelf();
  const sellY = MARKET_RECT.y + 64 + items.length * 46 + 12;
  const buttons = [];
  let row = 0;
  for (const id of CROP_ORDER) {
    const n = game.basket[id] || 0;
    if (n <= 0) continue;
    const y = sellY + 24 + row * 34;
    buttons.push({ id, rect: { x: MARKET_RECT.x + MARKET_RECT.w - 124, y, w: 100, h: 28 } });
    row++;
  }
  const total = CROP_ORDER.reduce((s, id) => s + (game.basket[id] || 0) * CROPS[id].sellPrice, 0);
  if (total > 0) {
    buttons.push({
      id: '__all', rect: { x: MARKET_RECT.x + MARKET_RECT.w - 224, y: MARKET_RECT.y + MARKET_RECT.h - 52, w: 200, h: 34 },
    });
  }
  return buttons;
}

// Toasts: the latest message, fading, centred under the top bar.
export function drawToasts(ctx, game, now) {
  const live = game.toasts.filter((t) => now - t.at < 4200);
  if (live.length === 0) return;
  const t = live[live.length - 1];
  const age = now - t.at;
  ctx.globalAlpha = age > 3600 ? Math.max(0, 1 - (age - 3600) / 600) : 1;
  ctx.fillStyle = PALETTE.toast;
  const w = Math.min(720, 24 + t.text.length * 8.4);
  roundRect(ctx, 640 - w / 2, 78, w, 34, 17);
  ctx.fill();
  text(ctx, t.text, 640, 96, 15, '#fdf6e3', 'center');
  ctx.globalAlpha = 1;
}

export function pointIn(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
