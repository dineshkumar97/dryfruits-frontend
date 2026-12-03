
import { Component, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';

import {
  Product,
  ProductService
} from '../../../core/services/product';

import { Cart as CartService } from '../../../core/services/cart';
import { Toast } from '../../../core/services/toast';
import { StoreSettingsService } from '../../../core/services/store-settings';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [
    DecimalPipe,
    RouterLink
  ],
  templateUrl: './product-details.html',
  styleUrl: './product-details.scss'
})
export class ProductDetails {

  // =====================================
  // SIGNALS
  // =====================================

  product = signal<Product | null>(null);

  quantity = signal(1);

  isLoading = signal(true);

  storeName = signal('RATA SREE');

  // =====================================
  // CONSTRUCTOR
  // =====================================

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private cartService: CartService,
    private toastService: Toast,
    private storeSettingsService: StoreSettingsService
  ) {

    this.loadProduct();

    this.loadStoreSettings();
  }

  // =====================================
  // LOAD PRODUCT
  // =====================================

  loadProduct(): void {

    const productId =
      this.route.snapshot.paramMap.get('id');

    if (!productId) {

      this.isLoading.set(false);

      return;
    }

    this.productService.getActiveProducts().subscribe({

      next: (products: Product[]) => {

        const selectedProduct = products.find(item =>
          String(item.id) === productId ||
          String(item.mongoId) === productId
        );

        this.product.set(selectedProduct ?? null);

        // Restore existing cart quantity
        if (selectedProduct) {

          const existingItem =
            this.cartService.getCartItems().find(cartItem =>
              cartItem.productId === selectedProduct.id &&
              cartItem.weight === selectedProduct.weight
            );

          if (existingItem) {

            this.quantity.set(existingItem.quantity);

          } else {

            this.quantity.set(1);

          }
        }

        this.isLoading.set(false);
      },

      error: (error) => {

        console.error('Unable to load product:', error);

        this.isLoading.set(false);

        this.toastService.error(
          'Unable to load product details.'
        );
      }

    });
  }

  // =====================================
  // LOAD STORE SETTINGS
  // =====================================

  loadStoreSettings(): void {

    this.storeSettingsService.getStoreSettings().subscribe({

      next: (response) => {

        if (response.success && response.data?.storeName) {

          this.storeName.set(response.data.storeName);

        }

      },

      error: (error) => {

        console.error(
          'Unable to load store settings:',
          error
        );

      }

    });
  }

  // =====================================
  // AVAILABLE STOCK
  // =====================================

  getAvailableQuantity(): number {

    return Math.max(
      0,
      Number(this.product()?.stock) || 0
    );
  }

  // =====================================
  // INCREASE QUANTITY
  // =====================================

  increaseQuantity(): void {

    if (
      this.quantity() < this.getAvailableQuantity()
    ) {

      this.quantity.update(value => value + 1);

      this.syncCartQuantity();

    } else {

      this.toastService.warning(
        `Only ${this.getAvailableQuantity()} pack(s) are available.`
      );

    }
  }

  // =====================================
  // DECREASE QUANTITY
  // =====================================

  decreaseQuantity(): void {

    if (this.quantity() > 1) {

      this.quantity.update(value => value - 1);

      this.syncCartQuantity();

    }

  }

  // =====================================
  // ADD TO CART
  // =====================================

  addToCart(): void {

    const product = this.product();

    if (!product) return;

    const available = this.getAvailableQuantity();

    if (
      available <= 0 ||
      this.quantity() > available
    ) {

      this.toastService.warning(
        'Product is currently unavailable.'
      );

      return;
    }

    const result = this.cartService.addToCart({

      productId: product.id,

      mongoId: product.mongoId,

      name: product.name,

      image: product.image,

      category: product.category,

      weight: product.weight,

      price: product.price,

      oldPrice: product.oldPrice,

      quantity: this.quantity()

    });

    if (result.success) {

      this.toastService.success(result.message);

    } else {

      this.toastService.warning(result.message);

    }
  }

  // =====================================
  // CHECK PRODUCT IN CART
  // =====================================

  isProductInCart(): boolean {

    const product = this.product();

    if (!product) return false;

    return this.cartService.getCartItems().some(item =>
      item.productId === product.id &&
      item.weight === product.weight
    );
  }

  // =====================================
  // SYNC CART QUANTITY
  // =====================================

  syncCartQuantity(): void {

    const product = this.product();

    if (
      !product ||
      !this.isProductInCart()
    ) {
      return;
    }

    const result = this.cartService.updateQuantity(
      product.id,
      product.weight,
      this.quantity()
    );

    if (!result.success) {

      this.toastService.warning(result.message);

    }
  }

  // =====================================
  // HANDLE CART ACTION
  // =====================================

  handleCartAction(): void {

    if (this.isProductInCart()) {

      this.router.navigate(['/cart']);

      return;
    }

    const product = this.product();

    if (!product) return;

    const available = this.getAvailableQuantity();

    if (
      available <= 0 ||
      this.quantity() > available
    ) {

      this.toastService.warning(
        'Product is currently unavailable.'
      );

      return;
    }

    const result = this.cartService.addToCart({

      productId: product.id,

      mongoId: product.mongoId,

      name: product.name,

      image: product.image,

      category: product.category,

      weight: product.weight,

      price: product.price,

      oldPrice: product.oldPrice,

      quantity: this.quantity()

    });

    if (result.success) {

      this.toastService.success(result.message);

      this.router.navigate(['/cart']);

    } else {

      this.toastService.warning(result.message);

    }
  }

  // =====================================
  // DISCOUNT PERCENTAGE
  // =====================================

  getDiscountPercentage(): number {

    const product = this.product();

    if (
      !product ||
      product.oldPrice <= product.price ||
      product.oldPrice <= 0
    ) {
      return 0;
    }

    return Math.round(
      (
        (product.oldPrice - product.price) /
        product.oldPrice
      ) * 100
    );
  }

  // =====================================
  // TOTAL PRICE
  // =====================================

  getTotalPrice(): number {

    return (
      (this.product()?.price ?? 0) *
      this.quantity()
    );
  }

  // =====================================
  // TOTAL SAVINGS
  // =====================================

  getTotalSavings(): number {

    const product = this.product();

    if (!product) return 0;

    return Math.max(
      0,
      product.oldPrice - product.price
    ) * this.quantity();
  }

}
