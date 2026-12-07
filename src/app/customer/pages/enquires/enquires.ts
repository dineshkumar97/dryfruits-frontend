import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import {
  CommonModule,
  DatePipe,
  isPlatformBrowser
} from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import {
  ContactService,
  ContactEnquiry
} from '../../../core/services/contact';

import { Toast } from '../../../core/services/toast';
import { CountUp } from '../../../shared/directives/count-up';

@Component({
  selector: 'app-enquires',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink, CountUp],
  templateUrl: './enquires.html',
  styleUrl: './enquires.scss',
})
export class Enquires implements OnInit {

  enquiries: ContactEnquiry[] = [];
  selectedEnquiry: ContactEnquiry | null = null;

  replyMessage = '';

  isLoading = false;
  isDetailLoading = false;
  isSending = false;

  private isBrowser: boolean;

  get activeEnquiries(): number {
    return this.enquiries.filter(enquiry => enquiry.status !== 'CLOSED').length;
  }

  get closedEnquiries(): number {
    return this.enquiries.filter(enquiry => enquiry.status === 'CLOSED').length;
  }

  constructor(
    private contactService: ContactService,
    private toast: Toast,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.loadEnquiries();
    }
  }

  // =====================================
  // LOAD CUSTOMER ENQUIRIES
  // =====================================

  loadEnquiries(): void {

    if (!this.isBrowser || this.isLoading) {
      return;
    }

    this.isLoading = true;

    this.contactService.getMyEnquiries().subscribe({

      next: (response) => {

        this.isLoading = false;

        if (response.success) {

          this.enquiries = response.data || [];

          // IMPORTANT:
          // Do not replace selectedEnquiry with the list response.
          // The list response may not contain the replies array.

        } else {

          this.toast.error(
            response.message || 'Unable to load enquiries.'
          );

        }

      },

      error: (error: HttpErrorResponse) => {

        this.isLoading = false;

        this.toast.error(
          error.error?.message ||
          'Unable to load your enquiries.'
        );

        console.error('My enquiries error:', error);

      }

    });

  }

  // =====================================
  // OPEN CONVERSATION
  // =====================================

  openEnquiry(enquiry: ContactEnquiry): void {

    if (!this.isBrowser || this.isDetailLoading) {
      return;
    }

    this.selectedEnquiry = enquiry;
    this.replyMessage = '';
    this.isDetailLoading = true;

    this.contactService
      .getMyEnquiryById(enquiry._id)
      .subscribe({

        next: (response) => {

          this.isDetailLoading = false;

          if (response.success && response.data) {

            // Use complete detail API response.
            // This response should contain original message and replies.
            this.selectedEnquiry = response.data;

          } else {

            this.toast.error(
              response.message || 'Unable to load conversation.'
            );

          }

        },

        error: (error: HttpErrorResponse) => {

          this.isDetailLoading = false;

          this.toast.error(
            error.error?.message ||
            'Unable to load conversation.'
          );

          console.error('Conversation loading error:', error);

        }

      });

  }

  // =====================================
  // SEND CUSTOMER REPLY
  // =====================================

  sendReply(): void {

    if (
      !this.isBrowser ||
      !this.selectedEnquiry ||
      !this.replyMessage.trim() ||
      this.isSending
    ) {
      return;
    }

    if (this.replyMessage.trim().length > 5000) {

      this.toast.error(
        'Reply cannot exceed 5000 characters.'
      );

      return;
    }

    if (this.selectedEnquiry.status === 'CLOSED') {

      this.toast.error('This enquiry is closed.');

      return;
    }

    const enquiry = this.selectedEnquiry;
    const enquiryId = enquiry._id;
    const message = this.replyMessage.trim();

    this.isSending = true;

    this.contactService
      .customerReply(enquiryId, message)
      .subscribe({

        next: (response) => {

          this.isSending = false;

          if (response.success) {

            this.replyMessage = '';

            this.toast.success(
              response.message ||
              'Your reply has been submitted.'
            );

            // Reload the full conversation from the detail API.
            this.openEnquiry(enquiry);

            // Refresh only the enquiry list.
            // loadEnquiries() no longer replaces selectedEnquiry.
            this.loadEnquiries();

          } else {

            this.toast.error(
              response.message || 'Unable to send reply.'
            );

          }

        },

        error: (error: HttpErrorResponse) => {

          this.isSending = false;

          this.toast.error(
            error.error?.message ||
            'Unable to send reply. Please try again.'
          );

          console.error('Customer reply error:', error);

        }

      });

  }

  // =====================================
  // BACK TO ENQUIRY LIST
  // =====================================

  backToList(): void {

    this.selectedEnquiry = null;
    this.replyMessage = '';
    this.isDetailLoading = false;

  }

  // =====================================
  // STATUS LABEL
  // =====================================

  getStatusLabel(status: string): string {

    const labels: Record<string, string> = {
      NEW: 'New',
      READ: 'Viewed',
      REPLIED: 'Admin Replied',
      CUSTOMER_REPLIED: 'Your Reply Sent',
      CLOSED: 'Closed'
    };

    return labels[status] || status;

  }

  // =====================================
  // STATUS CSS CLASS
  // =====================================

  getStatusClass(status: string): string {

    const classes: Record<string, string> = {
      NEW: 'status-new',
      READ: 'status-read',
      REPLIED: 'status-replied',
      CUSTOMER_REPLIED: 'status-customer',
      CLOSED: 'status-closed'
    };

    return classes[status] || '';

  }

  // =====================================
  // SELECT ENQUIRY
  // Keep compatibility with existing HTML
  // =====================================

  selectEnquiry(enquiry: ContactEnquiry): void {

    this.openEnquiry(enquiry);

  }

}