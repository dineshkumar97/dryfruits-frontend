
import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { AuthService } from '../../../core/services/auth';
import { Toast } from '../../../core/services/toast';

interface UserProfile {
  name: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  pincode: string;
  profileImage: string;
}

type ProfileFormGroup = FormGroup<{
  name: FormControl<string>;
  mobile: FormControl<string>;
  email: FormControl<string>;
  address: FormControl<string>;
  city: FormControl<string>;
  pincode: FormControl<string>;
  profileImage: FormControl<string>;
}>;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.scss'
})
export class Profile implements OnInit {

  private readonly isBrowser: boolean;

  profileForm!: ProfileFormGroup;

  isEditing = false;
  hasProfile = false;
  isLoading = false;
  isSaving = false;

  successMessage = '';
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    @Inject(PLATFORM_ID) platformId: object,
    private router: Router,
    private toastService: Toast,

  ) {

    this.isBrowser = isPlatformBrowser(platformId);

    this.profileForm = this.fb.nonNullable.group({

      name: ['', [
        Validators.required,
        Validators.minLength(3)
      ]],

      mobile: ['', [
        Validators.required,
        Validators.pattern('^[6-9][0-9]{9}$')
      ]],

      email: ['', [
        Validators.email
      ]],

      address: [''],
      city: [''],

      pincode: ['', [
        Validators.pattern('^[0-9]{6}$')
      ]],

      profileImage: ['']

    });

  }

  ngOnInit(): void {
    this.loadProfile();
  }

  get isAdminProfile(): boolean {

    const user = this.authService.getUser();

    return user?.role === 'ADMIN' || user?.role === 'STAFF';
  }

  private get storageKey(): string {

    return this.isAdminProfile
      ? 'rata-sree-admin-profile'
      : 'nutnest-customer-profile';
  }

  get f() {
    return this.profileForm.controls;
  }

  get profileInitial(): string {

    const name = this.f.name.value.trim();

    return name
      ? name.charAt(0).toUpperCase()
      : 'N';
  }

  // LOAD PROFILE
  loadProfile(): void {

    if (!this.isBrowser) return;

    const user = this.authService.getUser();

    if (!user) {

      this.hasProfile = false;
      this.isEditing = true;
      this.profileForm.enable();

      return;
    }

    try {

      const savedProfile = localStorage.getItem(this.storageKey);

      const profile: Partial<UserProfile> = savedProfile
        ? JSON.parse(savedProfile)
        : {};

      this.profileForm.patchValue({

        name: user.name || profile.name || '',

        mobile: user.phone || profile.mobile || '',

        email: user.email || profile.email || '',

        address: user.address || profile.address || '',

        city: user.city || profile.city || '',

        pincode: user.pincode || profile.pincode || '',

        // profileImage: user.profileImage || profile.profileImage || ''

      });

      this.hasProfile = true;
      this.isEditing = false;

      this.profileForm.disable();

    } catch (error) {

      console.error('Unable to load profile:', error);
      this.toastService.error('Unable to load products. Please try again.');
      this.hasProfile = false;
      this.isEditing = true;

      this.profileForm.enable();

    }

  }

  // EDIT PROFILE
  editProfile(): void {

    this.isEditing = true;

    this.successMessage = '';
    this.errorMessage = '';

    this.profileForm.enable();

    // Email editing can be enabled
    this.f.email.enable();

  }

  // SAVE PROFILE TO MONGODB
  saveProfile(): void {

    if (this.profileForm.invalid) {

      this.profileForm.markAllAsTouched();
      return;

    }

    if (!this.isBrowser || this.isSaving) return;

    const formValue = this.profileForm.getRawValue();

    const profile = {
      name: formValue.name.trim(),
      phone: formValue.mobile.trim(),
      email: formValue.email.trim(),
      address: formValue.address.trim(),
      city: formValue.city.trim(),
      pincode: formValue.pincode.trim(),
      profileImage: formValue.profileImage
    };

    this.isSaving = true;

    this.successMessage = '';
    this.errorMessage = '';

    this.authService.updateProfile(profile)
      .pipe(
        finalize(() => {
          this.isSaving = false;
        })
      )
      .subscribe({

        next: (response) => {

          if (!response.success) {

            this.errorMessage = response.message || 'Profile update failed.';
            return;

          }

          const updatedUser = response.data;

          // Update form with MongoDB response
          this.profileForm.patchValue({

            name: updatedUser.name || '',
            mobile: updatedUser.phone || '',
            email: updatedUser.email || '',
            address: updatedUser.address || '',
            city: updatedUser.city || '',
            pincode: updatedUser.pincode || '',
            profileImage: updatedUser.profileImage || ''

          });

          // Update local profile cache
          const savedProfile: UserProfile = {
            name: updatedUser.name || '',
            mobile: updatedUser.phone || '',
            email: updatedUser.email || '',
            address: updatedUser.address || '',
            city: updatedUser.city || '',
            pincode: updatedUser.pincode || '',
            profileImage: updatedUser.profileImage || ''
          };

          localStorage.setItem(
            this.storageKey,
            JSON.stringify(savedProfile)
          );

          this.hasProfile = true;
          this.isEditing = false;

          this.profileForm.disable();


          this.toastService.success('Your profile has been updated successfully.');

        },

        error: (error) => {

          console.error('Profile update failed:', error);

          this.errorMessage =
            error.error?.message ||
            'Unable to update profile. Please try again.';

        }

      });

  }

  // CANCEL EDIT
  cancelEdit(): void {

    if (this.hasProfile) {

      this.loadProfile();
      this.successMessage = '';
      this.errorMessage = '';

      return;

    }

    const user = this.authService.getUser();

    if (user?.role === 'ADMIN' || user?.role === 'STAFF') {

      this.router.navigate(['/admin-login']);

    } else {

      this.router.navigate(['/home']);

    }

  }

}
