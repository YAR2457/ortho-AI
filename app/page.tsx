import Link from 'next/link'

export default function Home() {
  return (
    <main>
      <section className="hero-shell">
        <div className="hero-copy">
          <div className="hero-badge">AI-Powered Orthodontics</div>
          <h1>AlingAI</h1>
          <p>
            The intelligent treatment planning platform that assists orthodontists with AI-generated plans,
            real-time clinical guidance, and full manual control.
          </p>
          <div className="hero-actions">
            <Link href="/signup" className="button primary">Get Started Free</Link>
            <Link href="/upload" className="button secondary">Upload a Case</Link>
          </div>
        </div>
      </section>

      <section className="features-grid">
        <div className="hero-card">
          <div className="feature-icon">✨</div>
          <h2>AI Treatment Planning</h2>
          <p>
            Claude AI generates comprehensive staged treatment plans from patient scans, images, and clinical notes
            — in seconds.
          </p>
        </div>
        <div className="hero-card">
          <div className="feature-icon">💬</div>
          <h2>Conversational Assistant</h2>
          <p>
            Ask clinical questions, request plan explanations, and get real-time guidance from the embedded
            AI assistant on every page.
          </p>
        </div>
        <div className="hero-card">
          <div className="feature-icon">✏️</div>
          <h2>Full Editing Control</h2>
          <p>
            Edit every stage, movement, and parameter. Request AI suggestions for improvements while keeping
            final decisions in your hands.
          </p>
        </div>
        <div className="hero-card">
          <div className="feature-icon">🦷</div>
          <h2>3D Visualization</h2>
          <p>
            Interactive Three.js dental arch visualization with stage-by-stage movement simulation and
            STL/OBJ export.
          </p>
        </div>
        <div className="hero-card">
          <div className="feature-icon">📋</div>
          <h2>Clinical Reports</h2>
          <p>
            Export detailed PDF reports with AI narratives, safety flags, treatment summaries, and
            stage-by-stage breakdowns.
          </p>
        </div>
        <div className="hero-card">
          <div className="feature-icon">🔒</div>
          <h2>Secure & Verified</h2>
          <p>
            Email verification, JWT authentication, and persistent encrypted data storage protect
            every patient record.
          </p>
        </div>
      </section>

      <section className="workflow-section">
        <h2 style={{ textAlign: 'center', marginBottom: '2rem', fontSize: '1.6rem' }}>
          Clinical Workflow
        </h2>
        <div className="workflow-steps">
          {[
            { n: '01', label: 'Upload', desc: 'Patient photos, scans, X-rays + clinical notes' },
            { n: '02', label: 'Analyze', desc: 'AI detects teeth positions, crowding, and anomalies' },
            { n: '03', label: 'Generate', desc: 'Claude creates a complete staged treatment plan' },
            { n: '04', label: 'Edit', desc: 'Modify any stage, movement, or parameter' },
            { n: '05', label: 'Approve', desc: 'Review, approve, and export the final plan' },
          ].map(step => (
            <div key={step.n} className="workflow-step">
              <span className="workflow-num">{step.n}</span>
              <strong>{step.label}</strong>
              <p>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
