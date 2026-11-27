// main.ts — hands in the Sundara Air entry: copies the playable game and its
// screenshots into the output directory and writes the dossier the judge
// reads alongside them. Run with Node 22: `node main.ts`.

import { cpSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? process.env.MAKEFUN_OUTPUT_DIR.replace(/\/$/, "")
  : fileURLToPath(new URL("./out", import.meta.url));

for (const part of ["game", "screenshots"]) {
  rmSync(`${outputDir}/${part}`, { recursive: true, force: true });
  cpSync(`${repoRoot}/${part}`, `${outputDir}/${part}`, { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(`${outputDir}/dossier.json`, dossier);

console.log(`Sundara Air handed in: game, screenshots and dossier.json are in ${outputDir}`);
