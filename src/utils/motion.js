import { animate, stagger } from 'animejs';

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Staggered fade-and-rise for the first N cards on tab/landmark switches.
 * Respects prefers-reduced-motion and clears transform on complete.
 */
export function animateCardListEntrance(containerEl, selector = '.job-card-item') {
  if (!containerEl || prefersReducedMotion()) return null;
  const targets = Array.from(containerEl.querySelectorAll(selector)).slice(0, 6);
  if (targets.length === 0) return null;

  return animate(targets, {
    opacity: [0.2, 1],
    translateY: [8, 0],
    duration: 280,
    delay: stagger(40),
    ease: 'outCubic',
    onComplete: () => {
      for (const el of targets) {
        el.style.transform = '';
      }
    }
  });
}

/**
 * Calm modal panel entrance.
 */
export function animateModalEnter(el) {
  if (!el || prefersReducedMotion()) return null;
  return animate(el, {
    opacity: [0, 1],
    translateY: [10, 0],
    scale: [0.985, 1],
    duration: 220,
    ease: 'outCubic',
    onComplete: () => {
      el.style.transform = '';
    }
  });
}

/**
 * Numeric tween helper for live counts. Always returns a cleanup function
 * so callers can safely return it from React useEffect.
 */
export function tweenCount(from, to, onUpdate, duration = 360) {
  if (prefersReducedMotion() || from === to) {
    onUpdate(to);
    return () => {};
  }
  const state = { val: from };
  const anim = animate(state, {
    val: to,
    duration,
    ease: 'outCubic',
    onUpdate: () => onUpdate(Math.round(state.val)),
    onComplete: () => onUpdate(to)
  });
  return () => {
    if (anim && typeof anim.revert === 'function') anim.revert();
    else if (anim && typeof anim.pause === 'function') anim.pause();
  };
}
