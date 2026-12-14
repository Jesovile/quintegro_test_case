import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { Address, Delivery, MockDeliveryService, normalizeAddress, states } from './deliveryService';
import { OrderService } from './orderService';
import { PromoService } from './promoService';

import type { IOrderRepository } from '../repositories/interfaces';

import { MockPaymentService, Outcome } from './paymentService';
import { MockPayPal } from './payPal';
import { makeReceiptItems } from './receiptItems';
import type { Attempt, OrderRecord, Receipt } from '../types/entities';

const key = randomBytes(32);

export interface CheckoutInput {
  quote: QuoteInput;
  checkId: string;
  expectedTotalCents: number;
  attemptId: string;
  payment: { method: Receipt['payment']; token: string };
}

function fingerprint(input: CheckoutInput) {
  const { quote, payment, expectedTotalCents, checkId } = input;
  const lines = quote.products.map(({ id, amount, price }) => [id, amount, price])
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return createHmac('sha256', key).update(JSON.stringify([
    quote.orderId, lines, normalizeAddress(quote.address),
    quote.phone.replace(/[ ()-]/g, '').replace(/^\+1/, ''), quote.delivery,
    quote.promo?.trim() || null, expectedTotalCents, checkId, payment.method, payment.token
  ])).digest('hex');
}

export interface QuoteInput {
  orderId: string;
  products: { id: string; amount: number; price: number }[];
  address: Address;
  phone: string;
  delivery: Delivery;
  promo?: string | null;
}

const validCents = (value: number) =>
  Number.isInteger(value) && value >= 0 && value <= 2147483647;

export class CheckoutService {
  constructor(
    private repository: IOrderRepository,
    private orders: OrderService,
    private promos: PromoService,
    private delivery: MockDeliveryService,
    readonly providers = { CARD: new MockPaymentService(), PAYPAL: new MockPayPal() }
  ) {}

  checkoutProfile(userId: string) {
    const first = { firstName: 'Alex', lastName: 'Example', line1: '123 Example St', line2: null, city: 'San Francisco', state: 'CA', zip: '94105', country: 'US' };
    const other = { ...first, line1: '10 Beacon St', city: 'Boston', state: 'MA', zip: '02108' };
    const owner = userId === 'user-1';
    return { states, addresses: owner ? [first, other] : [], phones: owner ? ['+14155550123', '+16175550123'] : [],
      cards: this.providers.CARD.cards(userId), paypalSessionActive: this.providers.PAYPAL.active(userId) };
  }

  async deliveryOptions(address: Address) {
    try {
      const result = await this.delivery.quote(address);
      if (result.fields?.length) return { error: 'INVALID_INPUT', fields: result.fields };
      const options = result.options;
      if (options?.length === 2 && options.every(o => validCents(o.priceCents)) &&
          options.some(o => o.method === 'FREE' && o.priceCents === 0) &&
          options.some(o => o.method === 'EXPRESS')) return { options };
    } catch {
      return { error: 'DELIVERY_FAILED' };
    }
    return { error: 'DELIVERY_FAILED' };
  }

  async checkCheckout(userId: string, input: QuoteInput) {
    const { orderId, products, delivery } = input;
    const record = this.repository.findById(orderId);
    if (!record || record.userId !== userId || record.status !== 'created') return { error: 'UNAVAILABLE' };
    const order = await this.orders.getOrderById(orderId, userId);
    if (order?.status !== 'created') return { error: 'UNAVAILABLE' };

    const invalid = { error: 'INVALID_INPUT' };
    const ids = new Map(order.products.map(item => [item.product.id, item.price]));
    if (!products.length || products.length !== ids.size) return invalid;
    if (delivery !== 'FREE' && delivery !== 'EXPRESS') return invalid;

    let subtotalCents = 0;
    for (const { id, amount, price } of products) {
      const cents = Math.round(price * 100);
      if (!ids.has(id) || !Number.isInteger(amount) || amount < 1 || amount > 10 ||
          !validCents(cents) || cents / 100 !== price) return invalid;
      if (ids.get(id) !== price) return { error: 'PRICE_CHANGED' };
      ids.delete(id);
      subtotalCents += cents * amount;
      if (!validCents(subtotalCents)) return invalid;
    }

    const address = normalizeAddress(input.address);
    const digits = input.phone.replace(/[ ()-]/g, '').replace(/^\+1/, '');
    const rates = await this.deliveryOptions(address);
    const fields = [...(rates.fields ?? [])];
    if (!/^\d{10}$/.test(digits)) fields.push({ field: 'phone', message: 'Enter a US phone number' });
    if (fields.length) return { error: 'INVALID_INPUT', fields };
    if (!rates.options) return { error: 'DELIVERY_FAILED' };
    const phone = '+1' + digits;
    const deliveryCents = rates.options.find(o => o.method === delivery)!.priceCents;
    let percent = 0;
    const code = input.promo?.trim();
    if (code) {
      const result = this.promos.validatePromo(code);
      if (!result.promo) {
        return { error: result.error === 'Promo expired' ? 'EXPIRED_PROMO' : 'UNKNOWN_PROMO' };
      }
      percent = result.promo.discount;
      if (!Number.isInteger(percent) || percent < 0 || percent > 100) return invalid;
    }

    const discountCents = Math.round(subtotalCents * percent / 100);
    const totalCents = subtotalCents - discountCents + deliveryCents;
    if (!validCents(totalCents)) return invalid;
    const quote = { subtotalCents, percent, discountCents, deliveryCents, totalCents };
    const lines = products.map(p => [p.id, p.amount, Math.round(p.price * 100)])
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    const payload = JSON.stringify([userId, orderId, lines, address, phone, delivery, code || null, quote]);
    const checkId = createHmac('sha256', key).update(payload).digest('hex');
    return { quote, checkId, items: makeReceiptItems(order, products), address, phone };
  }

  private locks = new Set<string>();

  canDelete(id: string) {
    const record = this.repository.findById(id);
    return !this.locks.has(id) && !record?.pendingAttemptId && !record?.receipt;
  }

  checkout(user: string, input: CheckoutInput) {
    return this.execute(user, input.quote.orderId, input.attemptId, structuredClone(input));
  }

  reconcileCheckout(user: string, orderId: string, attemptId: string) {
    return this.execute(user, orderId, attemptId);
  }

  private async execute(user: string, id: string, attemptId: string, input?: CheckoutInput) {
    const order = this.repository.findById(id);
    if (!order || order.userId !== user) return { error: 'UNAVAILABLE' };
    if (!attemptId.trim()) return { error: 'INVALID_INPUT' };
    if (this.locks.has(id)) return { error: 'BUSY' };
    this.locks.add(id);
    try {
      const old = order.attempts?.find(a => a.id === attemptId);
      if (old) {
        if (input && old.fingerprint !== fingerprint(input)) return { error: 'ORDER_CHANGED' };
        if (old.outcome === 'FAILED') return { error: 'PAYMENT_FAILED' };
        if (old.outcome === 'SUCCESS') return { receipt: structuredClone(old.snapshot) };
        return await this.payAndRecord(order, old);
      }
      if (order.pendingAttemptId) return { error: 'PENDING' };
      if (!input || order.status !== 'created') return { error: 'UNAVAILABLE' };
      const method = input.payment.method;
      const instrument = this.providers[method].validate(user, input.payment.token);
      if (!instrument) return { error: 'INVALID_PAYMENT' };
      const checked = await this.checkCheckout(user, input.quote);
      if (!checked.quote) return { error: checked.error, fields: checked.fields };
      if (checked.quote.totalCents !== input.expectedTotalCents) return { error: 'PRICE_CHANGED' };
      if (checked.checkId !== input.checkId) return { error: 'ORDER_CHANGED' };

      const attempt: Attempt = {
        id: attemptId, providerKey: randomUUID(), fingerprint: fingerprint(input), outcome: 'PENDING',
        snapshot: {
          orderId: id, payment: method, delivery: input.quote.delivery,
          items: checked.items, address: checked.address, phone: checked.phone,
          promo: input.quote.promo?.trim() || null, quote: checked.quote
        }
      };
      const pending = { ...order, pendingAttemptId: attemptId, attempts: [...(order.attempts ?? []), attempt] };
      this.repository.update(pending);
      return await this.payAndRecord(pending, attempt, instrument);
    } finally {
      this.locks.delete(id);
    }
  }

  private async payAndRecord(order: OrderRecord, attempt: Attempt, instrument?: string) {
    const provider = this.providers[attempt.snapshot.payment];
    let outcome: Outcome;
    try {
      outcome = instrument === undefined
        ? await provider.getStatus(attempt.providerKey)
        : await provider.pay(attempt.providerKey, instrument, attempt.snapshot.quote.totalCents);
    } catch {
      return { error: 'PENDING' };
    }
    if (outcome !== 'SUCCESS' && outcome !== 'FAILED') return { error: 'PENDING' };
    const attempts = order.attempts?.map(item => item.id === attempt.id ? { ...item, outcome } : item);
    const settled = { ...order, attempts, pendingAttemptId: undefined };
    if (outcome === 'FAILED') {
      this.repository.update(settled);
      return { error: 'PAYMENT_FAILED' };
    }
    const receipt = attempt.snapshot;
    this.repository.update({ ...settled, status: 'submited', receipt });
    return { receipt: structuredClone(receipt) };
  }
}
