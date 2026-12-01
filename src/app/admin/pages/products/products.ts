
import {
  Component,
  Inject,
  signal,
  computed,
  PLATFORM_ID
} from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';

import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Product,
  ProductService
} from '../../../core/services/product';

import {
  CategoryService,
  StoreCategory,
  CategoryApiItem
} from '../../../core/services/category';

import { Toast } from '../../../core/services/toast';

// =====================================
// PRODUCT FORM TYPE
// =====================================

type ProductFormGroup = FormGroup<{
  name: FormControl<string>;
  category: FormControl<string>;
  image: FormControl<string>;
  description: FormControl<string>;
  weight: FormControl<string>;
  price: FormControl<number>;
  oldPrice: FormControl<number>;
  active: FormControl<boolean>;
}>;

// =====================================
// ORIGINAL PRICE VALIDATOR
// =====================================

const priceValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {

  const price = Number(control.get('price')?.value);
  const oldPrice = Number(control.get('oldPrice')?.value);

  if (!price || !Number.isFinite(oldPrice)) {
    return null;
  }

  return oldPrice >= price
    ? null
    : { invalidPrice: true };
};

// =====================================
// PRODUCTS COMPONENT
// =====================================

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    DecimalPipe
  ],
  templateUrl: './products.html',
  styleUrl: './products.scss'
})
export class Products {

  private readonly isBrowser: boolean;

  // =====================================
  // PRODUCT SIGNALS
  // =====================================

  products = signal<Product[]>([]);

  // Store complete Category Master objects
  categories = signal<CategoryApiItem[]>([]);

  searchTerm = signal('');
  selectedCategory = signal('All');

  isLoading = signal(false);
  isSaving = signal(false);

  // =====================================
  // DELETE MODAL SIGNALS
  // =====================================

  showDeleteModal = signal(false);
  productToDelete = signal<Product | null>(null);
  isDeleting = signal(false);

  // =====================================
  // FILTER PRODUCTS
  // =====================================

  filteredProducts = computed(() => {

    const search = this.searchTerm().toLowerCase().trim();
    const category = this.selectedCategory();

    return this.products().filter(product => {

      const matchesSearch =
        product.name.toLowerCase().includes(search);

      const matchesCategory =
        category === 'All' || product.category === category;

      return matchesSearch && matchesCategory;
    });
  });

  // =====================================
  // SUMMARY CARDS
  // =====================================

  totalProducts = computed(
    () => this.products().length
  );

  availableProducts = computed(
    () => this.products().filter(product => product.active).length
  );

  inactiveProducts = computed(
    () => this.products().filter(product => !product.active).length
  );

  // =====================================
  // PRODUCT FORM STATE
  // =====================================

  isFormOpen = false;
  isEditing = false;
  editingId: string | null = null;

  productForm!: ProductFormGroup;

  // =====================================
  // CONSTRUCTOR
  // =====================================

  constructor(
    private fb: FormBuilder,
    private productService: ProductService,
    private categoryService: CategoryService,
    private toast: Toast,
    @Inject(PLATFORM_ID) platformId: object
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    this.productForm = this.fb.nonNullable.group({

      name: ['', [
        Validators.required,
        Validators.minLength(3)
      ]],

      category: ['', [
        Validators.required
      ]],

      image: [''],
      description: [''],

      weight: ['250g', [
        Validators.required,
        Validators.pattern(/^(50g|100g|250g|500g|1kg)$/)
      ]],

      price: [0, [
        Validators.required,
        Validators.min(1),
        Validators.pattern(/^\d+$/)
      ]],

      oldPrice: [0, [
        Validators.required,
        Validators.min(0),
        Validators.pattern(/^\d+$/)
      ]],

      active: [true]

    }, {
      validators: priceValidator
    });

    if (this.isBrowser) {
      this.loadCategories();
      this.loadProducts();
    }
  }

  // =====================================
  // NUMBER ONLY INPUT
  // =====================================

  allowNumberOnly(event: KeyboardEvent): void {

    const allowedKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Enter'
    ];

    if (
      allowedKeys.includes(event.key) ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }

    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  // =====================================
  // CATEGORY CHANGE
  // Auto-fill product fields from Category Master
  // =====================================

  onCategoryChange(): void {

    const selectedCategory =
      this.productForm.controls.category.value;

    const category = this.categories().find(
      item => item.name === selectedCategory
    );

    if (!category) {

      this.productForm.patchValue({
        name: '',
        description: '',
        image: ''
      });

      return;
    }

    this.productForm.patchValue({

      name: category.name,
      description: category.description || '',
      image: category.image || ''

    });
  }

  // =====================================
  // IMAGE PREVIEW ERROR
  // =====================================

  onPreviewError(event: Event): void {

    const image = event.target as HTMLImageElement;
    image.style.display = 'none';
  }

  // =====================================
  // LOAD CATEGORIES
  // Keep complete API objects
  // =====================================

  loadCategories(): void {

    if (!this.isBrowser) return;

    this.categoryService.getAdminCategories().subscribe({

      next: (response: StoreCategory[]) => {

        const activeCategories:any = response.filter(
          category => category.active
        );

        // Do not map objects into strings.
        this.categories.set(activeCategories);

        // Set default category only when opening Add Product.
        if (
          this.isFormOpen &&
          !this.isEditing &&
          !this.productForm.controls.category.value &&
          activeCategories.length
        ) {

          const firstCategory = activeCategories[0];

          this.productForm.patchValue({
            category: firstCategory.name,
            name: firstCategory.name,
            description: firstCategory.description || '',
            image: firstCategory.image || ''
          });
        }
      },

      error: (error: HttpErrorResponse) => {

        console.error('Unable to load categories:', error);

        this.toast.error(
          error.error?.message ||
          'Unable to load product categories.'
        );
      }
    });
  }

  // =====================================
  // LOAD PRODUCTS
  // =====================================

  loadProducts(): void {

    if (!this.isBrowser) return;

    this.isLoading.set(true);

    this.productService.getAdminProducts().subscribe({

      next: (products: Product[]) => {

        this.products.set(products);
        this.isLoading.set(false);
      },

      error: (error: HttpErrorResponse) => {

        console.error('Unable to load products:', error);

        this.isLoading.set(false);

        this.toast.error(
          error.error?.message ||
          'Unable to load products. Please try again.'
        );
      }
    });
  }

  // =====================================
  // ADD PRODUCT
  // =====================================

  addProduct(): void {

    this.isEditing = false;
    this.editingId = null;

    this.productForm.reset({

      name: '',
      category: '',
      image: '',
      description: '',
      weight: '250g',
      price: 0,
      oldPrice: 0,
      active: true

    });

    this.isFormOpen = true;

    // Load categories and auto-fill the first one.
    this.loadCategories();
  }

  // =====================================
  // EDIT PRODUCT
  // =====================================

  editProduct(product: Product): void {

    if (!product.mongoId) {

      this.toast.error(
        'Invalid product ID. Please reload products.'
      );

      return;
    }

    this.isEditing = true;
    this.editingId = product.mongoId;

    this.productForm.reset({

      name: product.name,
      category: product.category,
      image: product.image,
      description: product.description,
      weight: product.weight,
      price: product.price,
      oldPrice: product.oldPrice,
      active: product.active

    });

    this.isFormOpen = true;

    this.loadCategories();
  }

  // =====================================
  // SAVE PRODUCT
  // =====================================

  saveProduct(): void {

    if (this.productForm.invalid) {

      this.productForm.markAllAsTouched();

      this.toast.warning(
        'Please check all required product fields.'
      );

      return;
    }

    const formValue = this.productForm.getRawValue();

    const commonProductData = {

      name: formValue.name.trim(),
      category: formValue.category,
      image: formValue.image.trim(),
      description: formValue.description.trim(),
      weight: formValue.weight,
      price: formValue.price,
      oldPrice: formValue.oldPrice,
      active: formValue.active

    };

    this.isSaving.set(true);

    // =====================================
    // UPDATE PRODUCT
    // Do not update inventory fields.
    // =====================================

    if (this.isEditing && this.editingId !== null) {

      this.productService.updateProduct(
        this.editingId,
        commonProductData
      ).subscribe({

        next: (updatedProduct) => {

          this.products.update(products =>
            products.map(product =>
              product.mongoId === updatedProduct.mongoId
                ? updatedProduct
                : product
            )
          );

          this.isSaving.set(false);
          this.closeForm();

          this.toast.success(
            'Product updated successfully.'
          );
        },

        error: (error: HttpErrorResponse) => {
          this.handleSaveError(error);
        }
      });

    } else {

      // =====================================
      // CREATE PRODUCT
      // Temporary compatibility with existing
      // backend required fields.
      // =====================================

      this.productService.createProduct({

        ...commonProductData,

        purchaseCost: 0,
        stock: 0

      }).subscribe({

        next: (newProduct) => {

          this.products.update(products => [
            newProduct,
            ...products
          ]);

          this.isSaving.set(false);
          this.closeForm();

          this.toast.success(
            'Product created successfully.'
          );
        },

        error: (error: HttpErrorResponse) => {
          this.handleSaveError(error);
        }
      });
    }
  }

  // =====================================
  // HANDLE SAVE ERROR
  // =====================================

  private handleSaveError(error: HttpErrorResponse): void {

    console.error('Product save error:', error);

    this.isSaving.set(false);

    this.toast.error(
      error.error?.message ||
      'Unable to save product. Please try again.'
    );
  }

  // =====================================
  // OPEN DELETE CONFIRMATION
  // =====================================

  confirmDelete(product: Product): void {

    if (this.isDeleting()) return;

    this.productToDelete.set(product);
    this.showDeleteModal.set(true);
  }

  // =====================================
  // CANCEL DELETE
  // =====================================

  cancelDelete(): void {

    if (this.isDeleting()) return;

    this.showDeleteModal.set(false);
    this.productToDelete.set(null);
  }

  // =====================================
  // DELETE PRODUCT
  // =====================================

  deleteProduct(): void {

    const product = this.productToDelete();

    if (!product) return;

    if (!product.mongoId) {

      this.toast.error(
        'Product ID is missing. Please reload products.'
      );

      this.showDeleteModal.set(false);
      this.productToDelete.set(null);

      return;
    }

    if (this.isDeleting()) return;

    this.isDeleting.set(true);

    this.productService.deleteProduct(
      product.mongoId
    ).subscribe({

      next: () => {

        this.products.update(products =>
          products.filter(
            item => item.mongoId !== product.mongoId
          )
        );

        this.isDeleting.set(false);
        this.showDeleteModal.set(false);
        this.productToDelete.set(null);

        this.toast.success(
          'Product deleted successfully.'
        );
      },

      error: (error: HttpErrorResponse) => {

        console.error('Delete product error:', error);

        this.isDeleting.set(false);

        this.toast.error(
          error.error?.message ||
          'Unable to delete product. Please try again.'
        );
      }
    });
  }

  // =====================================
  // TOGGLE PRODUCT AVAILABILITY
  // =====================================

  toggleAvailability(product: Product): void {

    if (!product.mongoId) {

      this.toast.error(
        'Product ID is missing. Please reload products.'
      );

      return;
    }

    const updatedStatus = !product.active;

    this.productService.updateProduct(
      product.mongoId,
      {
        active: updatedStatus
      }
    ).subscribe({

      next: (updatedProduct) => {

        this.products.update(products =>
          products.map(item =>
            item.mongoId === updatedProduct.mongoId
              ? updatedProduct
              : item
          )
        );

        this.toast.success(
          updatedStatus
            ? 'Product activated successfully.'
            : 'Product deactivated successfully.'
        );
      },

      error: (error: HttpErrorResponse) => {

        console.error('Product status update error:', error);

        this.toast.error(
          error.error?.message ||
          'Unable to update product availability.'
        );
      }
    });
  }

  // =====================================
  // CLOSE ADD / EDIT POPUP
  // =====================================

  closeForm(): void {

    this.isFormOpen = false;
    this.isEditing = false;
    this.editingId = null;

    this.isSaving.set(false);

    this.productForm.reset({

      name: '',
      category: '',
      image: '',
      description: '',
      weight: '250g',
      price: 0,
      oldPrice: 0,
      active: true

    });
  }

}
