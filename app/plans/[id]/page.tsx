'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import PlanEditor from '../../components/PlanEditor'

interface Stage {
  stage: number
  treatment_type: string
  aligner?: string
  focus?: string
  active_teeth: (string | number)[]
  movements: Array<{
    tooth: string | number
    translation_mm: number[]
    rotation_deg: number[]
    intrusion_mm: number
    extrusion_mm: number
    notes: string
  }>
}

interface Plan {
  id: string
  patient_id: string
  plan: { stages: Stage[] }
  approved: boolean
  ai_generated?: boolean
  ai_narrative?: string
  clinical_notes?: string[]
  flags: string[]
  suggestions: string[]
}

export default function PlanDetail() {
  const params = useParams()
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id
  const [plan, setPlan] = useState<Plan | null>(null)
  const [status, setStatus] = useState('')
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'stages' | 'edit'>('overview')

  useEffect(() => {
    if (!id) return
    fetch(`http://localhost:5000/api/plan/${encodeURIComponent(id)}`)
      .then(r => r.json())
      .then(setPlan)
  }, [id])

  const approve = async () => {
    if (!plan) return
    setStatus('Approving plan…')
    await fetch(`http://localhost:5000/api/approve/${encodeURIComponent(plan.id)}`, { method: 'POST' })
    setStatus('Plan approved successfully.')
    setPlan({ ...plan, approved: true })
  }

  const loadAiSuggestions = async () => {
    if (!plan) return
    setLoadingSuggestions(true)
    try {
      const res = await fetch(`http://localhost:5000/api/plan/${encodeURIComponent(plan.id)}/suggest`)
      const data = await res.json()
      setAiSuggestions(data.suggestions ?? [])
    } catch {
      setAiSuggestions(['Could not load suggestions. Check backend connection.'])
    } finally {
      setLoadingSuggestions(false)
    }
  }

  const exportPdf = () => {
    if (!plan) return
    window.open(`http://localhost:5000/api/export-pdf/${encodeURIComponent(plan.id)}`, '_blank')
  }

  if (!plan) {
    return (
      <main className="page-shell">
        <section className="card">
          <p style={{ color: '#a9c4e1' }}>Loading plan…</p>
        </section>
      </main>
    )
  }

  return (
    <main className="page-shell">
      {/* Header */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ marginBottom: '0.4rem' }}>Treatment Plan</h1>
            <p style={{ color: '#a9c4e1' }}>Patient: <strong style={{ color: '#f8fcff' }}>{plan.patient_id}</strong></p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="status-chip" style={{
              background: plan.approved ? 'rgba(89,198,255,0.12)' : 'rgba(255,255,255,0.06)',
              color: plan.approved ? '#59c6ff' : '#a9c4e1',
            }}>
              {plan.approved ? '✓ Approved' : 'Pending Approval'}
            </span>
            {plan.ai_generated && (
              <span className="status-chip" style={{ background: 'rgba(120,90,255,0.15)', color: '#b39dff' }}>
                ✨ AI Generated
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
          <button onClick={approve} disabled={plan.approved} style={{ opacity: plan.approved ? 0.5 : 1 }}>
            Approve Plan
          </button>
          <button onClick={exportPdf} style={{ background: 'rgba(255,255,255,0.08)', color: '#e8f3ff', border: '1px solid rgba(255,255,255,0.12)' }}>
            Export PDF
          </button>
          <button
            onClick={loadAiSuggestions}
            disabled={loadingSuggestions}
            style={{ background: 'linear-gradient(135deg, #7854f7, #5e35b1)', color: '#fff' }}
          >
            {loadingSuggestions ? 'Loading…' : '✨ AI Suggestions'}
          </button>
        </div>
        {status && <div className="status-chip" style={{ marginTop: '0.75rem' }}>{status}</div>}
      </section>

      {/* AI Suggestions panel */}
      {aiSuggestions.length > 0 && (
        <section className="card" style={{ borderColor: 'rgba(120,90,255,0.25)' }}>
          <h2 style={{ color: '#b39dff', marginBottom: '0.75rem' }}>✨ AI Clinical Suggestions</h2>
          <ul style={{ listStyle: 'disc', paddingLeft: '1.25rem' }}>
            {aiSuggestions.map((s, i) => (
              <li key={i} style={{ color: '#c9d9f2', lineHeight: 1.7, marginBottom: '0.4rem' }}>{s}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Tabs */}
      <section className="card">
        <div className="tab-row">
          {(['overview', 'stages', 'edit'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={activeTab === tab ? 'tab-btn tab-btn--active' : 'tab-btn'}
            >
              {tab === 'overview' ? 'Overview' : tab === 'stages' ? 'Stage Detail' : 'Edit Plan'}
            </button>
          ))}
        </div>

        {/* Overview tab */}
        {activeTab === 'overview' && (
          <div>
            <div className="summary-grid" style={{ marginBottom: '1.25rem' }}>
              <div className="summary-item">
                <span className="summary-label">Total stages</span>
                <span className="summary-value">{plan.plan.stages.length}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Safety flags</span>
                <span className="summary-value" style={{ color: plan.flags.length > 0 ? '#ffb347' : '#59c6ff' }}>
                  {plan.flags.length}
                </span>
              </div>
            </div>

            {plan.ai_narrative && (
              <div className="ai-narrative">
                <p style={{ fontWeight: 600, color: '#7fd2ff', marginBottom: '0.4rem' }}>AI Treatment Narrative</p>
                <p style={{ lineHeight: 1.7 }}>{plan.ai_narrative}</p>
              </div>
            )}

            {plan.clinical_notes && plan.clinical_notes.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Clinical Notes</p>
                <ul style={{ listStyle: 'disc', paddingLeft: '1.25rem' }}>
                  {plan.clinical_notes.map((n, i) => (
                    <li key={i} style={{ color: '#c9d9f2', lineHeight: 1.65, marginBottom: '0.3rem' }}>{n}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.flags.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <p style={{ fontWeight: 600, color: '#ffb347', marginBottom: '0.5rem' }}>Safety Flags</p>
                {plan.flags.map((f, i) => (
                  <p key={i} style={{ color: '#ffb347', fontSize: '0.88rem', marginBottom: '0.25rem' }}>• {f}</p>
                ))}
              </div>
            )}

            {plan.suggestions.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Suggestions</p>
                {plan.suggestions.map((s, i) => (
                  <p key={i} style={{ color: '#c9d9f2', fontSize: '0.88rem', marginBottom: '0.25rem' }}>• {s}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stage detail tab */}
        {activeTab === 'stages' && (
          <ul style={{ marginTop: '0.75rem' }}>
            {plan.plan.stages.map((stage, i) => (
              <li key={i} style={{ marginBottom: '1.25rem', paddingBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong>{stage.aligner ?? `Stage ${stage.stage}`}</strong>
                  <span className="status-chip" style={{ fontSize: '0.75rem' }}>{stage.treatment_type}</span>
                </div>
                {stage.focus && <p style={{ color: '#a9c4e1', fontSize: '0.9rem', marginBottom: '0.4rem' }}>{stage.focus}</p>}
                <p style={{ fontSize: '0.85rem', color: '#7fd2ff' }}>
                  Active teeth: {stage.active_teeth.join(', ') || 'None'}
                </p>
                <div className="movements-grid" style={{ marginTop: '0.6rem' }}>
                  {stage.movements
                    .filter(m => stage.active_teeth.includes(m.tooth))
                    .map((m, j) => (
                      <div key={j} className="vector-item">
                        <p style={{ fontWeight: 700, fontSize: '0.85rem' }}>Tooth {m.tooth}</p>
                        <p style={{ fontSize: '0.75rem', color: '#a9c4e1' }}>
                          T: [{m.translation_mm.map(v => v.toFixed(2)).join(', ')}]
                        </p>
                        <p style={{ fontSize: '0.75rem', color: '#a9c4e1' }}>
                          Intrusion: {m.intrusion_mm.toFixed(3)} mm
                        </p>
                        {m.notes && <p style={{ fontSize: '0.75rem', color: '#7fd2ff', marginTop: '0.3rem' }}>{m.notes}</p>}
                      </div>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Edit tab */}
        {activeTab === 'edit' && (
          <div style={{ marginTop: '0.75rem' }}>
            <p style={{ color: '#a9c4e1', marginBottom: '1rem', fontSize: '0.9rem' }}>
              Edit stage focus, treatment type, and tooth-level movements. Changes reset approval status.
            </p>
            <PlanEditor
              planId={plan.id}
              stages={plan.plan.stages}
              onSave={updated => setPlan(prev => prev ? { ...prev, plan: { ...prev.plan, stages: updated } } : prev)}
            />
          </div>
        )}
      </section>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <a href="/plans" className="button secondary">← All Plans</a>
        <a href="/viewer" className="button secondary">3D Viewer</a>
        <a href="/report" className="button secondary">Reports</a>
      </div>
    </main>
  )
}
