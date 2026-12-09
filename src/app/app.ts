import { Component, signal, inject, PLATFORM_ID, HostListener } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { Loading } from './core/services/loading';
import { Toast } from './core/services/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('dryfruits-frontend');

  loadingService = inject(Loading);
  toastService = inject(Toast);

  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  constructor() {
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd)
      )
      .subscribe(() => {

        if (isPlatformBrowser(this.platformId)) {
          window.scrollTo({
            top: 0,
            left: 0,
            behavior: 'smooth'
          });
        }

      });
  }

  /* @HostListener('document:keydown', ['$event'])
  preventDevTools(event: KeyboardEvent): void {

    // F12
    if (event.key === 'F12') {
      event.preventDefault();
    }

    // Ctrl + Shift + I
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'i') {
      event.preventDefault();
    }

    // Ctrl + Shift + J
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'j') {
      event.preventDefault();
    }

    // Ctrl + U
    if (event.ctrlKey && event.key.toLowerCase() === 'u') {
      event.preventDefault();
    }
  }

  @HostListener('document:contextmenu', ['$event'])
  preventRightClick(event: MouseEvent): void {
    event.preventDefault();
  } */

}