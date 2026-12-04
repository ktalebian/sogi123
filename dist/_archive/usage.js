(() => {
  const section = document.currentScript.dataset.section;
  if (location.origin !== 'https://sogi123archive.org' ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || !window.fetch) return;

  const language = document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  function send(body) {
    return fetch('/api/usage/', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true
    });
  }

  function record(event) {
    send({event, language, section}).catch(() => {});
  }

  async function countDailyBrowser() {
    const key = 'sogi-archive-last-counted-day';
    async function count() {
      const today = new Date().toISOString().slice(0, 10);
      const previous = localStorage.getItem(key);
      if (previous === today) return;

      // Check that this browser can remember the date before counting it.
      localStorage.setItem(key, previous ?? ' '.repeat(today.length));
      if (previous === null) localStorage.removeItem(key);
      const response = await send({event: 'daily_browser'});
      if (response.ok) localStorage.setItem(key, today);
    }
    if (navigator.locks) return navigator.locks.request(key, count);
    return count();
  }

  function countLoad() {
    record('page_view');
    countDailyBrowser().catch(() => {});
    if (section !== 'search') return;
    const params = new URLSearchParams(location.search);
    const navigation = performance.getEntriesByType('navigation')[0];
    if ((!navigation || navigation.type === 'navigate') &&
        !params.has('pg') && params.getAll('s').at(-1)?.trim()) {
      record('search_submitted');
    }
  }

  function countDownload(event) {
    if (!event.isTrusted || event.defaultPrevented) return;
    const link = event.target.closest?.('a[href]');
    if (link?.origin === location.origin &&
        /^\/(?:wp-content\/uploads|_resources)\//.test(link.pathname) &&
        /\.(?:pdf|docx?|pptx?|zip|mp3|m4a)$/i.test(link.pathname)) {
      record('resource_download_click');
    }
  }

  if (document.prerendering) {
    document.addEventListener('prerenderingchange', countLoad, {once: true});
  } else {
    countLoad();
  }
  document.addEventListener('click', countDownload);
  document.addEventListener('auxclick', event => {
    if (event.button === 1) countDownload(event);
  });
})();
