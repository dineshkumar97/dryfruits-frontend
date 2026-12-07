
import {
  Component,
  OnInit,
  Inject,
  PLATFORM_ID,
  signal,
  computed
} from '@angular/core';

import {
  CommonModule,
  DatePipe,
  isPlatformBrowser
} from '@angular/common';

import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import {
  ContactEnquiry,
  ContactEnquiryService,
  ContactStatus
} from '../../../core/services/contact-enquiry';

import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';

@Component({
  selector: 'app-enquires',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, CountUp],
  templateUrl: './enquires.html',
  styleUrl: './enquires.scss'
})
export class Enquires implements OnInit {

  // =====================================
  // SSR AND AUTHENTICATION
  // =====================================

  private readonly isBrowser: boolean;
  private readonly tokenKey = 'nutnest-access-token';

  // =====================================
  // ENQUIRIES
  // =====================================

  enquiries: ContactEnquiry[] = [];

  selectedEnquiry: ContactEnquiry | null = null;

  // =====================================
  // LOADING
  // =====================================

  isLoading = false;
  isDetailsLoading = false;
  isUpdating = false;
  isSendingReply = false;

  // =====================================
  // SEARCH AND FILTER
  // =====================================

  searchText = '';

  selectedStatus: ContactStatus | '' = '';

  // =====================================
  // PAGINATION
  // =====================================

  currentPage = 1;
  pageSize = 10;

  totalRecords = 0;
  totalPages = 0;

  // =====================================
  // ENQUIRY STATISTICS - SIGNALS
  // =====================================

  totalEnquiries = signal<number>(0);

  newEnquiries = signal<number>(0);

  readEnquiries = signal<number>(0);

  repliedEnquiries = signal<number>(0);

  closedEnquiries = signal<number>(0);

  // =====================================
  // REPLY
  // =====================================

  replyMessage = '';

  readonly replyCharacterCount = computed(
    () => this.replyMessage.length
  );

  readonly statuses: ContactStatus[] = [
    'NEW',
    'READ',
    'REPLIED',
    'CLOSED'
  ];

  constructor(
    private contactService: ContactEnquiryService,
    private toast: Toast,
    private router: Router,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {

    if (!this.isBrowser) return;

    if (!this.validateAdminSession()) return;

    this.loadEnquiries();

  }

  // =====================================
  // COMMON ADMIN VALIDATION
  // =====================================

  private validateAdminSession(): boolean {

    if (!this.isBrowser) return false;

    const token = localStorage.getItem(this.tokenKey);

    if (token) return true;

    this.toast.error('Please login to continue.');

    this.router.navigate(['/admin-login'], {
      replaceUrl: true
    });

    return false;
  }

  // =====================================
  // COMMON API ERROR
  // =====================================

  private handleApiError(
    error: HttpErrorResponse,
    message: string
  ): void {

    console.error('Enquiries API error:', error);

    if (error.status === 401 || error.status === 403) {

      localStorage.removeItem(this.tokenKey);

      localStorage.removeItem('nutnest-user');

      this.toast.error(
        error.status === 401
          ? 'Session expired. Please login again.'
          : 'You are not authorized to access this page.'
      );

      this.router.navigate(['/admin-login'], {
        replaceUrl: true
      });

      return;
    }

    this.toast.error(error.error?.message || message);

  }

  // =====================================
  // LOAD ENQUIRIES
  // =====================================

  loadEnquiries(): void {

    if (!this.validateAdminSession() || this.isLoading) return;

    this.isLoading = true;

    this.contactService.getAllContacts(
      this.currentPage,
      this.pageSize,
      this.selectedStatus,
      this.searchText
    ).subscribe({

      next: (response) => {

        this.isLoading = false;

        if (response.success) {

          this.enquiries = response.data || [];

          this.totalRecords =
            Number(response.pagination?.total) || 0;

          this.currentPage =
            Number(response.pagination?.page) || 1;

          this.totalPages =
            Number(response.pagination?.totalPages) || 0;

          // Total count from backend
          this.totalEnquiries.set(this.totalRecords);

          // Current page statistics
          this.updateStatistics();

        } else {

          this.toast.error(
            response.message || 'Unable to load enquiries.'
          );

        }

      },

      error: (error: HttpErrorResponse) => {

        this.isLoading = false;

        this.handleApiError(
          error,
          'Failed to load enquiries.'
        );

      }

    });

  }

  // =====================================
  // UPDATE STATISTICS
  // =====================================

  private updateStatistics(): void {

    this.newEnquiries.set(
      this.enquiries.filter(
        item => item.status === 'NEW'
      ).length
    );

    this.readEnquiries.set(
      this.enquiries.filter(
        item => item.status === 'READ'
      ).length
    );

    this.repliedEnquiries.set(
      this.enquiries.filter(
        item => item.status === 'REPLIED'
      ).length
    );

    this.closedEnquiries.set(
      this.enquiries.filter(
        item => item.status === 'CLOSED'
      ).length
    );

  }

  // =====================================
  // SEARCH
  // =====================================

  searchEnquiries(): void {

    this.currentPage = 1;

    this.loadEnquiries();

  }

  // =====================================
  // FILTER
  // =====================================

  filterByStatus(): void {

    this.currentPage = 1;

    this.loadEnquiries();

  }

  // =====================================
  // CLEAR FILTERS
  // =====================================

  clearFilters(): void {

    this.searchText = '';

    this.selectedStatus = '';

    this.currentPage = 1;

    this.loadEnquiries();

  }

  // =====================================
  // VIEW ENQUIRY
  // =====================================

  viewEnquiry(id: string): void {

    if (!this.validateAdminSession()) return;

    if (this.isDetailsLoading) return;

    this.isDetailsLoading = true;

    this.selectedEnquiry = null;

    this.replyMessage = '';

    this.contactService.getContactById(id).subscribe({

      next: (response) => {

        this.isDetailsLoading = false;

        if (response.success) {

          this.selectedEnquiry = response.data;

        } else {

          this.toast.error(
            response.message || 'Unable to load enquiry.'
          );

        }

      },

      error: (error: HttpErrorResponse) => {

        this.isDetailsLoading = false;

        this.handleApiError(
          error,
          'Failed to load enquiry.'
        );

      }

    });

  }

  // =====================================
  // CLOSE DETAILS
  // =====================================

  closeDetails(): void {

    this.selectedEnquiry = null;

    this.replyMessage = '';

  }

  // =====================================
  // UPDATE STATUS
  // =====================================

  updateStatus(
    enquiry: ContactEnquiry,
    status: ContactStatus
  ): void {

    if (!this.validateAdminSession()) return;

    if (
      this.isUpdating ||
      enquiry.status === status
    ) return;

    this.isUpdating = true;

    this.contactService.updateContactStatus(
      enquiry._id,
      status
    ).subscribe({

      next: (response) => {

        this.isUpdating = false;

        if (response.success) {

          this.selectedEnquiry = response.data;

          this.toast.success(
            response.message || 'Status updated successfully.'
          );
          this.closeDetails();
          this.loadEnquiries();

        } else {

          this.toast.error(
            response.message || 'Unable to update status.'
          );

        }

      },

      error: (error: HttpErrorResponse) => {

        this.isUpdating = false;

        this.handleApiError(
          error,
          'Failed to update status.'
        );

      }

    });

  }

  // =====================================
  // SEND CUSTOMER REPLY
  // =====================================

  sendReply(): void {

    if (!this.validateAdminSession()) return;

    if (!this.selectedEnquiry || this.isSendingReply) return;

    const message = this.replyMessage.trim();

    // Single validation
    if (
      !message ||
      message.length > 5000 ||
      this.selectedEnquiry.status === 'CLOSED'
    ) {

      this.toast.error(
        !message
          ? 'Please enter a reply message.'
          : message.length > 5000
            ? 'Reply cannot exceed 5000 characters.'
            : 'This enquiry is closed.'
      );

      return;

    }

    this.isSendingReply = true;

    this.contactService.sendReply(
      this.selectedEnquiry._id,
      message
    ).subscribe({

      next: (response) => {

        this.isSendingReply = false;

        if (response.success) {

          this.selectedEnquiry = response.data;

          this.replyMessage = '';

          this.loadEnquiries();

          this.toast.success(
            response.message || 'Reply added successfully.'
          );

        } else {

          this.toast.error(
            response.message || 'Unable to add reply.'
          );

        }

      },

      error: (error: HttpErrorResponse) => {

        this.isSendingReply = false;

        this.handleApiError(
          error,
          'Failed to add reply.'
        );

      }

    });

  }

  // =====================================
  // PAGINATION
  // =====================================

  previousPage(): void {

    if (this.currentPage > 1) {

      this.currentPage--;

      this.loadEnquiries();

    }

  }

  nextPage(): void {

    if (this.currentPage < this.totalPages) {

      this.currentPage++;

      this.loadEnquiries();

    }

  }

  // =====================================
  // REFRESH
  // =====================================

  refresh(): void {

    this.loadEnquiries();

  }

  // =====================================
  // STATUS CLASS
  // =====================================

  getStatusClass(status: ContactStatus): string {

    return status.toLowerCase();

  }

  // =====================================
  // MESSAGE COUNT
  // =====================================

  getMessageCount(enquiry: ContactEnquiry): number {

    return (enquiry.replies?.length || 0) + 1;

  }

  // =====================================
  // PAGINATION RECORD NUMBERS
  // =====================================

  get startRecord(): number {

    return this.totalRecords === 0
      ? 0
      : (this.currentPage - 1) * this.pageSize + 1;

  }

  get endRecord(): number {

    return Math.min(
      this.currentPage * this.pageSize,
      this.totalRecords
    );

  }

}
