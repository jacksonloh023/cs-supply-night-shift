(() => {
  'use strict';

  const { products, packages, unitPrice, totals } = window.ZynaxCatalog;
  const storageKey = 'cs-society-merch:zynax:bag:v1';
  const money = amount => 'RM ' + amount.toFixed(2);
  const validProduct = id => typeof id === 'string' && Object.hasOwn(products, id);
  const maxQuantity = 99;
  let bag = readBag();
  let dialog;
  let content;
  let trigger;
  let selected;
  let bundle;

  function imageKey(id, design, view = 'front') {
    const item = products[id];
    return item.designs ? item.designs[design].photo : item.photos[view];
  }

  function matchingLine(left, right) {
    return left.id === right.id && left.size === right.size && left.design === right.design;
  }

  function readBag() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(saved)) return [];
      const checked = [];
      for (const item of saved) {
        if (!item || !validProduct(item.id) || !Number.isInteger(item.quantity) || item.quantity <= 0) continue;
        const sizes = products[item.id].sizes;
        if (sizes ? !sizes.includes(item.size) : item.size !== '') continue;
        const designs = products[item.id].designs;
        const design = designs ? (item.design || Object.keys(designs)[0]) : '';
        if (designs && !Object.hasOwn(designs, design)) continue;
        const line = { id: item.id, size: item.size, design, quantity: Math.min(item.quantity, maxQuantity) };
        const existing = checked.find(savedLine => matchingLine(savedLine, line));
        if (existing) existing.quantity = Math.min(maxQuantity, existing.quantity + item.quantity);
        else checked.push(line);
      }
      return checked;
    } catch {
      return [];
    }
  }

  function refreshCount() {
    const count = bag.reduce((sum, line) => sum + line.quantity, 0);
    document.querySelectorAll('[data-bag-count]').forEach(node => { node.textContent = count; });
  }

  function saveBag() {
    try { localStorage.setItem(storageKey, JSON.stringify(bag)); } catch { /* The bag also works in memory. */ }
    refreshCount();
  }

  function createDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'merch-dialog';
    dialog.setAttribute('aria-labelledby', 'merch-dialog-title');
    dialog.innerHTML = '<div class="merch-dialog-frame"><button type="button" class="merch-close" data-shop-action="close" aria-label="Close dialog"><span aria-hidden="true">×</span></button><div class="merch-dialog-content"></div></div>';
    document.body.append(dialog);
    content = dialog.querySelector('.merch-dialog-content');
    dialog.addEventListener('click', handleDialogClick);
    dialog.addEventListener('change', event => {
      const input = event.target;
      if (dialog.dataset.view === 'package' && input.dataset.packageOption) {
        const line = bundle.lines[Number(input.dataset.line)];
        const option = input.dataset.packageOption;
        line[option] = input.value;
        updatePackage();
        return;
      }
      if (event.target.name === 'merch-size' && selected) {
        selected.size = event.target.value;
        updateProduct();
      }
      if (event.target.name === 'merch-design' && selected) {
        selected.design = event.target.value;
        updateProduct();
      }
    });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('merch-dialog-open');
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      trigger = null;
    });
  }

  function show(view, html, focusTitle = true) {
    const existingView = dialog.open;
    dialog.dataset.view = view;
    content.innerHTML = html;
    content.querySelectorAll('[data-shop-photo]').forEach(loadPhoto);
    if (!existingView) {
      dialog.showModal();
      document.body.classList.add('merch-dialog-open');
    }
    if (focusTitle) {
      dialog.scrollTop = 0;
      content.querySelector('#merch-dialog-title').focus({ preventScroll: true });
    }
  }

  function heading(label) {
    return '<h2 id="merch-dialog-title" tabindex="-1">' + label + '</h2>';
  }

  function loadPhoto(img) {
    const key = img.dataset.shopPhoto;
    const imageOverride = window.merchImages?.[key];
    img.src = typeof imageOverride === 'string' ? imageOverride : 'assets/' + key + '.webp';
  }

  function photo(id, design = '', view = 'front') {
    const name = products[id].name;
    const detail = design ? products[id].designs[design].label : view + ' view';
    return '<img data-shop-photo="' + imageKey(id, design, view) + '" alt="' + name + ', ' + detail + '">';
  }

  function defaultLine(id, quantity = 1, design) {
    const item = products[id];
    return {
      id, quantity,
      size: item.sizes?.includes('M') ? 'M' : (item.sizes?.[0] || ''),
      design: design || (item.designs ? Object.keys(item.designs)[0] : '')
    };
  }

  function radioGroup(legend, name, options, current, extra = '') {
    return `<fieldset class="merch-size-field"><legend>${legend}</legend><div class="merch-sizes">
      ${options.map(([value, label]) => `<label><input type="radio" name="${name}" value="${value}" ${value === current ? 'checked' : ''} ${extra}><span>${label}</span></label>`).join('')}
      </div></fieldset>`;
  }

  function sizeOptions(item) {
    return item.sizes.map(size => [size, size]);
  }

  function designOptions(item) {
    return Object.entries(item.designs).map(([key, design]) => [key, design.label]);
  }

  function openProduct(id) {
    if (!validProduct(id)) return;
    const item = products[id];
    bundle = null;
    selected = { ...defaultLine(id), view: 'front' };
    const sizingControls = item.sizes ? `${radioGroup('Size', 'merch-size', sizeOptions(item), selected.size)}
      <details class="merch-fit"><summary>How to measure</summary><p>Lay a similar garment flat. Measure the chest from underarm to underarm and the length from the shoulder to the hem. Supplier measurements will be listed for the live sale.</p></details>` : '';
    const designControls = item.designs ? radioGroup('Design', 'merch-design', designOptions(item), selected.design) : '';
    const viewControls = item.photos?.back ? `<div class="merch-image-switch" role="group" aria-label="Product view">${['front', 'back'].map(view => `<button type="button" data-shop-action="view" data-view="${view}" aria-pressed="${view === selected.view}">${view === 'front' ? 'Front' : 'Back'}</button>`).join('')}</div>` : '';
    const related = Object.values(packages).filter(pack => pack.items.some(member => member.id === id));
    const offer = related.length
      ? `<p class="merch-offer"><strong>Eligible packages</strong>${related.map(pack => pack.name).join(', ')}. Savings apply automatically in your bag.</p>` : '';
    show('product', `<div class="merch-product">
      <div class="merch-product-photo">${photo(id, selected.design, selected.view)}${viewControls}</div>
      <div class="merch-product-details"><p class="merch-category">${item.category}</p>
        ${heading(item.name)}<p class="merch-price" data-shop-price aria-live="polite"></p>
        <p class="merch-description">${item.description}</p><p class="merch-image-note" data-shop-image-note></p>
        ${sizingControls}${designControls}<p class="merch-surcharge" data-shop-surcharge></p>${offer}
        <button class="merch-primary" type="button" data-shop-action="add">Add to bag</button>
      </div></div>`);
    updateProduct();
  }

  function updateProduct() {
    const { id, size, design, view } = selected;
    const item = products[id];
    const img = content.querySelector('[data-shop-photo]');
    const key = imageKey(id, design, view);
    if (img.dataset.shopPhoto !== key) {
      img.dataset.shopPhoto = key;
      img.alt = item.name + ', ' + (design ? item.designs[design].label : view + ' view');
      loadPhoto(img);
    }
    content.querySelectorAll('[data-shop-action="view"]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    content.querySelector('[data-shop-image-note]').textContent =
      id === 'tote' && view === 'back' ? 'Illustrative mockup of the unprinted reverse.' : '';
    const price = unitPrice(id, size);
    content.querySelector('[data-shop-price]').textContent = money(price);
    const surcharge = price - item.price;
    content.querySelector('[data-shop-surcharge]').textContent = surcharge
      ? money(item.price) + ' base + ' + money(surcharge) + ' for ' + size : '';
    const button = content.querySelector('[data-shop-action="add"]');
    const current = bag.find(line => matchingLine(line, selected));
    button.disabled = !!current && current.quantity >= maxQuantity;
    button.textContent = button.disabled ? 'Bag limit reached for this item' : 'Add to bag';
  }

  function bagWith(additions) {
    const next = bag.map(line => ({ ...line }));
    for (const { id, size, design, quantity } of additions) {
      const addition = { id, size, design, quantity };
      const existing = next.find(line => matchingLine(line, addition));
      if ((existing?.quantity || 0) + quantity > maxQuantity) return null;
      if (existing) existing.quantity += quantity;
      else next.push(addition);
    }
    return next;
  }

  function addLines(lines) {
    const next = bagWith(lines);
    if (!next) return;
    bag = next;
    saveBag();
    renderBag();
  }

  function openPackage(id) {
    const pack = packages[id];
    selected = null;
    bundle = {
      id,
      lines: pack.items.map(item => defaultLine(item.id, item.quantity, item.design))
    };
    const options = bundle.lines.map((line, index) => {
      const item = products[line.id];
      if (item.sizes) {
        return radioGroup(item.name + ' size', 'pack-size-' + index, sizeOptions(item), line.size,
          `data-package-option="size" data-line="${index}"`);
      }
      if (item.designs && !pack.items[index].design) {
        return radioGroup('Keychain design', 'pack-design-' + index, designOptions(item), line.design,
          `data-package-option="design" data-line="${index}"`);
      }
      return '';
    }).join('');
    const photos = bundle.lines.map(line => `<li>${photo(line.id, line.design)}</li>`).join('');
    show('package', `<div class="merch-panel">${heading(pack.name)}
      <p class="merch-description">${pack.contents}.</p>
      <ul class="merch-package-photos" aria-label="Included products">${photos}</ul>
      ${options}
      <dl class="merch-totals" aria-live="polite">
        <div><dt>Individual prices</dt><dd data-pack-original></dd></div>
        <div class="merch-saving"><dt>Package saving</dt><dd>−${money(pack.savings)}</dd></div>
        <div class="merch-grand"><dt>Package total</dt><dd data-pack-total></dd></div>
      </dl>
      <p class="merch-surcharge" data-pack-note></p>
      <button class="merch-primary" type="button" data-shop-action="add-package">Add package to bag</button>
    </div>`);
    updatePackage();
  }

  function updatePackage() {
    const pack = packages[bundle.id];
    const subtotal = bundle.lines.reduce((sum, line) => sum + unitPrice(line.id, line.size) * line.quantity, 0);
    const tee = bundle.lines.find(line => line.id === 'tee');
    const surcharge = subtotal - pack.original;
    content.querySelector('[data-pack-original]').textContent = money(subtotal);
    content.querySelector('[data-pack-total]').textContent = money(subtotal - pack.savings);
    content.querySelector('[data-pack-note]').textContent = surcharge
      ? `Includes the ${money(surcharge)} T-shirt surcharge for ${tee.size}.` : '';
    content.querySelectorAll('[data-shop-photo]').forEach((img, index) => {
      const line = bundle.lines[index];
      const key = imageKey(line.id, line.design);
      if (img.dataset.shopPhoto === key) return;
      img.dataset.shopPhoto = key;
      img.alt = products[line.id].name + ', ' + products[line.id].designs[line.design].label;
      loadPhoto(img);
    });
    const add = content.querySelector('[data-shop-action="add-package"]');
    add.disabled = !bagWith(bundle.lines);
    add.textContent = add.disabled ? 'Bag limit reached for a package item' : 'Add package to bag';
  }

  function summary() {
    const { subtotal, applied, total } = totals(bag);
    return `<dl class="merch-totals">
      <div><dt>Subtotal</dt><dd>${money(subtotal)}</dd></div>
      ${applied.map(({ id, quantity, savings }) => `<div class="merch-saving"><dt>${packages[id].name}${quantity > 1 ? ' × ' + quantity : ''}</dt><dd>−${money(savings)}</dd></div>`).join('')}
      <div class="merch-grand"><dt>Total</dt><dd>${money(total)}</dd></div>
    </dl>`;
  }

  function renderBag(restore) {
    selected = null;
    bundle = null;
    if (!bag.length) {
      show('bag', `<div class="merch-panel">${heading('Your bag')}<p class="merch-empty">Your bag is empty.</p><button class="merch-primary" type="button" data-shop-action="browse">Browse collection</button></div>`);
      return;
    }
    const items = bag.map((line, index) => {
      const title = products[line.id].name;
      const variant = line.size ? 'Size ' + line.size : (line.design ? products[line.id].designs[line.design].label : '');
      const description = variant ? title + ', ' + variant : title;
      return `<li class="merch-bag-line"><div class="merch-thumb">${photo(line.id, line.design)}</div>
        <div class="merch-line-details"><h3>${title}</h3><p>${variant ? variant + ' / ' : ''}${money(unitPrice(line.id, line.size))} each</p>
          <div class="merch-line-tools"><div class="merch-qty"><button type="button" data-shop-action="minus" data-line="${index}" aria-label="Decrease quantity of ${description}" ${line.quantity === 1 ? 'disabled' : ''}>−</button><span aria-label="Quantity ${line.quantity}">${line.quantity}</span><button type="button" data-shop-action="plus" data-line="${index}" aria-label="Increase quantity of ${description}" ${line.quantity === maxQuantity ? 'disabled' : ''}>+</button></div>
          <button class="merch-link" type="button" data-shop-action="remove" data-line="${index}" aria-label="Remove ${description}">Remove</button></div></div>
        <strong class="merch-line-total">${money(unitPrice(line.id, line.size) * line.quantity)}</strong></li>`;
    }).join('');
    show('bag', `<div class="merch-panel">${heading('Your bag')}<ul class="merch-lines">${items}</ul>${summary()}
      <button class="merch-primary" type="button" data-shop-action="checkout">Preview checkout</button>
      <button class="merch-secondary" type="button" data-shop-action="close">Continue browsing</button></div>`, !restore);
    if (restore) {
      const match = content.querySelector('[data-shop-action="' + restore.action + '"][data-line="' + restore.index + '"]:not(:disabled)');
      (match || content.querySelector('#merch-dialog-title')).focus({ preventScroll: true });
    }
  }

  function renderCheckout() {
    if (!bag.length) return renderBag();
    show('checkout', `<div class="merch-panel"><button class="merch-link merch-back" type="button" data-shop-action="bag">Back to bag</button>
      ${heading('Preview checkout')}<p class="merch-description">Try a sample preorder without sending payment or personal details.</p>
      <h3 class="merch-subtitle">Campus pickup</h3><p class="merch-description">USM campus collection. The committee will confirm the venue and window for the live sale.</p>
      ${summary()}<button class="merch-primary" type="button" data-shop-action="confirm">Create demo order</button></div>`);
  }

  function confirmOrder() {
    if (!bag.length) return renderBag();
    const { total } = totals(bag);
    const ref = 'DEMO-' + (Date.now() % 0x1000000).toString(16).padStart(6, '0').toUpperCase();
    bag = [];
    saveBag();
    show('receipt', `<div class="merch-panel"><p class="merch-category">Sample confirmation</p>${heading('Demo order created.')}
      <p class="merch-description">This preview shows what a buyer would receive after checkout. No payment or reservation has been made.</p>
      <dl class="merch-totals"><div><dt>Order reference</dt><dd>${ref}</dd></div><div><dt>Collection</dt><dd>USM campus</dd></div><div class="merch-grand"><dt>Demo total</dt><dd>${money(total)}</dd></div></dl>
      <button class="merch-primary" type="button" data-shop-action="browse">Return to collection</button></div>`);
  }

  function openInfo(id) {
    if (id === 'sizing') {
      show('info', `<div class="merch-panel">${heading('Size & fit')}<h3 class="merch-subtitle">Measure a piece you own</h3>
        <p class="merch-description">Lay a similar garment flat. Measure the chest across from underarm to underarm, then the length from the top of the shoulder to the hem. Supplier measurements will be listed for the live sale.</p>
        <h3 class="merch-subtitle">T-shirt size pricing</h3><p class="merch-description">The same T-shirt size surcharges apply in packages B, D and E.</p>
        <dl class="merch-totals"><div><dt>XS through 2XL</dt><dd>${money(products.tee.price)}</dd></div>
        ${Object.keys(products.tee.surcharges).map(size => `<div><dt>${size}</dt><dd>${money(unitPrice('tee', size))}</dd></div>`).join('')}</dl></div>`);
    } else if (id === 'pickup') {
      show('info', `<div class="merch-panel">${heading('Campus pickup')}<p class="merch-description">The Society’s merchandise is collected on campus at USM. For the live sale, the committee will publish the pickup point and collection window here.</p>
        <h3 class="merch-subtitle">At the collection desk</h3><p class="merch-description">Bring your order reference so the team can find your items and confirm your sizes.</p>
        <button class="merch-secondary" type="button" data-shop-action="close">Back to the store</button></div>`);
    }
  }

  function closeAndBrowse() {
    dialog.close();
    const grid = document.getElementById('catalog-grid');
    if (!grid) return;
    const section = grid.closest('section') || grid;
    const target = section.querySelector('h2') || grid;
    target.setAttribute('tabindex', '-1');
    // The dialog close event restores its trigger first.
    requestAnimationFrame(() => {
      target.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
  }

  function handleDialogClick(event) {
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      return;
    }
    const button = event.target.closest('[data-shop-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.shopAction;
    switch (action) {
      case 'close': dialog.close(); break;
      case 'view':
        if (selected) {
          selected.view = button.dataset.view;
          updateProduct();
        }
        break;
      case 'browse': closeAndBrowse(); break;
      case 'bag': renderBag(); break;
      case 'add': if (selected) addLines([selected]); break;
      case 'add-package': if (bundle) addLines(bundle.lines); break;
      case 'checkout': renderCheckout(); break;
      case 'confirm': confirmOrder(); break;
      case 'remove':
      case 'minus':
      case 'plus': {
        const index = Number(button.dataset.line);
        const line = bag[index];
        if (!line) break;
        if (action === 'remove') bag.splice(index, 1);
        else line.quantity = Math.min(maxQuantity, Math.max(1, line.quantity + (action === 'plus' ? 1 : -1)));
        saveBag();
        renderBag({ action, index: Math.min(index, bag.length - 1) });
        break;
      }
    }
  }

  function init() {
    createDialog();
    refreshCount();
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-product],[data-package],[data-bag],[data-info]');
      if (!button || dialog.contains(button)) return;
      if (button.hasAttribute('data-product') && !validProduct(button.dataset.product)) return;
      if (button.hasAttribute('data-package') && !Object.hasOwn(packages, button.dataset.package)) return;
      if (button.hasAttribute('data-info') && !['sizing', 'pickup'].includes(button.dataset.info)) return;
      event.preventDefault();
      trigger = button;
      if (button.hasAttribute('data-product')) openProduct(button.dataset.product);
      else if (button.hasAttribute('data-package')) openPackage(button.dataset.package);
      else if (button.hasAttribute('data-bag')) renderBag();
      else openInfo(button.dataset.info);
    });
    window.addEventListener('storage', event => {
      if (event.key !== storageKey && event.key !== null) return;
      bag = readBag();
      refreshCount();
      if (!dialog.open) return;
      if (dialog.dataset.view === 'bag') renderBag();
      if (dialog.dataset.view === 'checkout') renderCheckout();
      if (dialog.dataset.view === 'product') updateProduct();
      if (dialog.dataset.view === 'package') updatePackage();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
