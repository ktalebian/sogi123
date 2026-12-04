document.addEventListener('DOMContentLoaded', function () {
  setTimeout(() => $('.home-video').addClass('fading'), 3300);
  setTimeout(() => $('.home-video').addClass('hidden'), 4000);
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

  const dialog = document.querySelector('.ays-pb-modal_2');
  if (!dialog) return;
  const overlay = dialog.closest('.ays-pb-modals');
  const close = dialog.querySelector('.ays-pb-modal-close');
  const title = dialog.querySelector('h2');
  if (!close || !title || !overlay) return;

  title.id = 'announcement-title';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.tabIndex = -1;
  close.setAttribute('role', 'button');
  close.setAttribute('aria-label', french ? 'Fermer l’annonce' : 'Close announcement');
  close.tabIndex = 0;

  if (french) {
    title.textContent = 'Une annonce importante concernant SOGI 123';
    const paragraphs = dialog.querySelectorAll('.pum-content p');
    if (paragraphs.length >= 3) {
      paragraphs[0].textContent = 'La Fondation ARC, qui a créé et soutenu SOGI 123, met progressivement fin à ses activités.';
      paragraphs[1].textContent = 'Même si la Fondation ARC met fin à ses activités, l’importance et les retombées de SOGI 123 demeurent. Le conseil d’administration étudie la possibilité de confier SOGI 123 à un organisme qui partage ses valeurs.';
      const link = paragraphs[2].querySelector('a');
      if (link) link.textContent = 'Lire l’annonce complète (en anglais)';
    }
    const timer = dialog.querySelector('.ays_pb_timer span');
    if (timer) timer.parentElement.replaceChildren('Fermeture dans ', timer, ' secondes');
  }

  // Keep the original popup's appearance, timing and dismissal handlers.
  // Observe both the backdrop and the panel: the plugin hides them separately.
  let open = false;
  let returnFocus;
  function updateFocus() {
    const visible = !!dialog.getClientRects().length && getComputedStyle(overlay).visibility !== 'hidden';
    if (visible === open) return;
    open = visible;
    if (open) {
      returnFocus = document.activeElement;
      dialog.focus({preventScroll: true});
    } else if (dialog.contains(document.activeElement) || document.activeElement === document.body) {
      const target = returnFocus && returnFocus !== document.body ? returnFocus : document.querySelector('header a[href]');
      if (target && target.isConnected) target.focus({preventScroll: true});
    }
  }
  const observer = new MutationObserver(updateFocus);
  for (const node of [overlay, dialog]) {
    observer.observe(node, {attributes: true, attributeFilter: ['class', 'style']});
  }
  updateFocus();

  document.addEventListener('keydown', event => {
    if (!open) return;
    if (event.key === 'Escape' || (event.target === close && ['Enter', ' '].includes(event.key))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close.click();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')]
      .filter(node => node.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    const focused = document.activeElement;
    if (event.shiftKey && (focused === first || focused === dialog || !dialog.contains(focused))) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && (focused === last || !dialog.contains(focused))) {
      event.preventDefault();
      first?.focus();
    }
  }, true);
});
