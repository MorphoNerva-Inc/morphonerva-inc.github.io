import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

let cleanupCurrent: (() => void) | undefined;

/** Connect Lenis, GSAP ScrollTrigger, and declarative page choreography. */
export function startMotionSystem(root: ParentNode = document): () => void {
  cleanupCurrent?.();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (reduced.matches) {
    root.querySelectorAll<HTMLElement>('[data-gsap-reveal]').forEach((element) => {
      element.style.removeProperty('opacity');
      element.style.removeProperty('transform');
    });
    const restartWhenAllowed = (event: MediaQueryListEvent) => {
      if (!event.matches) {
        reduced.removeEventListener('change', restartWhenAllowed);
        startMotionSystem(root);
      }
    };
    reduced.addEventListener('change', restartWhenAllowed);
    return () => reduced.removeEventListener('change', restartWhenAllowed);
  }

  const lenis = new Lenis({
    smoothWheel: true,
    syncTouch: false,
    lerp: 0.09,
  });
  const onScroll = () => ScrollTrigger.update();
  lenis.on('scroll', onScroll);
  const ticker = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(ticker);
  gsap.ticker.lagSmoothing(0);

  // Trigger positions are measured now, but webfonts and late images shift
  // layout afterwards — reveals then fire at stale positions ("odd movement",
  // elements jumping in late). Re-measure once the page settles.
  // MORP-184 lab note: this refresh is cheap (one pass) and idempotent.
  const refresh = () => ScrollTrigger.refresh();
  if (typeof document !== 'undefined' && document.readyState !== 'complete') {
    window.addEventListener('load', refresh, { once: true });
  }
  try {
    void document.fonts?.ready.then(refresh).catch(() => {});
  } catch {
    /* fonts API unavailable — load listener above still covers images */
  }

  const triggers: ScrollTrigger[] = [];
  root.querySelectorAll<HTMLElement>('[data-gsap-reveal]').forEach((element) => {
    const animation = gsap.fromTo(
      element,
      { y: 24, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.72,
        ease: 'power2.out',
        clearProps: 'all',
        scrollTrigger: { trigger: element, start: 'top 88%', once: true },
      },
    );
    const trigger = animation.scrollTrigger;
    if (trigger) triggers.push(trigger);
  });

  const onPreferenceChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      const restartWhenAllowed = (next: MediaQueryListEvent) => {
        if (!next.matches) {
          reduced.removeEventListener('change', restartWhenAllowed);
          startMotionSystem(root);
        }
      };
      reduced.addEventListener('change', restartWhenAllowed);
      cleanupCurrent?.();
    } else startMotionSystem(root);
  };
  reduced.addEventListener('change', onPreferenceChange);
  const cleanup = () => {
    window.removeEventListener('load', refresh);
    reduced.removeEventListener('change', onPreferenceChange);
    triggers.forEach((trigger) => trigger.kill());
    root.querySelectorAll<HTMLElement>('[data-gsap-reveal]').forEach((element) => {
      element.style.removeProperty('opacity');
      element.style.removeProperty('visibility');
      element.style.removeProperty('transform');
    });
    lenis.off('scroll', onScroll);
    lenis.destroy();
    gsap.ticker.remove(ticker);
    gsap.ticker.lagSmoothing(500, 33);
    cleanupCurrent = undefined;
  };
  cleanupCurrent = cleanup;
  return cleanup;
}
