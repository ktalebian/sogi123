// Preserve direct links to each section and give its submenu a separate disclosure.
(function () {
  const nav = document.getElementById('site-navigation');
  if (!nav) return;

  const toggle = nav.querySelector('.menu-toggle');
  const drawer = nav.querySelector('.nav-drawer');
  const menu = drawer && drawer.querySelector('ul');
  if (!toggle || !menu) return;
  const mobile = window.matchMedia('(max-width: 68.6875rem)');
  const french = document.documentElement.lang.startsWith('fr');
  const controls = [];

  menu.classList.add('nav-menu');
  // The original nav list and main landmark both used the id "main".
  menu.id = 'primary-menu';
  drawer.id = 'navigation-drawer';
  toggle.setAttribute('aria-controls', drawer.id);
  nav.setAttribute('aria-label', french ? 'Navigation principale' : 'Primary navigation');

  function setSubmenu(control, open) {
    control.button.setAttribute('aria-expanded', String(open));
    control.item.classList.toggle('focus', open);
    control.list.hidden = !open;
    control.list.inert = !open;
  }

  function resetSubmenus() {
    for (const control of controls) {
      setSubmenu(control, false);
      control.button.hidden = !mobile.matches;
      if (!mobile.matches) {
        control.list.hidden = false;
        control.list.inert = false;
      }
    }
  }

  function setDrawer(open, restoreFocus = false) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', french
      ? (open ? 'Fermer le menu' : 'Ouvrir le menu')
      : (open ? 'Close menu' : 'Open menu'));
    nav.classList.toggle('toggled', open);
    document.body.classList.toggle('nav-toggled', open);
    document.documentElement.classList.toggle('no-scroll', open);
    drawer.inert = mobile.matches && !open;
    if (open) menu.querySelector('a[href]').focus();
    else resetSubmenus();
    if (restoreFocus) toggle.focus();
  }

  for (const [index, link] of [...menu.querySelectorAll('li > a')].entries()) {
    const item = link.parentElement;
    const list = item.querySelector(':scope > ul');
    if (!list) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'submenu-toggle';
    list.id = 'navigation-submenu-' + index;
    button.setAttribute('aria-controls', list.id);
    button.setAttribute('aria-label', (french ? 'Sous-menu ' : 'Submenu for ') + link.textContent.trim());
    link.after(button);
    const control = { item, list, button };
    controls.push(control);
    button.addEventListener('click', () => {
      const opening = button.getAttribute('aria-expanded') !== 'true';
      for (const other of controls) {
        if (other !== control && !other.item.contains(item)) setSubmenu(other, false);
      }
      setSubmenu(control, opening);
    });
    // Keep desktop flyouts open while keyboard focus moves among descendants.
    item.addEventListener('focusin', () => {
      if (!mobile.matches) {
        list.hidden = false;
        item.classList.add('focus');
      }
    });
    item.addEventListener('focusout', event => {
      if (!mobile.matches && !item.contains(event.relatedTarget)) item.classList.remove('focus');
    });
    if (item.parentElement === menu) {
      item.addEventListener('pointerenter', () => {
        if (!mobile.matches) list.hidden = false;
      });
      link.addEventListener('keydown', event => {
        if (!mobile.matches && event.key === 'ArrowDown') {
          event.preventDefault();
          list.hidden = false;
          list.querySelector('a[href]').focus();
        }
      });
    }
  }

  // Escape also dismisses flyouts opened by hover while focus is elsewhere.
  document.addEventListener('keydown', event => {
    if (mobile.matches || event.key !== 'Escape' || event.defaultPrevented) return;
    const flyouts = menu.querySelectorAll(':scope > li:is(:hover, :focus-within) > ul:not([hidden])');
    for (const list of flyouts) {
      if (list.contains(document.activeElement)) list.parentElement.querySelector('a').focus();
      list.hidden = true;
      event.preventDefault();
    }
  });

  setDrawer(false);
  toggle.addEventListener('click', () => {
    const opening = !nav.classList.contains('toggled');
    setDrawer(opening, !opening);
  });
  mobile.addEventListener('change', () => setDrawer(false));
  document.addEventListener('click', event => {
    if (nav.classList.contains('toggled') && !nav.contains(event.target)) setDrawer(false);
  });
  nav.addEventListener('keydown', event => {
    if (!nav.classList.contains('toggled') || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      // An open search field gets its own Escape handler.
      if (event.target.closest('.custom-searchform.search-visible')) return;
      event.preventDefault();
      setDrawer(false, true);
    } else if (event.key === 'Tab') {
      const visible = [...nav.querySelectorAll('a[href], button, select, input:not([type="hidden"])')]
        .filter(node => !node.disabled && !node.closest('[inert], [hidden]') && node.getClientRects().length);
      const first = visible[0], last = visible[visible.length - 1];
      if (event.shiftKey && event.target === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  // Both inline Polylang listeners bind to the first of two identically named selects.
  for (const [index, select] of [...nav.querySelectorAll('.pll-switcher-select')].entries()) {
    select.id = 'site-language-' + (index + 1);
    select.setAttribute('aria-label', french ? 'Langue du site' : 'Website language');
    select.addEventListener('change', event => {
      event.stopImmediatePropagation();
      window.location.assign(select.value);
    }, true);
  }
  if (french) {
    const smallDonate = nav.querySelector('.header-buttons-small-screens a[href="/donate/"]');
    if (smallDonate) smallDonate.href = '/faites-un-don/';
  }
})();
