import { useState } from 'react';

const LIF_MODES = {
  quiet: {
    label: 'Quiet baseline',
    pts: '24,164 90,156 150,162 210,148 270,158 340,162 420,154 496,163',
    spikes: [420],
    summary: 'Input events: 2 · Output spikes: 0 · Membrane stays below threshold (synthetic).',
  },
  pulse: {
    label: 'Periodic pulse',
    pts: '24,164 110,126 160,54 166,164 260,132 320,54 326,164 420,136 496,112',
    spikes: [160, 320],
    summary: 'Input events: 8 · Output spikes: 2 · Neuron integrates, fires at threshold, resets (synthetic).',
  },
  burst: {
    label: 'Signal burst',
    pts: '24,164 75,108 115,54 121,164 175,98 215,54 221,164 275,94 315,54 321,164 385,112 496,158',
    spikes: [115, 215, 315],
    summary: 'Input events: 14 · Output spikes: 3 · Rapid integration during active event burst (synthetic).',
  },
} as const;

export function LifNeuronExplorer() {
  const [mode, setMode] = useState<keyof typeof LIF_MODES>('pulse');
  const current = LIF_MODES[mode];

  return (
    <div className="instrument-panel">
      <div className="panel-head">
        <span>LEAKY INTEGRATE-AND-FIRE EXPLORER</span>
        <span className="evidence-tag">synthetic model</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }} role="group" aria-label="Input regime">
        {(Object.keys(LIF_MODES) as Array<keyof typeof LIF_MODES>).map((k) => (
          <button
            key={k}
            type="button"
            className="btn-ghost"
            style={mode === k ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
            aria-pressed={mode === k}
            onClick={() => setMode(k)}
          >
            {LIF_MODES[k].label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 520 190" width="100%" role="img" aria-label={`Membrane potential trace for ${current.label}`}>
        <line x1="24" y1="54" x2="496" y2="54" stroke="var(--signal-amber)" strokeDasharray="5 4" strokeWidth="1.5" />
        <text x="28" y="45" fontSize="11" fill="var(--signal-amber)" fontFamily="var(--font-mono)">Threshold V_th</text>
        <line x1="24" y1="164" x2="496" y2="164" stroke="var(--border-strong)" strokeWidth="1" />
        <text x="28" y="178" fontSize="11" fill="var(--text-subtle)" fontFamily="var(--font-mono)">Rest potential</text>
        <polyline fill="none" stroke="var(--accent-text)" strokeWidth="2.5" points={current.pts} />
        {mode !== 'quiet' && current.spikes.map((sx) => (
          <g key={sx}>
            <circle cx={sx} cy={54} r="4.5" fill="var(--accent-teal)" />
            <line x1={sx} y1="18" x2={sx} y2="42" stroke="var(--accent-teal)" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text)', background: 'var(--surface-subtle)', padding: '0.65rem 0.85rem', borderRadius: '6px', marginTop: '0.65rem' }}>
        {current.summary}
      </p>
    </div>
  );
}

export function EventSensorCompare() {
  const [motion, setMotion] = useState<'still' | 'moving'>('moving');

  return (
    <div className="instrument-panel">
      <div className="panel-head">
        <span>FRAME VS. EVENT SENSOR</span>
        <span className="evidence-tag">illustrative</span>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }} role="group" aria-label="Scene motion">
        <button
          type="button"
          className="btn-ghost"
          style={motion === 'still' ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
          aria-pressed={motion === 'still'}
          onClick={() => setMotion('still')}
        >
          Static scene
        </button>
        <button
          type="button"
          className="btn-ghost"
          style={motion === 'moving' ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
          aria-pressed={motion === 'moving'}
          onClick={() => setMotion('moving')}
        >
          Moving object
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div style={{ background: 'var(--surface-subtle)', padding: '0.85rem', borderRadius: '6px' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>FRAME CAMERA</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            {motion === 'still' ? '100% of pixels transmitted every tick (redundant background).' : '100% of pixels transmitted every tick (background + ball).'}
          </div>
        </div>
        <div style={{ background: 'var(--surface-subtle)', padding: '0.85rem', borderRadius: '6px', borderLeft: '3px solid var(--accent-teal)' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginBottom: '0.4rem', color: 'var(--accent-teal)' }}>EVENT SENSOR</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            {motion === 'still' ? 'Near-zero events transmitted; quiet background stays silent.' : 'Only changing edge pixels emit timestamped polarity events.'}
          </div>
        </div>
      </div>
    </div>
  );
}
