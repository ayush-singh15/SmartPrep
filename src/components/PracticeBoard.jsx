import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../hooks/AppContext'
import { api } from '../services/api'
import { GOALS } from '../data/mockData'
import { emitXpToast } from '../utils/viewTransition'

const TEST_CASES = {
  'Two Sum': [{ id: 1, input: '[2,7,11,15]\n9', expected: '[0,1]' }, { id: 2, input: '[3,2,4]\n6', expected: '[1,2]' }],
  'Best Time to Buy and Sell Stock': [{ id: 1, input: '[7,1,5,3,6,4]', expected: '5' }],
  'Contains Duplicate': [{ id: 1, input: '[1,2,3,1]', expected: 'true' }],
  'Valid Palindrome': [{ id: 1, input: 'A man, a plan, a canal: Panama', expected: 'true' }],
  'Two Sum II': [{ id: 1, input: '[2,7,11,15]\n9', expected: '[1,2]' }],
  '3Sum': [{ id: 1, input: '[-1,0,1,2,-1,-4]', expected: '[[-1,-1,2],[-1,0,1]]' }],
  'Longest Substring Without Repeating Characters': [{ id: 1, input: 'abcabcbb', expected: '3' }],
  'Minimum Window Substring': [{ id: 1, input: 'ADOBECODEBANC\nABC', expected: 'BANC' }],
  'Valid Parentheses': [{ id: 1, input: '()[]{}', expected: 'true' }, { id: 2, input: '(]', expected: 'false' }],
  'Binary Search': [{ id: 1, input: '[-1,0,3,5,9,12]\n9', expected: '4' }],
  'Reverse Linked List': [{ id: 1, input: '[1,2,3,4,5]', expected: '[5,4,3,2,1]' }],
  'Invert Binary Tree': [{ id: 1, input: '[4,2,7,1,3,6,9]', expected: '[4,7,2,9,6,3,1]' }],
}

const TEMPLATES = {
  JavaScript: {
    'Two Sum': 'function twoSum(nums, target) {\n  // return the indices of the two numbers\n  \n}',
    'Valid Parentheses': 'function isValid(s) {\n  // return true when brackets are balanced\n  \n}',
    'Binary Search': 'function search(nums, target) {\n  // return the target index, or -1\n  \n}',
    'Valid Palindrome': 'function isPalindrome(s) {\n  // normalize the string, then compare both ends\n  \n}',
  },
  Python: {
    'Two Sum': 'def two_sum(nums, target):\n    # return the indices of the two numbers\n    pass',
    'Valid Parentheses': 'def is_valid(s):\n    # return True when brackets are balanced\n    pass',
    'Binary Search': 'def search(nums, target):\n    # return the target index, or -1\n    pass',
    'Valid Palindrome': 'def is_palindrome(s):\n    # normalize the string, then compare both ends\n    pass',
  },
  Java: {
    'Two Sum': 'class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // return the indices of the two numbers\n    }\n}',
    'Valid Parentheses': 'class Solution {\n    public boolean isValid(String s) {\n        // return true when brackets are balanced\n    }\n}',
    'Binary Search': 'class Solution {\n    public int search(int[] nums, int target) {\n        // return the target index, or -1\n    }\n}',
  },
  'C++': {
    'Two Sum': 'class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        // return the indices of the two numbers\n    }\n};',
    'Valid Parentheses': 'class Solution {\npublic:\n    bool isValid(string s) {\n        // return true when brackets are balanced\n    }\n};',
    'Binary Search': 'class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        // return the target index, or -1\n    }\n};',
  },
}
const GOAL_SHEETS = {
  'backend-developer': [
    { topic: 'Java & OOP Design', items: ['Design a Payment Interface Hierarchy', 'Implement Thread-Safe Singleton Cache', 'Custom HashMap Implementation'] },
    { topic: 'REST APIs & Spring Boot', items: ['Build Paginated CRUD Controller', 'Design Rate Limiter Middleware', 'JWT Authentication & Refresh Flow'] },
    { topic: 'SQL & Databases', items: ['Second Highest Salary (SQL)', 'Optimize N+1 Query with Joins', 'Design Normalized Student-Course Schema'] },
    { topic: 'Core Backend DSA', items: ['Two Sum', 'Valid Parentheses', 'LRU Cache', 'Binary Search'] },
  ],
  'full-stack': [
    { topic: 'React & State Architecture', items: ['Debounced Search Input Hook', 'Optimistic Todo List with Rollback', 'Accessible Modal & Focus Trap'] },
    { topic: 'Node & Express APIs', items: ['REST API with Zod Validation', 'Role-Based Auth Middleware', 'File Upload & Streaming Endpoint'] },
    { topic: 'Web Performance & Security', items: ['Prevent XSS & CSRF in Forms', 'Fix React Unnecessary Re-renders', 'Infinite Scroll with Cursor Pagination'] },
    { topic: 'Core Interview DSA', items: ['Two Sum', 'Valid Palindrome', 'Longest Substring Without Repeating Characters'] },
  ],
  'ai-ml': [
    { topic: 'Python & NumPy', items: ['Vectorized Cosine Similarity', 'Implement Mini-Batch Data Loader', 'Normalize & Impute Missing Features'] },
    { topic: 'Machine Learning Core', items: ['Linear Regression from Scratch', 'K-Means Clustering Implementation', 'Precision, Recall & ROC-AUC Calculator'] },
    { topic: 'Deep Learning & NLP', items: ['Implement Softmax & Cross-Entropy Loss', 'Scaled Dot-Product Attention', 'Text Tokenizer & TF-IDF Pipeline'] },
    { topic: 'ML System Design', items: ['Handle Class Imbalance in Fraud Detection', 'Detect Data Drift in Production'] },
  ],
  'data-engineer': [
    { topic: 'SQL & Window Functions', items: ['Running Total & Moving Average (SQL)', 'Top 3 Salaries per Department', 'Deduplicate Event Logs with ROW_NUMBER'] },
    { topic: 'ETL & Data Modeling', items: ['Design Star Schema for E-Commerce', 'Idempotent Incremental Load Pipeline', 'Slowly Changing Dimension (Type 2)'] },
    { topic: 'Spark & Distributed Data', items: ['Fix Data Skew in Spark Joins', 'Partitioning & Parquet Compaction Strategy', 'Streaming Aggregations with Watermarks'] },
  ],
  'android-developer': [
    { topic: 'Kotlin & Coroutines', items: ['Structured Concurrency with async/await', 'StateFlow vs SharedFlow Event Bus', 'Retry API Call with Exponential Backoff'] },
    { topic: 'Jetpack Compose UI', items: ['Build LazyColumn with Sticky Headers', 'Hoist State in Multi-Step Form', 'Smooth Animated Progress Card'] },
    { topic: 'Architecture & Storage', items: ['Offline-First Repository with Room', 'MVVM ViewModel Unit Test', 'Fix Memory Leak in Lifecycle Observer'] },
  ],
  'placement-prep': [
    { topic: 'Arrays & Hashing', items: ['Two Sum', 'Best Time to Buy and Sell Stock', 'Contains Duplicate'] },
    { topic: 'Two Pointers', items: ['Valid Palindrome', 'Two Sum II', '3Sum'] },
    { topic: 'Sliding Window', items: ['Longest Substring Without Repeating Characters', 'Minimum Window Substring'] },
    { topic: 'Stack', items: ['Valid Parentheses', 'Min Stack', 'Daily Temperatures'] },
    { topic: 'Binary Search', items: ['Binary Search', 'Search a 2D Matrix', 'Koko Eating Bananas'] },
    { topic: 'Linked List', items: ['Reverse Linked List', 'Merge Two Sorted Lists', 'Linked List Cycle'] },
    { topic: 'Trees', items: ['Invert Binary Tree', 'Maximum Depth of Binary Tree', 'Subtree of Another Tree'] },
  ],
}

const EMPTY_FORM = { title: '', url: '', topic: '', source: 'LeetCode' }

export default function PracticeBoard() {
  const { progress, practice, attempts, addPracticeQuestion, togglePracticeQuestion, markPracticeSolved, removePracticeQuestion, recordPracticeAttempt, reviewSolution, awardPracticeXp } = useApp()
  const goalId = progress?.goalId || 'backend-developer'
  const goalTitle = GOALS.find(g => g.id === goalId)?.title || 'Backend Developer'
  const SHEET = useMemo(() => GOAL_SHEETS[goalId] || GOAL_SHEETS['placement-prep'], [goalId])
  const [form, setForm] = useState(EMPTY_FORM)
  const [showForm, setShowForm] = useState(false)
  const [activeTopic, setActiveTopic] = useState('All topics')
  const [showSheet, setShowSheet] = useState(true)
  const [daily, setDaily] = useState(null)
  const [selected, setSelected] = useState(null)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [solution, setSolution] = useState('')
  const [language, setLanguage] = useState('JavaScript')
  const [runResult, setRunResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [testCases, setTestCases] = useState([{ id: 1, input: '', expected: '' }])
  const [solutionFeedback, setSolutionFeedback] = useState(null)
  const [reviewing, setReviewing] = useState(false)
  const [showCode, setShowCode] = useState(false)

  // Reset topic filter & daily recommendation whenever the user switches career goals
  useEffect(() => {
    setActiveTopic('All topics')
    setDaily(null)
  }, [goalId])

  const done = practice.filter(item => String(item.status || '').toUpperCase() === 'DONE').length
  const topics = useMemo(() => Array.from(new Set(practice.map(item => item.topic).filter(Boolean))), [practice])
  const questions = activeTopic === 'All topics' ? practice : practice.filter(item => item.topic === activeTopic)
  const availableDaily = SHEET.flatMap(group => group.items.map(title => ({ title, topic: group.topic }))).filter(item => !practice.some(saved => saved.title === item.title))
  const weakTopics = useMemo(() => { const counts = attempts.filter(item => String(item.quality || '').toUpperCase() !== 'GOOD').reduce((map, item) => { map[item.topic] = (map[item.topic] || 0) + 1; return map }, {}); return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([topic]) => topic) }, [attempts])
  const recommended = availableDaily.find(item => weakTopics.includes(item.topic)) || availableDaily.find(item => topics.includes(item.topic)) || availableDaily[0]
  function chooseDaily() { if (recommended) setDaily(recommended) }
  function loadStarterPack() {
    availableDaily.slice(0, 3).forEach(item => addSheetQuestion(item.title, item.topic))
  }

  function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return
    addPracticeQuestion(form)
    setForm(EMPTY_FORM)
    setShowForm(false)
  }

  function addSheetQuestion(title, topic) {
    addPracticeQuestion({ title, topic, source: 'SmartPrep topic sheet', url: `https://leetcode.com/problemset/?search=${encodeURIComponent(title)}` })
  }

  function openReview(item) {
    setSelected(item)
    setAnswer('')
    setFeedback(null)
    setSolution('')
    setLanguage('JavaScript')
    setRunResult(null)
    setTestCases(TEST_CASES[item.title] || [{ id: 1, input: '', expected: '' }])
    setSolutionFeedback(null)
  }

  function updateTestCase(id, field, value) { setTestCases(cases => cases.map(test => test.id === id ? { ...test, [field]: value } : test)) }

  function loadTemplate() {
    const template = TEMPLATES[language]?.[selected?.title]
    if (template) setSolution(template)
  }

  async function runSolution(e) {
    e.preventDefault()
    const text = solution.trim()
    if (text.length < 10) {
      setRunResult({ type: 'error', text: 'Add a solution before running it.' })
      return
    }
    setRunning(true)
    try {
      const response = await api.runCode({ language, code: text, testCases })
      const result = response?.data || response
      const status = String(result?.status || '').toLowerCase()
      setRunResult({
        type: status === 'passed' || status === 'accepted-for-review' ? 'success' : 'error',
        text: response?.message || result?.message || 'Backend validation complete.',
        results: result?.results || [],
      })
    } catch {
      setRunResult({ type: 'error', text: 'The backend runner is unavailable. Your solution was not executed.' })
    } finally {
      setRunning(false)
    }
  }
  async function reviewSolutionSubmit(e) {
    e.preventDefault()
    const text = solution.trim()
    if (text.length < 30) { setSolutionFeedback({ type: 'hint', text: 'Please add a more complete solution before checking it.' }); return }
    const hasCode = /(function|class|return|for|while|if|const|let|int|public|def)/i.test(text)
    const hasReasoning = /(complexity|because|approach|algorithm|time|space)/i.test(text)
    const quality = hasCode && hasReasoning ? 'good' : 'needs-detail'
    const message = quality === 'good' ? 'Your solution contains code and reasoning. Review the edge cases, then mark the question solved.' : 'Add both the implementation and a short explanation of the approach and complexity.'
    setReviewing(true)
    try {
      const result = await reviewSolution({ questionId: selected.id, title: selected.title, topic: selected.topic, solution: text, language, testCases })
      const good = result?.quality === 'GOOD'
      setSolutionFeedback({ type: good ? 'success' : 'hint', text: result?.message || (good ? 'Solution reviewed successfully.' : message) })
    } catch {
      recordPracticeAttempt({ questionId: selected.id, title: selected.title, topic: selected.topic, answerLength: text.length, quality: quality === 'good' ? 'GOOD' : 'NEEDS_DETAIL', feedback: message })
      if (quality === 'good') { markPracticeSolved(selected.id); awardPracticeXp(selected.id) }
      setSolutionFeedback({ type: quality === 'good' ? 'success' : 'hint', text: quality === 'good' ? message + ' Question marked solved.' : message })
    } finally { setReviewing(false) }
  }

  function reviewAnswer(e) {
    e.preventDefault()
    const text = answer.trim()
    if (text.length < 25) {
      setFeedback({ type: 'hint', text: 'Add more detail: explain your approach, time complexity, and one edge case.' })
      return
    }
    const hasComplexity = /(complexity|o\s*\(|time|space)/i.test(text)
    const quality = hasComplexity ? 'GOOD' : 'NEEDS_DETAIL'
    const feedbackText = hasComplexity ? 'Good explanation structure. Compare it with the official solution, then mark the question solved.' : 'Your idea is useful. Add the time and space complexity before marking it solved.'
    recordPracticeAttempt({ questionId: selected.id, title: selected.title, topic: selected.topic, answerLength: text.length, quality, feedback: feedbackText })
    setFeedback({ type: hasComplexity ? 'success' : 'hint', text: feedbackText })
  }

  return <div className="sp-practice-layout">
    <section className="sp-practice-board">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--on-surface)] tracking-tight m-0">Your practice queue</h2>
          <p className="text-xs text-[var(--on-surface-dim)] mt-0.5 m-0">Pick from the {goalTitle} sheet or add your own problem to track.</p>
        </div>
        <button className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs shrink-0" onClick={() => setShowForm(value => !value)}>
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span>Add question</span>
        </button>
      </div>
      <div className="sp-daily-card">
        <div>
          <span className="sp-eyebrow">Today’s recommendation</span>
          <h2>{daily ? daily.title : 'Get one focused problem for today'}</h2>
          <p>{daily ? `${daily.topic} · explain your approach after solving` : 'SmartPrep will choose from your next unfinished topic.'}</p>
        </div>
        <button className="sp-btn-primary" onClick={chooseDaily}>{daily ? 'Refresh question' : 'Choose today'}</button>
        {daily && <button className="sp-btn-secondary" onClick={() => { addSheetQuestion(daily.title, daily.topic); setDaily(null) }}>Add to queue</button>}
      </div>
      <div className="sp-weak-note">{weakTopics.length ? <><span className="material-symbols-outlined">priority_high</span> Focus suggestion: revisit {weakTopics.slice(0, 2).join(" and ")} today.</> : <><span className="material-symbols-outlined">trending_up</span> Keep explaining solutions to personalize your next questions.</>}</div>
      <div className="sp-practice-stats"><div><strong>{practice.length}</strong><span>in your queue</span></div><div><strong>{done}</strong><span>solved</span></div><div><strong>{practice.length ? Math.round(done / practice.length * 100) : 0}%</strong><span>completion</span></div></div>
      {showForm && <form className="sp-practice-form" onSubmit={submit}><input autoFocus placeholder="Question name" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /><input placeholder="Link (optional)" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} /><input placeholder="Topic" value={form.topic} onChange={e => setForm({ ...form, topic: e.target.value })} /><select value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}><option>LeetCode</option><option>HackerRank</option><option>Class / notes</option><option>Personal</option></select><button className="sp-btn-primary" type="submit">Save</button></form>}
      <div className="sp-practice-toolbar"><div className="sp-practice-filters"><button className={activeTopic === 'All topics' ? 'active' : ''} onClick={() => setActiveTopic('All topics')}>All topics</button>{topics.map(topic => <button key={topic} className={activeTopic === topic ? 'active' : ''} onClick={() => setActiveTopic(topic)}>{topic}</button>)}</div><button className="sp-sheet-toggle" onClick={() => setShowSheet(value => !value)}><span className="material-symbols-outlined">{showSheet ? 'expand_less' : 'expand_more'}</span> Topic sheet</button></div>
      <div className="sp-practice-list">{questions.length === 0 ? <div className="sp-practice-empty"><span className="material-symbols-outlined">playlist_add</span><p>Your queue is empty. Add a question or pick one from the topic sheet.</p></div> : questions.map(item => <SwipeablePracticeItem key={item.id} item={item} onToggle={() => { if (String(item.status || '').toUpperCase() !== 'DONE') emitXpToast(40, `Solved: ${item.title.slice(0, 22)}`); togglePracticeQuestion(item.id) }} onOpenReview={() => openReview(item)} onRemove={() => removePracticeQuestion(item.id)} />)}</div>
    </section>
    {showSheet && <aside className="sp-sheet"><div className="sp-sheet-header"><div><span className="sp-eyebrow">{goalTitle} sheet</span><h2>Pick today’s topic</h2></div><span className="sp-sheet-count">{SHEET.length} topics</span></div>{availableDaily.length > 0 && <button type="button" className="sp-btn-secondary" style={{ width: '100%', padding: '8px 10px', marginBottom: 12, fontSize: '0.75rem' }} onClick={loadStarterPack}>+ Add 3 starter {goalTitle} questions</button>}{SHEET.map(group => <section key={group.topic} className="sp-sheet-group"><h3>{group.topic}</h3>{group.items.map(title => { const already = practice.some(item => item.title === title); return <button key={title} disabled={already} onClick={() => addSheetQuestion(title, group.topic)}><span className="material-symbols-outlined">{already ? 'check_circle' : 'add_circle'}</span><span>{title}</span></button> })}</section>)}<p className="sp-sheet-note">Curated for {goalTitle}. Switch your goal anytime to load a different track sheet.</p></aside>}
    {selected && <div className="sp-answer-modal"><div className="sp-answer-card"><button className="sp-answer-close" onClick={() => setSelected(null)} aria-label="Close review"><span className="material-symbols-outlined">close</span></button><span className="sp-eyebrow">Explain your solution</span><h2>{selected.title}</h2><p>Write your approach in your own words. SmartPrep checks whether you included an idea, complexity, and edge case.</p><form onSubmit={reviewAnswer}><textarea autoFocus value={answer} onChange={e => setAnswer(e.target.value)} placeholder="I would solve this by..." rows={7} /><button className="sp-btn-primary" type="submit">Check my explanation</button></form>{feedback && <div className={`sp-answer-feedback ${feedback.type}`}><span className="material-symbols-outlined">{feedback.type === 'success' ? 'check_circle' : 'lightbulb'}</span>{feedback.text}</div>}<button type="button" className="sp-code-toggle" onClick={() => setShowCode(value => !value)}><span className="material-symbols-outlined">{showCode ? "expand_less" : "code"}</span>{showCode ? "Hide code workspace" : "Paste or write your solution"}</button>{showCode && <form className="sp-solution-form" onSubmit={reviewSolutionSubmit}><label>Your solution <span>Paste code or write pseudocode</span></label><select className="sp-language-select" value={language} onChange={e => { setLanguage(e.target.value); setSolution(TEMPLATES[e.target.value]?.[selected?.title] || "") }}><option>JavaScript</option><option>Python</option><option>Java</option><option>C++</option></select><button type="button" className="sp-template-button" onClick={loadTemplate}>Load starter template</button><textarea value={solution} onChange={e => setSolution(e.target.value)} placeholder="Paste your solution here..." rows={9} /><div className="sp-test-cases"><label>Sample test cases <span>These inputs are sent to the code runner</span></label>{testCases.map(test => <div className="sp-test-row" key={test.id}><input placeholder="Input" value={test.input} onChange={e => updateTestCase(test.id, "input", e.target.value)} /><input placeholder="Expected output" value={test.expected} onChange={e => updateTestCase(test.id, "expected", e.target.value)} /></div>)}<button type="button" className="sp-test-add" onClick={() => setTestCases(cases => [...cases, { id: Date.now(), input: "", expected: "" }])}>+ Add test case</button></div><div className="sp-solution-actions"><button className="sp-btn-secondary" type="button" onClick={runSolution}>{running ? "Checking..." : "Run backend check"}</button><button className="sp-btn-secondary" type="submit">{reviewing ? "Reviewing..." : "Review solution"}</button></div>{runResult && <div className={`sp-answer-feedback ${runResult.type}`}><span className="material-symbols-outlined">{runResult.type === 'success' ? 'check_circle' : 'error'}</span><div><strong>{runResult.text}</strong>{runResult.results?.map(test => <div key={test.id} className="sp-run-result"><span>{test.passed ? '✓' : '✕'} Test {test.id}: {test.status}</span>{test.stderr && <small>{test.stderr}</small>}{test.compileOutput && <small>{test.compileOutput}</small>}{test.stdout && <small>Output: {test.stdout}</small>}</div>)}</div></div>}</form>}{showCode && solutionFeedback && <div className={`sp-answer-feedback ${solutionFeedback.type}`}><span className="material-symbols-outlined">{solutionFeedback.type === 'success' ? 'check_circle' : 'lightbulb'}</span>{solutionFeedback.text}</div>}</div></div>}
  </div>
}

function SwipeablePracticeItem({ item, onToggle, onOpenReview, onRemove }) {
  const startX = useRef(null)
  const [offsetX, setOffsetX] = useState(0)
  const isDone = String(item.status || '').toUpperCase() === 'DONE'

  return (
    <div
      className={`sp-practice-item ${isDone ? 'is-done' : ''}`}
      onTouchStart={(e) => {
        startX.current = e.touches[0]?.clientX ?? null
      }}
      onTouchMove={(e) => {
        if (startX.current === null) return
        const dx = (e.touches[0]?.clientX ?? startX.current) - startX.current
        if (Math.abs(dx) > 12) {
          setOffsetX(Math.max(-56, Math.min(56, dx * 0.6)))
        }
      }}
      onTouchEnd={(e) => {
        if (startX.current === null) return
        const dx = (e.changedTouches[0]?.clientX ?? startX.current) - startX.current
        startX.current = null
        setOffsetX(0)
        if (dx > 68) {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try { navigator.vibrate(14) } catch { /* ignore */ }
          }
          onToggle()
        } else if (dx < -68) {
          onOpenReview()
        }
      }}
      style={{
        transform: offsetX ? `translate3d(${offsetX}px, 0, 0)` : undefined,
        transition: offsetX ? 'none' : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <button className="sp-practice-check" onClick={onToggle} aria-label="Toggle solved">
        <span className="material-symbols-outlined">{isDone ? 'check_circle' : 'radio_button_unchecked'}</span>
      </button>
      <button className="sp-practice-copy sp-practice-open-answer" onClick={onOpenReview}>
        <strong>{item.title}</strong>
        <span>{item.topic || 'General practice'} · {item.source} · explain your approach</span>
      </button>
      {item.url && (
        <a href={item.url} target="_blank" rel="noreferrer" className="sp-practice-open">
          <span className="material-symbols-outlined">open_in_new</span>
        </a>
      )}
      <button className="sp-practice-delete" onClick={onRemove} aria-label="Delete question">
        <span className="material-symbols-outlined">delete</span>
      </button>
    </div>
  )
}




















