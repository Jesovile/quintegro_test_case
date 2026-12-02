// Single source of truth for GraphQL operation types.
//
// These types MUST stay in sync with the backend GraphQL schema
// (backend/src/graphql/schema.ts) and its entity types
// (backend/src/types/entities.ts). Do not redeclare these shapes inline
// in components — import them from here instead.

export interface Product {
  id: string;
  title: string;
  description: string;
  image: string;
}

export interface OrderItem {
  product: Product;
  amount: number;
  price: number;
}

export interface Promo {
  id: string;
  discount: number;
  dueDate: number;
}

export type OrderStatus = 'created' | 'submited' | 'finished';

export type PaymentStatus = 'success' | 'declined';

export interface ShippingAddress {
  fullName: string;
  addressLine1: string;
  addressLine2?: string | null;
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

export interface OrderTotals {
  subtotal: number;
  discount: number;
  total: number;
}

export interface PaymentResult {
  status: PaymentStatus;
  errorCode?: string | null;
  message?: string | null;
}

export interface CheckoutResult {
  order: Order;
  payment: PaymentResult;
}

export interface Order {
  orderId: string;
  status: OrderStatus;
  products: OrderItem[];
  promo?: Promo | null;
  shippingAddress?: ShippingAddress | null;
  paymentStatus?: PaymentStatus | null;
  totals?: OrderTotals | null;
}

export interface ProductInput {
  id: string;
  amount: number;
  price: number;
}

export interface LoginInput {
  login: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

// --- GraphQL operation result / variable types (handwritten, synced with schema) ---

export interface GetOrdersResult {
  orders: Order[];
}

export interface GetOrderResult {
  order: Order | null;
}

export interface GetOrderVars {
  orderId: string;
}

export interface GetOrderSumVars {
  orderId: string;
  products: ProductInput[];
  promo?: string;
}

export interface GetOrderSumResult {
  orderSum: number;
}

export interface LoginMutationVars {
  input: LoginInput;
}

export interface LoginMutationResult {
  login: LoginResponse;
}

export interface SubmitOrderVars {
  orderId: string;
}

export interface SubmitOrderResult {
  submitOrder: boolean;
}

export interface DeleteProductVars {
  orderId: string;
  productId: string;
}

export interface DeleteProductResult {
  deleteProductFromOrder: Order;
}

export interface CheckoutVars {
  orderId: string;
  shippingAddress: ShippingAddress;
  paymentMethod: PaymentMethod;
}

export interface CheckoutMutationResult {
  checkout: CheckoutResult;
}
