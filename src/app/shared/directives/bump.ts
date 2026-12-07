import {
  Directive,
  ElementRef,
  Inject,
  Input,
  PLATFORM_ID,
  Renderer2
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import { prefersReducedMotion } from './motion';

export type BumpEffect = 'pop' | 'wiggle';

/**
 * Plays a short animation every time a value changes.
 * The very first value is ignored, so nothing moves when the page loads.
 *
 *   <span [appBump]="cartCount">{{ cartCount }}</span>              pops
 *   <svg [appBump]="cartCount" bumpEffect="wiggle">...</svg>        wiggles
 *
 * Uses the individual "scale" and "rotate" CSS properties, so it does not
 * fight with any transform the element already has.
 */
@Directive({
  selector: '[appBump]',
  standalone: true
})
export class Bump {

  @Input() bumpEffect: BumpEffect = 'pop';

  private ready = false;
  private last: unknown;

  // The value to watch. Any change after the first one plays the animation.
  @Input('appBump')
  set value(next: unknown) {

    if (!this.ready) {
      this.ready = true;
      this.last = next;
      return;
    }

    if (next === this.last) {
      return;
    }

    this.last = next;
    this.play();
  }

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    private renderer: Renderer2,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  private play(): void {

    if (!isPlatformBrowser(this.platformId) || prefersReducedMotion()) {
      return;
    }

    const element = this.elementRef.nativeElement;

    if (typeof element.animate !== 'function') {
      return;
    }

    // Plain inline text cannot be scaled or rotated.
    if (getComputedStyle(element).display === 'inline') {
      this.renderer.setStyle(element, 'display', 'inline-block');
    }

    if (this.bumpEffect === 'wiggle') {
      element.animate(
        [
          { rotate: '0deg' },
          { rotate: '-14deg' },
          { rotate: '12deg' },
          { rotate: '-8deg' },
          { rotate: '4deg' },
          { rotate: '0deg' }
        ],
        { duration: 650, easing: 'ease-out' }
      );

      return;
    }

    element.animate(
      [
        { scale: '1' },
        { scale: '1.45' },
        { scale: '0.92' },
        { scale: '1' }
      ],
      { duration: 450, easing: 'ease-out' }
    );
  }
}
