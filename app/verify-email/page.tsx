'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

function VerifyEmailContent() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('')
  const [success, setSuccess] = useState(false)
  const router = useRouter()
  const params = useSearchParams()

  useEffect(() => {
    const e = params.get('email')
    const c = params.get('code')
    if (e) setEmail(decodeURIComponent(e))
    if (c) setCode(c)
  }, [params])

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('Verifying…')

    try {
      const res = await fetch('http://localhost:5000/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      })
      const data = await res.json()

      if (res.ok) {
        setSuccess(true)
        setStatus('Email verified! Redirecting…')
        setTimeout(() => router.push('/'), 1800)
      } else {
        setStatus(data.message || 'Verification failed. Check your code and try again.')
      }
    } catch {
      setStatus('Connection error. Ensure the backend is running.')
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-form">
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <span className="brand-mark" style={{ width: 56, height: 56, fontSize: '1.5rem', margin: '0 auto 1rem', display: 'grid' }}>
            A
          </span>
          <h1>Verify your email</h1>
          <p style={{ color: '#a9c4e1', marginTop: '0.5rem', lineHeight: 1.6 }}>
            {success
              ? 'Your email has been verified!'
              : 'Enter the 6-digit code from your email (shown at signup for demo).'}
          </p>
        </div>

        {!success && (
          <form onSubmit={verify}>
            <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Email address</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
            <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Verification code</label>
            <input
              type="text"
              placeholder="6-digit code"
              value={code}
              onChange={e => setCode(e.target.value)}
              maxLength={6}
              style={{ letterSpacing: '0.3em', fontSize: '1.4rem', textAlign: 'center' }}
              required
            />
            {status && (
              <p className={status.includes('error') || status.includes('failed') || status.includes('Invalid') ? 'error' : 'status-chip'} style={{ marginBottom: '1rem' }}>
                {status}
              </p>
            )}
            <button type="submit" className="button primary" style={{ width: '100%' }}>
              Verify Email
            </button>
          </form>
        )}

        {success && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✓</div>
            <p style={{ color: '#59c6ff' }}>{status}</p>
          </div>
        )}

        <p style={{ marginTop: '1rem' }}>
          <a href="/" style={{ color: '#7fd2ff' }}>Back to home</a>
        </p>
      </div>
    </main>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="auth-shell"><div className="auth-form"><p>Loading…</p></div></main>}>
      <VerifyEmailContent />
    </Suspense>
  )
}
