(() => {
  const section = document.currentScript.dataset.section;
  if (location.origin !== 'https://sogi123archive.org' ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || !window.fetch) return;

  const language = document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  function record(event) {
    fetch('/api/usage/', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({event, language, section}),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true
    }).catch(() => {});
  }

  function countLoad() {
    record('page_view');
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
