export const SAVE_KEY = 'cozy_farm_3d_save_v1';

export const CROPS = {
  wheat: {
    id: 'wheat', name: 'Wheat', emoji: '🌾',
    seedCost: 10, sellPrice: 28, xp: 8, growTime: 10,
    color: '#e8b94d',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', emoji: '🥕',
    seedCost: 20, sellPrice: 52, xp: 12, growTime: 14,
    color: '#f97316',
  },
  corn: {
    id: 'corn', name: 'Corn', emoji: '🌽',
    seedCost: 35, sellPrice: 88, xp: 16, growTime: 18,
    color: '#facc15',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', emoji: '🍅',
    seedCost: 50, sellPrice: 125, xp: 20, growTime: 22,
    color: '#ef4444',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', emoji: '🎃',
    seedCost: 85, sellPrice: 215, xp: 30, growTime: 28,
    color: '#ea580c',
  },
};

export const CROP_ORDER = ['wheat', 'carrot', 'corn', 'tomato', 'pumpkin'];

export const ANIMALS = {
  chicken: {
    id: 'chicken', name: 'Chicken', emoji: '🐔', produce: 'egg', produceName: 'Egg', produceEmoji: '🥚',
    cost: 120, sellPrice: 36, xp: 10, interval: 14, maxCount: 5,
    pasture: { x: -13.5, z: -7.5, w: 6.2, d: 5.4 },
    glb: null,
  },
  sheep: {
    id: 'sheep', name: 'Sheep', emoji: '🐑', produce: 'wool', produceName: 'Wool', produceEmoji: '🧶',
    cost: 240, sellPrice: 72, xp: 16, interval: 18, maxCount: 4,
    pasture: { x: -13.5, z: 3.5, w: 7.4, d: 6.8 },
    glb: './models/animals/sheep.glb',
  },
  pig: {
    id: 'pig', name: 'Pig', emoji: '🐷', produce: 'truffle', produceName: 'Truffle', produceEmoji: '🍄',
    cost: 340, sellPrice: 105, xp: 22, interval: 22, maxCount: 4,
    pasture: { x: 13.5, z: 4.0, w: 7.2, d: 6.4 },
    glb: './models/animals/pig.glb',
  },
  cow: {
    id: 'cow', name: 'Cow', emoji: '🐮', produce: 'milk', produceName: 'Milk', produceEmoji: '🥛',
    cost: 420, sellPrice: 135, xp: 26, interval: 24, maxCount: 4,
    pasture: { x: 13.5, z: -7.0, w: 8.2, d: 7.4 },
    glb: './models/animals/cow.glb',
  },
};

export const ANIMAL_ORDER = ['chicken', 'sheep', 'pig', 'cow'];

export const GOODS = {
  wheat: { name: 'Wheat', emoji: '🌾', sell: 28 },
  carrot: { name: 'Carrot', emoji: '🥕', sell: 52 },
  corn: { name: 'Corn', emoji: '🌽', sell: 88 },
  tomato: { name: 'Tomato', emoji: '🍅', sell: 125 },
  pumpkin: { name: 'Pumpkin', emoji: '🎃', sell: 215 },
  egg: { name: 'Egg', emoji: '🥚', sell: 36 },
  wool: { name: 'Wool', emoji: '🧶', sell: 72 },
  truffle: { name: 'Truffle', emoji: '🍄', sell: 105 },
  milk: { name: 'Milk', emoji: '🥛', sell: 135 },
};

// 4 Farm Plot Zones (each 3x3 = 9 plots, total 36 plots!)
// Zone 0 & 1 unlocked at start (18 cozy starter plots); Zone 2 & 3 expandable!
export const PLOT_SIZE = 2.6;
export const PLOT_GAP = 0.3;
export const PLOT_STEP = PLOT_SIZE + PLOT_GAP;

export const ZONES = [
  { id: 0, name: 'Front Field', gx0: 0, gz0: 0, cols: 3, rows: 3, cost: 0 },
  { id: 1, name: 'Sunny Patch', gx0: 3, gz0: 0, cols: 3, rows: 3, cost: 0 },
  { id: 2, name: 'West Meadow', gx0: 0, gz0: 3, cols: 3, rows: 3, cost: 350 },
  { id: 3, name: 'East Orchard', gx0: 3, gz0: 3, cols: 3, rows: 3, cost: 650 },
];

export const GRID_COLS = 6;
export const GRID_ROWS = 6;

export function plotToWorld(gx, gz) {
  const ox = -((GRID_COLS - 1) * PLOT_STEP) / 2;
  const oz = -((GRID_ROWS - 1) * PLOT_STEP) / 2 + 1.2;
  return {
    x: ox + gx * PLOT_STEP,
    z: oz + gz * PLOT_STEP,
  };
}

export function getZoneForPlot(gx, gz) {
  return ZONES.find(
    (z) => gx >= z.gx0 && gx < z.gx0 + z.cols && gz >= z.gz0 && gz < z.gz0 + z.rows
  );
}

export const ORDER_TEMPLATES = [
  { title: "Baker's Cart", icon: '🥖', needs: { wheat: 3, egg: 1 }, bonusMult: 1.45, xp: 35 },
  { title: 'Village Stew', icon: '🍲', needs: { carrot: 2, tomato: 1 }, bonusMult: 1.5, xp: 45 },
  { title: 'Dairy Morning', icon: '🧀', needs: { milk: 1, wheat: 2 }, bonusMult: 1.5, xp: 50 },
  { title: 'Harvest Crate', icon: '🧺', needs: { corn: 2, carrot: 2 }, bonusMult: 1.52, xp: 55 },
  { title: 'Cozy Tailor', icon: '🧣', needs: { wool: 1, pumpkin: 1 }, bonusMult: 1.55, xp: 65 },
  { title: 'Chef Special', icon: '🍽', needs: { truffle: 1, tomato: 2 }, bonusMult: 1.6, xp: 75 },
  { title: 'Autumn Fair', icon: '🎪', needs: { pumpkin: 2, corn: 2, egg: 2 }, bonusMult: 1.62, xp: 90 },
  { title: 'Farm Breakfast', icon: '🥞', needs: { egg: 2, milk: 1 }, bonusMult: 1.48, xp: 48 },
];

export function generateOrder(level = 1) {
  const eligible = ORDER_TEMPLATES.filter((t) => {
    const keys = Object.keys(t.needs);
    if (level < 2 && keys.some((k) => ['pumpkin', 'truffle'].includes(k))) return false;
    return true;
  });
  const tpl = eligible[Math.floor(Math.random() * eligible.length)] || ORDER_TEMPLATES[0];
  let base = 0;
  for (const [k, q] of Object.entries(tpl.needs)) base += (GOODS[k]?.sell || 20) * q;
  return {
    id: Math.random().toString(36).slice(2, 9),
    title: tpl.title,
    icon: tpl.icon,
    needs: { ...tpl.needs },
    reward: Math.round(base * tpl.bonusMult),
    xp: tpl.xp,
  };
}

export function xpForLevel(level) {
  return 60 + (level - 1) * 45;
}
