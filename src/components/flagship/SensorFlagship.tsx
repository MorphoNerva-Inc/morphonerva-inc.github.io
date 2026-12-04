import { useEffect, useMemo, useRef, useState } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';
import {
  W, H, DURATION, FPS, SIM_DT, CONTRAST, ENERGY, intensity, eventStream, lowerBound, energyNJ, type SceneId,
} from './sim';

const CELL = 8; // canvas px per sensor pixel
const WINDOW_S = 0.1; // event accumulation window shown and used for energy

function css(name: string, fb: string) {
  if (typeof document === 'undefined') return fb;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
}

function draw(frameCv: HTMLCanvasElement, evCv: HTMLCanvasElement, scene: SceneId, t: number) {
  const fctx = frameCv.getContext('2d');
  const ectx = evCv.getContext('2d');
  if (!fctx || !ectx) return { events: 0 };
  // Frame camera: last completed frame (sample-and-hold at FPS).
  const tf = Math.floor(t * FPS) / FPS;
  const img = fctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = Math.round(intensity(scene, x, y, tf) * 255);
    const o = (y * W + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
  }
  fctx.putImageData(img, 0, 0);
  // Event camera: accumulate polarity over [t-WINDOW_S, t].
  const es = eventStream(scene);
  const a = lowerBound(es.t, Math.max(0, t - WINDOW_S), es.count);
  const b = lowerBound(es.t, t, es.count);
  const e = ectx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const o = i * 4; e.data[o] = e.data[o + 1] = e.data[o + 2] = 244; e.data[o + 3] = 255; }
  for (let k = a; k < b; k++) {
    const o = es.idx[k] * 4;
    if (es.pol[k] > 0) { e.data[o] = 220; e.data[o + 1] = 38; e.data[o + 2] = 38; } // ON: red
    else { e.data[o] = 29; e.data[o + 1] = 78; e.data[o + 2] = 216; } // OFF: blue
  }
  ectx.putImageData(e, 0, 0);
  return { events: b - a };
}

export default function SensorFlagship() {
  const root = useRef<HTMLElement>(null);
  const fRef = useRef<HTMLCanvasElement>(null);
  const eRef = useRef<HTMLCanvasElement>(null);
  const focused = useMotionFocus(root);
  const [scene, setScene] = useState<SceneId>('object');
  const [t, setT] = useState(1.2);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [reduced, setReduced] = useState(true);
  const [ready, setReady] = useState(true);
  const [painted, setPainted] = useState(false);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    setPlaying(!mq.matches);
    const on = (ev: MediaQueryListEvent) => { setReduced(ev.matches); if (ev.matches) setPlaying(false); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Precompute events once per scene, off the first paint.
  useEffect(() => {
    setReady(false);
    const id = window.setTimeout(() => { eventStream(scene); setReady(true); }, 30);
    return () => window.clearTimeout(id);
  }, [scene]);

  // Single rAF loop, only while playing, visible and focused.
  useEffect(() => {
    if (!playing || !focused || reduced || !ready) return;
    let raf = 0; let last = performance.now(); let elapsed = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      elapsed += dt;
      if (elapsed >= 1 / 12) {
        setT((v) => (v + elapsed * speed) % DURATION);
        elapsed = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, focused, reduced, ready, speed]);

  const stats = useMemo(() => {
    const es = eventStream(scene);
    const a = lowerBound(es.t, Math.max(0, t - WINDOW_S), es.count);
    const b = lowerBound(es.t, t, es.count);
    const events = b - a;
    const framesInWindow = WINDOW_S * FPS;
    const e = energyNJ(framesInWindow, events, WINDOW_S);
    const lo = energyNJ(framesInWindow, events, WINDOW_S, ENERGY.eBitRange[0]);
    const hi = energyNJ(framesInWindow, events, WINDOW_S, ENERGY.eBitRange[1]);
    return { events, framesInWindow, e, lo, hi, total: es.count, windowStart: Math.max(0, t - WINDOW_S), windowEnd: t, lastEventAt: b > a ? es.t[b - 1] : null };
  }, [ready, scene, t]);

  useEffect(() => {
    if (ready && fRef.current && eRef.current) {
      draw(fRef.current, eRef.current, scene, t);
      setPainted(true);
    }
  }, [ready, scene, t]);

  const frameBits = WINDOW_S * FPS * W * H * ENERGY.frameBitsPerPixel;
  const eventBits = stats ? stats.events * ENERGY.eventBits : 0;
  const cheaper = stats ? (stats.e.evt < stats.e.frame ? 'event readout' : 'frame readout') : '';

  return (
    <figure className="flag" ref={root} aria-labelledby="flag-title">
      <div className="flag-label">Fig. 3 · SYNTHETIC · Same scene and six-second time window</div>
      <div className="flag-tabs" role="group" aria-label="Scene">
        <button type="button" className="btn-ghost" aria-pressed={scene === 'object'} onClick={() => setScene('object')}>One moving object, static camera</button>
        <button type="button" className="btn-ghost" aria-pressed={scene === 'pan'} onClick={() => setScene('pan')}>Whole scene moving (camera pan)</button>
      </div>
      <div className="flag-grid">
        <div>
          <div className="flag-label">A. Frame camera · {FPS} frames/s, full image each tick</div>
          {!painted && <svg className="flag-cv flag-fallback" viewBox="0 0 320 200" role="img" aria-label="Static fallback: grayscale synthetic scene with a bright object against a textured background"><rect width="320" height="200" fill="#e8e4dc"/><path d="M0 126 Q80 110 160 130 T320 120 V200 H0Z" fill="#8b887f"/><path d="M0 145 Q80 135 160 150 T320 142" fill="none" stroke="#55544f" strokeWidth="3"/><circle cx="190" cy="102" r="24" fill="#fff" stroke="#292929" strokeWidth="3"/><text x="12" y="24" fill="#292929" fontSize="14">Grayscale intensity · static scene sample</text></svg>}
          <canvas ref={fRef} width={W} height={H} className="flag-cv" hidden={!painted} role="img" aria-label="Frame camera view: grayscale image, last completed frame" />
          <div className="flag-image-axis">Sensor image plane · x and y position (pixels)</div>
        </div>
        <div>
          <div className="flag-label">B. Event camera · events accumulated over {WINDOW_S * 1000} ms</div>
          {!painted && <svg className="flag-cv flag-fallback" viewBox="0 0 320 200" role="img" aria-label="Static fallback: synthetic event marks around the same moving object"><rect width="320" height="200" fill="#f8f7f3"/><path d="M0 126 Q80 110 160 130 T320 120" fill="none" stroke="#8b887f" strokeWidth="2" strokeDasharray="5 5"/><circle cx="190" cy="102" r="24" fill="none" stroke="#b91c1c" strokeWidth="3" strokeDasharray="4 3"/><path d="M160 84l8 3m37 36 7 5m-36-53-1-7m34 13 6-6m-69 42-7 2m63-45 2-8" stroke="#b91c1c" strokeWidth="3"/><path d="M162 113l-7 4m63-18 7-4m-43 31-2 7m-12-55-6-5" stroke="#1d4ed8" strokeWidth="3"/><text x="12" y="24" fill="#292929" fontSize="14">Polarity marks · static accumulation sample</text></svg>}
          <canvas ref={eRef} width={W} height={H} className="flag-cv" hidden={!painted} role="img" aria-label="Event camera view: red and blue pixels where brightness changed in the last 100 milliseconds" />
          <div className="flag-image-axis">Sensor image plane · x and y position (pixels)</div>
          <p className="flag-event-meta">Timestamp window: {stats ? `${stats.windowStart.toFixed(3)}–${stats.windowEnd.toFixed(3)} s` : 'calculating'} · last event: {stats?.lastEventAt === null || !stats ? 'none in window' : `${stats.lastEventAt.toFixed(3)} s`} · polarity: ON = brighter, OFF = darker</p>
        </div>
      </div>
      <div className="flag-controls" role="group" aria-label="Playback">
        <button type="button" className="btn-ghost" onClick={() => setPlaying((p) => !p)} disabled={reduced} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" className="btn-ghost" onClick={() => { setT(0); }}>Replay</button>
        <label>Speed
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            <option value={0.25}>0.25x</option><option value={0.5}>0.5x</option><option value={1}>1x</option><option value={2}>2x</option>
          </select>
        </label>
        <label className="flag-scrub">Time
          <input type="range" min={0} max={DURATION} step={0.01} value={t} aria-valuetext={`${t.toFixed(2)} seconds of ${DURATION}`}
            onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          <span className="mono">{t.toFixed(2)} s / {DURATION} s</span>
        </label>
      </div>
      <div className="flag-read">
        <p><strong>Frame camera.</strong> {W}x{H} = {W * H} pixels x {ENERGY.frameBitsPerPixel} bit, every {1000 / FPS} ms, whatever changed. In the {WINDOW_S * 1000} ms window: <span className="mono">{(frameBits / 8).toFixed(0)} bytes</span>.</p>
        <p><strong>Event camera.</strong> A pixel emits an event (x, y, polarity, timestamp) when ln(intensity) moves by {CONTRAST} (about {(100 * (Math.exp(CONTRAST) - 1)).toFixed(0)} % brightness change). This synthetic model checks every {SIM_DT * 1000} ms. In the window: <span className="mono">{stats ? stats.events : '…'} events = {(eventBits / 8).toFixed(0)} bytes</span>.</p>
      </div>
      <div className="flag-energy">
        <div className="flag-label">C. Illustrative energy estimate, not measured MorphoNerva performance <span className="evidence-tag">ESTIMATED · illustrative</span></div>
        {stats ? (
          <>
            <div className="flag-axis-title">Estimated readout energy per {WINDOW_S * 1000} ms (nJ)</div>
            <div className="flag-axis" aria-hidden="true"><span>0</span><span>{(Math.max(stats.hi.frame, stats.hi.evt) / 2).toFixed(0)}</span><span>{Math.max(stats.hi.frame, stats.hi.evt).toFixed(0)}</span></div>
            <div className="flag-bars" role="img" aria-label={`Illustrative estimated readout energy for this window: frame ${stats.e.frame.toFixed(0)} nanjoules, event ${stats.e.evt.toFixed(0)} nanojoules`}>
              {([['Frame readout', stats.e.frame, stats.lo.frame, stats.hi.frame, '#475569'], ['Event readout', stats.e.evt, stats.lo.evt, stats.hi.evt, '#0f766e']] as const).map(([name, v, lo, hi, col]) => {
                const max = Math.max(stats.hi.frame, stats.hi.evt, 1);
                return (
                  <div key={name} className="flag-bar-row" title={`${name}: ${v.toFixed(0)} nJ (range ${lo.toFixed(0)} to ${hi.toFixed(0)} nJ for ${ENERGY.eBitRange[0]} to ${ENERGY.eBitRange[1]} pJ/bit)`}>
                    <span>{name}</span>
                    <div className="flag-track"><div style={{ width: `${(100 * v) / max}%`, background: col }} /><i style={{ left: `${(100 * lo) / max}%`, width: `${(100 * (hi - lo)) / max}%` }} /></div>
                    <span className="mono">{v.toFixed(0)} nJ</span>
                  </div>
                );
              })}
            </div>
            <p className="flag-legend"><span className="legend-solid">■</span> central estimate &nbsp; <span className="legend-range">━</span> assumed low-to-high range</p>
            <p className="flag-note">In this window the <strong>{cheaper}</strong> moves less energy. Move the scrubber or switch scenes: with the whole scene moving, events can match or exceed the frame stream, so event sensing is not always cheaper.</p>
          </>
        ) : <p className="flag-note">Generating synthetic event stream…</p>}
        <details>
          <summary>Assumptions, units and uncertainty</summary>
          <ul>
            <li>E = (bits moved) x (energy per bit). Energy per bit = {ENERGY.eBitPJ} pJ/bit (order of magnitude), bars show {ENERGY.eBitRange[0]} to {ENERGY.eBitRange[1]} pJ/bit.</li>
            <li>Frame: {W * H} px x {ENERGY.frameBitsPerPixel} bit x {FPS} fps. Event: {ENERGY.eventBits} bit/event plus a fixed {ENERGY.idleEventUW} uW idle term for the event array (baseline assumption).</li>
            <li>Covers readout and transfer only, not optics, ADC design, processing or the model. Sensor-specific figures differ by an order of magnitude or more; real sensors and processors must be measured.</li>
            <li>Baseline: a plain fixed-rate frame stream with no compression or region-of-interest readout. Either side can be improved.</li>
          </ul>
        </details>
      </div>
      <figcaption>
        <strong id="flag-title">Fig. 3. Same scene, two ways of sensing.</strong>{' '}
        Both sensors watch one synthetic scene over the same {DURATION} s loop (<span className="mono">SYNTHETIC</span>, original procedural render, no third-party data). The frame camera samples every pixel on a fixed clock; the event camera reports only pixels whose log-brightness changed by more than {CONTRAST}, each with a timestamp and polarity, accumulated here over {WINDOW_S * 1000} ms. Paused, the views show one instant: grey image on the left, red and blue change marks on the right. <em>Hardware takeaway: data volume and dynamic power follow scene activity for events and follow resolution x frame rate for frames, so which is cheaper depends on how much of the scene changes.</em>
        {total(stats)}
      </figcaption>
      <style>{`
        .flag{margin:0}
        .flag-tabs{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.8rem}
        .flag-tabs [aria-pressed=true]{background:var(--accent);color:#fff;border-color:var(--accent)}
        .flag-grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
        @media(max-width:640px){.flag-grid{grid-template-columns:1fr}}
        .flag-label{font:600 .72rem var(--font-mono,monospace);margin:0 0 .35rem;color:var(--text)}
        .flag-cv{width:100%;height:auto;aspect-ratio:${W}/${H};image-rendering:pixelated;border:1px solid var(--border);border-radius:6px;display:block;background:#f4f4f4}
        .flag-cv[hidden]{display:none}.flag-fallback{aspect-ratio:8/5;image-rendering:auto}
        .flag-image-axis,.flag-event-meta{font-size:.7rem;color:var(--text-muted);margin:.25rem 0}.flag-event-meta{font-family:var(--font-mono,monospace)}
        .flag-controls{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin:.8rem 0;font-size:.85rem}
        .flag-controls select{margin-left:.3rem}.flag-controls button:disabled{opacity:.55;cursor:not-allowed}
        .flag-scrub{display:flex;gap:.5rem;align-items:center;flex:1;min-width:240px}
        .flag-scrub input{flex:1}
        .mono{font-family:var(--font-mono,monospace)}
        .flag-read{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
        @media(max-width:640px){.flag-read{grid-template-columns:1fr}}
        .flag-read p{font-size:.85rem;background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin:0;color:var(--text-muted)}
        .flag-energy{margin-top:1rem;border-top:1px solid var(--border);padding-top:.8rem}
        .flag-bar-row{display:grid;grid-template-columns:110px 1fr 70px;gap:.6rem;align-items:center;font-size:.8rem;margin:.3rem 0}
        .flag-track{position:relative;height:14px;background:var(--surface-subtle);border-radius:3px}
        .flag-track div{height:100%;border-radius:3px}
        .flag-track i{position:absolute;top:5px;height:4px;background:var(--text);opacity:.35}
        .flag-axis-title{font-size:.75rem;color:var(--text-muted);margin:.65rem 0 .2rem 116px}
        .flag-axis{display:flex;justify-content:space-between;margin:0 78px 0 116px;border-top:1px solid var(--border-strong);font: .68rem var(--font-mono,monospace);color:var(--text-muted)}
        .flag-legend{font-size:.73rem;color:var(--text-muted)}.legend-solid{color:#0f766e}.legend-range{color:var(--text)}
        .flag-note{font-size:.85rem;color:var(--text-muted)}
        .flag details{font-size:.82rem;color:var(--text-muted)}
        .flag figcaption{margin-top:.9rem;font-size:.95rem;color:var(--text-muted)}
        .flag figcaption strong,.flag figcaption em{color:var(--text)}
      `}</style>
    </figure>
  );
}

function total(s: { total: number } | null) {
  return s ? ` Full loop: ${s.total} events in ${DURATION} s.` : '';
}
