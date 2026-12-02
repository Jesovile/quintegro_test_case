import type { OrderService } from '../services/orderService';
import type { AuthService } from '../services/authService';
import type { PromoService } from '../services/promoService';
import { GraphQLContext } from './server';
import { ProductInput, ShippingAddress, PaymentMethod } from '../types/entities';

interface LoginArgs {
  input: { login: string; password: string };
}

interface OrderIdArgs {
  orderId: string;
}

interface OrderSumArgs {
  orderId: string;
  products: ProductInput[];
  promo?: string;
}

interface PromoArgs {
  promoId: string;
}

interface DeleteProductArgs {
  orderId: string;
  productId: string;
}

interface CheckoutArgs {
  orderId: string;
  shippingAddress: ShippingAddress;
  paymentMethod: PaymentMethod;
}

export const createResolvers = (orderService: OrderService, authService: AuthService, promoService: PromoService) => {
  const extractUserIdFromToken = (context: GraphQLContext): string | null => {
    const authHeader = context.req.headers.authorization;
    if (!authHeader ?? !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);
    const decoded = authService.verifyToken(token);

    if (!decoded ?? !decoded.userId) {
      return null;
    }

    return decoded.userId;
  };

  return {
    Query: {
      orders: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          return await orderService.getOrdersByUserId(userId);
        } catch (error) {
          throw new Error('Failed to fetch orders');
        }
      },

      order: async (_parent: unknown, { orderId }: OrderIdArgs, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          const order = await orderService.getOrderById(orderId, userId);
          if (!order) {
            throw new Error('Order not found or access denied');
          }
          return order;
        } catch (error) {
          throw new Error('Failed to fetch order');
        }
      },

      orderSum: async (_parent: unknown, { orderId, products, promo }: OrderSumArgs, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          return orderService.calculateOrderSum(products, promo);
        } catch (error) {
          throw new Error('Failed to calculate order sum');
        }
      },

      promo: async (_parent: unknown, { promoId }: PromoArgs) => {
        try {
          const validation = promoService.validatePromo(promoId);

          if (!validation.isValid) {
            if (validation.error === 'Promo not found') {
              throw new Error('Promo not found');
            } else if (validation.error === 'Promo expired') {
              throw new Error('Promo expired');
            }
          }

          return validation.promo;
        } catch (error) {
          throw new Error('Failed to fetch promo');
        }
      }
    },

    Mutation: {
      login: async (_parent: unknown, { input }: LoginArgs) => {
        try {
          const token = await authService.authenticateUser(input.login, input.password);

          if (!token) {
            throw new Error('Invalid credentials');
          }

          return { token };
        } catch (error) {
          throw new Error('Login failed');
        }
      },

      submitOrder: async (_parent: unknown, { orderId }: OrderIdArgs, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          const success = await orderService.submitOrder(orderId, userId);
          if (!success) {
            throw new Error('Order not found or access denied');
          }
          return success;
        } catch (error) {
          throw new Error('Failed to submit order');
        }
      },

      deleteProductFromOrder: async (_parent: unknown, { orderId, productId }: DeleteProductArgs, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          const updatedOrder = await orderService.deleteProductFromOrder(orderId, productId, userId);
          if (!updatedOrder) {
            throw new Error('Order not found or access denied');
          }
          return updatedOrder;
        } catch (error) {
          throw new Error('Failed to delete product from order');
        }
      },

      checkout: async (_parent: unknown, { orderId, shippingAddress, paymentMethod }: CheckoutArgs, context: GraphQLContext) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          const result = await orderService.checkout(orderId, userId, shippingAddress, paymentMethod);
          if (!result) {
            throw new Error('Order not found or access denied');
          }
          return result;
        } catch (error) {
          throw new Error('Failed to checkout');
        }
      }
    }
  };
};
