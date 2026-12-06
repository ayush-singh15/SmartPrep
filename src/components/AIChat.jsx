import { useState, useRef, useEffect } from 'react'
import { useApp } from '../hooks/AppContext'
import { api } from '../services/api'
import { getAIResponse } from '../utils/aiEngine'
import { sound } from '../utils/sound'

const MODES = [
  { id: 'dsa', label: 'DSA Solver', icon: 'code', placeholder: 'Ask any DSA problem (e.g. "Solve LRU Cache in O(1)" or "Explain DP on grids")...' },
  { id: 'debug', label: 'Debug Code', icon: 'bug_report', placeholder: 'Paste your buggy code and error message to pinpoint the exact fix...' },
  { id: 'coach', label: 'Study Coach', icon: 'school', placeholder: 'Ask for a study plan, weak-topic drill, or mock interview question...' },
]

const MODE_PROMPTS = {
  dsa: [
    'Solve LRU Cache in O(1) with step-by-step code',
    'Explain Sliding Window vs Two Pointers with an example',
    'Walk me through Two Sum optimal approach & edge cases',
    'How do I recognize when to use Dynamic Programming?',
  ],
  debug: [
    'Why does my Binary Search loop forever on 2 elements?',
    'Help me fix Time Limit Exceeded on a nested-loop subarray solution',
    'Review my recursion base case for tree traversal',
  ],
  coach: [
    'Build my 45-minute study plan for today',
    'Ask me a Backend / System Design mock interview question',
    'I missed a few days — help me catch up without burnout',
    'Which weak topics should I fix first?',
  ],
}

const LANGUAGES = ['JavaScript', 'Python', 'Java', 'C++', 'C']

// Safe React Markdown + Fenced Code Block renderer (Zero dangerouslySetInnerHTML / Zero XSS)
function renderInline(line, keyPrefix) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key} className="font-semibold text-[var(--on-surface)]">{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={key}
          className="mono text-[12px] px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--primary)]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={key}>{part.slice(1, -1)}</em>
    }
    return <span key={key}>{part}</span>
  })
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)
  function handleCopy() {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-[var(--border)] bg-[#0d1117]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.08] text-[11px] text-slate-300">
        <span className="mono font-semibold uppercase tracking-wide">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[14px]">{copied ? 'check' : 'content_copy'}</span>
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed mono text-slate-100 m-0">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function SafeMentorMessage({ text }) {
  const blocks = []
  const regex = /```([a-zA-Z0-9+#-]*)\n([\s\S]*?)```/g
  let lastIndex = 0
  let match

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', content: text.slice(lastIndex, match.index) })
    }
    blocks.push({ type: 'code', lang: match[1] || 'code', content: match[2].trimEnd() })
    lastIndex = regex.lastIndex
  }
  if (lastIndex < text.length) {
    blocks.push({ type: 'text', content: text.slice(lastIndex) })
  }

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (block.type === 'code') {
          return <CodeBlock key={`b-${bIdx}`} lang={block.lang} code={block.content} />
        }
        return block.content.split('\n').map((line, lIdx) => {
          const trimmed = line.trim()
          if (!trimmed) return <div key={`b-${bIdx}-l-${lIdx}`} className="h-1.5" />
          if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
            return (
              <div key={`b-${bIdx}-l-${lIdx}`} className="flex items-start gap-2 pl-1">
                <span className="text-[var(--primary)] mt-0.5">•</span>
                <span className="flex-1">{renderInline(trimmed.slice(2), `${bIdx}-${lIdx}`)}</span>
              </div>
            )
          }
          return <p key={`b-${bIdx}-l-${lIdx}`} className="m-0">{renderInline(line, `${bIdx}-${lIdx}`)}</p>
        })
      })}
    </div>
  )
}

export default function AIChat() {
  const { auth, logout, progress, profile, practice, attempts, addPracticeQuestion } = useApp()
  const [mode, setMode] = useState('dsa')
  const [hintFirst, setHintFirst] = useState(false)
  const [language, setLanguage] = useState('JavaScript')
  const [providerInfo, setProviderInfo] = useState(null)
  const [addedTitles, setAddedTitles] = useState({})
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'assistant',
      text:
        'I’m your **SmartPrep Technical Mentor**. Pick a mode above — **DSA Solver**, **Debug Code**, or **Study Coach** — and ask any complex coding, algorithm, or career-prep question.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  useEffect(() => {
    api
      .getAIStatus()
      .then((res) => {
        if (res?.success && res.data) setProviderInfo(res.data)
      })
      .catch(() => {})
  }, [auth?.user?.id])

  async function sendMessage(text) {
    const clean = text.trim()
    if (!clean || typing) return
    sound.playPop()

    const userMsg = {
      id: Date.now(),
      role: 'user',
      text: clean,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    const recentHistory = messages.slice(-8).map((m) => ({
      role: m.role,
      text: String(m.text || '').slice(0, 2800),
    }))
    setMessages((m) => [...m, userMsg])
    setInput('')
    setTyping(true)

    try {
      const json = await api.queryMentor({
        message: clean,
        mode,
        hintFirst,
        language,
        history: recentHistory,
      })
      if (json?.success && json.data?.reply) {
        setProviderInfo({
          configured: json.data.provider !== 'local-fallback',
          provider: json.data.provider,
          model: json.data.model,
        })
        setMessages((m) => [
          ...m,
          {
            id: Date.now() + 1,
            interactionId: json.data.interactionId || null,
            feedback: null,
            role: 'assistant',
            text: json.data.reply,
            provider: json.data.provider,
            suggestedPractice: json.data.suggestedPractice || null,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
      } else {
        throw new Error(json?.message || 'Fallback')
      }
    } catch (err) {
      const status = err?.status
      const reply =
        status === 401
          ? '**Your session has expired.** Click **Sign In Again** below to reconnect to the live Groq/Gemini AI Mentor.'
          : status === 429
            ? '**Rate limit reached.** Please wait a moment and try your question again.'
            : getAIResponse(clean, progress || {}, profile || {}, practice || [], attempts || [])
      setMessages((m) => [
        ...m,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: reply,
          provider: status === 401 ? 'session-expired' : status === 429 ? 'rate-limited' : 'local-fallback',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setTyping(false)
    }
  }

  function handleAddSuggested(suggestion) {
    if (!suggestion?.title) return
    sound.playSuccess()
    addPracticeQuestion({
      title: suggestion.title,
      topic: suggestion.topic || 'Mentor Pick',
      source: 'SmartPrep Mentor',
      url: `https://leetcode.com/problemset/?search=${encodeURIComponent(suggestion.title)}`,
    })
    setAddedTitles((prev) => ({ ...prev, [suggestion.title]: true }))
  }

  async function handleFeedback(msgId, interactionId, feedback) {
    if (!interactionId) return
    sound.playPop()
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback } : m)))
    try {
      await api.submitAIFeedback({ interactionId, feedback })
    } catch {
      // Non-blocking feedback
    }
  }

  const activeModeMeta = MODES.find((m) => m.id === mode) || MODES[0]
  const prompts = MODE_PROMPTS[mode] || MODE_PROMPTS.dsa

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Mentor Controls Bar — smartphone-friendly horizontal scroll */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--border)]">
        <div className="sp-hscroll flex items-center gap-1.5 min-w-0 max-w-full">
          {MODES.map((m) => {
            const active = m.id === mode
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  sound.playPop()
                  setMode(m.id)
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  active
                    ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface-mid)]/60 text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{m.icon}</span>
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {mode === 'dsa' && (
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  setHintFirst((v) => !v)
                }}
                className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  hintFirst
                    ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface-mid)]/60 text-[var(--on-surface-dim)]'
                }`}
                title="Socratic mode: give progressive hints before full code"
              >
                Hint-first: {hintFirst ? 'ON' : 'OFF'}
              </button>
            )}

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Preferred coding language"
              className="px-2.5 py-1.5 sm:py-1 rounded-lg text-[12px] sm:text-[11px] font-semibold border border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)] outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {providerInfo && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border border-[var(--border)] bg-[var(--surface-mid)]/70 text-[var(--on-surface-dim)]">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: providerInfo.configured ? 'var(--primary)' : 'var(--warning)' }}
              />
              {providerInfo.configured ? `Live · ${providerInfo.provider}` : 'Local Mentor'}
            </span>
          )}
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3 min-h-0">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 items-end sp-fadein ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-lg shrink-0 bg-[var(--primary)] flex items-center justify-center text-white">
                <span className="material-symbols-outlined text-[16px]">school</span>
              </div>
            )}
            <div
              className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                msg.role === 'user'
                  ? 'bg-[var(--primary)] text-white rounded-br-sm'
                  : 'bg-[var(--surface-mid)]/85 text-[var(--on-surface)] border border-[var(--border)] rounded-bl-sm'
              }`}
            >
              {msg.role === 'user' ? (
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap m-0">{msg.text}</p>
              ) : (
                <SafeMentorMessage text={msg.text} />
              )}

              {msg.provider === 'session-expired' && (
                <div className="mt-2.5 pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="sp-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold"
                  >
                    <span className="material-symbols-outlined text-[15px]">login</span>
                    <span>Sign In Again</span>
                  </button>
                </div>
              )}

              {msg.suggestedPractice && (
                <div className="mt-2.5 pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-[var(--on-surface-dim)]">
                    Recommended: <strong className="text-[var(--on-surface)]">{msg.suggestedPractice.title}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={!!addedTitles[msg.suggestedPractice.title]}
                    onClick={() => handleAddSuggested(msg.suggestedPractice)}
                    className="sp-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {addedTitles[msg.suggestedPractice.title] ? 'check_circle' : 'add_circle'}
                    </span>
                    <span>
                      {addedTitles[msg.suggestedPractice.title] ? 'Added to queue' : 'Add to Practice Queue'}
                    </span>
                  </button>
                </div>
              )}

              <div
                className={`flex items-center justify-between gap-2 text-[10px] mt-1.5 ${
                  msg.role === 'user' ? 'text-white/70 justify-end' : 'text-[var(--on-surface-dim)]'
                }`}
              >
                <span>{msg.time}</span>
                {msg.role === 'assistant' && msg.interactionId && (
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleFeedback(msg.id, msg.interactionId, 'HELPFUL')}
                      aria-label="Mark helpful"
                      className={`p-0.5 rounded transition-colors ${
                        msg.feedback === 'HELPFUL' ? 'text-[var(--primary)]' : 'hover:text-[var(--on-surface)]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">thumb_up</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFeedback(msg.id, msg.interactionId, 'NOT_HELPFUL')}
                      aria-label="Mark not helpful"
                      className={`p-0.5 rounded transition-colors ${
                        msg.feedback === 'NOT_HELPFUL' ? 'text-[var(--error)]' : 'hover:text-[var(--on-surface)]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">thumb_down</span>
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex gap-2.5 items-end">
            <div className="w-7 h-7 rounded-lg bg-[var(--primary)] flex items-center justify-center text-white">
              <span className="material-symbols-outlined text-[16px]">school</span>
            </div>
            <div className="bg-[var(--surface-mid)] border border-[var(--border)] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-[var(--on-surface-dim)]">
              Thinking through your {activeModeMeta.label.toLowerCase()} request...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Mode-Specific Quick Prompts */}
      <div className="sp-hscroll flex sm:flex-wrap gap-1.5 py-2 border-t border-[var(--border)] min-w-0 max-w-full">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="shrink-0 text-[11px] px-3 py-2 sm:py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-mid)]/75 text-[var(--on-surface-dim)] hover:text-[var(--on-surface)] hover:border-[var(--border-bright)] transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage(input)
        }}
        className="flex gap-2 pt-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={activeModeMeta.placeholder}
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)] text-[16px] sm:text-sm outline-none focus:border-[var(--primary)]"
        />
        <button
          type="submit"
          disabled={!input.trim() || typing}
          className="sp-btn-primary min-w-[44px] min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center shrink-0 disabled:opacity-45"
          aria-label="Send to SmartPrep Mentor"
        >
          <span className="material-symbols-outlined text-[18px]">send</span>
        </button>
      </form>
    </div>
  )
}
