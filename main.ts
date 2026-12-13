// Ember Banner hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ — a turn-based tactics game
// that runs offline in a desktop browser. This program copies game/ and
// screenshots/ beside itself into /output (MAKEFUN_OUTPUT_DIR locally) and
// writes /output/dossier.json with the kit's vendored buildDossier, exactly
// as the competition's gate will rebuild it.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: dossier text, screenshot count and
// size, and the game/ tree limits the gate enforces.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`ember-banner: dossier written to ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
