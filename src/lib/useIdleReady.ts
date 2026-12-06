import { useEffect, useState } from 'react';

/*
 * True once the page has loaded and the browser is idle (or a timeout passes).
 * Used to defer heavy 3D chunks until after first paint: the static poster is the
 * first paint and LCP element, the 3D stack arrives afterwards.
 */
export function useIdleReady(timeoutMs = 2500): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let handle: number | undefined;
    const go = () => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) handle = ric(() => { if (!cancelled) setReady(true); }, { timeout: timeoutMs });
      else handle = window.setTimeout(() => { if (!cancelled) setReady(true); }, 800);
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
    return () => { cancelled = true; window.removeEventListener('load', go); if (handle !== undefined) { (window as unknown as { cancelIdleCallback?: (h: number) => void }).cancelIdleCallback?.(handle); window.clearTimeout(handle); } };
  }, [timeoutMs]);
  return ready;
}
