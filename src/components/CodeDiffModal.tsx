import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../services/api'
import RichMarkdownRenderer from './RichMarkdownRenderer'
import { sound } from '../utils/sound'

const LANGUAGES = ['JavaScript', 'Python', 'Java', 'C++', 'C'] as const

const SAMPLE_CODE = `function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return [];
}`

export default function CodeDiffModal({ onClose }: { onClose: () => void }) {
  const [problemTitle, setProblemTitle] = useState('Two Sum')
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]>('JavaScript')
  const [userCode, setUserCode] = useState(SAMPLE_CODE)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ reply: string; optimalCode: string; provider: string } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleCompare(e: React.FormEvent) {
    e.preventDefault()
    if (userCode.trim().length < 10) {
      setError('Paste at least 10 characters of code.')
      return
    }
    setError('')
    setBusy(true)
    sound.playPop()
    try {
      const res = await api.compareCode({
        problemTitle: problemTitle.trim() || 'DSA Problem',
        language,
        userCode: userCode.trim(),
      })
      if (res?.success && res.data) {
        setResult(res.data)
        sound.playSuccess()
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to analyze code right now.')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Code Diff & Optimal Comparison"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              Complexity Delta & Optimal Refactor
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--on-surface)] m-0">
              Smart Code Diff vs Optimal Approach
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[var(--surface-mid)] border border-[var(--border)] flex items-center justify-center text-[var(--on-surface-dim)] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <form onSubmit={handleCompare} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={problemTitle}
              onChange={(e) => setProblemTitle(e.target.value)}
              placeholder="Problem title"
              className="sp-input sm:col-span-2 px-3 py-2 text-xs rounded-xl"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as (typeof LANGUAGES)[number])}
              className="sp-input px-3 py-2 text-xs rounded-xl"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={6}
            value={userCode}
            onChange={(e) => setUserCode(e.target.value)}
            className="sp-input w-full p-3 mono text-xs rounded-xl leading-relaxed"
            placeholder="Paste your current solution..."
          />

          {error && <div className="text-xs text-[var(--error)]">{error}</div>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="sp-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">{busy ? 'hourglass_top' : 'compare'}</span>
              <span>{busy ? 'Comparing...' : 'Compare with Optimal'}</span>
            </button>
          </div>
        </form>

        {result && (
          <div className="pt-3 border-t border-[var(--border)] flex flex-col gap-4">
            <RichMarkdownRenderer text={result.reply} />
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
