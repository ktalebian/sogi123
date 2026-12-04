/* Serve the original Vue catalogues from the site's archived WordPress data. */
const archiveCatalog = {
  datasets: new Map(),
  async get(request) {
    const url = new URL(request, window.location.href);
    const kind = url.pathname.split('/').pop();
    if (!this.datasets.has(kind)) {
      this.datasets.set(kind, fetch('/_archive/catalog/' + kind + '.json').then(response => {
        if (!response.ok) throw new Error('Could not load archived catalogue: ' + kind);
        return response.json();
      }));
    }
    const rows = await this.datasets.get(kind);
    const params = url.searchParams;
    const words = (params.get('search') || '').toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim().split(/\s+/).filter(Boolean);
    const taxonomies = ['region', 'grade_level', 'resource_language', 'resource_type', 'question-category', 'categories'];
    // Resources are intentionally bilingual. FAQ and news templates display only their page language.
    const pageLanguage = document.documentElement.lang.split('-')[0];
    const filtered = rows.filter(row =>
      (kind === 'resource' || row.language === pageLanguage) &&
      taxonomies.every(key => !params.has(key) || row[key]?.includes(Number(params.get(key)))) &&
      words.every(word => row.searchText.includes(word))
    );
    const perPage = Number(params.get('per_page'));
    const start = (Number(params.get('page') || 1) - 1) * perPage;
    return {
      data: filtered.slice(start, start + perPage),
      headers: {'x-wp-totalpages': String(Math.ceil(filtered.length / perPage)), 'x-wp-total': String(filtered.length)}
    };
  }
};
