import type { Metadata } from 'next'
import './globals.css'
import AIChat from './components/AIChat'

export const metadata: Metadata = {
  title: 'AlingAI',
  description: 'AlingAI – AI-driven orthodontic treatment planning with professional approval',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="site-shell">
          <header className="site-header">
            <div className="brand">
              <span className="brand-mark">A</span>
              <div>
                <p className="brand-name">AlingAI</p>
                <p className="brand-tag">Smart aligner treatment planning</p>
              </div>
            </div>
            <nav className="site-nav">
              <a href="/">Home</a>
              <a href="/upload">Upload</a>
              <a href="/diagnosis">Diagnosis</a>
              <a href="/viewer">Viewer</a>
              <a href="/plans">Plans</a>
              <a href="/report">Reports</a>
              <a href="/progress">Progress</a>
              <a href="/login">Login</a>
              <a href="/signup">Sign Up</a>
            </nav>
          </header>
          {children}
        </div>
        <AIChat />
      </body>
    </html>
  )
}
