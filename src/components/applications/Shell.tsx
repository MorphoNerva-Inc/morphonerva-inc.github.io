import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';
import './applications.css';

/*
 * Shared pieces for the Applications figures.
 * Motion rule: only the figure that holds the largest share of the viewport animates
 * (useMotionFocus), only while playing and not hovered, and never under reduced motion.
 * React state for the sweep updates at most ~30 times a second; heavy SVG is memoised.
 * First render (SSR and no-JS) is the fully drawn trace, which is the static fallback.
 */

export const VB_W = 900;
export const PAD_L = 74;
export const PAD_R = 18;
export const PLOT_W = VB_W - PAD_L - PAD_R;

export function useSweep(tEnd: number, speed: number, key: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const focused = useMotionFocus(ref);
  const [reduced, setReduced] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(tEnd);
  const [hover, setHover] = useState<number | null>(null);
  const tRef = useRef(tEnd);
  const started = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  useEffect(() => {
    started.current = false;
    tRef.current = tEnd;
    setT(tEnd);
  }, [key, tEnd]);

  useEffect(() => {
    if (reduced || !playing || !focused || hover !== null) return;
    if (!started.current) { started.current = true; tRef.current = 0; setT(0); }
    let last = performance.now();
    let acc = 0;
    let hold = 0;
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(now - last, 60);
      last = now;
      let c = tRef.current;
      if (c >= tEnd) { hold += dt; if (hold > 1800) { hold = 0; c = 0; } }
      else c = Math.min(tEnd, c + dt * speed);
      tRef.current = c;
      acc += dt;
      if (acc >= 33) { acc = 0; setT(c); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduced, playing, focused, hover, tEnd, speed, key]);

  return { ref, t: hover ?? t, reduced, playing, setPlaying, setHover };
}

/** Converts a pointer position over a time-axis SVG into time. */
export function pointerTime(e: React.PointerEvent<SVGSVGElement>, tEnd: number) {
  const r = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * VB_W;
  return Math.max(0, Math.min(tEnd, ((x - PAD_L) / PLOT_W) * tEnd));
}

export function TimeAxis({ tEnd, y, step, unit, scale = 1 }: { tEnd: number; y: number; step: number; unit: string; scale?: number }) {
  const ticks = [];
  for (let v = 0; v <= tEnd + 1e-6; v += step) ticks.push(v);
  return (
    <g>
      {ticks.map((v) => (
        <text key={v} x={PAD_L + (v / tEnd) * PLOT_W} y={y} textAnchor="middle" className="ap-t ap-tick">{+(v * scale).toFixed(2)}</text>
      ))}
      <text x={PAD_L + PLOT_W / 2} y={y + 20} textAnchor="middle" className="ap-t ap-axis">{unit}</text>
    </g>
  );
}

export function Grid({ tEnd, step, y0, y1 }: { tEnd: number; step: number; y0: number; y1: number }) {
  const out = [];
  for (let v = 0; v <= tEnd + 1e-6; v += step) {
    const x = PAD_L + (v / tEnd) * PLOT_W;
    out.push(<line key={v} x1={x} x2={x} y1={y0} y2={y1} className="ap-grid" />);
  }
  return <g>{out}</g>;
}

export function Shell(props: {
  sweep: ReturnType<typeof useSweep>;
  scenes: { id: string; label: string }[];
  scene: string;
  setScene: (s: string) => void;
  evidence: string;
  children: ReactNode;
  readout: ReactNode;
  caption: ReactNode;
  meta: ReactNode;
  ariaControls: string;
}) {
  const { sweep, scenes, scene, setScene } = props;
  return (
    <figure className="fig ap-fig">
      <div className="fig-body" ref={sweep.ref}>
        <div className="sf-controls ap-controls" role="group" aria-label={props.ariaControls}>
          {scenes.map((s) => (
            <button key={s.id} type="button" className="btn-ghost" aria-pressed={scene === s.id} onClick={() => setScene(s.id)}>
              {s.label}
            </button>
          ))}
          {!sweep.reduced && (
            <button type="button" className="btn-ghost" aria-pressed={!sweep.playing} onClick={() => sweep.setPlaying((p) => !p)}>
              {sweep.playing ? 'Pause' : 'Play'}
            </button>
          )}
          <span className="fig-label is-synthetic" style={{ marginLeft: 'auto' }}>{props.evidence}</span>
        </div>
        {props.children}
        <div className="sf-readout ap-readout">{props.readout}</div>
      </div>
      <figcaption className="fig-cap">
        {props.caption}
        <span className="fig-meta">{props.meta}</span>
      </figcaption>
    </figure>
  );
}

export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });
