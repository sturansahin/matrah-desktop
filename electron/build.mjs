import * as esbuild from 'esbuild';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist-electron');

// Main Process (Node.js ortamı - CommonJS)
await esbuild.build({
  entryPoints: [path.join(__dirname, 'main.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  outfile: path.join(outDir, 'main.js'),
  sourcemap: true
});

// Preload Script (Sandboxed Renderer Köprüsü - tek parça CommonJS zorunludur)
await esbuild.build({
  entryPoints: [path.join(__dirname, 'preload.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'chrome134',
  external: ['electron'],
  outfile: path.join(outDir, 'preload.js'),
  sourcemap: true
});

console.log('Electron main & preload bundled cleanly -> dist-electron/');
