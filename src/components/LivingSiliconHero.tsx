import { useEffect, useRef, useState } from 'react';

interface Pulse {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number;
  color: string;
}

const COLS = 6;
const ROWS = 4;
const NODES = Array.from({ length: ROWS * COLS }, (_, idx) => {
  const r = Math.floor(idx / COLS);
  const c = idx % COLS;
  return {
    id: idx,
    x: 118 + c * 58 + (r % 2 === 1 ? 16 : 0),
    y: 48 + r * 54,
  };
});

export default function LivingSiliconHero() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(true);
  const [burst, setBurst] = useState(false);
  const [activeCount, setActiveCount] = useState(2);
  const pulsesRef = useRef<Pulse[]>([]);
  const litRef = useRef<number[]>(new Array(NODES.length).fill(0));

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    let raf = 0;
    let tick = 0;

    // Seed initial deterministic state so static / paused frame is informative
    if (pulsesRef.current.length === 0) {
      pulsesRef.current.push(
        { fromX: 34, fromY: 74, toX: NODES[2].x, toY: NODES[2].y, progress: 0.45, color: '#f59e0b' },
        { fromX: 34, fromY: 162, toX: NODES[14].x, toY: NODES[14].y, progress: 0.72, color: '#2dd4bf' },
      );
      litRef.current[2] = 0.8;
      litRef.current[14] = 0.65;
    }

    const step = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Sensor input bus line
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(66, 82, 107, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(34, 24);
      ctx.lineTo(34, h - 24);
      ctx.stroke();

      // Mesh edges (sparse nearest neighbors)
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(3, 105, 161, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i < NODES.length; i++) {
        for (let j = i + 1; j < NODES.length; j++) {
          const dx = NODES[i].x - NODES[j].x;
          const dy = NODES[i].y - NODES[j].y;
          if (dx * dx + dy * dy < 5200) {
            ctx.beginPath();
            ctx.moveTo(NODES[i].x, NODES[i].y);
            ctx.lineTo(NODES[j].x, NODES[j].y);
            ctx.stroke();
          }
        }
      }

      if (running) {
        tick += 1;
        const spawnEvery = burst ? 12 : 34;
        if (tick % spawnEvery === 0) {
          const targetIdx = (tick * 7 + (burst ? 3 : 1)) % NODES.length;
          const target = NODES[targetIdx];
          const srcY = 36 + ((tick * 29) % (h - 72));
          pulsesRef.current.push({
            fromX: 34,
            fromY: srcY,
            toX: target.x,
            toY: target.y,
            progress: 0,
            color: burst ? '#f59e0b' : '#0ea5e9',
          });
        }
        pulsesRef.current = pulsesRef.current.filter((p) => {
          p.progress += 0.028;
          if (p.progress >= 1) {
            const hit = NODES.findIndex((n) => n.x === p.toX && n.y === p.toY);
            if (hit >= 0) litRef.current[hit] = 1.0;
            return false;
          }
          return true;
        });
        for (let i = 0; i < litRef.current.length; i++) {
          litRef.current[i] = Math.max(0, litRef.current[i] - 0.022);
        }
        if (tick % 8 === 0) {
          setActiveCount(litRef.current.filter((v) => v > 0.15).length);
        }
      }

      // Draw pulses
      for (const p of pulsesRef.current) {
        const px = p.fromX + (p.toX - p.fromX) * p.progress;
        const py = p.fromY + (p.toY - p.fromY) * p.progress;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw neuron nodes
      for (let i = 0; i < NODES.length; i++) {
        const n = NODES[i];
        const act = litRef.current[i];
        ctx.beginPath();
        ctx.arc(n.x, n.y, 7 + act * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = act > 0.15
          ? (isDark ? `rgba(45, 212, 191, ${0.35 + act * 0.65})` : `rgba(15, 118, 110, ${0.35 + act * 0.65})`)
          : (isDark ? '#0e1525' : '#ffffff');
        ctx.fill();
        ctx.strokeStyle = act > 0.15
          ? (isDark ? '#2dd4bf' : '#0f766e')
          : (isDark ? '#334a6e' : '#94a3b8');
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (running) {
        raf = requestAnimationFrame(step);
      }
    };

    step();
    return () => cancelAnimationFrame(raf);
  }, [running, burst]);

  return (
    <div className="instrument-panel">
      <div className="panel-head">
        <span>LIVING SILICON · {activeCount}/24 NODES ACTIVE</span>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            className="btn-ghost"
            aria-pressed={burst}
            onClick={() => setBurst((b) => !b)}
          >
            {burst ? 'Quiet mode' : 'Simulate burst'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-pressed={running}
            onClick={() => setRunning((r) => !r)}
          >
            {running ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={460}
        height={250}
        style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '6px' }}
        aria-label="Conceptual living silicon illustration: sparse sensor events route into a grid of spiking neurons; idle neurons remain quiet"
      />
      <p className="figure-caption">
        Conceptual illustration (synthetic values, not hardware data): sensor events arrive on the left bus and wake only the targeted neurons.
      </p>
    </div>
  );
}
