import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const dist = new URL('../dist/', import.meta.url);
const sourceOrigin = 'https://www.sogieducation.org';
const fallback = '/wp-content/uploads/2024/02/banner_hot.jpg';
const media = JSON.parse(readFileSync(new URL('../preservation/media-inventory.json', import.meta.url)));
const images = new Map();
const headings = new Map();
for (const { source_url, mime_type, media_details } of media) {
  const entries = [{ ...media_details, source_url, mime_type }, ...Object.values(media_details.sizes ?? {})];
  const versions = [];
  for (const item of entries) {
    if (!item.source_url || !item.width || !item.height) continue;
    const path = new URL(item.source_url).pathname;
    const type = item.mime_type;
    if (['image/jpeg', 'image/png'].includes(type) && existsSync(new URL('.' + path, dist))) {
      if (item.width > 4096 || item.height > 4096 || statSync(new URL('.' + path, dist)).size >= 5_000_000) continue;
      const variant = { path, type, width: item.width, height: item.height };
      versions.push(variant);
      images.set(path, variant);
    }
  }
  const preferred = versions.filter(item => item.width >= 200 && item.height >= 100)
    .sort((a, b) => b.width - a.width)[0];
  const originalPath = new URL(source_url).pathname;
  if (preferred && !images.has(originalPath)) images.set(originalPath, preferred);
}

function text(value) {
  return String(value ?? '').replace(/\s+/gu, ' ').trim();
}

function imagePath(value, origin) {
  if (!value) return;
  const url = new URL(value, origin);
  if (url.origin === origin || url.origin === sourceOrigin) return url.pathname;
}

export function getSeoImage({ $, $original = $, origin }) {
  const originalImage = imagePath($original('meta[property="og:image"]').attr('content'), origin);
  const content = $('main .flexible-content img, main .top-level-section img');
  const heroStyle = $original('main .hero').first().attr('style') ?? '';
  const heroImage = imagePath(heroStyle.match(/url\(\s*['"]?([^)'"]+)/u)?.[1], origin);
  const candidates = [
    originalImage !== fallback && originalImage,
    ...content.toArray().map(node => imagePath($(node).attr('src'), origin)),
    heroImage,
    fallback
  ];
  for (const path of candidates) {
    const dimensions = images.get(path);
    if (!dimensions || dimensions.width < 200 || dimensions.height < 100) continue;
    const alt = text(content.filter((_, el) => imagePath($(el).attr('src'), origin) === path).first().attr('alt'));
    const { path: imagePathname, type, width, height } = dimensions;
    const image = { url: new URL(imagePathname, origin).href, type, width, height };
    if (alt) image.alt = alt;
    return image;
  }
  throw new Error('The archive social image is unavailable.');
}

function originalGraph($original) {
  return $original('script[type="application/ld+json"]').toArray().flatMap(node => {
    const parsed = JSON.parse($original(node).text());
    return parsed['@graph'] ?? [parsed];
  });
}

function heading(path) {
  if (!headings.has(path)) {
    const file = fileURLToPath(new URL('.' + path + 'index.html', dist));
    const label = existsSync(file) ? text(load(readFileSync(file))('main h1').first().text()) : '';
    headings.set(path, label);
  }
  return headings.get(path);
}

function makeBreadcrumbs(path, home, $, french, title, origin, collectionLabel) {
  if (path === home) return;
  const crumbs = [{ path: home, label: french ? 'Accueil' : 'Home' }];
  let section = '';
  if ($('body').hasClass('single-resource')) section = french ? '/ressources/' : '/resources/';
  if ($('body').hasClass('single-question')) section = french ? '/notre-travail/les-reponses-a-vos-questions/' : '/our-work/questions-answered/';
  if ($('body').hasClass('single-post')) section = french ? '/actualites/' : '/updates/';
  const parents = (section || path.replace(/[^/]+\/$/u, '')).split('/').filter(Boolean);
  let parent = '/';
  for (const part of parents) {
    parent += part + '/';
    const label = heading(parent);
    if (label && parent !== home && parent !== path) crumbs.push({ path: parent, label });
  }
  const label = collectionLabel || text($('main h1').first().text()) || title;
  crumbs.push({ path, label });
  return {
    '@type': 'BreadcrumbList',
    '@id': new URL(path + '#breadcrumb', origin).href,
    itemListElement: crumbs.map(({ path, label }, i) => ({
      '@type': 'ListItem', position: i + 1, name: label, item: new URL(path, origin).href
    }))
  };
}

export function getSeoSchema(args) {
  const { path, language, title, description, $, origin } = args;
  const $original = args.$original ?? $;
  const french = /^fr\b/iu.test(language);
  const locale = french ? 'fr-CA' : 'en-CA';
  const home = french ? '/fr-home/' : '/';
  const url = new URL(path, origin).href;
  const website = {
    '@type': 'WebSite',
    '@id': new URL('/#website', origin).href,
    url: new URL('/', origin).href,
    name: 'SOGI 123 Archive',
    alternateName: 'Archives SOGI 123',
    inLanguage: ['en-CA', 'fr-CA']
  };
  const original = originalGraph($original);
  const pageRecord = original.find(node => ['WebPage', 'CollectionPage', 'ProfilePage'].includes(node['@type']));
  const originalArticle = original.find(node => node['@type'] === 'Article');
  const archiveIndex = $('body').hasClass('archive');
  const originalCrumbs = original.find(node => node['@type'] === 'BreadcrumbList');
  const sectionLabel = archiveIndex ? originalCrumbs?.itemListElement?.at(-1)?.name : '';
  const crumbs = makeBreadcrumbs(path, home, $, french, title, origin, sectionLabel);
  const image = args.image ?? getSeoImage(args);
  const imageNode = {
    '@type': 'ImageObject', '@id': url + '#image', contentUrl: image.url,
    url: image.url, width: image.width, height: image.height, encodingFormat: image.type
  };
  if (image.alt) imageNode.caption = image.alt;
  const page = {
    '@type': archiveIndex || $('main .resources-page, main .updates-page').length ? 'CollectionPage' : 'WebPage',
    '@id': url, url, name: title, description, inLanguage: locale,
    isPartOf: { '@id': website['@id'] },
    primaryImageOfPage: { '@id': imageNode['@id'] }
  };
  // Only attribute a source when its captured canonical points to the very same route.
  const source = pageRecord?.url ?? $original('link[rel="canonical"]').attr('href');
  if (source) {
    const originalUrl = new URL(source, sourceOrigin);
    if (originalUrl.origin === sourceOrigin && decodeURI(originalUrl.pathname) === decodeURI(path)) page.isBasedOn = originalUrl.href;
  }
  const graph = [website, page, imageNode];
  if (crumbs) {
    page.breadcrumb = { '@id': crumbs['@id'] };
    graph.push(crumbs);
  }
  if (originalArticle && $('body').hasClass('single-post')) {
    const article = {
      '@type': 'Article', '@id': url + '#article', headline: text($('main h1').first().text()) || originalArticle.headline,
      description, inLanguage: locale, mainEntityOfPage: { '@id': url }, image: { '@id': imageNode['@id'] }
    };
    if (page.isBasedOn) article.isBasedOn = page.isBasedOn;
    for (const field of ['datePublished', 'dateModified']) {
      if (originalArticle[field]) article[field] = originalArticle[field];
    }
    const author = originalArticle.author;
    const authorName = text(author?.name || original.find(node => node['@id'] === author?.['@id'])?.name);
    if (authorName) article.author = { '@type': authorName === 'SOGI 123' ? 'Organization' : 'Person', name: authorName };
    page.mainEntity = { '@id': article['@id'] };
    graph.push(article);
  }
  if ($('body').hasClass('single-question')) {
    const name = text($('main h1').first().text());
    const answer = $('main .flexible-content').first().find('p, li').toArray().map(el => text($(el).text())).filter(Boolean).join(' ');
    if (name && answer) {
      page['@type'] = 'FAQPage';
      page.mainEntity = [{ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } }];
    }
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}
