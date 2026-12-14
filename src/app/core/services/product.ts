
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';

import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

// =====================================
// PRODUCT INFORMATION
// =====================================

export interface ProductInformation {
  manufacturerName?: string;
  manufacturerAddress?: string;

  countryOfOrigin: string;
  ingredients: string;
  allergenInformation: string;
  form: string;

  shelfLife: {
    value: number;
    unit: 'DAYS' | 'MONTHS' | 'YEARS';
  };

  storageInstructions: string;
}

// =====================================
// BULK PURCHASE TYPES
// =====================================

export interface BulkPurchase {
  _id: string;
  purchaseNumber: string;
  productName: string;
  category: string;
  supplierName: string;
  quantityKg: number;
  quantityGrams: number;
  totalPurchaseCost: number;
  costPerKg: number;
  purchaseDate: string;
  notes: string;
  createdAt?: string;
  availableGrams?: any;
  invoiceNumber?: string;
}

export interface CreateBulkPurchaseRequest {
  productName: string;
  category: string;
  supplierName: string;
  quantityKg: number;
  totalPurchaseCost: number;
  purchaseDate?: string;
  notes?: string;
  invoiceNumber?: string;
}

export interface CreateMultipleBulkPurchaseRequest {
  invoiceNumber?: string;
  supplierName: string;
  purchaseDate?: string;
  notes?: string;

  items: {
    productName: string;
    category: string;
    quantityKg: number;
    totalPurchaseCost: number;
  }[];
}

export interface BulkPurchaseResponse {
  message: string;
  data: {
    purchase: BulkPurchase;
    bulkStock: BulkStockItem;
  };
}

export interface BulkPurchaseHistoryResponse {
  message: string;
  summary: {
    totalPurchases: number;
    totalQuantityKg: number;
    totalPurchaseCost: number;
  };
  data: BulkPurchase[];
}

// =====================================
// RAW STOCK ADJUSTMENT TYPES
// =====================================

export type BulkStockAdjustmentType = 'INCREASE' | 'DECREASE';

export type BulkStockAdjustmentReason =
  | 'DAMAGED'
  | 'EXPIRED'
  | 'WASTAGE'
  | 'STOCK_CORRECTION'
  | 'FOUND_STOCK'
  | 'OTHER';

export interface CreateBulkStockAdjustmentRequest {
  adjustmentType: BulkStockAdjustmentType;
  quantityGrams: number;
  unitCostPerGram?: number;
  reason: BulkStockAdjustmentReason;
  notes?: string;
}

export interface BulkStockAdjustment {
  _id?: string;
  adjustmentType: BulkStockAdjustmentType;
  quantityGrams: number;
  adjustmentValue: number;
  reason: BulkStockAdjustmentReason;
  notes: string;

  stockBeforeGrams: number;
  stockAfterGrams: number;

  stockValueBefore: number;
  stockValueAfter: number;

  averageCostBefore: number;
  averageCostAfter: number;

  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BulkStockAdjustmentResponse {
  message: string;
  data: {
    adjustment: BulkStockAdjustment;
    bulkStock: BulkStockItem;
  };
}

// =====================================
// BULK STOCK TYPES
// =====================================

export interface BulkStockItem {
  _id: string;
  productName: string;
  category: string;
  productKey: string;
  availableGrams: number;
  totalCostValue: number;
  averageCostPerGram: number;
  adjustments?: BulkStockAdjustment[];
}

export interface BulkStockResponse {
  message: string;
  summary: {
    totalProducts: number;
    totalAvailableGrams: number;
    totalAvailableKg: number;
    totalStockValue: number;
  };
  data: BulkStockItem[];
}

// =====================================
// PACKAGING TYPES
// =====================================

export interface PackagingBatch {
  _id: string;
  batchNumber: string;
  productId: string;
  bulkStockId: string;
  productName: string;
  category: string;
  weight: string;
  gramsPerPack: number;
  numberOfPacks: number;
  remainingPacks: number;
  totalGramsUsed: number;
  averageCostPerGram: number;
  costPerPack: number;
  totalPackagingCost: number;
  packagingDate: string;
  packsProduced:string
  product:string
}

export interface PackagingResponse {
  message: string;
  data: {
    batch: PackagingBatch;
    product: ProductApiItem;
    bulkStock: {
      _id: string;
      productName: string;
      category: string;
      availableGrams: number;
      totalCostValue: number;
      averageCostPerGram: number;
    };
  };
}

export interface PackagingHistoryResponse {
  message: string;
  summary: {
    totalBatches: number;
    totalPacks: number;
    totalGramsUsed: number;
    totalPackagingCost: number;
  };
  data: PackagingBatch[];
}

// =====================================
// PRODUCT TYPES
// =====================================

export interface Product {
  id: number;
  mongoId?: string;
  name: string;
  category: string;
  weight: string;
  price: number;
  purchaseCost: number;
  oldPrice: number;
  image: string;
  description: string;
  stock: number;
  active: boolean;

  productInformation?: ProductInformation;

  productInventoryDetails?: any;
  batchNumber?: string;
  totalAvailableGrams?: any;
}

// =====================================
// PRODUCT API TYPES
// =====================================

interface ProductApiItem {
  _id: string;
  name: string;
  category: string;
  weight: string;
  price: number;
  purchaseCost?: number;
  oldPrice: number;
  image: string;
  description: string;
  stock: number;
  active: boolean;

  productInformation?: ProductInformation;

  totalAvailableGrams?: any;
}

interface ProductApiResponse<T> {
  message: string;
  data: T;
}

// =====================================
// INVENTORY TYPES
// =====================================

export interface PackagedInventory {
  _id: string;
  productName: string;
  category: string;
  weight: string;
  totalPacks: number;
  availablePacks: number;
  totalPackagingCost: number;
  batchCount: number;
  latestPackagingDate: string;
  sellingPrice: number;
  oldPrice: number;
  purchaseCost: number;
  status: 'IN_STOCK' | 'OUT_OF_STOCK';
  productInventoryDetails?: any;
  totalAvailableGrams?: any;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryResponse {
  message: string;

  summary: {
    totalProducts: number;
    totalPacks: number;
    totalAvailablePacks: number;
    totalBatches: number;
    totalAvailableGrams: number;
  };

  data: PackagedInventory[];
}

// =====================================
// PACKING MANAGEMENT COMBINED RESPONSE
// =====================================

export interface PackingManagementDataResponse {
  message: string;

  products: Product[];

  rawStock: BulkStockItem[];

  rawStockSummary: BulkStockResponse['summary'];

  packedInventory: PackagedInventory[];

  inventorySummary: InventoryResponse['summary'];

  packingHistory: PackagingBatch[];

  reportSummary: PackagingHistoryResponse['summary'];
}

// Raw API response before frontend product mapping
interface PackingManagementApiResponse {
  message: string;

  products: ProductApiItem[];

  rawStock: BulkStockItem[];

  rawStockSummary: BulkStockResponse['summary'];

  packedInventory: PackagedInventory[];

  inventorySummary: InventoryResponse['summary'];

  packingHistory: PackagingBatch[];

  reportSummary: PackagingHistoryResponse['summary'];
}

// =====================================
// PRODUCT SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})
export class ProductService {

  private readonly apiUrl = `${environment.apiUrl}/product`;
  private readonly isBrowser: boolean;

  // In-memory cache only
  private products: Product[] = [];
  private productsLoaded = false;

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  // =====================================
  // AUTHORIZATION HEADER
  // =====================================

  private getHeaders(): HttpHeaders {

    const token = this.isBrowser
      ? localStorage.getItem('nutnest-access-token')
      : null;

    return token
      ? new HttpHeaders({
          Authorization: `Bearer ${token}`
        })
      : new HttpHeaders();
  }

  // =====================================
  // MAP MONGODB PRODUCT TO FRONTEND
  // =====================================

  private mapProduct(product: ProductApiItem): Product {

    return {
      id: Number.parseInt(product._id.slice(-8), 16),
      mongoId: product._id,

      name: product.name,
      category: product.category,
      weight: product.weight,

      price: product.price,
      purchaseCost: Number(product.purchaseCost ?? 0),
      oldPrice: product.oldPrice,

      image: product.image || '',
      description: product.description || '',

      stock: Number(product.stock) || 0,
      active: product.active,

      totalAvailableGrams: product.totalAvailableGrams,

      productInformation: product.productInformation
    };
  }

  // =====================================
  // UPDATE IN-MEMORY CACHE
  // =====================================

  private updateCache(products: Product[]): void {
    this.products = [...products];
    this.productsLoaded = true;
  }

  // =====================================
  // REFRESH PRODUCTS
  // =====================================

  refreshProducts(): Observable<Product[]> {
    return this.getActiveProducts();
  }

  // =====================================
  // CACHE STATUS
  // =====================================

  areProductsLoaded(): boolean {
    return this.productsLoaded;
  }

  // =====================================
  // GET CACHED PRODUCTS
  // =====================================

  getProducts(): Product[] {
    return [...this.products];
  }

  // =====================================
  // GET PRODUCT BY FRONTEND ID
  // =====================================

  getProductById(id: number): Product | undefined {
    return this.products.find(product => product.id === id);
  }

  // =====================================
  // GET PRODUCT BY MONGODB ID
  // =====================================

  getProductByMongoId(mongoId: string): Product | undefined {
    return this.products.find(product => product.mongoId === mongoId);
  }

  // =====================================
  // GET ACTIVE CUSTOMER PRODUCTS
  // =====================================

  getActiveProducts(): Observable<Product[]> {

    return this.http.get<ProductApiResponse<ProductApiItem[]>>(
      this.apiUrl
    ).pipe(

      map(response =>
        (response.data || []).map(product =>
          this.mapProduct(product)
        )
      ),

      tap(products => this.updateCache(products))
    );
  }

  // =====================================
  // GET ADMIN PRODUCTS
  // =====================================

  getAdminProducts(): Observable<Product[]> {

    return this.http.get<ProductApiResponse<ProductApiItem[]>>(
      `${this.apiUrl}/admin`,
      {
        headers: this.getHeaders()
      }
    ).pipe(

      map(response =>
        (response.data || []).map(product =>
          this.mapProduct(product)
        )
      ),

      tap(products => this.updateCache(products))
    );
  }

  // =====================================
  // CREATE PRODUCT
  // =====================================

  createProduct(
    product: Omit<Product, 'id' | 'mongoId'>
  ): Observable<Product> {

    return this.http.post<ProductApiResponse<ProductApiItem>>(
      this.apiUrl,
      product,
      {
        headers: this.getHeaders()
      }
    ).pipe(

      map(response => this.mapProduct(response.data)),

      tap(newProduct => {

        this.updateCache([
          ...this.products,
          newProduct
        ]);

      })
    );
  }

  // =====================================
  // UPDATE PRODUCT
  // =====================================

  updateProduct(
    mongoId: string,
    product: Partial<Omit<Product, 'id' | 'mongoId'>>
  ): Observable<Product> {

    return this.http.put<ProductApiResponse<ProductApiItem>>(
      `${this.apiUrl}/${mongoId}`,
      product,
      {
        headers: this.getHeaders()
      }
    ).pipe(

      map(response => this.mapProduct(response.data)),

      tap(updatedProduct => {

        const updatedProducts = this.products.map(item =>
          item.mongoId === mongoId ? updatedProduct : item
        );

        this.updateCache(updatedProducts);

      })
    );
  }

  // =====================================
  // DELETE PRODUCT
  // =====================================

  deleteProduct(mongoId: string): Observable<void> {

    return this.http.delete<ProductApiResponse<unknown>>(
      `${this.apiUrl}/${mongoId}`,
      {
        headers: this.getHeaders()
      }
    ).pipe(

      map(() => undefined),

      tap(() => {

        this.updateCache(
          this.products.filter(item => item.mongoId !== mongoId)
        );

      })
    );
  }

  // =====================================
  // CLEAR IN-MEMORY CACHE
  // =====================================

  clearCache(): void {
    this.products = [];
    this.productsLoaded = false;
  }

  // =====================================
  // UPDATE INVENTORY STOCK
  // =====================================

  updateInventoryStock(
    mongoId: string,
    stock: number
  ): Observable<Product> {

    return this.http.put<ProductApiResponse<ProductApiItem>>(
      `${environment.apiUrl}/inventory/${mongoId}`,
      { stock },
      {
        headers: this.getHeaders()
      }
    ).pipe(

      map(response => this.mapProduct(response.data)),

      tap(updatedProduct =>

        this.updateCache(
          this.products.map(product =>
            product.mongoId === mongoId
              ? updatedProduct
              : product
          )
        )

      )
    );
  }

  // =====================================
  // CREATE PACKAGING
  // EXISTING API - UNCHANGED
  // =====================================

  createPackaging(
    productId: string,
    numberOfPacks: number
  ): Observable<PackagingResponse> {

    return this.http.post<PackagingResponse>(
      `${environment.apiUrl}/inventory/package`,
      {
        productId,
        numberOfPacks
      },
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // GET PACKAGING HISTORY
  // EXISTING API - UNCHANGED
  // =====================================

  getPackagingHistory(): Observable<PackagingHistoryResponse> {

    return this.http.get<PackagingHistoryResponse>(
      `${environment.apiUrl}/inventory/packaging`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // GET RAW BULK STOCK
  // EXISTING API - UNCHANGED
  // =====================================

  getBulkStock(): Observable<BulkStockResponse> {

    return this.http.get<BulkStockResponse>(
      `${environment.apiUrl}/bulk-stock`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // CREATE BULK PURCHASE
  // =====================================

  createBulkPurchase(
    purchase: CreateBulkPurchaseRequest
  ): Observable<BulkPurchaseResponse> {

    return this.http.post<BulkPurchaseResponse>(
      `${environment.apiUrl}/bulk-purchase`,
      purchase,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // GET BULK PURCHASE HISTORY
  // =====================================

  getBulkPurchases(): Observable<BulkPurchaseHistoryResponse> {

    return this.http.get<BulkPurchaseHistoryResponse>(
      `${environment.apiUrl}/bulk-purchase`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // UPDATE BULK PURCHASE
  // =====================================

  updateBulkPurchase(
    id: string,
    purchase: Partial<CreateBulkPurchaseRequest>
  ): Observable<BulkPurchaseResponse> {

    return this.http.put<BulkPurchaseResponse>(
      `${environment.apiUrl}/bulk-purchase/${id}`,
      purchase,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // DELETE BULK PURCHASE
  // =====================================

  deleteBulkPurchase(
    id: string
  ): Observable<{
    message: string;
    data: {
      deletedPurchase: BulkPurchase;
      bulkStock: BulkStockItem | null;
    };
  }> {

    return this.http.delete<{
      message: string;
      data: {
        deletedPurchase: BulkPurchase;
        bulkStock: BulkStockItem | null;
      };
    }>(
      `${environment.apiUrl}/bulk-purchase/${id}`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // CREATE RAW STOCK ADJUSTMENT
  // =====================================

  adjustBulkStock(
    bulkStockId: string,
    adjustment: CreateBulkStockAdjustmentRequest
  ): Observable<BulkStockAdjustmentResponse> {

    return this.http.post<BulkStockAdjustmentResponse>(
      `${environment.apiUrl}/bulk-purchase/adjustment/${bulkStockId}`,
      adjustment,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // UPDATE PACKAGED STOCK
  // EXISTING API - UNCHANGED
  // =====================================

  updatePackagedStock(
    productId: string,
    stock: number
  ) {

    return this.http.patch(
      `${environment.apiUrl}/inventory/${productId}/packaged-stock`,
      { stock },
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // CREATE MULTIPLE BULK PURCHASES
  // =====================================

  createMultipleBulkPurchases(
    purchase: CreateMultipleBulkPurchaseRequest
  ): Observable<{
    message: string;
    data?: unknown;
  }> {

    return this.http.post<{
      message: string;
      data?: unknown;
    }>(
      `${environment.apiUrl}/bulk-purchase/multiple`,
      purchase,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // GET CURRENT PACKAGED INVENTORY
  // EXISTING API - UNCHANGED
  // =====================================

  getInventory(): Observable<InventoryResponse> {

    return this.http.get<InventoryResponse>(
      `${environment.apiUrl}/inventory`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // GET PACKING MANAGEMENT DATA
  // SINGLE API REQUEST
  // =====================================

  getPackingManagementData(
    fromDate: string,
    toDate: string
  ): Observable<PackingManagementDataResponse> {

    const params: Record<string, string> = {
      fromDate,
      toDate,
      timezoneOffset: String(
        new Date().getTimezoneOffset()
      )
    };

    return this.http.get<PackingManagementApiResponse>(
      `${environment.apiUrl}/inventory/packing-management`,
      {
        headers: this.getHeaders(),
        params
      }
    ).pipe(

      // Map backend product objects using existing mapper
      map(response => {

        const mappedProducts = (response.products || []).map(
          product => this.mapProduct(product)
        );

        return {
          message: response.message,

          products: mappedProducts,

          rawStock: response.rawStock || [],

          rawStockSummary: response.rawStockSummary || {
            totalProducts: 0,
            totalAvailableGrams: 0,
            totalAvailableKg: 0,
            totalStockValue: 0
          },

          packedInventory: response.packedInventory || [],

          inventorySummary: response.inventorySummary || {
            totalProducts: 0,
            totalPacks: 0,
            totalAvailablePacks: 0,
            totalBatches: 0,
            totalAvailableGrams: 0
          },

          packingHistory: response.packingHistory || [],

          reportSummary: response.reportSummary || {
            totalBatches: 0,
            totalPacks: 0,
            totalGramsUsed: 0,
            totalPackagingCost: 0
          }
        };
      }),

      // Keep existing product cache behavior
      tap(response => {
        this.updateCache(response.products);
      })
    );
  }

  // =====================================
  // GET FILTERED PACKAGING HISTORY
  // EXISTING API - PRESERVED FOR OTHER PAGES
  // =====================================

  getPackagingHistoryFiltered(
    fromDate?: string,
    toDate?: string
  ): Observable<PackagingHistoryResponse> {

    const params: Record<string, string> = {};

    if (fromDate && toDate) {

      params['fromDate'] = fromDate;
      params['toDate'] = toDate;

      params['timezoneOffset'] = String(
        new Date().getTimezoneOffset()
      );
    }

    return this.http.get<PackagingHistoryResponse>(
      `${environment.apiUrl}/inventory/packaging`,
      {
        headers: this.getHeaders(),
        params
      }
    );
  }

}
