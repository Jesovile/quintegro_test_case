import { gql } from '@apollo/client';

export const RECEIPT = gql`
  fragment PaidOrder on Receipt {
    orderId payment delivery promo phone
    address { firstName lastName line1 line2 city state zip country }
    items { title priceCents amount }
    quote { subtotalCents discountCents percent deliveryCents totalCents }
  }
`;

// Query to get all orders for the authenticated user
export const GET_ORDERS = gql`
  query GetOrders {
    orders {
      orderId
      status
      pendingAttemptId
      receipt { ...PaidOrder }
      products {
        product {
          id
          title
          description
          image
        }
        amount
        price
      }
      promo {
        id
        discount
        dueDate
      }
    }
  }
  ${RECEIPT}
`;

// Query to get a specific order
export const GET_ORDER = gql`
  query GetOrder($orderId: ID!) {
    order(orderId: $orderId) {
      orderId
      status
      pendingAttemptId
      receipt { ...PaidOrder }
      products {
        product {
          id
          title
          description
          image
        }
        amount
        price
      }
      promo {
        id
        discount
        dueDate
      }
    }
  }
  ${RECEIPT}
`;

// Query to calculate order sum
export const GET_ORDER_SUM = gql`
  query GetOrderSum($orderId: ID!, $products: [ProductInput!]!, $promo: String) {
    orderSum(orderId: $orderId, products: $products, promo: $promo)
  }
`;

// Query to validate promo code
export const GET_PROMO = gql`
  query GetPromo($promoId: ID!) {
    promo(promoId: $promoId) {
      id
      discount
      dueDate
    }
  }
`;

export const CHECKOUT_PROFILE = gql`
  query CheckoutProfile {
    checkoutProfile {
      states phones paypalSessionActive cards { id last4 }
      addresses { firstName lastName line1 line2 city state zip country }
    }
  }
`;

export const DELIVERY_OPTIONS = gql`
  query DeliveryOptions($address: AddressInput!) {
    deliveryOptions(address: $address) { options { method priceCents } error fields { field message } }
  }
`;

export const CHECKOUT_QUOTE = gql`
  query CheckoutQuote($input: QuoteInput!) {
    checkoutQuote(input: $input) {
      error checkId fields { field message }
      quote { subtotalCents percent discountCents deliveryCents totalCents }
    }
  }
`;
