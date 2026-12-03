import { useEffect, useState } from 'react';

/*
 * Motion rule: one thing moves per screen.
 * Every animated island registers here; only the island with the largest
 * visible share of the viewport is allowed to animate. Others hold their
 * current frame until they become the focus. Hidden tabs pause everything.
 */

type Entry = { ratio: number; set: (focused: boolean) => void };

const entries = new Map<Element, Entry>();
let focus: Element | null = null;

function visibleShare(el: Element): number {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const shown = Math.min(r.bottom, vh) - Math.max(r.top, 0);
  return shown > 0 ? shown / vh : 0;
}

function pick() {
  let best: Element | null = null;
  let bestShare = 0;
  if (typeof document === 'undefined' || !document.hidden) {
    entries.forEach((entry, el) => {
      if (entry.ratio <= 0) return;
      const share = visibleShare(el);
      if (share > bestShare) { best = el; bestShare = share; }
    });
  }
  if (best === focus) return;
  if (focus) entries.get(focus)?.set(false);
  focus = best;
  if (focus) entries.get(focus)?.set(true);
}

let observer: IntersectionObserver | null = null;
let listening = false;

function ensureObserver() {
  if (observer) return observer;
  observer = new IntersectionObserver(
    (records) => {
      records.forEach((rec) => {
        const entry = entries.get(rec.target);
        if (entry) entry.ratio = rec.isIntersecting ? rec.intersectionRatio || 0.001 : 0;
      });
      pick();
    },
    { threshold: [0, 0.01, 0.1, 0.25, 0.5, 0.75, 1] },
  );
  if (!listening) {
    listening = true;
    document.addEventListener('visibilitychange', pick);
    window.addEventListener('resize', pick, { passive: true });
  }
  return observer;
}

/** True while this island is the single animated element on screen. */
export function useMotionFocus(ref: React.RefObject<Element | null>): boolean {
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setFocused(true);
      return;
    }
    entries.set(el, { ratio: 0, set: setFocused });
    const io = ensureObserver();
    io.observe(el);
    return () => {
      io.unobserve(el);
      entries.delete(el);
      if (focus === el) { focus = null; pick(); }
    };
  }, [ref]);
  return focused;
}
