// Enemy brain: one raider activation at a time. Each raider scores every
// (destination, target) pair it can reach — expected damage, kill bonus,
// focus on wounded heroes and the captain, terrain it would end on, and the
// counterattack it would eat — then takes the best. With no target in reach
// it advances on the nearest hero, preferring cover. Brakka holds the keep
// until a hero crosses the river or round 6, so the boss fight is a climax.
import { TERRAIN } from './config.js';
import { terrainAt } from './map.js';
import { forecast, inRange, manhattan, reachableTiles } from './rules.js';
import { statsOf } from './units.js';

export function planActivation(unit, units, round) {
  const heroes = units.filter((u) => u.hp > 0 && u.faction === 'player');
  const reach = reachableTiles(unit, units);
  const bossHolding = unit.boss && round < 6 &&
    !heroes.some((h) => h.x >= 7) && unit.hp === unit.maxHp;

  let best = null;
  for (const dest of reach.values()) {
    const moved = dest.path.length - 1;
    const cover = TERRAIN[terrainAt(dest.x, dest.y)];
    for (const target of heroes) {
      if (!inRange(unit, target, dest.x, dest.y)) continue;
      if (bossHolding && dest.x < 10) continue;
      const f = forecast(unit, target, dest.x, dest.y, moved);
      let score = f.damage * (f.hit / 100) * 10;
      if (f.lethal) score += 90;                       // finish a hero
      if (target.leader) score += 15;                  // hunt the captain
      score += (1 - target.hp / target.maxHp) * 14;    // focus the wounded
      if (target.cls === 'healer') score += 9;         // kill the medic
      score += cover.def * 4 + cover.avoid * 0.15;    // end in cover
      if (f.counter) score -= f.counter.damage * (f.counter.hit / 100) * 5;
      if (unit.hp <= 8 && f.counter && f.counter.damage >= unit.hp) score -= 60;
      if (!best || score > best.score) best = { score, dest, target };
    }
  }
  if (best) return { path: best.dest.path, target: best.target };

  // No strike available: close the distance, ending on defensive ground.
  let bestMove = null;
  for (const dest of reach.values()) {
    if (bossHolding && dest.x < 11) continue;
    const nearest = Math.min(...heroes.map((h) => manhattan(dest.x, dest.y, h.x, h.y)));
    const cover = TERRAIN[terrainAt(dest.x, dest.y)];
    // Ranged raiders keep their distance band instead of hugging heroes.
    const ideal = statsOf(unit).range[1] > 1 ? 2.5 : 1;
    let score = -Math.abs(nearest - ideal) * 10 + cover.def * 3 + cover.avoid * 0.1;
    if (terrainAt(dest.x, dest.y) === 'keep' || terrainAt(dest.x, dest.y) === 'village') score += 6;
    if (!bestMove || score > bestMove.score) bestMove = { score, dest };
  }
  return { path: bestMove ? bestMove.dest.path : [[unit.x, unit.y]], target: null };
}
