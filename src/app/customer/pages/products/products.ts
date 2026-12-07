
import { Component, computed, DOCUMENT, Inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Product, ProductService } from '../../../core/services/product';
import { CategoryService } from '../../../core/services/category';
import { Cart as CartService } from '../../../core/services/cart';
import { Toast } from '../../../core/services/toast';
import { Wishlist } from '../../../core/services/wishlist';
import { Title, Meta } from '@angular/platform-browser';
import { CountUp } from '../../../shared/directives/count-up';
import { Bump } from '../../../shared/directives/bump';
interface ProductGroup {
  key: string;
  name: string;
  category: string;
  variants: Product[];
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [RouterLink, CountUp, Bump],
  templateUrl: './products.html',
  styleUrl: './products.scss'
})
export class Products {

  products = signal<Product[]>([]);
  cartActionCount = signal(0);

  // Multiple category selection.
  selectedCategories = signal<string[]>(['All Products']);

  quantities: Record<number, number> = {};

  // Stores the selected weight variant for each product group.
  selectedVariants: Record<string, number> = {};

  constructor(
    private productService: ProductService,
    private categoryService: CategoryService,
    private cartService: CartService,
    private toastService: Toast,
    private wishlistService: Wishlist,
  private titleService: Title,
    private metaService: Meta,
    @Inject(DOCUMENT) private document: Document
  ) {
    this.loadProducts();
     this.updateSeo();
  }

  private updateSeo(): void {
  const selected = this.selectedCategories();

  const categoryName = selected.includes('All Products')
    ? ''
    : selected.join(', ');

  const pageTitle = categoryName
    ? `Buy ${categoryName} Online | RATASREE NUTRIX`
    : 'Premium Dry Fruits Online | RATASREE NUTRIX';

  const description = categoryName
    ? `Explore premium ${categoryName} at RATASREE NUTRIX. Discover quality dry fruits, multiple pack sizes and convenient online shopping.`
    : 'Shop premium almonds, cashews, pistachios, dates, raisins and walnuts online at RATASREE NUTRIX. Explore quality dry fruits at great prices.';

  const canonicalUrl = 'https://www.ratasreenutrix.com/products';

  this.titleService.setTitle(pageTitle);

  this.metaService.updateTag({
    name: 'description',
    content: description
  });

  this.metaService.updateTag({
    property: 'og:title',
    content: pageTitle
  });

  this.metaService.updateTag({
    property: 'og:description',
    content: description
  });

  this.metaService.updateTag({
    property: 'og:url',
    content: canonicalUrl
  });

  this.metaService.updateTag({
    property: 'og:type',
    content: 'website'
  });

  this.metaService.updateTag({
    name: 'twitter:card',
    content: 'summary'
  });

  let canonical = this.document.querySelector(
    'link[rel="canonical"]'
  ) as HTMLLinkElement | null;

  if (!canonical) {
    canonical = this.document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    this.document.head.appendChild(canonical);
  }

  canonical.href = canonicalUrl;
}
  // Available categories.
  get categories(): string[] {
    return [
      'All Products',
      ...this.categoryService
        .getCategories()
        .filter(category => category.active)
        .map(category => category.name)
    ];
  }

  // Load all active products from the existing API.
  loadProducts(): void {
    this.productService.getActiveProducts().subscribe({
      next: (products: Product[]) => {
        this.products.set(
          products.filter(product => product.active)
        );

        this.selectedVariants = {};
        this.quantities = {};
      },
      error: () => {
        this.products.set([]);
        this.toastService.error(
          'Unable to load products. Please try again.'
        );
      }
    });
  }

  // Convert weight into grams for sorting.
  private getWeightInGrams(weight: string): number {
    const normalizedWeight = String(weight)
      .toLowerCase()
      .replace(/\s/g, '');

    if (normalizedWeight.includes('kg')) {
      return (parseFloat(normalizedWeight) || 0) * 1000;
    }

    if (normalizedWeight.includes('g')) {
      return parseFloat(normalizedWeight) || 0;
    }

    return Number.MAX_SAFE_INTEGER;
  }

  // Group different weights of the same product.
  groupedProducts = computed<ProductGroup[]>(() => {
    const grouped = new Map<string, Product[]>();

    for (const product of this.products()) {
      const normalizedName = product.name
        .trim()
        .toLowerCase();

      const normalizedCategory = product.category
        .trim()
        .toLowerCase();

      const key = `${normalizedCategory}::${normalizedName}`;

      if (!grouped.has(key)) {
        grouped.set(key, []);
      }

      grouped.get(key)!.push(product);
    }

    return Array.from(grouped.entries()).map(([key, variants]) => {
      const sortedVariants = [...variants].sort(
        (a, b) =>
          this.getWeightInGrams(a.weight) -
          this.getWeightInGrams(b.weight)
      );

      return {
        key,
        name: sortedVariants[0].name,
        category: sortedVariants[0].category,
        variants: sortedVariants
      };
    });
  });

  // Stock priority: In Stock → Limited Stock → Out of Stock.
  getStockPriority(product: Product): number {
    const stock = this.getAvailableQuantity(product);

    if (stock > 5) {
      return 1;
    }

    if (stock > 0) {
      return 2;
    }

    return 3;
  }

  // Filter categories and sort stock for all products.
  filteredProducts = computed<ProductGroup[]>(() => {
    const selected = this.selectedCategories();

    let groups = this.groupedProducts();

    if (!selected.includes('All Products')) {
      groups = groups.filter(group =>
        selected.includes(group.category)
      );
    }

    return [...groups].sort((a, b) => {
      const productA = this.getSelectedProduct(a);
      const productB = this.getSelectedProduct(b);

      return (
        this.getStockPriority(productA) -
        this.getStockPriority(productB)
      );
    });
  });

  // Select or deselect categories.
 selectCategory(category: string): void {
  if (category === 'All Products') {
    this.selectedCategories.set(['All Products']);
    this.updateSeo();
    return;
  }

  const current = this.selectedCategories()
    .filter(item => item !== 'All Products');

  if (current.includes(category)) {
    const updated = current.filter(item => item !== category);

    this.selectedCategories.set(
      updated.length ? updated : ['All Products']
    );
  } else {
    this.selectedCategories.set([...current, category]);
  }

  this.updateSeo();
}
  // Get the currently selected weight variant.
  getSelectedProduct(group: ProductGroup): Product {
    const selectedId = this.selectedVariants[group.key];

    if (selectedId !== undefined) {
      const selected = group.variants.find(
        product => product.id === selectedId
      );

      if (selected) {
        return selected;
      }
    }

    // Prefer an available weight by default.
    return (
      group.variants.find(
        product => this.getAvailableQuantity(product) > 0
      ) || group.variants[0]
    );
  }

  // Select a weight without changing the original product record.
  selectWeight(group: ProductGroup, product: Product): void {
    if (this.getAvailableQuantity(product) <= 0) {
      this.toastService.warning('This pack size is currently out of stock.');
      return;
    }

    this.selectedVariants = {
      ...this.selectedVariants,
      [group.key]: product.id
    };
  }

  // Quantity.
  getQuantity(product: Product): number {
    return this.quantities[product.id] || 1;
  }

  increaseQuantity(product: Product): void {
    const quantity = this.getQuantity(product);
    const available = this.getAvailableQuantity(product);

    if (quantity < available) {
      this.quantities = {
        ...this.quantities,
        [product.id]: quantity + 1
      };
    } else {
      this.toastService.warning(
        `Only ${available} pack(s) are available.`
      );
    }
  }

  decreaseQuantity(product: Product): void {
    const quantity = this.getQuantity(product);

    if (quantity > 1) {
      this.quantities = {
        ...this.quantities,
        [product.id]: quantity - 1
      };
    }
  }

  // Stock - existing stock calculation retained.
  getAvailableQuantity(product: Product): number {
    return Math.max(0, Number(product.stock) || 0);
  }

  getStockStatus(product: Product): string {
    const available = this.getAvailableQuantity(product);

    if (available <= 0) return 'Out of Stock';
    if (available <= 5) return 'Limited Stock';

    return 'In Stock';
  }

  // Price calculations.
  getTotalPrice(product: Product): number {
    return product.price * this.getQuantity(product);
  }

  getTotalOldPrice(product: Product): number {
    return product.oldPrice * this.getQuantity(product);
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

  // Add the exact selected variant to the existing cart.
  addToCart(product: Product): void {
    const quantity = this.getQuantity(product);
    const available = this.getAvailableQuantity(product);

    if (available <= 0) {
      this.toastService.warning(
        'Sorry, this product is out of stock.'
      );
      return;
    }

    if (quantity > available) {
      this.toastService.warning(
        `Only ${available} pack(s) are available.`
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
      quantity
    });

    if (result.success) {
      this.cartActionCount.update(count => count + 1);
      this.toastService.success(result.message);

      this.quantities = {
        ...this.quantities,
        [product.id]: 1
      };
    } else {
      this.toastService.warning(result.message);
    }
  }

  // Wishlist.
  toggleWishlist(productId: number, event: Event): void {
    event.stopPropagation();

    const product = this.products().find(
      item => item.id === productId
    );

    if (!product) return;

    const alreadyWishlisted =
      this.wishlistService.isInWishlist(productId);

    this.wishlistService.toggleWishlist(product);

    if (alreadyWishlisted) {
      this.toastService.success(
        'Product removed from wishlist.'
      );
    } else {
      this.toastService.success(
        'Product added to wishlist.'
      );
    }
  }

  isWishlisted(productId: number): boolean {
    return this.wishlistService.isInWishlist(productId);
  }
}
