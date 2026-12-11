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

  type ShippingAddress {
    country: String!
    city: String!
    address: String!
    postalCode: String!
  }

  type PaymentInfo {
    method: PaymentMethod!
    cardLast4: String
    cardholderName: String
    expiryDate: String
  }

  type Order {
    orderId: ID!
    status: OrderStatus!
    products: [OrderItem!]!
    promo: Promo
    shippingAddress: ShippingAddress
    payment: PaymentInfo
  }

  enum OrderStatus {
    created
    submited
    finished
  }

  enum PaymentMethod {
    visa
    mastercard
    apple_pay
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

  input AddressInput {
    country: String!
    city: String!
    address: String!
    postalCode: String!
  }

  # Raw card fields are only used to compute a masked PaymentInfo (last 4
  # digits) and are never persisted. Replace with Stripe tokenization later.
  input CardInput {
    cardholderName: String!
    cardNumber: String!
    expiryDate: String!
    cvc: String!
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
    submitOrder(
      orderId: ID!
      shippingAddress: AddressInput!
      paymentMethod: PaymentMethod!
      card: CardInput
    ): Boolean!
    deleteProductFromOrder(orderId: ID!, productId: ID!): Order
  }
`;
