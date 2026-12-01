
import { Injectable, Inject, PLATFORM_ID, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LoginResponse {
  message: string;
  token: string;
  data: {
    _id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    pincode: string;
    role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
    status: string;
    uniqueUserId: string;
  };
}
export interface UpdateProfileRequest {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  profileImage?: string;
}

export interface UpdateProfileResponse {
  success: boolean;
  message: string;
  data: LoginResponse['data'] & {
    address?: string;
    city?: string;
    pincode?: string;
    profileImage?: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = `${environment.apiUrl}/user`;
private platformId = inject(PLATFORM_ID);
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

  login(email: string, password: string): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/authenticate`,
      { email, password }
    ).pipe(
      tap(response => {

        if (this.isBrowser) {
          localStorage.setItem(
            'nutnest-access-token',
            response.token
          );

          localStorage.setItem(
            'nutnest-user',
            JSON.stringify(response.data)
          );
        }

      })
    );
  }

  checkCustomerMobile(phone: string): Observable<LoginResponse> {

    return this.http.post<LoginResponse>(
      `${this.apiUrl}/check-customer-mobile`,
      { phone }
    ).pipe(
      tap(response => {

        if (this.isBrowser) {
          localStorage.setItem(
            'nutnest-access-token',
            response.token
          );

          localStorage.setItem(
            'nutnest-user',
            JSON.stringify(response.data)
          );
        }

      })
    );
  }

  logout(): void {

    if (this.isBrowser) {
      localStorage.removeItem('nutnest-access-token');
      localStorage.removeItem('nutnest-user');
    }

  }

  getToken(): string | null {

    if (!this.isBrowser) return null;

    return localStorage.getItem('nutnest-access-token');
  }

  getUser(): LoginResponse['data'] | null {

    if (!this.isBrowser) return null;

    const user = localStorage.getItem('nutnest-user');

    return user ? JSON.parse(user) : null;
  }


  isLoggedIn(): boolean {
  if (!isPlatformBrowser(this.platformId)) {
    return false;
  }

  return !!localStorage.getItem('nutnest-access-token');
}
updateProfile(
  profile: UpdateProfileRequest
): Observable<UpdateProfileResponse> {

  return this.http.put<UpdateProfileResponse>(
    `${this.apiUrl}/profile`,
    profile,
    {
      headers: this.getHeaders()
    }
  ).pipe(
    tap(response => {

      if (this.isBrowser && response.data) {

        const currentUser = this.getUser();

        const updatedUser = {
          ...currentUser,
          ...response.data
        };

        localStorage.setItem(
          'nutnest-user',
          JSON.stringify(updatedUser)
        );

      }

    })
  );
}
}
