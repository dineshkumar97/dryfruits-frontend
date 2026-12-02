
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

  manufacturerName: FormControl<string>;
  manufacturerAddress: FormControl<string>;
  countryOfOrigin: FormControl<string>;
  ingredients: FormControl<string>;
  allergenInformation: FormControl<string>;
  shelfLifeValue: FormControl<number>;
  shelfLifeUnit: FormControl<ShelfLifeUnit>;
  storageInstructions: FormControl<string>;
}>;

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

  products = signal<Product[]>([]);
  categories = signal<StoreCategory[]>([]);

  searchTerm = signal('');
  selectedCategory = signal('All');

  isLoading = signal(false);
  isSaving = signal(false);

  showDeleteModal = signal(false);
  productToDelete = signal<Product | null>(null);
  isDeleting = signal(false);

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

  totalProducts = computed(() => this.products().length);

  availableProducts = computed(
    () => this.products().filter(product => product.active).length
  );

  inactiveProducts = computed(
    () => this.products().filter(product => !product.active).length
  );

  isFormOpen = false;
  isEditing = false;
  editingId: string | null = null;

  productForm: ProductFormGroup;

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

      active: [true],

      manufacturerName: [''],
      manufacturerAddress: [''],
      countryOfOrigin: ['India'],
      ingredients: [''],
      allergenInformation: [''],

      shelfLifeValue: [0, [
        Validators.min(0),
        Validators.pattern(/^\d+$/)
      ]],

      shelfLifeUnit: ['DAYS' as ShelfLifeUnit],

      storageInstructions: ['']

    }, {
      validators: priceValidator
    });

    if (this.isBrowser) {
      this.loadCategories();
      this.loadProducts();
    }
  }

  private getDefaultFormValue() {
    return {
      name: '',
      category: '',
      image: '',
      description: '',
      weight: '250g',
      price: 0,
      oldPrice: 0,
      active: true,

      manufacturerName: '',
      manufacturerAddress: '',
      countryOfOrigin: 'India',
      ingredients: '',
      allergenInformation: '',
      shelfLifeValue: 0,
      shelfLifeUnit: 'DAYS' as ShelfLifeUnit,
      storageInstructions: ''
    };
  }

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

  onPreviewError(event: Event): void {
    const image = event.target as HTMLImageElement;
    image.style.display = 'none';
  }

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

  addProduct(): void {

    this.isEditing = false;
    this.editingId = null;

    this.productForm.reset(this.getDefaultFormValue());

    this.isFormOpen = true;

    this.loadCategories();
  }

  editProduct(product: Product): void {

    if (!product.mongoId) {
      this.toast.error('Invalid product ID. Please reload products.');
      return;
    }

    this.isEditing = true;
    this.editingId = product.mongoId;

    const info = product.productInformation;

    this.productForm.reset({

      name: product.name || '',
      category: product.category || '',
      image: product.image || '',
      description: product.description || '',
      weight: product.weight || '250g',
      price: product.price || 0,
      oldPrice: product.oldPrice || 0,
      active: product.active,

      manufacturerName: info?.manufacturerName || '',
      manufacturerAddress: info?.manufacturerAddress || '',
      countryOfOrigin: info?.countryOfOrigin || 'India',
      ingredients: info?.ingredients || '',
      allergenInformation: info?.allergenInformation || '',

      shelfLifeValue: info?.shelfLife?.value || 0,

      shelfLifeUnit:
        info?.shelfLife?.unit || 'DAYS',

      storageInstructions: info?.storageInstructions || ''

    });

    this.isFormOpen = true;

    this.loadCategories();
  }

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
      active: formValue.active,

      productInformation: {

        manufacturerName: formValue.manufacturerName.trim(),

        manufacturerAddress:
          formValue.manufacturerAddress.trim(),

        countryOfOrigin:
          formValue.countryOfOrigin.trim() || 'India',

        ingredients:
          formValue.ingredients.trim(),

        allergenInformation:
          formValue.allergenInformation.trim(),

        shelfLife: {
          value: formValue.shelfLifeValue,
          unit: formValue.shelfLifeUnit
        },

        storageInstructions:
          formValue.storageInstructions.trim()
      }
    };

    this.isSaving.set(true);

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

          this.toast.success('Product updated successfully.');
        },

        error: (error: HttpErrorResponse) => {
          this.handleSaveError(error);
        }
      });

    } else {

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

          this.toast.success('Product created successfully.');
        },

        error: (error: HttpErrorResponse) => {
          this.handleSaveError(error);
        }
      });
    }
  }

  private handleSaveError(error: HttpErrorResponse): void {

    console.error('Product save error:', error);

    this.isSaving.set(false);

    this.toast.error(
      error.error?.message ||
      'Unable to save product. Please try again.'
    );
  }

  confirmDelete(product: Product): void {

    if (this.isDeleting()) return;

    this.productToDelete.set(product);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {

    if (this.isDeleting()) return;

    this.showDeleteModal.set(false);
    this.productToDelete.set(null);
  }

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

        this.toast.success('Product deleted successfully.');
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

  toggleAvailability(product: Product): void {

    if (!product.mongoId) {
      this.toast.error('Product ID is missing. Please reload products.');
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

        console.error('Product status update error:', error);

        this.toast.error(
          error.error?.message ||
          'Unable to update product availability.'
        );
      }
    });
  }

  closeForm(): void {

    this.isFormOpen = false;
    this.isEditing = false;
    this.editingId = null;

    this.isSaving.set(false);

    this.productForm.reset(this.getDefaultFormValue());
  }
}
