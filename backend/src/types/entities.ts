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

export interface ProductInput {
  id: string;
  amount: number;
  price: number;
}

export interface ShippingAddress {
  fullName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface PaymentMethod {
  cardNumber: string;
  cardholderName: string;
  expiryMonth: number;
  expiryYear: number;
  cvc: string;
}

export type PaymentStatus = 'success' | 'declined';

export interface OrderTotals {
  subtotal: number;
  discount: number;
  total: number;
}

export interface PaymentResult {
  status: PaymentStatus;
  errorCode?: string;
  message?: string;
}

export interface OrderRecord {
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
  shippingAddress?: ShippingAddress;
  paymentStatus?: PaymentStatus;
}

export interface OrderDTO {
  orderId: string;
  status: 'created' | 'submited' | 'finished';
  products: Array<{
    product: ProductRecord;
    amount: number;
    price: number;
  }>;
  promo?: PromoEntity;
  shippingAddress?: ShippingAddress;
  paymentStatus?: PaymentStatus;
  totals?: OrderTotals;
}

export interface PromoEntity {
  id: string;
  discount: number;
  dueDate: number;
}
