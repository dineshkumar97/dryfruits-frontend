import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const authErrorInterceptor: HttpInterceptorFn = (req, next) => {

  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {

      const message = String(
        error.error?.message ||
        error.error?.error ||
        error.error ||
        ''
      ).toLowerCase();

      const isAuthError =
        message.includes('user not found') ||
        message.includes('missing token');

      if (isAuthError && isPlatformBrowser(platformId)) {

        localStorage.removeItem('nutnest-access-token');
        localStorage.removeItem('nutnest-user');

        void router.navigate(['/login']);
      }

      return throwError(() => error);
    })
  );
};