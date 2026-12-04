
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface StoreSettings {
  _id?: string;
  storeName: string;
  disclaimer: string;

  customerCare: {
    email: string;
    phone: string;
  };

  seller: {
    name: string;
    address: string;
    licenseNumber: string;
  };
  charges: {
    deliveryBaseCharge: number;
    deliveryDiscount: number;
    handlingCharge: number;
    freeDeliveryMinimum: number;
  };

  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  productInformation?: StoreSettingsProductInformation;
}

export interface StoreSettingsResponse {
  success: boolean;
  message: string;
  data: StoreSettings;
}

export interface StoreSettingsProductInformation {
  countryOfOrigin: string;
  ingredients: string;
  allergenInformation: string;
  shelfLife: {
    value: number;
    unit: 'DAYS' | 'MONTHS' | 'YEARS';
  };
  storageInstructions: string;
}

@Injectable({
  providedIn: 'root'
})
export class StoreSettingsService {

  private readonly apiUrl = `${environment.apiUrl}/store-settings`;
  private readonly isBrowser: boolean;

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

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

  // GET STORE SETTINGS
  getStoreSettings(): Observable<StoreSettingsResponse> {
    return this.http.get<StoreSettingsResponse>(
      this.apiUrl
    );
  }

  // UPDATE STORE SETTINGS
  updateStoreSettings(
    settings: Partial<StoreSettings>
  ): Observable<StoreSettingsResponse> {
    return this.http.put<StoreSettingsResponse>(
      this.apiUrl,
      settings,
      {
        headers: this.getHeaders()
      }
    );
  }
}
