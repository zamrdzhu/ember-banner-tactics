// Mouse + keyboard input. Translates raw events into board tiles and named
// actions; main.js owns what they mean in each phase. The canvas is scaled to
// the window with CSS, so pointer coordinates are mapped back to the fixed
// 1280×800 view before anything else sees them.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { panelButtons } from './render.js';

export function attachInput(canvas, game) {
  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW_W,
      y: (event.clientY - rect.top) / rect.height * VIEW_H,
    };
  };
  const toTile = (p) => {
    const x = Math.floor((p.x - BOARD_X) / TILE);
    const y = Math.floor((p.y - BOARD_Y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toView(event);
    game.onHover(toTile(p), p);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toView(event);
    const button = panelButtons(game.state).find(
      (b) => b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
    );
    if (button) { game.onButton(button.id); return; }
    game.onClick(toTile(p), p);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    game.onCancel();
  });

  const KEYS = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };
  window.addEventListener('keydown', (event) => {
    if (KEYS[event.code]) {
      event.preventDefault();
      game.onCursor(KEYS[event.code]);
      return;
    }
    switch (event.code) {
      case 'Enter': event.preventDefault(); game.onConfirm(false); break;
      case 'Space': event.preventDefault(); game.onConfirm(true); break;
      case 'KeyF': game.onAction('danger'); break;
      case 'Escape': game.onCancel(); break;
      case 'KeyH': game.onAction('help'); break;
      case 'KeyM': game.onAction('mute'); break;
      case 'KeyR': game.onAction('restart'); break;
      case 'Tab': event.preventDefault(); game.onAction('cycle-target'); break;
      default: break;
    }
  });
}
