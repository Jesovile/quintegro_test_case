import { OrderRecord, OrderDTO, ProductRecord, PromoEntity, OrderTotals, ShippingAddress, PaymentMethod, PaymentResult } from '../types/entities';
import { IOrderRepository, IProductRepository, IPromoRepository } from '../repositories/interfaces';
import { IPaymentProvider } from './paymentProvider';

export class OrderService {
  constructor(
    private orderRepository: IOrderRepository,
    private productRepository: IProductRepository,
    private promoRepository: IPromoRepository,
    private paymentProvider: IPaymentProvider
  ) {}

  async getOrdersByUserId(userId: string): Promise<OrderDTO[]> {
    const orders = this.orderRepository.findByUserId(userId);
    return orders.map(order => this.transformToDTO(order));
  }

  async getOrderById(orderId: string, userId: string): Promise<OrderDTO | null> {
    const order = this.orderRepository.findById(orderId);

    if (!order) {
      return null;
    }

    if (order.userId !== userId) {
      return null;
    }

    return this.transformToDTO(order);
  }

  calculateOrderSum(products: Array<{id: string, amount: number, price: number}>, promoId?: string): number {
    return this.calculateOrderTotals(products, promoId).total;
  }

  calculateOrderTotals(products: Array<{id: string, amount: number, price: number}>, promoId?: string): OrderTotals {
    const subtotal = products.reduce((total, product) => {
      return total + (product.amount * product.price);
    }, 0);

    let discount = 0;

    if (promoId) {
      const promo = this.promoRepository.findById(promoId);
      if (promo && Date.now() <= promo.dueDate) {
        discount = (subtotal * promo.discount) / 100;
      }
    }

    return {
      subtotal,
      discount,
      total: subtotal - discount
    };
  }

  async deleteProductFromOrder(orderId: string, productId: string, userId: string): Promise<OrderDTO | null> {
    const order = this.orderRepository.findById(orderId);

    if (!order) {
      return null;
    }

    if (order.userId !== userId) {
      return null;
    }

    // Remove the product from the order
    const updatedProducts = order.products.filter(item => item.id !== productId);

    // If no products left, return null (order would be empty)
    if (updatedProducts.length === 0) {
      return null;
    }

    // Create updated order record
    const updatedOrder: OrderRecord = {
      ...order,
      products: updatedProducts
    };

    // Update the in-memory repository
    this.updateOrder(updatedOrder);

    // Transform to DTO and return
    return this.transformToDTO(updatedOrder);
  }

  async updateProductAmount(orderId: string, productId: string, newAmount: number, userId: string): Promise<OrderDTO | null> {
    const order = this.orderRepository.findById(orderId);

    if (!order) {
      return null;
    }

    if (order.userId !== userId) {
      return null;
    }

    // Update the product amount
    const updatedProducts = order.products.map(item =>
      item.id === productId
        ? { ...item, amount: Math.max(1, Math.min(10, newAmount)) }
        : item
    );

    // Create updated order record
    const updatedOrder: OrderRecord = {
      ...order,
      products: updatedProducts
    };

    // Update the in-memory repository
    this.updateOrder(updatedOrder);

    // Transform to DTO and return
    return this.transformToDTO(updatedOrder);
  }

  async submitOrder(orderId: string, userId: string): Promise<boolean> {
    const order = this.orderRepository.findById(orderId);

    if (!order) {
      return false;
    }

    if (order.userId !== userId) {
      return false;
    }

    // Check if order is in 'created' status
    if (order.status !== 'created') {
      return false;
    }

    // Update order status to 'submited'
    const updatedOrder: OrderRecord = {
      ...order,
      status: 'submited'
    };

    // Update the in-memory repository
    this.updateOrder(updatedOrder);
    return true;
  }

  async checkout(orderId: string, userId: string, shippingAddress: ShippingAddress, paymentMethod: PaymentMethod): Promise<{ order: OrderDTO; payment: PaymentResult }> {
    const order = this.orderRepository.findById(orderId);

    if (!order) {
      throw new Error('Order not found');
    }

    if (order.userId !== userId) {
      throw new Error('Order not found or access denied');
    }

    // Only orders in 'created' status can be checked out.
    if (order.status !== 'created') {
      throw new Error(`Order is already ${order.status}`);
    }

    // Server-side totals calculation (authoritative).
    const totals = this.calculateOrderTotals(order.products, order.promo?.id);

    // Charge through the payment provider (mock for now).
    const payment = await this.paymentProvider.charge(paymentMethod, totals.total);

    if (payment.status === 'declined') {
      // Leave the order untouched so the client can retry.
      return { order: this.transformToDTO(order), payment };
    }

    // Mark the order paid/finished and attach the shipping address.
    const updatedOrder: OrderRecord = {
      ...order,
      status: 'finished',
      shippingAddress,
      paymentStatus: 'success'
    };

    this.updateOrder(updatedOrder);

    return {
      order: this.transformToDTO(updatedOrder),
      payment
    };
  }

  private updateOrder(updatedOrder: OrderRecord): void {
    // Update the order in the in-memory repository
    // This method should be called whenever order state changes
    this.orderRepository.update(updatedOrder);
    console.log(`Order ${updatedOrder.orderId} updated in repository`);
  }

  private transformToDTO(order: OrderRecord): OrderDTO {
    const products = order.products.map(item => {
      const product = this.productRepository.findById(item.id);
      if (!product) {
        throw new Error(`Product with id ${item.id} not found`);
      }

      return {
        product,
        amount: Math.max(1, Math.min(10, item.amount)), // Ensure amount is between 1-10
        price: item.price
      };
    });

    // Remove duplicates and sum amounts for same products
    const uniqueProducts = new Map<string, { product: ProductRecord; amount: number; price: number }>();

    products.forEach(item => {
      const existing = uniqueProducts.get(item.product.id);
      if (existing) {
        existing.amount = Math.min(10, existing.amount + item.amount);
        // Keep the first price encountered for the product
        if (!existing.price) {
          existing.price = item.price;
        }
      } else {
        uniqueProducts.set(item.product.id, item);
      }
    });

    return {
      orderId: order.orderId,
      status: order.status,
      products: Array.from(uniqueProducts.values()),
      promo: order.promo,
      shippingAddress: order.shippingAddress,
      paymentStatus: order.paymentStatus,
      totals: this.calculateOrderTotals(order.products, order.promo?.id)
    };
  }
}
