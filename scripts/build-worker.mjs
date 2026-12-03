import { createHash } from 'node:crypto';
import { copyFileSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { build } from 'esbuild';
import mime from 'mime-types';

const files = {};
const entries = globSync('**/*', {
  cwd: 'dist',
  withFileTypes: true,
  exclude: ['server', 'server/**', '.openai', '.openai/**'],
});

const paths = entries.filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort();
for (const path of paths) {
  const bytes = readFileSync(path);
  const publicPath = '/' + relative('dist', path).split(sep).join('/');
  const type = mime.contentType(extname(path)) || 'application/octet-stream';
  files[publicPath] = {
    sha256: createHash('sha256').update(bytes).digest('hex'),
    size: bytes.length,
    mime: type === 'application/xml' ? 'application/xml; charset=utf-8' : type,
  };
}

mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json');
writeFileSync('dist/server/manifest.json', JSON.stringify(files));
await build({
  entryPoints: ['worker/index.js'],
  outfile: 'dist/server/index.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  legalComments: 'inline',
  banner: { js: '/* range-parser license\n' + readFileSync('node_modules/range-parser/LICENSE', 'utf8') + '\n*/' },
});
