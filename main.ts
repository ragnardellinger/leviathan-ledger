// Leviathan Ledger — every fish you release grows the next one.
// A fishing game for make.fun (Node 22, standard library only): 96 species,
// 8 waters, 40 baits, 24 rods & reels, 18 legends. The game is this
// directory's game/ folder, plain static files a desktop browser loads
// offline. This program hands it in: it copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the vendored make.fun
// library, refusing loudly if anything is over the scorer's caps.
//
// Serve it locally with `node serve.ts`, then open the local address it
// prints. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function treeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files++;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

function handIn(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    console.error('main.ts: game/index.html is missing — nothing to hand in');
    process.exitCode = 1;
    return;
  }
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    console.error(`main.ts: screenshots/ holds ${shots.length} images; the gate asks for 3 or 4`);
    process.exitCode = 1;
    return;
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) {
      console.error(`main.ts: screenshots/${name} is ${bytes} bytes, over the 262144 cap`);
      process.exitCode = 1;
      return;
    }
  }
  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    const game = treeStats(gameDir);
    console.log(
      `Leviathan Ledger handed in: ${game.files} game files (${game.bytes} bytes), ` +
      `${shots.length} screenshots (${shots.join(', ')}), dossier.json ${dossier.length} bytes -> ${out}`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

handIn();
