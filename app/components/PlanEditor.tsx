'use client'

import { useState } from 'react'

interface Movement {
  tooth: string | number
  translation_mm: number[]
  rotation_deg: number[]
  intrusion_mm: number
  extrusion_mm: number
  notes: string
}

interface Stage {
  stage: number
  treatment_type: string
  aligner?: string
  focus?: string
  active_teeth: (string | number)[]
  movements: Movement[]
}

interface PlanEditorProps {
  planId: string
  stages: Stage[]
  onSave?: (updated: Stage[]) => void
}

export default function PlanEditor({ planId, stages: initialStages, onSave }: PlanEditorProps) {
  const [stages, setStages] = useState<Stage[]>(initialStages)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [flags, setFlags] = useState<string[]>([])

  const updateFocus = (stageIdx: number, value: string) => {
    setStages(s => s.map((st, i) => i === stageIdx ? { ...st, focus: value } : st))
  }

  const updateTreatmentType = (stageIdx: number, value: string) => {
    setStages(s => s.map((st, i) => i === stageIdx ? { ...st, treatment_type: value } : st))
  }

  const updateMovementNotes = (stageIdx: number, moveIdx: number, value: string) => {
    setStages(s => s.map((st, i) => {
      if (i !== stageIdx) return st
      const moves = st.movements.map((m, j) => j === moveIdx ? { ...m, notes: value } : m)
      return { ...st, movements: moves }
    }))
  }

  const updateMovementField = (stageIdx: number, moveIdx: number, field: 'intrusion_mm' | 'extrusion_mm', value: string) => {
    const num = parseFloat(value) || 0
    setStages(s => s.map((st, i) => {
      if (i !== stageIdx) return st
      const moves = st.movements.map((m, j) => j === moveIdx ? { ...m, [field]: num } : m)
      return { ...st, movements: moves }
    }))
  }

  const save = async () => {
    setSaving(true)
    setStatus('Saving…')
    try {
      const res = await fetch(`http://localhost:5000/api/plan/${planId}/edit`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') ?? ''}`,
        },
        body: JSON.stringify({ stages }),
      })
      const data = await res.json()
      setFlags(data.flags ?? [])
      setStatus('Plan saved successfully.')
      onSave?.(stages)
    } catch {
      setStatus('Failed to save. Check backend connection.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ color: '#f8fcff' }}>Edit Treatment Stages</h3>
        <button onClick={save} disabled={saving} style={{ padding: '0.6rem 1.2rem' }}>
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {status && <div className="status-chip" style={{ marginBottom: '1rem' }}>{status}</div>}

      {flags.length > 0 && (
        <div className="plan-flags">
          <p style={{ fontWeight: 700, color: '#ffb347', marginBottom: '0.5rem' }}>⚠ Safety Flags</p>
          {flags.map((f, i) => <p key={i} style={{ color: '#ffb347', fontSize: '0.88rem' }}>• {f}</p>)}
        </div>
      )}

      {stages.map((stage, si) => (
        <div key={stage.stage} className="stage-editor-card">
          <button
            className="stage-editor-header"
            onClick={() => setExpanded(expanded === si ? null : si)}
          >
            <span>
              <strong>Stage {stage.stage}</strong>
              {stage.aligner && <span style={{ color: '#a9c4e1', marginLeft: '0.5rem' }}>{stage.aligner}</span>}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span className="status-chip" style={{ fontSize: '0.75rem' }}>
                {stage.active_teeth.length} active teeth
              </span>
              <span style={{ color: '#7fd2ff' }}>{expanded === si ? '▲' : '▼'}</span>
            </span>
          </button>

          {expanded === si && (
            <div className="stage-editor-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', color: '#a9c4e1', display: 'block', marginBottom: '0.25rem' }}>
                    Stage Focus
                  </label>
                  <input
                    type="text"
                    value={stage.focus ?? ''}
                    onChange={e => updateFocus(si, e.target.value)}
                    placeholder="e.g. Align upper incisors"
                    style={{ margin: 0 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: '#a9c4e1', display: 'block', marginBottom: '0.25rem' }}>
                    Treatment Type
                  </label>
                  <select
                    value={stage.treatment_type}
                    onChange={e => updateTreatmentType(si, e.target.value)}
                    style={{ margin: 0 }}
                  >
                    <option value="aligners">Aligners</option>
                    <option value="braces">Braces</option>
                  </select>
                </div>
              </div>

              <p style={{ fontSize: '0.82rem', color: '#a9c4e1', marginBottom: '0.5rem', fontWeight: 600 }}>
                Active Teeth Movements
              </p>
              <div className="movements-grid">
                {stage.movements
                  .filter(m => stage.active_teeth.includes(m.tooth))
                  .map((move, mi) => {
                    const realIdx = stage.movements.indexOf(move)
                    return (
                      <div key={mi} className="movement-edit-card">
                        <p style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.4rem' }}>
                          Tooth {move.tooth}
                        </p>
                        <p style={{ fontSize: '0.78rem', color: '#a9c4e1', marginBottom: '0.4rem' }}>
                          T: [{move.translation_mm.map(v => v.toFixed(2)).join(', ')}] mm
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
                          <div>
                            <label style={{ fontSize: '0.72rem', color: '#7fd2ff' }}>Intrusion (mm)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={move.intrusion_mm}
                              onChange={e => updateMovementField(si, realIdx, 'intrusion_mm', e.target.value)}
                              style={{ margin: 0, padding: '0.4rem', fontSize: '0.8rem' }}
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: '0.72rem', color: '#7fd2ff' }}>Extrusion (mm)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={move.extrusion_mm}
                              onChange={e => updateMovementField(si, realIdx, 'extrusion_mm', e.target.value)}
                              style={{ margin: 0, padding: '0.4rem', fontSize: '0.8rem' }}
                            />
                          </div>
                        </div>
                        <input
                          type="text"
                          placeholder="Clinical notes…"
                          value={move.notes}
                          onChange={e => updateMovementNotes(si, realIdx, e.target.value)}
                          style={{ margin: '0.4rem 0 0', padding: '0.4rem', fontSize: '0.8rem' }}
                        />
                      </div>
                    )
                  })}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
