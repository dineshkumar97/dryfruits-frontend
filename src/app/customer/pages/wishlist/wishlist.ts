
import { Component, computed, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Cart as CartService } from '../../../core/services/cart';
import { ProductService, type Product } from '../../../core/services/product';
import { Wishlist as WishlistService } from '../../../core/services/wishlist';
import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';
import { Bump } from '../../../shared/directives/bump';


@Component({
  selector: 'app-wishlist',
  standalone: true,
  imports: [RouterLink, CountUp,Bump],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.scss'
})
export class Wishlist implements OnInit {
  cartActionCount = signal(0);

  constructor(
    private cartService: CartService,
    private wishlistService: WishlistService,
    private toastService: Toast,
    private productService: ProductService
  ) { }

  ngOnInit(): void {
    this.productService.getActiveProducts().subscribe({
      next: (latestProducts) => {
        this.wishlistService.refreshProductStock(latestProducts);
      },
      error: (error) => {
        console.error('Unable to refresh wishlist stock:', error);
      }
    });
  }

  // Get wishlist products
  wishlistProducts = computed(() =>
    this.wishlistService.products()
  );

  // Get available stock
  getAvailableQuantity(product: Product): number {
    return Math.max(0, Number(product.stock) || 0);
  }

  // Check stock availability
  isOutOfStock(product: Product): boolean {
    return this.getAvailableQuantity(product) <= 0;
  }

  // Remove product
  removeFromWishlist(productId: number): void {
    this.wishlistService.removeFromWishlist(productId);
    this.toastService.success('Product removed from wishlist.');
  }

  // Add product to cart
  addToCart(product: Product): void {

    const available = this.getAvailableQuantity(product);

    if (available <= 0) {
      this.toastService.warning(
        'Sorry, this product is out of stock.'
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
      quantity: 1,
      oldPrice: product.oldPrice
    });

    if (result.success) {
        this.cartActionCount.update(count => count + 1);
      this.toastService.success(result.message);
    } else {
      this.toastService.warning(result.message);
    }
  }
 
  quantities: Record<number, number> = {};

  getStockStatus(product: Product): string {
    const available = this.getAvailableQuantity(product);

    if (available <= 0) return 'Out of Stock';
    if (available <= 5) return 'Limited Stock';

    return 'In Stock';
  }

    getDiscountPercentage(product: Product): number {
    if (product.oldPrice <= 0) return 0;

    return Math.round(
      ((product.oldPrice - product.price) / product.oldPrice) * 100
    );
  }

   getSavings(product: Product): number {
    return this.getTotalOldPrice(product) - this.getTotalPrice(product);
  }
   getTotalPrice(product: Product): number {
    return product.price * this.getQuantity(product);
  }

  getTotalOldPrice(product: Product): number {
    return product.oldPrice * this.getQuantity(product);
  }

    getQuantity(product: Product): number {
    return this.quantities[product.id] || 1;
  }


}
