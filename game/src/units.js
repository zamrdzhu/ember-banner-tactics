// Rosters: the six Ember Banner heroes who hold the ford, and the Ashfang
// raiders coming over it. Names, classes and starting tiles only — stats come
// from CLASSES in config.js so balance stays in one place.
import { CLASSES } from './config.js';

let nextId = 1;

export function makeUnit(name, cls, faction, x, y, opts = {}) {
  const base = CLASSES[cls];
  return {
    id: nextId++,
    name,
    cls,
    faction,
    x, y,
    // Render position in tile units; slides toward (x, y) during animation.
    rx: x, ry: y,
    hp: opts.hp ?? base.hp,
    maxHp: base.hp,
    acted: false,
    leader: !!opts.leader,
    boss: !!base.boss,
    movedTiles: 0, // tiles actually travelled this activation (cavalry charge)
    flash: 0,      // white hit-flash timer, seconds
    lunge: 0,      // attack lunge timer, seconds
    lungeDx: 0, lungeDy: 0,
    bobSeed: (nextId * 1.618) % (Math.PI * 2),
  };
}

export function statsOf(unit) {
  return CLASSES[unit.cls];
}

export function startingRosters() {
  nextId = 1;
  const player = [
    makeUnit('Captain Sera', 'knight', 'player', 3, 4, { leader: true }),
    makeUnit('Tomas', 'axeman', 'player', 2, 6),
    makeUnit('Wren', 'archer', 'player', 1, 3),
    makeUnit('Ilya', 'mage', 'player', 2, 4),
    makeUnit('Rook', 'cavalry', 'player', 3, 7),
    makeUnit('Mira', 'healer', 'player', 1, 5),
  ];
  const enemy = [
    makeUnit('Brakka', 'warlord', 'enemy', 12, 1),
    makeUnit('Ghor', 'brute', 'enemy', 9, 3),
    makeUnit('Snik', 'slinger', 'enemy', 10, 2),
    makeUnit('Vess', 'shaman', 'enemy', 11, 4),
    makeUnit('Yara', 'wolfrider', 'enemy', 9, 6),
    makeUnit('Dain', 'spearman', 'enemy', 8, 4),
    makeUnit('Moss', 'spearman', 'enemy', 10, 7),
    makeUnit('Pell', 'slinger', 'enemy', 12, 5),
  ];
  return [...player, ...enemy];
}

// Two more raiders slip in from the north-east treeline on REINFORCE_ROUND,
// so a passive turtle in the village gets punished.
export function reinforcements() {
  return [
    makeUnit('Kett', 'wolfrider', 'enemy', 13, 3),
    makeUnit('Ruva', 'brute', 'enemy', 13, 6),
  ];
}
