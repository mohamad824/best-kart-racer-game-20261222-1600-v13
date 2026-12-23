import { buildDossier } from './vendor/makefun-game.ts';
import {
  cp,
  mkdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const entryDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

async function replaceDirectory(source: string, destination: string): Promise<void> {
  await rm(destination, { recursive: true, force: true });
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination, {
    recursive: true,
    force: true,
    preserveTimestamps: false,
  });
}

await mkdir(outputDir, { recursive: true });
await replaceDirectory(path.join(entryDir, 'game'), path.join(outputDir, 'game'));
await replaceDirectory(path.join(entryDir, 'screenshots'), path.join(outputDir, 'screenshots'));

const dossier = buildDossier(entryDir, caps);
await writeFile(path.join(outputDir, 'dossier.json'), dossier);
console.log(`Built game and dossier in ${outputDir}`);

