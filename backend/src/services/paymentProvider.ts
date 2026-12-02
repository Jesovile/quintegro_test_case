import type { PaymentMethod, PaymentResult } from '../types/entities';

/**
 * Production-shaped contract for a payment provider.
 *
 * When the mock provider is replaced with a real one, the implementation of
 * `IPaymentProvider` changes but the shape of `PaymentResult` stays the same,
 * so the checkout flow (and the frontend) does not need to change.
 */
export interface IPaymentProvider {
  charge(paymentMethod: PaymentMethod, amount: number): Promise<PaymentResult>;
}

/**
 * Mock payment provider used until the real provider is integrated.
 *
 * Deterministic decline rules make the success/declined/retry flows
 * reproducible in the client:
 *  - Card number "4000000000000002" always declines (insufficient funds).
 *  - Card number "4000000000009995" always declines (card declined).
 *  - Any other 16-digit card number succeeds.
 */
export class MockPaymentProvider implements IPaymentProvider {
  async charge(paymentMethod: PaymentMethod, amount: number): Promise<PaymentResult> {
    const cardNumber = paymentMethod.cardNumber.replace(/\s+/g, '');

    switch (cardNumber) {
      case '4000000000000002':
        return {
          status: 'declined',
          errorCode: 'INSUFFICIENT_FUNDS',
          message: 'Your card was declined due to insufficient funds.'
        };
      case '4000000000009995':
        return {
          status: 'declined',
          errorCode: 'CARD_DECLINED',
          message: 'Your card was declined by the issuer. Please try a different card.'
        };
      default:
        return {
          status: 'success'
        };
    }
  }
}
