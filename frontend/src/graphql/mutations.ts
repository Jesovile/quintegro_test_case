import { RECEIPT } from './queries';
import { gql } from '@apollo/client';

// Mutation for user login
export const LOGIN = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
    }
  }
`;

// Mutation to delete a product from an order
export const DELETE_PRODUCT_FROM_ORDER = gql`
  mutation DeleteProductFromOrder($orderId: ID!, $productId: ID!) {
    deleteProductFromOrder(orderId: $orderId, productId: $productId) {
      orderId
      status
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
`;

export const PREPARE_CARD = gql`
  mutation PrepareCard($testCardId: ID!) {
    prepareCard(testCardId: $testCardId) { token error }
  }
`;
export const AUTHORIZE_PAYPAL = gql`
  mutation AuthorizePayPal($approved: Boolean!) {
    authorizePayPal(approved: $approved) { token error }
  }
`;
export const CHECKOUT = gql`
  mutation Checkout($input: CheckoutInput!) {
    checkout(input: $input) { error fields { field message } receipt { ...PaidOrder } }
  }
  ${RECEIPT}
`;
export const RECONCILE_CHECKOUT = gql`
  mutation ReconcileCheckout($orderId: ID!, $attemptId: ID!) {
    reconcileCheckout(orderId: $orderId, attemptId: $attemptId) {
      error fields { field message } receipt { ...PaidOrder }
    }
  }
  ${RECEIPT}
`;
