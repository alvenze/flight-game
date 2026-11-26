// Skyhaul hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser and fly). This program packages an entry: it copies
// game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library, byte for byte
// as the grader expects. Outside the grader, MAKEFUN_OUTPUT_DIR names
// the output directory:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is deterministic: the same repository always produces the
// same output bytes, which the grader checks by running it twice.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, mirrored here so a bad entry fails loudly at hand-in
// time instead of quietly at grading time.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    total += statSync(path).isDirectory() ? countTree(path) : 1;
  }
  return total;
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing: there is no game to hand in');
  }
  const shotCount = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).length : 0;
  if (shotCount < 3 || shotCount > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotCount}`);
  }

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  const fileCount = countTree(join(outputDir, 'game'));
  console.log(`skyhaul: handed in ${fileCount} game files and ${shotCount} screenshots to ${outputDir}`);
}

main();
