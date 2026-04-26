'use client'

import { useState } from 'react'

interface Analysis {
  teeth_positions: Array<{ tooth: number; x: number; y: number }>
  predicted_movements: Array<{ stage: number }>
  alignment_summary: Record<string, string>
  anomalies: string[]
  ai_interpretation?: string
}

interface PlanResult {
  plan_id: string
  ai_narrative?: string
  clinical_notes?: string[]
  plan: { stages: Array<{ stage: number; aligner: string; active_teeth: (string | number)[] }> }
  flags: string[]
  suggestions: string[]
}

export default function Upload() {
  const [patientId, setPatientId] = useState('')
  const [patientName, setPatientName] = useState('')
  const [patientAge, setPatientAge] = useState('')
  const [patientNotes, setPatientNotes] = useState('')
  const [files, setFiles] = useState<FileList | null>(null)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [plan, setPlan] = useState<PlanResult | null>(null)
  const [status, setStatus] = useState('')
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [useAI, setUseAI] = useState(true)

  const uploadPatient = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId || !files?.length) {
      setStatus('Provide a patient ID and at least one file.')
      return
    }
    setStatus('Uploading patient data…')
    const fd = new FormData()
    fd.append('patient_id', patientId)
    fd.append('patient_name', patientName)
    fd.append('patient_age', patientAge)
    fd.append('patient_notes', patientNotes)
    for (let i = 0; i < files.length; i++) fd.append('files', files[i])

    try {
      const res = await fetch('http://localhost:5000/api/upload', { method: 'POST', body: fd })
      if (res.ok) {
        setStatus(`Patient ${patientId} uploaded. Run analysis next.`)
        setStep(2)
      } else {
        const d = await res.json()
        setStatus(d.error || 'Upload failed.')
      }
    } catch {
      setStatus('Connection error. Ensure the backend is running.')
    }
  }

  const runAnalysis = async () => {
    if (!patientId) { setStatus('Enter a patient ID first.'); return }
    setStatus('Running AI analysis…')
    try {
      const res = await fetch(`http://localhost:5000/api/analyze/${patientId}`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setAnalysis(data)
        setStatus('Analysis complete. Generate a treatment plan next.')
        setStep(3)
      } else {
        setStatus(data.error || 'Analysis failed.')
      }
    } catch {
      setStatus('Connection error.')
    }
  }

  const generatePlan = async () => {
    if (!patientId) { setStatus('Enter a patient ID first.'); return }
    setStatus(useAI ? 'Generating AI treatment plan…' : 'Generating treatment plan…')

    const endpoint = useAI
      ? `http://localhost:5000/api/ai-generate-plan/${patientId}`
      : `http://localhost:5000/api/generate_plan/${patientId}`

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: patientNotes }),
      })
      const data = await res.json()
      if (res.ok) {
        setPlan(data)
        setStatus('Plan generated. Review it in the Plans section.')
      } else {
        setStatus(data.error || 'Plan generation failed.')
      }
    } catch {
      setStatus('Connection error.')
    }
  }

  const stepDone = (n: number) => step > n

  return (
    <main className="page-shell">
      {/* Step 1: Upload */}
      <section className="card">
        <div className="step-header">
          <span className={`step-badge ${stepDone(1) ? 'step-badge--done' : 'step-badge--active'}`}>
            {stepDone(1) ? '✓' : '1'}
          </span>
          <h2>Patient Data Upload</h2>
        </div>
        <p style={{ color: '#a9c4e1', marginBottom: '1.25rem' }}>
          Upload intraoral photos, radiographs, or 3D scans along with patient details.
        </p>

        <form onSubmit={uploadPatient}>
          <div className="form-grid">
            <div>
              <label className="field-label">Patient ID *</label>
              <input type="text" placeholder="e.g. PT-2024-001" value={patientId} onChange={e => setPatientId(e.target.value)} required />
            </div>
            <div>
              <label className="field-label">Patient Name</label>
              <input type="text" placeholder="Full name" value={patientName} onChange={e => setPatientName(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Age</label>
              <input type="number" placeholder="Age" value={patientAge} onChange={e => setPatientAge(e.target.value)} min={5} max={100} />
            </div>
          </div>

          <label className="field-label">Patient Files (photos, scans, X-rays) *</label>
          <div className="file-drop-zone">
            <input
              type="file"
              multiple
              accept="image/*,.stl,.obj,.dcm"
              onChange={e => setFiles(e.target.files)}
              style={{ margin: 0, background: 'transparent', border: 'none', padding: 0 }}
              required
            />
            {files && files.length > 0 && (
              <p style={{ color: '#7fd2ff', marginTop: '0.5rem', fontSize: '0.88rem' }}>
                {files.length} file{files.length > 1 ? 's' : ''} selected
              </p>
            )}
          </div>

          <label className="field-label">Clinical Notes</label>
          <textarea
            placeholder="Enter diagnosis notes, treatment goals, constraints, or patient concerns…"
            value={patientNotes}
            onChange={e => setPatientNotes(e.target.value)}
            rows={3}
          />

          <button type="submit" style={{ marginTop: '0.25rem' }}>Upload Patient Data</button>
        </form>
      </section>

      {/* Step 2: Analysis */}
      <section className="card">
        <div className="step-header">
          <span className={`step-badge ${stepDone(2) ? 'step-badge--done' : step === 2 ? 'step-badge--active' : 'step-badge--pending'}`}>
            {stepDone(2) ? '✓' : '2'}
          </span>
          <h2>AI Analysis</h2>
        </div>
        <p style={{ color: '#a9c4e1', marginBottom: '1.25rem' }}>
          Run automated analysis on uploaded images to detect teeth positions, crowding, and anomalies.
        </p>

        <button onClick={runAnalysis} disabled={step < 2}>Run Analysis</button>

        {analysis && (
          <div className="analysis-summary">
            <div className="summary-grid">
              <div className="summary-item">
                <span className="summary-label">Teeth detected</span>
                <span className="summary-value">{analysis.teeth_positions.length}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Predicted stages</span>
                <span className="summary-value">{analysis.predicted_movements.length}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Crowding</span>
                <span className="summary-value">{analysis.alignment_summary.crowding}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Overbite</span>
                <span className="summary-value">{analysis.alignment_summary.overbite}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Overjet</span>
                <span className="summary-value">{analysis.alignment_summary.overjet}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Arch form</span>
                <span className="summary-value">{analysis.alignment_summary.arch_form}</span>
              </div>
            </div>
            {analysis.anomalies.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Detected anomalies</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {analysis.anomalies.map((a, i) => (
                    <span key={i} className="status-chip" style={{ background: 'rgba(255,179,71,0.12)', color: '#ffb347' }}>{a}</span>
                  ))}
                </div>
              </div>
            )}
            {analysis.ai_interpretation && (
              <div className="ai-narrative">
                <p style={{ fontWeight: 600, color: '#7fd2ff', marginBottom: '0.4rem' }}>AI Clinical Interpretation</p>
                <p style={{ lineHeight: 1.65 }}>{analysis.ai_interpretation}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Step 3: Plan generation */}
      <section className="card">
        <div className="step-header">
          <span className={`step-badge ${plan ? 'step-badge--done' : step === 3 ? 'step-badge--active' : 'step-badge--pending'}`}>
            {plan ? '✓' : '3'}
          </span>
          <h2>Treatment Plan Generation</h2>
        </div>
        <p style={{ color: '#a9c4e1', marginBottom: '1.25rem' }}>
          Generate a staged orthodontic treatment plan based on the analysis.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <input
            type="checkbox"
            id="useAI"
            checked={useAI}
            onChange={e => setUseAI(e.target.checked)}
            style={{ width: 'auto', margin: 0 }}
          />
          <label htmlFor="useAI" style={{ color: '#cfe4ff', cursor: 'pointer', fontSize: '0.95rem' }}>
            Use AI-powered generation (Claude)
          </label>
        </div>

        <button onClick={generatePlan} disabled={step < 3}>
          {useAI ? '✨ Generate AI Treatment Plan' : 'Generate Treatment Plan'}
        </button>

        {plan && (
          <div className="plan-result">
            <p style={{ fontWeight: 700, color: '#59c6ff', marginBottom: '0.75rem' }}>
              Plan generated — {plan.plan.stages.length} stages
            </p>
            {plan.ai_narrative && (
              <div className="ai-narrative">
                <p style={{ fontWeight: 600, color: '#7fd2ff', marginBottom: '0.4rem' }}>AI Treatment Narrative</p>
                <p style={{ lineHeight: 1.65 }}>{plan.ai_narrative}</p>
              </div>
            )}
            {plan.clinical_notes && plan.clinical_notes.length > 0 && (
              <div style={{ marginTop: '0.75rem' }}>
                <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Clinical Notes</p>
                <ul style={{ listStyle: 'disc', paddingLeft: '1.25rem' }}>
                  {plan.clinical_notes.map((n, i) => <li key={i} style={{ color: '#c9d9f2', lineHeight: 1.6 }}>{n}</li>)}
                </ul>
              </div>
            )}
            {plan.flags.length > 0 && (
              <div style={{ marginTop: '0.75rem' }}>
                <p style={{ fontWeight: 600, color: '#ffb347' }}>Safety Flags</p>
                {plan.flags.map((f, i) => <p key={i} style={{ color: '#ffb347', fontSize: '0.88rem' }}>• {f}</p>)}
              </div>
            )}
            <div className="hero-actions" style={{ marginTop: '1.25rem' }}>
              <a className="button primary" href={`/plans/${encodeURIComponent(plan.plan_id)}`}>Review Plan</a>
              <a className="button secondary" href="/diagnosis">Run Diagnosis</a>
              <a className="button secondary" href="/viewer">3D Viewer</a>
            </div>
          </div>
        )}
      </section>

      {status && (
        <div className="status-chip" style={{ marginBottom: '1.5rem', display: 'block', textAlign: 'center' }}>
          {status}
        </div>
      )}
    </main>
  )
}
