// Canvas renderer: terrain art, class silhouettes, range overlays, the
// turn-order panel, unit card, damage forecast and end screens. Pure drawing —
// it reads game state and never mutates it. Everything is vector shapes, so
// the game ships no image files and stays crisp at any window size.
import { BOARD_X, BOARD_Y, COLS, FACTION, PANEL_X, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { MAP_NAME, OBJECTIVE, grid, terrainInfo, tileHash } from './map.js';
import { statsOf } from './units.js';

const INK = '#f4ead2';
const DIM = '#b8ab8d';
const PANEL_BG = 'rgba(24,26,34,0.92)';
const GOLD = '#f2b13c';

export const tileCenter = (x, y) => ({ px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = PANEL_BG) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,177,60,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function hpBar(ctx, x, y, w, frac, h = 6) {
  ctx.fillStyle = 'rgba(10,10,14,0.75)';
  rr(ctx, x - 1, y - 1, w + 2, h + 2, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#f2b13c' : '#e04a3a';
  if (frac > 0) { rr(ctx, x, y, Math.max(3, w * frac), h, 2); ctx.fill(); }
}

// ---------------------------------------------------------------- terrain
function drawTerrain(ctx, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      const kind = grid[y][x];
      const checker = (x + y) % 2 === 0;
      // Meadow base under everything except open water.
      ctx.fillStyle = checker ? '#5d8a46' : '#548040';
      ctx.fillRect(px, py, TILE, TILE);
      const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
      if (kind === 'plain' || kind === 'forest' || kind === 'hill') {
        ctx.fillStyle = 'rgba(255,240,180,0.5)';
        for (let i = 0; i < 3; i++) {
          const fx = px + 8 + tileHash(x, y, 10 + i) * 42;
          const fy = py + 8 + tileHash(x, y, 20 + i) * 42;
          ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, 7); ctx.fill();
        }
      }
      if (kind === 'road' || kind === 'bridge') {
        ctx.fillStyle = kind === 'road' ? '#c2a06b' : '#8a6a44';
        ctx.fillRect(px, py + 10, TILE, TILE - 20);
        ctx.fillStyle = 'rgba(90,64,36,0.55)';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 14, py + 12 + h1 * 30, 8, 3);
        if (kind === 'bridge') {
          ctx.fillStyle = '#6e5233';
          for (let i = 0; i < 4; i++) ctx.fillRect(px + i * 15, py + 8, 3, TILE - 16);
          ctx.fillRect(px, py + 8, TILE, 4); ctx.fillRect(px, py + TILE - 12, TILE, 4);
        }
      }
      if (kind === 'water' || kind === 'bridge') {
        if (kind === 'water') {
          const grad = ctx.createLinearGradient(px, py, px, py + TILE);
          grad.addColorStop(0, '#2e6ea8'); grad.addColorStop(1, '#1f4e7d');
          ctx.fillStyle = grad;
          ctx.fillRect(px, py, TILE, TILE);
        }
        ctx.strokeStyle = 'rgba(190,225,255,0.65)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = py + 12 + i * 17 + Math.sin(time * 1.6 + x + i * 2) * 2;
          ctx.beginPath();
          ctx.moveTo(px + 6 + h2 * 10, wy);
          ctx.quadraticCurveTo(px + 22, wy - 5, px + 36, wy);
          ctx.quadraticCurveTo(px + 46, wy + 4, px + 54, wy);
          ctx.stroke();
        }
      }
      if (kind === 'forest') {
        const trees = [[16, 34, 1], [36, 26, 1.15], [27, 44, 0.85]];
        for (const [tx, ty, s] of trees) {
          ctx.fillStyle = '#5a4028';
          ctx.fillRect(px + tx - 2, py + ty, 4, 8);
          ctx.fillStyle = '#2c5a33';
          ctx.beginPath();
          ctx.moveTo(px + tx, py + ty - 26 * s);
          ctx.lineTo(px + tx - 12 * s, py + ty + 2);
          ctx.lineTo(px + tx + 12 * s, py + ty + 2);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#387047';
          ctx.beginPath();
          ctx.moveTo(px + tx, py + ty - 26 * s);
          ctx.lineTo(px + tx - 7 * s, py + ty - 6);
          ctx.lineTo(px + tx + 7 * s, py + ty - 6);
          ctx.closePath(); ctx.fill();
        }
      }
      if (kind === 'hill') {
        ctx.fillStyle = '#8a9a58';
        ctx.beginPath(); ctx.ellipse(px + 29, py + 40, 26, 15, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(70,80,40,0.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(px + 29, py + 40, 17, 9, 0, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#a8b878';
        ctx.beginPath(); ctx.ellipse(px + 29, py + 27, 9, 5, 0, Math.PI, 0); ctx.fill();
      }
      if (kind === 'peak') {
        ctx.fillStyle = '#7c828e';
        ctx.beginPath();
        ctx.moveTo(px + 29, py + 4); ctx.lineTo(px + 6, py + 52); ctx.lineTo(px + 52, py + 52);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d636e';
        ctx.beginPath();
        ctx.moveTo(px + 29, py + 4); ctx.lineTo(px + 29, py + 52); ctx.lineTo(px + 52, py + 52);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#eef3f8';
        ctx.beginPath();
        ctx.moveTo(px + 29, py + 4); ctx.lineTo(px + 21, py + 18); ctx.lineTo(px + 37, py + 18);
        ctx.closePath(); ctx.fill();
      }
      if (kind === 'village') {
        ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px + 12, py + 26, 34, 24);
        ctx.fillStyle = '#a34a32';
        ctx.beginPath();
        ctx.moveTo(px + 7, py + 27); ctx.lineTo(px + 29, py + 10); ctx.lineTo(px + 51, py + 27);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5a4028'; ctx.fillRect(px + 25, py + 36, 9, 14);
        ctx.fillStyle = '#ffd977'; ctx.fillRect(px + 16, py + 32, 6, 6); ctx.fillRect(px + 38, py + 32, 6, 6);
      }
      if (kind === 'keep') {
        ctx.fillStyle = '#6b707c'; ctx.fillRect(px + 8, py + 18, 42, 34);
        ctx.fillStyle = '#565b66';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 12, py + 10, 8, 10);
        ctx.fillStyle = '#3c4048'; ctx.fillRect(px + 24, py + 34, 11, 18);
        ctx.fillStyle = '#c73e33';
        ctx.beginPath();
        ctx.moveTo(px + 29, py + 2); ctx.lineTo(px + 44, py + 7); ctx.lineTo(px + 29, py + 12);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#2c2f36'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px + 29, py + 2); ctx.lineTo(px + 29, py + 16); ctx.stroke();
      }
      void h3;
      ctx.strokeStyle = 'rgba(20,34,18,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
  // Board frame.
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 4;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5;
  ctx.strokeRect(BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10);
}

// ---------------------------------------------------------------- overlays
function drawOverlays(ctx, G, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  if (G.showDanger && G.danger) {
    ctx.fillStyle = 'rgba(190,80,230,0.25)';
    for (const t of G.danger) ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (G.reachable && G.phase !== 'enemy' && G.phase !== 'animating') {
    // Full-strength while choosing the move; fainter once moved, so the
    // movement range stays readable under the red target highlights.
    const alpha = G.phase === 'choose-move' ? 0.38 : 0.26;
    for (const node of G.reachable.values()) {
      const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = `rgba(64,140,255,${alpha})`;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = 'rgba(230,244,255,0.9)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3, 0, 7); ctx.fill();
    }
    // Path preview to the hovered destination.
    const dest = G.phase === 'choose-move' && G.hover && G.reachable.get(`${G.hover.x},${G.hover.y}`);
    if (dest && dest.path.length > 1) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.setLineDash([1, 9]);
      ctx.beginPath();
      dest.path.forEach(([x, y], i) => {
        const c = tileCenter(x, y);
        if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if ((G.phase === 'choose-target' || G.phase === 'choose-action') && G.targets?.length) {
    for (const t of G.targets) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      const heal = t.faction === 'player';
      ctx.fillStyle = heal ? 'rgba(80,220,140,0.30)' : `rgba(230,60,45,${0.28 + pulse * 0.18})`;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = heal ? '#7dffb0' : '#ff7a66'; ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      // Crosshair corners.
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      const c = tileCenter(t.x, t.y), r = 20 + pulse * 3;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(c.px + sx * r, c.py + sy * (r - 8));
        ctx.lineTo(c.px + sx * r, c.py + sy * r);
        ctx.lineTo(c.px + sx * (r - 8), c.py + sy * r);
        ctx.stroke();
      }
    }
  }
  // Cursor brackets (keyboard / mouse inspection).
  if (G.cursor && G.mode === 'battle') {
    const px = BOARD_X + G.cursor.x * TILE, py = BOARD_Y + G.cursor.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const cx = px + sx * TILE, cy = py + sy * TILE;
      ctx.beginPath();
      ctx.moveTo(cx + (sx ? -13 : 13), cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + (sy ? -13 : 13));
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- sprites
// Each class gets a readable silhouette: shield, bow, pointed hat, horse,
// cross staff, axe, horns, sling, mask, wolf, spear, halberd.
export function drawUnitSprite(ctx, unit, cx, cy, scale = 1, time = 0, opts = {}) {
  const f = FACTION[unit.faction];
  const kind = statsOf(unit).kind;
  const bob = opts.still ? 0 : Math.sin(time * 2.4 + unit.bobSeed) * 1.6;
  const lunge = unit.lunge > 0 ? Math.sin((0.32 - unit.lunge) / 0.32 * Math.PI) * 13 : 0;
  const ox = cx + unit.lungeDx * lunge;
  const oy = cy + bob + unit.lungeDy * lunge;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale * (unit.faction === 'enemy' ? -1 : 1), scale);
  if (unit.acted && !opts.active) ctx.globalAlpha = 0.55;

  // Ground shadow + faction base ring.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 22, 19, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = f.main; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 21, 18, 6, 0, 0, 7); ctx.stroke();

  const skin = unit.faction === 'player' ? '#f0c297' : '#c98a5e';
  const body = (color, w = 13, top = -6, bottom = 20) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w, bottom); ctx.lineTo(-w * 0.72, top); ctx.lineTo(w * 0.72, top); ctx.lineTo(w, bottom);
    ctx.closePath(); ctx.fill();
  };
  const head = (y = -13, r = 8) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, r, 0, 7); ctx.fill();
  };
  const blade = (x1, y1, x2, y2, w = 3.5, color = '#dfe6ee') => {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };

  if (kind === 'cavalry' || kind === 'wolfrider') {
    const beast = kind === 'cavalry' ? '#8a5a36' : '#6d7078';
    ctx.fillStyle = beast;
    ctx.beginPath(); ctx.ellipse(0, 10, 21, 10, 0, 0, 7); ctx.fill();           // barrel
    ctx.beginPath(); ctx.ellipse(19, 1, 9, 6, -0.5, 0, 7); ctx.fill();          // neck/head
    ctx.fillRect(22, -4, 10, 6);                                                // muzzle
    ctx.beginPath();                                                            // ear
    ctx.moveTo(14, -5); ctx.lineTo(17, -13); ctx.lineTo(20, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = beast; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const lx of [-14, -7, 10, 16]) { ctx.beginPath(); ctx.moveTo(lx, 16); ctx.lineTo(lx + (lx < 0 ? -3 : 3), 24); ctx.stroke(); }
    ctx.strokeStyle = kind === 'cavalry' ? '#5a3a20' : '#4c4f57'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-20, 6); ctx.quadraticCurveTo(-27, 14, -24, 22); ctx.stroke(); // tail
    if (kind === 'wolfrider') { ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(27, 4, 2, 0, 7); ctx.fill(); }
    body(f.main, 9, -14, 4);
    head(-20, 7);
    if (kind === 'cavalry') {
      blade(6, -8, 30, -20, 3.5);                                               // lance
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(12, -13); ctx.lineTo(24, -10); ctx.lineTo(12, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.arc(0, -22, 7, Math.PI, 0); ctx.fill();
    } else {
      blade(6, -10, 24, -24, 3, '#c9a06b');
      ctx.fillStyle = '#3a3f4a'; ctx.beginPath(); ctx.arc(0, -22, 7, Math.PI, 0); ctx.fill();
    }
  } else if (kind === 'knight' || kind === 'warlord') {
    const big = kind === 'warlord' ? 1.18 : 1;
    ctx.scale(big, big);
    if (kind === 'warlord') { body('#4a1f24', 17, -8, 22); }                    // cape
    body(f.main, 13, -6, 20);
    ctx.fillStyle = '#dfe6ee'; ctx.fillRect(-9, -6, 18, 14);                    // breastplate
    ctx.fillStyle = f.banner; ctx.fillRect(-2, -4, 4, 10);
    head(-14);
    ctx.fillStyle = kind === 'warlord' ? '#3a3f4a' : '#c8d2de';
    ctx.beginPath(); ctx.arc(0, -15, 9, Math.PI, 0); ctx.fill();                // helm
    if (kind === 'knight') {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-2, -22, 8, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke(); // plume
      ctx.fillStyle = f.dark; rr(ctx, -19, -8, 13, 22, 4); ctx.fill();          // shield
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rr(ctx, -19, -8, 13, 22, 4); ctx.stroke();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(-12.5, 2, 3.5, 0, 7); ctx.fill();
      blade(10, 2, 24, -16, 4);                                                 // sword
    } else {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4; ctx.lineCap = 'round';    // horns
      ctx.beginPath(); ctx.moveTo(-8, -19); ctx.quadraticCurveTo(-17, -24, -16, -31); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -19); ctx.quadraticCurveTo(17, -24, 16, -31); ctx.stroke();
      blade(13, 14, 20, -26, 3.5, '#8a6a44');                                   // halberd haft
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath(); ctx.moveTo(20, -26); ctx.lineTo(29, -18); ctx.lineTo(19, -14); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'archer' || kind === 'slinger') {
    body(kind === 'archer' ? '#3f6b3a' : f.main, 11, -6, 20);
    head(-13);
    ctx.fillStyle = kind === 'archer' ? '#2c4f2a' : '#5a4028';
    ctx.beginPath(); ctx.arc(0, -14, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(6, -8); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill(); // hood
    if (kind === 'archer') {
      ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(13, -2, 15, -1.25, 1.25); ctx.stroke();          // bow
      ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(17.5, -16); ctx.lineTo(17.5, 12); ctx.stroke();
      blade(2, -2, 24, -2, 2, '#c9a06b');                                       // arrow
      ctx.fillStyle = '#e04a3a'; ctx.beginPath(); ctx.moveTo(24, -2); ctx.lineTo(19, -5); ctx.lineTo(19, 1); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle = '#c9a06b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(14, -14, 10, 0.4, 4.4); ctx.stroke();            // sling whirl
      ctx.fillStyle = '#9aa0aa'; ctx.beginPath(); ctx.arc(23, -8, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a4028'; rr(ctx, -15, 2, 9, 11, 3); ctx.fill();         // stone pouch
    }
  } else if (kind === 'mage' || kind === 'shaman') {
    body(kind === 'mage' ? '#5b3a8f' : '#3d4a3a', 13, -4, 21);
    ctx.fillStyle = 'rgba(255,220,140,0.9)';
    for (const [sx, sy] of [[-6, 6], [5, 12], [0, 16]]) { ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, 7); ctx.fill(); }
    head(-12);
    if (kind === 'mage') {
      ctx.fillStyle = '#46306e';
      ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(3, -34); ctx.lineTo(11, -16); ctx.closePath(); ctx.fill();
      ctx.fillRect(-13, -18, 26, 4);
      blade(13, 16, 16, -18, 3, '#8a5a36');
      const glow = ctx.createRadialGradient(16, -21, 1, 16, -21, 11);
      glow.addColorStop(0, 'rgba(255,190,90,0.95)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(16, -21, 11, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb35c'; ctx.beginPath(); ctx.arc(16, -21, 4.5, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#e8e0cc'; rr(ctx, -7, -21, 14, 17, 6); ctx.fill();       // bone mask
      ctx.fillStyle = '#22252c';
      ctx.beginPath(); ctx.arc(-3.5, -14, 2.2, 0, 7); ctx.arc(3.5, -14, 2.2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(-13, -30); ctx.moveTo(-10, -25); ctx.lineTo(-16, -26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -20); ctx.lineTo(13, -30); ctx.moveTo(10, -25); ctx.lineTo(16, -26); ctx.stroke();
      blade(13, 16, 15, -14, 3, '#5a4028');
      ctx.fillStyle = '#7dd87d'; ctx.beginPath(); ctx.arc(15, -17, 4.5, 0, 7); ctx.fill();
    }
  } else if (kind === 'healer') {
    body('#efe6d4', 12, -5, 21);
    ctx.fillStyle = f.main; ctx.fillRect(-12, 12, 24, 4);
    head(-13);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -24, 8, 3, 0, 0, 7); ctx.stroke();          // halo
    blade(13, 16, 13, -16, 3, '#c9a06b');
    ctx.fillStyle = GOLD;
    ctx.fillRect(10.5, -22, 5, 13); ctx.fillRect(7, -18.5, 12, 5);              // dawn cross
  } else if (kind === 'axeman' || kind === 'brute') {
    const big = kind === 'brute';
    body(big ? '#5a3a2c' : f.main, big ? 16 : 14, -7, 20);
    ctx.fillStyle = skin; ctx.fillRect(-15, -7, 7, 12); ctx.fillRect(8, -7, 7, 12); // bare arms
    head(-14, big ? 9 : 8);
    if (big) {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, -18); ctx.quadraticCurveTo(-16, -22, -15, -29); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -18); ctx.quadraticCurveTo(16, -22, 15, -29); ctx.stroke();
      blade(13, 8, 22, -12, 5, '#8a6a44');                                      // club
      ctx.fillStyle = '#6e5233'; ctx.beginPath(); ctx.ellipse(23, -14, 6, 9, 0.5, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#7a4a26';                                                // beard
      ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(7, -10); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
      blade(11, 10, 19, -16, 3.5, '#8a5a36');                                   // axe haft
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath(); ctx.moveTo(19, -18); ctx.quadraticCurveTo(31, -12, 27, 0); ctx.quadraticCurveTo(21, -5, 17, -6); ctx.closePath(); ctx.fill();
    }
  } else { // spearman
    body(f.main, 12, -6, 20);
    head(-13);
    ctx.fillStyle = '#3a3f4a'; ctx.beginPath(); ctx.arc(0, -14, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8a5a36'; ctx.beginPath(); ctx.arc(-13, 4, 10, 0, 7); ctx.fill(); // round shield
    ctx.strokeStyle = f.dark; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-13, 4, 10, 0, 7); ctx.stroke();
    ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.arc(-13, 4, 3, 0, 7); ctx.fill();
    blade(12, 16, 15, -24, 3, '#8a6a44');
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath(); ctx.moveTo(15, -30); ctx.lineTo(11.5, -21); ctx.lineTo(18.5, -21); ctx.closePath(); ctx.fill();
  }

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash * 3);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -2, 17, 24, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // HP bar + leader/boss marker, unmirrored.
  if (!opts.noBar) {
    hpBar(ctx, cx - 19, cy + 26, 38, unit.hp / unit.maxHp, 5);
    if (unit.leader || unit.boss) {
      text(ctx, unit.boss ? '♛' : '★', cx + 20, cy - 24, 15, GOLD, 'center', 700);
    }
  }
}

function drawUnits(ctx, G, time) {
  const sorted = [...G.units].filter((u) => u.hp > 0).sort((a, b) => a.ry - b.ry);
  for (const unit of sorted) {
    const cx = BOARD_X + unit.rx * TILE + TILE / 2;
    const cy = BOARD_Y + unit.ry * TILE + TILE / 2;
    if (unit.id === G.activeId && G.mode === 'battle') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.strokeStyle = `rgba(255,214,90,${0.65 + pulse * 0.35})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 21, 23 + pulse * 2, 8, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = GOLD;
      const by = cy - 38 - pulse * 4;
      ctx.beginPath(); ctx.moveTo(cx - 8, by); ctx.lineTo(cx + 8, by); ctx.lineTo(cx, by + 10); ctx.closePath(); ctx.fill();
    }
    drawUnitSprite(ctx, unit, cx, cy, 1, time, { active: unit.id === G.activeId });
  }
  // Floating combat text.
  for (const fl of G.floaters) {
    const c = tileCenter(fl.x, fl.y);
    const rise = (1 - fl.t / fl.life) * 42;
    ctx.globalAlpha = Math.min(1, fl.t / (fl.life * 0.4));
    ctx.font = `800 ${fl.big ? 30 : 22}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,16,10,0.85)';
    ctx.strokeText(fl.text, c.px, c.py - 30 - rise);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, c.px, c.py - 30 - rise);
    ctx.globalAlpha = 1;
  }
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- chrome
function drawTopBar(ctx, G) {
  panel(ctx, 14, 12, VIEW_W - 28, 60, 'rgba(20,22,30,0.95)');
  text(ctx, '⚑ EMBER BANNER', 34, 42, 27, GOLD, 'left', 800);
  text(ctx, MAP_NAME, 300, 42, 17, DIM);
  const heroes = G.units.filter((u) => u.faction === 'player' && u.hp > 0).length;
  const raiders = G.units.filter((u) => u.faction === 'enemy' && u.hp > 0).length;
  text(ctx, `ROUND ${G.round}`, 612, 42, 20, INK, 'center', 800);
  text(ctx, `⚑ ${heroes} heroes`, 716, 42, 16, FACTION.player.light, 'center');
  text(ctx, `☠ ${raiders} raiders`, 826, 42, 16, FACTION.enemy.light, 'center');
  text(ctx, OBJECTIVE, VIEW_W - 34, 42, 14.5, DIM, 'right');
}

export function panelButtons(G) {
  const y = 690, h = 44, x = PANEL_X + 16, w = VIEW_W - PANEL_X - 32;
  if (G.mode !== 'battle') return [];
  const active = G.units.find((u) => u.id === G.activeId);
  if (!active || active.faction !== 'player' || G.phase === 'animating' || G.phase === 'enemy') {
    return [{ id: 'danger', label: G.showDanger ? 'Hide danger zone (F)' : 'Show danger zone (F)', x, y, w, h, enabled: true }];
  }
  if (G.phase === 'choose-action' || G.phase === 'choose-target') {
    const third = (w - 16) / 3;
    const canHit = G.targets?.some((t) => t.faction === 'enemy');
    const canHeal = G.targets?.some((t) => t.faction === 'player');
    return [
      { id: 'attack', label: canHeal && !canHit ? '✚ Heal' : '⚔ Attack', x, y, w: third, h, enabled: (G.targets?.length ?? 0) > 0, hot: G.phase === 'choose-target' },
      { id: 'wait', label: 'Wait', x: x + third + 8, y, w: third, h, enabled: true },
      { id: 'undo', label: '↩ Undo move', x: x + (third + 8) * 2, y, w: third, h, enabled: true },
    ];
  }
  const half = (w - 8) / 2;
  return [
    { id: 'wait', label: 'Wait here (Space)', x, y, w: half, h, enabled: true },
    { id: 'danger', label: G.showDanger ? 'Hide danger (F)' : 'Danger zone (F)', x: x + half + 8, y, w: half, h, enabled: true },
  ];
}

function drawPanel(ctx, G, time) {
  const x = PANEL_X, w = VIEW_W - PANEL_X - 14;
  panel(ctx, x, BOARD_Y, w, 664);
  text(ctx, 'TURN ORDER', x + 18, BOARD_Y + 24, 16, GOLD, 'left', 800);
  text(ctx, 'by speed — fastest acts first', x + w - 18, BOARD_Y + 24, 12.5, DIM, 'right');

  // Upcoming activations, active first.
  const upcoming = G.queue.slice(G.turnIndex).map((id) => G.units.find((u) => u.id === id)).filter((u) => u && u.hp > 0);
  const rows = upcoming.slice(0, 8);
  rows.forEach((unit, i) => {
    const ry = BOARD_Y + 44 + i * 37;
    const isActive = unit.id === G.activeId;
    if (isActive) {
      rr(ctx, x + 10, ry, w - 20, 34, 8);
      ctx.fillStyle = 'rgba(242,177,60,0.20)'; ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.fillStyle = FACTION[unit.faction].main;
    rr(ctx, x + 14, ry + 5, 6, 24, 3); ctx.fill();
    drawUnitSprite(ctx, unit, x + 44, ry + 17, 0.52, time, { still: true, noBar: true, active: true });
    text(ctx, unit.name, x + 68, ry + 11, 15.5, isActive ? '#ffe9a8' : INK, 'left', isActive ? 800 : 600);
    text(ctx, `${statsOf(unit).label} · SPD ${statsOf(unit).spd}`, x + 68, ry + 26, 11.5, DIM);
    hpBar(ctx, x + w - 108, ry + 12, 62, unit.hp / unit.maxHp, 6);
    text(ctx, `${unit.hp}/${unit.maxHp}`, x + w - 16, ry + 15, 12.5, DIM, 'right');
    if (i === 0) text(ctx, '▶', x + w - 20, ry + 27, 11, GOLD, 'right');
  });
  if (upcoming.length > 8) text(ctx, `…and ${upcoming.length - 8} more this round`, x + 18, BOARD_Y + 44 + 8 * 37 + 8, 12, DIM);

  // Unit card: whoever is inspected, else the active unit.
  const cardY = BOARD_Y + 368;
  ctx.strokeStyle = 'rgba(242,177,60,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 14, cardY - 14); ctx.lineTo(x + w - 14, cardY - 14); ctx.stroke();
  const focus = G.inspect ?? G.units.find((u) => u.id === G.activeId);
  if (focus) {
    const s = statsOf(focus);
    drawUnitSprite(ctx, focus, x + 46, cardY + 34, 0.95, time, { still: true, noBar: true, active: true });
    text(ctx, focus.name + (focus.leader ? ' ★' : focus.boss ? ' ♛' : ''), x + 84, cardY + 14, 20, INK, 'left', 800);
    text(ctx, `${s.label} · ${FACTION[focus.faction].name}`, x + 84, cardY + 36, 13.5, FACTION[focus.faction].light);
    text(ctx, s.weapon, x + 84, cardY + 55, 13, DIM);
    hpBar(ctx, x + 84, cardY + 68, 190, focus.hp / focus.maxHp, 9);
    text(ctx, `HP ${focus.hp}/${focus.maxHp}`, x + 284, cardY + 73, 13, INK);
    const stats = [['ATK', s.atk || '—'], ['DEF', s.def], ['MOV', s.mov], ['SPD', s.spd], ['RNG', s.range[0] === s.range[1] ? s.range[0] : `${s.range[0]}–${s.range[1]}`], ['HIT', `${s.skill}%`]];
    stats.forEach(([label, value], i) => {
      const sx = x + 20 + i * 63;
      rr(ctx, sx, cardY + 88, 56, 40, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
      text(ctx, label, sx + 28, cardY + 100, 11, DIM, 'center', 800);
      text(ctx, String(value), sx + 28, cardY + 117, 17, INK, 'center', 800);
    });
    const terr = terrainInfo(focus.x, focus.y);
    text(ctx, `On ${terr.name}${terr.glyph ? ' — ' + terr.glyph : ''}`, x + 20, cardY + 142, 13, DIM);
    const notes = [];
    if (s.charge) notes.push('Charge: +3 ATK after riding 3+ tiles');
    if (s.splash) notes.push('Splash: neighbours take ⅓ damage');
    if (s.heals) notes.push(`Mends an ally for ${s.heals} HP`);
    if (focus.leader) notes.push('If the Captain falls, the ford is lost');
    if (notes.length) text(ctx, notes[0], x + 20, cardY + 161, 13, '#ffd977');
  }

  // Forecast / phase hint.
  const fy = 622;
  if (G.forecast && G.forecastTarget) {
    const atk = G.units.find((u) => u.id === G.activeId);
    const def = G.forecastTarget;
    const f = G.forecast;
    rr(ctx, x + 14, fy, w - 28, 60, 9);
    ctx.fillStyle = 'rgba(120,30,24,0.45)'; ctx.fill();
    ctx.strokeStyle = '#e06a55'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, `⚔ ${atk.name} → ${def.name}`, x + 26, fy + 14, 15.5, '#ffd9cf', 'left', 800);
    text(ctx, `DMG ${f.damage}   HIT ${f.hit}%   CRIT ${f.crit}%`, x + 26, fy + 33, 16, INK, 'left', 800);
    const counter = f.counter ? `Counter: ${f.counter.damage} dmg · ${f.counter.hit}%` : 'No counterattack';
    text(ctx, f.lethal ? '☠ LETHAL — click to strike!' : `${counter} · click to strike`, x + 26, fy + 50, 13, f.lethal ? '#ff9d8a' : DIM);
  } else {
    text(ctx, G.hint ?? '', x + 18, fy + 20, 14.5, '#ffe9a8');
    if (G.hint2) text(ctx, G.hint2, x + 18, fy + 42, 13, DIM);
  }

  for (const b of panelButtons(G)) {
    rr(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = !b.enabled ? 'rgba(255,255,255,0.05)' : b.hot ? 'rgba(199,62,51,0.85)' : 'rgba(47,111,208,0.75)';
    ctx.fill();
    ctx.strokeStyle = b.enabled ? 'rgba(255,233,168,0.7)' : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, b.enabled ? '#ffffff' : DIM, 'center', 800);
  }
}

function drawBottom(ctx, G) {
  panel(ctx, 14, 678, 828, 108, 'rgba(20,22,30,0.92)');
  text(ctx, 'BATTLE LOG', 32, 696, 12.5, GOLD, 'left', 800);
  G.log.slice(-3).forEach((line, i) => text(ctx, line, 32, 718 + i * 21, 14.5, i === 2 ? INK : DIM));
  const terr = G.cursor ? terrainInfo(G.cursor.x, G.cursor.y) : null;
  if (terr) text(ctx, `${terr.name}${terr.glyph ? ' · ' + terr.glyph : ''}`, 824, 696, 13, DIM, 'right');
  text(ctx, 'Click unit → blue tile → red target · Arrows + Enter · Esc cancel · F danger · H help · M mute · R restart',
    824, 777, 12, DIM, 'right');
}

function drawBanner(ctx, G) {
  if (!G.banner || G.banner.t <= 0) return;
  const a = Math.min(1, G.banner.t / 0.4, (G.banner.life - G.banner.t) / 0.3 + 1);
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  const w = 500, x = BOARD_X + (COLS * TILE - w) / 2, y = BOARD_Y + 16;
  panel(ctx, x, y, w, 92, 'rgba(18,18,26,0.88)');
  text(ctx, G.banner.text, x + w / 2, y + 34, 30, GOLD, 'center', 800);
  if (G.banner.sub) text(ctx, G.banner.sub, x + w / 2, y + 66, 16, INK, 'center');
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, G, time) {
  ctx.fillStyle = 'rgba(12,14,22,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760, x = (VIEW_W - w) / 2, y = 96;
  panel(ctx, x, y, w, 600, 'rgba(20,22,32,0.96)');
  text(ctx, '⚑', x + w / 2, y + 58, 40, GOLD, 'center');
  text(ctx, 'EMBER BANNER', x + w / 2, y + 112, 58, GOLD, 'center', 800);
  text(ctx, 'a turn-based tactics game', x + w / 2, y + 150, 19, DIM, 'center');
  const lines = [
    'Ashfang raiders are crossing the ford at Emberfall. Six heroes hold the',
    'bridge and the village. Units act in speed order — fastest first, both',
    'sides interleaved. Use pinewood and hills for cover, charge with Rook,',
    'splash clustered raiders with Ilya, and keep Captain Sera standing.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + w / 2, y + 192 + i * 25, 16.5, INK, 'center'));
  // Hero roster chips with live sprites.
  const heroes = G.units.filter((u) => u.faction === 'player');
  heroes.forEach((unit, i) => {
    const cx = x + 86 + i * 118;
    rr(ctx, cx - 52, y + 308, 104, 118, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.strokeStyle = 'rgba(242,177,60,0.35)'; ctx.stroke();
    drawUnitSprite(ctx, unit, cx, y + 352, 0.95, time, { noBar: true, active: true });
    text(ctx, unit.name.replace('Captain ', ''), cx, y + 392, 14, INK, 'center', 800);
    text(ctx, statsOf(unit).label, cx, y + 411, 12, DIM, 'center');
  });
  text(ctx, 'Click a blue tile to move · click a red raider to strike · forecast shows damage, hit % and counter', x + w / 2, y + 462, 14.5, DIM, 'center');
  text(ctx, 'Keyboard: arrows/WASD + Enter · Esc cancel · F danger zone · H help', x + w / 2, y + 488, 14.5, DIM, 'center');
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  text(ctx, '▶  CLICK OR PRESS ENTER TO DEFEND THE FORD', x + w / 2, y + 540, 20, '#ffe9a8', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, G, time) {
  const won = G.mode === 'victory';
  ctx.fillStyle = won ? 'rgba(30,26,10,0.55)' : 'rgba(26,10,10,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 680, x = (VIEW_W - w) / 2, y = 170;
  panel(ctx, x, y, w, 440, 'rgba(20,22,32,0.96)');
  text(ctx, won ? '⚑ VICTORY' : '☠ DEFEAT', x + w / 2, y + 76, 56, won ? GOLD : '#e06a55', 'center', 800);
  text(ctx, won ? 'The ford holds. Emberfall keeps its banner.' : G.defeatReason ?? 'The banner falls at the ford.',
    x + w / 2, y + 126, 18, INK, 'center');
  const heroes = G.units.filter((u) => u.faction === 'player' && u.hp > 0);
  const felled = G.stats?.felled ?? 0;
  const rows = [
    ['Rounds fought', G.round],
    ['Heroes standing', `${heroes.length} / 6`],
    ['Raiders felled', felled],
    ['Damage dealt', G.stats?.damageDealt ?? 0],
    ['Healing done', G.stats?.healing ?? 0],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 170, y + 180 + i * 34, 17, DIM);
    text(ctx, String(value), x + w - 170, y + 180 + i * 34, 17, INK, 'right', 800);
  });
  if (won) heroes.forEach((unit, i) => {
    drawUnitSprite(ctx, unit, x + w / 2 + (i - (heroes.length - 1) / 2) * 86, y + 368, 0.9, time, { noBar: true, active: true });
  });
  const pulse = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R or click to play again', x + w / 2, y + 412, 18, '#ffe9a8', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 720, x = (VIEW_W - w) / 2, y = 110;
  panel(ctx, x, y, w, 560, 'rgba(20,22,32,0.97)');
  text(ctx, 'HOW TO PLAY', x + w / 2, y + 44, 30, GOLD, 'center', 800);
  const lines = [
    'TURN ORDER — every unit acts once per round, fastest (SPD) first.',
    'The panel lists who is up next, heroes and raiders interleaved.',
    '',
    'MOVE — click a blue tile (or arrows + Enter). Forests and hills cost',
    '2 movement; the river is impassable except at bridge and ford.',
    'Enemies block your path; allies let you pass but not stop.',
    '',
    'ATTACK — after moving, click a red raider. The forecast shows',
    'damage, hit %, crit % and the counterattack before you commit.',
    'Archers strike at range 2–3, mages splash neighbours, cavalry',
    'charge for +3 after riding 3+ tiles, Mira mends allies.',
    '',
    'TERRAIN — pinewood DEF +2 / avoid +20 · hill DEF +2 and ranged',
    'ATK +2 · village and keep heal each activation. F shows the',
    'danger zone: every tile a raider could strike next.',
    '',
    'WIN by routing the raiders. LOSE if Captain Sera falls, every',
    'hero falls, or round 14 ends. Reinforcements arrive in round 4.',
    '',
    'Esc undo/cancel · Space wait · H help · M mute · R restart',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 56, y + 92 + i * 24, 15.5, INK));
}

export function drawScene(ctx, G, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#232733');
  grad.addColorStop(1, '#171a22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, G);
  drawTerrain(ctx, time);
  drawOverlays(ctx, G, time);
  drawUnits(ctx, G, time);
  drawPanel(ctx, G, time);
  drawBottom(ctx, G);
  drawBanner(ctx, G);
  if (G.mode === 'title') drawTitle(ctx, G, time);
  if (G.mode === 'victory' || G.mode === 'defeat') drawEnd(ctx, G, time);
  if (G.help) drawHelp(ctx);
}
