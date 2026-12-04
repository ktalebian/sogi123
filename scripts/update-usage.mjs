import {globSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {load} from 'cheerio';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const client = '/_archive/usage.js';
const checkOnly = process.argv.includes('--check');

function sectionFor(file, body) {
  if (file.startsWith('_archive/references/')) return 'references';
  if (file === '_resources/podcast/index.html') return 'podcast';
  if (body.hasClass('home')) return 'home';
  if (body.hasClass('search-results')) return 'search';
  if (body.hasClass('single-resource')) return 'resource';
  if (body.hasClass('page-template-page-resource-template')) return 'resources';
  if (body.is('.single-question, .page-template-page-question-template')) return 'faq';
  if (body.is('.single-post, .page-template-page-updates, .author, .category')) return 'updates';
  return 'general';
}

let pages = 0;
for (const file of globSync('**/*.html', {cwd: dist}).sort()) {
  const path = join(dist, file);
  const source = readFileSync(path, 'utf8');
  const $ = load(source, {sourceCodeLocationInfo: true});
  if (file === '404.html' || $('meta[http-equiv="refresh" i]').length) continue;

  const section = sectionFor(file, $('body'));
  const tag = `<script defer src="${client}" data-section="${section}" referrerpolicy="no-referrer"></script>`;
  const existing = $(`script[src="${client}"]`);
  if (existing.length > 1) throw new Error('Duplicate usage script in ' + file);

  // Edit only the tag. Serializing a full WordPress capture would rewrite its markup.
  const location = existing[0]?.sourceCodeLocation;
  const close = $('head')[0].sourceCodeLocation.endTag.startOffset;
  const result = location
    ? source.slice(0, location.startOffset) + tag + source.slice(location.endOffset)
    : source.slice(0, close) + tag + '\n' + source.slice(close);
  if (result !== source) {
    if (checkOnly) throw new Error('Missing or stale usage script in ' + file);
    writeFileSync(path, result);
  }
  pages++;
}
console.log(`Verified usage instrumentation on ${pages} pages.`);
