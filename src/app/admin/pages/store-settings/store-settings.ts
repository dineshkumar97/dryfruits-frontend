import {
  Component,
  Inject,
  OnInit,
  PLATFORM_ID,
  signal
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import {
  StoreSettings as StoreSettingsModel,
  StoreSettingsService
} from '../../../core/services/store-settings';

import { Toast } from '../../../core/services/toast';
import { Loading } from '../../../core/services/loading';

interface CommonProductInformation {
  countryOfOrigin: string;
  ingredients: string;
  allergenInformation: string;
  shelfLife: {
    value: number;
    unit: 'DAYS' | 'MONTHS' | 'YEARS';
  };
  storageInstructions: string;
}

type StoreSettingsForm = FormGroup<{
  storeName: FormControl<string>;
  disclaimer: FormControl<string>;

  customerCare: FormGroup<{
    email: FormControl<string>;
    phone: FormControl<string>;
  }>;

  seller: FormGroup<{
    name: FormControl<string>;
    address: FormControl<string>;
    licenseNumber: FormControl<string>;
  }>;
  charges: FormGroup<{
    deliveryBaseCharge: FormControl<number>;
    deliveryDiscount: FormControl<number>;
    handlingCharge: FormControl<number>;
    freeDeliveryMinimum: FormControl<number>;
  }>;
  productInformation: FormGroup<{
    countryOfOrigin: FormControl<string>;
    ingredients: FormControl<string>;
    allergenInformation: FormControl<string>;

    shelfLife: FormGroup<{
      value: FormControl<number>;
      unit: FormControl<'DAYS' | 'MONTHS' | 'YEARS'>;
    }>;

    storageInstructions: FormControl<string>;
  }>;
}>;

@Component({
  selector: 'app-store-settings',
  standalone: true,
  imports: [
    ReactiveFormsModule
  ],
  templateUrl: './store-settings.html',
  styleUrl: './store-settings.scss'
})
export class StoreSettings implements OnInit {

  private readonly isBrowser: boolean;

  isLoading = signal(false);
  isSaving = signal(false);

  settingsForm: StoreSettingsForm;

  constructor(
    private fb: FormBuilder,
    private settingsService: StoreSettingsService,
    private toast: Toast,
    private loading: Loading,
    @Inject(PLATFORM_ID) platformId: object
  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    this.settingsForm = this.fb.nonNullable.group({

      storeName: this.fb.nonNullable.control(
        'RATA SREE',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(100)
        ]
      ),

      disclaimer: this.fb.nonNullable.control(
        '',
        Validators.maxLength(2000)
      ),

      customerCare: this.fb.nonNullable.group({

        email: this.fb.nonNullable.control(
          '',
          Validators.email
        ),

        phone: this.fb.nonNullable.control(
          '',
          Validators.pattern(/^[0-9+\-\s()]{7,20}$/)
        )

      }),
      charges: this.fb.nonNullable.group({

        deliveryBaseCharge: this.fb.nonNullable.control(
          0,
          [Validators.min(0)]
        ),

        deliveryDiscount: this.fb.nonNullable.control(
          0,
          [Validators.min(0)]
        ),

        handlingCharge: this.fb.nonNullable.control(
          0,
          [Validators.min(0)]
        ),

        freeDeliveryMinimum: this.fb.nonNullable.control(
          0,
          [Validators.min(0)]
        )

      }),
      seller: this.fb.nonNullable.group({

        name: this.fb.nonNullable.control(
          '',
          Validators.maxLength(150)
        ),

        address: this.fb.nonNullable.control(
          '',
          Validators.maxLength(500)
        ),

        licenseNumber: this.fb.nonNullable.control(
          '',
          Validators.maxLength(100)
        )

      }),

      productInformation: this.fb.nonNullable.group({

        countryOfOrigin: this.fb.nonNullable.control(
          'India',
          Validators.maxLength(100)
        ),

        ingredients: this.fb.nonNullable.control(
          '',
          Validators.maxLength(500)
        ),

        allergenInformation: this.fb.nonNullable.control(
          '',
          Validators.maxLength(1000)
        ),

        shelfLife: this.fb.nonNullable.group({

          value: this.fb.nonNullable.control(
            0,
            [
              Validators.min(0)
            ]
          ),

          unit: this.fb.nonNullable.control<
            'DAYS' | 'MONTHS' | 'YEARS'
          >('MONTHS')

        }),

        storageInstructions: this.fb.nonNullable.control(
          '',
          Validators.maxLength(1000)
        )

      })

    }) as StoreSettingsForm;

  }

  ngOnInit(): void {

    if (this.isBrowser) {
      this.loadSettings();
    }

  }

  // LOAD STORE SETTINGS
  loadSettings(): void {

    if (
      !this.isBrowser ||
      this.isLoading() ||
      this.isSaving()
    ) {
      return;
    }

    this.isLoading.set(true);
    this.loading.show();

    this.settingsService.getStoreSettings()
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.loading.hide();
        })
      )
      .subscribe({

        next: (response) => {

          if (response.success && response.data) {
            this.patchSettings(response.data);
          }

        },

        error: (error: HttpErrorResponse) => {

          console.error('Store settings load error:', error);

          this.toast.error(
            error.error?.message ||
            'Unable to load store settings.'
          );

        }

      });

  }

  // PATCH SETTINGS
  private patchSettings(data: StoreSettingsModel): void {

    const settings = data as StoreSettingsModel & {
      productInformation?: CommonProductInformation;
    };

    const productInfo = settings.productInformation;

    this.settingsForm.patchValue({

      storeName: data.storeName || 'RATA SREE',

      disclaimer: data.disclaimer || '',

      customerCare: {
        email: data.customerCare?.email || '',
        phone: data.customerCare?.phone || ''
      },

      seller: {
        name: data.seller?.name || '',
        address: data.seller?.address || '',
        licenseNumber: data.seller?.licenseNumber || ''
      },
      charges: {
        deliveryBaseCharge: data.charges?.deliveryBaseCharge ?? 0,
        deliveryDiscount: data.charges?.deliveryDiscount ?? 0,
        handlingCharge: data.charges?.handlingCharge ?? 0,
        freeDeliveryMinimum: data.charges?.freeDeliveryMinimum ?? 0
      },

      productInformation: {

        countryOfOrigin:
          productInfo?.countryOfOrigin || 'India',

        ingredients:
          productInfo?.ingredients || '',

        allergenInformation:
          productInfo?.allergenInformation || '',

        shelfLife: {
          value: productInfo?.shelfLife?.value ?? 0,
          unit: productInfo?.shelfLife?.unit || 'MONTHS'
        },

        storageInstructions:
          productInfo?.storageInstructions || ''

      }

    });

    this.settingsForm.markAsPristine();
    this.settingsForm.markAsUntouched();

  }

  // SAVE STORE SETTINGS
  saveSettings(): void {

    if (
      !this.isBrowser ||
      this.isSaving() ||
      this.isLoading()
    ) {
      return;
    }

    if (this.settingsForm.invalid) {

      this.settingsForm.markAllAsTouched();

      this.toast.warning(
        'Please check the highlighted fields.'
      );

      return;
    }

    const formValue = this.settingsForm.getRawValue();

    const payload = {

      storeName: formValue.storeName.trim(),

      disclaimer: formValue.disclaimer.trim(),

      customerCare: {
        email: formValue.customerCare.email.trim(),
        phone: formValue.customerCare.phone.trim()
      },
      charges: {
        deliveryBaseCharge: formValue.charges?.deliveryBaseCharge ?? 0,
        deliveryDiscount: formValue.charges?.deliveryDiscount ?? 0,
        handlingCharge: formValue.charges?.handlingCharge ?? 0,
        freeDeliveryMinimum: formValue.charges?.freeDeliveryMinimum ?? 0
      },
      seller: {
        name: formValue.seller.name.trim(),
        address: formValue.seller.address.trim(),
        licenseNumber: formValue.seller.licenseNumber.trim()
      },

      productInformation: {

        countryOfOrigin:
          formValue.productInformation.countryOfOrigin.trim(),

        ingredients:
          formValue.productInformation.ingredients.trim(),

        allergenInformation:
          formValue.productInformation.allergenInformation.trim(),

        shelfLife: {
          value: formValue.productInformation.shelfLife.value,
          unit: formValue.productInformation.shelfLife.unit
        },

        storageInstructions:
          formValue.productInformation.storageInstructions.trim()

      }

    } as Partial<StoreSettingsModel> & {
      productInformation: CommonProductInformation;
    };

    this.isSaving.set(true);
    this.loading.show();

    this.settingsService.updateStoreSettings(payload)
      .pipe(
        finalize(() => {
          this.isSaving.set(false);
          this.loading.hide();
        })
      )
      .subscribe({

        next: (response) => {

          if (response.success && response.data) {

            this.patchSettings(response.data);

            this.toast.success(
              'Store settings saved successfully.'
            );

          } else {

            this.toast.error(
              response.message || 'Unable to save store settings.'
            );

          }

        },

        error: (error: HttpErrorResponse) => {

          console.error('Store settings save error:', error);

          this.toast.error(
            error.error?.message ||
            'Unable to save store settings.'
          );

        }

      });

  }

  // RESET TO SAVED SETTINGS
  resetSettings(): void {

    if (this.isLoading() || this.isSaving()) {
      return;
    }

    this.loadSettings();

  }

}