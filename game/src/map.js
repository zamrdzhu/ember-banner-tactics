// The battlefield: "the Ford at Emberfall". A river splits the map; the only
// crossings are the stone bridge (centre) and a shallow ford of road tiles in
// the south. Pinewoods and hills guard both banks, the village sits behind the
// player's line, and the Ash Keep anchors the raiders in the north-east.
// Legend: . meadow  = road  F forest  H hill  ~ river  B bridge  V village
//         K keep    ^ crag
import { COLS, ROWS, TERRAIN } from './config.js';

const LEGEND = {
  '.': 'plain', '=': 'road', F: 'forest', H: 'hill', '~': 'water',
  B: 'bridge', V: 'village', K: 'keep', '^': 'peak',
};

const ROWS_ART = [
  '..F...~~..F.KK',
  '.F.H..~~.F..K.',
  '....F.~~..H...',
  '.V....BB..F.H.',
  '..F.=.BB=.F...',
  '....=.~~..==F.',
  '.H..=.~~.H....',
  '..F.=.~~...F..',
  '....=====..H..',
  '.F...^~~..F...',
];

export const MAP_NAME = 'The Ford at Emberfall';
export const OBJECTIVE = 'Rout the raiders — drop Warlord Brakka';
export const grid = ROWS_ART.map((row) => [...row].map((ch) => LEGEND[ch] ?? 'plain'));

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}
export function terrainAt(x, y) {
  return inBounds(x, y) ? grid[y][x] : 'peak';
}
export function terrainInfo(x, y) {
  return TERRAIN[terrainAt(x, y)];
}
export function isPassable(x, y) {
  return inBounds(x, y) && TERRAIN[grid[y][x]].move !== Infinity;
}
// Deterministic per-tile hash so decoration (trees, waves, flowers) is stable
// between frames and identical in every screenshot.
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
