// The Gardener's Year — handover program (Node 22, standard library only).
// It stages this repository's game/ and screenshots/ into /output and
// writes /output/dossier.json with the kit's vendored buildDossier, the
// way the bounty asks. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The gate refuses an entry with the wrong number of screenshots or a
// dossier that does not match, so this program checks both before it
// finishes and fails loudly instead of handing over a bad entry.
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const REPO_ROOT = fileURLToPath(new URL(".", import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps for best-gardening-game-20261201-2200 (from the kit).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function visibleFiles(dir: string): string[] {
  return readdirSync(dir).filter((name) => !name.startsWith("."));
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  cpSync(join(REPO_ROOT, "game"), join(OUT_DIR, "game"), { recursive: true });

  const shotsOut = join(OUT_DIR, "screenshots");
  mkdirSync(shotsOut, { recursive: true });
  const shotsIn = join(REPO_ROOT, "screenshots");
  if (existsSync(shotsIn)) {
    cpSync(shotsIn, shotsOut, { recursive: true });
  }
  const shots = visibleFiles(shotsOut);
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    throw new Error(
      `expected 3-${CAPS.screenshots.max} screenshots, found ${shots.length}`,
    );
  }

  const indexHtml = join(REPO_ROOT, "game", "index.html");
  if (!existsSync(indexHtml)) {
    throw new Error("game/index.html is missing");
  }

  const dossier = buildDossier(OUT_DIR, CAPS);
  const dossierPath = join(OUT_DIR, "dossier.json");
  writeFileSync(dossierPath, dossier);
  void INDEX_HTML_MAX_BYTES;

  // The grader collects outputs as another user: leave them readable.
  chmodSync(dossierPath, 0o644);
  console.log(
    `handed over game/ + ${shots.length} screenshots and wrote ${dossierPath}`,
  );
}

main();
