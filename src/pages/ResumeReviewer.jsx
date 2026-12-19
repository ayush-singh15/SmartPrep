import { useState } from 'react'
import { api } from '../services/api'
import RichMarkdownRenderer from '../components/RichMarkdownRenderer'
import AnimatedCounter from '../components/AnimatedCounter'
import { sound } from '../utils/sound'
import { emitXpToast } from '../utils/viewTransition'

const SAMPLE_RESUME = `• Built a web app using React and Node.js for students to track study progress.
• Created REST APIs with Express and PostgreSQL and deployed on Vercel.
• Implemented authentication with JWT tokens and added an AI chatbot.
• Worked on optimizing the website so it loads faster for users.`

const COMPANY_TYPES = [
  { id: 'startup', label: 'Product Startup', icon: 'rocket_launch' },
  { id: 'faang', label: 'FAANG-style', icon: 'hub' },
  { id: 'backend', label: 'Backend / Infra', icon: 'dns' },
  { id: 'campus', label: 'Campus Hiring', icon: 'school' },
]

export default function ResumeReviewer() {
  const [targetRole, setTargetRole] = useState('Software Engineer Intern')
  const [targetCompanyType, setTargetCompanyType] = useState('startup')
  const [resumeText, setResumeText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function handleReview(e) {
    e.preventDefault()
    const clean = resumeText.trim()
    if (clean.length < 20) {
      setError('Paste at least 20 characters of resume bullets or project details.')
      return
    }
    setError('')
    setBusy(true)
    sound.playPop()
    try {
      const res = await api.reviewResume({
        resumeText: clean,
        targetRole: targetRole.trim() || 'Software Engineer Intern',
        targetCompanyType,
      })
      if (res?.success && res.data) {
        setResult(res.data)
        sound.playSuccess()
        emitXpToast(res.data.xpAwarded || 25, 'Resume ATS Review Complete!')
      } else {
        setError('Could not complete review. Please try again.')
      }
    } catch (err) {
      setError(err?.message || 'Unable to reach AI reviewer right now.')
    } finally {
      setBusy(false)
    }
  }

  const scoreColor =
    !result ? 'var(--primary)' : result.atsScore >= 80 ? '#34d399' : result.atsScore >= 60 ? '#fbbf24' : '#f87171'

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="sp-card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="mono text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
              ATS + STAR Rewrite Engine
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--on-surface)] m-0 mt-1">
              AI Resume & Project Bullet Reviewer
            </h1>
            <p className="text-xs sm:text-sm text-[var(--on-surface-dim)] m-0 mt-1.5 max-w-2xl">
              Paste your resume bullets or GitHub project summary to get an ATS readiness score, missing high-value keywords, and rewritten STAR-format impact bullets.
            </p>
          </div>
          {result && (
            <div className="px-4 py-2.5 rounded-2xl border border-[var(--border-bright)] bg-[var(--surface-mid)] text-center min-w-[116px]">
              <div className="mono text-2xl font-extrabold" style={{ color: scoreColor }}>
                <AnimatedCounter value={result.atsScore} suffix="/100" />
              </div>
              <div className="mono text-[10px] text-[var(--on-surface-dim)] uppercase tracking-wider">ATS Score</div>
            </div>
          )}
        </div>

        <form onSubmit={handleReview} className="mt-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--on-surface)]">Target Role</span>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Backend Engineer Intern"
                className="sp-input px-3.5 py-2.5 text-sm rounded-xl"
              />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--on-surface)]">Company Style</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COMPANY_TYPES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      sound.playPop()
                      setTargetCompanyType(c.id)
                    }}
                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      targetCompanyType === c.id
                        ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)] hover:text-[var(--on-surface)]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">{c.icon}</span>
                    <span className="truncate">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--on-surface)]">Resume Bullets or Project Description</span>
              <button
                type="button"
                onClick={() => {
                  sound.playPop()
                  setResumeText(SAMPLE_RESUME)
                  setError('')
                }}
                className="mono text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer bg-transparent border-0 p-0"
              >
                Load sample bullets
              </button>
            </div>
            <textarea
              rows={7}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your experience or project bullets here..."
              className="sp-input w-full p-3.5 text-sm rounded-xl resize-y font-sans leading-relaxed"
            />
          </div>

          {error && <div className="text-xs text-[var(--error)] font-medium">{error}</div>}

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] text-[var(--on-surface-dim)]">
              Tip: Private keys & bearer tokens are redacted before AI analysis.
            </span>
            <button
              type="submit"
              disabled={busy}
              className="sp-btn-primary px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">{busy ? 'hourglass_top' : 'auto_awesome'}</span>
              <span>{busy ? 'Analyzing with AI...' : 'Analyze & Rewrite (+25 XP)'}</span>
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="sp-card p-5 sm:p-6 sp-fadein">
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-[var(--border)] flex-wrap">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[var(--primary)] text-[20px]">fact_check</span>
              <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0">
                Hiring Manager Review
              </h2>
            </div>
            <span className="mono text-[10.5px] px-2.5 py-0.5 rounded-full bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]">
              {result.provider || 'ai'} · +{result.xpAwarded || 25} XP
            </span>
          </div>
          <RichMarkdownRenderer text={result.reply} />
        </div>
      )}
    </div>
  )
}
