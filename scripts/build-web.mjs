import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(rootDir, 'www');

const FILES_TO_COPY = ['index.html', 'styles.css'];
const DIRS_TO_COPY = ['src'];

async function buildWeb() {
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });

  for (const file of FILES_TO_COPY) {
    await fs.copyFile(path.join(rootDir, file), path.join(outDir, file));
  }

  for (const dir of DIRS_TO_COPY) {
    await fs.cp(path.join(rootDir, dir), path.join(outDir, dir), { recursive: true });
  }

  console.log('Built static web bundle into www/');
}

buildWeb().catch((err) => {
  console.error('Web build failed:', err);
  process.exit(1);
});
