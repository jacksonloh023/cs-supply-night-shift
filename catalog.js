(() => {
  'use strict';

  const jacketSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL'];
  const products = {
    tee: {
      name: 'T-shirt', category: 'Apparel', price: 37,
      description: 'A cream, short-sleeve T-shirt in 100% cotton, featuring the ZYNAX penguin detective.',
      sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'],
      surcharges: { '3XL': 3, '4XL': 4, '5XL': 6 },
      photos: { front: 'tee-front', back: 'tee-back' }
    },
    jacket: {
      name: 'Varsity Jacket', category: 'Apparel', price: 92,
      description: 'A black and white cotton fleece varsity jacket with heat-pressed ZYNAX artwork in gold.',
      sizes: jacketSizes,
      photos: { front: 'jacket-front', back: 'jacket-back' }
    },
    tote: {
      name: 'Tote Bag', category: 'Accessories', price: 10,
      description: 'A black 12 oz, 400 GSM canvas tote with the ZYNAX detective print on one side.',
      photos: { front: 'tote', back: 'tote-reverse' }
    },
    keychain: {
      name: 'Acrylic keychain', category: 'Accessories', price: 5,
      description: 'A 5 × 5 cm, 3 mm double-layered acrylic keychain. Choose a keyboard, laptop or mouse design.',
      photos: { front: 'keychain-keyboard' },
      designs: {
        keyboard: { label: 'Keyboard', photo: 'keychain-keyboard' },
        laptop: { label: 'Laptop', photo: 'keychain-laptop' },
        mouse: { label: 'Mouse', photo: 'keychain-mouse' }
      }
    },
    sticker: {
      name: 'A5 sticker sheet', category: 'Accessories', price: 3,
      description: 'An A5 sheet of ZYNAX stickers on MirrorKote stock.',
      photos: { front: 'sticker-sheet' }
    }
  };

  const keychainSet = Object.keys(products.keychain.designs).map(design => ({
    id: 'keychain', quantity: 1, design
  }));
  const tee = { id: 'tee', quantity: 1 };
  const jacket = { id: 'jacket', quantity: 1 };
  const tote = { id: 'tote', quantity: 1 };

  function definePackage(id, contents, price, items) {
    const original = items.reduce((sum, item) => sum + products[item.id].price * item.quantity, 0);
    return { id, name: 'Package ' + id, contents, original, price, savings: original - price, items };
  }

  const packages = {
    A: definePackage('A', 'Three keychains, one of each design', 13, keychainSet),
    B: definePackage('B', 'Varsity Jacket and T-shirt', 122, [jacket, tee]),
    C: definePackage('C', 'Tote Bag and one keychain of your choice', 13, [tote, { id: 'keychain', quantity: 1 }]),
    D: definePackage('D', 'T-shirt and Tote Bag', 45, [tee, tote]),
    E: definePackage('E', 'Varsity Jacket, T-shirt, Tote Bag and all three keychains', 142, [jacket, tee, tote, ...keychainSet])
  };

  function unitPrice(id, size) {
    const product = products[id];
    return product.price + (product.surcharges?.[size] || 0);
  }

  function totals(bag) {
    let subtotal = 0;
    const counts = { jacket: 0, tee: 0, tote: 0, keychain: 0 };
    const designs = { keyboard: 0, laptop: 0, mouse: 0 };
    for (const line of bag) {
      subtotal += unitPrice(line.id, line.size) * line.quantity;
      if (Object.hasOwn(counts, line.id)) counts[line.id] += line.quantity;
      if (line.id === 'keychain' && Object.hasOwn(designs, line.design)) {
        designs[line.design] += line.quantity;
      }
    }

    const completeSets = Math.min(...Object.values(designs));
    const maxE = Math.min(counts.jacket, counts.tee, counts.tote, completeSets);
    let bestSavings = -1;
    let bestAllocation;
    // E overlaps every other package. Compare each feasible E count;
    // in a tie, keep the allocation with more complete E packages.
    for (let e = maxE; e >= 0; e--) {
      // B earns RM7 for a tee and jacket. A remaining tee can earn at most RM2 in D.
      const b = Math.min(counts.jacket - e, counts.tee - e);
      const availableTotes = counts.tote - e;
      const availableKeys = counts.keychain - 3 * e;
      // D and C each save RM2 on one tote. Prefer D to preserve keys for A.
      const d = Math.min(counts.tee - e - b, availableTotes);
      const c = Math.min(availableTotes - d, availableKeys);
      // C accepts any design. Reserve full sets for A with the keys C leaves free.
      // Diverting a key from C to finish an extra A can at best tie C's RM2 saving.
      const a = Math.min(completeSets - e, Math.floor((availableKeys - c) / 3));
      const allocation = { A: a, B: b, C: c, D: d, E: e };
      const savings = Object.entries(allocation).reduce(
        (sum, [id, quantity]) => sum + packages[id].savings * quantity, 0
      );
      if (savings > bestSavings) {
        bestSavings = savings;
        bestAllocation = allocation;
      }
    }

    const applied = Object.entries(bestAllocation)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => ({ id, quantity, savings: packages[id].savings * quantity }));
    return { subtotal, discount: bestSavings, total: subtotal - bestSavings, applied };
  }

  const catalog = { products, packages, unitPrice, totals };
  if (typeof window !== 'undefined') window.ZynaxCatalog = catalog;
  if (typeof module !== 'undefined' && module.exports) module.exports = catalog;
})();
