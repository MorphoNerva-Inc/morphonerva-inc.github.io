import { useEffect } from 'react';
import { startMotionSystem } from '../lib/motion';

/** Starts page-level Lenis and ScrollTrigger choreography after hydration. */
export default function MotionProvider() {
  useEffect(() => {
    const stop = startMotionSystem(document);
    return stop;
  }, []);
  return null;
}
