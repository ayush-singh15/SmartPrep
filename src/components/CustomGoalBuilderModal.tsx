import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import { useApp } from '../hooks/AppContext'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { emitXpToast } from '../utils/viewTransition'

interface Props {
  onClose: () => void
  initialMode?: 'CUSTOM' | 'UNIVERSITY_EXAM'
}

export default function CustomGoalBuilderModal({ onClose, initialMode = 'CUSTOM' }: Props) {
  const navigate = useNavigate()
  const { registerCustomGoal } = useApp()

  const [mode, setMode] = useState<'CUSTOM' | 'UNIVERSITY_EXAM'>(initialMode)
  const [step, setStep] = useState<1 | 2>(1)

  const [universities, setUniversities] = useState<any[]>([])
  const [templates, setTemplates] = useState<Array<{ title: string; subtitle: string; icon: string; difficulty: string }>>([])

  // Step 1 inputs
  const [title, setTitle] = useState('')
  const [selectedUniId, setSelectedUniId] = useState('aktu')
  const [customUniName, setCustomUniName] = useState('')
  const [course, setCourse] = useState('B.Tech CSE')
  const [semester, setSemester] = useState('Sem 4')
  const [examDate, setExamDate] = useState('')
  const [dailyStudyHours, setDailyStudyHours] = useState(2)
  const [difficulty, setDifficulty] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>('BEGINNER')
  const [syllabusText, setSyllabusText] = useState('')

  // Step 2 playlist research / BYO link
  const [researchBusy, setResearchBusy] = useState(false)
  const [playlists, setPlaylists] = useState<any[]>([])
  const [selectedPlaylistUrl, setSelectedPlaylistUrl] = useState('')
  const [selectedPlaylistTitle, setSelectedPlaylistTitle] = useState('')
  const [byoUrl, setByoUrl] = useState('')
  const [inspectBusy, setInspectBusy] = useState(false)
  const [inspectedPlaylist, setInspectedPlaylist] = useState<any | null>(null)
  const [skipPlaylist, setSkipPlaylist] = useState(false)

  const [generateBusy, setGenerateBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    api
      .getUniversityPresets()
      .then((res) => {
        if (res?.success && res.data) {
          setUniversities(res.data.universities || [])
          setTemplates(res.data.templates || [])
        }
      })
      .catch(() => {})
  }, [])

  const activeUni = useMemo(
    () => universities.find((u) => u.id === selectedUniId) || null,
    [universities, selectedUniId]
  )

  const examCountdownDays = useMemo(() => {
    if (!examDate) return null
    const diff = new Date(examDate).getTime() - Date.now()
    if (!Number.isFinite(diff)) return null
    return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)))
  }, [examDate])

  const effectiveUniversity =
    selectedUniId === 'custom'
      ? customUniName.trim()
      : activeUni?.shortName || selectedUniId.toUpperCase()

  async function handleResearchPlaylists() {
    if (title.trim().length < 2) {
      setError(mode === 'UNIVERSITY_EXAM' ? 'Select or enter a subject name first.' : 'Enter your custom goal title first.')
      return
    }
    setError('')
    setStep(2)
    setResearchBusy(true)
    setSkipPlaylist(false)
    sound.playPop()
    try {
      const res = await api.researchPlaylists({
        title: title.trim(),
        kind: mode,
        university: mode === 'UNIVERSITY_EXAM' ? effectiveUniversity : undefined,
        course: mode === 'UNIVERSITY_EXAM' ? course : undefined,
        examDate: examDate || null,
        dailyStudyHours,
      })
      if (res?.success && Array.isArray(res.data?.playlists)) {
        setPlaylists(res.data.playlists)
        if (res.data.playlists[0]?.playlistId) {
          setSelectedPlaylistUrl(res.data.playlists[0].url)
          setSelectedPlaylistTitle(res.data.playlists[0].title)
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to research playlists right now. You can paste a YouTube link or continue without one.')
    } finally {
      setResearchBusy(false)
    }
  }

  async function handleInspectByo() {
    if (!byoUrl.trim()) return
    setError('')
    setInspectBusy(true)
    sound.playPop()
    try {
      const res = await api.inspectPlaylist(byoUrl.trim())
      if (res?.success && res.data?.playlist) {
        const pl = res.data.playlist
        setInspectedPlaylist(pl)
        setSelectedPlaylistUrl(pl.playlistUrl)
        setSelectedPlaylistTitle(pl.title)
        setSkipPlaylist(false)
        sound.playSuccess()
      }
    } catch (err: any) {
      setInspectedPlaylist(null)
      setError(err?.message || 'Could not read that YouTube playlist. Make sure it is public or unlisted.')
    } finally {
      setInspectBusy(false)
    }
  }

  async function handleGenerate() {
    if (title.trim().length < 2) {
      setError('Please enter a goal or subject title.')
      return
    }
    setError('')
    setGenerateBusy(true)
    sound.playPop()
    try {
      const finalPlaylistUrl = skipPlaylist ? null : selectedPlaylistUrl || null
      const res = await api.generateCustomGoal({
        title: title.trim(),
        kind: mode,
        university: mode === 'UNIVERSITY_EXAM' ? effectiveUniversity : null,
        course: mode === 'UNIVERSITY_EXAM' ? course : null,
        semester: mode === 'UNIVERSITY_EXAM' ? semester : null,
        syllabusText: syllabusText.trim() || null,
        examDate: examDate || null,
        dailyStudyHours,
        difficulty,
        playlistUrl: finalPlaylistUrl,
        playlistTitle: skipPlaylist ? null : selectedPlaylistTitle || null,
      })
      if (res?.success && res.data?.goal && res.data?.progress) {
        registerCustomGoal(res.data.goal, res.data.progress)
        sound.playFanfare()
        triggerConfetti()
        emitXpToast(res.data.xpAwarded || 30, `${mode === 'UNIVERSITY_EXAM' ? 'Exam' : 'Custom'} Roadmap Created!`)
        onClose()
        navigate('/roadmap')
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to generate roadmap. Please try again.')
    } finally {
      setGenerateBusy(false)
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Custom Goal & University Exam Builder"
      className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="sp-card sp-spatial-sheet w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4 border border-[var(--border-bright)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]">
              AI Roadmap & Playlist Scheduler · Step {step}/2
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--on-surface)] m-0 mt-0.5">
              {mode === 'UNIVERSITY_EXAM' ? 'University Exam Prep Mode' : 'Create Custom Goal Roadmap'}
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

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setMode('CUSTOM')
              setError('')
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'CUSTOM'
                ? 'bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]'
                : 'text-[var(--on-surface-dim)] border border-transparent'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
            <span>Custom Goal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop()
              setMode('UNIVERSITY_EXAM')
              setError('')
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'UNIVERSITY_EXAM'
                ? 'bg-[var(--primary-bg)] text-[var(--primary)] border border-[var(--border-bright)]'
                : 'text-[var(--on-surface-dim)] border border-transparent'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">school</span>
            <span>University Exam (AKTU/KU/DU)</span>
          </button>
        </div>

        {step === 1 ? (
          <div className="flex flex-col gap-3.5">
            {mode === 'CUSTOM' ? (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--on-surface)]">What goal do you want to master?</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Digital Marketing, UI/UX Design, DevOps, Quantitative Finance..."
                    className="sp-input px-3.5 py-2.5 text-sm rounded-xl"
                  />
                </label>

                {templates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {templates.map((t) => (
                      <button
                        key={t.title}
                        type="button"
                        onClick={() => {
                          sound.playPop()
                          setTitle(t.title)
                          setDifficulty((t.difficulty as any) || 'BEGINNER')
                        }}
                        className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-mid)] hover:border-[var(--border-bright)] text-[11px] font-medium text-[var(--on-surface)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[13px] text-[var(--primary)]">{t.icon}</span>
                        <span>{t.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--on-surface)]">Select University</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'aktu', label: 'AKTU', sub: 'UP Tech Univ.' },
                      { id: 'ku', label: 'KU', sub: 'Kurukshetra' },
                      { id: 'du', label: 'DU', sub: 'Delhi Univ.' },
                      { id: 'custom', label: '+ Other', sub: 'Add your own' },
                    ].map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          sound.playPop()
                          setSelectedUniId(u.id)
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                          selectedUniId === u.id
                            ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                            : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface-dim)]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[var(--on-surface)]">{u.label}</div>
                        <div className="text-[10px]">{u.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedUniId === 'custom' && (
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--on-surface)]">Your University Name</span>
                    <input
                      type="text"
                      value={customUniName}
                      onChange={(e) => setCustomUniName(e.target.value)}
                      placeholder="e.g., GTU, VTU, RGPV, Anna University, Mumbai University..."
                      className="sp-input px-3 py-2 text-xs rounded-xl"
                    />
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--on-surface)]">Course / Branch</span>
                    <input
                      type="text"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      placeholder="e.g., B.Tech CSE, BCA, B.Sc CS"
                      className="sp-input px-3 py-2 text-xs rounded-xl"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[var(--on-surface)]">Semester</span>
                    <input
                      type="text"
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      placeholder="e.g., Sem 4"
                      className="sp-input px-3 py-2 text-xs rounded-xl"
                    />
                  </label>
                </div>

                {activeUni?.courses?.[0]?.subjects?.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--on-surface-dim)]">
                      Quick-pick {activeUni.shortName} subject (with Unit 1–5 syllabus):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeUni.courses[0].subjects.map((sub: any) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            sound.playPop()
                            setTitle(sub.name)
                            setSemester(sub.semester)
                          }}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer ${
                            title === sub.name
                              ? 'border-[var(--border-bright)] bg-[var(--primary-bg)] text-[var(--primary)]'
                              : 'border-[var(--border)] bg-[var(--surface-mid)] text-[var(--on-surface)]'
                          }`}
                        >
                          {sub.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[var(--on-surface)]">Subject Name</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Operating Systems, DBMS, Compiler Design"
                    className="sp-input px-3 py-2 text-sm rounded-xl"
                  />
                </label>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--on-surface)]">
                  Daily Study Hours
                </span>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={dailyStudyHours}
                  onChange={(e) => setDailyStudyHours(Number(e.target.value) || 2)}
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--on-surface)]">
                  {mode === 'UNIVERSITY_EXAM' ? 'Exam Date' : 'Target Date (Optional)'}
                  {examCountdownDays ? (
                    <span className="ml-1.5 mono text-[10px] text-amber-400">({examCountdownDays}d left)</span>
                  ) : null}
                </span>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[var(--on-surface)]">Current Level</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="sp-input px-3 py-2 text-xs rounded-xl"
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[var(--on-surface)]">
                Optional: Paste Syllabus / Topics (one per line)
              </span>
              <textarea
                rows={3}
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                placeholder="Leave blank to auto-build Unit 1–5 / full stages from the playlist or AI..."
                className="sp-input px-3 py-2 text-xs rounded-xl resize-y"
              />
            </label>

            {error && <div className="text-xs text-[var(--error)]">{error}</div>}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleResearchPlaylists}
                className="sp-btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">playlist_play</span>
                <span>Next: Research Best Playlists</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Curated 2-3 Playlist Options */}
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[var(--on-surface)]">
                  Recommended Playlists for “{title}”
                </div>
                <div className="text-[11px] text-[var(--on-surface-dim)]">
                  Pick one of our 2–3 curated picks, paste your own YouTube link, or generate without a playlist.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="sp-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              >
                Back
              </button>
            </div>

            {researchBusy ? (
              <div className="p-6 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] text-center text-xs text-[var(--on-surface-dim)] flex items-center justify-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)] animate-pulse" />
                <span>Researching real YouTube playlists & scoring fit for your schedule...</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {playlists.map((pl) => {
                  const isSelected = !skipPlaylist && selectedPlaylistUrl === pl.url
                  return (
                    <div
                      key={pl.id}
                      onClick={() => {
                        sound.playPop()
                        setSelectedPlaylistUrl(pl.url)
                        setSelectedPlaylistTitle(pl.title)
                        setSkipPlaylist(false)
                      }}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-[var(--border-bright)] bg-[var(--primary-bg)]'
                          : 'border-[var(--border)] bg-[var(--surface-mid)]/75 hover:border-[var(--border-bright)]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/25 text-[var(--primary)]">
                              {pl.style}
                            </span>
                            <span className="mono text-[10px] text-[var(--on-surface-dim)]">
                              {pl.videoCount} videos · ~{pl.estimatedHours}h
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-[var(--on-surface)] mt-1 leading-snug">
                            {pl.title}
                          </div>
                          <div className="text-[11px] text-[var(--on-surface-dim)]">{pl.channelName}</div>
                        </div>
                        <a
                          href={pl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="shrink-0 mono text-[10.5px] font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>{pl.source === 'curated-search' ? 'Find' : 'Open'}</span>
                          <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                        </a>
                      </div>
                      <ul className="mt-2 mb-0 pl-4 text-[11px] text-[var(--on-surface-dim)] flex flex-col gap-0.5">
                        {(pl.reasons || []).map((r: string, ri: number) => (
                          <li key={ri}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Bring Your Own Playlist Link */}
            <div className="p-3.5 rounded-xl bg-[var(--surface-mid)] border border-[var(--border)] flex flex-col gap-2">
              <div className="text-xs font-bold text-[var(--on-surface)] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[var(--primary)]">link</span>
                <span>Already have a playlist? Paste your YouTube playlist link</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={byoUrl}
                  onChange={(e) => setByoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/playlist?list=PL..."
                  className="sp-input flex-1 px-3 py-2 text-xs rounded-xl"
                />
                <button
                  type="button"
                  disabled={inspectBusy || !byoUrl.trim()}
                  onClick={handleInspectByo}
                  className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {inspectBusy ? 'Reading...' : 'Inspect'}
                </button>
              </div>
              {inspectedPlaylist && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-[11px] text-emerald-300">
                  <strong>✓ Loaded:</strong> {inspectedPlaylist.title} ({inspectedPlaylist.totalVideos} lectures · ~{inspectedPlaylist.estimatedHours}h by {inspectedPlaylist.channelName})
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--on-surface-dim)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipPlaylist}
                onChange={(e) => setSkipPlaylist(e.target.checked)}
              />
              <span>Skip playlist for now and build a topic-by-topic AI roadmap instead</span>
            </label>

            {error && <div className="text-xs text-[var(--error)]">{error}</div>}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)] flex-wrap">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="sp-btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={generateBusy}
                onClick={handleGenerate}
                className="sp-btn-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">{generateBusy ? 'hourglass_top' : 'rocket_launch'}</span>
                <span>{generateBusy ? 'Building Daily Schedule...' : 'Build Daily Roadmap (+30 XP)'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
