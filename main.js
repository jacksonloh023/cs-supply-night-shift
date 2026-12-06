(() => {
  const filters = [...document.querySelectorAll('[data-filter]')];
  const cards = [...document.querySelectorAll('#catalog-grid [data-type]')];
  const count = document.querySelector('#collection-count');
  const status = document.querySelector('#filter-status');
  const { products, packages } = window.ZynaxCatalog;
  // Keep the accessible static catalogue in step with the same prices used in the bag.
  for (const button of document.querySelectorAll('[data-product]')) {
    const item = products[button.dataset.product];
    const price = button.querySelector('.price, small');
    if (price) price.textContent = 'RM' + item.price;
    button.setAttribute('aria-label', 'View ' + item.name + ', RM' + item.price);
  }
  for (const row of document.querySelectorAll('.package-row')) {
    const offer = packages[row.querySelector('[data-package]').dataset.package];
    const original = row.querySelector('s');
    original.textContent = 'RM' + offer.original;
    original.setAttribute('aria-label', 'Original price RM' + offer.original);
    row.querySelector('.package-price strong').textContent = 'RM' + offer.price;
  }
  const campaign = document.querySelector('.campaign');
  const selector = campaign.querySelector('.feature-selector');
  const featureButtons = [...selector.querySelectorAll('[data-feature]')];
  const cover = campaign.querySelector('.campaign-cover');
  const stage = campaign.querySelector('.feature-stage');
  const pieces = stage.querySelector('.feature-pieces');
  const caption = campaign.querySelector('.copy p');
  const jacketCaption = caption.textContent;
  const featureLink = campaign.querySelector('.hero-product');
  const featureName = featureLink.querySelector('strong');
  const featurePrice = featureLink.querySelector('small');
  const featureStatus = campaign.querySelector('[data-feature-status]');

  function productCutout(id, view, design) {
    const product = products[id];
    const photo = design ? product.designs[design].photo : product.photos[view];
    const img = document.createElement('img');
    img.alt = '';
    img.src = 'assets/' + photo + '.webp';
    img.dataset.piece = design || id;
    img.dataset.view = view;
    return img;
  }

  function showFeature(id) {
    const offer = packages[id];
    const featured = offer || products[id];
    const price = (id === 'jacket' ? 'RM' : 'From RM') + featured.price;
    const showingJacket = id === 'jacket';
    for (const button of featureButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.feature === id));
    }
    cover.hidden = !showingJacket;
    stage.hidden = showingJacket;
    stage.dataset.feature = id;
    if (offer) {
      // Use the actual package members and design photographs from the store catalogue.
      const images = offer.items.map(item =>
        productCutout(item.id, item.id === 'tee' ? 'back' : 'front', item.design)
      );
      pieces.replaceChildren(...images);
      stage.setAttribute('aria-label', offer.name + ': ' + offer.contents + '.');
      caption.textContent = offer.contents + '. Save RM' + offer.savings + ' together.';
      delete featureLink.dataset.product;
      featureLink.dataset.package = id;
    } else {
      if (id === 'tee') {
        pieces.replaceChildren(productCutout(id, 'front'), productCutout(id, 'back'));
        stage.setAttribute('aria-label', 'Front and back of the cream ZYNAX detective T-shirt.');
      }
      caption.textContent = showingJacket ? jacketCaption : featured.description;
      delete featureLink.dataset.package;
      featureLink.dataset.product = id;
    }
    featureName.textContent = featured.name;
    featurePrice.textContent = price;
    featureLink.setAttribute('aria-label', 'View ' + featured.name + ', ' + price);
    featureStatus.textContent = featured.name + ', ' + price + '.';
  }

  for (const button of featureButtons) {
    button.addEventListener('click', () => showFeature(button.dataset.feature));
  }
  selector.hidden = false;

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
  matchMedia('(min-width: 801px)').addEventListener('change', e => {if (e.matches) showMenu(false);});
})();
