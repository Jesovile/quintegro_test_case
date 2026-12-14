import type { OrderDTO, ReceiptItem } from '../types/entities';
import type { QuoteInput } from './checkoutService';

// Capture the validated lines before payment. Recovery must reuse this snapshot.
export function makeReceiptItems(
  order: OrderDTO,
  products: QuoteInput['products']
): readonly ReceiptItem[] {
  const titles = new Map(order.products.map(({ product }) => [product.id, product.title]));
  return Object.freeze(products.map(({ id, price, amount }) => {
    const title = titles.get(id);
    if (title === undefined) throw new Error('Missing product in validated order');
    return Object.freeze({ title, priceCents: Math.round(price * 100), amount });
  }));
}
