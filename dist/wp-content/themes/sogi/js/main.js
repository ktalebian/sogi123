// Read the dismissal before the browser lays out the page.
const noticeKey = 'sogi-archive-notice-20261204-v2';
try {
  if (sessionStorage.getItem(noticeKey)) document.documentElement.classList.add('notice-dismissed');
} catch {
  // The notice also works when storage is disabled.
}

document.addEventListener('DOMContentLoaded', function () {
  const notice = document.querySelector('.archive-notice');
  if (!notice) return;
  const dismiss = notice.querySelector('button');
  dismiss.hidden = false;
  dismiss.addEventListener('click', () => {
    notice.hidden = true;
    document.querySelector('#header .home-logo')?.focus({preventScroll: true});
    try {
      sessionStorage.setItem(noticeKey, '1');
    } catch {
      // Dismiss for this page only.
    }
  });
});

document.addEventListener('DOMContentLoaded', function () {
  $('.fade-me').waypoint(function () {
    $(this.element).addClass('faded-in');
  }, {offset: '80%'});

  const french = document.documentElement.lang.startsWith('fr');
  const searchToggle = document.querySelector('.header-search');
  const searchForm = document.querySelector('header .header-search-container > .custom-searchform');
  if (searchToggle && searchForm) {
    searchForm.id = 'navigation-search-form';
    searchToggle.setAttribute('aria-controls', searchForm.id);
    searchToggle.setAttribute('aria-expanded', 'false');
    searchToggle.setAttribute('aria-label', french ? 'Rechercher sur le site' : 'Search the site');

    function setSearch(open) {
      searchForm.classList.toggle('search-visible', open);
      searchToggle.setAttribute('aria-expanded', String(open));
      if (open) {
        const input = searchForm.querySelector('input[name="s"]');
        if (input) input.focus();
      }
    }
    searchToggle.addEventListener('click', () => setSearch(!searchForm.classList.contains('search-visible')));
    document.addEventListener('click', event => {
      if (!searchToggle.contains(event.target) && !searchForm.contains(event.target)) setSearch(false);
    });
    searchForm.addEventListener('keydown', event => {
      if (event.key === 'Escape' && searchToggle.getClientRects().length) {
        event.preventDefault();
        event.stopPropagation();
        setSearch(false);
        searchToggle.focus();
      }
    });
  }
});
