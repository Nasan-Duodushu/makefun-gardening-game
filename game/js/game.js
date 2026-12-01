// The Gardener's Year — the game itself: state, the loop, the world
// drawing, clicks and keys, days, festivals and the year-end screen.
// One job: run the garden. The other modules own beds, seasons, pests,
// the market, the HUD and the sounds; this one wires them together.

import {
  VIEW_W, VIEW_H, DAY_SECONDS, DAYS_PER_SEASON, CROPS, CROP_ORDER,
  SEASONS, PALETTE, WELL, STALL, FENCE, START,
} from './config.js';
import { makeRng } from './random.js';
import {
  makeBeds, bedAt, tillBed, sowBed, waterBed, harvestBed, coverBed,
  rainOn, endOfDay, growthStage, cropDraw, seasonOf,
} from './garden.js';
import { makePlayer, selectTool, movePlayer, pourCan, refillCan } from './player.js';
import {
  makeForecast, advanceDay, festivalResult, todayWeather,
} from './seasons.js';
import { spawnAphids, ladybirdPatrol, updateLadybirds } from './pests.js';
import { buySeed, buyStraw, buyLadybird, sellCrop, sellAll } from './market.js';
import {
  TOP_BAR_H, BOTTOM_BAR_Y, packetRects, CAN_RECT, HAND_RECT,
  MARKET_RECT, marketItemRects, marketSellButtons,
  drawTopBar, drawBottomBar, drawMarket, drawToasts, pointIn,
} from './hud.js';
import { Sfx } from './audio.js';

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.seed = seed;
    this.rng = makeRng(seed);
    this.sfx = new Sfx();
    this.screen = 'title'; // title | playing | paused | yearend
    this.marketOpen = false;
    this.seasonIdx = 0;
    this.day = 1;
    this.dayTime = 0.35; // morning: the day is a third gone at dawn
    this.forecast = makeForecast(this.rng, 'spring');
    this.coins = START.coins;
    this.seeds = { ...START.seeds };
    this.straw = START.straw;
    this.water = 10;
    this.basket = {};
    this.harvestsTotal = 0;
    this.harvestsThisSeason = 0;
    this.soldTotal = 0;
    this.stars = 0;
    this.beds = makeBeds(this.rng);
    this.player = makePlayer();
    this.ladybirds = [];
    this.toasts = [];
    this.particles = [];
    this.rainDrops = [];
    this.birds = [];
    this.keys = new Set();
    this.mouse = { x: 0, y: 0 };
    this.last = performance.now();
    this.dayFlash = 0; // seconds left of the new-day banner
    this.festivalBanner = null; // { text, at } shown after a festival
    this.yearEnd = null;
    for (let i = 0; i < 40; i++) {
      this.rainDrops.push({ x: this.rng.range(0, VIEW_W), y: this.rng.range(0, VIEW_H), s: this.rng.range(6, 11) });
    }
    for (let i = 0; i < 3; i++) {
      this.birds.push({ x: this.rng.range(0, VIEW_W), y: this.rng.range(60, 160), vx: this.rng.range(18, 34), phase: this.rng.range(0, 6) });
    }
  }

  toast(text) {
    this.toasts.push({ text, at: performance.now() });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  start() {
    this.screen = 'playing';
    this.sfx.ensure();
    this.toast('Welcome to your allotment year — till a bed, sow a seed, keep the can full.');
  }

  restart() {
    const fresh = new Game(this.canvas, this.seed + 1);
    Object.assign(this, fresh);
    this.screen = 'playing';
  }

  // ---- the day ----

  endDay() {
    const season = seasonOf(this);
    const weather = todayWeather(this);
    const raining = weather === 'rain';
    const frostTonight = weather === 'frost';
    const notes = endOfDay(this.beds, season.id, raining, frostTonight);
    for (const note of notes) this.toast(note);
    if (raining) {
      rainOn(this.beds);
      this.toast('Rain soaked every bed — free water!');
    }
    if (frostTonight) {
      this.sfx.frost();
      this.toast('Frost tonight! Cover ripe crops with straw or pick them now.');
    }
    // Aphids arrive overnight; ladybirds clean up in the morning.
    const hit = spawnAphids(this);
    if (hit) this.toast(`Aphids on bed ${hit.row * 4 + hit.col + 1} — click them away!`);
    const cleared = ladybirdPatrol(this);
    if (cleared.length > 0) this.toast(`A ladybird ate the aphids off bed ${cleared[0].row * 4 + cleared[0].col + 1}.`);
    const { festival, yearEnd } = advanceDay(this);
    this.dayTime = 0;
    this.dayFlash = 2.5;
    if (festival) {
      const met = festivalResult(this, festival);
      this.festivalBanner = {
        text: met
          ? `${festival.festival} — quota met! ★ +15 coins`
          : `${festival.festival} — quota missed (${festival.quota} harvests needed)`,
        at: performance.now(),
      };
      if (met) this.sfx.festival();
    }
    if (yearEnd) {
      this.screen = 'yearend';
      const score = this.coins + this.harvestsTotal * 2 + this.stars * 25;
      this.yearEnd = {
        score, coins: this.coins, harvests: this.harvestsTotal, sold: this.soldTotal, stars: this.stars,
      };
      this.sfx.festival();
    }
    if (this.rng.chance(0.4)) this.sfx.chirp();
  }

  // ---- actions ----

  useToolOnBed(bed) {
    const p = this.player;
    if (p.tool === 'hand') {
      if (bed.crop && bed.crop.aphids > 0) {
        bed.crop.aphids = 0;
        this.sfx.pluck();
        this.toast('Shooed the aphids away.');
        return;
      }
      if (bed.crop && bed.crop.progress >= 1) {
        const got = harvestBed(bed, this);
        if (got) {
          this.sfx.pluck();
          this.burst(bed.x + bed.w / 2, bed.y + bed.h / 2, '#ffd94a');
          this.toast(got.kind === 'seeds'
            ? `Saved 2 ${CROPS[got.id].name} seeds from the seed heads.`
            : `Harvested 1 ${CROPS[got.id].name} into the basket.`);
        }
        return;
      }
      if (!bed.tilled) {
        tillBed(bed);
        this.sfx.dig();
        this.burst(bed.x + bed.w / 2, bed.y + bed.h / 2, '#8a6a45');
        return;
      }
      // Tilled, empty, no aphids: offer straw if a crop is not needed.
      this.toast('Pick a seed packet (1-6) to sow, or the can (7) to water.');
      return;
    }
    if (p.tool === 'can') {
      if (!bed.tilled) {
        this.toast('Till the bed first (hand, key 0).');
        this.sfx.error();
        return;
      }
      if (this.water <= 0) {
        this.toast('The can is empty — refill at the well, top right.');
        this.sfx.error();
        return;
      }
      if (!waterBed(bed)) {
        this.toast('That bed is soaked already.');
        return;
      }
      pourCan(this);
      this.sfx.pour();
      this.burst(bed.x + bed.w / 2, bed.y + 40, '#4aa8e8');
      return;
    }
    // A seed packet is in hand.
    const cropId = p.tool;
    if (!bed.tilled) {
      this.toast('Till the bed first (hand, key 0).');
      this.sfx.error();
      return;
    }
    if (bed.crop) {
      this.toast('Something already grows there.');
      this.sfx.error();
      return;
    }
    if ((this.seeds[cropId] || 0) <= 0) {
      this.toast(`No ${CROPS[cropId].name} seeds left — buy more at the stall (M).`);
      this.sfx.error();
      return;
    }
    this.seeds[cropId] -= 1;
    sowBed(bed, cropId);
    this.sfx.sow();
    this.burst(bed.x + bed.w / 2, bed.y + bed.h / 2, CROPS[cropId].leaf);
  }

  clickAt(x, y) {
    this.sfx.ensure();
    if (this.screen === 'title') { this.start(); return; }
    if (this.screen === 'yearend') { this.restart(); return; }
    if (this.screen !== 'playing') return;
    if (this.marketOpen) {
      // Inside the market panel: buy, sell, or close.
      if (!pointIn(MARKET_RECT, x, y)) { this.marketOpen = false; return; }
      for (const { item, rect } of marketItemRects()) {
        if (pointIn(rect, x, y)) {
          let msg = null;
          if (item.kind === 'seed') msg = buySeed(this, item.id);
          else if (item.kind === 'straw') msg = buyStraw(this);
          else if (item.kind === 'ladybird') msg = buyLadybird(this);
          if (msg) { this.toast(msg); this.sfx.coin(); }
          return;
        }
      }
      for (const btn of marketSellButtons(this)) {
        if (pointIn(btn.rect, x, y)) {
          const msg = btn.id === '__all' ? sellAll(this) : sellCrop(this, btn.id);
          if (msg) { this.toast(msg); this.sfx.coin(); }
          return;
        }
      }
      return;
    }
    // HUD clicks: seed packets, can, hand.
    const packets = packetRects();
    for (const id of CROP_ORDER) {
      if (pointIn(packets[id], x, y)) {
        this.player.tool = id;
        this.sfx.sow();
        return;
      }
    }
    if (pointIn(CAN_RECT, x, y)) { this.player.tool = 'can'; return; }
    if (pointIn(HAND_RECT, x, y)) { this.player.tool = 'hand'; return; }
    // The well refills the can.
    if (pointIn(WELL, x, y)) {
      refillCan(this);
      this.sfx.pour();
      this.toast('Can refilled at the well.');
      return;
    }
    // The stall opens the market.
    if (pointIn(STALL, x, y)) {
      this.marketOpen = true;
      this.sfx.coin();
      return;
    }
    // A bed: use the tool in hand.
    const bed = bedAt(this.beds, x, y);
    if (bed) {
      this.player.x = Math.max(bed.x - 30, Math.min(bed.x + bed.w + 30, x));
      this.player.y = bed.y + bed.h + 26;
      this.useToolOnBed(bed);
      return;
    }
    // Clicking a straw-covered bed with the hand removes nothing; straw is
    // applied with the C key on the bed under the cursor instead.
  }

  keyDown(code) {
    this.sfx.ensure();
    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) { this.start(); return; }
    if (this.screen === 'yearend' && code === 'Enter') { this.restart(); return; }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.marketOpen) { this.marketOpen = false; return; }
      if (this.screen === 'playing') this.screen = 'paused';
      else if (this.screen === 'paused') this.screen = 'playing';
      return;
    }
    if (this.screen !== 'playing') return;
    if (code === 'KeyM') { this.marketOpen = !this.marketOpen; return; }
    if (code === 'KeyC') {
      // Straw cover on the bed under the mouse.
      const bed = bedAt(this.beds, this.mouse.x, this.mouse.y);
      if (bed && bed.crop) {
        if (this.straw <= 0) { this.toast('No straw left — buy some at the stall (M).'); this.sfx.error(); return; }
        if (coverBed(bed)) {
          this.straw -= 1;
          this.sfx.sow();
          this.toast(`Straw over the ${CROPS[bed.crop.id].name.toLowerCase()} — safe from tonight's frost.`);
        } else {
          this.toast('That bed is already covered.');
        }
      }
      return;
    }
    if (selectTool(this.player, code.replace('Digit', ''))) return;
    if (code === 'Space') {
      const bed = bedAt(this.beds, this.mouse.x, this.mouse.y)
        || this.nearestBed();
      if (bed) this.useToolOnBed(bed);
      return;
    }
    this.keys.add(code);
  }

  keyUp(code) {
    this.keys.delete(code);
  }

  nearestBed() {
    let best = null;
    let bestD = Infinity;
    for (const bed of this.beds) {
      const cx = bed.x + bed.w / 2;
      const cy = bed.y + bed.h / 2;
      const d = Math.hypot(cx - this.player.x, cy - this.player.y);
      if (d < bestD) { bestD = d; best = bed; }
    }
    return bestD < 260 ? best : null;
  }

  burst(x, y, colour) {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x, y,
        vx: (this.rng.next() - 0.5) * 120,
        vy: -this.rng.range(20, 90),
        life: 0.7, colour,
      });
    }
  }

  // ---- update ----

  update(dt) {
    if (this.screen !== 'playing') return;
    movePlayer(this.player, this.keys, this.beds, dt);
    if (this.player.pouring > 0) this.player.pouring -= dt;
    updateLadybirds(this, dt);
    // Birds drift across the sky.
    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.phase += dt * 4;
      if (b.x > VIEW_W + 30) { b.x = -30; b.y = this.rng.range(60, 160); }
    }
    // Rain falls while the day is rainy.
    if (todayWeather(this) === 'rain') {
      for (const d of this.rainDrops) {
        d.y += d.s * 60 * dt;
        d.x -= d.s * 12 * dt;
        if (d.y > VIEW_H) { d.y = -10; d.x = this.rng.range(0, VIEW_W); }
      }
    }
    // Particles fade.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.dayFlash > 0) this.dayFlash -= dt;
    // The day clock.
    this.dayTime += dt / DAY_SECONDS;
    if (this.dayTime >= 1) this.endDay();
  }

  // ---- drawing ----

  draw() {
    const ctx = this.ctx;
    const season = seasonOf(this);
    // Sky.
    ctx.fillStyle = season.sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Grass.
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, TOP_BAR_H, VIEW_W, VIEW_H - TOP_BAR_H);
    // Sun or moon, in the garden's top-right corner — after the grass,
    // so it is not painted over.
    const sunX = 1190;
    const sunY = 102 + this.dayTime * 30;
    ctx.fillStyle = this.dayTime < 0.85 ? '#ffd94a' : '#f4f1de';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
    ctx.fill();
    // Birds.
    ctx.strokeStyle = '#2e4632';
    ctx.lineWidth = 2;
    for (const b of this.birds) {
      const flap = Math.sin(b.phase) * 4;
      ctx.beginPath();
      ctx.moveTo(b.x - 8, b.y);
      ctx.quadraticCurveTo(b.x, b.y - 6 - flap, b.x + 8, b.y);
      ctx.stroke();
    }
    // Grass tufts (seeded, so the same seed draws the same field).
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 60; i++) {
      const gx = (i * 197.3) % VIEW_W;
      const gy = TOP_BAR_H + 20 + ((i * 89.7) % (VIEW_H - TOP_BAR_H - 40));
      ctx.fillRect(gx, gy, 3, 8);
    }
    // Fence.
    ctx.strokeStyle = '#8a6a45';
    ctx.lineWidth = 5;
    ctx.strokeRect(FENCE.x, FENCE.y, FENCE.w, FENCE.h);
    // Beds.
    for (const bed of this.beds) this.drawBed(ctx, bed, season);
    // Well and stall.
    this.drawWell(ctx);
    this.drawStall(ctx);
    // Ladybirds.
    for (const bird of this.ladybirds) this.drawLadybird(ctx, bird);
    // The gardener.
    this.drawPlayer(ctx);
    // Particles.
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.7);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    // Rain streaks over everything.
    if (todayWeather(this) === 'rain' && this.screen === 'playing') {
      ctx.strokeStyle = 'rgba(120, 160, 220, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const d of this.rainDrops) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 4, d.y + 12);
      }
      ctx.stroke();
    }
    // Winter frost dusts the grass.
    if (season.id === 'winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < 40; i++) {
        const fx = (i * 251.7) % VIEW_W;
        const fy = TOP_BAR_H + ((i * 137.3) % 600);
        ctx.fillRect(fx, fy, 5, 2);
      }
    }
    // HUD.
    drawTopBar(ctx, this);
    drawBottomBar(ctx, this);
    drawToasts(ctx, this, performance.now());
    // New-day banner.
    if (this.dayFlash > 0 && this.screen === 'playing') {
      ctx.globalAlpha = Math.min(1, this.dayFlash);
      ctx.fillStyle = 'rgba(46,70,50,0.85)';
      ctx.fillRect(440, 300, 400, 64);
      ctx.fillStyle = '#fdf6e3';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${season.name} — Day ${this.day}`, 640, 332);
      ctx.globalAlpha = 1;
    }
    // Festival banner.
    if (this.festivalBanner && performance.now() - this.festivalBanner.at < 5000) {
      ctx.fillStyle = 'rgba(46,70,50,0.9)';
      const w = 60 + this.festivalBanner.text.length * 9;
      ctx.fillRect(640 - w / 2, 380, w, 44);
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.festivalBanner.text, 640, 402);
    }
    if (this.marketOpen) drawMarket(ctx, this);
    if (this.screen === 'title') this.drawTitle(ctx);
    if (this.screen === 'paused') this.drawPaused(ctx);
    if (this.screen === 'yearend') this.drawYearEnd(ctx);
  }

  drawBed(ctx, bed, season) {
    // Soil: darker when tilled, darker still when wet.
    ctx.fillStyle = bed.tilled ? season.soil : PALETTE.untilled;
    if (bed.tilled && bed.moisture > 0.25) ctx.fillStyle = PALETTE.tilled;
    ctx.beginPath();
    ctx.roundRect(bed.x, bed.y, bed.w, bed.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Furrows on tilled beds.
    if (bed.tilled) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 3;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(bed.x + 10, bed.y + (bed.h / 4) * i);
        ctx.lineTo(bed.x + bed.w - 10, bed.y + (bed.h / 4) * i);
        ctx.stroke();
      }
      for (const p of bed.pebbles) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.arc(bed.x + p.x, bed.y + p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!bed.crop) {
      if (!bed.tilled) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('untouched grass — till with ✋', bed.x + bed.w / 2, bed.y + bed.h / 2);
      }
      return;
    }
    const { def, stage, aphids, covered } = cropDraw(bed.crop);
    const cx = bed.x + bed.w / 2;
    const cy = bed.y + bed.h / 2 + 12;
    // Moisture sheen.
    if (bed.moisture > 0.6) {
      ctx.fillStyle = 'rgba(74,168,232,0.18)';
      ctx.beginPath();
      ctx.roundRect(bed.x + 6, bed.y + 6, bed.w - 12, bed.h - 12, 8);
      ctx.fill();
    }
    this.drawCrop(ctx, def, stage, cx, cy, bed);
    // Ripe glow + a light pill with the harvest note, so it reads on
    // dark soil.
    if (stage === 4) {
      ctx.strokeStyle = PALETTE.ripeGlow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 8);
      ctx.stroke();
      const label = bed.crop.ripeDays >= 1 ? 'GONE TO SEED · 2 seeds' : 'RIPE — click to harvest';
      ctx.fillStyle = 'rgba(253,246,227,0.92)';
      ctx.beginPath();
      ctx.roundRect(cx - 88, bed.y + 8, 176, 20, 10);
      ctx.fill();
      ctx.fillStyle = '#2e2a1e';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, bed.y + 19);
    }
    // Aphids: little dark dots crawling on the leaves.
    if (aphids > 0) {
      ctx.fillStyle = '#1d1d1d';
      for (let i = 0; i < aphids; i++) {
        const ax = cx - 24 + i * 16;
        const ay = cy - 18 + (i % 2) * 10;
        ctx.beginPath();
        ctx.arc(ax, ay, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#a33';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('APHIDS!', cx, bed.y + bed.h - 12);
    }
    // Straw cover.
    if (covered) {
      ctx.strokeStyle = '#e8c860';
      ctx.lineWidth = 5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(bed.x + 8, bed.y + 8, bed.w - 16, bed.h - 16, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(253,246,227,0.92)';
      ctx.beginPath();
      ctx.roundRect(cx - 72, bed.y + bed.h - 26, 144, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#7a5a20';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STRAW — frost-safe', cx, bed.y + bed.h - 16);
    }
    // Enriched soil: a small green sparkle.
    if (bed.enriched) {
      ctx.fillStyle = '#7fb069';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('✦ fed soil', bed.x + 8, bed.y + 16);
    }
  }

  // One crop, drawn by stage: seed dot, sprout, leafy bush, flowers,
  // then the ripe fruit itself.
  drawCrop(ctx, def, stage, cx, cy, bed) {
    ctx.fillStyle = def.leaf;
    ctx.strokeStyle = def.leaf;
    if (stage === 0) {
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath();
      ctx.arc(cx, cy + 10, 4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (stage === 1) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 12);
      ctx.quadraticCurveTo(cx - 4, cy - 2, cx - 12, cy - 10);
      ctx.moveTo(cx, cy + 12);
      ctx.quadraticCurveTo(cx + 4, cy - 2, cx + 12, cy - 10);
      ctx.stroke();
      return;
    }
    // Leafy bush: three overlapping circles.
    const r = stage === 2 ? 20 : 28;
    for (const [ox, oy, rr] of [[-14, 4, r * 0.8], [14, 4, r * 0.8], [0, -8, r]]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 3) {
      // Flowers: five white petals around a yellow centre.
      for (let i = 0; i < 4; i++) {
        const fx = cx - 18 + i * 12;
        const fy = cy - 14 + (i % 2) * 8;
        ctx.fillStyle = '#fff';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd94a';
        ctx.beginPath();
        ctx.arc(fx, fy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (stage === 4) {
      // Ripe fruit, drawn per crop.
      ctx.fillStyle = def.colour;
      if (def.id === 'pumpkin') {
        ctx.beginPath();
        ctx.ellipse(cx, cy + 6, 30, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b85c14';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 14);
        ctx.lineTo(cx, cy + 26);
        ctx.stroke();
      } else if (def.id === 'carrot') {
        for (const ox of [-16, 0, 16]) {
          ctx.beginPath();
          ctx.moveTo(cx + ox - 7, cy + 12);
          ctx.lineTo(cx + ox + 7, cy + 12);
          ctx.lineTo(cx + ox, cy - 12);
          ctx.closePath();
          ctx.fill();
        }
      } else if (def.id === 'bean') {
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.ellipse(cx - 20 + i * 10, cy + 4, 4, 9, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (def.id === 'marigold') {
        for (let i = 0; i < 4; i++) {
          const fx = cx - 18 + i * 12;
          ctx.beginPath();
          ctx.arc(fx, cy, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ff8c00';
          ctx.beginPath();
          ctx.arc(fx, cy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = def.colour;
        }
      } else {
        // Tomato / berry: a cluster of round fruit.
        for (const [ox, oy, rr] of [[-16, 6, 9], [0, -4, 10], [16, 6, 9], [-6, 12, 8], [10, 12, 8]]) {
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (bed.crop.ripeDays >= 1) {
        // Gone to seed: pale seed heads on stalks.
        ctx.strokeStyle = '#d8cfae';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const sx = cx - 16 + i * 16;
          ctx.beginPath();
          ctx.moveTo(sx, cy - 6);
          ctx.lineTo(sx, cy - 26);
          ctx.stroke();
          ctx.fillStyle = '#efe6c0';
          ctx.beginPath();
          ctx.arc(sx, cy - 28, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawWell(ctx) {
    ctx.fillStyle = '#8a6a45';
    ctx.beginPath();
    ctx.roundRect(WELL.x, WELL.y, WELL.w, WELL.h, 10);
    ctx.fill();
    ctx.fillStyle = '#2e5a7a';
    ctx.beginPath();
    ctx.ellipse(WELL.x + WELL.w / 2, WELL.y + WELL.h - 24, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4aa8e8';
    ctx.beginPath();
    ctx.ellipse(WELL.x + WELL.w / 2, WELL.y + WELL.h - 26, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WELL', WELL.x + WELL.w / 2, WELL.y + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('click: refill can', WELL.x + WELL.w / 2, WELL.y + 38);
  }

  drawStall(ctx) {
    ctx.fillStyle = '#a34d2d';
    ctx.beginPath();
    ctx.roundRect(STALL.x, STALL.y, STALL.w, STALL.h, 10);
    ctx.fill();
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#fdf6e3' : '#e04a3a';
      ctx.fillRect(STALL.x + i * 45, STALL.y, 45, 26);
    }
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MARKET STALL', STALL.x + STALL.w / 2, STALL.y + 58);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('seeds · straw · ladybirds', STALL.x + STALL.w / 2, STALL.y + 84);
    ctx.fillText('click to buy & sell  (M)', STALL.x + STALL.w / 2, STALL.y + 108);
    // Crates of produce.
    const colours = ['#e04a3a', '#f08a1d', '#7a4fd0'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#8a6a45';
      ctx.fillRect(STALL.x + 24 + i * 82, STALL.y + 128, 66, 40);
      ctx.fillStyle = colours[i];
      ctx.beginPath();
      ctx.arc(STALL.x + 44 + i * 82, STALL.y + 140, 9, 0, Math.PI * 2);
      ctx.arc(STALL.x + 62 + i * 82, STALL.y + 140, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawLadybird(ctx, bird) {
    const flap = Math.sin(bird.wing) * 3;
    ctx.fillStyle = '#d02020';
    ctx.beginPath();
    ctx.ellipse(bird.x, bird.y, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath();
    ctx.arc(bird.x + 6, bird.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bird.x - 4, bird.y - 4);
    ctx.lineTo(bird.x - 10, bird.y - 8 - flap);
    ctx.moveTo(bird.x - 4, bird.y + 4);
    ctx.lineTo(bird.x - 10, bird.y + 8 + flap);
    ctx.stroke();
  }

  drawPlayer(ctx) {
    const p = this.player;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    const x = p.x;
    const y = p.y + bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, p.y + 26, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: dungarees and shirt.
    ctx.fillStyle = '#3a6ea5';
    ctx.fillRect(x - 9, y - 2, 18, 24);
    ctx.fillStyle = '#e8b04b';
    ctx.fillRect(x - 9, y - 14, 18, 14);
    // Head and straw hat.
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath();
    ctx.arc(x, y - 20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c860';
    ctx.beginPath();
    ctx.ellipse(x, y - 26, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 6, y - 34, 12, 8);
    // The watering can, in hand, tilted while pouring.
    const canX = x + 16 * p.facing;
    const tilt = p.pouring > 0 ? -0.5 : -0.1;
    ctx.save();
    ctx.translate(canX, y + 4);
    ctx.rotate(tilt * p.facing);
    ctx.fillStyle = '#4aa8e8';
    ctx.beginPath();
    ctx.roundRect(-8, -6, 16, 12, 3);
    ctx.fill();
    ctx.fillRect(p.facing > 0 ? 6 : -14, -8, 8, 3);
    ctx.restore();
    // Pouring droplets.
    if (p.pouring > 0) {
      ctx.fillStyle = '#4aa8e8';
      for (let i = 0; i < 5; i++) {
        const dy = ((performance.now() / 12 + i * 14) % 60);
        ctx.beginPath();
        ctx.arc(canX + 12 * p.facing, y + 12 + dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Tool label above the gardener.
    ctx.fillStyle = '#2e2a1e';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = p.tool === 'can' ? '🪣 can' : p.tool === 'hand' ? '✋ hand' : `${CROPS[p.tool].name} seed`;
    ctx.fillText(label, x, y - 42);
  }

  drawTitle(ctx) {
    ctx.fillStyle = 'rgba(20, 30, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath();
    ctx.roundRect(290, 150, 700, 480, 16);
    ctx.fill();
    ctx.fillStyle = '#2e4632';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌱 The Gardener\'s Year', 640, 220);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#5a5240';
    ctx.fillText('One allotment. Four seasons. Four festivals to feed.', 640, 262);
    const lines = [
      'Till beds with the hand (0), sow seeds (1–6), water with the can (7).',
      'Rain waters free — read the 3-day forecast before you pour.',
      'Marigolds guard their neighbours from aphids; beans feed the soil.',
      'A ripe crop left a day goes to seed — pick it for 2 free seeds.',
      'Frost comes in winter: cover crops with straw (C) or harvest first.',
      'Sell at the stall (M). Meet each festival quota to earn a star.',
    ];
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#2e2a1e';
    lines.forEach((line, i) => ctx.fillText(line, 640, 310 + i * 30));
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.roundRect(520, 520, 240, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press Enter to begin', 640, 547);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(20, 30, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused — the garden waits', 640, 380);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8c0';
    ctx.fillText('Press P to carry on', 640, 420);
  }

  drawYearEnd(ctx) {
    const r = this.yearEnd;
    ctx.fillStyle = 'rgba(20, 30, 20, 0.65)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath();
    ctx.roundRect(340, 170, 600, 440, 16);
    ctx.fill();
    ctx.fillStyle = '#2e4632';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎉 The year is done!', 640, 230);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#5a5240';
    ctx.fillText('Four festivals, one allotment, a year of weather.', 640, 268);
    const rows = [
      `Festival stars  ${'★'.repeat(r.stars)}${'☆'.repeat(4 - r.stars)}`,
      `Harvests gathered  ${r.harvests}`,
      `Crops sold  ${r.sold}`,
      `Coins in the jar  ${r.coins}`,
      `Final score  ${r.score}`,
    ];
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#2e2a1e';
    rows.forEach((row, i) => ctx.fillText(row, 640, 320 + i * 36));
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.roundRect(500, 520, 280, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press Enter — garden again', 640, 545);
  }

  // ---- the loop ----

  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }
}
