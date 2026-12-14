
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';

import { Observable, map } from 'rxjs';
import { CartItem } from './cart';
import { environment } from '../../../environments/environment';

export interface CreateOrderPayload {
  customer: {
    name: string;
    mobile: string;
    email: string;
    address: string;
    city: string;
    pincode: string;
  };

  items: CartItem[];
  subtotal: number;
  deliveryCharge: number;
  handlingCharge: number;
  totalAmount: number;
  paymentMethod: 'COD' | 'ONLINE';
}
export interface StockSummary {
  productId: string;
  productName: string;
  category: string;
  weight: string;
  sold: number;
  available: number;
  availablePacks?: number;
  totalRevenue: number;
  totalRevenueWithDelivery: number;
  totalRevenueWithDeliveryAndHandling: number;
}


interface StockSummaryApiResponse {
  success: boolean;
  totalProducts: number;
  summary: StockSummary[];
}

export interface Order {
  orderId: string;
  customer: {
    name: string;
    mobile: string;
    email: string;
    address: string;
    city: string;
    pincode: string;
    deliveryPhone?: string;
    deliveryPersonName?: string;
    deliveryPersonEmail?: string;
    uniqueUserId?: string;
  };
  items: {
    productId: string;
    name: string;
    category?: string;
    image: string;
    weight: string;
    price: number;
    oldPrice: number;
    quantity: number;
  }[];
  subtotal: number;
  paymentMethod: 'COD' | 'ONLINE';
  createdAt: string;
  status: string;
  deliveryBaseCharge?: number;
  deliveryCharge?: number;
  deliveryDiscount?: number;
  handlingCharge?: number;
  totalAmount?: number;

  cancellation?: {
    reason?: string;
    additionalComments?: string;
    cancelledBy?: 'CUSTOMER' | 'ADMIN' | null;
    cancelledAt?: string | null;
  };

}

interface OrderApiItem {
  productId: string;
  name: string;
  image: string;
  weight: string;
  price: number;
  oldPrice: number;
  quantity: number;
}
export interface RegisteredCustomer {
  _id: string;
  uniqueUserId: string;
  name: string;
  phone?: string;
  mobile?: string;
  email: string;
  status: string;
  createdAt: string;

  deliveryPersonName?: string;
  deliveryPhone?: string;
  deliveryPersonEmail?: string;
  address?: string;
  city?: string;
  pincode?: string;

  totalOrders?: number;
  totalSpent?: number;
}

export interface RegisteredCustomersApiResponse {
  success: boolean;
  totalRevenue: number;
  customers: RegisteredCustomer[];
}

interface OrderApiResponse {
  success: boolean;
  message: string;
  order: Order;
}

interface OrdersApiResponse {
  success: boolean;
  orders: Order[];
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {

  private apiUrl = `${environment.apiUrl}/order`;
  private readonly isBrowser: boolean;

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  // AUTHORIZATION HEADER

  private getHeaders(): HttpHeaders {

    const token = this.isBrowser
      ? localStorage.getItem('nutnest-access-token')
      : null;

    return token
      ? new HttpHeaders({
        Authorization: `Bearer ${token}`
      })
      : new HttpHeaders();

  }

  // CREATE ORDER


  createOrder(orderData: {
    customer: Order['customer'];
    items: CartItem[];
    subtotal: number;
    deliveryCharge: number;
    handlingCharge: number;
    totalAmount: number;
    paymentMethod: 'COD' | 'ONLINE';
  }): Observable<Order> {

    const items: OrderApiItem[] = orderData.items.map(item => {

      if (!item.mongoId) {
        throw new Error(
          `MongoDB ID is missing for ${item.name}. Please refresh the product catalogue.`
        );
      }

      return {
        productId: item.mongoId,
        name: item.name,
        image: item.image,
        weight: item.weight,
        price: item.price,
        oldPrice: item.oldPrice,
        quantity: item.quantity
      };

    });

    return this.http.post<OrderApiResponse>(
      this.apiUrl,
      {
        ...orderData,
        items
      },
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => response.order)
    );

  }


  // GET ALL ADMIN ORDERS

  getAdminOrders(): Observable<Order[]> {

    return this.http.get<OrdersApiResponse>(
      `${this.apiUrl}/admin`,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => response.orders)
    );

  }

  // GET ORDER BY ID

  getOrderById(orderId: string): Observable<Order> {

    return this.http.get<OrderApiResponse>(
      `${this.apiUrl}/${orderId}`,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => response.order)
    );

  }

  // UPDATE ORDER STATUS

  updateOrderStatus(
    orderId: string,
    status: string
  ): Observable<Order> {

    return this.http.put<OrderApiResponse>(
      `${this.apiUrl}/${orderId}/status`,
      { status },
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => response.order)
    );

  }

  getMyOrders(): Observable<Order[]> {
    return this.http
      .get<OrdersApiResponse>(
        `${this.apiUrl}/my-orders`,
        { headers: this.getHeaders() }
      )
      .pipe(
        map(response => response.orders)
      );
  }
  // GET REGISTERED CUSTOMERS ONLY

  getRegisteredCustomers(): Observable<RegisteredCustomersApiResponse> {

    return this.http.get<RegisteredCustomersApiResponse>(
      `${this.apiUrl}/admin/registered-customers`,
      {
        headers: this.getHeaders()
      }
    );

  }

  // ADMIN: SOFT DELETE CUSTOMER

  deleteCustomer(customerId: string): Observable<{
    success: boolean;
    message: string;
    customer?: {
      _id: string;
      name: string;
      uniqueUserId: string;
    };
  }> {
    return this.http.delete<{
      success: boolean;
      message: string;
      customer?: {
        _id: string;
        name: string;
        uniqueUserId: string;
      };
    }>(
      `${environment.apiUrl}/user/delete-customer/${customerId}`,
      {
        headers: this.getHeaders()
      }
    );
  }

  // GET ADMIN STOCK SUMMARY

  getAdminStockSummary(): Observable<StockSummary[]> {

    return this.http.get<StockSummaryApiResponse>(
      `${this.apiUrl}/admin/stock-summary`,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => response.summary)
    );

  }

  // CUSTOMER: CANCEL ORDER

  cancelOrder(
    orderId: string,
    reason: string,
    additionalComments = ''
  ) {
    return this.http.put<{ order: Order }>(
      `${this.apiUrl}/${orderId}/cancel`,
      { reason, additionalComments },
      { headers: this.getHeaders() }
    );
  }




}

