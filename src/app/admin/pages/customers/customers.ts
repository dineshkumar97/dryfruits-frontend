
import {
  Component,
  Inject,
  PLATFORM_ID,
  signal,
  computed
} from '@angular/core';

import {
  DatePipe,
  CurrencyPipe,
  isPlatformBrowser
} from '@angular/common';

import { FormsModule } from '@angular/forms';

import {
  OrderService,
  RegisteredCustomersApiResponse
} from '../../../core/services/order';

type CustomerStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

type OrderStatusKey =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'outForDelivery'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

interface StatusAmount {
  orders: number;
  amount: number;
}

type CustomerStatusSummary = Record<OrderStatusKey, StatusAmount>;

interface CustomerRecord {
  _id: string;
  uniqueUserId: string;
  name: string;
  mobile: string;
  email: string;
  status: string;
  createdAt: string;
  deliveryPersonName: string;
  deliveryPhone: string;
  deliveryPersonEmail: string;
  address: string;
  city: string;
  pincode: string;
  totalOrders: number;
  totalAmount: number;
  statusSummary: CustomerStatusSummary;
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [FormsModule, DatePipe, CurrencyPipe],
  templateUrl: './customers.html',
  styleUrl: './customers.scss'
})
export class Customers {

  customers = signal<CustomerRecord[]>([]);

  searchTerm = signal('');
  statusFilter = signal<CustomerStatusFilter>('ALL');

  selectedCustomer = signal<CustomerRecord | null>(null);

  // Delete customer state
  customerToDelete = signal<CustomerRecord | null>(null);
  isDeleting = signal(false);
  deleteSuccessMessage = signal('');

  isLoading = signal(false);
  errorMessage = signal('');

  currentPage = signal(1);
  readonly pageSize = 5;

  private readonly isBrowser: boolean;

  readonly orderStatusItems: {
    key: OrderStatusKey;
    label: string;
  }[] = [
    { key: 'pending', label: 'Pending' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'processing', label: 'Processing' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'outForDelivery', label: 'Out for Delivery' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'rejected', label: 'Rejected' }
  ];

  totalCustomers = computed(() => this.customers().length);

  totalCustomerOrders = computed(() =>
    this.customers().reduce(
      (total, customer) => total + customer.totalOrders,
      0
    )
  );

  totalCustomerAmount = computed(() =>
    this.customers().reduce(
      (total, customer) => total + customer.totalAmount,
      0
    )
  );

  filteredCustomers = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();

    return this.customers().filter(customer => {
      const matchesSearch =
        !search ||
        customer.name.toLowerCase().includes(search) ||
        customer.mobile.includes(search) ||
        customer.email.toLowerCase().includes(search) ||
        customer.uniqueUserId.toLowerCase().includes(search);

      const matchesStatus =
        status === 'ALL' ||
        customer.status.toUpperCase() === status;

      return matchesSearch && matchesStatus;
    });
  });

  totalPages = computed(() =>
    Math.ceil(this.filteredCustomers().length / this.pageSize)
  );

  pageNumbers = computed(() =>
    Array.from(
      { length: this.totalPages() },
      (_, index) => index + 1
    )
  );

  paginatedCustomers = computed(() => {
    const startIndex = (this.currentPage() - 1) * this.pageSize;

    return this.filteredCustomers().slice(
      startIndex,
      startIndex + this.pageSize
    );
  });

  startItem = computed(() =>
    this.filteredCustomers().length === 0
      ? 0
      : (this.currentPage() - 1) * this.pageSize + 1
  );

  endItem = computed(() =>
    Math.min(
      this.currentPage() * this.pageSize,
      this.filteredCustomers().length
    )
  );

  constructor(
    private orderService: OrderService,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      this.loadCustomers();
    }
  }

  private getEmptyStatusSummary(): CustomerStatusSummary {
    return {
      pending: { orders: 0, amount: 0 },
      confirmed: { orders: 0, amount: 0 },
      processing: { orders: 0, amount: 0 },
      shipped: { orders: 0, amount: 0 },
      outForDelivery: { orders: 0, amount: 0 },
      delivered: { orders: 0, amount: 0 },
      cancelled: { orders: 0, amount: 0 },
      rejected: { orders: 0, amount: 0 }
    };
  }

  loadCustomers(): void {
    if (!this.isBrowser) return;

    this.isLoading.set(true);
    this.errorMessage.set('');
    this.currentPage.set(1);

    this.orderService.getRegisteredCustomers().subscribe({
      next: (response: RegisteredCustomersApiResponse) => {

        const customerRecords: CustomerRecord[] =
          (response.customers || []).map(customer => {

            const apiCustomer = customer as any;

            const emptySummary = this.getEmptyStatusSummary();
            const apiSummary = apiCustomer.statusSummary || {};

            const statusSummary: CustomerStatusSummary = {
              pending: {
                ...emptySummary.pending,
                ...(apiSummary.pending || {})
              },
              confirmed: {
                ...emptySummary.confirmed,
                ...(apiSummary.confirmed || {})
              },
              processing: {
                ...emptySummary.processing,
                ...(apiSummary.processing || {})
              },
              shipped: {
                ...emptySummary.shipped,
                ...(apiSummary.shipped || {})
              },
              outForDelivery: {
                ...emptySummary.outForDelivery,
                ...(apiSummary.outForDelivery || {})
              },
              delivered: {
                ...emptySummary.delivered,
                ...(apiSummary.delivered || {})
              },
              cancelled: {
                ...emptySummary.cancelled,
                ...(apiSummary.cancelled || {})
              },
              rejected: {
                ...emptySummary.rejected,
                ...(apiSummary.rejected || {})
              }
            };

            return {
              _id: customer._id,
              uniqueUserId: customer.uniqueUserId || '',
              name: customer.name || '',
              mobile: customer.mobile || customer.phone || '',
              email: customer.email || '',
              status: customer.status || 'ACTIVE',
              createdAt: customer.createdAt,

              deliveryPersonName:
                customer.deliveryPersonName || '',

              deliveryPhone:
                customer.deliveryPhone || '',

              deliveryPersonEmail:
                customer.deliveryPersonEmail || '',

              address: customer.address || '',
              city: customer.city || '',
              pincode: customer.pincode || '',

              totalOrders: Number(apiCustomer.totalOrders || 0),
              totalAmount: Number(apiCustomer.totalAmount || 0),

              statusSummary
            };
          });

        this.customers.set(customerRecords);
        this.isLoading.set(false);
      },

      error: (error) => {
        console.error(
          'Error loading registered customers:',
          error
        );

        this.errorMessage.set(
          error.error?.message ||
          'Unable to load registered customers.'
        );

        this.isLoading.set(false);
      }
    });
  }

  // Open delete confirmation popup
  openDeleteConfirmation(customer: CustomerRecord): void {
    if (this.isDeleting()) return;

    this.errorMessage.set('');
    this.deleteSuccessMessage.set('');
    this.customerToDelete.set(customer);
  }

  // Close delete confirmation popup
  closeDeleteConfirmation(): void {
    if (this.isDeleting()) return;

    this.customerToDelete.set(null);
  }

  // Confirm and delete customer
  confirmDeleteCustomer(): void {
    const customer = this.customerToDelete();

    if (!customer || this.isDeleting()) return;

    this.isDeleting.set(true);
    this.errorMessage.set('');
    this.deleteSuccessMessage.set('');

    this.orderService.deleteCustomer(customer._id).subscribe({

      next: (response) => {
        this.customerToDelete.set(null);
        this.isDeleting.set(false);

        if (this.selectedCustomer()?._id === customer._id) {
          this.selectedCustomer.set(null);
        }

        this.deleteSuccessMessage.set(
          response.message || 'Customer deleted successfully.'
        );

        // Refresh customer list and summary totals
        this.loadCustomers();
      },

      error: (error) => {
        console.error('Delete customer error:', error);

        this.isDeleting.set(false);

        this.errorMessage.set(
          error.error?.message ||
          'Unable to delete customer. Please try again.'
        );
      }

    });
  }

  onSearchChange(): void {
    this.currentPage.set(1);
  }

  onStatusChange(status: CustomerStatusFilter): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages()) return;

    this.currentPage.set(page);
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  viewCustomer(customer: CustomerRecord): void {
    this.selectedCustomer.set(customer);
  }

  closeDetails(): void {
    this.selectedCustomer.set(null);
  }
}
