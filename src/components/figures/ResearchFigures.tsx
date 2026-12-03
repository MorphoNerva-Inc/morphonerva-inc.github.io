import { useEffect, useRef, useState, useCallback } from 'react';
import * as d3 from 'd3';
import 'd3-transition';

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setInView(true); },
      { threshold: 0.25 },
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ref]);
  return inView;
}

/* ─────────────────────────────────────────────────────────────
   Figure 1: Sparse Event Activity vs. Fixed-Rate Frame Sampling
   ───────────────────────────────────────────────────────────── */

function generateSyntheticActivity() {
  const duration = 200;
  const frames: { t: number; eventDriven: number; frameBased: number }[] = [];
  for (let t = 0; t <= duration; t += 2) {
    const signal = Math.sin(t * 0.04) * 0.3 + 0.5;
    const noise = Math.sin(t * 0.17) * 0.15;
    const activity = Math.max(0, Math.min(1, signal + noise));
    const isEvent = activity > 0.55 || (t > 60 && t < 90) || (t > 130 && t < 160);
    frames.push({
      t,
      eventDriven: isEvent ? activity * 0.85 : activity * 0.04,
      // A fixed-rate pipeline does the same work on every tick, whatever the input does.
      frameBased: 1,
    });
  }
  return frames;
}

export function SparseEventFigure() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);
  const reduced = useReducedMotion();
  const drawn = useRef(false);

  useEffect(() => {
    if (!svgRef.current || !inView || drawn.current) return;
    drawn.current = true;

    const data = generateSyntheticActivity();
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const width = 560 - margin.left - margin.right;
    const height = 260 - margin.top - margin.bottom;

    const g = svg
      .attr('viewBox', `0 0 560 260`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 200]).range([0, width]);
    // Headroom above 100 % keeps the legend clear of the fixed-rate line.
    const y = d3.scaleLinear().domain([0, 1.25]).range([height, 0]);

    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat((d) => `${d}ms`))
      .call((sel) => sel.select('.domain').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick line').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick text').attr('fill', 'var(--text-muted)').attr('font-size', '11'));

    g.append('g')
      .call(d3.axisLeft(y).tickValues([0, 0.25, 0.5, 0.75, 1]).tickFormat(d3.format('.0%')))
      .call((sel) => sel.select('.domain').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick line').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick text').attr('fill', 'var(--text-muted)').attr('font-size', '11'));

    g.append('text')
      .attr('x', width / 2)
      .attr('y', height + 34)
      .attr('text-anchor', 'middle')
      .attr('fill', 'var(--text-muted)')
      .attr('font-size', '11')
      .text('Time (ms)');

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -height / 2)
      .attr('y', -38)
      .attr('text-anchor', 'middle')
      .attr('fill', 'var(--text-muted)')
      .attr('font-size', '11')
      .text('Relative activity');

    const frameLine = d3.line<(typeof data)[0]>()
      .x((d) => x(d.t))
      .y((d) => y(d.frameBased))
      .curve(d3.curveMonotoneX);

    const eventLine = d3.line<(typeof data)[0]>()
      .x((d) => x(d.t))
      .y((d) => y(d.eventDriven))
      .curve(d3.curveMonotoneX);

    const framePath = g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', 'var(--signal-amber)')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '6 3')
      .attr('d', frameLine);

    const eventPath = g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', 'var(--accent-teal)')
      .attr('stroke-width', 2.5)
      .attr('d', eventLine);

    if (!reduced) {
      const frameLen = framePath.node()!.getTotalLength();
      const eventLen = eventPath.node()!.getTotalLength();

      framePath
        .attr('stroke-dasharray', `${frameLen} ${frameLen}`)
        .attr('stroke-dashoffset', frameLen)
        .transition().duration(1400).ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0)
        .end()
        .then(() => framePath.attr('stroke-dasharray', '6 3'));

      eventPath
        .attr('stroke-dasharray', `${eventLen} ${eventLen}`)
        .attr('stroke-dashoffset', eventLen)
        .transition().duration(1600).ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0);
    }

    const legend = g.append('g').attr('transform', `translate(${width - 180}, 4)`);
    legend.append('line').attr('x1', 0).attr('x2', 22).attr('y1', 0).attr('y2', 0)
      .attr('stroke', 'var(--signal-amber)').attr('stroke-width', 2).attr('stroke-dasharray', '6 3');
    legend.append('text').attr('x', 28).attr('y', 4)
      .attr('fill', 'var(--text-muted)').attr('font-size', '11').text('Fixed-rate sampling');
    legend.append('line').attr('x1', 0).attr('x2', 22).attr('y1', 18).attr('y2', 18)
      .attr('stroke', 'var(--accent-teal)').attr('stroke-width', 2.5);
    legend.append('text').attr('x', 28).attr('y', 22)
      .attr('fill', 'var(--text-muted)').attr('font-size', '11').text('Event-driven (sparse)');
  }, [inView, reduced]);

  return (
    <div ref={containerRef} className="instrument-panel">
      <div className="panel-head">
        <span>SPARSE EVENTS vs. FIXED-RATE SAMPLING</span>
        <span className="evidence-tag">synthetic illustration</span>
      </div>
      <svg
        ref={svgRef}
        role="img"
        aria-label="Line chart comparing constant frame-rate activity against sparse event-driven activity over time. Synthetic data."
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
      <p className="figure-caption">
        Synthetic illustration — not measured silicon data. A fixed-rate pipeline processes every clock tick regardless of input change; an event-driven core activates only when sensor inputs change.
      </p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Figure 2: LIF Membrane Potential & Threshold Firing Trace
   ───────────────────────────────────────────────────────────── */

function simulateLIF(threshold: number, leak: number, inputRate: number) {
  const dt = 0.5;
  const duration = 120;
  const steps = Math.floor(duration / dt);
  const trace: { t: number; v: number; spiked: boolean }[] = [];
  let v = 0;
  const restV = 0;
  const spikeV = threshold + 0.3;

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const input = (Math.sin(t * 0.08 * inputRate) * 0.5 + 0.5) * 0.6;
    const spiked = v >= threshold;

    if (spiked) {
      trace.push({ t, v: spikeV, spiked: true });
      v = restV;
      trace.push({ t: t + dt * 0.3, v: restV, spiked: false });
    } else {
      v += (input - leak * (v - restV)) * dt * 0.15;
      v = Math.max(restV, v);
      trace.push({ t, v, spiked: false });
    }
  }
  return trace;
}

export function LifFigure() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);
  const reduced = useReducedMotion();
  const [threshold, setThreshold] = useState(0.7);
  const [leak, setLeak] = useState(0.3);
  const [inputRate, setInputRate] = useState(1.0);
  const drawn = useRef(false);

  const draw = useCallback(() => {
    if (!svgRef.current) return;
    const data = simulateLIF(threshold, leak, inputRate);
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const width = 560 - margin.left - margin.right;
    const height = 260 - margin.top - margin.bottom;

    const g = svg
      .attr('viewBox', '0 0 560 260')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 120]).range([0, width]);
    const y = d3.scaleLinear().domain([0, 1.3]).range([height, 0]);

    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat((d) => `${d}ms`))
      .call((sel) => sel.select('.domain').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick line').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick text').attr('fill', 'var(--text-muted)').attr('font-size', '11'));

    g.append('g')
      .call(d3.axisLeft(y).ticks(5))
      .call((sel) => sel.select('.domain').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick line').attr('stroke', 'var(--border)'))
      .call((sel) => sel.selectAll('.tick text').attr('fill', 'var(--text-muted)').attr('font-size', '11'));

    g.append('text')
      .attr('x', width / 2).attr('y', height + 34)
      .attr('text-anchor', 'middle').attr('fill', 'var(--text-muted)').attr('font-size', '11')
      .text('Time (ms)');

    g.append('text')
      .attr('transform', 'rotate(-90)').attr('x', -height / 2).attr('y', -38)
      .attr('text-anchor', 'middle').attr('fill', 'var(--text-muted)').attr('font-size', '11')
      .text('Membrane potential (norm.)');

    g.append('line')
      .attr('x1', 0).attr('x2', width)
      .attr('y1', y(threshold)).attr('y2', y(threshold))
      .attr('stroke', 'var(--signal-amber)')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '5 4');

    g.append('text')
      .attr('x', width - 4).attr('y', y(threshold) - 6)
      .attr('text-anchor', 'end')
      .attr('fill', 'var(--signal-amber)')
      .attr('font-size', '10')
      .attr('font-family', 'var(--font-mono)')
      .text(`V_th = ${threshold.toFixed(2)}`);

    const line = d3.line<(typeof data)[0]>()
      .x((d) => x(d.t))
      .y((d) => y(d.v))
      .curve(d3.curveLinear);

    const path = g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', 'var(--accent-teal)')
      .attr('stroke-width', 2)
      .attr('d', line);

    const spikes = data.filter((d) => d.spiked);
    g.selectAll('.spike-dot')
      .data(spikes)
      .join('circle')
      .attr('cx', (d) => x(d.t))
      .attr('cy', (d) => y(d.v))
      .attr('r', 4)
      .attr('fill', 'var(--accent-violet)')
      .attr('opacity', 0.85);

    if (!reduced) {
      const len = path.node()!.getTotalLength();
      path
        .attr('stroke-dasharray', `${len} ${len}`)
        .attr('stroke-dashoffset', len)
        .transition().duration(1200).ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0);
    }

    const spikeCount = spikes.length;
    g.append('text')
      .attr('x', 8).attr('y', 14)
      .attr('fill', 'var(--text-muted)')
      .attr('font-size', '11')
      .attr('font-family', 'var(--font-mono)')
      .text(`Spikes: ${spikeCount}`);
  }, [threshold, leak, inputRate, reduced]);

  useEffect(() => {
    if (inView) draw();
  }, [inView, draw]);

  const sliderStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    fontSize: '0.82rem',
    color: 'var(--text-muted)',
    fontFamily: 'var(--font-mono)',
  };

  return (
    <div ref={containerRef} className="instrument-panel">
      <div className="panel-head">
        <span>LIF MEMBRANE POTENTIAL &amp; THRESHOLD FIRING</span>
        <span className="evidence-tag">synthetic model</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', padding: '0 0.25rem' }}>
        <label style={sliderStyle}>
          Threshold
          <input
            type="range"
            min={0.3}
            max={1.1}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(parseFloat(e.target.value))}
            style={{ accentColor: 'var(--accent-teal)' }}
          />
          <span>{threshold.toFixed(2)}</span>
        </label>
        <label style={sliderStyle}>
          Leak
          <input
            type="range"
            min={0.05}
            max={0.8}
            step={0.05}
            value={leak}
            onChange={(e) => setLeak(parseFloat(e.target.value))}
            style={{ accentColor: 'var(--accent-teal)' }}
          />
          <span>{leak.toFixed(2)}</span>
        </label>
        <label style={sliderStyle}>
          Input rate
          <input
            type="range"
            min={0.3}
            max={2.5}
            step={0.1}
            value={inputRate}
            onChange={(e) => setInputRate(parseFloat(e.target.value))}
            style={{ accentColor: 'var(--accent-teal)' }}
          />
          <span>{inputRate.toFixed(1)}×</span>
        </label>
      </div>

      <svg
        ref={svgRef}
        role="img"
        aria-label="Interactive chart showing leaky integrate-and-fire neuron membrane potential over time with threshold line and spike markers. Synthetic data."
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
      <p className="figure-caption">
        Synthetic illustration — not measured silicon data. Adjust threshold, leak, and input rate to see how a LIF neuron integrates events and fires when the membrane crosses threshold.
      </p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Figure 3: Evidence Maturity & Verification Pipeline
   ───────────────────────────────────────────────────────────── */

const PIPELINE_STAGES = [
  { id: 'sim', label: 'Simulation', status: 'In progress', color: 'var(--accent-teal)' },
  { id: 'rtl', label: 'Verified RTL', status: 'In progress', color: 'var(--accent-teal)' },
  { id: 'synth', label: 'Synthesis', status: 'Started', color: 'var(--signal-amber)' },
  { id: 'board', label: 'Board Measurement', status: 'Next', color: 'var(--text-muted)' },
  { id: 'silicon', label: 'Custom Silicon', status: 'Goal', color: 'var(--text-muted)' },
] as const;

export function PipelineFigure() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);
  const reduced = useReducedMotion();
  const drawn = useRef(false);

  useEffect(() => {
    if (!svgRef.current || !inView || drawn.current) return;
    drawn.current = true;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = 560;
    const height = 160;
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg.append('g').attr('transform', `translate(0, ${height / 2})`);
    const nodeSpacing = width / (PIPELINE_STAGES.length + 1);

    const lineGen = d3.line<{ x: number; y: number }>()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(d3.curveMonotoneX);

    const connectorData = PIPELINE_STAGES.map((_, i) => ({
      x: nodeSpacing * (i + 1),
      y: 0,
    }));

    const connectorPath = g.append('path')
      .datum(connectorData)
      .attr('fill', 'none')
      .attr('stroke', 'var(--border)')
      .attr('stroke-width', 2)
      .attr('d', lineGen);

    if (!reduced) {
      const len = connectorPath.node()!.getTotalLength();
      connectorPath
        .attr('stroke-dasharray', `${len} ${len}`)
        .attr('stroke-dashoffset', len)
        .transition().duration(800).ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0);
    }

    const nodes = g.selectAll('.stage-node')
      .data(PIPELINE_STAGES)
      .join('g')
      .attr('transform', (_, i) => `translate(${nodeSpacing * (i + 1)}, 0)`);

    const circles = nodes.append('circle')
      .attr('r', reduced ? 16 : 0)
      .attr('fill', 'var(--surface)')
      .attr('stroke', (d) => d.color)
      .attr('stroke-width', 2.5);

    if (!reduced) {
      circles.transition()
        .delay((_, i) => 200 + i * 180)
        .duration(400)
        .ease(d3.easeBackOut.overshoot(1.4))
        .attr('r', 16);
    }

    // One word per line, so long stage names cannot run into their neighbours.
    nodes.append('text')
      .attr('text-anchor', 'middle')
      .attr('fill', 'var(--text)')
      .attr('font-size', '11.5')
      .attr('font-weight', '600')
      .attr('font-family', 'var(--font-display)')
      .each(function (d) {
        const words = d.label.split(' ');
        const label = d3.select(this);
        words.forEach((word, i) => {
          label.append('tspan')
            .attr('x', 0)
            .attr('dy', i === 0 ? -26 - (words.length - 1) * 13 : 13)
            .text(word);
        });
      });

    nodes.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 36)
      .attr('fill', (d) => d.color)
      .attr('font-size', '10')
      .attr('font-family', 'var(--font-mono)')
      .text((d) => d.status);

    if (!reduced) {
      nodes.selectAll('text')
        .attr('opacity', 0)
        .transition()
        .delay((_, i) => 400 + i * 180)
        .duration(300)
        .attr('opacity', 1);
    }
  }, [inView, reduced]);

  return (
    <div ref={containerRef} className="instrument-panel">
      <div className="panel-head">
        <span>EVIDENCE MATURITY &amp; VERIFICATION PIPELINE</span>
        <span className="evidence-tag">status only</span>
      </div>
      <svg
        ref={svgRef}
        role="img"
        aria-label="Pipeline diagram showing five evidence stages from Simulation through Custom Silicon, with current status for each stage."
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
      <p className="figure-caption">
        Each stage is a different kind of evidence. No unpublished performance numbers are shown — status words only. Numbers will be published after measurement on our own hardware.
      </p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Combined export
   ───────────────────────────────────────────────────────────── */

export default function ResearchFigures() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
      <SparseEventFigure />
      <LifFigure />
      <PipelineFigure />
    </div>
  );
}
