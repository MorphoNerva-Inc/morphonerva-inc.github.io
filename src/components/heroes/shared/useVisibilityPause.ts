import { useEffect, useRef, useState } from 'react';

/*
 * MORP-184 single lifecycle hook for animated islands.
 *
 * One animated loop on screen at a time; pause offscreen; hidden tabs pause
 * everything; prefers-reduced-motion never starts. Combines the three signals
 * every island currently re-implements (and LivingSiliconHero lacks entirely —
 * its 2D loop runs offscreen and in background tabs) into one `active`
 * boolean. Adopt with:
 *
 *   const active = useVisibilityPause(wrapRef);
 *   // ... run rAF / R3F frameloop only while `active`
 */

export function useVisibilityPause(
  ref: React.RefObject<Element | null>,
  opts?: { threshold?: number },
): boolean {
  const [active, setActive] = useState(false);
  const state = useRef({ inView: false, hidden: true, reduced: false });
  const threshold = opts?.threshold ?? 0;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      // No observer (SSR/test): stay paused unless reduced motion is off and
      // the document is visible — never animate blind.
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setActive(!mq.matches && !document.hidden);
      return;
    }
    const s = state.current;
    const recompute = () => setActive(s.inView && !s.hidden && !s.reduced);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    s.reduced = mq.matches;
    s.hidden = document.hidden;

    const io = new IntersectionObserver(
      ([entry]) => {
        s.inView = entry.isIntersecting;
        recompute();
      },
      { threshold },
    );
    io.observe(el);
    const onVis = () => {
      s.hidden = document.hidden;
      recompute();
    };
    const onPref = (e: MediaQueryListEvent) => {
      s.reduced = e.matches;
      recompute();
    };
    document.addEventListener('visibilitychange', onVis);
    mq.addEventListener('change', onPref);
    // Initial measure: the observer fires on observe(), which sets inView.
    recompute();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      mq.removeEventListener('change', onPref);
    };
  }, [ref, threshold]);

  return active;
}
