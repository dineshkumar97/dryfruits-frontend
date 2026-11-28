
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import {
  HttpClient,
  HttpParams,
  HttpHeaders
} from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { isPlatformBrowser } from '@angular/common';

export interface ContactRequest {
  fullName: string;
  mobile: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactReply {
  _id?: string;
  sender: 'ADMIN' | 'CUSTOMER';
  message: string;
  senderName: string;
  senderEmail: string;
  sentAt: string;
  createdAt:string
}

export interface ContactEnquiry {
  _id: string;
  userId: string;
  fullName: string;
  mobile: string;
  email: string;
  subject: string;
  message: string;
  status:
  | 'NEW'
  | 'READ'
  | 'REPLIED'
  | 'CUSTOMER_REPLIED'
  | 'CLOSED';
  replies: ContactReply[];
  createdAt: string;
  updatedAt: string;
  lastReplyAt?: string;
}

export interface ContactResponse {
  success: boolean;
  message: string;
  data?: any;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ContactService {

  private readonly apiUrl = `${environment.apiUrl}/contact`;

  constructor(private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object) { }


  private getHeaders(): HttpHeaders {
    if (!isPlatformBrowser(this.platformId)) {
      return new HttpHeaders();
    }

    const token = localStorage.getItem('nutnest-access-token');

    console.log('Token available:', !!token);

    return new HttpHeaders({
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    });
  }

  getMyEnquiries(): Observable<ContactResponse> {
    const headers = this.getHeaders();

    console.log('Authorization header:', headers.has('Authorization'));

    return this.http.get<ContactResponse>(
      `${this.apiUrl}/my-enquiries`,
      { headers }
    );
  }

  //  getMyEnquiries(): Observable<ContactResponse> {
  //     console.log('helllo', this.getHeaders())
  //     return this.http.get<ContactResponse>(
  //       `${this.apiUrl}/my-enquiries`,
  //       { headers: this.getHeaders() }
  //     );
  //   }

  // =====================================
  // CUSTOMER: SUBMIT ENQUIRY
  // =====================================

  submitContact(data: ContactRequest): Observable<ContactResponse> {
    return this.http.post<ContactResponse>(
      this.apiUrl,
      data,
      { headers: this.getHeaders() }
    );
  }

  // =====================================
  // CUSTOMER: GET MY ENQUIRIES
  // =====================================


  // =====================================
  // CUSTOMER: GET ENQUIRY BY ID
  // =====================================

  getMyEnquiryById(id: string): Observable<ContactResponse> {
    return this.http.get<ContactResponse>(
      `${this.apiUrl}/my-enquiries/${id}`,
      { headers: this.getHeaders() }
    );
  }

  // =====================================
  // CUSTOMER: REPLY
  // =====================================

  customerReply(
    id: string,
    replyMessage: string
  ): Observable<ContactResponse> {
    return this.http.post<ContactResponse>(
      `${this.apiUrl}/${id}/customer-reply`,
      { replyMessage },
      { headers: this.getHeaders() }
    );
  }

  // =====================================
  // ADMIN: GET ALL ENQUIRIES
  // =====================================

  getAllContacts(
    page = 1,
    limit = 10,
    status = '',
    search = ''
  ): Observable<ContactResponse> {

    let params = new HttpParams()
      .set('page', page)
      .set('limit', limit);

    if (status) {
      params = params.set('status', status);
    }

    if (search) {
      params = params.set('search', search);
    }

    return this.http.get<ContactResponse>(
      this.apiUrl,
      {
        params,
        headers: this.getHeaders()
      }
    );
  }

  // =====================================
  // ADMIN: GET ENQUIRY BY ID
  // =====================================

  getContactById(id: string): Observable<ContactResponse> {
    return this.http.get<ContactResponse>(
      `${this.apiUrl}/${id}`,
      { headers: this.getHeaders() }
    );
  }

  // =====================================
  // ADMIN: REPLY TO CUSTOMER
  // =====================================

  sendContactReply(
    id: string,
    replyMessage: string
  ): Observable<ContactResponse> {
    return this.http.post<ContactResponse>(
      `${this.apiUrl}/${id}/reply`,
      { replyMessage },
      { headers: this.getHeaders() }
    );
  }

  // =====================================
  // ADMIN: UPDATE STATUS
  // =====================================

  updateContactStatus(
    id: string,
    status: string
  ): Observable<ContactResponse> {
    return this.http.patch<ContactResponse>(
      `${this.apiUrl}/${id}/status`,
      { status },
      { headers: this.getHeaders() }
    );
  }

}
