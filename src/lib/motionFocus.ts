import { useEffect, useState } from 'react';

/*
 * Motion rule: one thing moves per screen.
 * Every animated island registers here; only the (at most two) islands that
 * are mostly on screen animate. Others hold their current frame. Hidden tabs pause everything.
 */

type Entry = { ratio: number; set: (focused: boolean) => void };

const entries = new Map<Element, Entry>();
const focused = new Set<Element>();
/** Max islands animating at once (desktop viewports can show two figures). */
const MAX_FOCUS = 2;
/** An island counts as "on screen" once this share of its own height is visible. */
const MIN_OWN_SHARE = 0.4;

function shares(el: Element): { vp: number; own: number } {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const shown = Math.min(r.bottom, vh) - Math.max(r.top, 0);
  if (shown <= 0) return { vp: 0, own: 0 };
  return { vp: shown / vh, own: r.height > 0 ? shown / r.height : 0 };
}

/** Lab/CI hook: how many islands are registered and how many are focused. */
export function motionFocusStats(): { registered: number; hasFocus: boolean; focusedCount: number } {
  return { registered: entries.size, hasFocus: focused.size > 0, focusedCount: focused.size };
}

let pickQueued = false;
function pickSoon() {
  if (pickQueued) return;
  pickQueued = true;
  requestAnimationFrame(() => { pickQueued = false; pick(); });
}

function pick() {
  const next = new Set<Element>();
  if (typeof document === 'undefined' || !document.hidden) {
    // Measure directly instead of trusting the last IntersectionObserver ratio
    // (stale across hidden-tab returns and fast flings).
    // v3.3: the old rule let only the single largest island animate, so on a
    // desktop viewport that shows two figures the smaller one sat frozen. Now
    // up to MAX_FOCUS islands that are mostly on screen animate; if none is
    // mostly visible, the largest visible one still wins.
    const ranked: { el: Element; vp: number; own: number }[] = [];
    entries.forEach((_e, el) => {
      const s = shares(el);
      if (s.vp > 0) ranked.push({ el, ...s });
    });
    ranked.sort((x, y) => y.vp - x.vp);
    ranked.filter((r) => r.own >= MIN_OWN_SHARE).slice(0, MAX_FOCUS).forEach((r) => next.add(r.el));
    if (next.size === 0 && ranked.length) next.add(ranked[0].el);
  }
  focused.forEach((el) => { if (!next.has(el)) entries.get(el)?.set(false); });
  next.forEach((el) => { if (!focused.has(el)) entries.get(el)?.set(true); });
  focused.clear();
  next.forEach((el) => focused.add(el));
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
      if (focused.delete(el)) pick();
    };
  }, [ref]);
  return focused;
}
