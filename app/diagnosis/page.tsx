'use client'

import { useState } from 'react'

interface DiagnosisResult {
  patient_id: string
  teeth_count: number
  crowding: string
  overbite: string
  overjet: string
  crossbite: string
  arch_form: string
  anomalies: string[]
  recommended_option: 'braces' | 'aligners'
  reasoning: string
  duration_estimate: string
  cost_range: string
}

export default function DiagnosisPage() {
  const [patientId, setPatientId] = useState('')
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null)
  const [status, setStatus] = useState('')

  const fetchDiagnosis = async () => {
    if (!patientId) {
      setStatus('Enter a patient ID to get a diagnosis.')
      return
    }
    setStatus('Analyzing diagnosis...')
    const res = await fetch(`http://localhost:5000/api/diagnosis/${patientId}`)
    const data = await res.json()

    if (!res.ok) {
      setDiagnosis(null)
      setStatus(data.error || 'Failed to load diagnosis. Make sure analysis has been completed.')
      return
    }

    setDiagnosis({
      ...data,
      anomalies: Array.isArray(data.anomalies) ? data.anomalies : [],
    })
    setStatus('Diagnosis loaded.')
  }

  return (
    <main className="page-shell">
      <section className="card">
        <h1>Orthodontic Diagnosis</h1>
        <p>Get a detailed diagnosis and treatment recommendation based on patient dentition and occlusion.</p>
        <input type="text" placeholder="Patient ID" value={patientId} onChange={e => setPatientId(e.target.value)} />
        <button onClick={fetchDiagnosis}>Get Diagnosis</button>
        <div className="status-chip">{status}</div>
      </section>

      {diagnosis && (
        <section className="card">
          <h2>Diagnosis Summary</h2>
          <p><strong>Teeth count:</strong> {diagnosis.teeth_count}</p>
          <p><strong>Alignment:</strong> {diagnosis.crowding}</p>
          <p><strong>Overbite:</strong> {diagnosis.overbite}</p>
          <p><strong>Overjet:</strong> {diagnosis.overjet}</p>
          <p><strong>Crossbite:</strong> {diagnosis.crossbite}</p>
          <p><strong>Arch form:</strong> {diagnosis.arch_form}</p>
          <p><strong>Anomalies:</strong> {diagnosis.anomalies.join(', ')}</p>
          <h3>Recommended treatment: {diagnosis.recommended_option === 'braces' ? 'Fixed Braces' : 'Clear Aligners'}</h3>
          <p>{diagnosis.reasoning}</p>
          <p><strong>Estimated duration:</strong> {diagnosis.duration_estimate}</p>
          <p><strong>Cost range:</strong> {diagnosis.cost_range}</p>
        </section>
      )}
    </main>
  )
}