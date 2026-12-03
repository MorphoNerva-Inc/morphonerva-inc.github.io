import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useHeroEnv, useScrollProgress } from './shared/useHeroEnv';
import { CH, TICKS, RASTER, THRESH, SEED } from './ad3/rasterData';
import './ad3/hero-ad3.css';

const RasterScene = lazy(() => import('./ad3/RasterScene'));

/*
 * Art Direction #3: restrained scientific-editorial. A single honest figure:
 * the same synthetic stimulus sampled by a clocked system (top) and by an
 * event-driven one (bottom). Scroll sweeps time; hovering scrubs it.
 * Tiers: no JS/WebGL and reduced motion -> the full static SVG figure; mobile -> DPR <= 1.5.
 */

/** Complete static figure (server-rendered): the fallback and the reduced-motion view. */
function StaticFigure() {
  const W = 1000, H = 420, gap = 26, ph = (H - gap) / 2, cw = W / TICKS, ch = ph / CH;
  const faint: React.ReactElement[] = [];
  const ev: React.ReactElement[] = [];
  for (let c = 0; c < CH; c += 1) {
    for (let t = 0; t < TICKS; t += 1) {
      faint.push(<rect key={`f${c}-${t}`} x={t * cw + cw * 0.22} y={c * ch + ch * 0.22} width={cw * 0.56} height={ch * 0.56} className="a3-f" />);
      if (RASTER.ev[c * TICKS + t]) ev.push(<rect key={`e${c}-${t}`} x={t * cw} y={ph + gap + c * ch} width={cw * 0.9} height={ch * 0.9} className="a3-e" />);
    }
  }
  return (
    <svg className="a3-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <g>{faint}</g>
      <g>{ev}</g>
    </svg>
  );
}

export default function HeroAd3({ base = '' }: { base?: string }) {
  const wrapRef = useRef<HTMLElement | null>(null);
  const figRef = useRef<HTMLDivElement | null>(null);
  const { mounted, gl, reduced, lite, inView } = useHeroEnv(wrapRef);
  const cursor = useRef({ current: -1 }).current;
  const [tick, setTick] = useState(-1);
  const [ready, setReady] = useState(false);

  const live = mounted && gl && !reduced;
  const onProg = useCallback((p: number) => {
    if (cursor.current < 0) setTick(Math.min(TICKS - 1, Math.floor(p * (TICKS + 8))));
  }, [cursor]);
  const progress = useScrollProgress(wrapRef, live, onProg);

  useEffect(() => { if (live) { const id = setTimeout(() => setReady(true), 250); return () => clearTimeout(id); } }, [live]);

  const onMove = (e: React.PointerEvent) => {
    const r = figRef.current?.getBoundingClientRect();
    if (!r) return;
    const t = Math.max(0, Math.min(TICKS - 1, Math.floor(((e.clientX - r.left) / r.width) * TICKS)));
    cursor.current = t;
    setTick(t);
  };
  const onLeave = () => { cursor.current = -1; setTick(Math.min(TICKS - 1, Math.floor(progress.current * (TICKS + 8)))); };

  const shownTick = live ? Math.max(0, tick) : TICKS - 1;
  const evSoFar = RASTER.cum[shownTick];
  const samplesSoFar = CH * (shownTick + 1);
  const pct = ((evSoFar / samplesSoFar) * 100).toFixed(1);
  const frameloop: 'always' | 'demand' | 'never' = !inView ? 'never' : 'always';

  return (
    <section ref={wrapRef} className={`a3-hero${live ? ' is-live' : ''}`} aria-labelledby="a3-title">
      <div className="a3-stage">
        <div className="a3-grid">
          <header className="a3-copy">
            <p className="a3-eyebrow">Neuromorphic computing · Prototype 0</p>
            <h1 id="a3-title" className="a3-title">Compute that waits for change.</h1>
            <p className="a3-lead">
              MorphoNerva is building a neuromorphic processor core and the software to program it (OmniSim and OmniSDK)
              for always-on sensing where power, heat and bandwidth are the limits.
            </p>
            <div className="a3-cta">
              <a className="a3-btn a3-btn-solid" href={`${base}collaborate/index.html`}>Tell us your sensing problem</a>
              <a className="a3-btn" href={`${base}technology/index.html`}>How it works</a>
            </div>
          </header>

          <figure className="a3-figure">
            <div className="a3-plate">
              <div className="a3-ylabels" aria-hidden="true">
                <span>A · clocked: every channel, every tick</span>
                <span>B · event-driven: only what changed</span>
              </div>
              <div ref={figRef} className="a3-canvas" onPointerMove={live ? onMove : undefined} onPointerLeave={live ? onLeave : undefined}>
                <div className={`a3-static${ready ? ' is-hidden' : ''}`}><StaticFigure /></div>
                {live && (
                  <div className={`a3-gl${ready ? ' is-ready' : ''}`}>
                    <Suspense fallback={null}>
                      <RasterScene frameloop={frameloop} progress={progress} cursor={cursor} lite={lite} />
                    </Suspense>
                  </div>
                )}
              </div>
              <div className="a3-xaxis" aria-hidden="true"><span>0</span><span>time (simulated ticks) →</span><span>{TICKS}</span></div>
            </div>
            <figcaption className="a3-caption">
              <span className="a3-fig">Fig. 1</span> The same synthetic stimulus (a bump sweeping across {CH} channels for {TICKS} ticks, seed {SEED}) sampled two ways.
              Rows are channels; columns are ticks. Panel A draws every sample; panel B draws only samples whose value changed by more than {THRESH}.
              <span className="a3-read">
                Through tick {shownTick + 1}: {samplesSoFar.toLocaleString('en-US')} samples in A, {evSoFar.toLocaleString('en-US')} events in B ({pct}%).
              </span>
              <span className="a3-label"> Illustration: synthetic stimulus. Not measured data. Not a hardware result.</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
