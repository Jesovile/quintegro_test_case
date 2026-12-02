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

export interface Order {
  orderId: string;
  status: OrderStatus;
  products: OrderItem[];
  promo?: Promo | null;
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
