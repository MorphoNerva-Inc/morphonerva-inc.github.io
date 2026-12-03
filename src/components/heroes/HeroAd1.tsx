import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useHeroEnv, useScrollProgress } from './shared/useHeroEnv';
import './ad1/hero-ad1.css';

const FieldScene = lazy(() => import('./ad1/FieldScene'));

/*
 * Art Direction #1: cinematic, scroll-choreographed. A single point field is
 * re-arranged by scroll through four chapters (rest, event, focus, sparse).
 * Tiers: no JS/WebGL -> SVG poster + final copy; reduced motion -> poster, no pin;
 * mobile -> 7k points, DPR <= 1.25, no post-processing; desktop -> 26k points + bloom.
 */

const CHAPTERS = [
  { n: '01', word: 'Nothing changed.', note: 'At rest, almost every unit is idle.' },
  { n: '02', word: 'Something did.', note: 'A change enters as an event, not as a frame.' },
  { n: '03', word: 'Only that part computes.', note: 'Work follows the event, ring by ring.' },
  { n: '04', word: 'Compute that waits for change.', note: '' },
];

function Poster() {
  // Deterministic sparse dot grid with a few lit events.
  const dots: React.ReactElement[] = [];
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 520; i++) {
    const x = r() * 100, y = r() * 100, hot = r() > 0.965;
    dots.push(<circle key={i} cx={x} cy={y} r={hot ? 0.55 : 0.18} className={hot ? 'a1-p-hot' : 'a1-p-dot'} />);
  }
  return (
    <svg className="a1-poster" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {dots}
    </svg>
  );
}

export default function HeroAd1({ base = '' }: { base?: string }) {
  const wrapRef = useRef<HTMLElement | null>(null);
  const { mounted, gl, reduced, lite, inView } = useHeroEnv(wrapRef);
  const [running, setRunning] = useState(true);
  const [chapter, setChapter] = useState(0);
  const [ready, setReady] = useState(false);
  const pointer = useRef({ x: 0, y: 0 }).current;
  const barRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => { if (reduced) setRunning(false); }, [reduced]);

  const onProg = useCallback((p: number) => {
    setChapter(p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3);
    if (barRef.current) barRef.current.style.transform = `scaleY(${p})`;
  }, []);
  const progress = useScrollProgress(wrapRef, mounted && !reduced, onProg);

  useEffect(() => {
    if (!mounted || reduced || lite) return;
    const mv = (e: PointerEvent) => { pointer.x = (e.clientX / window.innerWidth - 0.5) * 2; pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', mv, { passive: true });
    return () => window.removeEventListener('pointermove', mv);
  }, [mounted, reduced, lite, pointer]);

  useEffect(() => {
    if (!gl || !mounted) return;
    const id = setTimeout(() => setReady(true), 300);
    return () => clearTimeout(id);
  }, [gl, mounted]);

  const showScene = mounted && gl;
  const frameloop: 'always' | 'demand' | 'never' = !inView ? 'never' : running ? 'always' : 'demand';
  const live = mounted && !reduced;
  const final = !live || chapter === 3;

  return (
    <section ref={wrapRef} className={`a1-hero${live ? ' is-live' : ''}`} aria-labelledby="a1-title">
      <div className="a1-stage">
        <div className={`a1-canvas${ready ? ' is-ready' : ''}`}>
          <Poster />
          {showScene && (
            <Suspense fallback={null}>
              <FieldScene frameloop={frameloop} progress={progress} running={running} lite={lite} pointer={pointer} />
            </Suspense>
          )}
        </div>

        <div className="a1-top" aria-hidden="true">
          <span>MORPHONERVA / PROTOTYPE 0</span>
          <span>CH. {CHAPTERS[final && !live ? 3 : chapter].n} / 04</span>
        </div>

        {live && (
          <div className="a1-chapters" aria-hidden="true">
            {CHAPTERS.slice(0, 3).map((c, i) => (
              <div key={c.n} className={`a1-chapter${chapter === i ? ' is-on' : ''}`}>
                <div className="a1-word">{c.word}</div>
                <div className="a1-note">{c.note}</div>
              </div>
            ))}
          </div>
        )}

        <div className={`a1-final${final ? ' is-on' : ''}`}>
          <h1 id="a1-title" className="a1-title">Compute that waits for&nbsp;change.</h1>
          <p className="a1-lead">
            MorphoNerva is building a neuromorphic processor core and the software to program it (OmniSim and OmniSDK)
            for always-on sensing where power, heat and bandwidth are the limits.
          </p>
          <div className="a1-cta">
            <a className="a1-btn a1-btn-solid" href={`${base}collaborate/index.html`}>Tell us your sensing problem</a>
            <a className="a1-btn" href={`${base}technology/index.html`}>How it works</a>
          </div>
        </div>

        {live && <div className="a1-rail" aria-hidden="true"><span ref={barRef} /></div>}

        <div className="a1-foot">
          <p className="a1-label">Illustration: simulated event-driven activity. Not measured data.</p>
          {showScene && (
            <button type="button" className="a1-ctl" aria-pressed={!running} onClick={() => setRunning((r) => !r)}>
              {running ? 'Pause' : 'Play'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
