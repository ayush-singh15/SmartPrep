import { useNavigate } from 'react-router-dom'
import { useApp } from '../hooks/AppContext'
import BrandLogo from '../components/BrandLogo'
import LiveStudyPulse from '../components/LiveStudyPulse'

const PILLARS = [
  { icon: 'route', tone: 'sp-pillar-doom', title: 'Know what to learn', desc: 'A forged, prerequisite-first path from your current level to the role you want.' },
  { icon: 'account_tree', tone: 'sp-pillar-loki', title: 'Branch your weekly plan', desc: 'Turn a big career goal into living timeline milestones and focused study sessions.' },
  { icon: 'bolt', tone: 'sp-pillar-thor', title: 'Charge your momentum', desc: 'Track skills, streaks, and verified practice sparks without another spreadsheet.' },
]

const OUTCOMES = ['Choose a career direction', 'Get a prerequisite-first roadmap', 'Build a steady study habit', 'Know your next best step']

const TIMELINE_LANES = ['Goal selected', 'Skills mapped', 'Practice verified', 'Next step unlocked']

export default function Landing() {
  const navigate = useNavigate()
  const { profile, user, auth, progress } = useApp()
  const firstName = (user?.name || auth?.name || profile?.name || 'student').split(' ')[0]

  return (
    <div className="sp-home">
      <section className="sp-home-hero">
        <div className="sp-home-hero-copy">
          <div className="sp-eyebrow"><span className="sp-eyebrow-dot" /> Built for students who want a direction</div>
          <h1>Stop guessing.<br /><span>Start preparing.</span></h1>
          <p className="sp-home-lede">SmartPrep helps you turn a career target into a practical plan — what to learn, what to practise, and what to do next.</p>
          <div className="sp-home-actions">
            <button className="sp-btn-primary sp-home-primary" onClick={() => navigate('/dashboard')}>Open my workspace <span className="material-symbols-outlined">arrow_forward</span></button>
            <button className="sp-btn-secondary sp-home-secondary" onClick={() => navigate('/how-it-works')}>See how it works</button>
          </div>
          <div className="sp-home-note"><span className="material-symbols-outlined">check_circle</span> Your workspace is ready, {firstName} · {progress?.overallPercent || 0}% complete</div>
        </div>

        <div className="sp-home-preview sp-reveal sp-stagger-2" aria-label="SmartPrep workspace preview">
          <div className="sp-preview-top"><BrandLogo size={24} compact /><span className="sp-preview-status"><i /> on track</span></div>
          <div className="sp-preview-label">This week</div>
          <div className="sp-preview-heading">Build your backend foundation</div>
          <div className="sp-preview-progress"><div><span>Weekly progress</span><strong>62%</strong></div><div className="progress-track"><div className="progress-fill" style={{ width: '62%' }} /></div></div>
          <div className="sp-preview-list"><div><span className="material-symbols-outlined done">check_circle</span><span>HTTP & REST fundamentals</span><b>Done</b></div><div><span className="material-symbols-outlined current">play_circle</span><span>Build an Express API</span><b className="now">Today</b></div><div><span className="material-symbols-outlined next">radio_button_unchecked</span><span>Persist data with a database</span><b>Next</b></div></div>
          <div className="sp-preview-footer"><span className="material-symbols-outlined">lightbulb</span><span><strong>Smart next step</strong><br />Finish the API exercise before moving on.</span></div>
        </div>
      </section>

      <LiveStudyPulse variant="landing" />

      <section className="sp-home-section sp-timeline-section">
        <div className="sp-section-intro">
          <span className="sp-eyebrow"><span className="sp-eyebrow-dot" /> Your preparation timeline</span>
          <h2>Turn scattered effort into one sacred path.</h2>
          <p>SmartPrep weaves your career branches—goal, roadmap, practice, and mastery—into one living timeline so every session moves you forward.</p>
        </div>
        <div className="sp-timeline-orbit">
          <svg className="sp-timeline-svg" viewBox="0 0 720 300" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="sp-trunk-grad" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="var(--doom-emerald)" stopOpacity="0.2" />
                <stop offset="50%" stopColor="var(--timeline-gold)" stopOpacity="0.95" />
                <stop offset="100%" stopColor="var(--thor-cobalt)" stopOpacity="0.25" />
              </linearGradient>
            </defs>
            {/* Central Sacred Timeline trunk */}
            <path d="M 16 150 C 170 150, 240 150, 360 150 C 480 150, 550 150, 704 150" stroke="url(#sp-trunk-grad)" strokeWidth="3" fill="none" className="sp-branch-trunk" />
            {/* Loki-inspired branching paths to each career milestone */}
            <path d="M 360 150 C 275 150, 225 62, 110 52" stroke="var(--doom-emerald)" strokeWidth="2.2" fill="none" className="sp-branch-path" />
            <path d="M 360 150 C 445 150, 495 62, 610 52" stroke="var(--timeline-gold)" strokeWidth="2.2" fill="none" className="sp-branch-path" />
            <path d="M 360 150 C 275 150, 225 238, 110 248" stroke="var(--thor-cobalt)" strokeWidth="2.2" fill="none" className="sp-branch-path" />
            <path d="M 360 150 C 445 150, 495 238, 610 248" stroke="var(--terracotta)" strokeWidth="2.2" fill="none" className="sp-branch-path" />
            {/* Secondary hairline multiverse branches */}
            <path d="M 245 110 C 215 95, 195 118, 162 108" stroke="var(--doom-emerald)" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
            <path d="M 475 110 C 505 95, 528 118, 560 108" stroke="var(--timeline-gold)" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
            <path d="M 475 190 C 510 206, 535 186, 572 198" stroke="var(--thor-cobalt)" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
          </svg>
          <div className="sp-timeline-core">
            <span className="material-symbols-outlined">account_tree</span>
            <strong>SmartPrep</strong>
            <small>Active path</small>
          </div>
          {TIMELINE_LANES.map((lane, index) => (
            <div className={`sp-timeline-node sp-timeline-node-${index + 1}`} key={lane}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <b>{lane}</b>
            </div>
          ))}
        </div>
        <div className="sp-pillar-grid">
          {PILLARS.map(p => (
            <article className={`sp-pillar ${p.tone}`} key={p.title}>
              <span className="material-symbols-outlined">{p.icon}</span>
              <h3>{p.title}</h3>
              <p>{p.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="sp-home-split"><div><span className="sp-eyebrow">From ambition to action</span><h2>Your goal deserves more than a bookmark.</h2><p>Whether you are targeting placements, backend development, full-stack work, or AI/ML, SmartPrep keeps your preparation in one place and gives every session a purpose.</p><button className="sp-text-link" onClick={() => navigate('/goals')}>Explore career goals <span className="material-symbols-outlined">arrow_forward</span></button></div><div className="sp-outcome-card">{OUTCOMES.map((item, i) => <div key={item}><span>0{i + 1}</span><p>{item}</p><span className="material-symbols-outlined">check</span></div>)}</div></section>
    </div>
  )
}
