import { Injectable, signal, computed, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Product } from './product';

@Injectable({
  providedIn: 'root'
})
export class Wishlist {

  private readonly storageKey = 'ratasree_wishlist';

  private readonly isBrowser: boolean;

  private wishlistItems = signal<Product[]>([]);

  products = this.wishlistItems.asReadonly();

  wishlistCount = computed(() => this.wishlistItems().length);

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      this.wishlistItems.set(this.loadWishlist());
    }
  }

  // =====================================
  // LOAD WISHLIST
  // =====================================

  private loadWishlist(): Product[] {

    if (!this.isBrowser) return [];

    try {
      const savedWishlist = localStorage.getItem(this.storageKey);

      return savedWishlist
        ? JSON.parse(savedWishlist) as Product[]
        : [];

    } catch (error) {

      console.error('Unable to load wishlist:', error);

      return [];
    }
  }

  // =====================================
  // SAVE WISHLIST
  // =====================================

  private saveWishlist(): void {

    if (!this.isBrowser) return;

    try {

      localStorage.setItem(
        this.storageKey,
        JSON.stringify(this.wishlistItems())
      );

    } catch (error) {

      console.error('Unable to save wishlist:', error);

    }
  }

  // =====================================
  // CHECK WISHLIST
  // =====================================

  isInWishlist(productId: number): boolean {

    return this.wishlistItems().some(
      product => product.id === productId
    );
  }

  // =====================================
  // ADD TO WISHLIST
  // =====================================

  addToWishlist(product: Product): void {

    if (this.isInWishlist(product.id)) return;

    this.wishlistItems.update(items => [
      ...items,
      product
    ]);

    this.saveWishlist();
  }

  // =====================================
  // REMOVE FROM WISHLIST
  // =====================================

  removeFromWishlist(productId: number): void {

    this.wishlistItems.update(items =>
      items.filter(product => product.id !== productId)
    );

    this.saveWishlist();
  }

  // =====================================
  // TOGGLE WISHLIST
  // =====================================

  toggleWishlist(product: Product): void {

    if (this.isInWishlist(product.id)) {

      this.removeFromWishlist(product.id);

    } else {

      this.addToWishlist(product);

    }
  }

  // =====================================
  // CLEAR WISHLIST
  // =====================================

  clearWishlist(): void {

    this.wishlistItems.set([]);

    this.saveWishlist();
  }

refreshProductStock(latestProducts: Product[]): void {
  const latestByMongoId = new Map(
    latestProducts
      .filter(product => product.mongoId)
      .map(product => [product.mongoId!, product])
  );

  this.wishlistItems.update(items =>
    items.map(savedProduct => {
      const latestProduct = savedProduct.mongoId
        ? latestByMongoId.get(savedProduct.mongoId)
        : undefined;

      return latestProduct
        ? { ...savedProduct, ...latestProduct }
        : savedProduct;
    })
  );

  this.saveWishlist();
}

}