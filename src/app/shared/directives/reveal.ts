import {
  Directive,
  ElementRef,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  PLATFORM_ID
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import { prefersReducedMotion } from './motion';

export type RevealEffect = 'up' | 'left' | 'right' | 'zoom' | 'fade';

/**
 * Animates an element in when it scrolls into view.
 *
 *   <div appReveal>...</div>                      slides up (default)
 *   <div appReveal="left">...</div>               slides in from the left
 *   <div appReveal [revealDelay]="120">...</div>  waits 120 ms first
 *
 * Inside an @for loop, stagger the items:
 *   [revealDelay]="($index % 3) * 120"
 *
 * The animation itself lives in src/styles.scss (.rs-reveal classes).
 * On the server nothing is hidden, so the page content is always readable
 * even before JavaScript runs.
 */
@Directive({
  selector: '[appReveal]',
  standalone: true
})
export class Reveal implements OnInit, OnDestroy {

  // Effect name. Leave the attribute empty for the default "up".
  @Input('appReveal') effect: RevealEffect | '' = 'up';

  // Delay in milliseconds before the animation starts.
  @Input() revealDelay = 0;

  private observer?: IntersectionObserver;

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) {
      return;
    }

    const element = this.elementRef.nativeElement;
    const effect = this.effect || 'up';

    element.classList.add('rs-reveal', `rs-reveal-${effect}`);

    element.style.setProperty(
      '--rs-delay',
      `${Number(this.revealDelay) || 0}ms`
    );

    this.observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          element.classList.add('rs-in');
          this.disconnect();
        }
      },
      {
        threshold: 0,
        rootMargin: '0px 0px -40px 0px'
      }
    );

    this.observer.observe(element);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  private disconnect(): void {
    this.observer?.disconnect();
    this.observer = undefined;
  }
}
