const test = require('node:test');
const assert = require('node:assert/strict');
const { products, packages, unitPrice, totals } = require('../catalog.js');

const line = (id, quantity = 1, size = '', design = '') => ({ id, quantity, size, design });
const key = (design, quantity) => line('keychain', quantity, '', design);
const set = (quantity = 1) => ['keyboard', 'laptop', 'mouse'].map(design => key(design, quantity));
const bagFor = {
  A: () => set(),
  B: size => [line('jacket', 1, 'M'), line('tee', 1, size)],
  C: () => [line('tote'), key('mouse')],
  D: size => [line('tee', 1, size), line('tote')],
  E: size => [line('jacket', 1, 'M'), line('tee', 1, size), line('tote'), ...set()]
};

test('all five individual prices and the four T-shirt price bands match the sheets', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(products).map(([id, p]) => [id, p.price])),
    { tee: 37, jacket: 92, tote: 10, keychain: 5, sticker: 3 });
  for (const [size, price] of Object.entries({ M: 37, '2XL': 37, '3XL': 40, '4XL': 41, '5XL': 43 })) {
    assert.equal(unitPrice('tee', size), price);
  }
  assert.equal(unitPrice('jacket', '3XL'), 92);
  assert.deepEqual(totals([]), { subtotal: 0, discount: 0, total: 0, applied: [] });
});

test('packages and each published surcharge total match the price sheet', () => {
  const expected = { A: [15, 13], B: [129, 122], C: [15, 13], D: [47, 45], E: [154, 142] };
  for (const [id, [original, price]] of Object.entries(expected)) {
    assert.equal(packages[id].original, original);
    assert.equal(packages[id].price, price);
    for (const [size, surcharge] of [['M', 0], ['3XL', 3], ['4XL', 4], ['5XL', 6]]) {
      const extra = ['B', 'D', 'E'].includes(id) ? surcharge : 0;
      assert.deepEqual(totals(bagFor[id](size)), {
        subtotal: original + extra, discount: original - price, total: price + extra,
        applied: [{ id, quantity: 1, savings: original - price }]
      });
    }
  }
});

test('stickers and three identical keychains retain standalone pricing', () => {
  const result = totals([line('tee', 1, '5XL'), key('mouse', 3), line('sticker', 2)]);
  assert.deepEqual(result, { subtotal: 64, discount: 0, total: 64, applied: [] });
  assert.equal(totals([key('mouse', 3), line('tote', 2)]).discount, 4);
});

test('two complete packages can coexist with an extra sticker and distinct size charges', () => {
  const bag = [line('jacket', 2, 'XL'), line('tee', 1, '4XL'), line('tee', 1, '5XL'),
    line('tote', 2), ...set(2), line('sticker')];
  assert.deepEqual(totals(bag), { subtotal: 321, discount: 24, total: 297,
    applied: [{ id: 'E', quantity: 2, savings: 24 }] });
});

test('the cheapest combination can omit an eligible Package E', () => {
  const bag = [line('jacket'), line('tee'), line('tote', 3), ...set()];
  assert.deepEqual(totals(bag), { subtotal: 174, discount: 13, total: 161,
    applied: [{ id: 'B', quantity: 1, savings: 7 }, { id: 'C', quantity: 3, savings: 6 }] });
});

test('small carts agree with independent exhaustive package redemption', () => {
  // Stock order: heatpress, tee, tote, keyboard, laptop, mouse.
  const choices = [
    [[0, 0, 0, 1, 1, 1], 2], [[1, 1, 0, 0, 0, 0], 7],
    [[0, 0, 1, 1, 0, 0], 2], [[0, 0, 1, 0, 1, 0], 2], [[0, 0, 1, 0, 0, 1], 2],
    [[0, 1, 1, 0, 0, 0], 2], [[1, 1, 1, 1, 1, 1], 12]
  ];
  const cache = new Map();
  function maxSaving(stock) {
    const state = stock.join(',');
    if (cache.has(state)) return cache.get(state);
    let best = 0;
    for (const [cost, saving] of choices) {
      if (cost.every((count, i) => count <= stock[i])) {
        const remainder = stock.map((count, i) => count - cost[i]);
        best = Math.max(best, saving + maxSaving(remainder));
      }
    }
    cache.set(state, best);
    return best;
  }
  // Exhaust every six-dimensional stock vector whose counts are in [0, 3].
  for (let code = 0; code < 4 ** 6; code++) {
    const stock = Array.from({ length: 6 }, (_, i) => Math.floor(code / 4 ** i) % 4);
    const [jackets, tees, totes, keyboards, laptops, mice] = stock;
    const bag = [line('jacket', jackets), line('tee', tees), line('tote', totes),
      key('keyboard', keyboards), key('laptop', laptops), key('mouse', mice)];
    assert.equal(totals(bag).discount, maxSaving(stock), stock.join(','));
  }
});
