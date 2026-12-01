
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  Inject,
  PLATFORM_ID
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
  NavigationEnd
} from '@angular/router';

import { filter, Subscription } from 'rxjs';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss'
})
export class AdminLayout implements OnInit, OnDestroy {

  // Browser detection
  private readonly isBrowser: boolean;

  // Sidebar
  isSidebarOpen = false;

  // Profile dropdown
  isProfileMenuOpen = false;

  // Login page detection
  isLoginPage = false;

  // Scroll detection
  isScrolled = false;

  // Admin details
  adminName = 'Administrator';
  adminEmail = 'RATA SREE. Store';
  adminInitial = 'A';

  private routerSubscription?: Subscription;

  constructor(
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {

    this.checkCurrentRoute();

    this.loadAdminDetails();

    this.routerSubscription = this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd)
      )
      .subscribe(() => {

        this.checkCurrentRoute();

        this.loadAdminDetails();

      });

  }

  // =====================================
  // ROUTE CHECK
  // =====================================

  private checkCurrentRoute(): void {

    const currentUrl = this.router.url.split('?')[0];

    this.isLoginPage = currentUrl === '/admin-login';

    this.closeSidebar();

    this.closeProfileMenu();

  }

  // =====================================
  // LOAD ADMIN DETAILS
  // =====================================

  private loadAdminDetails(): void {

    if (!this.isBrowser) return;

    try {

      const userData = localStorage.getItem('nutnest-user');

      if (!userData) {

        this.resetAdminDetails();

        return;

      }

      const user = JSON.parse(userData);

      this.adminName = user.name || 'Administrator';

      this.adminEmail = user.email || 'RATA SREE. Store';

      this.adminInitial = this.adminName
        .charAt(0)
        .toUpperCase();

    } catch (error) {

      console.error('Unable to load admin details:', error);

      this.resetAdminDetails();

    }

  }

  // =====================================
  // RESET ADMIN DETAILS
  // =====================================

  private resetAdminDetails(): void {

    this.adminName = 'Administrator';

    this.adminEmail = 'RATA SREE. Store';

    this.adminInitial = 'A';

  }

  // =====================================
  // SIDEBAR
  // =====================================

  toggleSidebar(): void {

    this.isSidebarOpen = !this.isSidebarOpen;

    this.closeProfileMenu();

  }

  closeSidebar(): void {

    this.isSidebarOpen = false;

  }

  // =====================================
  // PROFILE DROPDOWN
  // =====================================

  toggleProfileMenu(): void {

    this.isProfileMenuOpen = !this.isProfileMenuOpen;

  }

  closeProfileMenu(): void {

    this.isProfileMenuOpen = false;

  }

  // =====================================
  // OPEN PROFILE
  // =====================================

  openProfile(): void {

    this.closeProfileMenu();

    this.router.navigate(['/admin/profile']);

  }

  // =====================================
  // SCROLL
  // =====================================

  @HostListener('window:scroll')
  onWindowScroll(): void {

    if (!this.isBrowser) return;

    this.isScrolled = window.scrollY > 30;

  }

  // =====================================
  // LOGOUT
  // =====================================

  logout(): void {

    this.closeProfileMenu();

    this.closeSidebar();

    if (this.isBrowser) {

      localStorage.removeItem('nutnest-access-token');

      localStorage.removeItem('nutnest-user');

    }

    this.resetAdminDetails();

    this.router.navigate(['/admin-login'], {
      replaceUrl: true
    });

  }

  // =====================================
  // DESTROY SUBSCRIPTION
  // =====================================

  ngOnDestroy(): void {

    this.routerSubscription?.unsubscribe();

  }

}
