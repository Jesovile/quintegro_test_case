import type { ElementType } from 'react'
import { CreditCard, Apple } from 'lucide-react'

export type PaymentMethod = 'visa' | 'mastercard' | 'apple_pay'

export interface PaymentMethodOption {
  id: PaymentMethod
  label: string
  icon: ElementType
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  { id: 'visa', label: 'Visa', icon: CreditCard },
  { id: 'mastercard', label: 'Mastercard', icon: CreditCard },
  { id: 'apple_pay', label: 'Apple Pay', icon: Apple },
]

// Card payment methods that will be routed through Stripe once it's integrated.
export const CARD_PAYMENT_METHODS: PaymentMethod[] = ['visa', 'mastercard']

export const isCardPaymentMethod = (method: PaymentMethod | ''): method is PaymentMethod =>
  method !== '' && CARD_PAYMENT_METHODS.includes(method)
