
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

type StoreSettingsForm = FormGroup<{
  storeName: FormGroup extends never ? never : import('@angular/forms').FormControl<string>;
  disclaimer: import('@angular/forms').FormControl<string>;

  customerCare: FormGroup<{
    email: import('@angular/forms').FormControl<string>;
    phone: import('@angular/forms').FormControl<string>;
  }>;

  seller: FormGroup<{
    name: import('@angular/forms').FormControl<string>;
    address: import('@angular/forms').FormControl<string>;
    licenseNumber: import('@angular/forms').FormControl<string>;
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

  // SIGNALS
  isLoading = signal(false);
  isSaving = signal(false);

  // STRONGLY TYPED REACTIVE FORM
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

      storeName: [
        'RATA SREE',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(100)
        ]
      ],

      disclaimer: [
        '',
        Validators.maxLength(2000)
      ],

      customerCare: this.fb.nonNullable.group({

        email: [
          '',
          Validators.email
        ],

        phone: [
          '',
          Validators.pattern(/^[0-9+\-\s()]{7,20}$/)
        ]

      }),

      seller: this.fb.nonNullable.group({

        name: [
          '',
          Validators.maxLength(150)
        ],

        address: [
          '',
          Validators.maxLength(500)
        ],

        licenseNumber: [
          '',
          Validators.maxLength(100)
        ]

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

    const payload: Partial<StoreSettingsModel> = {

      storeName: formValue.storeName.trim(),

      disclaimer: formValue.disclaimer.trim(),

      customerCare: {
        email: formValue.customerCare.email.trim(),
        phone: formValue.customerCare.phone.trim()
      },

      seller: {
        name: formValue.seller.name.trim(),
        address: formValue.seller.address.trim(),
        licenseNumber: formValue.seller.licenseNumber.trim()
      }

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
