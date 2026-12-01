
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

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class Checkout {

  checkoutForm;
  stockError = '';
  isSubmitting = false;

  private isBrowser: boolean;

  readonly deliveryCharge = 12;
  readonly deliveryDiscount = 12;
  readonly handlingCharge = 2;

  isRegisteredCustomer = false;

  constructor(
    private fb: FormBuilder,
    public cartService: CartService,
    private orderService: OrderService,
    private router: Router,
    private productService: ProductService,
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

      // Delivery person name
      deliveryPersonName: ['', [
        Validators.required,
        Validators.minLength(3)
      ]],

      // Delivery person email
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
  }

  // Load registered customer information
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

      // Disable registered customer's contact details
      if (this.isRegisteredCustomer) {
        this.checkoutForm.get('mobile')?.disable();
        this.checkoutForm.get('email')?.disable();
      }

    } catch (error) {

      console.error('Unable to load customer details:', error);

      this.isRegisteredCustomer = false;
    }
  }

  // Cart items
  get cartItems() {
    return this.cartService.getCartItems();
  }

  // Discounted subtotal
  get subtotal(): number {
    return this.cartService.getSubtotal();
  }

  // Original subtotal
  get originalSubtotal(): number {
    return this.cartItems.reduce(
      (total, item) => total + item.oldPrice * item.quantity,
      0
    );
  }

  // Total quantity
  get getTotalQuantity(): number {
    return this.cartService.getTotalQuantity();
  }

  // Product savings
  get totalSavings(): number {
    return this.cartItems.reduce(
      (total, item) =>
        total + Math.max(0, item.oldPrice - item.price) * item.quantity,
      0
    );
  }

  // Delivery charge after discount
  get finalDeliveryCharge(): number {
    return Math.max(
      0,
      this.deliveryCharge - this.deliveryDiscount
    );
  }

  // Grand total
  get grandTotal(): number {
    return (
      this.subtotal +
      this.finalDeliveryCharge +
      this.handlingCharge
    );
  }

  // Savings percentage
  get totalSavingsPercentage(): number {
    if (this.originalSubtotal <= 0) {
      return 0;
    }

    return Math.round(
      (this.totalSavings / this.originalSubtotal) * 100
    );
  }

  // Product discount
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

  // Field validation
  isFieldInvalid(fieldName: string): boolean {
    const field = this.checkoutForm.get(fieldName);
    return !!field && field.invalid && field.touched;
  }

  // Field error messages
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

  // Place order
  placeOrder(): void {

    this.stockError = '';

    if (this.isSubmitting) {
      return;
    }

    // Validate form
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    // Validate cart
    if (this.cartItems.length === 0) {
      this.stockError =
        'Your cart is empty. Please add products before checkout.';
      return;
    }

    // Validate stock
    const stockValidation = this.cartService.validateCart();

    if (!stockValidation.success) {
      this.stockError = stockValidation.message;
      return;
    }

    const currentCartItems = this.cartService.getCartItems();

    // Includes disabled mobile and email controls
    const formValue = this.checkoutForm.getRawValue();

    this.isSubmitting = true;

    // Calculate subtotal
    const currentSubtotal = currentCartItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );

    // Calculate charges
    const currentDeliveryCharge = this.finalDeliveryCharge;
    const currentHandlingCharge = this.handlingCharge;

    // Create order payload
    const json = {

      customer: {
        name: formValue.name!,
        mobile: formValue.mobile!,
        email: formValue.email ?? '',
        address: formValue.address!,

        deliveryPersonName: formValue.deliveryPersonName!,
        deliveryPersonEmail: formValue.deliveryPersonEmail!,
        deliveryPhone: formValue.deliveryPhone!,

        city: formValue.city!,
        pincode: formValue.pincode!
      },

      items: currentCartItems,
      subtotal: currentSubtotal,
      deliveryCharge: currentDeliveryCharge,
      handlingCharge: currentHandlingCharge,
      totalAmount:
        currentSubtotal +
        currentDeliveryCharge +
        currentHandlingCharge,

      paymentMethod: formValue.paymentMethod as 'COD' | 'ONLINE'

    };

    console.log(json);

    this.orderService.createOrder(json).subscribe({

      next: (order) => {

        this.cartService.clearCart();

        // Refresh inventory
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
