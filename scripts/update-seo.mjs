import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { ARCHIVE_ORIGIN, getSeoInventory, writeCrawlFiles } from './seo-urls.mjs';
import { getSeoCopy } from './seo-copy.mjs';
import { getSeoImage, getSeoSchema } from './seo-schema.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const check = process.argv.includes('--check');
const pages = getSeoInventory();
const indexed = new Set();
const managedTags = [
  'title', 'link[rel="canonical"]', 'link[hreflang]', 'script[type="application/ld+json"]',
  'meta[name="description"]', 'meta[name="robots"]', 'meta[name="google-site-verification"]',
  'meta[property^="og:"]', 'meta[property^="article:"]', 'meta[name^="twitter:"]', 'meta[property^="twitter:"]',
].join(',');

function originalDocument(path) {
  const sha = createHash('sha256').update('https://www.sogieducation.org' + path).digest('hex');
  const file = join(root, 'preservation/original-html', sha + '.html');
  return existsSync(file) ? load(readFileSync(file, 'utf8')) : undefined;
}

function metadata(context, entry) {
  const { title, description } = getSeoCopy(context);
  if (!title?.trim() || !description?.trim()) throw new Error('Missing search copy for ' + context.path);
  const fragment = load('', {}, false);
  const lines = [];
  function add(tag, attributes, text) {
    const element = fragment('<' + tag + '>').attr(attributes);
    if (text !== undefined) element.text(text);
    lines.push(fragment.html(element));
  }
  const meta = (name, content) => add('meta', { name, content });
  const property = (name, content) => add('meta', { property: name, content });
  add('title', {}, title);
  meta('description', description);
  meta('robots', entry ? 'index, follow, max-image-preview:large' : 'noindex, follow');
  if (!entry) return lines.join('\n');

  const canonical = new URL(entry.path, ARCHIVE_ORIGIN).href;
  add('link', { rel: 'canonical', href: canonical });
  for (const [hreflang, path] of Object.entries(entry.alternates)) {
    add('link', { rel: 'alternate', hreflang, href: new URL(path, ARCHIVE_ORIGIN).href });
  }
  const fullContext = { ...context, title, description };
  const image = getSeoImage(fullContext);
  const schema = getSeoSchema({ ...fullContext, image });
  const siteName = entry.language === 'fr-CA' ? 'Archives SOGI 123' : 'SOGI 123 Archive';
  property('og:site_name', siteName);
  property('og:type', entry.group === 'post' ? 'article' : 'website');
  property('og:locale', entry.language.replace('-', '_'));
  for (const lang of Object.keys(entry.alternates)) {
    if (lang !== entry.language && lang !== 'x-default') property('og:locale:alternate', lang.replace('-', '_'));
  }
  property('og:url', canonical);
  property('og:title', title);
  property('og:description', description);
  if (image) {
    property('og:image', image.url);
    if (image.alt) property('og:image:alt', image.alt);
    if (image.type) property('og:image:type', image.type);
    if (image.width && image.height) {
      property('og:image:width', String(image.width));
      property('og:image:height', String(image.height));
    }
  }
  // X accepts the Open Graph title, description and image as its card fields.
  meta('twitter:card', image ? 'summary_large_image' : 'summary');
  add('script', { type: 'application/ld+json' }, JSON.stringify(schema).replace(/</g, '\\u003c'));
  return lines.join('\n');
}

function archiveNotice(french) {
  const name = french ? 'Archive indépendante' : 'Independent archive';
  const date = french ? '4 déc. 2026' : 'Dec 4, 2026';
  const purpose = french
    ? 'Copie à des fins de conservation uniquement. Ce site n’est affilié ni à SOGI 123 ni à la Fondation ARC.'
    : 'This copy is for preservation only. This site is not affiliated with SOGI 123 or ARC Foundation.';
  const announcement = french
    ? 'Annonce de fermeture (en anglais)'
    : 'ARC Foundation closure notice';
  const dismiss = french ? 'Fermer l’annonce' : 'Dismiss archive notice';
  return `<div class="archive-notice" role="region" aria-label="${name}" data-nosnippet>
    <div>
      <strong>${name}</strong> · <time datetime="2026-12-04">${date}</time>
      <a href="/an-update-on-sogi-123/">${announcement}</a>
      <span class="archive-notice__purpose">${purpose}</span>
    </div>
    <button type="button" aria-label="${dismiss}" hidden>×</button>
  </div>`;
}

// Patch the parsed elements at their source locations. Serializing entire
// captures would also rewrite the preserved WordPress markup, scripts and CSS.
function updateDocument(source, $, generated) {
  const title = $('head > title').first()[0];
  if (!title) throw new Error('Missing original title');
  const nodes = $('head').contents().toArray().filter(node =>
    $(node).is(managedTags) || (node.type === 'comment' && /Yoast SEO plugin/i.test(node.data))
  );
  const edits = nodes.map(node => {
    let { startOffset: start, endOffset: end } = node.sourceCodeLocation;
    const lineStart = source.lastIndexOf('\n', start - 1) + 1;
    const lineEnd = source.indexOf('\n', end);
    let replacement = node === title ? generated : '';
    if (lineEnd >= 0 && !source.slice(lineStart, start).trim() && !source.slice(end, lineEnd).trim()) {
      start = lineStart;
      end = lineEnd + 1;
      if (replacement) replacement += '\n';
    }
    return { start, end, replacement };
  });
  const site = $('body > .site').first()[0];
  if (site) {
    const existing = $('body > .archive-notice').first()[0]?.sourceCodeLocation;
    const start = existing?.startOffset ?? site.sourceCodeLocation.startOffset;
    const notice = archiveNotice($('html').attr('lang').startsWith('fr'));
    edits.push({ start, end: existing?.endOffset ?? start, replacement: existing ? notice : notice + '\n\t' });
  }
  let result = source;
  for (const { start, end, replacement } of edits.reverse()) {
    result = result.slice(0, start) + replacement + result.slice(end);
  }
  return result;
}

let changed = 0;
for (const file of globSync('**/*.html', { cwd: dist }).sort()) {
  const path = '/' + file.replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/');
  const absoluteFile = join(dist, file);
  const source = readFileSync(absoluteFile, 'utf8');
  const $ = load(source, { sourceCodeLocationInfo: true });
  let result;
  if ($('meta[http-equiv="refresh" i]').length) {
    if (pages.has(path)) throw new Error('Indexable page redirects: ' + path);
    if ($('meta[name="robots"]').attr('content')?.includes('noindex')) continue;
    const where = $('meta[http-equiv="refresh" i]')[0].sourceCodeLocation.startOffset;
    result = source.slice(0, where) + '<meta name="robots" content="noindex, follow">' + source.slice(where);
  } else {
    const entry = pages.get(path);
    if (entry) indexed.add(path);
    const language = entry?.language ?? $('html').attr('lang') ?? 'en-CA';
    const context = { path, language, group: entry?.group, $, $original: originalDocument(path), origin: ARCHIVE_ORIGIN };
    result = updateDocument(source, $, metadata(context, entry));
  }
  if (source === result) continue;
  if (check) throw new Error('Stale archive metadata: ' + path);
  writeFileSync(absoluteFile, result);
  changed++;
}
if (indexed.size !== pages.size) throw new Error('Missing content for a sitemap entry');
const pdfCount = writeCrawlFiles(pages, { check });
console.log(`Checked ${indexed.size} indexable pages and ${pdfCount} distinct PDFs. Updated ${changed} HTML files.`);
