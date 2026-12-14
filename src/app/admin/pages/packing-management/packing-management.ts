
/* =========================================
   RATASREE - PACKING MANAGEMENT
   SINGLE API INTEGRATION
========================================= */

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  ProductService,
  Product,
  PackagingBatch,
  PackagedInventory,
  BulkStockItem
} from '../../../core/services/product';

import { Toast } from '../../../core/services/toast';

type ReportPeriod =
  | 'TODAY'
  | 'YESTERDAY'
  | '7DAYS'
  | '30DAYS'
  | 'MONTH'
  | 'CUSTOM';

@Component({
  selector: 'app-packing-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './packing-management.html',
  styleUrl: './packing-management.scss'
})
export class PackingManagement implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  // =========================================
  // DATA
  // =========================================

  products: Product[] = [];
  productPackings: Product[] = [];

  rawStocks: BulkStockItem[] = [];
  packedInventory: PackagedInventory[] = [];
  packagingHistory: PackagingBatch[] = [];

  // =========================================
  // FORM
  // =========================================

  selectedProductId = '';
  numberOfPacks: number | null = null;

  // =========================================
  // REPORT PERIOD FILTER
  // =========================================

  reportPeriod: ReportPeriod = 'TODAY';

  fromDate = '';
  toDate = '';

  appliedFromDate = '';
  appliedToDate = '';

  todayDate = this.formatDateInput(new Date());

  // =========================================
  // LOADING
  // =========================================

  loading = false;
  historyLoading = false;
  submitting = false;

  // =========================================
  // REPORT SUMMARY
  // =========================================

  reportSummary = {
    totalBatches: 0,
    totalPacks: 0,
    totalGramsUsed: 0,
    totalPackagingCost: 0
  };

  // =========================================
  // SECTION EXPAND / COLLAPSE
  // =========================================

  isDailyPackingExpanded = true;
  isStockOverviewExpanded = true;
  isPackingHistoryExpanded = true;

  constructor(
    private productService: ProductService,
    private toastService: Toast
  ) { }

  // =========================================
  // INITIALIZATION
  // =========================================

  ngOnInit(): void {

    this.fromDate = this.todayDate;
    this.toDate = this.todayDate;

    this.appliedFromDate = this.todayDate;
    this.appliedToDate = this.todayDate;
    if (this.isBrowser) {
      this.loadPackingManagement();
    }
  }

  // =========================================
  // REUSABLE API RESPONSE BINDING
  // =========================================

  private bindPackingManagementData(response: any): void {

    const packingHistory: PackagingBatch[] =
      response?.packingHistory || [];

    // =====================================
    // NO PACKING RECORDS FOR SELECTED DATE
    // =====================================

    if (packingHistory.length === 0) {

      this.products = [];
      this.productPackings = [];

      this.rawStocks = [];
      this.packedInventory = [];

      this.packagingHistory = [];

      this.reportSummary = {
        totalBatches: 0,
        totalPacks: 0,
        totalGramsUsed: 0,
        totalPackagingCost: 0
      };

      this.selectedProductId = '';
      this.numberOfPacks = null;

      return;
    }

    // =====================================
    // ACTIVE PRODUCTS
    // =====================================

    this.products = (response.products || []).filter(
      (product: Product) => product.active
    );

    this.setProductPackings();

    // =====================================
    // PACKED INVENTORY
    // =====================================

    const weightOrder: Record<string, number> = {
      '50g': 1,
      '100g': 2,
      '200g': 3,
      '400g': 4,
      '500g': 5,
      '1kg': 6
    };

    this.packedInventory = [
      ...(response.packedInventory || [])
    ]
      .filter(item => Number(item.availablePacks) > 0)
      .sort((a, b) => {

        const weightCompare =
          (weightOrder[a.weight] ?? 999) -
          (weightOrder[b.weight] ?? 999);

        if (weightCompare !== 0) {
          return weightCompare;
        }

        return (
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime()
        );
      });

    // =====================================
    // RAW STOCK
    // =====================================

    this.rawStocks = response.rawStock || [];

    // =====================================
    // PACKING HISTORY
    // =====================================

    this.packagingHistory = packingHistory;

    // =====================================
    // REPORT SUMMARY
    // =====================================

    this.reportSummary = response.reportSummary || {
      totalBatches: 0,
      totalPacks: 0,
      totalGramsUsed: 0,
      totalPackagingCost: 0
    };
  }

  // =========================================
  // LOAD ALL PACKING MANAGEMENT DATA
  // ONE API REQUEST
  // =========================================

  loadPackingManagement(): void {

    this.loading = true;

    this.productService.getPackingManagementData(
      this.appliedFromDate,
      this.appliedToDate
    ).subscribe({

      next: response => {

        this.bindPackingManagementData(response);

        this.loading = false;
      },

      error: (error: any) => {

        this.loading = false;

        this.toastService.error(
          error?.error?.message ||
          'Unable to load packing information.'
        );
      }
    });
  }

  // =========================================
  // PRODUCT SORTING
  // =========================================

  private setProductPackings(): void {

    const weightOrder: Record<string, number> = {
      '50g': 1,
      '100g': 2,
      '200g': 3,
      '400g': 4,
      '500g': 5,
      '1kg': 6
    };

    this.productPackings = [...this.products].sort((a, b) => {

      const nameCompare = a.name.localeCompare(b.name);

      if (nameCompare !== 0) {
        return nameCompare;
      }

      return (
        (weightOrder[a.weight] ?? 999) -
        (weightOrder[b.weight] ?? 999)
      );
    });
  }

  // =========================================
  // SELECTED PRODUCT
  // =========================================

  get selectedProduct(): Product | undefined {

    return this.products.find(
      product => product.mongoId === this.selectedProductId
    );
  }

  get selectedProductName(): string {
    return this.selectedProduct?.name || '';
  }

  get selectedProductWeight(): string {
    return this.selectedProduct?.weight || '';
  }

  get selectedProductGrams(): number {

    const weightMap: Record<string, number> = {
      '50g': 50,
      '100g': 100,
      '200g': 200,
      '400g': 400,
      '500g': 500,
      '1kg': 1000
    };

    return weightMap[this.selectedProductWeight] || 0;
  }

  get totalPackingWeight(): number {

    return this.selectedProductGrams *
      Number(this.numberOfPacks || 0);
  }

  // =========================================
  // CREATE PACKING
  // EXISTING API AND LOGIC PRESERVED
  // =========================================

  createPacking(): void {

    if (!this.selectedProductId) {
      this.toastService.error('Please select a product.');
      return;
    }

    if (
      !this.numberOfPacks ||
      !Number.isSafeInteger(this.numberOfPacks) ||
      this.numberOfPacks <= 0
    ) {
      this.toastService.error('Enter a valid number of packs.');
      return;
    }

    if (this.submitting) {
      return;
    }

    this.submitting = true;

    this.productService.createPackaging(
      this.selectedProductId,
      this.numberOfPacks
    ).subscribe({

      next: response => {

        this.submitting = false;

        this.selectedProductId = '';
        this.numberOfPacks = null;

        this.toastService.success(
          response?.message ||
          'Packing batch created successfully.'
        );

        // Reload using the combined API
        this.loadPackingManagement();
      },

      error: (error: any) => {

        this.submitting = false;

        this.toastService.error(
          error?.error?.message ||
          'Unable to create packing batch.'
        );
      }
    });
  }

  // =========================================
  // REPORT PERIOD - QUICK FILTERS
  // =========================================

  selectReportPeriod(
    period: 'TODAY' | 'YESTERDAY' | '7DAYS' | '30DAYS' | 'MONTH'
  ): void {

    const today = new Date();
    const from = new Date(today);
    const to = new Date(today);

    switch (period) {

      case 'TODAY':
        break;

      case 'YESTERDAY':
        from.setDate(from.getDate() - 1);
        to.setDate(to.getDate() - 1);
        break;

      case '7DAYS':
        from.setDate(from.getDate() - 6);
        break;

      case '30DAYS':
        from.setDate(from.getDate() - 29);
        break;

      case 'MONTH':
        from.setDate(1);
        break;
    }

    this.reportPeriod = period;

    this.fromDate = this.formatDateInput(from);
    this.toDate = this.formatDateInput(to);

    this.applyReportFilter();
  }

  // =========================================
  // APPLY CUSTOM DATE FILTER
  // =========================================

  applyReportFilter(): void {

    if (!this.fromDate || !this.toDate) {

      this.toastService.error(
        'Please select both From Date and To Date.'
      );

      return;
    }

    if (this.fromDate > this.toDate) {

      this.toastService.error(
        'From Date cannot be after To Date.'
      );

      return;
    }

    if (this.toDate > this.todayDate) {

      this.toastService.error(
        'To Date cannot be a future date.'
      );

      return;
    }

    this.appliedFromDate = this.fromDate;
    this.appliedToDate = this.toDate;

    if (!this.isPresetPeriod()) {
      this.reportPeriod = 'CUSTOM';
    }

    this.fetchFilteredPackingHistory();
  }

  // =========================================
  // FILTER HISTORY
  // SAME COMBINED API
  // UPDATE ALL SECTIONS FROM RESPONSE
  // =========================================

  fetchFilteredPackingHistory(): void {

    this.historyLoading = true;

    this.productService.getPackingManagementData(
      this.appliedFromDate,
      this.appliedToDate
    ).subscribe({

      next: response => {

        this.bindPackingManagementData(response);

        this.historyLoading = false;
      },

      error: (error: any) => {

        this.historyLoading = false;

        this.toastService.error(
          error?.error?.message ||
          'Unable to fetch filtered packing information.'
        );
      }
    });
  }

  // =========================================
  // CHECK PRESET PERIOD
  // =========================================

  private isPresetPeriod(): boolean {

    const today = new Date();
    const from = new Date(today);

    today.setHours(0, 0, 0, 0);
    from.setHours(0, 0, 0, 0);

    const start = new Date(`${this.fromDate}T00:00:00`);
    const end = new Date(`${this.toDate}T00:00:00`);

    const todayString = this.formatDateInput(today);

    // TODAY
    if (
      this.fromDate === todayString &&
      this.toDate === todayString
    ) {
      this.reportPeriod = 'TODAY';
      return true;
    }

    // YESTERDAY
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const yesterdayString = this.formatDateInput(yesterday);

    if (
      this.fromDate === yesterdayString &&
      this.toDate === yesterdayString
    ) {
      this.reportPeriod = 'YESTERDAY';
      return true;
    }

    // Other preset ranges must end today
    if (this.toDate !== todayString) {
      return false;
    }

    // LAST 7 DAYS
    from.setDate(from.getDate() - 6);

    if (this.fromDate === this.formatDateInput(from)) {
      this.reportPeriod = '7DAYS';
      return true;
    }

    // LAST 30 DAYS
    from.setTime(today.getTime());
    from.setDate(from.getDate() - 29);

    if (this.fromDate === this.formatDateInput(from)) {
      this.reportPeriod = '30DAYS';
      return true;
    }

    // THIS MONTH
    if (
      start.getDate() === 1 &&
      start.getMonth() === end.getMonth() &&
      start.getFullYear() === end.getFullYear()
    ) {
      this.reportPeriod = 'MONTH';
      return true;
    }

    return false;
  }

  // =========================================
  // DATE FORMATTING
  // =========================================

  private formatDateInput(date: Date): string {

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // =========================================
  // FILTER LABEL
  // =========================================

  getFilterLabel(): string {

    switch (this.reportPeriod) {

      case 'TODAY':
        return 'Today';

      case 'YESTERDAY':
        return 'Yesterday';

      case '7DAYS':
        return 'Last 7 Days';

      case '30DAYS':
        return 'Last 30 Days';

      case 'MONTH':
        return 'This Month';

      case 'CUSTOM':
      default:
        return 'Selected Period';
    }
  }

  // =========================================
  // FILTERED PACKING HISTORY
  // =========================================

  get groupedHistory() {
    const weightOrder: Record<string, number> = {
      '50g': 1,
      '100g': 2,
      '200g': 3,
      '400g': 4,
      '500g': 5,
      '1kg': 6
    };

    const groups = new Map<string, any>();

    for (const batch of this.packagingHistory) {
      const key = `${batch.productName}_${batch.weight}`;

      if (!groups.has(key)) {
        groups.set(key, {
          _id: key,
          productName: batch.productName,
          weight: batch.weight,
          numberOfPacks: 0,
          totalGramsUsed: 0,
          batchCount: 0,
          batches: []
        });
      }

      const group = groups.get(key);

      group.numberOfPacks += Number(batch.numberOfPacks || 0);
      group.totalGramsUsed += Number(batch.totalGramsUsed || 0);
      group.batchCount++;
      group.batches.push(batch);
    }

    return [...groups.values()].sort((a, b) => {
      const weightCompare =
        (weightOrder[a.weight] ?? 999) -
        (weightOrder[b.weight] ?? 999);

      return weightCompare || a.productName.localeCompare(b.productName);
    });
  }

  get totalFilteredPacks(): number {
    return this.reportSummary.totalPacks;
  }

  get filteredTotalKg(): number {
    return this.reportSummary.totalGramsUsed / 1000;
  }

  get filteredBatchCount(): number {
    return this.reportSummary.totalBatches;
  }

  // =========================================
  // RAW STOCK SUMMARY
  // =========================================

  get totalRawStockGrams(): number {

    return this.rawStocks.reduce(
      (total, stock) =>
        total + Number(stock.availableGrams || 0),
      0
    );
  }

  get totalRawStockKg(): number {
    return this.totalRawStockGrams / 1000;
  }

  // =========================================
  // PACKED STOCK SUMMARY
  // =========================================

  get totalAvailablePacks(): number {

    return this.packedInventory.reduce(
      (total, item) =>
        total + Number(item.availablePacks || 0),
      0
    );
  }

  get totalPackedStockGrams(): number {

    return this.packedInventory.reduce(
      (total, item) =>
        total + Number(item.totalAvailableGrams || 0),
      0
    );
  }

  get totalPackedStockKg(): number {
    return this.totalPackedStockGrams / 1000;
  }

  // =========================================
  // FORMATTING
  // =========================================

  formatGrams(grams: number): string {

    const value = Number(grams || 0);

    return value >= 1000
      ? `${(value / 1000).toFixed(2)} KG`
      : `${value.toFixed(0)} g`;
  }

    get availablePacks(): number {
    return this.packedInventory.reduce(
      (total, item) =>
        total + Number(item.availablePacks || 0),
      0
    );
  }
    get totalPackedStock(): number {
    return this.availablePacks ;
  }

  // =========================================
  // TRACK BY
  // =========================================

  trackByBatchId(
    index: number,
    batch: PackagingBatch
  ): string {
    return batch._id;
  }

  trackByInventoryId(
    index: number,
    item: PackagedInventory
  ): string {
    return item._id;
  }

  trackByStockId(
    index: number,
    stock: BulkStockItem
  ): string {
    return stock._id;
  }

  // =========================================
  // SECTION EXPAND / COLLAPSE
  // =========================================

  toggleDailyPacking(): void {
    this.isDailyPackingExpanded = !this.isDailyPackingExpanded;
  }

  toggleStockOverview(): void {
    this.isStockOverviewExpanded = !this.isStockOverviewExpanded;
  }

  togglePackingHistory(): void {
    this.isPackingHistoryExpanded = !this.isPackingHistoryExpanded;
  }

}
