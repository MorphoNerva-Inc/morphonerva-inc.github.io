import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';
import { useIdleReady } from '../../lib/useIdleReady';
import { createSim } from './neuronSim';

// The 3D stack loads after first paint and idle; the static poster is the first paint.
const NeuronCanvas = lazy(() => import('./NeuronCanvas'));


/*
 * NeuronSpikeScene — Website v3.1.
 * Interactive 3D leaky integrate-and-fire neuron: dendrite input events arrive
 * as travelling pulses, the soma integrates them with leak, and when the
 * membrane potential crosses threshold a spike travels down the axon.
 * All data synthetic and illustrative — no measured silicon data.
 */

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Reduced-motion / no-WebGL still: the same story as one static figure. */
function NeuronPoster() {
  return (
    <svg viewBox="0 0 520 300" width="100%" role="img" aria-label="Static diagram of a neuron: dendrites feed a soma, one spike leaves along the axon">
      <g stroke="#155e63" strokeWidth="7" strokeLinecap="round">
        <line x1="150" y1="150" x2="60" y2="70" />
        <line x1="150" y1="150" x2="55" y2="150" />
        <line x1="150" y1="150" x2="60" y2="230" />
      </g>
      <circle cx="150" cy="150" r="46" fill="#123b43" stroke="#2dd4bf" strokeWidth="3" />
      <circle cx="150" cy="150" r="60" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 5" />
      <text x="150" y="155" textAnchor="middle" fontSize="15" fill="#7bf7dc" fontFamily="monospace">soma</text>
      <line x1="196" y1="150" x2="430" y2="150" stroke="#0e7490" strokeWidth="10" strokeLinecap="round" />
      <circle cx="330" cy="150" r="13" fill="#f59e0b" />
      <text x="330" y="122" textAnchor="middle" fontSize="13" fill="#fbbf24" fontFamily="monospace">spike</text>
      <text x="60" y="52" fontSize="13" fill="#9cb0bc" fontFamily="monospace">input events</text>
      <text x="392" y="182" fontSize="13" fill="#9cb0bc" fontFamily="monospace">axon</text>
    </svg>
  );
}

export default function NeuronSpikeScene() {
  const root = useRef<HTMLElement>(null);
  const meter = useRef<HTMLDivElement | null>(null);
  const readout = useRef<HTMLParagraphElement | null>(null);
  const sim = useMemo(createSim, []);
  const [running, setRunning] = useState(true);
  const visible = useMotionFocus(root);
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [threshold, setThreshold] = useState(1);

  useEffect(() => {
    sim.threshold = threshold;
  }, [sim, threshold]);

  useEffect(() => {
    const rootEl = root.current;
    if (!rootEl) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    setWebgl(hasWebGL());
    setMounted(true);
    if (mq.matches) setRunning(false);
    const onPreference = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
      setRunning(!event.matches);
    };
    mq.addEventListener('change', onPreference);
    return () => {
      mq.removeEventListener('change', onPreference);
    };
  }, []);

  // Reduced-motion starts paused (calm default) but the visitor can opt in with Play;
  // a hard lock made the scenes look frozen on desktops with OS animation effects off.
  const active = running && visible && webgl;
  const idle = useIdleReady();
  const showCanvas = mounted && webgl && idle;

  return (
    <figure className="neuron-island" ref={root} data-gsap-reveal aria-labelledby="neuron-fig-title">
      <div className="island-stage">
        <div className="island-poster" aria-hidden="true" />
        {showCanvas ? (
          <Suspense fallback={<NeuronPoster />}>
            <NeuronCanvas sim={sim} active={active} meter={meter} readout={readout} />
          </Suspense>
        ) : (
          <NeuronPoster />
        )}
        {mounted && (
          <>
        <div className="island-meter" aria-hidden="true">
          <span>V</span>
          <div className="island-meter__track"><div className="island-meter__fill" ref={meter} /></div>
          <span>V_th</span>
        </div>
        <div className="island-controls" role="group" aria-label="Neuron illustration controls">
          <button className="btn-ghost" type="button" aria-pressed={running} disabled={!webgl} onClick={() => setRunning((v) => !v)}>
            {running ? 'Pause' : reduced ? 'Play (paused for reduced motion)' : 'Play'}
          </button>
          <button className="btn-ghost" type="button" disabled={!webgl || !running} onClick={() => { sim.inject += 0.45; }}>
            Inject input
          </button>
          <label className="island-slider">
            Threshold
            <input
              type="range" min={0.6} max={1.4} step={0.05} value={threshold} disabled={!webgl}
              onChange={(e) => setThreshold(Number(e.target.value))}
              aria-label="Firing threshold"
            />
          </label>
        </div>
          </>
        )}
      </div>
      <figcaption>
        <strong id="neuron-fig-title">A neuron that only speaks when it matters.</strong>{' '}
        Dendrite pulses (teal) charge the soma; leak drains it back, and only a volley that crosses
        threshold (amber ring) fires a spike down the axon. Touch the scene or press “Inject input”
        to add charge. Illustration with synthetic inputs — not measured data.{' '}
        <em>Hardware takeaway: integrate-and-leak means quiet inputs cost quiet work; the firing
        threshold is the knob that trades activity (energy) against sensitivity.</em>
      </figcaption>
      <p className="island-readout" ref={readout}>V 0.00 / threshold 1.00 · output spikes 0 (synthetic).</p>
      <style>{`
        .neuron-island{margin:0}
        .neuron-island .island-stage{position:relative;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 40%,#0e2b33 0%,#09131d 55%,#060a12 100%);height:440px}
        @media(max-width:640px){.neuron-island .island-stage{height:400px}}
        .neuron-island canvas{position:absolute!important;inset:0;z-index:1}
        .neuron-island .island-poster{position:absolute;inset:0;background:radial-gradient(circle at 32% 50%,#134e5a55 0%,transparent 42%),radial-gradient(circle at 78% 55%,#f59e0b22 0%,transparent 30%)}
        .neuron-island svg{position:relative;z-index:1;display:block;padding:1rem}
        .neuron-island .island-meter{position:absolute;z-index:2;left:1rem;top:1rem;display:flex;align-items:center;gap:.5rem;color:#9cb0bc;font:11px var(--font-mono,monospace)}
        .neuron-island .island-meter__track{width:110px;height:8px;border-radius:4px;background:#0b1622;border:1px solid #24404b;overflow:hidden}
        .neuron-island .island-meter__fill{height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:#2dd4bf}
        .neuron-island .island-controls{position:absolute;z-index:2;left:1rem;bottom:1rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}
        .neuron-island .island-slider{display:flex;align-items:center;gap:.5rem;color:#9cb0bc;font:11px var(--font-mono,monospace)}
        .neuron-island .island-slider input{accent-color:#2dd4bf}
        .neuron-island figcaption{margin-top:.9rem;font-size:.95rem;color:var(--text-muted)}
        .neuron-island figcaption strong{color:var(--text)}
        .neuron-island figcaption em{color:var(--text)}
        .neuron-island .island-readout{font-family:var(--font-mono);font-size:.78rem;color:var(--text);background:var(--surface-subtle);padding:.6rem .8rem;border-radius:6px;margin-top:.6rem}
      `}</style>
    </figure>
  );
}
