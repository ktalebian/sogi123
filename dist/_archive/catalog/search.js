(async () => {
  const lang = document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  const params = new URLSearchParams(location.search);
  const term = params.getAll('s').filter(value => value.trim()).at(-1)?.trim() || '';
  const normalize = str => str.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const keyword = normalize(term);
  const words = keyword.split(/\s+/).filter(Boolean);
  const isFrench = lang === 'fr';
  const section = document.querySelector('section.search-results');
  const heading = document.querySelector('.hero h1');
  heading.textContent += term;
  document.title = heading.textContent + ' - SOGI 123';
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
      const score = title.includes(keyword) ? 3 : words.every(word => title.includes(word)) ? 2 : words.some(word => title.includes(word)) ? 1 : 0;
      scored.push({entry, score});
    }
  }
  scored.sort((a,b) => b.score - a.score || b.entry.date.localeCompare(a.entry.date));
  const perPage = 20;
  const lastPage = Math.max(1, Math.ceil(scored.length / perPage));
  const page = Math.max(1, Math.min(lastPage, parseInt(params.get('pg'), 10) || 1));
  const element = (tag, name, text) => {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  };
  const empty = section.querySelector('h2');
  if (scored.length) {
    empty.remove();
    const list = element('ol', 'results-list');
    for (const {entry} of scored.slice((page - 1) * perPage, page * perPage)) {
      const li = element('li');
      const heading = element('h3');
      const link = element('a', '', entry.title);
      link.href = entry.link;
      heading.append(link);
      const more = element('a', 'continue-reading');
      more.href = entry.link;
      more.append(element('p', 'continue-reading', isFrench ? 'Lire la suite...' : 'Continue reading...'));
      li.append(heading, element('p', '', entry.excerpt), more);
      list.append(li);
    }
    section.prepend(list);
    if (lastPage > 1) {
      const nav = element('nav', 'paging-navigation');
      nav.id = 'nav-below';
      nav.setAttribute('aria-label', 'Post navigation');
      const addLink = (target, name, label) => {
        const div = element('div', 'nav-' + name);
        const a = element('a', '', label);
        a.href = '?s=' + encodeURIComponent(term) + '&pg=' + target;
        div.append(a);
        nav.append(div);
      };
      if (page < lastPage) addLink(page + 1, 'previous', '← Older posts');
      if (page > 1) addLink(page - 1, 'next', 'Newer posts →');
      list.after(nav);
    }
  }
  empty.hidden = false;
})();
