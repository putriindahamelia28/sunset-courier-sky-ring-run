// main.ts — Sunset Courier hand-in program (Node 22+, standard library
// only, no network). It copies game/ and screenshots/ beside this file
// into the output directory (/output, or MAKEFUN_OUTPUT_DIR when set)
// and writes dossier.json using the vendored make.fun library.
//
// The run is deterministic: the same repository always produces the
// same bytes. The game itself is dependency-free Canvas 2D under
// game/ (open game/index.html in a browser); screenshots/ holds four
// gameplay frames from the three routes.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const INDEX_HTML_CAP = 1024 * 1024; // 1 MiB
const SCREENSHOT_CAP = 262144; // 256 KiB each, 3-4 of them
const DOSSIER_CAP = 1572864; // 1.5 MiB

// Preflight the hand-in shape locally, where a refusal is readable:
// the grader keeps a run's output, so a missing entry page or an
// oversize screenshot should fail here with its path named, not
// silently inside the sandbox.
function preflight(): void {
  const indexHtml = join(repoRoot, 'game', 'index.html');
  if (!existsSync(indexHtml)) {
    throw new Error('game/index.html is missing');
  }
  const indexBytes = statSync(indexHtml).size;
  if (indexBytes > INDEX_HTML_CAP) {
    throw new Error(`game/index.html is ${indexBytes} bytes, over the 1 MiB cap`);
  }

  const shotsDir = join(repoRoot, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(
      `screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > SCREENSHOT_CAP) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over 256 KiB`);
    }
  }
}

preflight();

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'),
    { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: SCREENSHOT_CAP },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Build the dossier from the copied output (not the repository), so
// what is described is byte-for-byte what the grader receives.
const dossier = buildDossier(outputDir, caps);
if (dossier.length > DOSSIER_CAP) {
  throw new Error(
    `dossier.json would be ${dossier.length} bytes, over the 1.5 MiB cap`);
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(
  `Sunset Courier handed in: game/, screenshots/, dossier.json (${dossier.length} bytes)`);
