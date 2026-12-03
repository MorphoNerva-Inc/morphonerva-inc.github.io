import { useEffect, useRef, useState } from 'react';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Capability tiers shared by the hero components: reduced motion, lite (mobile), WebGL, on-screen. */
export function useHeroEnv(wrapRef: React.RefObject<HTMLElement | null>) {
  const [mounted, setMounted] = useState(false);
  const [gl, setGl] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [lite, setLite] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setLite(window.matchMedia('(max-width: 820px), (pointer: coarse)').matches);
    setGl(hasWebGL());
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [wrapRef]);

  return { mounted, gl, reduced, lite, inView };
}

/** Scrubs a 0..1 value through the pinned section with GSAP ScrollTrigger (lazy-loaded). */
export function useScrollProgress(
  wrapRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  onChange?: (p: number) => void,
) {
  const progress = useRef({ current: 0 }).current;
  useEffect(() => {
    if (!enabled || !wrapRef.current) return;
    let kill = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelled || !wrapRef.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const s = { p: 0 };
      const tween = gsap.to(s, {
        p: 1,
        ease: 'none',
        scrollTrigger: { trigger: wrapRef.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        onUpdate: () => {
          progress.current = s.p;
          onChange?.(s.p);
        },
      });
      kill = () => { tween.scrollTrigger?.kill(); tween.kill(); };
    })();
    return () => { cancelled = true; kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, wrapRef, progress]);
  return progress;
}
