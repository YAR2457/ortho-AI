'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function Signup() {
  const [accountType, setAccountType] = useState('')
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    qualifications: '',
    license_number: '',
    clinic_name: '',
    address: '',
    contact_email: '',
    contact_phone: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('http://localhost:5000/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_type: accountType, ...formData }),
      })
      const data = await res.json()

      if (res.ok) {
        localStorage.setItem('token', data.access_token)
        const email = encodeURIComponent(formData.email)
        const code = encodeURIComponent(data.verification_code ?? '')
        router.push(`/verify-email?email=${email}&code=${code}`)
      } else {
        setError(data.message || 'Signup failed')
      }
    } catch {
      setError('Connection error. Ensure the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-form" style={{ maxWidth: 480 }}>
        <h1 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Create Account</h1>

        <form onSubmit={handleSubmit}>
          <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Account Type</label>
          <select value={accountType} onChange={e => setAccountType(e.target.value)} required>
            <option value="">Select account type</option>
            <option value="orthodontist">Orthodontist</option>
            <option value="clinic">Clinic</option>
          </select>

          <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Email</label>
          <input
            type="email"
            name="email"
            placeholder="you@example.com"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Minimum 8 characters"
            value={formData.password}
            onChange={handleChange}
            required
          />

          {accountType === 'orthodontist' && (
            <>
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Full Name</label>
              <input type="text" name="name" placeholder="Dr. Jane Smith" value={formData.name} onChange={handleChange} required />
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Qualifications</label>
              <textarea name="qualifications" placeholder="BDS, MOrth RCSEd…" value={formData.qualifications} onChange={handleChange} required />
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>License Number</label>
              <input type="text" name="license_number" placeholder="License number" value={formData.license_number} onChange={handleChange} required />
            </>
          )}

          {accountType === 'clinic' && (
            <>
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Clinic Name</label>
              <input type="text" name="clinic_name" placeholder="Smile Orthodontics" value={formData.clinic_name} onChange={handleChange} required />
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Address</label>
              <textarea name="address" placeholder="123 Main St, City" value={formData.address} onChange={handleChange} required />
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Contact Email</label>
              <input type="email" name="contact_email" placeholder="clinic@example.com" value={formData.contact_email} onChange={handleChange} required />
              <label style={{ fontSize: '0.85rem', color: '#a9c4e1' }}>Contact Phone</label>
              <input type="tel" name="contact_phone" placeholder="+1 555 000 0000" value={formData.contact_phone} onChange={handleChange} required />
            </>
          )}

          {error && <p className="error">{error}</p>}

          <button type="submit" className="button primary" disabled={loading} style={{ width: '100%', marginTop: '0.5rem' }}>
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1rem' }}>
          Already have an account? <a href="/login" style={{ color: '#7fd2ff' }}>Login</a>
        </p>
      </div>
    </main>
  )
}
