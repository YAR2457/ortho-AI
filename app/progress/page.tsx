'use client'

import { useState } from 'react'

export default function Progress() {
  const [patientId, setPatientId] = useState('')
  const [progress, setProgress] = useState<{ current_stage: number; total_stages: number; completed: boolean } | null>(null)
  const [status, setStatus] = useState('')

  const fetchProgress = () => {
    if (!patientId) {
      setStatus('Enter a patient ID to track progress.')
      return
    }

    setStatus('Fetching progress...')
    fetch(`http://localhost:5000/api/progress/${patientId}`)
      .then(res => res.json())
      .then(data => {
        setProgress(data)
        setStatus('Progress loaded.')
      })
  }

  return (
    <main className="page-shell">
      <section className="card">
        <h1>Track Treatment Progress</h1>
        <p>Monitor which aligner stage the patient is currently on and whether the treatment is complete.</p>
        <input type="text" placeholder="Patient ID" value={patientId} onChange={e => setPatientId(e.target.value)} />
        <button onClick={fetchProgress}>Get Progress</button>
        <div className="status-chip">{status}</div>
        {progress && (
          <div>
            <p>Current stage: {progress.current_stage} / {progress.total_stages}</p>
            <p>Status: {progress.completed ? 'Completed' : 'In progress'}</p>
          </div>
        )}
      </section>
    </main>
  )
}