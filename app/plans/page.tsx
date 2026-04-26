'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface Plan {
  id: string
  patient_id: string
  plan: { stages: { stage: number }[] }
  approved: boolean
  ai_generated?: boolean
  flags: string[]
}

export default function Plans() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('http://localhost:5000/api/plans')
      .then(res => res.json())
      .then(data => { setPlans(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  return (
    <main className="page-shell">
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h1 style={{ marginBottom: '0.25rem' }}>Treatment Plans</h1>
            <p style={{ color: '#a9c4e1' }}>
              {plans.length} plan{plans.length !== 1 ? 's' : ''} — review and approve AI-generated treatment strategies.
            </p>
          </div>
          <a href="/upload" className="button primary" style={{ flexShrink: 0 }}>+ New Case</a>
        </div>

        {loading && <p style={{ color: '#a9c4e1' }}>Loading plans…</p>}

        {!loading && plans.length === 0 && (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#4a6a8a' }}>
            <p style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🦷</p>
            <p>No treatment plans yet. Upload a patient case to get started.</p>
            <a href="/upload" className="button primary" style={{ marginTop: '1rem', display: 'inline-flex' }}>
              Upload a Case
            </a>
          </div>
        )}

        <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {plans.map(plan => (
            <li key={plan.id} style={{ margin: 0 }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '1rem 1.25rem',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: '16px',
                border: '1px solid rgba(255,255,255,0.07)',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
                    <strong style={{ fontSize: '1rem' }}>{plan.patient_id}</strong>
                    {plan.ai_generated && (
                      <span className="status-chip" style={{ background: 'rgba(120,90,255,0.15)', color: '#b39dff', fontSize: '0.72rem' }}>
                        ✨ AI
                      </span>
                    )}
                    <span className="status-chip" style={{
                      fontSize: '0.72rem',
                      background: plan.approved ? 'rgba(89,198,255,0.12)' : 'rgba(255,255,255,0.05)',
                      color: plan.approved ? '#59c6ff' : '#7a9ab8',
                    }}>
                      {plan.approved ? '✓ Approved' : 'Pending'}
                    </span>
                    {plan.flags?.length > 0 && (
                      <span className="status-chip" style={{ background: 'rgba(255,179,71,0.12)', color: '#ffb347', fontSize: '0.72rem' }}>
                        ⚠ {plan.flags.length} flag{plan.flags.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.82rem', color: '#a9c4e1' }}>
                    {plan.plan.stages.length} stages · ID: {plan.id}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link href={`/plans/${encodeURIComponent(plan.id)}`} className="button secondary">
                    View Plan
                  </Link>
                  <a
                    href={`http://localhost:5000/api/export-pdf/${encodeURIComponent(plan.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="button secondary"
                    style={{ fontSize: '0.85rem' }}
                  >
                    PDF
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
