import { gql } from '@apollo/client';

// Mutation for user login
export const LOGIN = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
    }
  }
`;

// Mutation to submit an order
export const SUBMIT_ORDER = gql`
  mutation SubmitOrder($orderId: ID!) {
    submitOrder(orderId: $orderId)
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

// Mutation to checkout (collect shipping + payment, charge, and finish the order)
export const CHECKOUT = gql`
  mutation Checkout(
    $orderId: ID!
    $shippingAddress: ShippingAddressInput!
    $paymentMethod: PaymentMethodInput!
  ) {
    checkout(
      orderId: $orderId
      shippingAddress: $shippingAddress
      paymentMethod: $paymentMethod
    ) {
      order {
        orderId
        status
        paymentStatus
        shippingAddress {
          fullName
          addressLine1
          addressLine2
          city
          state
          postalCode
          country
        }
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
        totals {
          subtotal
          discount
          total
        }
      }
      payment {
        status
        errorCode
        message
      }
    }
  }
`;
