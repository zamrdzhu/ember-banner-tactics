// Ember Banner — shared constants: board geometry, terrain table, unit classes.
// Everything balance-related lives here so rules.js and ai.js read one source of truth.

export const COLS = 14;
export const ROWS = 10;
export const TILE = 58;
export const BOARD_X = 22;
export const BOARD_Y = 86;
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const PANEL_X = 856;

// Terrain: move = movement points to enter (Infinity = impassable),
// def = flat damage reduction while standing there, avoid = hit-chance penalty
// for attackers shooting at a unit on it, heal = HP restored at activation start.
export const TERRAIN = {
  plain:   { name: 'Meadow',  move: 1,        def: 0, avoid: 0,  heal: 0, glyph: '' },
  road:    { name: 'Old Road', move: 1,       def: 0, avoid: 0,  heal: 0, glyph: '' },
  forest:  { name: 'Pinewood', move: 2,       def: 2, avoid: 20, heal: 0, glyph: 'DEF +2, avoid +20' },
  hill:    { name: 'High Hill', move: 2,      def: 2, avoid: 10, heal: 0, glyph: 'DEF +2, ranged ATK +2' },
  water:   { name: 'River',   move: Infinity, def: 0, avoid: 0,  heal: 0, glyph: 'Impassable' },
  bridge:  { name: 'Bridge',  move: 1,        def: 0, avoid: 0,  heal: 0, glyph: '' },
  village: { name: 'Village', move: 1,        def: 1, avoid: 10, heal: 4, glyph: 'DEF +1, heals 4' },
  keep:    { name: 'Ash Keep', move: 1,       def: 3, avoid: 15, heal: 3, glyph: 'DEF +3, heals 3' },
  peak:    { name: 'Crag',    move: Infinity, def: 0, avoid: 0,  heal: 0, glyph: 'Impassable' },
};

// Unit classes. range is [min, max] Manhattan distance. `kind` drives the
// silhouette render.js draws; `skill` feeds hit chance; `crit` is base crit %.
export const CLASSES = {
  knight:  { label: 'Knight',   weapon: 'Ember Sword', hp: 32, atk: 12, def: 6, mov: 4, spd: 7,  skill: 90, crit: 8,  range: [1, 1], kind: 'knight' },
  archer:  { label: 'Archer',   weapon: 'Yew Longbow', hp: 22, atk: 11, def: 3, mov: 4, spd: 10, skill: 94, crit: 14, range: [2, 3], kind: 'archer' },
  mage:    { label: 'Pyromancer', weapon: 'Cinder Staff', hp: 20, atk: 14, def: 2, mov: 3, spd: 8, skill: 88, crit: 10, range: [1, 2], kind: 'mage', splash: true },
  cavalry: { label: 'Cavalry',  weapon: 'Banner Lance', hp: 28, atk: 12, def: 4, mov: 6, spd: 12, skill: 88, crit: 10, range: [1, 1], kind: 'cavalry', charge: true },
  healer:  { label: 'Healer',   weapon: 'Dawn Mend',   hp: 22, atk: 0,  def: 3, mov: 4, spd: 9,  skill: 100, crit: 0, range: [1, 2], kind: 'healer', heals: 14 },
  axeman:  { label: 'Axeman',   weapon: 'Oaksplitter', hp: 30, atk: 14, def: 4, mov: 4, spd: 6,  skill: 82, crit: 16, range: [1, 1], kind: 'axeman' },
  brute:   { label: 'Brute',    weapon: 'Iron Club',   hp: 29, atk: 11, def: 4, mov: 3, spd: 5,  skill: 78, crit: 6,  range: [1, 1], kind: 'brute' },
  slinger: { label: 'Slinger',  weapon: 'River Stones', hp: 19, atk: 8, def: 2, mov: 4, spd: 11, skill: 84, crit: 10, range: [2, 3], kind: 'slinger' },
  shaman:  { label: 'Shaman',   weapon: 'Ash Hex',     hp: 20, atk: 10, def: 2, mov: 3, spd: 8,  skill: 84, crit: 8,  range: [1, 2], kind: 'shaman', splash: true },
  wolfrider: { label: 'Wolf Rider', weapon: 'Hooked Spear', hp: 23, atk: 9, def: 3, mov: 6, spd: 13, skill: 84, crit: 12, range: [1, 1], kind: 'wolfrider', charge: true },
  spearman: { label: 'Spear Raider', weapon: 'Ash Spear', hp: 24, atk: 9, def: 4, mov: 4, spd: 7, skill: 84, crit: 8, range: [1, 1], kind: 'spearman' },
  warlord: { label: 'Warlord',  weapon: 'Cinder Halberd', hp: 36, atk: 13, def: 6, mov: 3, spd: 6, skill: 88, crit: 12, range: [1, 2], kind: 'warlord', boss: true },
};

export const FACTION = {
  player: { name: 'Ember Banner', main: '#2f6fd0', dark: '#1d4a8f', light: '#9cc4ff', banner: '#f2b13c' },
  enemy:  { name: 'Ashfang Raiders', main: '#c73e33', dark: '#7e211a', light: '#ffb09a', banner: '#3a3f4a' },
};

export const ROUND_LIMIT = 14; // the raiders burn the village at the end of round 14
export const REINFORCE_ROUND = 4;
