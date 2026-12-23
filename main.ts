import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const outputDirectory = path.resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

async function copyRegularFiles(source: string, destination: string): Promise<number> {
  const details = await stat(source).catch(() => null);
  if (!details?.isDirectory()) {
    throw new Error(`Required source directory is missing or unavailable: ${source}`);
  }

  await mkdir(destination, { recursive: true });
  let copied = 0;
  const entries = await readdir(source, { withFileTypes: true });
  entries.sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0);
  for (const entry of entries) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copied += await copyRegularFiles(from, to);
    } else if (entry.isFile()) {
      await mkdir(path.dirname(to), { recursive: true });
      await writeFile(to, await readFile(from));
      copied += 1;
    }
  }
  return copied;
}

async function run(): Promise<void> {
  await mkdir(outputDirectory, { recursive: true });
  const gameCount = await copyRegularFiles(path.join(here, 'game'), path.join(outputDirectory, 'game'));
  const screenshotCount = await copyRegularFiles(path.join(here, 'screenshots'), path.join(outputDirectory, 'screenshots'));
  const dossier = buildDossier(outputDirectory, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  await writeFile(path.join(outputDirectory, 'dossier.json'), dossier);
  console.log(`Wrote ${outputDirectory}: ${gameCount} game files, ${screenshotCount} screenshots.`);
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
