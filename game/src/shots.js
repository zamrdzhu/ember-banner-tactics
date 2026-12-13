// Deterministic screenshot scenes (?shot=cover|enemy|victory|title). Each one
// arranges a real mid-battle state through the same state fields live play
// uses — positions, HP, queue, reachable set, forecast — so the screenshots
// are honest renders of the game's own code, just staged at a good moment.
import { forecast, reachableTiles } from './rules.js';

function place(G, name, x, y, hp = null) {
  const unit = G.units.find((u) => u.name === name);
  unit.x = x; unit.y = y; unit.rx = x; unit.ry = y;
  if (hp !== null) unit.hp = Math.min(hp, unit.maxHp);
  return unit;
}
function setQueue(G, names) {
  const ids = names.map((n) => G.units.find((u) => u.name === n).id);
  const rest = G.units.filter((u) => u.hp > 0 && !ids.includes(u.id)).map((u) => u.id);
  G.queue = [...ids, ...rest];
  G.turnIndex = 0;
  G.activeId = ids[0];
}

export function applyShot(name, api) {
  const { G, reset, log, banner, floater, burst } = api;
  if (name === 'title') {
    reset(true);
    return;
  }
  reset(false);
  G.mode = 'battle';

  if (name === 'cover') {
    // Round 3 at the bridge: Ilya has just stepped up and is about to splash
    // three raiders bunched on the crossing. Move range, targets and the
    // damage forecast are all on screen at once.
    G.round = 3;
    place(G, 'Captain Sera', 5, 3, 24);
    place(G, 'Tomas', 4, 5, 21);
    place(G, 'Wren', 3, 2);
    const ilya = place(G, 'Ilya', 5, 4, 19);
    ilya.movedTiles = 1;
    place(G, 'Rook', 4, 7);
    place(G, 'Mira', 3, 5, 17);
    const ghor = place(G, 'Ghor', 7, 4, 26);
    place(G, 'Dain', 7, 3, 20);
    place(G, 'Vess', 8, 3, 20);
    place(G, 'Brakka', 12, 1, 40);
    place(G, 'Snik', 10, 2);
    place(G, 'Yara', 9, 5, 18);
    place(G, 'Moss', 10, 7);
    place(G, 'Pell', 11, 5);
    setQueue(G, ['Ilya', 'Yara', 'Wren', 'Snik', 'Mira', 'Vess', 'Captain Sera', 'Dain']);
    for (const u of G.units) u.acted = ['Rook', 'Tomas', 'Ghor', 'Moss', 'Pell', 'Brakka'].includes(u.name);
    G.phase = 'choose-target';
    G.startPos = { x: 4, y: 4 };
    G.reachable = reachableTiles({ ...ilya, x: 4, y: 4 }, G.units);
    G.targets = [ghor, G.units.find((u) => u.name === 'Dain')];
    G.forecastTarget = ghor;
    G.forecast = forecast(ilya, ghor);
    G.cursor = { x: ghor.x, y: ghor.y };
    G.hint = 'Ilya — click a red raider to strike';
    log('Wren drops Snik to 12 HP from the pinewood.');
    log('Ghor lumbers onto the bridge, Dain at his shoulder.');
    log('Ilya steps up — cinder splash will catch them both.');
    return;
  }

  if (name === 'enemy') {
    // Round 4 at the southern ford: Yara's wolf rider has just charged Tomas,
    // reinforcements have arrived, and the danger zone is lit.
    G.round = 4;
    place(G, 'Captain Sera', 5, 4, 19);
    const tomas = place(G, 'Tomas', 5, 8, 12);
    const wren = place(G, 'Wren', 3, 6, 15);
    place(G, 'Ilya', 4, 4, 11);
    place(G, 'Rook', 4, 7, 22);
    place(G, 'Mira', 2, 5, 20);
    const yara = place(G, 'Yara', 6, 8, 18);
    place(G, 'Ghor', 7, 4, 14);
    place(G, 'Dain', 8, 4, 9);
    place(G, 'Vess', 9, 3, 20);
    place(G, 'Brakka', 11, 2, 40);
    place(G, 'Snik', 10, 5, 12);
    place(G, 'Moss', 9, 7, 25);
    place(G, 'Pell', 12, 5, 19);
    setQueue(G, ['Yara', 'Wren', 'Snik', 'Mira', 'Vess', 'Captain Sera', 'Dain', 'Ilya']);
    G.phase = 'enemy';
    G.cursor = { x: tomas.x, y: tomas.y };
    G.hint = 'Yara (Wolf Rider) is moving…';
    G.hint2 = 'Raider activation — hold the line';
    G.showDanger = true;
    api.computeDanger();
    banner('⚠ RAIDER TURN', 'Yara charges across the ford!', 10);
    floater(tomas, '-9', '#ffffff', true);
    floater(wren, 'cover!', '#cfd8e6', true);
    for (const f of G.floaters) { f.t = 4; f.life = 4.4; }
    burst(tomas, '#e04a3a', 16);
    yara.lungeDx = -1; yara.lungeDy = 0; yara.lunge = 0.18;
    tomas.flash = 0.22;
    log('Reinforcements! Kett and Ruva join the raiders.');
    log('Snik shoots at Wren — the pinewood saves her!');
    log('Yara charges Tomas for 9 (12 HP left)');
    return;
  }

  if (name === 'victory') {
    G.round = 7;
    place(G, 'Captain Sera', 8, 3, 16);
    place(G, 'Tomas', 9, 4, 9);
    place(G, 'Wren', 7, 2, 14);
    place(G, 'Ilya', 8, 5, 19);
    place(G, 'Rook', 10, 3, 20);
    place(G, 'Mira', 7, 4, 20);
    for (const u of G.units) if (u.faction === 'enemy') u.hp = 0;
    G.stats = { felled: 10, damageDealt: 214, healing: 36 };
    setQueue(G, ['Captain Sera', 'Wren', 'Mira', 'Ilya']);
    G.mode = 'victory';
    G.phase = 'idle';
    log('Brakka falls at the keep gate!');
    log('The raiders break and flee. The ford holds!');
  }
}
