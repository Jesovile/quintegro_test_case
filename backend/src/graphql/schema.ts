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
    orderId: ID!
    status: OrderStatus!
    products: [OrderItem!]!
    promo: Promo
    shippingAddress: ShippingAddress
    paymentStatus: PaymentStatus
    totals: OrderTotals
  }

  enum OrderStatus {
    created
    submited
    finished
  }

  enum PaymentStatus {
    success
    declined
  }

  type ShippingAddress {
    fullName: String!
    addressLine1: String!
    addressLine2: String
    city: String!
    state: String!
    postalCode: String!
    country: String!
  }

  type OrderTotals {
    subtotal: Float!
    discount: Float!
    total: Float!
  }

  type PaymentResult {
    status: PaymentStatus!
    errorCode: String
    message: String
  }

  type CheckoutResult {
    order: Order!
    payment: PaymentResult!
  }

  input ShippingAddressInput {
    fullName: String!
    addressLine1: String!
    addressLine2: String
    city: String!
    state: String!
    postalCode: String!
    country: String!
  }

  input PaymentMethodInput {
    cardNumber: String!
    cardholderName: String!
    expiryMonth: Int!
    expiryYear: Int!
    cvc: String!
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

  type Query {
    orders: [Order!]!
    order(orderId: ID!): Order
    orderSum(orderId: ID!, products: [ProductInput!]!, promo: String): Float!
    promo(promoId: ID!): Promo
  }

  type Mutation {
    login(input: LoginInput!): LoginResponse!
    submitOrder(orderId: ID!): Boolean!
    deleteProductFromOrder(orderId: ID!, productId: ID!): Order
    checkout(orderId: ID!, shippingAddress: ShippingAddressInput!, paymentMethod: PaymentMethodInput!): CheckoutResult!
  }
`;
