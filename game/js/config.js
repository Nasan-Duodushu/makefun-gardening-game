// Sprout & Season — no, The Gardener's Year: shared constants, palette,
// crops, seasons, prices and layout. One job: the numbers every other
// module reads, so tuning the game means editing this file only.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const DAY_SECONDS = 30; // one garden day lasts 30 real seconds
export const DAYS_PER_SEASON = 10;
export const CAN_CAPACITY = 10; // pours the watering can holds
export const BED_COLS = 4;
export const BED_ROWS = 3;

// The garden beds: 4 columns x 3 rows, laid out in the left 2/3 of the
// canvas; the well and the market stall live on the right.
export const BED_W = 200;
export const BED_H = 150;
export const BED_GAP_X = 20;
export const BED_GAP_Y = 15;
export const BED_ORIGIN_X = 60;
export const BED_ORIGIN_Y = 95;

// Crops. growDays is days from sowing to ripe at full water in a neutral
// season. favSeason grows 2x, hatedSeason 0.5x. regrow: a ripe crop fruits
// again after regrowDays without re-sowing. companion: what the crop does
// for its neighbours. enrich: beans feed the soil, so the NEXT crop in
// that bed grows faster.
export const CROPS = {
  tomato: {
    id: 'tomato', name: 'Tomato', key: '1', seedPrice: 3, sellPrice: 6,
    growDays: 3, waterNeed: 2, favSeason: 'summer', hatedSeason: 'winter',
    regrowDays: 2, colour: '#e04a3a', leaf: '#3f8f3a',
    blurb: 'Fruits again after picking',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', key: '2', seedPrice: 2, sellPrice: 4,
    growDays: 2, waterNeed: 1, favSeason: 'spring', hatedSeason: 'winter',
    regrowDays: 0, colour: '#f08a1d', leaf: '#4a9a3f',
    blurb: 'Quick cash, pulls clean',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', key: '3', seedPrice: 4, sellPrice: 10,
    growDays: 4, waterNeed: 2, favSeason: 'autumn', hatedSeason: 'spring',
    regrowDays: 0, colour: '#e8862a', leaf: '#2f7d33',
    blurb: 'Slow, heavy, worth it',
  },
  berry: {
    id: 'berry', name: 'Berry', key: '4', seedPrice: 4, sellPrice: 8,
    growDays: 3, waterNeed: 1, favSeason: 'summer', hatedSeason: 'autumn',
    regrowDays: 2, colour: '#7a4fd0', leaf: '#3d7a37',
    blurb: 'Sweet, fruits again',
  },
  bean: {
    id: 'bean', name: 'Runner Bean', key: '5', seedPrice: 2, sellPrice: 5,
    growDays: 2, waterNeed: 1, favSeason: 'summer', hatedSeason: 'autumn',
    regrowDays: 0, colour: '#7fb069', leaf: '#2e6b2a', enrich: true, short: 'Bean',
    blurb: 'Feeds the soil for the next crop',
  },
  marigold: {
    id: 'marigold', name: 'Marigold', key: '6', seedPrice: 2, sellPrice: 3,
    growDays: 2, waterNeed: 1, favSeason: 'spring', hatedSeason: 'winter',
    regrowDays: 0, colour: '#ffb400', leaf: '#3f7d2e', companion: true,
    blurb: 'Its neighbours never see aphids',
  },
};
export const CROP_ORDER = ['tomato', 'carrot', 'pumpkin', 'berry', 'bean', 'marigold'];

// Seasons in year order. Each ends in a festival with a harvest quota;
// meet it and the year earns a star and a coin bonus.
export const SEASONS = [
  { id: 'spring', name: 'Spring', festival: 'Bloom Fair', quota: 6,
    grass: '#79c25f', sky: '#bfe8ff', soil: '#6b4a2f', accent: '#ff8fb3' },
  { id: 'summer', name: 'Summer', festival: 'Sun Fair', quota: 10,
    grass: '#6db84a', sky: '#8fd4ff', soil: '#7a5233', accent: '#ffb400' },
  { id: 'autumn', name: 'Autumn', festival: 'Harvest Fair', quota: 14,
    grass: '#b98a4a', sky: '#e8c890', soil: '#6e4e30', accent: '#e8862a' },
  { id: 'winter', name: 'Winter', festival: 'Hearth Fair', quota: 18,
    grass: '#dfe8ee', sky: '#cfdce8', soil: '#6b5138', accent: '#7fb2e8' },
];

export const PRICES = {
  straw: 2, // one straw cover, protects a bed from one frost night
  ladybird: 8, // one ladybird, patrols the garden eating aphids
  maxLadybirds: 3,
};

export const START = {
  coins: 40,
  seeds: { tomato: 2, carrot: 3, pumpkin: 1, berry: 1, bean: 2, marigold: 2 },
  straw: 1,
  ladybirds: 0,
};

// The watering can, the well and the stall: fixed spots on the right.
export const WELL = { x: 985, y: 120, w: 110, h: 110 };
export const STALL = { x: 955, y: 290, w: 270, h: 190 };
export const FENCE = { x: 40, y: 80, w: 1210, h: 610 };

export const PALETTE = {
  hud: '#2e4632',
  hudText: '#fdf6e3',
  panel: '#fdf6e3',
  panelEdge: '#2e4632',
  ink: '#2e2a1e',
  tilled: '#5d4128',
  untilled: '#86a860',
  ripeGlow: '#ffd94a',
  water: '#4aa8e8',
  toast: '#2e4632',
};
