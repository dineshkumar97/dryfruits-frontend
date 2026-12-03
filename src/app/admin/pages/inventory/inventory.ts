
import {
  Component,
  PLATFORM_ID,
  computed,
  signal,
  inject
} from '@angular/core';

import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  DatePipe,
  DecimalPipe,
  isPlatformBrowser
} from '@angular/common';

import {
  Product,
  ProductService,
  BulkStockItem,
  BulkPurchase,
  CreateBulkPurchaseRequest
} from '../../../core/services/product';

import { Toast } from '../../../core/services/toast';

type SectionKey =
  | 'rawStock'
  | 'bulkPurchase'
  | 'purchaseHistory'
  | 'packaging'
  | 'productInventory';

interface InventorySummary {
  totalProducts: number;
  totalPacks: number;
  totalAvailablePacks: number;
  totalAvailableGrams: number;
  totalBatches: number;
}

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    DatePipe
  ],
  templateUrl: './inventory.html',
  styleUrl: './inventory.scss'
})
export class Inventory {

  private readonly platformId = inject(PLATFORM_ID);
  private readonly productService = inject(ProductService);
  private readonly toast = inject(Toast);

  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly lowStockLimit = 5;

  // SECTION EXPAND / COLLAPSE

  sectionsExpanded = signal<Record<SectionKey, boolean>>({
    rawStock: true,
    bulkPurchase: true,
    purchaseHistory: true,
    packaging: true,
    productInventory: true
  });

  allSectionsExpanded = computed(() =>
    Object.values(this.sectionsExpanded()).every(Boolean)
  );

  toggleSection(section: SectionKey): void {
    this.sectionsExpanded.update(current => ({
      ...current,
      [section]: !current[section]
    }));
  }

  toggleAllSections(): void {
    const expand = !this.allSectionsExpanded();

    this.sectionsExpanded.set({
      rawStock: expand,
      bulkPurchase: expand,
      purchaseHistory: expand,
      packaging: expand,
      productInventory: expand
    });
  }

  // PRODUCT MASTER

  products = signal<Product[]>([]);

  // PACKAGED PRODUCT INVENTORY

  inventoryProducts = signal<Product[]>([]);

  searchTerm = signal('');
  selectedFilter = signal('All');

  isLoading = signal(false);
  isInventoryLoading = signal(false);

  // INVENTORY API SUMMARY

  inventorySummary = signal<InventorySummary>({
    totalProducts: 0,
    totalPacks: 0,
    totalAvailablePacks: 0,
    totalAvailableGrams: 0,
    totalBatches: 0
  });

  // UNIQUE PRODUCTS FOR BULK PURCHASE

  rawPurchaseProducts = computed(() => {
    const uniqueProducts = new Map<string, Product>();

    for (const product of this.products()) {
      const normalizedName = (product.name || '')
        .replace(/\s+/g, '')
        .toLowerCase();

      if (!normalizedName || !product.mongoId) {
        continue;
      }

      if (!uniqueProducts.has(normalizedName)) {
        uniqueProducts.set(normalizedName, product);
      }
    }

    return Array.from(uniqueProducts.values());
  });

  // RAW BULK STOCK

  bulkStocks = signal<BulkStockItem[]>([]);
  isBulkStockLoading = signal(false);

  // PURCHASE STATE

  isBulkPurchaseSaving = signal(false);
  selectedPurchaseProductId = signal('');
  purchaseQuantityKg = signal(0);
  purchaseTotalCost = signal(0);

  bulkPurchases = signal<BulkPurchase[]>([]);
  isPurchaseHistoryLoading = signal(false);

  // PURCHASE SUMMARY

  purchaseSummary = signal({
    totalPurchases: 0,
    totalQuantityKg: 0,
    totalPurchaseCost: 0
  });

  editingPurchaseId = signal<string | null>(null);
  isPurchaseUpdating = signal(false);
  deletingPurchaseId = signal<string | null>(null);

  // PURCHASE FORM

  bulkPurchaseForm = new FormGroup({
    productId: new FormControl<string>('', Validators.required),

    supplierName: new FormControl<string>(
      '',
      Validators.maxLength(100)
    ),

    quantityKg: new FormControl<number | null>(
      null,
      [
        Validators.required,
        Validators.min(0.001)
      ]
    ),

    totalPurchaseCost: new FormControl<number | null>(
      null,
      [
        Validators.required,
        Validators.min(0.01)
      ]
    ),

    purchaseDate: new FormControl<string>(
      this.getTodayDate(),
      Validators.required
    ),

    notes: new FormControl<string>(
      '',
      Validators.maxLength(500)
    )
  });

  selectedPurchaseProduct = computed(() => {
    const productId = this.selectedPurchaseProductId();

    if (!productId) return null;

    return this.rawPurchaseProducts().find(
      product => product.mongoId === productId
    ) || null;
  });

  estimatedPurchaseCostPerGram = computed(() => {
    const quantity = this.purchaseQuantityKg();
    const cost = this.purchaseTotalCost();

    if (quantity <= 0 || cost <= 0) return 0;

    return cost / (quantity * 1000);
  });

  estimatedPurchaseQuantityGrams = computed(() =>
    Math.round(this.purchaseQuantityKg() * 1000)
  );

  // PACKAGING STATE

  isPackagingSaving = signal(false);
  selectedPackagingProductId = signal('');
  packagingQuantity = signal(1);

  packagingForm = new FormGroup({
    productId: new FormControl<string>('', Validators.required),

    numberOfPacks: new FormControl<number | null>(
      1,
      [
        Validators.required,
        Validators.min(1),
        Validators.pattern(/^[1-9]\d*$/)
      ]
    )
  });

  selectedPackagingProduct = computed(() => {
    const productId = this.selectedPackagingProductId();

    if (!productId) return null;

    return this.products().find(
      product => product.mongoId === productId
    ) || null;
  });

  gramsPerPack = computed(() => {
    const product = this.selectedPackagingProduct();

    if (!product) return 0;

    const weights: Record<string, number> = {
      '50g': 50,
      '100g': 100,
      '250g': 250,
      '500g': 500,
      '1kg': 1000
    };

    return weights[product.weight] || 0;
  });

  requiredGrams = computed(() =>
    this.gramsPerPack() * this.packagingQuantity()
  );

  private normalizeText(value: string): string {
    return (value || '')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  selectedBulkStock = computed(() => {
    const product = this.selectedPackagingProduct();

    if (!product) return null;

    const productName = this.normalizeText(product.name);
    const category = this.normalizeText(product.category);

    return this.bulkStocks().find(stock =>
      this.normalizeText(stock.productName) === productName &&
      this.normalizeText(stock.category) === category
    ) || null;
  });

  availableBulkGrams = computed(() =>
    this.selectedBulkStock()?.availableGrams || 0
  );

  availableBulkKg = computed(() =>
    this.availableBulkGrams() / 1000
  );

  averageCostPerGram = computed(() =>
    this.selectedBulkStock()?.averageCostPerGram || 0
  );

  estimatedCostPerPack = computed(() =>
    this.averageCostPerGram() * this.gramsPerPack()
  );

  estimatedTotalPackagingCost = computed(() =>
    this.estimatedCostPerPack() * this.packagingQuantity()
  );

  hasEnoughBulkStock = computed(() => {
    const stock = this.selectedBulkStock();

    if (!stock || this.requiredGrams() <= 0) return false;

    return stock.availableGrams >= this.requiredGrams();
  });

  bulkStockShortage = computed(() =>
    Math.max(
      0,
      this.requiredGrams() - this.availableBulkGrams()
    )
  );

  // INVENTORY SUMMARY

  totalProducts = computed(() =>
    this.inventorySummary().totalProducts
  );

  totalStock = computed(() =>
    this.inventorySummary().totalPacks
  );

  remainingPackedCount = computed(() =>
    this.inventorySummary().totalAvailablePacks
  );

  soldOutCount = computed(() =>
    Math.max(
      0,
      this.totalStock() - this.remainingPackedCount()
    )
  );

  totalAvailableGrams = computed(() =>
    this.inventorySummary().totalAvailableGrams
  );

  totalBatches = computed(() =>
    this.inventorySummary().totalBatches
  );

  lowStockCount = computed(() =>
    this.inventoryProducts().filter(
      product =>
        Number(product.stock || 0) > 0 &&
        Number(product.stock || 0) <= this.lowStockLimit
    ).length
  );

  outOfStockCount = computed(() =>
    this.inventoryProducts().filter(
      product => Number(product.stock || 0) === 0
    ).length
  );

  // WEIGHT SORTING
  // Converts 100g, 250g, 500g and 1kg into grams.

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

    if (!Number.isFinite(amount)) {
      return Number.MAX_SAFE_INTEGER;
    }

    return match[2] === 'kg'
      ? amount * 1000
      : amount;
  }

  // SEARCH, FILTER AND SORT

  filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const filter = this.selectedFilter();

    const filtered = this.inventoryProducts().filter(product => {
      const matchesSearch =
        (product.name || '').toLowerCase().includes(search) ||
        (product.category || '').toLowerCase().includes(search);

      const stock = Number(product.stock || 0);

      const matchesFilter =
        filter === 'All' ||
        (filter === 'In Stock' && stock > this.lowStockLimit) ||
        (
          filter === 'Low Stock' &&
          stock > 0 &&
          stock <= this.lowStockLimit
        ) ||
        (filter === 'Out of Stock' && stock === 0);

      return matchesSearch && matchesFilter;
    });

    return filtered.sort((a, b) => {
      // First sort by product name.

      const nameCompare = (a.name || '').localeCompare(
        b.name || '',
        undefined,
        { sensitivity: 'base' }
      );

      if (nameCompare !== 0) {
        return nameCompare;
      }

      // Then sort weights in ascending order.

      return (
        this.getWeightInGrams(a.weight) -
        this.getWeightInGrams(b.weight)
      );
    });
  });

  // CONSTRUCTOR

  constructor() {
    this.packagingForm.controls.productId.valueChanges.subscribe(
      value => this.selectedPackagingProductId.set(value || '')
    );

    this.packagingForm.controls.numberOfPacks.valueChanges.subscribe(
      value => this.packagingQuantity.set(Number(value) || 0)
    );

    this.bulkPurchaseForm.controls.productId.valueChanges.subscribe(
      value => this.selectedPurchaseProductId.set(value || '')
    );

    this.bulkPurchaseForm.controls.quantityKg.valueChanges.subscribe(
      value => this.purchaseQuantityKg.set(Number(value) || 0)
    );

    this.bulkPurchaseForm.controls.totalPurchaseCost.valueChanges.subscribe(
      value => this.purchaseTotalCost.set(Number(value) || 0)
    );

    if (this.isBrowser) {
      this.refreshInventory();
    }
  }

  // TODAY DATE

  private getTodayDate(): string {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // LOAD PRODUCT MASTER

  loadProducts(): void {
    this.isLoading.set(true);

    this.productService.getAdminProducts().subscribe({
      next: products => {
        this.products.set([...products]);
        this.isLoading.set(false);
      },

      error: error => {
        console.error('Product loading error:', error);

        this.isLoading.set(false);

        this.toast.error(
          error.error?.message || 'Unable to load products.'
        );
      }
    });
  }

  // LOAD PACKAGED INVENTORY API

  loadPackagedInventory(): void {
    this.isInventoryLoading.set(true);

    this.productService.getInventory().subscribe({
      next: response => {
        console.log('Packaged inventory received:', response);

        this.inventorySummary.set({
          totalProducts: Number(response.summary?.totalProducts || 0),
          totalPacks: Number(response.summary?.totalPacks || 0),
          totalAvailablePacks: Number(
            response.summary?.totalAvailablePacks || 0
          ),
          totalAvailableGrams: Number(
            response.summary?.totalAvailableGrams || 0
          ),
          totalBatches: Number(response.summary?.totalBatches || 0)
        });

        const inventoryProducts: Product[] =
          (response.data || []).map(item => ({
            id: 0,
            mongoId: item._id,
            name: item.productName,
            category: item.category,
            weight: item.weight,
            price: Number(item.sellingPrice || 0),
            oldPrice: 0,
            purchaseCost: Number(item.purchaseCost || 0),
            image: '',
            description: '',
            active: true,
            stock: Number(item.availablePacks || 0),
            totalAvailableGrams: Number(item.totalAvailableGrams || 0),
            productInventoryDetails: item.productInventoryDetails
          }));

        this.inventoryProducts.set(inventoryProducts);
        this.isInventoryLoading.set(false);
      },

      error: error => {
        console.error('Inventory loading error:', error);

        this.isInventoryLoading.set(false);

        this.toast.error(
          error.error?.message || 'Unable to load packaged inventory.'
        );
      }
    });
  }

  // LOAD BULK STOCK

  loadBulkStock(): void {
    if (!this.isBrowser) return;

    this.isBulkStockLoading.set(true);

    this.productService.getBulkStock().subscribe({
      next: response => {
        this.bulkStocks.set(response.data || []);
        this.isBulkStockLoading.set(false);
      },

      error: error => {
        console.error('Unable to load bulk stock:', error);

        this.isBulkStockLoading.set(false);

        this.toast.error(
          error.error?.message || 'Unable to load raw bulk stock.'
        );
      }
    });
  }

  // LOAD PURCHASE HISTORY AND SUMMARY

  loadBulkPurchases(): void {
    if (!this.isBrowser) return;

    this.isPurchaseHistoryLoading.set(true);

    this.productService.getBulkPurchases().subscribe({
      next: response => {
        this.bulkPurchases.set(response.data || []);

        this.purchaseSummary.set({
          totalPurchases: Number(
            response.summary?.totalPurchases || 0
          ),
          totalQuantityKg: Number(
            response.summary?.totalQuantityKg || 0
          ),
          totalPurchaseCost: Number(
            response.summary?.totalPurchaseCost || 0
          )
        });

        this.isPurchaseHistoryLoading.set(false);
      },

      error: error => {
        console.error('Unable to load purchase history:', error);

        this.isPurchaseHistoryLoading.set(false);

        this.toast.error(
          error.error?.message || 'Unable to load purchase history.'
        );
      }
    });
  }

  // REFRESH INVENTORY

  refreshInventory(): void {
    this.loadProducts();
    this.loadPackagedInventory();
    this.loadBulkStock();
    this.loadBulkPurchases();
  }

  // CREATE PURCHASE

  createBulkPurchase(): void {
    if (this.editingPurchaseId()) {
      this.updateBulkPurchase();
      return;
    }

    if (this.isBulkPurchaseSaving()) return;

    if (this.bulkPurchaseForm.invalid) {
      this.bulkPurchaseForm.markAllAsTouched();

      this.toast.warning(
        'Please complete all required purchase details.'
      );

      return;
    }

    const form = this.bulkPurchaseForm.getRawValue();
    const product = this.selectedPurchaseProduct();

    if (!product?.mongoId) {
      this.toast.error('Please select a valid product.');
      return;
    }

    const quantityKg = Number(form.quantityKg);
    const totalPurchaseCost = Number(form.totalPurchaseCost);

    if (
      !Number.isFinite(quantityKg) ||
      quantityKg <= 0 ||
      !Number.isFinite(totalPurchaseCost) ||
      totalPurchaseCost <= 0
    ) {
      this.toast.warning(
        'Enter a valid purchase quantity and total cost.'
      );
      return;
    }

    const purchase: CreateBulkPurchaseRequest = {
      productName: product.name,
      category: product.category,
      supplierName: (form.supplierName || '').trim(),
      quantityKg,
      totalPurchaseCost,
      purchaseDate: form.purchaseDate || undefined,
      notes: (form.notes || '').trim()
    };

    this.isBulkPurchaseSaving.set(true);

    this.productService.createBulkPurchase(purchase).subscribe({
      next: response => {
        this.isBulkPurchaseSaving.set(false);

        this.toast.success(
          response.message || 'Bulk purchase recorded successfully.'
        );

        this.cancelPurchaseEdit();
        this.refreshInventory();
      },

      error: error => {
        console.error('Bulk purchase failed:', error);

        this.isBulkPurchaseSaving.set(false);

        this.toast.error(
          error.error?.message || 'Unable to record bulk purchase.'
        );
      }
    });
  }

  // EDIT PURCHASE

  editBulkPurchase(purchase: BulkPurchase): void {
    if (
      this.isBulkPurchaseSaving() ||
      this.isPurchaseUpdating() ||
      this.deletingPurchaseId()
    ) {
      return;
    }

    const product = this.rawPurchaseProducts().find(item =>
      item.name.trim().toLowerCase() ===
      purchase.productName.trim().toLowerCase() &&
      item.category.trim().toLowerCase() ===
      purchase.category.trim().toLowerCase()
    );

    if (!product?.mongoId) {
      this.toast.error(
        'Matching product not found. Cannot edit this purchase.'
      );
      return;
    }

    this.editingPurchaseId.set(purchase._id);

    this.bulkPurchaseForm.patchValue({
      productId: product.mongoId,
      supplierName: purchase.supplierName || '',
      quantityKg: purchase.quantityKg,
      totalPurchaseCost: purchase.totalPurchaseCost,
      purchaseDate: purchase.purchaseDate
        ? purchase.purchaseDate.substring(0, 10)
        : this.getTodayDate(),
      notes: purchase.notes || ''
    });

    this.bulkPurchaseForm.updateValueAndValidity();

    this.sectionsExpanded.update(current => ({
      ...current,
      bulkPurchase: true
    }));

    this.toast.info(
      'Purchase details loaded. Update the required fields.'
    );
  }

  // CANCEL EDIT

  cancelPurchaseEdit(): void {
    this.editingPurchaseId.set(null);

    this.bulkPurchaseForm.reset({
      productId: '',
      supplierName: '',
      quantityKg: null,
      totalPurchaseCost: null,
      purchaseDate: this.getTodayDate(),
      notes: ''
    });

    this.selectedPurchaseProductId.set('');
    this.purchaseQuantityKg.set(0);
    this.purchaseTotalCost.set(0);
  }

  // UPDATE PURCHASE

  updateBulkPurchase(): void {
    const purchaseId = this.editingPurchaseId();

    if (
      !purchaseId ||
      this.isPurchaseUpdating() ||
      this.isBulkPurchaseSaving()
    ) {
      return;
    }

    if (this.bulkPurchaseForm.invalid) {
      this.bulkPurchaseForm.markAllAsTouched();

      this.toast.warning(
        'Please complete all required purchase details.'
      );

      return;
    }

    const form = this.bulkPurchaseForm.getRawValue();

    const quantityKg = Number(form.quantityKg);
    const totalPurchaseCost = Number(form.totalPurchaseCost);

    if (
      !Number.isFinite(quantityKg) ||
      quantityKg <= 0 ||
      !Number.isFinite(totalPurchaseCost) ||
      totalPurchaseCost <= 0
    ) {
      this.toast.warning(
        'Enter a valid purchase quantity and total cost.'
      );
      return;
    }

    const purchase: Partial<CreateBulkPurchaseRequest> = {
      supplierName: (form.supplierName || '').trim(),
      quantityKg,
      totalPurchaseCost,
      purchaseDate: form.purchaseDate || undefined,
      notes: (form.notes || '').trim()
    };

    this.isPurchaseUpdating.set(true);

    this.productService.updateBulkPurchase(
      purchaseId,
      purchase
    ).subscribe({
      next: response => {
        this.isPurchaseUpdating.set(false);

        this.toast.success(
          response.message || 'Purchase updated successfully.'
        );

        this.cancelPurchaseEdit();
        this.refreshInventory();
      },

      error: error => {
        console.error('Purchase update failed:', error);

        this.isPurchaseUpdating.set(false);

        this.toast.error(
          error.error?.message || 'Unable to update purchase.'
        );
      }
    });
  }

  // DELETE PURCHASE

  deleteBulkPurchase(purchase: BulkPurchase): void {
    if (
      this.deletingPurchaseId() ||
      this.isPurchaseUpdating() ||
      this.isBulkPurchaseSaving()
    ) {
      return;
    }

    if (!this.isBrowser) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete purchase ${purchase.purchaseNumber}?`
    );

    if (!confirmed) return;

    this.deletingPurchaseId.set(purchase._id);

    this.productService.deleteBulkPurchase(purchase._id).subscribe({
      next: response => {
        this.deletingPurchaseId.set(null);

        this.toast.success(
          response.message || 'Purchase deleted successfully.'
        );

        if (this.editingPurchaseId() === purchase._id) {
          this.cancelPurchaseEdit();
        }

        this.refreshInventory();
      },

      error: error => {
        console.error('Purchase deletion failed:', error);

        this.deletingPurchaseId.set(null);

        this.toast.error(
          error.error?.message || 'Unable to delete purchase.'
        );
      }
    });
  }

  // CREATE PACKAGING

  createPackaging(): void {
    if (this.isPackagingSaving()) return;

    if (this.packagingForm.invalid) {
      this.packagingForm.markAllAsTouched();

      this.toast.warning(
        'Please select a product and enter a valid pack quantity.'
      );

      return;
    }

    const productId = this.packagingForm.controls.productId.value;
    const numberOfPacks =
      this.packagingForm.controls.numberOfPacks.value;

    if (
      !productId ||
      numberOfPacks === null ||
      !Number.isSafeInteger(numberOfPacks) ||
      numberOfPacks <= 0
    ) {
      this.toast.warning(
        'Please provide valid packaging details.'
      );
      return;
    }

    if (this.isBulkStockLoading()) {
      this.toast.warning(
        'Please wait while raw bulk stock is loading.'
      );
      return;
    }

    const bulkStock = this.selectedBulkStock();

    if (!bulkStock) {
      this.toast.error(
        'No matching raw bulk stock found. Record a bulk purchase first.'
      );
      return;
    }

    if (!this.hasEnoughBulkStock()) {
      this.toast.error(
        `Insufficient bulk stock. Additional ${this.bulkStockShortage()} grams required.`
      );
      return;
    }

    this.isPackagingSaving.set(true);

    this.productService.createPackaging(
      productId,
      numberOfPacks
    ).subscribe({
      next: response => {
        this.isPackagingSaving.set(false);

        this.toast.success(
          response.message || 'Packaging completed successfully.'
        );

        this.packagingForm.reset({
          productId: '',
          numberOfPacks: 1
        });

        this.refreshInventory();
      },

      error: error => {
        console.error('Packaging failed:', error);

        this.isPackagingSaving.set(false);

        this.toast.error(
          error.error?.message || 'Unable to complete packaging.'
        );

        this.loadBulkStock();
        this.loadProducts();
      }
    });
  }

  // STOCK STATUS

  getStockStatus(stock: number): string {
    if (stock === 0) return 'Out of Stock';
    if (stock <= this.lowStockLimit) return 'Low Stock';
    return 'In Stock';
  }

  getStockClass(stock: number): string {
    if (stock === 0) return 'out-of-stock';
    if (stock <= this.lowStockLimit) return 'low-stock';
    return 'in-stock';
  }

  // SELECT PRODUCT FOR PACKAGING

  selectProductForPackaging(product: Product): void {
    if (!this.isBrowser) return;

    if (!product.mongoId) {
      this.toast.error('Invalid product ID.');
      return;
    }

    this.sectionsExpanded.update(current => ({
      ...current,
      packaging: true
    }));

    this.packagingForm.patchValue({
      productId: product.mongoId,
      numberOfPacks: 1
    });

    setTimeout(() => {
      const packagingSection = document.getElementById(
        'product-packaging-section'
      );

      packagingSection?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 100);
  }

  // EDIT PRODUCT INVENTORY

  editProduct(product: Product): void {
    if (!product.mongoId) {
      this.toast.error('Product ID is missing.');
      return;
    }

    const input = prompt(
      `Current packaged stock: ${product.stock}\nEnter new stock quantity:`,
      String(product.stock)
    );

    if (input === null) {
      return;
    }

    const newStock = Number(input);

    if (
      input.trim() === '' ||
      !Number.isSafeInteger(newStock) ||
      newStock < 0
    ) {
      this.toast.error('Please enter a valid stock quantity.');
      return;
    }

    if (newStock === product.stock) {
      return;
    }

    this.productService
      .updatePackagedStock(product.mongoId, newStock)
      .subscribe({
        next: (response: any) => {
          this.toast.success(
            response.message || 'Packaged stock updated successfully.'
          );

          this.refreshInventory();
        },

        error: error => {
          console.error('Packaged stock update error:', error);

          this.toast.error(
            error.error?.message || 'Unable to update packaged stock.'
          );
        }
      });
  }
}
