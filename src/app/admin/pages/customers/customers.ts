
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DatePipe,
  DecimalPipe,
  isPlatformBrowser
} from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

import {
  OrderService,
  Order,
  RegisteredCustomer
} from '../../../core/services/order';

interface CustomerRecord {
  _id: string;
  uniqueUserId: string;
  name: string;
  mobile: string;
  email: string;
  status: string;
  createdAt: string;

  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;

  orders: Order[];
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  providers: [DecimalPipe],
  templateUrl: './customers.html',
  styleUrl: './customers.scss'
})
export class Customers {

  customers: CustomerRecord[] = [];

  searchTerm = '';
  selectedCustomer: CustomerRecord | null = null;

  isLoading = true;
  errorMessage = '';

  // Pagination
  currentPage = 1;
  readonly pageSize = 10;

  private readonly isBrowser: boolean;

  constructor(
    private orderService: OrderService,
    @Inject(PLATFORM_ID) platformId: object
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      this.loadCustomers();
    }

  }

  // LOAD REGISTERED CUSTOMERS ONLY
  loadCustomers(): void {

    if (!this.isBrowser) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.currentPage = 1;

    this.orderService.getRegisteredCustomers().subscribe({

      next: (registeredCustomers: RegisteredCustomer[]) => {

        // Registered customers only
        this.customers = registeredCustomers.map(customer => {

          return {

            _id: customer._id,
            uniqueUserId: customer.uniqueUserId || '',
            name: customer.name || '',
            mobile: customer.phone || '',
            email: customer.email || '',
            status: customer.status || 'ACTIVE',
            createdAt: customer.createdAt,

            // Order information will be loaded separately
            // when customer details are opened
            totalOrders: 0,
            totalSpent: 0,
            lastOrderDate: '',
            orders: []

          };

        });

        this.isLoading = false;

      },

      error: (error) => {

        console.error('Error loading registered customers:', error);

        this.errorMessage =
          error.error?.message ||
          'Unable to load registered customers.';

        this.isLoading = false;

      }

    });

  }

  // SEARCH CUSTOMERS
  get filteredCustomers(): CustomerRecord[] {

    const search = this.searchTerm.trim().toLowerCase();

    return this.customers.filter(customer =>

      (customer.name || '').toLowerCase().includes(search) ||

      (customer.mobile || '').includes(search) ||

      (customer.email || '').toLowerCase().includes(search) ||

      (customer.uniqueUserId || '').toLowerCase().includes(search)

    );

  }

  // RESET PAGINATION WHEN SEARCH CHANGES
  onSearchChange(): void {
    this.currentPage = 1;
  }

  // TOTAL PAGES
  get totalPages(): number {

    return Math.ceil(
      this.filteredCustomers.length / this.pageSize
    );

  }

  // PAGE NUMBERS
  get pageNumbers(): number[] {

    return Array.from(
      { length: this.totalPages },
      (_, index) => index + 1
    );

  }

  // CUSTOMERS DISPLAYED ON CURRENT PAGE
  get paginatedCustomers(): CustomerRecord[] {

    const startIndex =
      (this.currentPage - 1) * this.pageSize;

    return this.filteredCustomers.slice(
      startIndex,
      startIndex + this.pageSize
    );

  }

  // FIRST CUSTOMER NUMBER
  get startItem(): number {

    return this.filteredCustomers.length === 0
      ? 0
      : (this.currentPage - 1) * this.pageSize + 1;

  }

  // LAST CUSTOMER NUMBER
  get endItem(): number {

    return Math.min(
      this.currentPage * this.pageSize,
      this.filteredCustomers.length
    );

  }

  // NAVIGATE TO PAGE
  goToPage(page: number): void {

    if (page < 1 || page > this.totalPages) {
      return;
    }

    this.currentPage = page;

  }

  // PREVIOUS PAGE
  previousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  // NEXT PAGE
  nextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  // SUMMARY
  get totalCustomers(): number {
    return this.customers.length;
  }

  get totalOrders(): number {

    return this.customers.reduce(
      (total, customer) => total + customer.totalOrders,
      0
    );

  }

  get totalRevenue(): number {

    return this.customers.reduce(
      (total, customer) => total + customer.totalSpent,
      0
    );

  }

  // CUSTOMER DETAILS POPUP
  viewCustomer(customer: CustomerRecord): void {
    this.selectedCustomer = customer;
  }

  closeDetails(): void {
    this.selectedCustomer = null;
  }

  // ORDER AMOUNT
  getOrderAmount(order: Order): number {

    return typeof order.totalAmount === 'number'
      ? order.totalAmount
      : order.subtotal;

  }

  // STATUS CLASS
  getStatusClass(status: string): string {

    return status.toLowerCase().replace(/\s+/g, '-');

  }

}
