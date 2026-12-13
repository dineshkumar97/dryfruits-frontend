import { Component, Inject, PLATFORM_ID } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe, isPlatformBrowser } from '@angular/common';

import { Cart as CartService } from '../../../core/services/cart';
import { OrderService } from '../../../core/services/order';
import { ProductService } from '../../../core/services/product';
import { StoreSettingsService } from '../../../core/services/store-settings';
import { CountUp } from '../../../shared/directives/count-up';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CountUp],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class Checkout {

  checkoutForm;
  stockError = '';
  isSubmitting = false;

  // Optional customer GPS location
  isGettingLocation = false;
  locationMessage = '';
  customerLocation: {
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null = null;

  isChargesLoading = true;
  chargesLoaded = false;
  chargesError = '';

  private isBrowser: boolean;

  private storeCharges: {
    deliveryBaseCharge: number;
    deliveryDiscount: number;
    handlingCharge: number;
    freeDeliveryMinimum: number;
  } | null = null;

  isRegisteredCustomer = false;

  constructor(
    private fb: FormBuilder,
    public cartService: CartService,
    private orderService: OrderService,
    private router: Router,
    private productService: ProductService,
    private storeSettingsService: StoreSettingsService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {

    this.isBrowser = isPlatformBrowser(this.platformId);

    this.checkoutForm = this.fb.group({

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

      address: ['', [
        Validators.required,
        Validators.minLength(10)
      ]],

      deliveryPersonName: ['', [
        Validators.required,
        Validators.minLength(3)
      ]],

      deliveryPersonEmail: [''],

      city: ['Chennai', [
        Validators.required,
        Validators.minLength(2)
      ]],

      pincode: ['', [
        Validators.required,
        Validators.pattern('^[0-9]{6}$')
      ]],

      deliveryPhone: ['', [
        Validators.required,
        Validators.pattern('^[6-9][0-9]{9}$')
      ]],

      paymentMethod: ['COD', [
        Validators.required
      ]]

    });

    this.loadCustomerDetails();
    this.loadStoreCharges();
  }


  // SHARE CUSTOMER'S CURRENT GPS LOCATION
  async useMyCurrentLocation(): Promise<void> {
    if (!this.isBrowser || !navigator.geolocation) {
      this.locationMessage = 'GPS location is not available in this browser.';
      return;
    }

    if (this.isGettingLocation) return;

    this.isGettingLocation = true;
    this.locationMessage = 'Getting your location...';

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;

        this.customerLocation = {
          latitude,
          longitude,
          accuracy
        };

        try {
          const params = new URLSearchParams({
            format: 'jsonv2',
            lat: String(latitude),
            lon: String(longitude),
            zoom: '18',
            addressdetails: '1',
            layer: 'address',
            'accept-language': 'en'
          });

          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?${params}`,
            { signal: AbortSignal.timeout(10000) }
          );

          if (!response.ok) {
            throw new Error(`Address lookup failed: ${response.status}`);
          }

          const result = await response.json();
          const address = result.address ?? {};

          const houseNumber = address.house_number || '';
          const road = address.road || '';

          const neighbourhood =
            address.neighbourhood ||
            address.suburb ||
            address.quarter ||
            '';

          const city =
            address.city ||
            address.town ||
            address.village ||
            address.municipality ||
            '';

          const pincode = address.postcode || '';

          // Prefer structured address components.
          // Use display_name only as a fallback.
          const fullAddress = [
            houseNumber,
            road,
            neighbourhood
          ].filter(Boolean).join(', ') || result.display_name || '';

          // Always populate available city and PIN details.
          this.checkoutForm.patchValue({
            ...(fullAddress ? { address: fullAddress } : {}),
            ...(city ? { city } : {}),
            ...(pincode ? { pincode } : {})
          });

          if (!houseNumber || !road) {
            this.locationMessage =
              'GPS captured. Please enter and confirm your house number and street before placing the order.';
          } else {
            this.locationMessage =
              'Address filled from GPS. Please verify your delivery address.';
          }

          if (accuracy > 100) {
            this.locationMessage +=
              ` GPS accuracy is approximately ${Math.round(accuracy)} metres.`;
          }

        } catch (error) {
          console.error('Reverse geocoding failed:', error);

          this.locationMessage =
            'GPS captured, but address lookup failed. Please enter your address manually.';
        } finally {
          this.isGettingLocation = false;
        }
      },
      (error) => {
        this.customerLocation = null;

        this.locationMessage =
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied. Please allow location access.'
            : 'Unable to get your location. Please try again.';

        this.isGettingLocation = false;
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    );
  }



  // LOAD STORE CHARGES FROM MONGODB
  loadStoreCharges(): void {

    this.isChargesLoading = true;
    this.chargesLoaded = false;
    this.chargesError = '';

    this.storeSettingsService.getStoreSettings().subscribe({

      next: (response) => {

        const charges = response?.data?.charges;

        if (!response?.success || !charges) {
          this.chargesError =
            'Unable to load delivery charges. Please try again.';
          this.isChargesLoading = false;
          return;
        }

        const values = [
          charges.deliveryBaseCharge,
          charges.deliveryDiscount,
          charges.handlingCharge,
          charges.freeDeliveryMinimum
        ];

        if (
          values.some(
            value =>
              value === null ||
              value === undefined ||
              !Number.isFinite(Number(value)) ||
              Number(value) < 0
          )
        ) {
          this.chargesError =
            'Store charge settings are invalid. Please contact support.';
          this.isChargesLoading = false;
          return;
        }

        this.storeCharges = {
          deliveryBaseCharge: Number(charges.deliveryBaseCharge),
          deliveryDiscount: Number(charges.deliveryDiscount),
          handlingCharge: Number(charges.handlingCharge),
          freeDeliveryMinimum: Number(charges.freeDeliveryMinimum)
        };

        this.chargesLoaded = true;
        this.isChargesLoading = false;

      },

      error: (error) => {

        console.error('Unable to load store charges:', error);

        this.chargesError =
          'Unable to load delivery charges. Please try again.';

        this.isChargesLoading = false;
      }

    });
  }

  // LOAD REGISTERED CUSTOMER INFORMATION
  private loadCustomerDetails(): void {

    if (!this.isBrowser) {
      return;
    }

    const userData = localStorage.getItem('nutnest-user');

    if (!userData) {
      this.isRegisteredCustomer = false;
      return;
    }

    try {

      const parsedData = JSON.parse(userData);

      this.isRegisteredCustomer = !!(
        parsedData &&
        (parsedData.phone || parsedData.email)
      );

      this.checkoutForm.patchValue({

        name: parsedData.name || '',
        mobile: parsedData.phone || '',
        email: parsedData.email || '',
        address: parsedData.address || '',

        deliveryPersonName: parsedData.name || '',
        deliveryPersonEmail: parsedData.email || '',

        city: parsedData.city || 'Chennai',
        pincode: parsedData.pincode || '',
        deliveryPhone: parsedData.phone || ''

      });

      if (this.isRegisteredCustomer) {
        this.checkoutForm.get('mobile')?.disable();
        this.checkoutForm.get('email')?.disable();
      }

    } catch (error) {

      console.error('Unable to load customer details:', error);

      this.isRegisteredCustomer = false;
    }
  }

  // CART ITEMS
  get cartItems() {
    return this.cartService.getCartItems();
  }

  // DISCOUNTED SUBTOTAL
  get subtotal(): number {
    return this.cartService.getSubtotal();
  }

  // ORIGINAL SUBTOTAL
  get originalSubtotal(): number {
    return this.cartItems.reduce(
      (total, item) => total + item.oldPrice * item.quantity,
      0
    );
  }

  // TOTAL QUANTITY
  get getTotalQuantity(): number {
    return this.cartService.getTotalQuantity();
  }

  // PRODUCT SAVINGS
  get totalSavings(): number {
    return this.cartItems.reduce(
      (total, item) =>
        total + Math.max(0, item.oldPrice - item.price) * item.quantity,
      0
    );
  }

  // DELIVERY BASE CHARGE FROM STORE SETTINGS
  get deliveryCharge(): number {
    return this.storeCharges?.deliveryBaseCharge ?? 0;
  }

  // CONFIGURED DELIVERY DISCOUNT
  get deliveryDiscount(): number {
    return this.storeCharges?.deliveryDiscount ?? 0;
  }

  // HANDLING CHARGE FROM STORE SETTINGS
  get handlingCharge(): number {
    return this.storeCharges?.handlingCharge ?? 0;
  }

  // FREE DELIVERY MINIMUM FROM STORE SETTINGS
  get freeDeliveryMinimum(): number {
    return this.storeCharges?.freeDeliveryMinimum ?? 0;
  }

  // FREE DELIVERY ELIGIBILITY
  get isFreeDelivery(): boolean {
    return (
      this.chargesLoaded &&
      this.subtotal >= this.freeDeliveryMinimum
    );
  }

  // EFFECTIVE DELIVERY DISCOUNT
  get finalDeliveryDiscount(): number {

    if (this.isFreeDelivery) {
      return this.deliveryCharge;
    }

    return Math.min(
      this.deliveryCharge,
      this.deliveryDiscount
    );
  }

  // FINAL DELIVERY CHARGE
  get finalDeliveryCharge(): number {

    if (this.isFreeDelivery) {
      return 0;
    }

    return Math.max(
      0,
      this.deliveryCharge - this.deliveryDiscount
    );
  }

  // GRAND TOTAL
  get grandTotal(): number {

    return (
      this.subtotal +
      this.finalDeliveryCharge +
      this.handlingCharge
    );
  }

  // SAVINGS PERCENTAGE
  get totalSavingsPercentage(): number {

    if (this.originalSubtotal <= 0) {
      return 0;
    }

    return Math.round(
      (this.totalSavings / this.originalSubtotal) * 100
    );
  }

  // PRODUCT DISCOUNT
  getProductDiscount(item: any): number {

    if (!item.oldPrice || item.oldPrice <= 0) {
      return 0;
    }

    return Math.max(
      0,
      Math.round(
        ((item.oldPrice - item.price) / item.oldPrice) * 100
      )
    );
  }

  // FIELD VALIDATION
  isFieldInvalid(fieldName: string): boolean {

    const field = this.checkoutForm.get(fieldName);

    return !!field && field.invalid && field.touched;
  }

  // FIELD ERROR MESSAGES
  getFieldError(fieldName: string): string {

    const field = this.checkoutForm.get(fieldName);

    if (!field || !field.errors || !field.touched) {
      return '';
    }

    if (field.hasError('required')) {
      return 'This field is required.';
    }

    if (
      (fieldName === 'deliveryPhone' || fieldName === 'mobile') &&
      field.hasError('pattern')
    ) {
      return 'Enter a valid 10-digit mobile number.';
    }

    if (fieldName === 'pincode' && field.hasError('pattern')) {
      return 'Enter a valid 6-digit PIN code.';
    }

    if (field.hasError('minlength')) {
      return 'Please enter the required minimum characters.';
    }

    if (field.hasError('email')) {
      return 'Enter a valid email address.';
    }

    return 'Please enter a valid value.';
  }

  // PLACE ORDER
  placeOrder(): void {

    this.stockError = '';

    if (this.isSubmitting) {
      return;
    }

    // CHARGES MUST BE LOADED
    if (!this.chargesLoaded) {
      this.stockError =
        'Delivery charges are not available. Please try again.';
      return;
    }

    // VALIDATE FORM
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    // VALIDATE CART
    if (this.cartItems.length === 0) {
      this.stockError =
        'Your cart is empty. Please add products before checkout.';
      return;
    }

    // VALIDATE STOCK
    const stockValidation = this.cartService.validateCart();

    if (!stockValidation.success) {
      this.stockError = stockValidation.message;
      return;
    }

    const currentCartItems = this.cartService.getCartItems();

    const formValue = this.checkoutForm.getRawValue();

    this.isSubmitting = true;

    const currentSubtotal = currentCartItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );

    // BACKEND CALCULATES ALL CHARGES USING MONGODB SETTINGS
    const json: any = {

      customer: {
        name: formValue.name!,
        mobile: formValue.mobile!,
        email: formValue.email ?? '',
        address: formValue.address!,

        deliveryPersonName: formValue.deliveryPersonName!,
        deliveryPersonEmail: formValue.deliveryPersonEmail!,
        deliveryPhone: formValue.deliveryPhone!,

        city: formValue.city!,
        pincode: formValue.pincode!,

        ...(this.customerLocation
          ? { location: this.customerLocation }
          : {})
      },

      items: currentCartItems,
      subtotal: currentSubtotal,

      paymentMethod: formValue.paymentMethod as 'COD' | 'ONLINE'

    };

    console.log('Creating order:', json);

    this.orderService.createOrder(json).subscribe({

      next: (order) => {

        this.cartService.clearCart();

        // REFRESH INVENTORY
        this.productService.getActiveProducts().subscribe({

          next: () => {
            this.router.navigate(['/order-success'], {
              state: { orderId: order.orderId }
            });
          },

          error: (error) => {

            console.error(
              'Unable to refresh product stock:',
              error
            );

            this.router.navigate(['/order-success'], {
              state: { orderId: order.orderId }
            });
          }

        });
      },

      error: (error) => {

        console.error('Order creation failed:', error);

        this.stockError =
          error?.error?.message ||
          'Unable to place your order. Please try again.';

        this.isSubmitting = false;
      }

    });

  }

}