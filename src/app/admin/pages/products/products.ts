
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

import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Product,
  ProductService,
  ProductInformation
} from '../../../core/services/product';

import {
  CategoryService,
  StoreCategory
} from '../../../core/services/category';

import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';

// =====================================
// PRODUCT FORM TYPES
// =====================================

type ShelfLifeUnit = 'DAYS' | 'MONTHS' | 'YEARS';

type ProductFormGroup = FormGroup<{
  name: FormControl<string>;
  category: FormControl<string>;
  image: FormControl<string>;
  description: FormControl<string>;
  weight: FormControl<string>;
  price: FormControl<number>;
  oldPrice: FormControl<number>;
  active: FormControl<boolean>;

  productInformation: FormGroup<{
    form: FormControl<string>;
    countryOfOrigin: FormControl<string>;
    ingredients: FormControl<string>;
    allergenInformation: FormControl<string>;

    shelfLife: FormGroup<{
      value: FormControl<number>;
      unit: FormControl<ShelfLifeUnit>;
    }>;

    storageInstructions: FormControl<string>;
  }>;
}>;

// =====================================
// PRICE VALIDATOR
// =====================================

const priceValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {

  const price = Number(control.get('price')?.value);
  const oldPrice = Number(control.get('oldPrice')?.value);

  if (
    !Number.isFinite(price) ||
    !Number.isFinite(oldPrice)
  ) {
    return null;
  }

  return oldPrice >= price
    ? null
    : { invalidPrice: true };
};

// =====================================
// PRODUCT MASTER COMPONENT
// =====================================

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    CountUp
  ],
  templateUrl: './products.html',
  styleUrl: './products.scss'
})
export class Products {

  private readonly isBrowser: boolean;

  // =====================================
  // PRODUCT FORM OPTIONS
  // =====================================

  productForms: string[] = [
    'Whole',
    'Sliced',
    'Slivered',
    'Chopped',
    'Halves',
    'Pieces',
    'Powder',
    'Crushed',
    'Roasted',
    'Salted',
    'Unsalted',
    'Seedless',
    'Pitted'
  ];

  // =====================================
  // SIGNALS
  // =====================================

  products = signal<Product[]>([]);
  categories = signal<StoreCategory[]>([]);

  searchTerm = signal('');
  selectedCategory = signal('All');

  isLoading = signal(false);
  isSaving = signal(false);

  showDeleteModal = signal(false);
  productToDelete = signal<Product | null>(null);
  isDeleting = signal(false);

  // =====================================
  // FILTERED PRODUCTS
  // =====================================

  filteredProducts = computed(() => {

    const search = this.searchTerm()
      .toLowerCase()
      .trim();

    const category = this.selectedCategory();
    const weightOrder: Record<string, number> = {
      '100g': 1,
      '200g': 2,
      '400g': 3,
      '500g': 4,
      '1kg': 5
    };
    return this.products().filter(product => {

      const matchesSearch =
        product.name.toLowerCase().includes(search);

      const matchesCategory =
        category === 'All' ||
        product.category === category;

      return matchesSearch && matchesCategory;
    }).sort((a, b) => {
      const nameCompare = a.name.localeCompare(b.name);
      if (nameCompare !== 0) {
        return nameCompare;
      }

      return (weightOrder[a.weight] ?? 999) -
        (weightOrder[b.weight] ?? 999);
    });
  });

  // PAGINATION
  getDiscountPercentage(product: Product): number {
    if (product.oldPrice <= 0) return 0;

    return Math.round(
      ((product.oldPrice - product.price) / product.oldPrice) * 100
    );
  }

  currentPage = signal(1);

  pageSize = 5;

  totalPages = computed(() =>
    Math.max(1, Math.ceil(
      this.filteredProducts().length / this.pageSize
    ))
  );

  displayPage = computed(() =>
    Math.min(this.currentPage(), this.totalPages())
  );

  pageNumbers = computed(() =>
    Array.from(
      { length: this.totalPages() },
      (_, index) => index + 1
    )
  );

  paginatedProducts = computed(() => {
    const start = (this.displayPage() - 1) * this.pageSize;

    return this.filteredProducts().slice(
      start,
      start + this.pageSize
    );
  });

  startItem = computed(() =>
    this.filteredProducts().length === 0
      ? 0
      : (this.displayPage() - 1) * this.pageSize + 1
  );

  endItem = computed(() =>
    Math.min(
      this.displayPage() * this.pageSize,
      this.filteredProducts().length
    )
  );

  onProductSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.currentPage.set(1);
  }

  onProductCategoryFilterChange(value: string): void {
    this.selectedCategory.set(value);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  previousPage(): void {
    this.goToPage(this.displayPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.displayPage() + 1);
  }

  // =====================================
  // PRODUCT SUMMARY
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
  // FORM STATE
  // =====================================

  isFormOpen = false;
  isEditing = false;
  editingId: string | null = null;

  productForm: ProductFormGroup;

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

      category: ['', Validators.required],

      image: [''],

      description: [''],

      weight: ['200g', [
        Validators.required,
        Validators.pattern(/^(50g|100g|200g|500g|1kg)$/)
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

      active: [true],

      // =====================================
      // PRODUCT-SPECIFIC INFORMATION
      // =====================================

      productInformation: this.fb.nonNullable.group({

        form: [''],

        countryOfOrigin: ['India'],

        ingredients: [''],

        allergenInformation: [''],

        shelfLife: this.fb.nonNullable.group({

          value: [6, [
            Validators.min(0)
          ]],

          unit: this.fb.nonNullable.control<ShelfLifeUnit>(
            'MONTHS'
          )

        }),

        storageInstructions: ['']

      })

    }, {
      validators: priceValidator
    });

    if (this.isBrowser) {
      this.loadCategories();
      this.loadProducts();
    }
  }

  // =====================================
  // DEFAULT FORM VALUES
  // =====================================

  private getDefaultFormValue() {

    return {
      name: '',
      category: '',
      image: '',
      description: '',
      weight: '200g',
      price: 0,
      oldPrice: 0,
      active: true,

      productInformation: {

        form: '',

        countryOfOrigin: 'India',

        ingredients: '',

        allergenInformation: '',

        shelfLife: {
          value: 6,
          unit: 'MONTHS' as ShelfLifeUnit
        },

        storageInstructions: ''

      }
    };
  }

  // =====================================
  // NUMBER INPUT VALIDATION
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
  // =====================================

  onCategoryChange(): void {

    const selectedCategory =
      this.productForm.controls.category.value;

    const category = this.categories().find(
      item => item.name === selectedCategory
    );

    if (!category) return;

    this.productForm.patchValue({

      name: category.name,

      description: category.description || '',

      image: category.image || ''

    });
  }

  // =====================================
  // IMAGE ERROR HANDLER
  // =====================================

  onPreviewError(event: Event): void {

    const image = event.target as HTMLImageElement;

    image.style.display = 'none';
  }

  // =====================================
  // LOAD CATEGORIES
  // =====================================

  loadCategories(): void {

    if (!this.isBrowser) return;

    this.categoryService.getAdminCategories().subscribe({

      next: (response: StoreCategory[]) => {

        const activeCategories = response.filter(
          category => category.active
        );

        this.categories.set(activeCategories);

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

    if (this.isSaving()) return;

    this.isEditing = false;
    this.editingId = null;

    this.productForm.reset(
      this.getDefaultFormValue()
    );

    this.isFormOpen = true;

    this.loadCategories();
  }

  // =====================================
  // EDIT PRODUCT
  // =====================================

  editProduct(product: Product): void {

    if (this.isSaving()) return;

    if (!product.mongoId) {

      this.toast.error(
        'Invalid product ID. Please reload products.'
      );

      return;
    }

    this.isEditing = true;
    this.editingId = product.mongoId;

    const information = product.productInformation;

    this.productForm.reset({

      name: product.name || '',

      category: product.category || '',

      image: product.image || '',

      description: product.description || '',

      weight: product.weight || '200g',

      price: product.price || 0,

      oldPrice: product.oldPrice || 0,

      active: product.active,

      productInformation: {

        form: information?.form || '',

        countryOfOrigin:
          information?.countryOfOrigin || 'India',

        ingredients:
          information?.ingredients || '',

        allergenInformation:
          information?.allergenInformation || '',

        shelfLife: {

          value: information?.shelfLife?.value ?? 6,

          unit: information?.shelfLife?.unit || 'MONTHS'

        },

        storageInstructions:
          information?.storageInstructions || ''

      }

    });

    this.isFormOpen = true;

    this.loadCategories();
  }

  // =====================================
  // BUILD PRODUCT INFORMATION
  // =====================================

  private buildProductInformation(): ProductInformation {

    const information =
      this.productForm.getRawValue().productInformation;

    return {

      form:
        information.form.trim(),

      countryOfOrigin:
        information.countryOfOrigin.trim(),

      ingredients:
        information.ingredients.trim(),

      allergenInformation:
        information.allergenInformation.trim(),

      shelfLife: {

        value: information.shelfLife.value,

        unit: information.shelfLife.unit

      },

      storageInstructions:
        information.storageInstructions.trim()

    };
  }

  // =====================================
  // SAVE PRODUCT
  // =====================================

  saveProduct(): void {

    if (this.isSaving()) return;

    if (this.productForm.invalid) {

      this.productForm.markAllAsTouched();

      this.toast.warning(
        'Please check all required product fields.'
      );

      return;
    }

    const formValue = this.productForm.getRawValue();

    const productData = {

      name: formValue.name.trim(),

      category: formValue.category,

      image: formValue.image.trim(),

      description: formValue.description.trim(),

      weight: formValue.weight,

      price: formValue.price,

      oldPrice: formValue.oldPrice,

      active: formValue.active,

      productInformation: this.buildProductInformation()

    };

    this.isSaving.set(true);

    // =====================================
    // UPDATE PRODUCT
    // =====================================

    if (this.isEditing && this.editingId !== null) {

      this.productService.updateProduct(
        this.editingId,
        productData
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
      // =====================================

      this.productService.createProduct({

        ...productData,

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
  // SAVE ERROR HANDLER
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
  // CONFIRM DELETE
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
      { active: updatedStatus }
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

        console.error(
          'Product status update error:',
          error
        );

        this.toast.error(
          error.error?.message ||
          'Unable to update product availability.'
        );
      }
    });
  }

  // =====================================
  // CLOSE FORM
  // =====================================

  closeForm(): void {

    if (this.isSaving()) return;

    this.isFormOpen = false;

    this.isEditing = false;

    this.editingId = null;

    this.productForm.reset(
      this.getDefaultFormValue()
    );
  }

}
