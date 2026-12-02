
import {
  Component,
  Inject,
  PLATFORM_ID,
  signal,
  computed
} from '@angular/core';

import {
  DatePipe,
  isPlatformBrowser
} from '@angular/common';

import { FormsModule } from '@angular/forms';

import {
  OrderService,
  RegisteredCustomersApiResponse
} from '../../../core/services/order';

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
}

type CustomerStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './customers.html',
  styleUrl: './customers.scss'
})
export class Customers {

  customers = signal<CustomerRecord[]>([]);
  searchTerm = signal('');
  statusFilter = signal<CustomerStatusFilter>('ALL');

  selectedCustomer = signal<CustomerRecord | null>(null);

  isLoading = signal(false);
  errorMessage = signal('');

  currentPage = signal(1);
  readonly pageSize = 10;

  private readonly isBrowser: boolean;

  totalCustomers = computed(() => this.customers().length);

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
    Array.from({ length: this.totalPages() }, (_, index) => index + 1)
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

  loadCustomers(): void {
    if (!this.isBrowser) return;

    this.isLoading.set(true);
    this.errorMessage.set('');
    this.currentPage.set(1);

    this.orderService.getRegisteredCustomers().subscribe({
      next: (response: RegisteredCustomersApiResponse) => {
        const customerRecords: CustomerRecord[] =
          (response.customers || []).map(customer => ({
            _id: customer._id,
            uniqueUserId: customer.uniqueUserId || '',
            name: customer.name || '',
            mobile: customer.mobile || customer.phone || '',
            email: customer.email || '',
            status: customer.status || 'ACTIVE',
            createdAt: customer.createdAt,
            deliveryPersonName: customer.deliveryPersonName || '',
            deliveryPhone: customer.deliveryPhone || '',
            deliveryPersonEmail: customer.deliveryPersonEmail || '',
            address: customer.address || '',
            city: customer.city || '',
            pincode: customer.pincode || '',
            totalOrders: Number(customer.totalOrders || 0)
          }));

        this.customers.set(customerRecords);
        this.isLoading.set(false);
      },

      error: (error) => {
        console.error('Error loading registered customers:', error);

        this.errorMessage.set(
          error.error?.message ||
          'Unable to load registered customers.'
        );

        this.isLoading.set(false);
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
