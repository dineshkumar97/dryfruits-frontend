
import {
  Component,
  OnInit,
  signal,
  computed,
  inject,
  PLATFORM_ID
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';

import {
  ReportsService,
  AdminReportsResponse
} from '../../../core/services/reports';

import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';

// =====================================
// ADDITIONAL REPORT INTERFACES
// =====================================

interface CategorySale {
  category: string;
  quantitySold: number;
  revenue: number;
  products: number;
}

interface SlowMovingProduct {
  productId: string;
  name: string;
  category: string;
  weight: string;
  stock: number;
  quantitySold: number;
}

interface TopCustomer {
  uniqueUserId: string;
  name: string;
  mobile: string;
  totalOrders: number;
  totalSpent: number;
}

interface InventoryProduct {
  productId: string;
  name: string;
  category: string;
  weight: string;
  stock: number;
}

interface SalesAnalytics {
  categorySales: CategorySale[];
  totalCategoryRevenue: number;
}

interface ProductAnalytics {
  totalProductsSold: number;
  totalQuantitySold: number;
  topProducts: AdminReportsResponse['topProducts'];
  slowMovingProducts: SlowMovingProduct[];
}

interface CustomerAnalytics {
  totalCustomers: number;
  newCustomers: number;
  repeatCustomers: number;
  singleOrderCustomers: number;
  topCustomers: TopCustomer[];
}

interface InventoryAnalytics {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  totalStockUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStockThreshold: number;
  stockValuation: number;
  lowStockProducts: InventoryProduct[];
  outOfStockProducts: InventoryProduct[];
}

interface FinancialAnalytics {
  productSales: number;
  deliveryBaseCharges: number;
  deliveryDiscounts: number;
  deliveryCharges: number;
  handlingCharges: number;
  totalRevenue: number;
  totalOrders: number;
  totalPurchaseCost: number | null;
  estimatedProfit: number | null;
  profitMessage: string;
  grossProfitMargin: number | null;
}

type ReportsDashboardResponse = AdminReportsResponse & {
  salesAnalytics: SalesAnalytics;
  productAnalytics: ProductAnalytics;
  customerAnalytics: CustomerAnalytics;
  inventoryAnalytics: InventoryAnalytics;
  financialAnalytics: FinancialAnalytics;
};

// =====================================
// REPORTS COMPONENT
// =====================================

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, CountUp],
  templateUrl: './reports.html',
  styleUrl: './reports.scss'
})
export class Reports implements OnInit {

  private reportsService = inject(ReportsService);
  private toast = inject(Toast);
  private platformId = inject(PLATFORM_ID);

  // =====================================
  // EXPAND / COLLAPSE SECTIONS
  // =====================================

  expandedSections: Record<string, boolean> = {
    overview: true,
    dailySales: true,
    orderStatus: true,
    payment: true,
    topProducts: true,
    salesAnalytics: true,
    productAnalytics: true,
    customerAnalytics: true,
    inventoryAnalytics: true,
    financialAnalytics: true,
    profitSummary: true
  };

  toggleSection(section: string): void {
    this.expandedSections[section] =
      !this.expandedSections[section];
  }

  isSectionExpanded(section: string): boolean {
    return this.expandedSections[section] ?? true;
  }

  toggleAllSections(expand: boolean): void {
    Object.keys(this.expandedSections).forEach(key => {
      this.expandedSections[key] = expand;
    });
  }

  // =====================================
  // BASIC STATE
  // =====================================

  isLoading = signal(false);

  reports = signal<ReportsDashboardResponse | null>(null);

  fromDate = signal(this.getDateOffset(29));
  toDate = signal(this.getToday());

  // =====================================
  // QUICK FILTER SELECTION
  // =====================================

  selectedQuickFilter: string = 'last30Days';

  // =====================================
  // EXISTING REPORT SIGNALS
  // =====================================

  summary = computed(() => this.reports()?.summary);

  dailySales = computed(
    () => this.reports()?.dailySales ?? []
  );

  statusSummary = computed(
    () => this.reports()?.statusSummary ?? []
  );

  topProducts = computed(
    () => this.reports()?.topProducts ?? []
  );

  paymentSummary = computed(
    () => this.reports()?.paymentSummary ?? []
  );

  maxDailyRevenue = computed(() =>
    Math.max(
      ...this.dailySales().map(item => item.revenue),
      1
    )
  );

  // =====================================
  // 1. SALES ANALYTICS
  // =====================================

  salesAnalytics = computed(
    () => this.reports()?.salesAnalytics
  );

  categorySales = computed(
    () => this.salesAnalytics()?.categorySales ?? []
  );

  totalCategoryRevenue = computed(
    () => this.salesAnalytics()?.totalCategoryRevenue ?? 0
  );

  maxCategoryRevenue = computed(() =>
    Math.max(
      ...this.categorySales().map(item => item.revenue),
      1
    )
  );

  // =====================================
  // 2. PRODUCT ANALYTICS
  // =====================================

  productAnalytics = computed(
    () => this.reports()?.productAnalytics
  );

  totalProductsSold = computed(
    () => this.productAnalytics()?.totalProductsSold ?? 0
  );

  totalQuantitySold = computed(
    () => this.productAnalytics()?.totalQuantitySold ?? 0
  );

  slowMovingProducts = computed(
    () => this.productAnalytics()?.slowMovingProducts ?? []
  );

  // =====================================
  // 3. CUSTOMER ANALYTICS
  // =====================================

  customerAnalytics = computed(
    () => this.reports()?.customerAnalytics
  );

  newCustomers = computed(
    () => this.customerAnalytics()?.newCustomers ?? 0
  );

  repeatCustomers = computed(
    () => this.customerAnalytics()?.repeatCustomers ?? 0
  );

  singleOrderCustomers = computed(
    () => this.customerAnalytics()?.singleOrderCustomers ?? 0
  );

  topCustomers = computed(
    () => this.customerAnalytics()?.topCustomers ?? []
  );

  // =====================================
  // 4. INVENTORY ANALYTICS
  // =====================================

  inventoryAnalytics = computed(
    () => this.reports()?.inventoryAnalytics
  );

  lowStockProducts = computed(
    () => this.inventoryAnalytics()?.lowStockProducts ?? []
  );

  outOfStockProducts = computed(() => {

    const weightOrder: Record<string, number> = {
      '100g': 1,
      '200g': 2,
      '400g': 3,
      '500g': 4,
      '1kg': 5
    };

    return [
      ...(this.inventoryAnalytics()?.outOfStockProducts ?? [])
    ].sort((a, b) => {

      const nameCompare = a.name.localeCompare(b.name);

      if (nameCompare !== 0) {
        return nameCompare;
      }

      return (weightOrder[a.weight] ?? 999) -
        (weightOrder[b.weight] ?? 999);
    });
  });

  totalStockUnits = computed(
    () => this.inventoryAnalytics()?.totalStockUnits ?? 0
  );

  stockValuation = computed(
    () => this.inventoryAnalytics()?.stockValuation ?? 0
  );

  // =====================================
  // 5. FINANCIAL ANALYTICS
  // =====================================

  financialAnalytics = computed(
    () => this.reports()?.financialAnalytics
  );

  // =====================================
  // INITIALIZATION
  // =====================================

  ngOnInit(): void {

    if (isPlatformBrowser(this.platformId)) {
      this.loadReports();
    }

  }

  // =====================================
  // DATE HELPERS
  // =====================================

  private getToday(): string {
    return this.formatDate(new Date());
  }

  private getDateOffset(days: number): string {

    const date = new Date();

    date.setDate(date.getDate() - days);

    return this.formatDate(date);
  }

  private formatDate(date: Date): string {

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1)
      .padStart(2, '0');

    const day = String(date.getDate())
      .padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // =====================================
  // MANUAL DATE CHANGE
  // =====================================

  onFromDateChange(event: Event): void {

    const value = (event.target as HTMLInputElement).value;

    this.fromDate.set(value);

    // Clear quick-filter selection for manual date changes
    this.selectedQuickFilter = '';

  }

  onToDateChange(event: Event): void {

    const value = (event.target as HTMLInputElement).value;

    this.toDate.set(value);

    // Clear quick-filter selection for manual date changes
    this.selectedQuickFilter = '';

  }

  // =====================================
  // LOAD REPORTS
  // =====================================

  loadReports(): void {

    if (this.isLoading()) {
      return;
    }

    const from = this.fromDate();
    const to = this.toDate();

    if (!from || !to || from > to) {

      this.toast.warning(
        'Please select a valid date range.'
      );

      return;
    }

    this.isLoading.set(true);

    this.reportsService.getReports(from, to).subscribe({

      next: response => {

        this.reports.set(
          response as ReportsDashboardResponse
        );

        this.isLoading.set(false);

      },

      error: error => {

        console.error('Reports loading error:', error);

        this.isLoading.set(false);

        this.toast.error(
          error.error?.message || 'Unable to load reports.'
        );

      }

    });

  }

  // =====================================
  // QUICK DATE FILTERS
  // =====================================

  applyQuickFilter(
    filter: 'today' | 'last7Days' | 'last30Days' | 'thisMonth'
  ): void {

    const today = new Date();

    const from = new Date(today);
    const to = new Date(today);

    switch (filter) {

      case 'today':
        break;

      case 'last7Days':
        from.setDate(today.getDate() - 6);
        break;

      case 'last30Days':
        from.setDate(today.getDate() - 29);
        break;

      case 'thisMonth':
        from.setDate(1);
        break;

    }

    // Update selected button
    this.selectedQuickFilter = filter;

    // Update date inputs
    this.fromDate.set(this.formatDate(from));
    this.toDate.set(this.formatDate(to));

    // Load reports for selected period
    this.loadReports();

  }

  // =====================================
  // EXISTING REPORT HELPERS
  // =====================================

  getStatusLabel(status: string): string {

    return status.replace(
      /([a-z])([A-Z])/g,
      '$1 $2'
    );

  }

  getStatusPercentage(count: number): number {

    const total = this.statusSummary().reduce(
      (sum, item) => sum + item.count,
      0
    );

    return total ? (count / total) * 100 : 0;

  }

  getPaymentPercentage(orders: number): number {

    const total = this.paymentSummary().reduce(
      (sum, item) => sum + item.orders,
      0
    );

    return total ? (orders / total) * 100 : 0;

  }

  getDailyBarHeight(revenue: number): number {

    return Math.max(
      (revenue / this.maxDailyRevenue()) * 100,
      revenue > 0 ? 4 : 0
    );

  }

  // =====================================
  // SALES ANALYTICS HELPERS
  // =====================================

  getCategoryPercentage(revenue: number): number {

    return Math.min(
      (revenue / this.maxCategoryRevenue()) * 100,
      100
    );

  }

  // =====================================
  // CUSTOMER ANALYTICS HELPERS
  // =====================================

  getCustomerPercentage(count: number): number {

    const total =
      this.customerAnalytics()?.totalCustomers ?? 0;

    return total ? (count / total) * 100 : 0;

  }

  // =====================================
  // INVENTORY HELPERS
  // =====================================

  getStockStatus(stock: number): string {

    const threshold =
      this.inventoryAnalytics()?.lowStockThreshold ?? 5;

    if (stock === 0) {
      return 'Out of Stock';
    }

    if (stock <= threshold) {
      return 'Low Stock';
    }

    return 'In Stock';

  }

  // =====================================
  // TRACK BY HELPERS
  // =====================================

  trackByDate(
    index: number,
    item: { _id: string }
  ): string {
    return item._id;
  }

  trackByStatus(
    index: number,
    item: { _id: string }
  ): string {
    return item._id;
  }

  trackByProduct(
    index: number,
    item: { productId: string }
  ): string {
    return `${item.productId}-${index}`;
  }

  trackByCategory(
    index: number,
    item: CategorySale
  ): string {
    return item.category;
  }

  trackByCustomer(
    index: number,
    item: TopCustomer
  ): string {
    return item.uniqueUserId || item.mobile;
  }

  // =====================================
  // REMAINING STOCK
  // =====================================

  totalRemainingPacks = computed(() =>
    (this.reports()?.inventoryAnalytics as any)
      ?.totalStockUnits ?? 0
  );

}
