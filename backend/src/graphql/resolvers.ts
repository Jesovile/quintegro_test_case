import { CheckoutService, QuoteInput, CheckoutInput } from '../services/checkoutService';
import { OrderService } from '../services/orderService';
import { AuthService } from '../services/authService';
import { PromoService } from '../services/promoService';

export const createResolvers = (orderService: OrderService, authService: AuthService, promoService: PromoService, checkout: CheckoutService) => {
  const extractUserIdFromToken = (context: any): string | null => {
    const authHeader = context.req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);
    const decoded = authService.verifyToken(token);
    
    if (!decoded || !decoded.userId) {
      return null;
    }

    return decoded.userId;
  };

  function owner(context: unknown) {
    const id = extractUserIdFromToken(context);
    if (!id) throw new Error('Authentication required');
    return id;
  }

  return {
    Query: {
      checkoutProfile: (_: unknown, __: unknown, context: unknown) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) throw new Error('Authentication required');
        return checkout.checkoutProfile(userId);
      },
      deliveryOptions: (_: unknown, { address }: Pick<QuoteInput, 'address'>, context: unknown) => {
        if (!extractUserIdFromToken(context)) throw new Error('Authentication required');
        return checkout.deliveryOptions(address);
      },
      checkoutQuote: (_: unknown, { input }: { input: QuoteInput }, context: unknown) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) throw new Error('Authentication required');
        return checkout.checkCheckout(userId, input);
      },

      orders: async (parent: any, args: any, context: any) => {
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

      order: async (parent: any, { orderId }: { orderId: string }, context: any) => {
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

      orderSum: async (parent: any, { orderId, products, promo }: { orderId: string, products: any[], promo?: string }, context: any) => {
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

      promo: async (parent: any, { promoId }: { promoId: string }, context: any) => {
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
      login: async (parent: any, { input }: { input: { login: string, password: string } }, context: any) => {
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

      prepareCard: (_: unknown, args: { testCardId: string }, context: unknown) =>
        checkout.providers.CARD.prepare(owner(context), args.testCardId),
      authorizePayPal: (_: unknown, args: { approved: boolean }, context: unknown) =>
        checkout.providers.PAYPAL.authorize(owner(context), args.approved),
      checkout: (_: unknown, args: { input: CheckoutInput }, context: unknown) =>
        checkout.checkout(owner(context), args.input),
      reconcileCheckout: (_: unknown, args: { orderId: string; attemptId: string }, context: unknown) =>
        checkout.reconcileCheckout(owner(context), args.orderId, args.attemptId),

      deleteProductFromOrder: async (parent: any, { orderId, productId }: { orderId: string, productId: string }, context: any) => {
        const userId = extractUserIdFromToken(context);
        if (!userId) {
          throw new Error('Authentication required');
        }

        try {
          if (!checkout.canDelete(orderId)) throw new Error('Order unavailable');
          const updatedOrder = await orderService.deleteProductFromOrder(orderId, productId, userId);
          if (!updatedOrder) {
            throw new Error('Order not found or access denied');
          }
          return updatedOrder;
        } catch (error) {
          throw new Error('Failed to delete product from order');
        }
      }
    }
  };
};
