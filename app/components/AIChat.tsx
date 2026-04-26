'use client'

import { useState, useRef, useEffect } from 'react'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface AIChatProps {
  context?: {
    patientId?: string
    planId?: string
    page?: string
  }
}

export default function AIChat({ context }: AIChatProps) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content:
        "Hello! I am your AlingAI clinical assistant. I can help with treatment planning, case analysis, and clinical decisions. How can I help you today?",
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = async () => {
    if (!input.trim() || loading) return

    const userMsg: Message = { role: 'user', content: input.trim() }
    const next = [...messages, userMsg]
    setMessages(next)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') ?? ''}`,
        },
        body: JSON.stringify({ messages: next, context }),
      })
      const data = await res.json()
      setMessages([...next, { role: 'assistant', content: data.response }])
    } catch {
      setMessages([
        ...next,
        { role: 'assistant', content: 'Connection error. Please check the backend server.' },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        className="chat-toggle"
        onClick={() => setOpen(o => !o)}
        aria-label="Toggle AI Assistant"
        title="AlingAI Assistant"
      >
        {open ? '✕' : '💬'}
      </button>

      <div className={`chat-panel ${open ? 'chat-panel--open' : ''}`}>
        <div className="chat-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span className="brand-mark" style={{ width: 32, height: 32, fontSize: '1rem', flexShrink: 0 }}>
              A
            </span>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.92rem', lineHeight: 1.2 }}>AlingAI Assistant</p>
              <p style={{ color: '#a9c4e1', fontSize: '0.75rem' }}>Clinical AI Support</p>
            </div>
          </div>
          {context?.patientId && (
            <span className="status-chip" style={{ fontSize: '0.72rem' }}>
              Patient: {context.patientId}
            </span>
          )}
        </div>

        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`chat-message chat-message--${msg.role}`}>
              <div className="message-bubble">{msg.content}</div>
            </div>
          ))}
          {loading && (
            <div className="chat-message chat-message--assistant">
              <div className="message-bubble typing-indicator">
                <span /><span /><span />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="chat-input-row">
          <input
            type="text"
            placeholder="Ask about treatment planning…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            style={{ margin: 0, borderRadius: '10px', padding: '0.65rem 0.9rem', fontSize: '0.9rem' }}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            style={{ borderRadius: '10px', padding: '0.65rem 1rem', minWidth: 'auto', flexShrink: 0 }}
          >
            ➤
          </button>
        </div>
      </div>
    </>
  )
}
