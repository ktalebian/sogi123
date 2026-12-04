(async () => {
  const lang = document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  const params = new URLSearchParams(location.search);
  const term = params.getAll('s').at(-1)?.trim() || '';
  const normalize = str => str.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const keyword = normalize(term);
  const words = keyword.split(/\s+/).filter(Boolean);
  const view = new Vue({
    el: 'section.search-results',
    data: {results: null, older: null, newer: null}
  });
  const heading = document.querySelector('.hero h1');
  if (term) {
    heading.textContent = lang === 'fr' ? 'Résultats pour « ' + term + ' »' : 'Results for “' + term + '”';
    const archiveName = document.querySelector('meta[property="og:site_name"]')?.content
      || (lang === 'fr' ? 'Archives SOGI 123' : 'SOGI 123 Archive');
    document.title = heading.textContent + ' | ' + archiveName;
  }
  document.querySelectorAll('input[name="s"]').forEach(field => { field.value = term; });
  for (const option of document.querySelectorAll('.pll-switcher-select option')) {
    option.value = '/_archive/search/' + option.lang.slice(0, 2) + '/?s=' + encodeURIComponent(term);
  }
  const response = await fetch('/_archive/catalog/search-' + lang + '.json');
  if (!response.ok) throw new Error('Search index is unavailable');
  const index = await response.json();
  const scored = [];
  for (const entry of index) {
    if (words.length && words.every(word => entry.searchText.includes(word))) {
      const title = normalize(entry.title);
      let score = 0;
      if (title.includes(keyword)) score = 5;
      else if (words.every(word => title.includes(word))) score = 4;
      else if (words.some(word => title.includes(word))) score = 3;
      else if (words.length > 1 && normalize(entry.excerpt).includes(keyword)) score = 2;
      else if (words.length > 1 && entry.content?.includes(keyword)) score = 1;
      scored.push({entry, score});
    }
  }
  scored.sort((a,b) => b.score - a.score || b.entry.date.localeCompare(a.entry.date));
  const perPage = 20;
  const lastPage = Math.max(1, Math.ceil(scored.length / perPage));
  const page = Math.max(1, Math.min(lastPage, parseInt(params.get('pg'), 10) || 1));
  const pageLink = target => '?s=' + encodeURIComponent(term) + '&pg=' + target;
  view.results = scored.slice((page - 1) * perPage, page * perPage).map(({entry}) => entry);
  view.older = page < lastPage ? pageLink(page + 1) : null;
  view.newer = page > 1 ? pageLink(page - 1) : null;
})();
