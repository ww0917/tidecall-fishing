// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800, waterY: 250, dockEnd: 320 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One fishing day, in seconds: the 5:00 mission clock. */
export const DAY_SECONDS = 300;

/** Where the angler stands on the dock, and where the rod tip is. */
export const ANGLER = { x: 188, y: 246 };
export const ROD_TIP = { x: 298, y: 156 };

/** How many fish swim the lake at once; the pool is allocated once, at boot. */
export const FISH_POOL_SIZE = 12;

/** The lake's fish: name, rarity, value, weight, depth band, colour, speed and fight. */
export const SPECIES = [
  { id: 'bluegill', name: 'Bluegill', rarity: 'Common', rarityWeight: 10, value: 8, minW: 0.2, maxW: 0.6, minDepth: 285, maxDepth: 430, color: '#58b09a', belly: '#cfe8d8', speed: 36, stamina: 0.8, fight: 0.8 },
  { id: 'perch', name: 'Yellow Perch', rarity: 'Common', rarityWeight: 9, value: 14, minW: 0.3, maxW: 0.9, minDepth: 305, maxDepth: 490, color: '#e3b93c', belly: '#f4e3a1', speed: 44, stamina: 0.9, fight: 0.9 },
  { id: 'trout', name: 'Rainbow Trout', rarity: 'Uncommon', rarityWeight: 5, value: 28, minW: 0.5, maxW: 1.6, minDepth: 350, maxDepth: 570, color: '#e08bb0', belly: '#f6d7e2', speed: 60, stamina: 1.1, fight: 1.1 },
  { id: 'catfish', name: 'Channel Catfish', rarity: 'Uncommon', rarityWeight: 4, value: 45, minW: 1.0, maxW: 3.2, minDepth: 530, maxDepth: 730, color: '#7d6f92', belly: '#c9bed6', speed: 40, stamina: 1.4, fight: 1.2 },
  { id: 'salmon', name: 'Silver Salmon', rarity: 'Rare', rarityWeight: 1.6, value: 85, minW: 1.5, maxW: 3.5, minDepth: 410, maxDepth: 650, color: '#c3ccd9', belly: '#eef2f6', speed: 74, stamina: 1.5, fight: 1.4 },
  { id: 'koi', name: 'Golden Koi', rarity: 'Rare', rarityWeight: 1.2, value: 140, minW: 0.8, maxW: 2.0, minDepth: 285, maxDepth: 470, color: '#f0a13e', belly: '#ffe1a8', speed: 68, stamina: 1.7, fight: 1.6 },
];

/** Baits, chosen with 1 / 2 / 3: how they tilt which fish bites and how hard it fights. */
export const BAITS = {
  worm: { name: 'Worm', key: '1', desc: 'Balanced — every fish likes it.' },
  grub: { name: 'Grub', key: '2', desc: 'Bigger fish, longer wait, harder fight.' },
  shiny: { name: 'Shiny Lure', key: '3', desc: 'Rare fish can’t resist — but they fight wild.' },
};

/** Dockside shop: one-time upgrades bought with the coins your catches earn. */
export const SHOP_ITEMS = [
  { id: 'rod', name: 'Sturdy Rod', price: 60, desc: 'Wider safe tension zone; the line snaps less easily.' },
  { id: 'line', name: 'Braided Line', price: 45, desc: 'More time before a snap or an escape.' },
  { id: 'lure', name: 'Golden Lure', price: 80, desc: 'Rare fish bite three times as often.' },
  { id: 'charm', name: 'Lucky Charm', price: 35, desc: 'Every catch is worth 25% more.' },
];

/** The shop panel's geometry, shared by the renderer (draws it) and the input (clicks it). */
export const SHOP_LAYOUT = { x: 300, y: 110, w: 660, h: 540, rowY: 236, rowH: 84, rowGap: 8 };

/** Tension: the safe band, and where the line is in danger. */
export const TENSION = {
  safeLow: 0.3,
  safeHigh: 0.8,
  safeLowRod: 0.25,
  safeHighRod: 0.85,
  danger: 0.92,
  slack: 0.1,
  reelRate: 0.5,
  decayRate: 0.55,
  snapGrace: 0.5,
  snapGraceLine: 0.9,
  escapeGrace: 2.5,
  escapeGraceLine: 3.5,
};

export const PALETTE = {
  skyTop: '#2b1e4f',
  skyMid: '#c65d7b',
  skyLow: '#f2a65a',
  sun: '#ffd98a',
  hillFar: '#4a3560',
  hillNear: '#33244a',
  tree: '#241a38',
  waterTop: '#2a6b8a',
  waterDeep: '#0a2c44',
  waterLine: '#7fc4d8',
  dockWood: '#8a6b45',
  dockDark: '#6b4f33',
  dockLight: '#a8875e',
  panel: 'rgba(12, 20, 32, 0.82)',
  panelSolid: '#101c2a',
  text: '#f2ede2',
  muted: '#a8b8c4',
  gold: '#f2c94c',
  green: '#5ec98a',
  red: '#e5534b',
  line: '#e8e2d0',
  bobberRed: '#e5534b',
  bobberWhite: '#f4f1e6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best day's total is kept between visits (this browser only). */
export const BEST_KEY = 'tidecall.best';
