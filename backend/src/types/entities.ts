import type { Address, Delivery } from '../services/deliveryService';
import type { Outcome } from '../services/paymentService';

export interface Receipt {
  orderId: string;
  items: readonly ReceiptItem[];
  address: Address;
  phone: string;
  delivery: Delivery;
  payment: 'CARD' | 'PAYPAL';
  promo: string | null;
  quote: {
    subtotalCents: number; discountCents: number; percent: number;
    deliveryCents: number; totalCents: number;
  };
}

export interface Attempt {
  id: string;
  providerKey: string;
  fingerprint: string;
  snapshot: Receipt;
  outcome: Outcome;
}

export interface UserRecord {
  id: string;
  name: string;
}

export interface AuthRecord {
  userId: string;
  login: string;
  password: string;
}

export interface LoginRequest {
  login: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

export interface ProductRecord {
  id: string;
  title: string;
  description: string;
  image: string;
}

export interface ReceiptItem {
  readonly title: string;
  readonly priceCents: number;
  readonly amount: number;
}

export interface OrderRecord {
  attempts?: Attempt[];
  pendingAttemptId?: string;
  receipt?: Receipt;
  orderId: string;
  userId: string;
  status: 'created' | 'submited' | 'finished';
  createAt: number;
  products: Array<{
    id: string;
    amount: number;
    price: number;
  }>;
  promo?: PromoEntity;
}

export interface OrderDTO {
  pendingAttemptId?: string;
  receipt?: Receipt;
  orderId: string;
  status: 'created' | 'submited' | 'finished';
  products: Array<{
    product: ProductRecord;
    amount: number;
    price: number;
  }>;
  promo?: PromoEntity;
}

export interface PromoEntity {
  id: string;
  discount: number;
  dueDate: number;
}
