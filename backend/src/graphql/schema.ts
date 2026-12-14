import { gql } from 'apollo-server-express';

export const typeDefs = gql`
  type Product {
    id: ID!
    title: String!
    description: String!
    image: String!
  }

  type OrderItem {
    product: Product!
    amount: Int!
    price: Float!
  }

  type Promo {
    id: ID!
    discount: Int!
    dueDate: Float!
  }

  type Order {
    receipt: Receipt
    pendingAttemptId: ID
    orderId: ID!
    status: OrderStatus!
    products: [OrderItem!]!
    promo: Promo
  }

  enum OrderStatus {
    created
    submited
    finished
  }

  input ProductInput {
    id: ID!
    amount: Int!
    price: Float!
  }

  input LoginInput {
    login: String!
    password: String!
  }

  type LoginResponse {
    token: String!
  }

  enum Delivery { FREE EXPRESS }
  enum Payment { CARD PAYPAL }
  input AddressInput {
    firstName: String!, lastName: String!, line1: String!, line2: String
    city: String!, state: String!, zip: String!, country: String!
  }
  type Address {
    firstName: String!, lastName: String!, line1: String!, line2: String
    city: String!, state: String!, zip: String!, country: String!
  }
  type SavedCard { id: ID!, last4: String! }
  type CheckoutProfile {
    states: [String!]!, addresses: [Address!]!, phones: [String!]!
    cards: [SavedCard!]!, paypalSessionActive: Boolean!
  }
  type DeliveryOption { method: Delivery!, priceCents: Int! }
  type FieldError { field: String!, message: String! }
  type DeliveryResult { options: [DeliveryOption!], error: CheckoutError, fields: [FieldError!] }
  input QuoteInput {
    orderId: ID!, products: [ProductInput!]!, address: AddressInput!
    phone: String!, delivery: Delivery!, promo: String
  }
  type Quote {
    subtotalCents: Int!, percent: Int!, discountCents: Int!
    deliveryCents: Int!, totalCents: Int!
  }
  enum CheckoutError {
    UNKNOWN_PROMO EXPIRED_PROMO INVALID_INPUT UNAVAILABLE PRICE_CHANGED
    ORDER_CHANGED DELIVERY_FAILED INVALID_PAYMENT PAYMENT_FAILED BUSY PENDING
  }
  type QuoteResult { quote: Quote, checkId: ID, error: CheckoutError, fields: [FieldError!] }

  type Query {
    checkoutProfile: CheckoutProfile!
    deliveryOptions(address: AddressInput!): DeliveryResult!
    checkoutQuote(input: QuoteInput!): QuoteResult!
    orders: [Order!]!
    order(orderId: ID!): Order
    orderSum(orderId: ID!, products: [ProductInput!]!, promo: String): Float!
    promo(promoId: ID!): Promo
  }

input PaymentInput { method: Payment!, token: String! }
input CheckoutInput {
  quote: QuoteInput!, checkId: ID!, expectedTotalCents: Int!
  payment: PaymentInput!, attemptId: ID!
}
type ReceiptItem { title: String!, priceCents: Int!, amount: Int! }
type Receipt {
  orderId: ID!, items: [ReceiptItem!]!, address: Address!, phone: String!
  delivery: Delivery!, payment: Payment!, promo: String, quote: Quote!
}
type CheckoutResult { receipt: Receipt, error: CheckoutError, fields: [FieldError!] }
type PaymentPreparation { token: String, error: CheckoutError }
  type Mutation {
    checkout(input: CheckoutInput!): CheckoutResult!
    reconcileCheckout(orderId: ID!, attemptId: ID!): CheckoutResult!
    prepareCard(testCardId: ID!): PaymentPreparation!
    authorizePayPal(approved: Boolean!): PaymentPreparation!
    login(input: LoginInput!): LoginResponse!
    deleteProductFromOrder(orderId: ID!, productId: ID!): Order
  }
`;
