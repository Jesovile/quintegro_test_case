import { PaymentMethod } from './constants'
import { CardDetailsValues } from './CardDetailsFields'

export interface CardPaymentRequest {
  paymentMethod: PaymentMethod
  cardDetails: CardDetailsValues
}

export interface CardPaymentResult {
  success: boolean
}

/**
 * Stub for the future Stripe integration (Payment Intents / Stripe.js).
 * Swap the body of this function for a real Stripe call once it's wired up —
 * callers don't need to change.
 */
export async function processCardPayment({
  paymentMethod,
}: CardPaymentRequest): Promise<CardPaymentResult> {
  window.alert(
    `Payment via ${paymentMethod} is not connected yet. This will be processed through Stripe in the future.`
  )
  return { success: true }
}
