// Moonlight Cup — the hand-in program (Node 22, standard library only). The
// game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library and no network
// request). This program copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Serve it locally with any static server over game/, then open index.html.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes: game/ counts beside /output's
// own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every problem found so the
  // maker can fix them all in one pass, then exit 1. The grader keeps a run's
  // output from you, so a local run (above) is where you read this.
  console.error(`main.ts: no dossier.json written: ${refusalReport(out, caps, err)}`);
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the handed-in tree, one line each:
 * game/ checked against its file, byte and path caps and its index.html, and
 * screenshots/ checked against its count, size and image-format rules.
 */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  try {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          found.push(`game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else found.push(`game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
    if (entries > (caps.game_max_files ?? Infinity)) found.push(`game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files ?? 0)})`);
    if (bytes > (caps.game_max_bytes ?? Infinity)) found.push(`game/'s files come to ${n(bytes)} bytes (max ${n(caps.game_max_bytes ?? 0)})`);
    if (indexBytes === -1) found.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`game/index.html is ${n(indexBytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  } catch {
    found.push('game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxShotBytes) found.push(`screenshots/${name} is ${n(size)} bytes (max ${n(maxShotBytes)})`);
    }
  } catch {
    found.push('screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }

  if (found.length === 0) return err.message;
  return [
    `buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
