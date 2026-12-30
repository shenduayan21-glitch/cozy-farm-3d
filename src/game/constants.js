export const SAVE_KEY = 'cozy_farm_3d_save_v3';

export const MAX_PLAYER_LEVEL = 30;
export const BARN_BASE_CAP = 30;
export const BARN_STEP_CAP = 20;
export const BARN_MAX_CAP = 200;

// Exact timer constants (seconds)
export const TRUCK_RETURN_SEC = 10;
export const TRUCK_SLOT_REFRESH_SEC = 120; // 2 min
export const BIKE_INTERVAL_SEC = 120;      // 2 min
export const VIP_UNLOCK_LEVEL = 3;
export const VIP_INTERVAL_SEC = 300;       // 5 min

export function barnCapacityForLevel(barnLevel) {
  return Math.min(BARN_MAX_CAP, BARN_BASE_CAP + (barnLevel - 1) * BARN_STEP_CAP);
}

export function barnUpgradeCost(barnLevel) {
  if (barnCapacityForLevel(barnLevel) >= BARN_MAX_CAP) return null;
  return {
    nail: barnLevel,
    log: barnLevel * 2,
    blueprint: barnLevel,
    coins: barnLevel * 100,
  };
}

export function xpForLevel(level) {
  return level * 100; // Lv 1 = 100 XP, Lv 2 = 200 XP, Lv 3 = 300 XP ...
}

// Upgrade materials stored inside the single Barn
export const MATERIALS = {
  nail: { id: 'nail', name: 'Nail', emoji: '🔩', desc: 'Barn upgrade nail (Khila)' },
  log: { id: 'log', name: 'Log', emoji: '🪵', desc: 'Timber log for Barn framing' },
  blueprint: { id: 'blueprint', name: 'Blueprint', emoji: '🗺️', desc: 'Simple map scrap piece' },
};

// Level-wise vegetables (Lv 1 to Lv 30)
export const CROPS = {
  wheat: { id: 'wheat', name: 'Wheat', emoji: '🌾', unlockLevel: 1, seedCost: 4, sellPrice: 12, xp: 2, growTime: 60, color: '#e8b94d' },
  corn: { id: 'corn', name: 'Corn', emoji: '🌽', unlockLevel: 3, seedCost: 8, sellPrice: 22, xp: 3, growTime: 120, color: '#facc15' },
  carrot: { id: 'carrot', name: 'Carrot', emoji: '🥕', unlockLevel: 5, seedCost: 14, sellPrice: 38, xp: 5, growTime: 300, color: '#f97316' },
  tomato: { id: 'tomato', name: 'Tomato', emoji: '🍅', unlockLevel: 7, seedCost: 22, sellPrice: 56, xp: 7, growTime: 360, color: '#ef4444' },
  potato: { id: 'potato', name: 'Potato', emoji: '🥔', unlockLevel: 10, seedCost: 30, sellPrice: 74, xp: 9, growTime: 480, color: '#c4a484' },
  chili: { id: 'chili', name: 'Chili', emoji: '🌶️', unlockLevel: 15, seedCost: 42, sellPrice: 105, xp: 12, growTime: 600, color: '#dc2626' },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', emoji: '🎃', unlockLevel: 20, seedCost: 58, sellPrice: 145, xp: 16, growTime: 840, color: '#ea580c' },
  sugarcane: { id: 'sugarcane', name: 'Sugarcane', emoji: '🎋', unlockLevel: 25, seedCost: 76, sellPrice: 192, xp: 20, growTime: 1080, color: '#84cc16' },
  saffron: { id: 'saffron', name: 'Saffron', emoji: '🌺', unlockLevel: 30, seedCost: 110, sellPrice: 280, xp: 28, growTime: 1320, color: '#a855f7' },
};

export const CROP_ORDER = ['wheat', 'corn', 'carrot', 'tomato', 'potato', 'chili', 'pumpkin', 'sugarcane', 'saffron'];

// Fruit Trees with time-gap harvests
export const TREES = {
  apple: { id: 'apple', name: 'Apple Tree', emoji: '🍎', produce: 'apple', unlockLevel: 6, cost: 160, sellPrice: 48, xp: 8, growTime: 360, pos: { x: -16.5, z: -13.5 } },
  banana: { id: 'banana', name: 'Banana Tree', emoji: '🍌', produce: 'banana', unlockLevel: 11, cost: 260, sellPrice: 68, xp: 11, growTime: 540, pos: { x: -20.5, z: -10.5 } },
  grapes: { id: 'grapes', name: 'Grape Vine', emoji: '🍇', produce: 'grapes', unlockLevel: 16, cost: 380, sellPrice: 95, xp: 15, growTime: 720, pos: { x: 19.5, z: -12.5 } },
  berries: { id: 'berries', name: 'Berry Bush', emoji: '🫐', produce: 'berries', unlockLevel: 21, cost: 520, sellPrice: 128, xp: 19, growTime: 900, pos: { x: 22.8, z: -8.2 } },
};

export const TREE_ORDER = ['apple', 'banana', 'grapes', 'berries'];

// Animal Feeds crafted at the Feed Mill (unlocks Lv 4 with Chicken!)
export const FEED_RECIPES = {
  chicken_feed: { id: 'chicken_feed', name: 'Chicken Feed', emoji: '🌽', output: 'chicken_feed', input: { corn: 3 }, time: 30, xp: 4, unlockLevel: 4 },
  cow_feed: { id: 'cow_feed', name: 'Cow Feed', emoji: '🌾', output: 'cow_feed', input: { wheat: 5 }, time: 45, xp: 6, unlockLevel: 7 },
  sheep_feed: { id: 'sheep_feed', name: 'Sheep Feed', emoji: '🥕', output: 'sheep_feed', input: { carrot: 5 }, time: 60, xp: 8, unlockLevel: 13 },
  pig_feed: { id: 'pig_feed', name: 'Pig Feed', emoji: '🍅', output: 'pig_feed', input: { tomato: 5 }, time: 75, xp: 10, unlockLevel: 17 },
};

// Animals — Feed required before every production cycle!
export const ANIMALS = {
  chicken: {
    id: 'chicken', name: 'Chicken', emoji: '🐔',
    unlockLevel: 4, cost: 140,
    feed: 'chicken_feed', produce: 'egg', produceName: 'Egg', produceEmoji: '🥚',
    sellPrice: 42, xp: 6, produceTime: 120, // 2 min
    maxBase: 2, // User requested: 2 initially!
    extraCapLevels: [9, 15, 22],
    pasture: { x: -16.0, z: -5.2, w: 6.8, d: 5.8 },
    glb: null,
  },
  cow: {
    id: 'cow', name: 'Cow', emoji: '🐮',
    unlockLevel: 7, cost: 340,
    feed: 'cow_feed', produce: 'milk', produceName: 'Milk', produceEmoji: '🥛',
    sellPrice: 92, xp: 10, produceTime: 240, // 4 min
    maxBase: 2,
    extraCapLevels: [12, 19, 26],
    pasture: { x: 16.5, z: -5.0, w: 8.6, d: 7.4 },
    glb: './models/animals/cow.glb',
  },
  sheep: {
    id: 'sheep', name: 'Sheep', emoji: '🐑',
    unlockLevel: 13, cost: 520,
    feed: 'sheep_feed', produce: 'wool', produceName: 'Wool', produceEmoji: '🧶',
    sellPrice: 145, xp: 14, produceTime: 360, // 6 min
    maxBase: 2,
    extraCapLevels: [18, 25],
    pasture: { x: -16.0, z: 5.0, w: 7.8, d: 6.8 },
    glb: './models/animals/sheep.glb',
  },
  pig: {
    id: 'pig', name: 'Pig', emoji: '🐷',
    unlockLevel: 17, cost: 680,
    feed: 'pig_feed', produce: 'truffle', produceName: 'Truffle', produceEmoji: '🍄',
    sellPrice: 195, xp: 18, produceTime: 480, // 8 min
    maxBase: 2,
    extraCapLevels: [23, 29],
    pasture: { x: 16.5, z: 5.5, w: 7.6, d: 6.8 },
    glb: './models/animals/pig.glb',
  },
};

export const ANIMAL_ORDER = ['chicken', 'cow', 'sheep', 'pig'];

export function getAnimalCap(type, playerLevel) {
  const def = ANIMALS[type];
  if (!def || playerLevel < def.unlockLevel) return 0;
  let cap = def.maxBase;
  for (const lv of def.extraCapLevels) if (playerLevel >= lv) cap++;
  return cap;
}

// Clickable 3D Production Machines
export const MACHINES = {
  feed_mill: {
    id: 'feed_mill', name: 'Feed Mill', emoji: '⚙️',
    unlockLevel: 4, buyCost: 120,
    pos: { x: -9.8, z: -13.2 },
    desc: 'Grinds crops into Chicken, Cow, Sheep & Pig feed bags.',
    recipes: Object.values(FEED_RECIPES),
  },
  bakery: {
    id: 'bakery', name: 'Bakery Oven', emoji: '🥖',
    unlockLevel: 2, buyCost: 150,
    pos: { x: 9.2, z: -13.2 },
    desc: 'Bakes fresh farm bread, corn muffins & pumpkin pies.',
    recipes: [
      { id: 'bread', name: 'Bread', emoji: '🍞', output: 'bread', input: { wheat: 3 }, time: 90, xp: 8, unlockLevel: 2 },
      { id: 'muffin', name: 'Corn Muffin', emoji: '🧁', output: 'muffin', input: { corn: 2, egg: 1 }, time: 150, xp: 14, unlockLevel: 5 },
      { id: 'pie', name: 'Apple Pie', emoji: '🥧', output: 'pie', input: { wheat: 2, apple: 2 }, time: 240, xp: 20, unlockLevel: 8 },
    ],
  },
  dairy: {
    id: 'dairy', name: 'Dairy Machine', emoji: '🧀',
    unlockLevel: 8, buyCost: 340,
    pos: { x: 13.6, z: -13.2 },
    desc: 'Churns fresh Milk into Butter, Cream & Farm Cheese.',
    recipes: [
      { id: 'butter', name: 'Butter', emoji: '🧈', output: 'butter', input: { milk: 2 }, time: 180, xp: 14, unlockLevel: 8 },
      { id: 'cheese', name: 'Cheese', emoji: '🧀', output: 'cheese', input: { milk: 3 }, time: 300, xp: 22, unlockLevel: 12 },
    ],
  },
  loom: {
    id: 'loom', name: 'Loom', emoji: '🧵',
    unlockLevel: 14, buyCost: 480,
    pos: { x: -13.8, z: 12.2 },
    desc: 'Weaves Sheep Wool into cozy Cloth & Scarves.',
    recipes: [
      { id: 'cloth', name: 'Wool Cloth', emoji: '🧣', output: 'cloth', input: { wool: 2 }, time: 240, xp: 20, unlockLevel: 14 },
      { id: 'sweater', name: 'Sweater', emoji: '🧶', output: 'sweater', input: { wool: 3 }, time: 360, xp: 28, unlockLevel: 19 },
    ],
  },
  winery: {
    id: 'winery', name: 'Wine Machine', emoji: '🍷',
    unlockLevel: 18, buyCost: 620,
    pos: { x: 14.2, z: 12.6 },
    desc: 'Presses Grapes, Berries & Apples into fine Wine & Juice.',
    recipes: [
      { id: 'apple_juice', name: 'Apple Juice', emoji: '🧃', output: 'apple_juice', input: { apple: 2 }, time: 180, xp: 16, unlockLevel: 18 },
      { id: 'grape_wine', name: 'Grape Wine', emoji: '🍷', output: 'grape_wine', input: { grapes: 3 }, time: 360, xp: 28, unlockLevel: 18 },
      { id: 'berry_wine', name: 'Berry Wine', emoji: '🍾', output: 'berry_wine', input: { berries: 3 }, time: 420, xp: 34, unlockLevel: 22 },
    ],
  },
};

export const MACHINE_ORDER = ['bakery', 'feed_mill', 'dairy', 'loom', 'winery'];

// Unified Barn Goods Dictionary (everything shares Single Barn!)
export const GOODS = {
  // Vegetables
  wheat: { name: 'Wheat', emoji: '🌾', sell: 12, cat: 'crop' },
  corn: { name: 'Corn', emoji: '🌽', sell: 22, cat: 'crop' },
  carrot: { name: 'Carrot', emoji: '🥕', sell: 38, cat: 'crop' },
  tomato: { name: 'Tomato', emoji: '🍅', sell: 56, cat: 'crop' },
  potato: { name: 'Potato', emoji: '🥔', sell: 74, cat: 'crop' },
  chili: { name: 'Chili', emoji: '🌶️', sell: 105, cat: 'crop' },
  pumpkin: { name: 'Pumpkin', emoji: '🎃', sell: 145, cat: 'crop' },
  sugarcane: { name: 'Sugarcane', emoji: '🎋', sell: 192, cat: 'crop' },
  saffron: { name: 'Saffron', emoji: '🌺', sell: 280, cat: 'crop' },
  // Fruits
  apple: { name: 'Apple', emoji: '🍎', sell: 48, cat: 'fruit' },
  banana: { name: 'Banana', emoji: '🍌', sell: 68, cat: 'fruit' },
  grapes: { name: 'Grapes', emoji: '🍇', sell: 95, cat: 'fruit' },
  berries: { name: 'Berries', emoji: '🫐', sell: 128, cat: 'fruit' },
  // Animal Produce
  egg: { name: 'Egg', emoji: '🥚', sell: 42, cat: 'produce' },
  milk: { name: 'Milk', emoji: '🥛', sell: 92, cat: 'produce' },
  wool: { name: 'Wool', emoji: '🧶', sell: 145, cat: 'produce' },
  truffle: { name: 'Truffle', emoji: '🍄', sell: 195, cat: 'produce' },
  // Feed Bags
  chicken_feed: { name: 'Chicken Feed', emoji: '🌾', sell: 18, cat: 'feed' },
  cow_feed: { name: 'Cow Feed', emoji: '🌾', sell: 32, cat: 'feed' },
  sheep_feed: { name: 'Sheep Feed', emoji: '🥕', sell: 65, cat: 'feed' },
  pig_feed: { name: 'Pig Feed', emoji: '🍅', sell: 92, cat: 'feed' },
  // Crafted Products
  bread: { name: 'Bread', emoji: '🍞', sell: 58, cat: 'craft' },
  muffin: { name: 'Corn Muffin', emoji: '🧁', sell: 118, cat: 'craft' },
  pie: { name: 'Apple Pie', emoji: '🥧', sell: 165, cat: 'craft' },
  butter: { name: 'Butter', emoji: '🧈', sell: 215, cat: 'craft' },
  cheese: { name: 'Cheese', emoji: '🧀', sell: 320, cat: 'craft' },
  cloth: { name: 'Wool Cloth', emoji: '🧣', sell: 340, cat: 'craft' },
  sweater: { name: 'Sweater', emoji: '🧶', sell: 510, cat: 'craft' },
  apple_juice: { name: 'Apple Juice', emoji: '🧃', sell: 148, cat: 'craft' },
  grape_wine: { name: 'Grape Wine', emoji: '🍷', sell: 360, cat: 'craft' },
  berry_wine: { name: 'Berry Wine', emoji: '🍾', sell: 490, cat: 'craft' },
  // Barn Upgrade Materials
  nail: { name: 'Nail', emoji: '🔩', sell: 60, cat: 'material' },
  log: { name: 'Log', emoji: '🪵', sell: 45, cat: 'material' },
  blueprint: { name: 'Blueprint', emoji: '🗺️', sell: 85, cat: 'material' },
};

// BIGGER 9x6 = 54 Farm Soil Plots across 6 expandable zones!
export const PLOT_SIZE = 2.4;
export const PLOT_GAP = 0.28;
export const PLOT_STEP = PLOT_SIZE + PLOT_GAP;
export const GRID_COLS = 9;
export const GRID_ROWS = 6;

export const ZONES = [
  { id: 0, name: 'Front Field', gx0: 0, gz0: 0, cols: 3, rows: 3, cost: 0, unlockLevel: 1 },
  { id: 1, name: 'Middle Patch', gx0: 3, gz0: 0, cols: 3, rows: 3, cost: 120, unlockLevel: 2 },
  { id: 2, name: 'East Plot', gx0: 6, gz0: 0, cols: 3, rows: 3, cost: 260, unlockLevel: 4 },
  { id: 3, name: 'West Meadow', gx0: 0, gz0: 3, cols: 3, rows: 3, cost: 420, unlockLevel: 8 },
  { id: 4, name: 'South Grove', gx0: 3, gz0: 3, cols: 3, rows: 3, cost: 640, unlockLevel: 12 },
  { id: 5, name: 'Grand Acres', gx0: 6, gz0: 3, cols: 3, rows: 3, cost: 920, unlockLevel: 18 },
];

export function plotToWorld(gx, gz) {
  const ox = -((GRID_COLS - 1) * PLOT_STEP) / 2;
  const oz = -((GRID_ROWS - 1) * PLOT_STEP) / 2 + 1.2;
  return { x: ox + gx * PLOT_STEP, z: oz + gz * PLOT_STEP };
}

export function getZoneForPlot(gx, gz) {
  return ZONES.find((z) => gx >= z.gx0 && gx < z.gx0 + z.cols && gz >= z.gz0 && gz < z.gz0 + z.rows);
}

export function getUnlocksAtLevel(level) {
  const list = [];
  if (level === VIP_UNLOCK_LEVEL) list.push('👑 VIP Golden Car Orders');
  for (const c of Object.values(CROPS)) if (c.unlockLevel === level) list.push(`${c.emoji} ${c.name}`);
  for (const t of Object.values(TREES)) if (t.unlockLevel === level) list.push(`${t.emoji} ${t.name}`);
  for (const a of Object.values(ANIMALS)) if (a.unlockLevel === level) list.push(`${a.emoji} ${a.name}`);
  for (const m of Object.values(MACHINES)) if (m.unlockLevel === level) list.push(`${m.emoji} ${m.name}`);
  for (const z of ZONES) if (z.unlockLevel === level && level > 1) list.push(`🔓 ${z.name}`);
  return list;
}

export function rollRandomMaterial() {
  const r = Math.random();
  if (r < 0.34) return { item: 'nail', qty: Math.random() < 0.35 ? 2 : 1 };
  if (r < 0.67) return { item: 'blueprint', qty: Math.random() < 0.35 ? 2 : 1 };
  return { item: 'log', qty: Math.random() < 0.45 ? 4 : 2 };
}

function getOrderablePool(level) {
  const pool = ['wheat'];
  if (level >= 2) pool.push('bread');
  if (level >= 3) pool.push('corn');
  if (level >= 4) pool.push('egg');
  if (level >= 5) pool.push('carrot');
  if (level >= 6) pool.push('apple');
  if (level >= 7) pool.push('tomato', 'milk');
  if (level >= 8) pool.push('butter');
  if (level >= 10) pool.push('potato');
  if (level >= 11) pool.push('banana');
  if (level >= 13) pool.push('wool');
  if (level >= 16) pool.push('grapes');
  if (level >= 17) pool.push('truffle');
  if (level >= 18) pool.push('grape_wine');
  if (level >= 20) pool.push('pumpkin');
  return pool;
}

const TRUCK_TITLES = [
  { title: 'Village Grocer', icon: '🧺' },
  { title: 'Town Bakery', icon: '🥖' },
  { title: 'Corner Cafe', icon: '☕' },
  { title: 'Harvest Inn', icon: '🍽️' },
  { title: 'Market Square', icon: '🏪' },
];

export function generateTruckOrder(level = 1) {
  const pool = getOrderablePool(level);
  const pick = TRUCK_TITLES[Math.floor(Math.random() * TRUCK_TITLES.length)];
  const count = level >= 5 && pool.length >= 2 ? 2 : 1;
  const chosen = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
  const needs = {};
  let base = 0;
  for (const g of chosen) {
    const qty = g === 'wheat' ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
    needs[g] = qty;
    base += (GOODS[g]?.sell || 12) * qty;
  }
  return {
    id: Math.random().toString(36).slice(2, 9),
    title: pick.title,
    icon: pick.icon,
    needs,
    reward: Math.round(base * 1.48),
    xp: Math.max(8, Math.round(6 + level * 2.5)),
  };
}

const ONLINE_NAMES = ['Aarav', 'Priya', 'Rohan', 'Ananya', 'Kabir', 'Meera', 'Vikram'];
export function generateOnlineOrder(level = 1) {
  const pool = getOrderablePool(level);
  const g = pool[Math.floor(Math.random() * pool.length)];
  const qty = g === 'wheat' ? 2 + Math.floor(Math.random() * 2) : 1 + (Math.random() > 0.6 ? 1 : 0);
  const base = (GOODS[g]?.sell || 12) * qty;
  return {
    id: Math.random().toString(36).slice(2, 9),
    customer: ONLINE_NAMES[Math.floor(Math.random() * ONLINE_NAMES.length)],
    needs: { [g]: qty },
    reward: Math.round(base * 1.75),
    xp: Math.max(10, Math.round(8 + level * 3)),
  };
}

export function generateVipOrder(level = 3) {
  const pool = getOrderablePool(level);
  const chosen = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(2, pool.length));
  const needs = {};
  let base = 0;
  for (const g of chosen) {
    const qty = g === 'wheat' ? 3 : 2;
    needs[g] = qty;
    base += (GOODS[g]?.sell || 12) * qty;
  }
  const matReward = rollRandomMaterial();
  return {
    id: Math.random().toString(36).slice(2, 9),
    guest: ['Royal Buyer', 'Town Architect', 'Estate Collector'][Math.floor(Math.random() * 3)],
    needs,
    coins: Math.round(base * 1.25),
    xp: Math.round(14 + level * 3),
    material: matReward, // { item: 'nail'|'log'|'blueprint', qty: 1|2|4 }
  };
}

export function formatTimer(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}:${String(r).padStart(2, '0')}` : `${r}s`;
}
