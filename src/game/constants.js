export const SAVE_KEY = 'cozy_farm_3d_save_v2';

// Level-wise crop unlock tree (Hay Day style!)
export const CROPS = {
  wheat: {
    id: 'wheat', name: 'Wheat', emoji: '🌾',
    unlockLevel: 1,
    seedCost: 8, sellPrice: 24, xp: 14, growTime: 8,
    color: '#e8b94d',
  },
  corn: {
    id: 'corn', name: 'Corn', emoji: '🌽',
    unlockLevel: 3,
    seedCost: 18, sellPrice: 48, xp: 20, growTime: 12,
    color: '#facc15',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', emoji: '🥕',
    unlockLevel: 5,
    seedCost: 28, sellPrice: 72, xp: 26, growTime: 14,
    color: '#f97316',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', emoji: '🍅',
    unlockLevel: 7,
    seedCost: 42, sellPrice: 108, xp: 34, growTime: 18,
    color: '#ef4444',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', emoji: '🎃',
    unlockLevel: 12,
    seedCost: 70, sellPrice: 185, xp: 48, growTime: 24,
    color: '#ea580c',
  },
};

export const CROP_ORDER = ['wheat', 'corn', 'carrot', 'tomato', 'pumpkin'];

// Level-wise animal unlocks (Chicken strictly at Level 10!)
export const ANIMALS = {
  chicken: {
    id: 'chicken', name: 'Chicken', emoji: '🐔', produce: 'egg', produceName: 'Egg', produceEmoji: '🥚',
    unlockLevel: 10,
    cost: 160, sellPrice: 52, xp: 22, interval: 14, maxCount: 5,
    pasture: { x: -13.5, z: -7.5, w: 6.2, d: 5.4 },
    glb: null,
  },
  cow: {
    id: 'cow', name: 'Cow', emoji: '🐮', produce: 'milk', produceName: 'Milk', produceEmoji: '🥛',
    unlockLevel: 14,
    cost: 380, sellPrice: 128, xp: 36, interval: 20, maxCount: 4,
    pasture: { x: 13.5, z: -7.0, w: 8.2, d: 7.4 },
    glb: './models/animals/cow.glb',
  },
  sheep: {
    id: 'sheep', name: 'Sheep', emoji: '🐑', produce: 'wool', produceName: 'Wool', produceEmoji: '🧶',
    unlockLevel: 18,
    cost: 460, sellPrice: 148, xp: 42, interval: 18, maxCount: 4,
    pasture: { x: -13.5, z: 3.5, w: 7.4, d: 6.8 },
    glb: './models/animals/sheep.glb',
  },
  pig: {
    id: 'pig', name: 'Pig', emoji: '🐷', produce: 'truffle', produceName: 'Truffle', produceEmoji: '🍄',
    unlockLevel: 22,
    cost: 580, sellPrice: 195, xp: 52, interval: 22, maxCount: 4,
    pasture: { x: 13.5, z: 4.0, w: 7.2, d: 6.4 },
    glb: './models/animals/pig.glb',
  },
};

export const ANIMAL_ORDER = ['chicken', 'cow', 'sheep', 'pig'];

// Crafting Machines (Hay Day-style production buildings!)
export const MACHINES = {
  bakery: {
    id: 'bakery', name: 'Bakery Oven', emoji: '🥖',
    unlockLevel: 4, buyCost: 220,
    output: 'bread', outputName: 'Bread', outputEmoji: '🍞',
    input: { wheat: 2 }, craftTime: 10, xp: 28,
    pos: { x: 8.5, z: -12.6 },
  },
  juice_press: {
    id: 'juice_press', name: 'Juice Press', emoji: '🧃',
    unlockLevel: 9, buyCost: 380,
    output: 'juice', outputName: 'Fresh Juice', outputEmoji: '🧃',
    input: { carrot: 2 }, craftTime: 13, xp: 40,
    pos: { x: -8.5, z: -12.6 },
  },
  dairy_mill: {
    id: 'dairy_mill', name: 'Dairy Mill', emoji: '🧀',
    unlockLevel: 16, buyCost: 560,
    output: 'cheese', outputName: 'Cheese', outputEmoji: '🧀',
    input: { milk: 1 }, craftTime: 16, xp: 56,
    pos: { x: 11.4, z: -12.6 },
  },
};

export const MACHINE_ORDER = ['bakery', 'juice_press', 'dairy_mill'];

export const GOODS = {
  wheat: { name: 'Wheat', emoji: '🌾', sell: 24 },
  corn: { name: 'Corn', emoji: '🌽', sell: 48 },
  carrot: { name: 'Carrot', emoji: '🥕', sell: 72 },
  tomato: { name: 'Tomato', emoji: '🍅', sell: 108 },
  pumpkin: { name: 'Pumpkin', emoji: '🎃', sell: 185 },
  bread: { name: 'Bread', emoji: '🍞', sell: 85 },
  juice: { name: 'Fresh Juice', emoji: '🧃', sell: 195 },
  egg: { name: 'Egg', emoji: '🥚', sell: 52 },
  milk: { name: 'Milk', emoji: '🥛', sell: 128 },
  cheese: { name: 'Cheese', emoji: '🧀', sell: 240 },
  wool: { name: 'Wool', emoji: '🧶', sell: 148 },
  truffle: { name: 'Truffle', emoji: '🍄', sell: 195 },
};

export const PLOT_SIZE = 2.6;
export const PLOT_GAP = 0.3;
export const PLOT_STEP = PLOT_SIZE + PLOT_GAP;

export const ZONES = [
  { id: 0, name: 'Front Field', gx0: 0, gz0: 0, cols: 3, rows: 3, cost: 0, unlockLevel: 1 },
  { id: 1, name: 'Sunny Patch', gx0: 3, gz0: 0, cols: 3, rows: 3, cost: 140, unlockLevel: 2 },
  { id: 2, name: 'West Meadow', gx0: 0, gz0: 3, cols: 3, rows: 3, cost: 360, unlockLevel: 8 },
  { id: 3, name: 'East Orchard', gx0: 3, gz0: 3, cols: 3, rows: 3, cost: 680, unlockLevel: 15 },
];

export const GRID_COLS = 6;
export const GRID_ROWS = 6;

export function plotToWorld(gx, gz) {
  const ox = -((GRID_COLS - 1) * PLOT_STEP) / 2;
  const oz = -((GRID_ROWS - 1) * PLOT_STEP) / 2 + 1.0;
  return { x: ox + gx * PLOT_STEP, z: oz + gz * PLOT_STEP };
}

export function getZoneForPlot(gx, gz) {
  return ZONES.find((z) => gx >= z.gx0 && gx < z.gx0 + z.cols && gz >= z.gz0 && gz < z.gz0 + z.rows);
}

// Fast, satisfying level curve so players feel unlocks quickly!
export function xpForLevel(level) {
  return 40 + (level - 1) * 28;
}

export function getUnlocksAtLevel(level) {
  const unlocked = [];
  for (const c of Object.values(CROPS)) if (c.unlockLevel === level) unlocked.push(`${c.emoji} ${c.name}`);
  for (const a of Object.values(ANIMALS)) if (a.unlockLevel === level) unlocked.push(`${a.emoji} ${a.name}`);
  for (const m of Object.values(MACHINES)) if (m.unlockLevel === level) unlocked.push(`${m.emoji} ${m.name}`);
  for (const z of ZONES) if (z.unlockLevel === level && level > 1) unlocked.push(`🔓 ${z.name}`);
  if (level === 4) unlocked.push('💧 Watering Can Lv 2');
  if (level === 11) unlocked.push('💧 Auto-Irrigator Lv 3');
  return unlocked;
}

function getAvailableGoodsForLevel(level) {
  const pool = ['wheat'];
  if (level >= 3) pool.push('corn');
  if (level >= 4) pool.push('bread');
  if (level >= 5) pool.push('carrot');
  if (level >= 7) pool.push('tomato');
  if (level >= 9) pool.push('juice');
  if (level >= 10) pool.push('egg');
  if (level >= 12) pool.push('pumpkin');
  if (level >= 14) pool.push('milk');
  if (level >= 16) pool.push('cheese');
  if (level >= 18) pool.push('wool');
  if (level >= 22) pool.push('truffle');
  return pool;
}

const TRUCK_TITLES = [
  { title: "Village Grocer", icon: '🧺' },
  { title: "Baker's Cart", icon: '🥖' },
  { title: 'Town Market', icon: '🏪' },
  { title: 'Harvest Inn', icon: '🍽' },
  { title: 'School Lunch', icon: '🎒' },
];

export function generateTruckOrder(level = 1) {
  const pool = getAvailableGoodsForLevel(level);
  const pick = TRUCK_TITLES[Math.floor(Math.random() * TRUCK_TITLES.length)];
  const needs = {};
  const typesCount = level >= 5 && pool.length >= 2 ? 2 : 1;
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, typesCount);
  let base = 0;
  for (const g of shuffled) {
    const qty = g === 'wheat' ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
    needs[g] = qty;
    base += (GOODS[g]?.sell || 24) * qty;
  }
  return {
    id: Math.random().toString(36).slice(2, 9),
    title: pick.title,
    icon: pick.icon,
    needs,
    reward: Math.round(base * 1.48),
    xp: 28 + Math.round(level * 4),
  };
}

const ONLINE_CUSTOMERS = ['Aarav', 'Priya', 'Rohan', 'Ananya', 'Kabir', 'Meera', 'Vikram'];

export function generateOnlineOrder(level = 1) {
  const pool = getAvailableGoodsForLevel(level);
  const name = ONLINE_CUSTOMERS[Math.floor(Math.random() * ONLINE_CUSTOMERS.length)];
  const g = pool[Math.floor(Math.random() * pool.length)];
  const qty = g === 'wheat' ? 2 + Math.floor(Math.random() * 2) : 1 + (Math.random() > 0.55 ? 1 : 0);
  const base = (GOODS[g]?.sell || 24) * qty;
  return {
    id: Math.random().toString(36).slice(2, 9),
    customer: name,
    needs: { [g]: qty },
    reward: Math.round(base * 1.78), // High online delivery bonus!
    xp: 34 + Math.round(level * 5),
  };
}
