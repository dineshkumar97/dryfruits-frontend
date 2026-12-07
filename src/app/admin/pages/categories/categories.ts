
import {
  Component,
  Inject,
  signal,
  computed,
  PLATFORM_ID
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  CategoryService,
  StoreCategory
} from '../../../core/services/category';

import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';

// TYPED CATEGORY FORM
type CategoryFormGroup = FormGroup<{
  name: FormControl<string>;
  description: FormControl<string>;
  image: FormControl<string>;
  active: FormControl<boolean>;
}>;

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    CountUp
  ],
  templateUrl: './categories.html',
  styleUrl: './categories.scss'
})
export class Categories {

  private readonly isBrowser: boolean;

  // =====================================
  // SIGNALS
  // =====================================

  categories = signal<StoreCategory[]>([]);

  searchTerm = signal('');

  isLoading = signal(false);
  isSaving = signal(false);

  // DELETE MODAL SIGNALS
  showDeleteModal = signal(false);
  categoryToDelete = signal<StoreCategory | null>(null);
  isDeleting = signal(false);

  // =====================================
  // COMPUTED SUMMARY
  // =====================================

  totalCategories = computed(
    () => this.categories().length
  );

  activeCategories = computed(
    () => this.categories().filter(
      category => category.active
    ).length
  );

  inactiveCategories = computed(
    () => this.categories().filter(
      category => !category.active
    ).length
  );

  // =====================================
  // FILTERED CATEGORIES
  // =====================================

  filteredCategories = computed(() => {

    const search = this.searchTerm()
      .toLowerCase()
      .trim();

    return this.categories().filter(category =>
      category.name.toLowerCase().includes(search)
    );
  });

  // =====================================
  // POPUP STATE
  // =====================================

  isFormOpen = false;
  isEditing = false;
  editingId: string | null = null;

  categoryForm!: CategoryFormGroup;

  constructor(
    private fb: FormBuilder,
    private categoryService: CategoryService,
    private toast: Toast,
    @Inject(PLATFORM_ID) platformId: object
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    this.categoryForm = this.fb.nonNullable.group({

      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(50)
      ]],

      description: [''],

      image: [''],

      active: [true]

    });

    if (this.isBrowser) {
      this.loadCategories();
    }
  }

  // =====================================
  // LOAD CATEGORIES
  // =====================================

  loadCategories(): void {

    if (!this.isBrowser) return;

    this.isLoading.set(true);

    this.categoryService.getAdminCategories().subscribe({

      next: (categories: StoreCategory[]) => {

        this.categories.set(categories);
        this.isLoading.set(false);

      },

      error: (error: HttpErrorResponse) => {

        console.error('Unable to load categories:', error);

        this.isLoading.set(false);

        this.toast.error(
          error.error?.message ||
          'Unable to load categories. Please try again.'
        );

      }

    });
  }

  // =====================================
  // ADD CATEGORY
  // =====================================

  addCategory(): void {

    this.isEditing = false;
    this.editingId = null;

    this.categoryForm.reset({

      name: '',
      description: '',
      image: '',
      active: true

    });

    this.isFormOpen = true;
  }

  // =====================================
  // EDIT CATEGORY
  // =====================================

  editCategory(category: StoreCategory): void {

    this.isEditing = true;
    this.editingId = category.id;

    this.categoryForm.reset({

      name: category.name,
      description: category.description,
      image: category.image,
      active: category.active

    });

    this.isFormOpen = true;
  }

  // =====================================
  // SAVE CATEGORY
  // =====================================

  saveCategory(): void {

    if (this.isSaving()) return;

    if (this.categoryForm.invalid) {

      this.categoryForm.markAllAsTouched();

      this.toast.warning(
        'Please check all required category fields.'
      );

      return;
    }

    const formValue = this.categoryForm.getRawValue();

    const categoryName = formValue.name.trim();

    // CHECK DUPLICATE CATEGORY
    const duplicateCategory = this.categories().some(category =>

      category.name.toLowerCase() === categoryName.toLowerCase() &&
      category.id !== this.editingId

    );

    if (duplicateCategory) {

      this.toast.warning(
        'This category already exists.'
      );

      return;
    }

    const categoryData = {

      name: categoryName,
      description: formValue.description.trim(),
      image: formValue.image.trim(),
      active: formValue.active

    };

    this.isSaving.set(true);

    // UPDATE CATEGORY
    if (this.isEditing && this.editingId !== null) {

      this.categoryService.updateCategory(
        this.editingId,
        categoryData
      ).subscribe({

        next: (updatedCategory) => {

          this.categories.update(categories =>
            categories.map(category =>
              category.id === updatedCategory.id
                ? updatedCategory
                : category
            )
          );

          this.isSaving.set(false);

          this.closeForm();

          this.toast.success(
            'Category updated successfully.'
          );

        },

        error: (error: HttpErrorResponse) => {

          this.handleSaveError(error);

        }

      });

    } else {

      // CREATE CATEGORY
      this.categoryService.createCategory(
        categoryData
      ).subscribe({

        next: (newCategory) => {

          this.categories.update(categories => [
            newCategory,
            ...categories
          ]);

          this.isSaving.set(false);

          this.closeForm();

          this.toast.success(
            'Category created successfully.'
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

    console.error('Category save error:', error);

    this.isSaving.set(false);

    this.toast.error(
      error.error?.message ||
      'Unable to save category. Please try again.'
    );

  }

  // =====================================
  // OPEN DELETE CONFIRMATION
  // =====================================

  confirmDelete(category: StoreCategory): void {

    if (this.isDeleting()) return;

    this.categoryToDelete.set(category);

    this.showDeleteModal.set(true);

  }

  // =====================================
  // CANCEL DELETE
  // =====================================

  cancelDelete(): void {

    if (this.isDeleting()) return;

    this.showDeleteModal.set(false);

    this.categoryToDelete.set(null);

  }

  // =====================================
  // DELETE CATEGORY
  // =====================================

  deleteCategory(): void {

    if (!this.isBrowser || this.isDeleting()) return;

    const category = this.categoryToDelete();

    if (!category) return;

    if (!category.id) {

      this.toast.error(
        'Category ID is missing. Please reload categories.'
      );

      this.showDeleteModal.set(false);
      this.categoryToDelete.set(null);

      return;
    }

    this.isDeleting.set(true);

    this.categoryService.deleteCategory(
      category.id
    ).subscribe({

      next: () => {

        this.categories.update(categories =>
          categories.filter(item => item.id !== category.id)
        );

        this.isDeleting.set(false);

        this.showDeleteModal.set(false);

        this.categoryToDelete.set(null);

        this.toast.success(
          'Category deleted successfully.'
        );

      },

      error: (error: HttpErrorResponse) => {

        console.error('Delete category error:', error);

        this.isDeleting.set(false);

        this.toast.error(
          error.error?.message ||
          'Unable to delete category. Please try again.'
        );

      }

    });

  }

  // =====================================
  // TOGGLE AVAILABILITY
  // =====================================

  toggleAvailability(category: StoreCategory): void {

    const updatedStatus = !category.active;

    this.categoryService.updateCategory(
      category.id,
      {
        active: updatedStatus
      }
    ).subscribe({

      next: (updatedCategory) => {

        this.categories.update(categories =>
          categories.map(item =>
            item.id === updatedCategory.id
              ? updatedCategory
              : item
          )
        );

        this.toast.success(
          updatedStatus
            ? 'Category activated successfully.'
            : 'Category deactivated successfully.'
        );

      },

      error: (error: HttpErrorResponse) => {

        console.error('Category status error:', error);

        this.toast.error(
          error.error?.message ||
          'Unable to update category status.'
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

    this.categoryForm.reset({

      name: '',
      description: '',
      image: '',
      active: true

    });

  }

}
