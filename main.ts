// main.ts — Sunset Courier hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file to /output (or
// MAKEFUN_OUTPUT_DIR) and writes dossier.json with the vendored make.fun
// library. Deterministic: two runs write identical bytes, no network.
// The game itself is dependency-free Canvas 2D under game/ (open
// game/index.html in a browser); screenshots/ holds four gameplay frames.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight the hand-in shape locally, where the refusal is readable:
// the grader keeps a run's output, so a missing cover or an oversize
// screenshot should fail here with its path named, not in the sandbox.
function preflight(): void {
  const indexHtml = join(here, 'game', 'index.html');
  if (!existsSync(indexHtml)) throw new Error('game/index.html is missing');
  if (statSync(indexHtml).size > 1024 * 1024) {
    throw new Error('game/index.html is over the 1 MiB cap');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => /\.(png|jpe?g)$/i.test(n)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) throw new Error(`screenshots/${name} is ${bytes} bytes, over 256 KiB`);
  }
}
preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const dossier = buildDossier(out, caps);
if (dossier.length > 1572864) {
  throw new Error(`dossier.json would be ${dossier.length} bytes, over the 1.5 MiB cap`);
}
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Sunset Courier handed in: game/, screenshots/, dossier.json (${dossier.length} bytes)`);
