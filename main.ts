// main.ts — hand-in program for the best-survival-game entry.
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes /output/dossier.json with buildDossier from
// ./vendor/makefun-game.ts (the kit's library, copied unchanged).
// Node 22+, standard library only. No network at runtime.
// NEVER delete the output directory itself (it is a mount point in
// the grader); only mkdir + copy into it.
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

fs.mkdirSync(outDir, { recursive: true });
copyDir(path.join(here, "game"), path.join(outDir, "game"));
copyDir(path.join(here, "screenshots"), path.join(outDir, "screenshots"));

// buildDossier takes the entry directory (holding game/ and
// screenshots/) and the gate caps, and returns the dossier as
// canonical JSON bytes — written out exactly, byte for byte.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
fs.writeFileSync(path.join(outDir, "dossier.json"), dossier);
console.log("dossier written to", path.join(outDir, "dossier.json"));
