import {
  Directive,
  ElementRef,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  Renderer2
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';

import { prefersReducedMotion } from './motion';

// Accepts numbers or numeric text. Anything else becomes 0.
// Must stay a plain function declaration: Angular cannot read an arrow
// function when it analyses an input "transform".
export function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Shows a number and animates it.
 *
 *   <strong [appCountUp]="product.price" countPrefix="₹"></strong>
 *   <span [appCountUp]="42" countDecimals="0" countSuffix="% OFF"></span>
 *
 * - The first time the element scrolls into view, the number counts up
 *   from 0 to its value.
 * - When the value changes later (quantity, pack size...), it counts from
 *   the old value to the new one and gives a small pop.
 * - The directive writes the element's whole text, so keep the element
 *   empty in the template and put "₹", "You save ₹", "% OFF" and similar
 *   text in countPrefix / countSuffix.
 * - Values use the configured locale's grouping and up to 2 decimals.
 * - On the server, and for visitors who prefer reduced motion, the final
 *   value is shown straight away with no animation.
 */
@Directive({
  selector: '[appCountUp]',
  standalone: true
})
export class CountUp implements OnChanges, OnDestroy {

  // The number to display.
  @Input({ alias: 'appCountUp', transform: toNumber }) value = 0;

  // Text shown before and after the number.
  @Input() countPrefix = '';
  @Input() countSuffix = '';
  @Input() countLocale = 'en-IN';

  // Maximum number of decimals (0 for whole numbers).
  @Input({ transform: toNumber }) countDecimals = 2;

  // Length of the first count-up, in milliseconds.
  @Input({ transform: toNumber }) countDuration = 1000;

  private readonly isBrowser: boolean;
  private readonly formatters = new Map<string, Intl.NumberFormat>();

  private initialised = false;
  private animationsEnabled = false;
  private visible = false;

  private target = 0;
  private shown = 0;

  private frame = 0;
  private observer?: IntersectionObserver;

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    private renderer: Renderer2,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnChanges(): void {

    const next = this.value;

    if (!this.initialised) {
      this.initialised = true;
      this.start(next);
      return;
    }

    // Another input (prefix, suffix...) changed, not the number itself.
    if (next === this.target) {
      return;
    }

    this.target = next;

    // Still waiting to scroll into view: the count-up will use this value.
    if (this.animationsEnabled && !this.visible) {
      return;
    }

    if (!this.animationsEnabled) {
      this.shown = next;
      this.render(next);
      return;
    }

    this.run(this.shown, next, Math.min(this.countDuration, 600), true);
  }

  ngOnDestroy(): void {
    cancelAnimationFrameSafe(this.frame);
    this.disconnect();
  }

  // --------------------------------
  // First value
  // --------------------------------

  private start(first: number): void {

    this.target = first;
    this.shown = first;

    // Server: just print the final value.
    if (!this.isBrowser) {
      this.render(first);
      return;
    }

    this.animationsEnabled =
      typeof IntersectionObserver !== 'undefined' &&
      typeof requestAnimationFrame === 'function' &&
      !prefersReducedMotion();

    // Text already on the page means the server rendered it.
    // Keep it as is, so the number does not jump back to 0 after loading.
    const renderedByServer =
      (this.elementRef.nativeElement.textContent ?? '').trim() !== '';

    if (!this.animationsEnabled || renderedByServer) {
      this.visible = true;
      this.render(first);
      return;
    }

    // Created in the browser: start from 0 and count up once visible.
    this.shown = 0;
    this.render(0, this.digitsFor(first));

    this.observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) {
          return;
        }

        this.visible = true;
        this.disconnect();

        this.run(0, this.target, this.countDuration, false);
      },
      { threshold: 0 }
    );

    this.observer.observe(this.elementRef.nativeElement);
  }

  // --------------------------------
  // Animation
  // --------------------------------

  private run(from: number, to: number, duration: number, pop: boolean): void {

    cancelAnimationFrameSafe(this.frame);

    // Keep the same number of decimals all the way, so the width stays steady.
    const digits = this.digitsFor(to);
    const startTime = performance.now();

    if (pop) {
      this.pop();
    }

    const step = (now: number): void => {

      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      this.shown = progress < 1 ? from + (to - from) * eased : to;
      this.render(this.shown, digits);

      if (progress < 1) {
        this.frame = requestAnimationFrame(step);
      }
    };

    this.frame = requestAnimationFrame(step);
  }

  private pop(): void {

    const element = this.elementRef.nativeElement;

    if (typeof element.animate !== 'function') {
      return;
    }

    if (getComputedStyle(element).display === 'inline') {
      this.renderer.setStyle(element, 'display', 'inline-block');
    }

    element.animate(
      [{ scale: '1' }, { scale: '1.1' }, { scale: '1' }],
      { duration: 420, easing: 'ease-out' }
    );
  }

  // --------------------------------
  // Formatting
  // --------------------------------

  private render(value: number, digits = this.digitsFor(value)): void {

    const formatterKey = `${this.countLocale}:${digits}`;
    let formatter = this.formatters.get(formatterKey);

    if (!formatter) {
      formatter = new Intl.NumberFormat(this.countLocale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });

      this.formatters.set(formatterKey, formatter);
    }

    this.renderer.setProperty(
      this.elementRef.nativeElement,
      'textContent',
      `${this.countPrefix}${formatter.format(value)}${this.countSuffix}`
    );
  }

  // How many decimals a value needs (0 up to countDecimals).
  private digitsFor(value: number): number {

    const max = Math.max(0, Math.min(6, Math.floor(this.countDecimals)));
    const rounded = Number(value.toFixed(max));

    for (let digits = 0; digits <= max; digits++) {
      if (Number(rounded.toFixed(digits)) === rounded) {
        return digits;
      }
    }

    return max;
  }

  private disconnect(): void {
    this.observer?.disconnect();
    this.observer = undefined;
  }
}

function cancelAnimationFrameSafe(frame: number): void {
  if (frame && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(frame);
  }
}
