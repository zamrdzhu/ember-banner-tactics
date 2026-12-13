// Pure tactics rules: movement flood-fill with terrain costs, attack/heal
// ranges, damage + hit forecasts (the preview the player confirms against),
// and combat resolution with counterattacks, crits and mage splash.
// No rendering, no timers — main.js animates what these functions decide.
import { CLASSES, TERRAIN } from './config.js';
import { grid, inBounds, terrainAt } from './map.js';
import { statsOf } from './units.js';

export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const key = (x, y) => `${x},${y}`;

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) ?? null;
}

// Dijkstra over terrain costs. Enemy-occupied tiles block passage entirely;
// friendly tiles may be passed through but not stopped on. Returns a Map of
// "x,y" -> { x, y, cost, path } for every tile the unit can end its move on.
export function reachableTiles(unit, units) {
  const budget = statsOf(unit).mov;
  const best = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] }];
  best.set(key(unit.x, unit.y), queue[0]);
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = TERRAIN[grid[ny][nx]].move;
      if (step === Infinity) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.faction !== unit.faction) continue; // zone of control
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, [nx, ny]] };
      best.set(k, node);
      queue.push(node);
    }
  }
  // Cannot stop on a tile another unit holds (own start tile is fine).
  for (const [k, node] of best) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Every tile the unit could strike from a given tile (for range overlays).
export function rangeTiles(unit, fromX = unit.x, fromY = unit.y) {
  const [min, max] = statsOf(unit).range;
  const out = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= min && d <= max) out.push({ x, y });
    }
  }
  return out;
}

export function inRange(attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const [min, max] = statsOf(attacker).range;
  const d = manhattan(fromX, fromY, defender.x, defender.y);
  return d >= min && d <= max;
}

// The forecast panel's numbers. Terrain defense and avoid, hill bonus for
// ranged attackers, cavalry charge after a long ride, and the counterattack
// the defender would answer with (only if the attacker is inside its range).
export function forecast(attacker, defender, fromX = attacker.x, fromY = attacker.y, movedTiles = attacker.movedTiles) {
  const a = statsOf(attacker), d = statsOf(defender);
  const defTerrain = TERRAIN[terrainAt(defender.x, defender.y)];
  const atkTerrain = TERRAIN[terrainAt(fromX, fromY)];
  let atk = a.atk;
  if (a.charge && movedTiles >= 3) atk += 3;
  if (a.range[1] > 1 && terrainAt(fromX, fromY) === 'hill') atk += 2;
  const damage = Math.max(1, atk - d.def - defTerrain.def);
  const hit = clamp(a.skill - defTerrain.avoid - (defender.hp < defender.maxHp * 0.35 ? -5 : 0), 35, 100);
  const crit = a.crit + (terrainAt(fromX, fromY) === 'hill' ? 5 : 0);
  let counter = null;
  if (defender.hp - damage > 0 && d.atk > 0 && inRange(defender, { x: fromX, y: fromY })) {
    const cDamage = Math.max(1, d.atk - a.def - atkTerrain.def);
    counter = { damage: cDamage, hit: clamp(d.skill - atkTerrain.avoid, 35, 100), crit: d.crit };
  }
  return { damage, hit, crit, counter, lethal: damage >= defender.hp };
}

export function healAmount(healer) {
  return CLASSES[healer.cls].heals ?? 0;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Resolve one strike. `rng` is injected so shot scenes stay deterministic.
// Returns an event list main.js turns into floating numbers and log lines:
// { type: 'hit'|'miss'|'crit'|'splash'|'death', unit, amount }
export function resolveStrike(attacker, defender, units, rng) {
  const events = [];
  const f = forecast(attacker, defender);
  if (rng() * 100 >= f.hit) {
    events.push({ type: 'miss', unit: defender, amount: 0, why: TERRAIN[terrainAt(defender.x, defender.y)].avoid > 0 ? 'cover!' : 'miss!' });
    return events;
  }
  const crit = rng() * 100 < f.crit;
  const amount = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp = Math.max(0, defender.hp - amount);
  events.push({ type: crit ? 'crit' : 'hit', unit: defender, amount });
  if (statsOf(attacker).splash) {
    for (const other of units) {
      if (other.hp <= 0 || other === defender || other === attacker) continue;
      if (other.faction === attacker.faction) continue;
      if (manhattan(other.x, other.y, defender.x, defender.y) === 1) {
        const splash = Math.max(1, Math.round(amount / 3));
        other.hp = Math.max(0, other.hp - splash);
        events.push({ type: 'splash', unit: other, amount: splash });
        if (other.hp === 0) events.push({ type: 'death', unit: other, amount: 0 });
      }
    }
  }
  if (defender.hp === 0) events.push({ type: 'death', unit: defender, amount: 0 });
  return events;
}

// Seeded RNG (mulberry32) so a battle can be replayed from its seed.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
