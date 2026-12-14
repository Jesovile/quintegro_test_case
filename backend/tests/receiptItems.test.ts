import { expect, it } from 'vitest';
import { makeReceiptItems } from '../src/services/receiptItems';
import type { OrderDTO } from '../src/types/entities';

it('keeps paid lines independent of the catalog, order and input', () => {
  const order: OrderDTO = {
    orderId: 'o', status: 'created',
    products: ['a', 'b'].map(id => ({
      product: { id, title: id.toUpperCase(), description: '', image: '' },
      price: 10, amount: 1
    }))
  };
  const products = [
    { id: 'b', price: 0.29, amount: 3 },
    { id: 'a', price: 12.50, amount: 2 }
  ];
  const items = makeReceiptItems(order, products);
  order.products[1].product.title = 'Renamed';
  order.products.length = 0;
  products[0].price = 99;
  products[1].amount = 5;
  expect(items).toEqual([
    { title: 'B', priceCents: 29, amount: 3 },
    { title: 'A', priceCents: 1250, amount: 2 }
  ]);
});
