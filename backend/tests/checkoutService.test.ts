import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InMemoryOrderRepository, InMemoryProductRepository, InMemoryPromoRepository } from '../src/repositories/implementations';
import { CheckoutService, QuoteInput } from '../src/services/checkoutService';
import { MockDeliveryService } from '../src/services/deliveryService';
import { OrderService } from '../src/services/orderService';
import { PromoService } from '../src/services/promoService';

beforeEach(() => { vi.useFakeTimers().setSystemTime(1000000000); });
afterEach(() => { vi.useRealTimers(); });

function setup(price = 100) {
  const orders = new InMemoryOrderRepository();
  const promos = new InMemoryPromoRepository();
  const delivery = new MockDeliveryService();
  const order = orders.findById('order-2')!;
  const row = { id: 'product-2', amount: 1, price };
  orders.update({ ...order, products: [row] });
  const service = new CheckoutService(
    orders, new OrderService(orders, new InMemoryProductRepository(), promos),
    new PromoService(promos), delivery
  );
  const quote = (changes: Partial<QuoteInput> = {}, user = order.userId) =>
    service.checkCheckout(user, { address: { firstName: 'Alex', lastName: 'Example', line1: '123 Example St', line2: null, city: 'San Francisco', state: 'CA', zip: '94105', country: 'US' }, phone: '+14155550123', orderId: order.orderId, products: [row], delivery: 'FREE', ...changes });
  return { service, quote, row, delivery, promos, orders, order };
}

it('rounds once, preserves the subtotal and uses the provider tariff', async () => {
  const { quote, delivery, row } = setup();
  for (let i = 0; i < 2; i++) {
    expect(await quote({ promo: 'SAVE10' })).toMatchObject({ quote: { totalCents: 9000 } });
  }
  expect(await setup(0.29).quote({ promo: ' ', products: [{ ...row, price: 0.29 }] }))
    .toMatchObject({ quote: { percent: 0, totalCents: 29 } });
  expect(await setup(0.05).quote({ promo: 'SAVE10', products: [{ ...row, price: 0.05 }] }))
    .toMatchObject({ quote: { discountCents: 1, totalCents: 4 } });
  vi.spyOn(delivery, 'quote').mockResolvedValueOnce({ options: [{ method: 'FREE', priceCents: 0 }, { method: 'EXPRESS', priceCents: 750 }] }).mockRejectedValueOnce(new Error());
  expect(await quote({ promo: 'SAVE10', delivery: 'EXPRESS' })).toMatchObject({ quote: { totalCents: 9750 } });
  expect(await quote()).toEqual({ error: 'DELIVERY_FAILED' });
});

it('accepts the last millisecond of validity', async () => {
  const { quote, promos } = setup();
  expect(await quote({ promo: 'BAD' })).toEqual({ error: 'UNKNOWN_PROMO' });
  expect(await quote({ promo: 'SAVE5' })).toEqual({ error: 'EXPIRED_PROMO' });
  const end = promos.findById('SAVE10')!.dueDate;
  vi.setSystemTime(end);
  expect(await quote({ promo: 'SAVE10' })).toHaveProperty('quote');
  vi.setSystemTime(end + 1);
  expect(await quote({ promo: 'SAVE10' })).toEqual({ error: 'EXPIRED_PROMO' });
});

it('rejects invalid snapshots and unavailable orders', async () => {
  const { quote, row, order, orders } = setup();
  for (const change of [{ amount: 1.5 }, { amount: 11 }, { price: 0.291 }, { price: 21474836.48 }, { id: 'x' }]) {
    expect(await quote({ products: [{ ...row, ...change }] })).toEqual({ error: 'INVALID_INPUT' });
  }
  expect(await quote({}, 'other')).toEqual({ error: 'UNAVAILABLE' });
  orders.update(order);
  const original = order.products[0];
  expect(await quote({ products: [original, original] })).toEqual({ error: 'INVALID_INPUT' });
  expect(await quote()).toEqual({ error: 'INVALID_INPUT' });
  orders.update({ ...order, status: 'finished' });
  expect(await quote()).toEqual({ error: 'UNAVAILABLE' });
});

it('binds the check to normalized contacts, prices and quantities', async () => {
  const { quote, row, order, orders } = setup();
  expect(await quote({ products: [{ ...row, price: 99 }] })).toEqual({ error: 'PRICE_CHANGED' });
  expect(await quote({ phone: '123abc' })).toMatchObject({ error: 'INVALID_INPUT' });
  const second = { ...row, id: 'product-4', amount: 2 };
  orders.update({ ...order, products: [row, second] });
  const first = await quote({ products: [row, second] });
  expect(first.checkId).toBeTruthy();
  expect((await quote({ products: [second, row], phone: '(415) 555-0123' })).checkId).toBe(first.checkId);
  const changed = await quote({ products: [{ ...row, amount: 2 }, { ...second, amount: 1 }] });
  expect(changed.quote).toEqual(first.quote);
  expect(changed.checkId).not.toBe(first.checkId);
});

it('validates routes and rejects incomplete tariffs', async () => {
  const { quote, delivery } = setup();
  const address = { firstName: 'Alex', lastName: 'Example', line1: '123 Example St', line2: null, city: 'San Francisco', state: 'CA', zip: '94105', country: 'US' };
  expect(await quote({ address: { ...address, zip: '9410' } })).toMatchObject({ error: 'INVALID_INPUT' });
  expect(await quote({ address: { ...address, state: 'NY' } })).toMatchObject({ error: 'INVALID_INPUT' });
  const boston = { ...address, city: 'Boston', state: 'MA', zip: '02108-1234' };
  expect(await quote({ address: boston, delivery: 'EXPRESS' })).toMatchObject({ quote: { deliveryCents: 750 } });
  vi.spyOn(delivery, 'quote').mockResolvedValue({ options: [{ method: 'FREE', priceCents: 0 }] });
  expect(await quote()).toEqual({ error: 'DELIVERY_FAILED' });
});

async function ready(method: 'CARD' | 'PAYPAL' = 'CARD') {
  const state = setup();
  const { order, row, service } = state;
  const user = order.userId;
  const profile = service.checkoutProfile(user);
  const quote: QuoteInput = {
    orderId: order.orderId, products: [row], address: profile.addresses[0],
    phone: profile.phones[0], delivery: 'EXPRESS', promo: 'SAVE10'
  };
  const checked = await service.checkCheckout(user, quote);
  const prepared = method === 'CARD'
    ? service.providers.CARD.prepare(user, 'recent-1')
    : service.providers.PAYPAL.authorize(user, true);
  const input = {
    quote, attemptId: 'A', checkId: checked.checkId!, expectedTotalCents: checked.quote!.totalCents,
    payment: { method, token: prepared.token! }
  };
  return { ...state, user, input, provider: service.providers[method] };
}

it.each(['CARD', 'PAYPAL'] as const)('reconciles a lost %s response without paying twice', async method => {
  const { service, provider, user, input, orders, promos } = await ready(method);
  const pay = provider.pay.bind(provider);
  const calls = vi.spyOn(provider, 'pay').mockImplementationOnce(async (...args) => {
    await pay(...args);
    throw new Error('Lost response');
  });
  const first = service.checkout(user, input);
  expect(await service.checkout(user, input)).toMatchObject({ error: 'BUSY' });
  expect(await first).toMatchObject({ error: 'PENDING' });
  expect(service.canDelete(input.quote.orderId)).toBe(false);
  expect(await service.checkout(user, { ...input, attemptId: 'B' })).toMatchObject({ error: 'PENDING' });
  vi.setSystemTime(promos.findById('SAVE10')!.dueDate + 1);
  const lookup = vi.spyOn(provider, 'getStatus');
  const pending = service.reconcileCheckout(user, input.quote.orderId, 'A');
  expect(await service.checkout(user, input)).toMatchObject({ error: 'BUSY' });
  const result = await pending;
  expect(result).toMatchObject({ receipt: { payment: method, quote: { totalCents: 10000 } } });
  expect(await service.checkout(user, input)).toEqual(result);
  expect(calls).toHaveBeenCalledTimes(1);
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(orders.findById(input.quote.orderId)?.status).toBe('submited');
  expect(JSON.stringify(orders.findById(input.quote.orderId))).not.toContain(input.payment.token);
});

it('records a decline independently from a later success', async () => {
  const { service, provider, user, input } = await ready();
  const calls = vi.spyOn(provider, 'pay').mockResolvedValueOnce('FAILED');
  expect(await service.checkout(user, input)).toMatchObject({ error: 'PAYMENT_FAILED' });
  const payment = { ...input.payment, token: service.providers.CARD.prepare(user, 'new-test').token! };
  expect(await service.checkout(user, { ...input, payment })).toMatchObject({ error: 'ORDER_CHANGED' });
  expect(await service.checkout(user, { ...input, attemptId: 'B', payment })).toHaveProperty('receipt');
  expect(await service.checkout(user, input)).toMatchObject({ error: 'PAYMENT_FAILED' });
  expect(calls).toHaveBeenCalledTimes(2);
});

it('rejects changed totals, missing delivery and expired tokens before pay', async () => {
  const { service, provider, user, input, delivery } = await ready();
  const calls = vi.spyOn(provider, 'pay');
  vi.spyOn(delivery, 'quote').mockResolvedValueOnce({ options: [
    { method: 'FREE', priceCents: 0 }, { method: 'EXPRESS', priceCents: 1250 }
  ] }).mockRejectedValueOnce(new Error());
  expect(await service.checkout(user, input)).toMatchObject({ error: 'PRICE_CHANGED' });
  expect(await service.checkout(user, input)).toMatchObject({ error: 'DELIVERY_FAILED' });
  expect(await service.checkout(user, { ...input, checkId: 'stale' })).toMatchObject({ error: 'ORDER_CHANGED' });
  vi.setSystemTime(Date.now() + 900001);
  expect(await service.checkout(user, input)).toMatchObject({ error: 'INVALID_PAYMENT' });
  expect(calls).not.toHaveBeenCalled();
});
