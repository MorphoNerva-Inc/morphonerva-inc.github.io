import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import './wavefront/hero-wavefront.css';
import { useIdleReady } from '../../lib/useIdleReady';

const WavefrontDieScene = lazy(() => import('./wavefront/WavefrontDieScene'));

/*
 * Home hero, Art Direction #2: editorial scientific /
 * architectural. A technical plate of a stylised tile array viewed through a
 * telephoto lens; sparse event wavefronts cross it as the reader scrolls.
 *
 * Tiers:
 *  - no JS / no WebGL: the SSR SVG plate below, plus all copy and links;
 *  - prefers-reduced-motion: one static rendered frame, no pinning, Play is opt-in;
 *  - mobile / coarse pointer: smaller array, capped DPR, no depth of field;
 *  - desktop: full plate with bloom, depth of field and scroll orbit.
 */

interface HeroWavefrontProps {
  /** Prefix for relative links, e.g. '../' from a sub-page. */
  base?: string;
}

const PLATES = [
  { n: '01', title: 'At rest', body: 'A tile array where nothing has changed has little to do.' },
  { n: '02', title: 'An event arrives', body: 'A wavefront crosses the array. Only the tiles it touches compute, then settle.' },
  { n: '03', title: 'Plan view', body: 'Activity stays sparse: most of the array is dark at any moment.' },
];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Isometric SVG plate: the no-JS / no-WebGL / first-paint poster. */
function PosterPlate() {
  const N = 14;
  const s = 22;
  const cx = 0.866;
  const tiles = [];
  const lit = new Set([17, 31, 46, 60, 61, 75, 89, 104, 118, 133, 147, 148, 162, 105, 92, 78]);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = (i - j) * cx * s;
      const y = (i + j) * 0.5 * s;
      const k = 0.42 * s;
      const pts = `${x},${y - k} ${x + k * 1.732},${y} ${x},${y + k} ${x - k * 1.732},${y}`;
      tiles.push(<polygon key={`${i}-${j}`} points={pts} className={lit.has(j * N + i) ? 'hc-p-lit' : 'hc-p-tile'} />);
    }
  }
  const ox = 0;
  const oy = (N - 1) * 0.5 * s;
  return (
    <svg className="hc-poster" viewBox={`${-N * s} ${-s * 2} ${N * s * 2} ${N * s + s * 4}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <g>{tiles}</g>
      {[2.5, 4.6].map((r) => (
        <ellipse key={r} cx={ox + 2 * cx * s} cy={oy - 1 * s} rx={r * s * 1.2247} ry={r * s * 0.7071} className="hc-p-ring" />
      ))}
    </svg>
  );
}

export default function HeroWavefront({ base = '' }: HeroWavefrontProps) {
  const wrapRef = useRef<HTMLElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const progress = useRef({ current: 0 }).current;
  const [mounted, setMounted] = useState(false);
  const [gl, setGl] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [lite, setLite] = useState(false);
  const [running, setRunning] = useState(true);
  const [inView, setInView] = useState(true);
  const [burstToken, setBurstToken] = useState(0);
  const [plate, setPlate] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReduced(rm);
    setRunning(!rm);
    setLite(window.matchMedia('(max-width: 820px), (pointer: coarse)').matches);
    setGl(hasWebGL());
    setMounted(true);
  }, []);

  // Offscreen pause.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll choreography: GSAP ScrollTrigger scrubs a 0..1 progress value
  // through the pinned (sticky) section. Disabled for reduced motion.
  useEffect(() => {
    if (!mounted || reduced || !wrapRef.current) return;
    let kill = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelled || !wrapRef.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const state = { p: 0 };
      const tween = gsap.to(state, {
        p: 1,
        ease: 'none',
        scrollTrigger: { trigger: wrapRef.current, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
        onUpdate: () => {
          progress.current = state.p;
          setPlate(state.p < 0.34 ? 0 : state.p < 0.7 ? 1 : 2);
          window.dispatchEvent(new Event('hc-progress'));
        },
      });
      kill = () => { tween.scrollTrigger?.kill(); tween.kill(); };
    })();
    return () => { cancelled = true; kill(); };
  }, [mounted, reduced, progress]);

  const onActivity = useCallback((active: number, total: number) => {
    if (readoutRef.current) readoutRef.current.textContent = `${String(active).padStart(3, '0')} / ${total}`;
  }, []);

  const frameloop: 'always' | 'demand' | 'never' = !inView ? 'never' : running ? 'always' : 'demand';
  const idle = useIdleReady();
  const showScene = mounted && gl && idle;

  return (
    <section ref={wrapRef} className={`hc-hero${reduced ? ' hc-reduced' : ''}`} aria-labelledby="hc-title">
      <div className="hc-stage">
        <div className={`hc-canvas${sceneReady ? ' is-ready' : ''}`}>
          <PosterPlate />
          {showScene && (
            <Suspense fallback={null}>
              <SceneMount onReady={() => setSceneReady(true)}>
                <WavefrontDieScene
                  frameloop={frameloop}
                  progress={progress}
                  running={running}
                  burstToken={burstToken}
                  lite={lite}
                  onActivity={onActivity}
                />
              </SceneMount>
            </Suspense>
          )}
        </div>

        <div className="hc-frame" aria-hidden="true">
          <span className="hc-coord hc-coord-tl">FIG. 01 · PLATE {PLATES[plate].n} / 03</span>
          <span className="hc-coord hc-coord-tr">EVENT WAVEFRONT · TILE ARRAY</span>
        </div>

        <div className="hc-copy">
          <div className="hc-eyebrow">Neuromorphic computing · Prototype 0</div>
          <h1 id="hc-title" className="hc-title">Compute that waits for&nbsp;change.</h1>
          <p className="hc-lead">
            MorphoNerva is building a neuromorphic processor core and the software to program it (OmniSim and OmniSDK)
            for always-on sensing where power, heat and bandwidth are the limits.
          </p>
          <div className="hc-cta">
            <a className="hc-btn hc-btn-solid" href={`${base}collaborate/index.html`}>Tell us your sensing problem</a>
            <a className="hc-btn" href={`${base}technology/index.html`}>How it works</a>
          </div>
        </div>

        <ol className="hc-legend" aria-label="Figure notes">
          {PLATES.map((p, i) => (
            <li key={p.n} className={reduced || i === plate ? 'is-active' : ''}>
              <span className="hc-legend-n">{p.n}</span>
              <span><strong>{p.title}.</strong> {p.body}</span>
            </li>
          ))}
        </ol>

        <div className="hc-controls">
          <p className="hc-label">Illustration: synthetic event-driven activity. Not measured data.</p>
          {showScene && (
            <div className="hc-buttons">
              <button type="button" className="hc-ctl" aria-pressed={!running} onClick={() => setRunning((r) => !r)}>
                {running ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="hc-ctl" onClick={() => { setRunning(true); setBurstToken((b) => b + 1); }}>
                Burst
              </button>
              <span className="hc-readout" aria-hidden="true">
                lit tiles (synthetic) <span ref={readoutRef}>--- / ---</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Fades the WebGL plate in over the SVG poster once the scene chunk has mounted. */
function SceneMount({ onReady, children }: { onReady: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return <>{children}</>;
}
