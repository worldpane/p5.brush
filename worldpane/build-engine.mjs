import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const outDir = resolve(flag('--out', join(repo, 'dist')));
const esbuildModule = flag('--esbuild', 'esbuild');
const esbuild = require(esbuildModule);

const result = await esbuild.build({
  entryPoints: [join(here, 'entry.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['es2022'],
  write: false,
  banner: {
    js: '/* Worldpane Watercolor Brush Engine — adapted from acamposuribe/p5.brush (MIT, see WATERCOLOR-BRUSH-LICENSE.txt) */',
  },
});

const code = result.outputFiles[0].text.replace(/\r\n/g, '\n');
if (/https?:\/\//i.test(code)) throw new Error('Remote URL found in watercolor-brush-engine.js');
if (/\bnew\s+Worker\s*\(/i.test(code)) throw new Error('Web Worker found in watercolor-brush-engine.js');
if (Buffer.byteLength(code, 'utf8') > 1024 * 1024) throw new Error('Engine exceeds 1 MiB');
for (const [, spec] of code.matchAll(/\b(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
  if (!spec.startsWith('./')) throw new Error('Non-relative import in watercolor-brush-engine.js: ' + spec);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'watercolor-brush-engine.js'), code, 'utf8');
copyFileSync(join(repo, 'LICENSE.md'), join(outDir, 'WATERCOLOR-BRUSH-LICENSE.txt'));
writeFileSync(join(outDir, 'watercolor-brush.md'), readFileSync(join(here, 'GUIDE.md'), 'utf8').replace(/\r\n/g, '\n'), 'utf8');

console.log(JSON.stringify({ id: 'watercolor-brush', bytes: Buffer.byteLength(code, 'utf8'), outDir }));
