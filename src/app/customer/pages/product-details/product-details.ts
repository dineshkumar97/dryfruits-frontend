
import {
  Component,
  signal,
  Inject,
  DOCUMENT
} from '@angular/core';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';

import {
  Product,
  ProductService
} from '../../../core/services/product';

import { Cart as CartService } from '../../../core/services/cart';
import { Toast } from '../../../core/services/toast';
import { StoreSettingsService } from '../../../core/services/store-settings';
import { CountUp } from '../../../shared/directives/count-up';
import { Bump } from '../../../shared/directives/bump';
import { Reveal } from '../../../shared/directives/reveal';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [
    RouterLink,
    CountUp,
    Bump,
    Reveal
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

  private readonly websiteUrl =
    'https://www.ratasreenutrix.com';

  private productRouteId: string | null = null;

  // =====================================
  // CONSTRUCTOR
  // =====================================

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private cartService: CartService,
    private toastService: Toast,
    private storeSettingsService: StoreSettingsService,
    private titleService: Title,
    private metaService: Meta,
    @Inject(DOCUMENT) private document: Document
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

    this.productRouteId = productId;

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

        if (selectedProduct) {

          // Update SEO after product is loaded.
          this.updateProductSeo(selectedProduct);

          // Restore existing cart quantity.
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
  // PRODUCT SEO
  // =====================================

  private updateProductSeo(product: Product): void {

    const productName = product.name;

    const productWeight = product.weight;

    const productTitle =
      `Buy ${productName} ${productWeight} Online | RATASREE NUTRIX`;

  const productDescription = product.description?.trim()
  ? `${product.description.trim()} Shop online at RATASREE NUTRIX.`
  : `Buy ${productName} ${productWeight} online at RATASREE NUTRIX. Explore premium quality dry fruits at great prices.`;
    const description = productDescription.slice(0, 160);

    const productUrl =
      `${this.websiteUrl}/product-details/${encodeURIComponent(
        this.productRouteId || String(product.mongoId || product.id)
      )}`;

    const productImage = product.image
      ? new URL(product.image, this.websiteUrl).href
      : `${this.websiteUrl}/favicon.ico`;

    // Browser page title.
    this.titleService.setTitle(productTitle);

    // Meta description.
    this.metaService.updateTag({
      name: 'description',
      content: description
    });

    // Open Graph tags.
    this.metaService.updateTag({
      property: 'og:title',
      content: productTitle
    });

    this.metaService.updateTag({
      property: 'og:description',
      content: description
    });

    this.metaService.updateTag({
      property: 'og:url',
      content: productUrl
    });

    this.metaService.updateTag({
      property: 'og:type',
      content: 'product'
    });

    this.metaService.updateTag({
      property: 'og:image',
      content: productImage
    });

    this.metaService.updateTag({
      property: 'og:site_name',
      content: 'RATASREE NUTRIX'
    });

    // Twitter tags.
    this.metaService.updateTag({
      name: 'twitter:card',
      content: 'summary_large_image'
    });

    this.metaService.updateTag({
      name: 'twitter:title',
      content: productTitle
    });

    this.metaService.updateTag({
      name: 'twitter:description',
      content: description
    });

    this.metaService.updateTag({
      name: 'twitter:image',
      content: productImage
    });

    // Canonical URL.
    this.updateCanonicalUrl(productUrl);

    // Google Product structured data.
    this.updateProductSchema(
      product,
      productTitle,
      description,
      productUrl,
      productImage
    );
  }

  // =====================================
  // CANONICAL URL
  // =====================================

  private updateCanonicalUrl(url: string): void {

    let canonical = this.document.querySelector(
      'link[rel="canonical"]'
    ) as HTMLLinkElement | null;

    if (!canonical) {

      canonical = this.document.createElement('link');

      canonical.setAttribute('rel', 'canonical');

      this.document.head.appendChild(canonical);
    }

    canonical.href = url;
  }

  // =====================================
  // PRODUCT JSON-LD SCHEMA
  // =====================================

  private updateProductSchema(
    product: Product,
    productTitle: string,
    description: string,
    productUrl: string,
    productImage: string
  ): void {

    const schema = {
      '@context': 'https://schema.org/',
      '@type': 'Product',

      name: `${product.name} ${product.weight}`,

      description: description,

      image: [
        productImage
      ],

      sku: String(product.mongoId || product.id),

      category: product.category,

      brand: {
        '@type': 'Brand',
        name: 'RATASREE NUTRIX'
      },

      offers: {
        '@type': 'Offer',

        url: productUrl,

        priceCurrency: 'INR',

        price: Number(product.price).toFixed(2),

        availability: this.getAvailableQuantityFor(product) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',

        itemCondition: 'https://schema.org/NewCondition'
      }
    };

    let schemaScript = this.document.getElementById(
      'product-jsonld'
    ) as HTMLScriptElement | null;

    if (!schemaScript) {

      schemaScript = this.document.createElement('script');

      schemaScript.id = 'product-jsonld';

      schemaScript.type = 'application/ld+json';

      this.document.head.appendChild(schemaScript);
    }

    schemaScript.textContent = JSON.stringify(schema);
  }

  private getAvailableQuantityFor(product: Product): number {

    return Math.max(
      0,
      Number(product.stock) || 0
    );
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
