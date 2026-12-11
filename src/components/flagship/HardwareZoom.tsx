import { useEffect, useRef, useState } from 'react';
import { useMotionFocus } from '../../lib/motionFocus';
import layerData from '../../data/hardware-layers.json';

type Shape =
  | { t: 'rect'; x: number; y: number; w: number; h: number; k: 'board' | 'block' | 'focus'; label?: string }
  | { t: 'grid'; x: number; y: number; cols: number; rows: number; pitch: number; r: number; square?: boolean }
  | { t: 'link'; x1: number; y1: number; x2: number; y2: number; label?: string };
interface Layer { id: string; title: string; scale: string; caption: string; shapes: Shape[] }
interface Data { evidence: string; layers: Layer[] }

const FALLBACK = layerData as Data;
const CX = 400, CY = 225, FOCUS = 5; // each level's focus box is 1/5 of the frame

function LayerSvg({ layer }: { layer: Layer }) {
  return (
    <>
      {layer.shapes.map((s, i) => {
        if (s.t === 'rect') {
          const lab = (s.label || '').toLowerCase();
          const kind = /sensor|lens|pixel/.test(lab) ? ' hz-k-sensor' : /memory|power|sram|buffer/.test(lab) ? ' hz-k-memory' : /processor|core|compute|neuron|logic|array|router|tile/.test(lab) ? ' hz-k-proc' : '';
          const cls = s.k === 'board' ? 'hz-board' : s.k === 'focus' ? 'hz-focus' : 'hz-block' + kind;
          return (
            <g key={i}>
              {s.k !== 'focus' && <rect x={s.x + 6} y={s.y + 6} width={s.w} height={s.h} rx={4} className="hz-depth" />}
              <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={4} className={cls} />
              {s.label && <text x={s.x + 8} y={s.k === 'board' ? s.y + 18 : s.y + s.h / 2 + 4} className="hz-text">{s.label}</text>}
            </g>
          );
        }
        if (s.t === 'grid') {
          const dots: React.ReactElement[] = [];
          for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
            const x = s.x + c * s.pitch, y = s.y + r * s.pitch;
            dots.push(s.square
              ? <rect key={`${r}-${c}`} x={x} y={y} width={s.r * 2.4} height={s.r * 2} rx={3} className="hz-cell" />
              : <circle key={`${r}-${c}`} cx={x} cy={y} r={s.r} className="hz-ball" />);
          }
          return <g key={i}>{dots}</g>;
        }
        return (
          <g key={i}>
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} className="hz-link" />
            {s.label && <text x={(s.x1 + s.x2) / 2 + 6} y={(s.y1 + s.y2) / 2 - 6} className="hz-text">{s.label}</text>}
          </g>
        );
      })}
    </>
  );
}

export default function HardwareZoom() {
  const root = useRef<HTMLElement>(null);
  const focused = useMotionFocus(root);
  const [data, setData] = useState<Data>(FALLBACK);
  const [step, setStep] = useState(0);
  const [p, setP] = useState(0); // continuous zoom position
  const [reduced, setReduced] = useState(true);
  const pRef = useRef(0);

  useEffect(() => {
    setData(FALLBACK);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Tween p toward step only while changing; no idle loop.
  useEffect(() => {
    if (reduced || !focused) { pRef.current = step; setP(step); return; }
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const d = step - pRef.current;
      if (Math.abs(d) < 0.002) { pRef.current = step; setP(step); return; }
      pRef.current += Math.sign(d) * Math.min(Math.abs(d), dt * 1.6);
      setP(pRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step, reduced, focused]);

  const n = data.layers.length;
  const cur = data.layers[step];

  return (
    <figure className="hz" ref={root} aria-labelledby="hz-fig-title">
      <div className="hz-label">Fig. 4 · CONCEPTUAL · Generic system geometry</div>
      <div className="hz-stage">
        {n === 0 ? <p className="hz-note">Conceptual layers unavailable.</p> : (
          <svg viewBox="0 0 800 450" role="img" aria-label={`Conceptual zoom, level ${step + 1} of ${n}: ${cur?.title}`}>
            <rect width="800" height="450" className="hz-bg" />
            {data.layers.map((layer, i) => {
              const dist = i - p; // 0 = this level in focus
              if (Math.abs(dist) > 1) return null;
              // level i is FOCUS^( -dist ) times its natural size about the centre
              const s = Math.pow(FOCUS, -dist);
              const op = Math.max(0, 1 - Math.abs(dist) * 1.25);
              return (
                <g key={layer.id} opacity={op} transform={`translate(${CX} ${CY}) scale(${s}) translate(${-CX} ${-CY})`} style={{ vectorEffect: 'non-scaling-stroke' }}>
                  <LayerSvg layer={layer} />
                </g>
              );
            })}
          </svg>
        )}
        <div className="hz-badge">THEORETICAL · {data.evidence} · generic geometry</div>
      <p className="hz-legend" aria-label="Colour legend"><span><i style={{ background: 'color-mix(in srgb,#0ea5e9 25%,transparent)', borderColor: '#0284c7' }} />sensor</span><span><i style={{ background: 'color-mix(in srgb,#8b5cf6 25%,transparent)', borderColor: '#7c3aed' }} />memory / power</span><span><i style={{ background: 'color-mix(in srgb,#10b981 25%,transparent)', borderColor: '#059669' }} />processing (conceptual)</span><span><i style={{ borderColor: 'var(--text-muted)' }} />other block</span></p>
      <p className="hz-axis-note">Diagram coordinates: horizontal x and vertical y (schematic units, not physical scale). Legend: outlined region = level boundary; solid blocks = generic component; dashed teal box = area expanded at the next level. Geometry is illustrative only.</p>
      </div>
      <div className="hz-controls" role="group" aria-label="Zoom level">
        <button type="button" className="btn-ghost" disabled={step <= 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Zoom out</button>
        <input type="range" min={0} max={Math.max(0, n - 1)} step={1} value={step} aria-label="Zoom level" aria-valuetext={cur ? `${cur.title}, ${cur.scale}` : ''} onChange={(e) => setStep(Number(e.target.value))} />
        <button type="button" className="btn-ghost" disabled={step >= n - 1} onClick={() => setStep((s) => Math.min(n - 1, s + 1))}>Zoom in</button>
      </div>
      {cur && <p className="hz-now" aria-live="polite"><strong>Level {step + 1} of {n}: {cur.title}</strong> <span className="mono">({cur.scale})</span>. {cur.caption}</p>}
      <ol className="hz-steps" aria-label="All zoom levels">
        {data.layers.map((l, i) => (
          <li key={l.id}>
            <button type="button" className="btn-ghost" aria-pressed={i === step} onClick={() => setStep(i)}>
              <svg viewBox="0 0 800 450" aria-hidden="true"><rect width="800" height="450" className="hz-bg" /><LayerSvg layer={l} /></svg>
              <span>{i + 1}. {l.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <figcaption>
        <strong id="hz-fig-title">Fig. 4. From sensor to architecture, a conceptual zoom.</strong>{' '}
        Each level is drawn from a swappable data file and presents generic, public-level geometry for a sensor module, package, die and conceptual processing blocks. It is <em>not</em> a MorphoNerva floorplan or measured design. The zoom is reversible; with reduced motion, each level remains a static step and the strip above shows all four. <em>Hardware takeaway: package, die and processing diagrams communicate different physical and functional scales; a public schematic can explain those relationships without exposing a product layout.</em>
      </figcaption>
      <style>{`
        .hz{margin:1.2rem 0 0}
        .hz-label{font:600 .72rem var(--font-mono,monospace);margin:0 0 .35rem;color:var(--text)}
        .hz-axis-note{font-size:.78rem;color:var(--text-muted);margin:.5rem 0}
        .hz-stage{position:relative;border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface-subtle)}
        .hz-stage svg{display:block;width:100%;height:auto}
        .hz-bg{fill:var(--bg,#fff)}
        .hz-board{fill:var(--surface-subtle);stroke:var(--border-strong);stroke-width:1.5}
        .hz-block{fill:var(--bg,#fff);stroke:var(--text-muted);stroke-width:1.5}
        .hz-depth{fill:#000;opacity:.16}
        .hz-k-sensor{fill:color-mix(in srgb,#0ea5e9 18%,var(--bg,#fff));stroke:#0284c7}
        .hz-k-memory{fill:color-mix(in srgb,#8b5cf6 18%,var(--bg,#fff));stroke:#7c3aed}
        .hz-k-proc{fill:color-mix(in srgb,#10b981 20%,var(--bg,#fff));stroke:#059669}
        .hz-legend{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.8rem;color:var(--text-muted);margin:.5rem 0 0}
        .hz-legend i{display:inline-block;width:.8rem;height:.8rem;border-radius:3px;vertical-align:-1px;margin-right:.3rem;border:1.5px solid}
        .hz-focus{fill:none;stroke:var(--accent-teal);stroke-width:2.5;stroke-dasharray:6 4}
        .hz-cell{fill:var(--border);stroke:var(--border-strong)}
        .hz-ball{fill:var(--border-strong)}
        .hz-link{stroke:var(--accent-teal);stroke-width:2}
        .hz-text{fill:var(--text);font:600 12px var(--font-mono,monospace)}
        .hz-badge{position:absolute;top:.6rem;right:.6rem;font:600 .7rem var(--font-mono,monospace);background:var(--bg,#fff);border:1px solid var(--border);padding:.2rem .5rem;border-radius:4px;color:var(--signal-amber)}
        .hz-controls{display:flex;gap:.6rem;align-items:center;margin:.8rem 0}
        .hz-controls input{flex:1}
        .hz-now{font-size:.92rem;color:var(--text-muted)}
        .hz-now strong{color:var(--text)}
        .hz-steps{list-style:none;padding:0;margin:.8rem 0;display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem}
        @media(max-width:720px){.hz-steps{grid-template-columns:repeat(2,1fr)}}
        .hz-steps button{display:block;width:100%;padding:.35rem;text-align:left;font-size:.75rem}
        .hz-steps button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
        .hz-steps svg{width:100%;height:auto;display:block;margin-bottom:.25rem}
        .hz figcaption{margin-top:.6rem;font-size:.95rem;color:var(--text-muted)}
        .hz figcaption em{color:var(--text)}
        .hz .mono{font-family:var(--font-mono,monospace)}
      `}</style>
    </figure>
  );
}
