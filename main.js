(() => {
  const filters = [...document.querySelectorAll('[data-filter]')];
  const cards = [...document.querySelectorAll('#catalog-grid [data-type]')];
  const count = document.querySelector('#collection-count');
  const status = document.querySelector('#filter-status');
  for (const button of filters) {
    button.addEventListener('click', () => {
      const category = button.dataset.filter;
      for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
      for (const card of cards) card.hidden = category !== 'all' && card.dataset.type !== category;
      const visible = cards.filter(card => !card.hidden).length;
      count.textContent = String(visible).padStart(2, '0');
      count.setAttribute('aria-label', visible + ' items');
      status.textContent = visible + ' products shown in ' + button.textContent + '.';
    });
  }
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#mobile-nav');
  function showMenu(open) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  toggle.addEventListener('click', () => showMenu(menu.hidden));
  menu.addEventListener('click', event => {if (event.target.closest('a,button')) showMenu(false);});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {showMenu(false); toggle.focus();}
  });
  matchMedia('(min-width: 701px)').addEventListener('change', e => {if (e.matches) showMenu(false);});
})();
