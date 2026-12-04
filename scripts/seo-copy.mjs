import pageCopy from './seo-page-copy.mjs';
import questionCopy from './seo-question-copy.mjs';
import resourceCopy from './seo-resource-copy.mjs';

const editorialCopy = new Map(Object.entries({...pageCopy, ...questionCopy, ...resourceCopy}));
const plain = text => (text || '').replace(/\s+/gu, ' ').trim();

export function getSeoCopy({path, language, $, $original}) {
  const french = language.toLowerCase().startsWith('fr');
  const brand = french ? 'Archives SOGI 123' : 'SOGI 123 Archive';
  const slug = decodeURIComponent(path).replace(/(?:index\.html)?\/?$/, '/');
  const copy = editorialCopy.get(slug);
  if (copy) return {title: copy.title ?? copy.name + ' | ' + brand, description: copy.description};

  // For a new page without editorial copy, use only its own published wording.
  const source = $original || $;
  const name = plain(source('main h1').first().text())
    || plain(source('title').text()).replace(/\s*[-|]\s*(?:SOGI 123(?: Archive)?|Archives SOGI 123)$/iu, '');
  const originalDescription = plain(source('meta[name="description"]').attr('content'));
  return {title: name ? name + ' | ' + brand : brand, description: originalDescription};
}
