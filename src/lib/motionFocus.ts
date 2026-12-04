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

/** Lab/CI hook (MORP-184): how many islands are registered and which is focused. */
export function motionFocusStats(): { registered: number; hasFocus: boolean } {
  return { registered: entries.size, hasFocus: focus !== null };
}

let pickQueued = false;
function pickSoon() {
  if (pickQueued) return;
  pickQueued = true;
  requestAnimationFrame(() => { pickQueued = false; pick(); });
}

function pick() {
  let best: Element | null = null;
  let bestShare = 0;
  if (typeof document === 'undefined' || !document.hidden) {
    // Measure directly instead of trusting the last IntersectionObserver ratio:
    // ratios go stale across hidden-tab returns and fast scroll flings, which
    // left every island paused (or the wrong one animating) until the next
    // observer delivery. getBoundingClientRect over a handful of islands is cheap.
    entries.forEach((_entry, el) => {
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
    // rAF-throttled: resize fires per pixel during window drags and
    // visibilitychange can race observer delivery; both just need "pick soon".
    document.addEventListener('visibilitychange', pickSoon);
    window.addEventListener('resize', pickSoon, { passive: true });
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
