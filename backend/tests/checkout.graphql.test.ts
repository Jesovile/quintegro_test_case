import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as repos from '../src/repositories/implementations';
import { createApolloServer } from '../src/graphql/server';
import { OrderService } from '../src/services/orderService';
import { AuthService } from '../src/services/authService';
import { PromoService } from '../src/services/promoService';
import { CheckoutService, QuoteInput } from '../src/services/checkoutService';
import { MockDeliveryService } from '../src/services/deliveryService';

function setup() {
  const orders = new repos.InMemoryOrderRepository();
  const products = new repos.InMemoryProductRepository();
  const promos = new repos.InMemoryPromoRepository();
  const auth = new AuthService(new repos.InMemoryAuthRepository(), new repos.InMemoryUserRepository());
  const service = new OrderService(orders, products, promos);
  const promo = new PromoService(promos);
  const checkout = new CheckoutService(orders, service, promo, new MockDeliveryService());
  return { orders, products, checkout, auth, server: createApolloServer(service, auth, promo, checkout) };
}

let state: ReturnType<typeof setup>;
let authorization: string;
beforeEach(async () => {
  state = setup();
  authorization = 'Bearer ' + await state.auth.authenticateUser('john.doe', 'password123');
});
afterEach(async () => { await state.server.stop(); });

function run(query: string, variables = {}, token = authorization) {
  return state.server.executeOperation({ query, variables }, {
    req: { headers: { authorization: token } }
  } as never);
}

const fields = 'orderId phone payment items { title priceCents amount } quote { totalCents }';
const mutation = 'mutation($input: CheckoutInput!) { checkout(input: $input) { error receipt { ' + fields + ' } } }';
const preview = 'query($input: QuoteInput!) { checkoutQuote(input: $input) { error checkId quote { totalCents } } }';

function quote(): QuoteInput {
  const { addresses, phones } = state.checkout.checkoutProfile('user-1');
  return { orderId: 'order-2', products: state.orders.findById('order-2')!.products,
    address: addresses[0], phone: phones[0], delivery: 'FREE' };
}

it('requires auth, removes submitOrder and separates schema errors from input errors', async () => {
  expect((await run('{ checkoutProfile { states } }', {}, '')).errors).toBeTruthy();
  expect((await run('{ checkoutProfile { states } }')).data?.checkoutProfile.states).toHaveLength(50);
  expect((await run('mutation { submitOrder(orderId:"order-2") }')).errors).toBeTruthy();
  const input = quote();
  expect((await run(preview, { input: { ...input, delivery: 'PICKUP' } })).errors).toBeTruthy();
  for (const amount of [0, 11, 1.5]) {
    const products = input.products.map(p => ({ ...p, amount }));
    const response = await run(preview, { input: { ...input, products } });
    if (amount === 1.5) expect(response.errors).toBeTruthy();
    else expect(response.data?.checkoutQuote.error).toBe('INVALID_INPUT');
  }
});

it.each(['CARD', 'PAYPAL'] as const)('persists %s snapshots after catalog changes', async method => {
  const input = quote();
  const { providers } = state.checkout;
  const card = vi.spyOn(providers.CARD, 'pay');
  const wallet = vi.spyOn(providers.PAYPAL, 'pay');
  if (method === 'PAYPAL') Object.assign(input, { delivery: 'EXPRESS', promo: 'SAVE10' });
  const result = await run(preview, { input });
  const { checkId, quote: calculated } = result.data!.checkoutQuote;
  expect(calculated.totalCents).toBe(method === 'CARD' ? 149998 : 135998);
  const prepare = method === 'CARD' ? 'prepareCard(testCardId:"recent-1")' : 'authorizePayPal(approved:true)';
  const token = (await run('mutation { prepared: ' + prepare + ' { token } }')).data!.prepared.token;
  const variables = { input: { quote: input, checkId, expectedTotalCents: calculated.totalCents,
    attemptId: 'one', payment: { method, token } } };
  const receipt = (await run(mutation, variables)).data!.checkout.receipt;
  expect(receipt.items).toHaveLength(2);
  expect(receipt.quote).toEqual(calculated);
  const lookup = vi.spyOn(state.products, 'findById').mockImplementation(() => undefined);
  expect((await run(mutation, variables)).data!.checkout.receipt).toEqual(receipt);
  expect((await run('{ order(orderId:"order-2") { receipt { ' + fields + ' } } }')).data!.order.receipt).toEqual(receipt);
  expect(lookup).not.toHaveBeenCalled();
  lookup.mockRestore();
  const all = await run('{ orders { orderId status receipt { ' + fields + ' } } }');
  expect(all.data!.orders).toContainEqual(expect.objectContaining({ orderId: 'order-2', receipt }));
  expect(all.data!.orders).toContainEqual(expect.objectContaining({ orderId: 'order-1', status: 'finished' }));
  expect(card).toHaveBeenCalledTimes(method === 'CARD' ? 1 : 0);
  expect(wallet).toHaveBeenCalledTimes(method === 'PAYPAL' ? 1 : 0);
});

it('rejects invalid instruments, ownership and contacts without charging', async () => {
  const input = quote();
  const { providers } = state.checkout;
  const pay = vi.spyOn(providers.CARD, 'pay');
  const { checkId } = (await run(preview, { input })).data!.checkoutQuote;
  const prepared = providers.CARD.prepare('user-1', 'recent-1').token!;
  const send = (token: string, changes = {}) => run(mutation, { input: {
    quote: { ...input, ...changes }, checkId, attemptId: 'A', expectedTotalCents: 149998,
    payment: { method: 'CARD', token }
  } });
  for (const token of ['', providers.CARD.prepare('user-2', 'new-test').token!,
    providers.PAYPAL.authorize('user-1', true).token!]) {
    expect((await send(token)).data!.checkout.error).toBe('INVALID_PAYMENT');
  }
  for (const changes of [{ phone: 'bad' }, { address: { ...input.address, state: 'NY' } },
    { products: [] }, { products: input.products.slice(1) },
    { products: [input.products[0], input.products[0]] },
    { products: input.products.map(p => ({ ...p, price: 0.291 })) }]) {
    expect((await send(prepared, changes)).data!.checkout.error).toBe('INVALID_INPUT');
  }
  expect((await send(prepared, { orderId: 'order-1' })).data!.checkout.error).toBe('UNAVAILABLE');
  expect(pay).not.toHaveBeenCalled();
});

it.each(['CARD', 'PAYPAL'] as const)('blocks edits through %s payment and reconciliation', async method => {
  const input = quote();
  const { providers } = state.checkout;
  const token = method === 'CARD' ? providers.CARD.prepare('user-1', 'recent-1').token
    : providers.PAYPAL.authorize('user-1', true).token;
  const { checkId } = (await run(preview, { input })).data!.checkoutQuote;
  const variables = { input: { quote: input, checkId, attemptId: 'attempt', expectedTotalCents: 149998,
    payment: { method, token } } };
  const provider = providers[method];
  const original = provider.pay.bind(provider);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const pay = vi.spyOn(provider, 'pay').mockImplementation(async (...args) => {
    await original(...args);
    await gate;
    throw new Error('Lost payment response');
  });
  const remove = () => run('mutation { deleteProductFromOrder(orderId:"order-2", productId:"product-2") { orderId } }');
  const first = run(mutation, variables);
  await vi.waitFor(() => expect(pay).toHaveBeenCalledTimes(1));
  expect((await run(mutation, variables)).data!.checkout.error).toBe('BUSY');
  expect((await remove()).errors).toBeTruthy();
  release();
  expect((await first).data!.checkout.error).toBe('PENDING');
  expect((await remove()).errors).toBeTruthy();
  const reconcile = await run('mutation { reconcileCheckout(orderId:"order-2", attemptId:"attempt") { receipt { orderId } } }');
  expect(reconcile.data!.reconcileCheckout.receipt.orderId).toBe('order-2');
  expect((await remove()).errors).toBeTruthy();
  expect(pay).toHaveBeenCalledTimes(1);
});

it('checks ownership before exposing attempts and reports address errors by field', async () => {
  const input = quote();
  const bad = await run('query($input: QuoteInput!) { checkoutQuote(input: $input) { fields { field } } }',
    { input: { ...input, address: { ...input.address, zip: '123' } } });
  expect(bad.data!.checkoutQuote.fields).toContainEqual({ field: 'address.zip' });
  const record = state.orders.findById(input.orderId)!;
  state.orders.update({ ...record, userId: 'user-2', pendingAttemptId: 'private' });
  expect((await run(preview, { input })).data!.checkoutQuote.error).toBe('UNAVAILABLE');
  const query = 'mutation { reconcileCheckout(orderId:"order-2", attemptId:"private") { error } }';
  expect((await run(query)).data!.reconcileCheckout.error).toBe('UNAVAILABLE');
});
