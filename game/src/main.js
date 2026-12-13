// Ember Banner — game state and turn flow. Units act one at a time in speed
// order (the turn-order panel), heroes and raiders interleaved. This module
// owns phases (choose-move → choose-action → choose-target), animation
// sequencing, combat presentation and win/lose checks; rules.js decides the
// numbers, ai.js plans raider activations, render.js draws everything.
import { REINFORCE_ROUND, ROUND_LIMIT, TILE, BOARD_X, BOARD_Y } from './config.js';
import { terrainInfo } from './map.js';
import { reinforcements, startingRosters, statsOf } from './units.js';
import { forecast, healAmount, inRange, makeRng, rangeTiles, reachableTiles, resolveStrike, unitAt } from './rules.js';
import { planActivation } from './ai.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);

const G = {
  mode: 'title', help: false, units: [], queue: [], turnIndex: 0, round: 1,
  activeId: null, phase: 'idle', cursor: { x: 3, y: 4 }, hover: null,
  reachable: null, targets: [], forecast: null, forecastTarget: null,
  inspect: null, log: [], floaters: [], particles: [], banner: null,
  hint: '', hint2: '', showDanger: false, danger: null,
  stats: { felled: 0, damageDealt: 0, healing: 0 },
  defeatReason: '', gen: 0, moveAnim: null, startPos: null, rng: makeRng(seed),
};
window.EMBERBANNER = G;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const active = () => G.units.find((u) => u.id === G.activeId) ?? null;
const alive = (faction) => G.units.filter((u) => u.hp > 0 && (!faction || u.faction === faction));

function log(line) {
  G.log.push(line);
  if (G.log.length > 30) G.log.shift();
  statusEl.textContent = line;
}
function banner(text, sub = '', life = 1.6) {
  G.banner = { text, sub, t: life, life };
}
function floater(unit, text, color, big = false) {
  G.floaters.push({ x: unit.x, y: unit.y, text, color, big, t: 1.5, life: 1.5 });
}
function burst(unit, color, count = 14) {
  const cx = BOARD_X + unit.x * TILE + TILE / 2;
  const cy = BOARD_Y + unit.y * TILE + TILE / 2;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    G.particles.push({
      x: cx, y: cy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      t: 0.7, life: 0.7, color, size: 2 + Math.random() * 3,
    });
  }
}

export function reset(toTitle = true) {
  G.gen++;
  G.units = startingRosters();
  G.round = 1;
  G.turnIndex = 0;
  G.queue = [];
  G.activeId = null;
  G.phase = 'idle';
  G.reachable = null;
  G.targets = [];
  G.forecast = null;
  G.forecastTarget = null;
  G.inspect = null;
  G.floaters = [];
  G.particles = [];
  G.banner = null;
  G.log = [];
  G.stats = { felled: 0, damageDealt: 0, healing: 0 };
  G.rng = makeRng(seed);
  G.mode = toTitle ? 'title' : 'battle';
  buildQueue();
  log('Raiders are crossing the ford. Hold the bridge!');
}

function buildQueue() {
  G.queue = alive()
    .sort((a, b) => statsOf(b).spd - statsOf(a).spd
      || (a.faction === b.faction ? a.name.localeCompare(b.name) : a.faction === 'player' ? -1 : 1))
    .map((u) => u.id);
  G.turnIndex = 0;
}

function startBattle() {
  reset(false);
  banner('⚑ DEFEND THE FORD', 'Fastest unit acts first — watch the turn order', 2.0);
  sfx.bell();
  beginActivation();
}

function computeDanger() {
  const tiles = new Map();
  for (const enemy of alive('enemy')) {
    for (const dest of reachableTiles(enemy, G.units).values()) {
      for (const t of rangeTiles(enemy, dest.x, dest.y)) tiles.set(`${t.x},${t.y}`, t);
    }
  }
  G.danger = [...tiles.values()];
}

function checkEnd() {
  const captain = G.units.find((u) => u.leader);
  if (alive('enemy').length === 0) {
    G.mode = 'victory';
    G.phase = 'idle';
    sfx.victory();
    log('The raiders break and flee. The ford holds!');
    return true;
  }
  if (captain.hp <= 0 || alive('player').length === 0) {
    G.mode = 'defeat';
    G.phase = 'idle';
    G.defeatReason = captain.hp <= 0 ? 'Captain Sera has fallen.' : 'Every hero has fallen.';
    sfx.defeat();
    return true;
  }
  if (G.round > ROUND_LIMIT) {
    G.mode = 'defeat';
    G.phase = 'idle';
    G.defeatReason = 'Round 14 ends — the raiders torch the village.';
    sfx.defeat();
    return true;
  }
  return false;
}

function beginActivation() {
  if (checkEnd()) return;
  while (G.turnIndex < G.queue.length) {
    const unit = G.units.find((u) => u.id === G.queue[G.turnIndex]);
    if (unit && unit.hp > 0) break;
    G.turnIndex++;
  }
  if (G.turnIndex >= G.queue.length) {
    G.round++;
    if (checkEnd()) return;
    if (G.round === REINFORCE_ROUND) {
      G.units.push(...reinforcements());
      banner('⚠ REINFORCEMENTS', 'More raiders slip from the north-east treeline!', 2.0);
      log('Reinforcements! Kett and Ruva join the raiders.');
    } else {
      banner(`ROUND ${G.round}`, G.round === ROUND_LIMIT ? 'Last round — finish it now!' : '', 1.3);
    }
    for (const u of G.units) u.acted = false;
    buildQueue();
    sfx.bell();
    beginActivation();
    return;
  }
  const unit = G.units.find((u) => u.id === G.queue[G.turnIndex]);
  G.activeId = unit.id;
  G.cursor = { x: unit.x, y: unit.y };
  G.inspect = null;
  G.forecast = null;
  G.forecastTarget = null;
  G.targets = [];
  unit.movedTiles = 0;
  const heal = terrainInfo(unit.x, unit.y).heal;
  if (heal > 0 && unit.hp < unit.maxHp) {
    const amount = Math.min(heal, unit.maxHp - unit.hp);
    unit.hp += amount;
    floater(unit, `+${amount}`, '#7dffb0');
    log(`${unit.name} recovers ${amount} HP on the ${terrainInfo(unit.x, unit.y).name.toLowerCase()}.`);
  }
  if (G.showDanger) computeDanger();
  if (unit.faction === 'player') {
    G.phase = 'choose-move';
    G.reachable = reachableTiles(unit, G.units);
    G.hint = `${unit.name} — click a blue tile to move`;
    G.hint2 = `${statsOf(unit).label} · MOV ${statsOf(unit).mov} · range ${statsOf(unit).range.join('–')} · Space to wait`;
  } else {
    G.phase = 'enemy';
    G.reachable = null;
    G.hint = `${unit.name} (${statsOf(unit).label}) is moving…`;
    G.hint2 = 'Raider activation — hold the line';
    runEnemy(unit, G.gen);
  }
}

function endActivation() {
  const unit = active();
  if (unit) unit.acted = true;
  G.turnIndex++;
  G.reachable = null;
  G.targets = [];
  G.forecast = null;
  G.forecastTarget = null;
  if (!checkEnd()) beginActivation();
}

// Slide a unit along a tile path; resolves when it arrives.
function animatePath(unit, path) {
  return new Promise((resolve) => {
    if (path.length <= 1) { unit.rx = unit.x; unit.ry = unit.y; resolve(); return; }
    G.moveAnim = { unit, path, seg: 0, t: 0, resolve };
  });
}

async function moveUnit(unit, path) {
  const dest = path[path.length - 1];
  unit.movedTiles = path.length - 1;
  await animatePath(unit, path);
  unit.x = dest[0];
  unit.y = dest[1];
  unit.rx = unit.x;
  unit.ry = unit.y;
}

function computeTargets(unit) {
  if (statsOf(unit).heals) {
    const allies = alive('player').filter((u) => u.hp < u.maxHp && (u === unit || inRange(unit, u)));
    if (allies.length) return allies;
  }
  return alive('enemy').filter((u) => inRange(unit, u));
}

async function playerMoveTo(node) {
  const unit = active();
  G.phase = 'animating';
  G.startPos = { x: unit.x, y: unit.y };
  await moveUnit(unit, node.path);
  G.targets = computeTargets(unit);
  G.phase = 'choose-action';
  const canHeal = G.targets.some((t) => t.faction === 'player');
  G.hint = G.targets.length
    ? (canHeal ? `${unit.name} — click a wounded ally to mend` : `${unit.name} — click a red raider to strike`)
    : `${unit.name} — no target in range`;
  G.hint2 = 'Wait to end activation · Esc / Undo to take the move back';
  sfx.select();
}

function setForecast(target) {
  const unit = active();
  if (!unit || !target || target.faction === 'player') {
    G.forecast = null;
    G.forecastTarget = target?.faction === 'player' ? target : null;
    if (target?.faction === 'player') {
      G.hint = `Mend ${target.name} for ${Math.min(healAmount(unit), target.maxHp - target.hp)} HP — click again`;
    }
    return;
  }
  G.forecastTarget = target;
  G.forecast = forecast(unit, target);
}

async function strikeSequence(attacker, defender, gen) {
  const kind = statsOf(attacker).kind;
  attacker.lungeDx = Math.sign(defender.x - attacker.x);
  attacker.lungeDy = Math.sign(defender.y - attacker.y);
  attacker.lunge = 0.32;
  if (kind === 'archer' || kind === 'slinger') sfx.bow();
  else if (kind === 'mage' || kind === 'shaman') sfx.spell();
  else sfx.sword();
  await sleep(240);
  if (gen !== G.gen) return;
  const events = resolveStrike(attacker, defender, G.units, G.rng);
  for (const ev of events) {
    if (ev.type === 'miss') {
      floater(ev.unit, ev.why, '#cfd8e6', true);
      sfx.miss();
      log(`${attacker.name} strikes at ${defender.name} — ${ev.why === 'cover!' ? 'the cover saves them!' : 'a miss!'}`);
    } else if (ev.type === 'death') {
      burst(ev.unit, ev.unit.faction === 'enemy' ? '#e06a55' : '#9cc4ff', 22);
      sfx.death();
      log(`${ev.unit.name} falls!`);
      if (ev.unit.faction === 'enemy') G.stats.felled++;
    } else {
      ev.unit.flash = 0.28;
      floater(ev.unit, ev.type === 'crit' ? `CRIT ${ev.amount}!` : `-${ev.amount}`,
        ev.type === 'crit' ? '#ffd24a' : ev.type === 'splash' ? '#ffb35c' : '#ffffff', ev.type === 'crit');
      burst(ev.unit, ev.type === 'splash' ? '#ff9a3c' : '#e04a3a', ev.type === 'crit' ? 20 : 10);
      if (attacker.faction === 'player') G.stats.damageDealt += ev.amount;
      if (ev.type !== 'splash') {
        log(`${attacker.name} hits ${defender.name} for ${ev.amount}${ev.type === 'crit' ? ' — critical!' : ''} (${defender.hp} HP left)`);
      }
    }
  }
  await sleep(520);
  if (gen !== G.gen || checkEnd()) return;
  // Counterattack: a surviving defender in range answers once.
  if (defender.hp > 0 && statsOf(defender).atk > 0 && inRange(defender, attacker)) {
    log(`${defender.name} counterattacks!`);
    await strikeOnce(defender, attacker, gen);
  }
}

async function strikeOnce(attacker, defender, gen) {
  attacker.lungeDx = Math.sign(defender.x - attacker.x);
  attacker.lungeDy = Math.sign(defender.y - attacker.y);
  attacker.lunge = 0.32;
  sfx.sword();
  await sleep(220);
  if (gen !== G.gen) return;
  for (const ev of resolveStrike(attacker, defender, G.units, G.rng)) {
    if (ev.type === 'miss') { floater(ev.unit, ev.why, '#cfd8e6', true); sfx.miss(); }
    else if (ev.type === 'death') {
      burst(ev.unit, '#9cc4ff', 22); sfx.death(); log(`${ev.unit.name} falls!`);
      if (ev.unit.faction === 'enemy') G.stats.felled++;
    } else {
      ev.unit.flash = 0.28;
      floater(ev.unit, `-${ev.amount}`, '#ffffff');
      burst(ev.unit, '#e04a3a', 10);
      log(`${attacker.name} counters ${defender.name} for ${ev.amount} (${defender.hp} HP left)`);
    }
  }
  await sleep(480);
}

async function playerStrike(target) {
  const unit = active();
  const gen = G.gen;
  G.phase = 'animating';
  G.forecast = null;
  if (target.faction === 'player') {
    const amount = Math.min(healAmount(unit), target.maxHp - target.hp);
    target.hp += amount;
    G.stats.healing += amount;
    floater(target, `+${amount}`, '#7dffb0', true);
    burst(target, '#7dffb0', 16);
    sfx.heal();
    log(`Mira mends ${target.name} for ${amount} HP.`);
    await sleep(600);
  } else {
    await strikeSequence(unit, target, gen);
  }
  if (gen === G.gen && G.mode === 'battle') endActivation();
}

async function runEnemy(unit, gen) {
  await sleep(650);
  if (gen !== G.gen || G.mode !== 'battle') return;
  const plan = planActivation(unit, G.units, G.round);
  if (plan.path.length > 1) {
    await moveUnit(unit, plan.path);
    if (gen !== G.gen) return;
    await sleep(180);
  }
  if (plan.target && plan.target.hp > 0) {
    await strikeSequence(unit, plan.target, gen);
  } else {
    log(`${unit.name} advances${plan.path.length > 1 ? '' : ' and holds position'}.`);
    await sleep(320);
  }
  if (gen === G.gen && G.mode === 'battle') endActivation();
}

// ------------------------------------------------------------------ input
const game = {
  state: G,
  onHover(tile) {
    G.hover = tile;
    if (tile) {
      G.cursor = tile;
      const unit = unitAt(G.units, tile.x, tile.y);
      G.inspect = unit && unit.id !== G.activeId ? unit : null;
      if ((G.phase === 'choose-action' || G.phase === 'choose-target') && unit && G.targets.includes(unit)) {
        setForecast(unit);
      }
    }
  },
  onClick(tile) {
    if (G.help) { G.help = false; return; }
    if (G.mode === 'title') { startBattle(); return; }
    if (G.mode === 'victory' || G.mode === 'defeat') { reset(true); return; }
    if (!tile || G.phase === 'animating' || G.phase === 'enemy') return;
    const unit = active();
    if (!unit || unit.faction !== 'player') return;
    G.cursor = tile;
    if (G.phase === 'choose-move') {
      const node = G.reachable?.get(`${tile.x},${tile.y}`);
      if (node) playerMoveTo(node);
      return;
    }
    if (G.phase === 'choose-action' || G.phase === 'choose-target') {
      const target = G.targets.find((t) => t.x === tile.x && t.y === tile.y);
      if (target) {
        if (G.phase === 'choose-target' && G.forecastTarget === target) playerStrike(target);
        else { G.phase = 'choose-target'; setForecast(target); sfx.select(); }
      }
    }
  },
  onConfirm(isSpace) {
    if (G.mode === 'title') { startBattle(); return; }
    if (G.mode === 'victory' || G.mode === 'defeat') { reset(true); return; }
    if (isSpace && G.phase === 'choose-move') { log(`${active()?.name} waits.`); endActivation(); return; }
    if (isSpace && (G.phase === 'choose-action' || G.phase === 'choose-target')) {
      log(`${active()?.name} waits.`); endActivation(); return;
    }
    game.onClick(G.cursor);
  },
  onCancel() {
    if (G.help) { G.help = false; return; }
    if (G.phase === 'choose-target') {
      G.phase = 'choose-action';
      G.forecast = null;
      G.forecastTarget = null;
      return;
    }
    if (G.phase === 'choose-action') game.onButton('undo');
  },
  onCursor(dir) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    G.cursor = {
      x: Math.max(0, Math.min(13, G.cursor.x + d[0])),
      y: Math.max(0, Math.min(9, G.cursor.y + d[1])),
    };
    game.onHover(G.cursor);
  },
  onButton(id) {
    const unit = active();
    if (id === 'danger') {
      G.showDanger = !G.showDanger;
      if (G.showDanger) computeDanger();
      sfx.select();
      return;
    }
    if (!unit || unit.faction !== 'player') return;
    if (id === 'wait' && G.phase !== 'animating' && G.phase !== 'enemy') {
      log(`${unit.name} waits.`);
      endActivation();
    } else if (id === 'attack' && G.targets.length) {
      G.phase = 'choose-target';
      setForecast(G.targets[0]);
      G.cursor = { x: G.targets[0].x, y: G.targets[0].y };
    } else if (id === 'undo' && G.startPos && G.phase !== 'animating') {
      unit.x = G.startPos.x; unit.y = G.startPos.y;
      unit.rx = unit.x; unit.ry = unit.y;
      unit.movedTiles = 0;
      G.targets = [];
      G.forecast = null;
      G.forecastTarget = null;
      G.phase = 'choose-move';
      G.reachable = reachableTiles(unit, G.units);
      G.hint = `${unit.name} — click a blue tile to move`;
    }
  },
  onAction(action) {
    if (action === 'help') G.help = !G.help;
    else if (action === 'mute') { setMuted(!isMuted()); log(isMuted() ? 'Sound off.' : 'Sound on.'); }
    else if (action === 'danger') game.onButton('danger');
    else if (action === 'restart') { reset(true); }
    else if (action === 'cycle-target' && G.targets.length) {
      const i = G.targets.indexOf(G.forecastTarget);
      const next = G.targets[(i + 1) % G.targets.length];
      G.phase = 'choose-target';
      setForecast(next);
      G.cursor = { x: next.x, y: next.y };
    }
  },
};
attachInput(canvas, game);

// ------------------------------------------------------------------- loop
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.moveAnim) {
    const anim = G.moveAnim;
    anim.t += dt * 6.5; // tiles per second
    while (anim.t >= 1 && anim.seg < anim.path.length - 1) {
      anim.t -= 1;
      anim.seg++;
      sfx.step();
    }
    const from = anim.path[anim.seg];
    const to = anim.path[Math.min(anim.seg + 1, anim.path.length - 1)];
    anim.unit.rx = from[0] + (to[0] - from[0]) * Math.min(1, anim.t);
    anim.unit.ry = from[1] + (to[1] - from[1]) * Math.min(1, anim.t);
    if (anim.seg >= anim.path.length - 1) {
      G.moveAnim = null;
      anim.resolve();
    }
  }
  for (const u of G.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
  }
  G.floaters = G.floaters.filter((f) => (f.t -= dt) > 0);
  G.particles = G.particles.filter((p) => {
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt;
    return p.t > 0;
  });
  if (G.banner && G.banner.t > 0) G.banner.t -= dt;
  drawScene(ctx, G, now / 1000);
  window.__SHOT_READY__ = true;
  requestAnimationFrame(tick);
}

reset(true);
const shot = params.get('shot');
if (shot) applyShot(shot, { G, reset, buildQueue, log, banner, floater, burst, computeDanger });
requestAnimationFrame(tick);
