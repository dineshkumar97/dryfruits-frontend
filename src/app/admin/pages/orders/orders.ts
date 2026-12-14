
import { Component, Inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PLATFORM_ID } from '@angular/core';
import { DatePipe, isPlatformBrowser, NgClass } from '@angular/common';

import { OrderService, Order } from '../../../core/services/order';
import { Toast } from '../../../core/services/toast';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [FormsModule, DatePipe, NgClass],
  templateUrl: './orders.html',
  styleUrl: './orders.scss'
})
export class Orders {

  private readonly isBrowser: boolean;

  orders = signal<Order[]>([]);

  searchTerm = signal('');
  selectedStatus = signal('All');

  selectedOrder = signal<Order | null>(null);
  selectedStatusValue = signal('');

  isUpdatingStatus = signal(false);

  statusOptions = [
    'Confirmed',
    // 'Processing',
    'Shipped',
    // 'Out for Delivery',
    'Delivered',
    'Cancelled'
  ];

  // ===============================
  // FILTER ORDERS
  // ===============================

  filteredOrders = computed(() => {

    const search = this.searchTerm().trim().toLowerCase();
    const status = this.selectedStatus();

    return this.orders().filter(order => {
      console.log('Filtering order:', order, );
      const matchesSearch =
        order.orderId.toLowerCase().includes(search) ||
        order.customer.name.toLowerCase().includes(search) ||
        order.customer.mobile.includes(search) ||
        (order.customer.deliveryPhone || '').includes(search) ||
        (order.customer.uniqueUserId || '').toLowerCase().includes(search);

      const matchesStatus =
        status === 'All' || order.status === status;

      return matchesSearch && matchesStatus;
    }).sort((a, b) => {
      if (a.status === 'Cancelled' && b.status !== 'Cancelled') {
        return 1;
      }

      if (a.status !== 'Cancelled' && b.status === 'Cancelled') {
        return -1;
      }

      return 0;
    });
  });

  // ===============================
  // DASHBOARD SUMMARY
  // ===============================

  totalOrders = computed(() =>
    this.orders().length
  );
  getTotalQuantity(items: any[]): number {
    return items.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    );
  }
  activeOrders = computed(() =>
    this.orders().filter(order =>
      !['Delivered', 'Cancelled'].includes(order.status)
    ).length
  );

  deliveredOrders = computed(() =>
    this.orders().filter(order =>
      order.status === 'Delivered'
    ).length
  );

  totalOrderValue = computed(() =>
    this.orders()
      .filter(order => order.status !== 'Cancelled')
      .reduce(
        (total, order) =>
          total + Number(order.subtotal || 0) + Number(order.handlingCharge || 0),
        0
      )
  );
  // ===============================
  // CONSTRUCTOR
  // ===============================

  constructor(
    private orderService: OrderService,
    private toastService: Toast,
    @Inject(PLATFORM_ID) platformId: object
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      this.loadOrders();
    }
  }

  // ===============================
  // LOAD ALL ORDERS
  // ===============================

  loadOrders(): void {

    if (!this.isBrowser) return;

    this.orderService.getAdminOrders().subscribe({

      next: (orders) => {

        this.orders.set(orders);
        this.resetPagination();

      },

      error: (error) => {

        console.error('Error loading admin orders:', error);

        this.toastService.error(
          error.error?.message || 'Unable to load orders.'
        );

      }
    });
  }

  // ===============================
  // VIEW ORDER DETAILS
  // ===============================

  viewOrder(order: Order): void {

    this.selectedOrder.set(order);
    this.selectedStatusValue.set(order.status);

  }

  // ===============================
  // CLOSE ORDER DETAILS
  // ===============================

  closeDetails(): void {

    this.selectedOrder.set(null);
    this.selectedStatusValue.set('');

  }

  // ===============================
  // UPDATE ORDER STATUS
  // ===============================

  updateStatus(order: Order): void {

    const status = this.selectedStatusValue();

    if (
      !status ||
      status === order.status ||
      this.isUpdatingStatus()
    ) {
      return;
    }

    this.isUpdatingStatus.set(true);

    this.orderService.updateOrderStatus(
      order.orderId,
      status
    ).subscribe({

      next: (updatedOrder) => {

        this.orders.update(orders =>
          orders.map(item =>
            item.orderId === updatedOrder.orderId
              ? updatedOrder
              : item
          )
        );

        this.selectedOrder.set(updatedOrder);
        this.selectedStatusValue.set(updatedOrder.status);

        this.isUpdatingStatus.set(false);

        // SUCCESS TOASTER
        this.toastService.success(
          `Order ${updatedOrder.orderId} status updated successfully.`
        );

      },

      error: (error) => {

        console.error('Error updating order status:', error);

        this.isUpdatingStatus.set(false);

        // ERROR TOASTER
        this.toastService.error(
          error.error?.message ||
          'Unable to update order status. Please try again.'
        );

      }
    });
  }

  // ===============================
  // STATUS CSS CLASS
  // ===============================

  getStatusClass(status: string): string {

    return status.toLowerCase().replace(/\s+/g, '-');

  }

  // ===============================
  // PAGINATION
  // ===============================

  currentPage = signal(1);

  pageSize = 5;

  totalPages = computed(() =>
    Math.ceil(this.filteredOrders().length / this.pageSize)
  );

  paginatedOrders = computed(() => {

    const startIndex =
      (this.currentPage() - 1) * this.pageSize;

    return this.filteredOrders().slice(
      startIndex,
      startIndex + this.pageSize
    );

  });

  pageNumbers = computed(() =>
    Array.from(
      { length: this.totalPages() },
      (_, index) => index + 1
    )
  );

  startItem = computed(() => {

    const total = this.filteredOrders().length;

    if (total === 0) return 0;

    return (this.currentPage() - 1) * this.pageSize + 1;

  });

  endItem = computed(() =>
    Math.min(
      this.currentPage() * this.pageSize,
      this.filteredOrders().length
    )
  );

  goToPage(page: number): void {

    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }

  }

  previousPage(): void {

    if (this.currentPage() > 1) {
      this.currentPage.update(page => page - 1);
    }

  }

  nextPage(): void {

    if (this.currentPage() < this.totalPages()) {
      this.currentPage.update(page => page + 1);
    }

  }

  resetPagination(): void {

    this.currentPage.set(1);

  }

  // ===============================
  // BILL DETAILS
  // ===============================

  getTotalDiscount(order: Order): number {

    return order.items.reduce((total, item) => {

      const discount = Math.max(
        0,
        (item.oldPrice ?? item.price) - item.price
      );

      return total + discount * item.quantity;

    }, 0);

  }

  getOriginalTotal(order: Order): number {

    return order.subtotal + this.getTotalDiscount(order);

  }


  // ===============================
  // CUSTOMER GPS NAVIGATION
  // ===============================

  // getGoogleMapsUrl(order: Order): string | null {
  //   const customer = order.customer as Order['customer'] & {
  //     location?: {
  //       latitude?: number;
  //       longitude?: number;
  //     };
  //   };

  //   const latitude = Number(customer.location?.latitude);
  //   const longitude = Number(customer.location?.longitude);

  //   if (
  //     !Number.isFinite(latitude) ||
  //     !Number.isFinite(longitude) ||
  //     latitude < -90 ||
  //     latitude > 90 ||
  //     longitude < -180 ||
  //     longitude > 180
  //   ) {
  //     return null;
  //   }

  //   return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  // }


 
getGoogleMapsUrl(order: Order): string | null {
  const customer = order.customer as Order['customer'];

  const address = [
    customer.address,
    customer.city,
    customer.pincode,
    'Tamil Nadu',
    'India'
  ]
    .filter(value => value && String(value).trim())
    .join(', ');

  if (!address.trim()) {
    return null;
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

}
