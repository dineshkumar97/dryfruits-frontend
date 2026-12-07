
import { Component, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

import {
  OrderService,
  Order,
  StockSummary
} from '../../../core/services/order';

import {
  ProductService,
  Product
} from '../../../core/services/product';
import { CountUp } from '../../../shared/directives/count-up';

interface RecentOrder {
  orderId: string;
  customer: string;
  date: string;
  amount: number;
  status: string;
}

interface CategorySales {
  category: string;
  quantity: number;
  revenue: number;
  deliveryCharges: number;
  handlingCharges: number;
  deliveryDiscount: number;
  customerPayable: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CountUp],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard {

  private readonly isBrowser: boolean;
  private readonly productStorageKey = 'rata-sree-admin-products';

  private allOrders: Order[] = [];
  private adminProducts: Product[] = [];
  outOfStockItems: StockSummary[] = [];
  lowStockItems: StockSummary[] = [];
  inStockItems: StockSummary[] = [];
  businessOverviewExpanded = true;
  categorySalesExpanded = true;
  stockSummaryExpanded = true;
  recentOrdersExpanded = true;

  toggleBusinessOverview(): void {
    this.businessOverviewExpanded = !this.businessOverviewExpanded;
  }

  toggleCategorySales(): void {
    this.categorySalesExpanded = !this.categorySalesExpanded;
  }

  toggleStockSummary(): void {
    this.stockSummaryExpanded = !this.stockSummaryExpanded;
  }

  toggleRecentOrders(): void {
    this.recentOrdersExpanded = !this.recentOrdersExpanded;
  }

  stats = [
    {
      title: 'Total Order Value',
      value: 0,
      prefix: '₹',
      icon: '₹',
      description: 'Including delivery and handling charges'
    },
    {
      title: "Today's Order Value",
      value: 0,
      prefix: '₹',
      icon: '₹',
      description: 'Including delivery and handling charges'
    },
    {
      title: 'Total Orders Received',
      value: 0,
      prefix: '',
      icon: '▤',
      description: 'All orders received'
    },
    {
      title: 'Total Packs Sold',
      value: 0,
      prefix: '',
      icon: '▣',
      description: 'Packs sold excluding cancelled orders'
    },
    {
      title: 'Total Products',
      value: 0,
      prefix: '',
      icon: '▣',
      description: 'Products in catalogue'
    },
    {
      title: 'Total Customers',
      value: 0,
      prefix: '',
      icon: '♙',
      description: 'Unique customers'
    },
    {
      title: 'Total Categories',
      value: 0,
      prefix: '',
      icon: '▦',
      description: 'Categories in catalogue'
    }
  ];

  recentOrders: RecentOrder[] = [];
  categorySales: CategorySales[] = [];
  stockSummary: StockSummary[] = [];

  totalCategoryQuantity = 0;
  totalCategoryRevenue = 0;

  dashboardLoading = false;
  productsLoading = false;
  stockLoading = false;

  errorMessage = '';
  productError = '';
  stockError = '';

  constructor(
    private orderService: OrderService,
    private productService: ProductService,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    if (this.isBrowser) {
      this.loadDashboardData();
      this.loadAdminProducts();
      this.loadStockSummary();
    }
  }

  // CHECK WHETHER AN ORDER WAS PLACED TODAY
  private isToday(dateValue: string): boolean {
    const orderDate = new Date(dateValue);
    const today = new Date();

    return (
      orderDate.getFullYear() === today.getFullYear() &&
      orderDate.getMonth() === today.getMonth() &&
      orderDate.getDate() === today.getDate()
    );
  }

  // FORMAT DATE
  private formatDate(dateValue: string): string {
    return new Date(dateValue).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  // CHECK CANCELLED ORDER
  private isCancelled(order: Order): boolean {
    return order.status?.toLowerCase() === 'cancelled';
  }

  // GET FINAL ORDER AMOUNT INCLUDING DELIVERY/HANDLING
  private getOrderTotal(order: Order): number {
    if (
      order.totalAmount !== undefined &&
      order.totalAmount !== null
    ) {
      return Number(order.totalAmount) || 0;
    }

    return (
      Number(order.subtotal || 0) +
      Number(order.deliveryCharge || 0) +
      Number(order.handlingCharge || 0) -
      Number(order.deliveryDiscount || 0)
    );
  }

  // GET TOTAL PRODUCTS FROM LOCAL STORAGE
  private getTotalProducts(): number {
    try {
      const savedProducts = localStorage.getItem(
        this.productStorageKey
      );

      const products = savedProducts
        ? JSON.parse(savedProducts)
        : [];

      return Array.isArray(products) ? products.length : 0;

    } catch (error) {
      console.error('Unable to load products:', error);
      return 0;
    }
  }

  // LOAD DASHBOARD ORDERS
  loadDashboardData(): void {
    this.dashboardLoading = true;
    this.errorMessage = '';

    this.orderService.getAdminOrders().subscribe({
      next: (orders: Order[]) => {
        this.allOrders = orders || [];

        this.updateDashboardStats();
        this.updateRecentOrders();
        this.updateCategorySales();

        this.dashboardLoading = false;
      },
      error: (error) => {
        console.error('Unable to load dashboard orders:', error);

        this.errorMessage =
          error.error?.message ||
          'Unable to load dashboard data.';

        this.dashboardLoading = false;
      }
    });
  }

  // LOAD ADMIN PRODUCTS
  loadAdminProducts(): void {
    this.productsLoading = true;
    this.productError = '';

    this.productService.getAdminProducts().subscribe({
      next: (products: Product[]) => {
        this.adminProducts = products || [];

        this.productsLoading = false;

        this.updateDashboardStats();
        this.updateCategorySales();

        // Re-sort stock after product data is available
        if (this.stockSummary.length > 0) {
          this.sortStockSummary();
        }
      },
      error: (error) => {
        console.error('Unable to load admin products:', error);

        this.productError =
          error.error?.message ||
          'Unable to load products.';

        this.productsLoading = false;
      }
    });
  }

  // GET UNIQUE PRODUCT CATEGORIES
  private getTotalCategories(): number {
    return new Set(
      this.adminProducts
        .map(product => product.category?.trim().toLowerCase())
        .filter((category): category is string => !!category)
    ).size;
  }

  // UPDATE DASHBOARD STATISTICS
  private updateDashboardStats(): void {
    const validOrders = this.allOrders.filter(
      order => !this.isCancelled(order)
    );

    const totalSales = validOrders.reduce(
      (total, order) => total + this.getOrderTotal(order),
      0
    );

    const todayOrders = validOrders.filter(
      order => this.isToday(order.createdAt)
    );

    const todaySales = todayOrders.reduce(
      (total, order) => total + this.getOrderTotal(order),
      0
    );

    // TOTAL PACKS SOLD
    const totalQuantity = validOrders.reduce(
      (total, order) => {
        const orderQuantity = order.items.reduce(
          (itemTotal, item) =>
            itemTotal + Number(item.quantity || 0),
          0
        );

        return total + orderQuantity;
      },
      0
    );

    // UNIQUE CUSTOMERS
    const totalCustomers = new Set(
      this.allOrders
        .map(order => order.customer?.mobile)
        .filter(Boolean)
    ).size;

    const totalCategories = this.getTotalCategories();

    this.stats = [
      {
        title: 'Total Order Value',
        value: totalSales,
        prefix: '₹',
        icon: '₹',
        description: 'Including delivery and handling charges'
      },
      {
        title: "Today's Order Value",
        value: todaySales,
        prefix: '₹',
        icon: '₹',
        description: 'Including delivery and handling charges'
      },
      {
        title: 'Total Orders Received',
        value: this.allOrders.length,
        prefix: '',
        icon: '▤',
        description: 'All orders received'
      },
      {
        title: 'Total Packs Sold',
        value: totalQuantity,
        prefix: '',
        icon: '▣',
        description: 'Packs sold excluding cancelled orders'
      },
      {
        title: 'Total Products',
        value: this.adminProducts.length,
        prefix: '',
        icon: '▣',
        description: 'Products in catalogue'
      },
      {
        title: 'Total Customers',
        value: totalCustomers,
        prefix: '',
        icon: '♙',
        description: 'Unique customers'
      },
      {
        title: 'Total Categories',
        value: totalCategories,
        prefix: '',
        icon: '▦',
        description: 'Categories in catalogue'
      }
    ];
  }

  // UPDATE RECENT ORDERS
  private updateRecentOrders(): void {
    this.recentOrders = [...this.allOrders]
      .sort((a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
      )
      .slice(0, 5)
      .map((order: Order) => ({
        orderId: order.orderId,
        customer: order.customer.name,
        date: this.formatDate(order.createdAt),
        amount: this.getOrderTotal(order),
        status: order.status
      }));
  }

  // CREATE PRODUCT CATEGORY MAP
  private getProductCategoryMap(): Map<string, string> {
    const productCategoryMap = new Map<string, string>();

    for (const product of this.adminProducts) {
      if (!product.category) {
        continue;
      }

      const category = product.category.trim();

      if (product.mongoId) {
        productCategoryMap.set(product.mongoId, category);
      }

      if (product.id !== undefined && product.id !== null) {
        productCategoryMap.set(String(product.id), category);
      }
    }

    return productCategoryMap;
  }

  // UPDATE CATEGORY SALES
  private updateCategorySales(): void {
    const categoryMap = new Map<string, CategorySales>();

    const productCategoryMap = this.getProductCategoryMap();

    const productNameCategoryMap = new Map<string, string>();

    for (const product of this.adminProducts) {
      if (product.name && product.category) {
        productNameCategoryMap.set(
          product.name.trim().toLowerCase(),
          product.category.trim()
        );
      }
    }

    const validOrders = this.allOrders.filter(
      order => !this.isCancelled(order)
    );

    for (const order of validOrders) {
      const items = order.items || [];

      const orderSubtotal = Number(order.subtotal || 0);

      const deliveryCharges = Number(order.deliveryCharge || 0);
      const handlingCharges = Number(order.handlingCharge || 0);
      const deliveryDiscount = Number(order.deliveryDiscount || 0);

      for (const item of items) {
        const categoryFromOrder = item.category?.trim();

        const category =
          (!categoryFromOrder ||
            categoryFromOrder.toLowerCase() === 'uncategorized')
            ? (
              productCategoryMap.get(String(item.productId)) ||
              productNameCategoryMap.get(
                item.name?.trim().toLowerCase()
              ) ||
              'Uncategorized'
            )
            : categoryFromOrder;

        const categoryKey = category.toLowerCase();

        const quantity = Number(item.quantity || 0);
        const itemRevenue = Number(item.price || 0) * quantity;

        const allocationRatio =
          orderSubtotal > 0
            ? itemRevenue / orderSubtotal
            : 0;

        const allocatedDelivery =
          deliveryCharges * allocationRatio;

        const allocatedHandling =
          handlingCharges * allocationRatio;

        const allocatedDiscount =
          deliveryDiscount * allocationRatio;

        const allocatedPayable =
          this.getOrderTotal(order) * allocationRatio;

        const existing = categoryMap.get(categoryKey);

        if (existing) {
          existing.quantity += quantity;
          existing.revenue += itemRevenue;
          existing.deliveryCharges += allocatedDelivery;
          existing.handlingCharges += allocatedHandling;
          existing.deliveryDiscount += allocatedDiscount;
          existing.customerPayable += allocatedPayable;
        } else {
          categoryMap.set(categoryKey, {
            category,
            quantity,
            revenue: itemRevenue,
            deliveryCharges: allocatedDelivery,
            handlingCharges: allocatedHandling,
            deliveryDiscount: allocatedDiscount,
            customerPayable: allocatedPayable
          });
        }
      }
    }

    this.categorySales = Array.from(categoryMap.values())
      .sort((a, b) => b.revenue - a.revenue);

    this.totalCategoryQuantity = this.categorySales.reduce(
      (total, item) => total + item.quantity,
      0
    );

    this.totalCategoryRevenue = this.categorySales.reduce(
      (total, item) => total + item.revenue,
      0
    );
  }

  // LOAD STOCK SUMMARY
  loadStockSummary(): void {
    this.stockLoading = true;
    this.stockError = '';

    this.orderService.getAdminStockSummary().subscribe({
      next: (summary: StockSummary[]) => {
        this.stockSummary = [...(summary || [])];

        this.sortStockSummary();

        this.stockLoading = false;

        this.updateDashboardStats();
        this.updateCategorySales();
      },
      error: (error) => {
        console.error('Unable to load stock summary:', error);

        this.stockError =
          error.error?.message ||
          'Unable to load stock summary.';

        this.stockLoading = false;
      }
    });
  }

  // SORT STOCK SUMMARY
  private sortStockSummary(): void {
    this.updateStockSections();
    this.stockSummary = [...this.stockSummary].sort((a, b) => {

      // 1. STOCK STATUS PRIORITY
      const availableA = Number(a.available ?? 0);
      const availableB = Number(b.available ?? 0);

      const getStatusPriority = (available: number): number => {
        if (available <= 0) {
          return 0; // Out of Stock
        }

        if (available <= 5) {
          return 1; // Low Stock
        }

        return 2; // In Stock
      };

      const statusCompare =
        getStatusPriority(availableA) -
        getStatusPriority(availableB);

      if (statusCompare !== 0) {
        return statusCompare;
      }

      // 2. PRODUCT NAME
      const productCompare = String(a.productName || '').localeCompare(
        String(b.productName || ''),
        undefined,
        { sensitivity: 'base' }
      );

      if (productCompare !== 0) {
        return productCompare;
      }

      // 3. PACK WEIGHT
      return (
        this.getWeightInGrams(String(a.weight || '')) -
        this.getWeightInGrams(String(b.weight || ''))
      );
    });
  }

  // CONVERT WEIGHT TO GRAMS
  private getWeightInGrams(weight: string): number {
    const value = String(weight || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');

    const match = value.match(/^(\d+(?:\.\d+)?)(kg|g)$/);

    if (!match) {
      return Number.MAX_SAFE_INTEGER;
    }

    const amount = Number(match[1]);

    return match[2] === 'kg'
      ? amount * 1000
      : amount;
  }

  // REFRESH DASHBOARD
  refreshDashboard(): void {
    if (!this.isBrowser) {
      return;
    }

    this.loadDashboardData();
    this.loadAdminProducts();
    this.loadStockSummary();
  }

  // TRACK STOCK ROW
  trackStock(index: number, item: StockSummary): string {
    return `${item.productName}-${item.weight}-${index}`;
  }

  // TRACK ORDER ROW
  trackOrder(index: number, order: RecentOrder): string {
    return `${order.orderId}-${index}`;
  }

  // TRACK CATEGORY ROW
  trackCategory(index: number, item: CategorySales): string {
    return `${item.category}-${index}`;
  }

  // SEPARATE STOCK INTO THREE SECTIONS
  private updateStockSections(): void {
    this.outOfStockItems = this.stockSummary.filter(
      item => Number(item.available ?? 0) <= 0
    );

    this.lowStockItems = this.stockSummary.filter(
      item => {
        const available = Number(item.available ?? 0);
        return available > 0 && available <= 5;
      }
    );

    this.inStockItems = this.stockSummary.filter(
      item => Number(item.available ?? 0) > 5
    );
  }


// INVENTORY SUBSECTIONS
outOfStockExpanded = true;
lowStockExpanded = true;
inStockExpanded = true;

// INVENTORY SECTION TOGGLES
toggleOutOfStock(): void {
  this.outOfStockExpanded = !this.outOfStockExpanded;
}

toggleLowStock(): void {
  this.lowStockExpanded = !this.lowStockExpanded;
}

toggleInStock(): void {
  this.inStockExpanded = !this.inStockExpanded;
}

}
