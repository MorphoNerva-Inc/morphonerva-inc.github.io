import { useEffect, useMemo, useRef, useState } from 'react';
import { SENSOR, countUpTo, type EventStream } from './sim';

/*
 * 2D view of an event camera: events from the last `windowMs` before time t, ON in teal and OFF in amber,
 * fading with age. Drawn on a small canvas (DPR capped at 1.5) once hydrated. SSR and no-JS readers get an
 * SVG snapshot at `snapshotT`, which is also what the canvas replaces.
 */

const VW = 300;
const VH = 252;
const PX = 4;
const L = 38;
const TOP = 12;
const PW = SENSOR.W * PX;
const PH = SENSOR.H * PX;

function cssVar(el: Element, name: string, fallback: string) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

export default function EventView({ ev, t, windowMs, snapshotT, title }: { ev: EventStream; t: number; windowMs: number; snapshotT: number; title: string }) {
  const [live, setLive] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState(0);

  useEffect(() => {
    setLive(true);
    const mo = new MutationObserver(() => setTheme((n) => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  const snapshot = useMemo(() => {
    const a = countUpTo(ev.t, snapshotT - windowMs);
    const b = Math.min(countUpTo(ev.t, snapshotT), a + 1800);
    const out = [];
    for (let i = a; i < b; i++) {
      out.push(<rect key={i} x={L + ev.x[i] * PX} y={TOP + ev.y[i] * PX} width={PX} height={PX} className={ev.p[i] > 0 ? 'ap-px-on' : 'ap-px-off'} />);
    }
    return out;
  }, [ev, snapshotT, windowMs]);

  useEffect(() => {
    const c = canvas.current;
    if (!live || !c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(c.clientWidth * dpr));
    const h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const on = cssVar(c, '--accent-teal', '#1c6a62');
    const off = cssVar(c, '--signal-amber', '#a65a10');
    ctx.clearRect(0, 0, w, h);
    const sx = w / SENSOR.W;
    const sy = h / SENSOR.H;
    const a = countUpTo(ev.t, t - windowMs);
    const b = countUpTo(ev.t, t);
    for (let i = a; i < b; i++) {
      const age = (t - ev.t[i]) / windowMs;
      ctx.globalAlpha = 1 - 0.75 * age;
      ctx.fillStyle = ev.p[i] > 0 ? on : off;
      ctx.fillRect(ev.x[i] * sx, ev.y[i] * sy, Math.ceil(sx), Math.ceil(sy));
    }
    ctx.globalAlpha = 1;
  }, [live, ev, t, windowMs, theme]);

  const n = countUpTo(ev.t, (live ? t : snapshotT)) - countUpTo(ev.t, (live ? t : snapshotT) - windowMs);

  return (
    <div className="ap-ev2d">
      <div className="ap-ev2d-box">
        <svg viewBox={`0 0 ${VW} ${VH}`} className="ap-svg" role="img" aria-label={`${title}: ${n} events in the last ${windowMs} ms on a ${SENSOR.W} by ${SENSOR.H} pixel event sensor.`}>
          <rect x={L} y={TOP} width={PW} height={PH} className="ap-frame ap-sensor" />
          {!live && snapshot}
          {[0, 16, 32, 48, 63].map((x) => (
            <text key={`x${x}`} x={L + x * PX + PX / 2} y={TOP + PH + 13} textAnchor="middle" className="ap-t ap-tick">{x}</text>
          ))}
          {[0, 16, 32, 47].map((y) => (
            <text key={`y${y}`} x={L - 6} y={TOP + y * PX + PX / 2 + 4} textAnchor="end" className="ap-t ap-tick">{y}</text>
          ))}
          <text x={L + PW / 2} y={VH - 6} textAnchor="middle" className="ap-t ap-axis">x (pixel)</text>
          <text x={10} y={TOP + PH / 2} textAnchor="middle" className="ap-t ap-axis" transform={`rotate(-90 10 ${TOP + PH / 2})`}>y (pixel)</text>
        </svg>
        {live && (
          <canvas
            ref={canvas}
            className="ap-ev2d-canvas"
            aria-hidden="true"
            style={{ left: `${(L / VW) * 100}%`, top: `${(TOP / VH) * 100}%`, width: `${(PW / VW) * 100}%`, height: `${(PH / VH) * 100}%` }}
          />
        )}
      </div>
      <div className="ap-ev2d-legend">
        <span><i className="ap-key-on" /> ON: brighter</span>
        <span><i className="ap-key-off" /> OFF: darker</span>
        <span>last {windowMs} ms · <b>{n}</b> events</span>
      </div>
    </div>
  );
}
