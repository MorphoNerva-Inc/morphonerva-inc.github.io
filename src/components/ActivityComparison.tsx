import { useState } from 'react';

const PRESETS = [
  { id: 'quiet', label: '2% event activity (idle watch)', eventRel: 6, denseRel: 100 },
  { id: 'moderate', label: '15% event activity (intermittent)', eventRel: 22, denseRel: 100 },
  { id: 'busy', label: '60% event activity (heavy stream)', eventRel: 68, denseRel: 100 },
] as const;

export default function ActivityComparison() {
  const [selected, setSelected] = useState<(typeof PRESETS)[number]['id']>('quiet');
  const current = PRESETS.find((p) => p.id === selected) ?? PRESETS[0];

  return (
    <div className="instrument-panel">
      <div className="panel-head">
        <span>ACTIVITY SCALING · CONCEPTUAL COMPARISON</span>
        <span className="evidence-tag">illustrative</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.1rem' }} role="group" aria-label="Sensor activity level">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="btn-ghost"
            style={selected === p.id ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : undefined}
            aria-pressed={selected === p.id}
            onClick={() => setSelected(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gap: '0.9rem' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.3rem' }}>
            <span>Conventional clocked pipeline (fixed frame rate)</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{current.denseRel}% relative work</span>
          </div>
          <div style={{ height: '14px', background: 'var(--surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${current.denseRel}%`, height: '100%', background: 'var(--signal-amber)' }} />
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.3rem' }}>
            <span>Event-driven neuromorphic core (work on change)</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{current.eventRel}% relative work</span>
          </div>
          <div style={{ height: '14px', background: 'var(--surface-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${current.eventRel}%`, height: '100%', background: 'var(--accent-teal)', transition: 'width 200ms ease' }} />
          </div>
        </div>
      </div>

      <p className="figure-caption">
        Conceptual illustration (synthetic relative scale, not measured silicon power): clocked processors run every tick regardless of scene activity, whereas event-driven cores scale work with input change.
      </p>
    </div>
  );
}
