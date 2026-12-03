
import {
  Component,
  OnInit,
  signal,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import {
  isPlatformBrowser,
  DatePipe,
  NgClass
} from '@angular/common';

import { RouterLink } from '@angular/router';

import {
  OrderService,
  Order
} from '../../../core/services/order';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    NgClass
  ],
  templateUrl: './my-orders.html',
  styleUrl: './my-orders.scss'
})
export class MyOrders implements OnInit {

  // --------------------------------
  // PLATFORM
  // --------------------------------

  private isBrowser: boolean;

  // --------------------------------
  // ORDER SIGNALS
  // --------------------------------

  orders = signal<Order[]>([]);
  isLoading = signal(false);
  errorMessage = signal('');

  expandedOrderId = signal<string | null>(null);

  // --------------------------------
  // CANCELLATION SIGNALS
  // --------------------------------

  cancelFormOrderId = signal<string | null>(null);
  cancelReason = signal('');
  cancelComments = signal('');
  cancellingOrderId = signal<string | null>(null);

  // --------------------------------
  // TOAST SIGNALS
  // --------------------------------

  toastMessage = signal('');
  toastType = signal<'success' | 'error'>('success');
  showToast = signal(false);

  // --------------------------------
  // CONSTRUCTOR
  // --------------------------------

  constructor(
    private orderService: OrderService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  // --------------------------------
  // INITIALIZATION
  // --------------------------------

  ngOnInit(): void {
    if (this.isBrowser) {
      this.loadOrders();
    }
  }

  // --------------------------------
  // TOKEN VALIDATION
  // --------------------------------

  private getAccessToken(): string | null {

    if (!this.isBrowser) {
      return null;
    }

    const token = localStorage.getItem('nutnest-access-token');

    if (!token || !token.trim()) {
      this.showToastMessage(
        'Your session has expired. Please log in again.',
        'error'
      );

      return null;
    }

    return token;
  }

  // --------------------------------
  // LOAD MY ORDERS
  // --------------------------------

  loadOrders(): void {

    if (!this.isBrowser) {
      return;
    }

    const token = this.getAccessToken();

    if (!token) {
      this.orders.set([]);
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.orderService.getMyOrders().subscribe({

      next: (response: any) => {

        const orderList = Array.isArray(response)
          ? response
          : response?.orders ?? [];

        this.orders.set(orderList);
        this.isLoading.set(false);
      },

      error: (error) => {

        console.error('My Orders API Error:', error);

        this.isLoading.set(false);

        if (error.status === 401) {

          this.orders.set([]);

          this.showToastMessage(
            'Session expired. Please log in again.',
            'error'
          );

          return;
        }

        this.errorMessage.set(
          error?.error?.message ||
          'Unable to load your orders. Please try again.'
        );
      }
    });
  }

  // --------------------------------
  // DASHBOARD STATISTICS
  // --------------------------------

  getActiveOrdersCount(): number {

    return this.orders().filter(order =>
      !['Delivered', 'Cancelled'].includes(order.status)
    ).length;
  }

  getTotalOrdersCount(): number {
    return this.orders().length;
  }

  getCurrentMonthOrdersCount(): number {

    const now = new Date();

    return this.orders().filter(order => {

      const date = new Date(order.createdAt);

      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    }).length;
  }

  // --------------------------------
  // ORDER STATUS
  // --------------------------------

  getStatusClass(status: string): string {

    return (status || '')
      .toLowerCase()
      .replace(/\s+/g, '-');
  }

 getStatusStep(status: string): number {
  switch (status?.toLowerCase()) {
    case 'confirmed':
      return 1;

    case 'processing':
    case 'shipped':
    case 'out for delivery':
      return 2;

    case 'delivered':
      return 3;

    default:
      return 0;
  }
}

isStepCompleted(status: string, step: number): boolean {
  return this.getStatusStep(status) >= step;
}

  isOrderCancelled(status: string): boolean {
    return status === 'Cancelled';
  }

  // --------------------------------
  // ORDER DETAILS
  // --------------------------------

  toggleOrderDetails(orderId: string): void {

    this.expandedOrderId.update(current =>
      current === orderId ? null : orderId
    );
  }

  isOrderExpanded(orderId: string): boolean {
    return this.expandedOrderId() === orderId;
  }

  getPaymentMethod(method: string): string {

    if (method === 'COD') {
      return 'Cash on Delivery';
    }

    if (method === 'ONLINE') {
      return 'Online Payment';
    }

    return method || 'Not available';
  }

  getItemTotal(price: number, quantity: number): number {
    return price * quantity;
  }

  getItemDiscount(oldPrice: number, price: number): number {
    return Math.max(0, oldPrice - price);
  }

  getTotalDiscount(order: Order): number {

    return (order.items || []).reduce((total, item: any) => {

      const discount = item.oldPrice && item.oldPrice > item.price
        ? (item.oldPrice - item.price) * item.quantity
        : 0;

      return total + discount;

    }, 0);
  }

  getOriginalTotal(order: Order): number {

    return (order.items || []).reduce((total, item: any) => {

      return total +
        ((item.oldPrice || item.price) * item.quantity);

    }, 0);
  }

  // --------------------------------
  // OPEN CANCELLATION FORM
  // --------------------------------

  openCancelForm(orderId: string): void {

    this.cancelFormOrderId.set(orderId);
    this.cancelReason.set('');
    this.cancelComments.set('');
  }

  // --------------------------------
  // CLOSE CANCELLATION FORM
  // --------------------------------

  closeCancelForm(): void {

    this.cancelFormOrderId.set(null);
    this.cancelReason.set('');
    this.cancelComments.set('');
  }

  // --------------------------------
  // CONFIRM ORDER CANCELLATION
  // --------------------------------

  confirmCancelOrder(orderId: string): void {

    if (!this.isBrowser) {
      return;
    }

    const token = this.getAccessToken();

    if (!token) {
      return;
    }

    const reason = this.cancelReason().trim();

    if (!reason) {

      this.showToastMessage(
        'Please select a cancellation reason.',
        'error'
      );

      return;
    }

    const order = this.orders().find(
      item => item.orderId === orderId
    );

    if (!order || order.status !== 'Confirmed') {

      this.showToastMessage(
        'This order cannot be cancelled.',
        'error'
      );

      return;
    }

    this.cancellingOrderId.set(orderId);

    this.orderService.cancelOrder(
      orderId,
      reason,
      this.cancelComments().trim()
    ).subscribe({

      next: (response: any) => {

        const updatedOrder = response?.order ?? response;

        this.orders.update(current =>
          current.map(item =>
            item.orderId === orderId
              ? updatedOrder
              : item
          )
        );

        this.cancellingOrderId.set(null);
        this.closeCancelForm();

        this.showToastMessage(
          'Your order has been cancelled successfully.',
          'success'
        );
      },

      error: (error) => {

        console.error('Cancel Order API Error:', error);

        this.cancellingOrderId.set(null);

        if (error.status === 401) {

          this.showToastMessage(
            'Session expired. Please log in again.',
            'error'
          );

          return;
        }

        this.showToastMessage(
          error?.error?.message ||
          'Unable to cancel your order. Please try again.',
          'error'
        );
      }
    });
  }

  // --------------------------------
  // TOAST MESSAGE
  // --------------------------------

  private showToastMessage(
    message: string,
    type: 'success' | 'error'
  ): void {

    this.toastMessage.set(message);
    this.toastType.set(type);
    this.showToast.set(true);
  }

  closeToast(): void {
    this.showToast.set(false);
  }

}
