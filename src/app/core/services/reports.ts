
import {
  Injectable,
  inject,
  PLATFORM_ID
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';
import {
  HttpClient,
  HttpHeaders,
  HttpParams
} from '@angular/common/http';

import { Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

// =====================================
// REPORT INTERFACES
// =====================================

export interface ReportSummary {
  totalOrders: number;
  totalRevenue: number;
  deliveredRevenue: number;
  cancelledOrders: number;
  averageOrderValue: number;
  totalCustomers: number;
}

export interface DailySale {
  _id: string;
  revenue: number;
  orders: number;
}

export interface OrderStatusReport {
  _id: string;
  count: number;
}

export interface TopProductReport {
  productId: string;
  name: string;
  weight: string;
  quantitySold: number;
  revenue: number;
}

export interface PaymentReport {
  _id: string;
  orders: number;
  revenue: number;
}

export interface AdminReportsResponse {
  success: boolean;
  message: string;
  filters: {
    from: string;
    to: string;
  };
  summary: ReportSummary;
  statusSummary: OrderStatusReport[];
  dailySales: DailySale[];
  topProducts: TopProductReport[];
  paymentSummary: PaymentReport[];
}

// =====================================
// REPORTS SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})
export class ReportsService {

  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);

  private apiUrl =
    `${environment.apiUrl}/order/admin/reports`;

  // =====================================
  // GET ADMIN REPORTS
  // =====================================

  getReports(
    from: string,
    to: string
  ): Observable<AdminReportsResponse> {

    // Check browser before accessing localStorage
    if (!isPlatformBrowser(this.platformId)) {
      return throwError(
        () => new Error('Reports can only be loaded in the browser.')
      );
    }

    const token = localStorage.getItem('nutnest-access-token');

    if (!token) {
      return throwError(
        () => new Error('Admin access token not found. Please login again.')
      );
    }

    const params = new HttpParams()
      .set('from', from)
      .set('to', to);

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.get<AdminReportsResponse>(
      this.apiUrl,
      {
        params,
        headers
      }
    );
  }
}
