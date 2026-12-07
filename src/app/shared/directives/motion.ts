/**
 * Small helpers shared by the animation directives.
 * Everything here is safe to import on the server (SSR).
 */

/** True when the visitor asked their device to reduce motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
