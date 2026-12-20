export type HeroThemeId =
  | 'loki'
  | 'spiderman'
  | 'ironman'
  | 'thor'
  | 'doom'
  | 'captain'
  | 'panther'
  | 'moonknight'
  | 'wanda'
  | 'blackwidow'
  | 'hawkeye'
  | 'antman'
  | 'batman'
  | 'superman'
  | 'wonderwoman'

export interface HeroThemeMeta {
  id: HeroThemeId
  name: string
  universe: 'Marvel' | 'DC'
  realm: string
  fxLabel: string
  icon: string
  primary: string
  accent: string
  glow: string
  quotes: string[]
}

export const HERO_THEMES: HeroThemeMeta[] = [
  {
    id: 'loki',
    name: 'Loki',
    universe: 'Marvel',
    realm: 'Yggdrasil Timeline',
    fxLabel: 'Crown cursor · Timeline branches',
    icon: 'account_tree',
    primary: '#22c55e',
    accent: '#eab308',
    glow: 'rgba(34, 197, 94, 0.35)',
    quotes: [
      'Glorious purpose isn’t handed to you — it’s forged one timeline at a time.',
      'For you. For all of us. Hold the branches steady and finish today’s milestone.',
      'Every branch you master turns chaos into a path you command.',
    ],
  },
  {
    id: 'spiderman',
    name: 'Spider-Man',
    universe: 'Marvel',
    realm: 'Web-Slinger',
    fxLabel: 'Web-shooter cursor · Silk nets',
    icon: 'hub',
    primary: '#ef4444',
    accent: '#2563eb',
    glow: 'rgba(239, 68, 68, 0.35)',
    quotes: [
      'With great consistency comes great mastery. Swing into the next problem.',
      'No matter how many times a tough bug knocks you down, you always get back up.',
      'Leap first, trust your fundamentals, and connect every concept like a web.',
    ],
  },
  {
    id: 'ironman',
    name: 'Iron Man',
    universe: 'Marvel',
    realm: 'Arc Forge',
    fxLabel: 'Arc HUD cursor · Repulsor beams',
    icon: 'radar',
    primary: '#dc2626',
    accent: '#f59e0b',
    glow: 'rgba(56, 189, 248, 0.35)',
    quotes: [
      'Sometimes you gotta run before you can walk. Build, test, iterate.',
      'Part of the journey is the craft — upgrade your stack one commit at a time.',
      'Don’t wait for the perfect moment. Engineer it.',
    ],
  },
  {
    id: 'thor',
    name: 'Thor',
    universe: 'Marvel',
    realm: 'Bifrost Storm',
    fxLabel: 'Mjolnir cursor · Hammer throw & thunder',
    icon: 'bolt',
    primary: '#38bdf8',
    accent: '#6366f1',
    glow: 'rgba(56, 189, 248, 0.38)',
    quotes: [
      'Bring the thunder to every study session — prove you are worthy of the goal.',
      'Your strongest work happens in the storm. Strike the hardest topic first.',
      'Even when the path shakes, summon focus and let lightning clear the way.',
    ],
  },
  {
    id: 'doom',
    name: 'Doctor Doom',
    universe: 'Marvel',
    realm: 'Latverian Forge',
    fxLabel: 'Iron mask cursor · Arcane rune magic',
    icon: 'shield',
    primary: '#10b981',
    accent: '#d4af37',
    glow: 'rgba(16, 185, 129, 0.35)',
    quotes: [
      'Discipline above all. Master the fundamentals, and you command the system.',
      'Mediocrity is a choice; precision is a decree. Leave no weak topic standing.',
      'Willpower bends complexity to order — forge your craft without excuses.',
    ],
  },
  {
    id: 'captain',
    name: 'Captain America',
    universe: 'Marvel',
    realm: 'Sentinel Shield',
    fxLabel: 'Steady shield · Vibranium shockwave',
    icon: 'stars',
    primary: '#2563eb',
    accent: '#ef4444',
    glow: 'rgba(37, 99, 235, 0.35)',
    quotes: [
      'I can do this all day. One more problem, one more step forward.',
      'Stay steady, hold the line, and never trade long-term mastery for shortcuts.',
      'When the syllabus feels heavy, plant your feet and move forward anyway.',
    ],
  },
  {
    id: 'panther',
    name: 'Black Panther',
    universe: 'Marvel',
    realm: 'Vibranium Kinetic',
    fxLabel: 'Claw crest · Kinetic slash & wave',
    icon: 'flare',
    primary: '#a855f7',
    accent: '#e879f9',
    glow: 'rgba(168, 85, 247, 0.38)',
    quotes: [
      'Show them who you are — absorb every setback and release it as kinetic momentum.',
      'In times of pressure, the wise build bridges — and ship real work.',
      'Silent discipline, sharpest execution. Let your progress speak.',
    ],
  },
  {
    id: 'moonknight',
    name: 'Moon Knight',
    universe: 'Marvel',
    realm: 'Lunar Crescent',
    fxLabel: 'Crescent dart · Silver moon slash',
    icon: 'dark_mode',
    primary: '#e2e8f0',
    accent: '#94a3b8',
    glow: 'rgba(226, 232, 240, 0.34)',
    quotes: [
      'Embrace the late-night grind — clarity shines brightest in the quiet hours.',
      'Stay sharp under pressure and cut straight through the noise.',
      'Every focused session brings order out of the chaos.',
    ],
  },
  {
    id: 'wanda',
    name: 'Scarlet Witch',
    universe: 'Marvel',
    realm: 'Velvet Chaos Hex',
    fxLabel: 'Scarlet crown · Chaos magic wisps',
    icon: 'auto_awesome',
    primary: '#f43f5e',
    accent: '#ec4899',
    glow: 'rgba(244, 63, 94, 0.42)',
    quotes: [
      'Rewrite your reality — turn ambition into undeniable skill.',
      'Power belongs to the ones who master their focus, not those who wait.',
      'Shape the outcome you want, one deliberate session at a time.',
    ],
  },
  {
    id: 'blackwidow',
    name: 'Black Widow',
    universe: 'Marvel',
    realm: 'Noir Hourglass',
    fxLabel: 'Hourglass mark · Widow’s Bite sparks',
    icon: 'hourglass_empty',
    primary: '#e11d48',
    accent: '#38bdf8',
    glow: 'rgba(225, 29, 72, 0.4)',
    quotes: [
      'Precision beats speed. Read the problem twice, strike cleanly once.',
      'Stay calm, stay lethal with the fundamentals, and leave no edge case uncovered.',
      'Preparation is your sharpest weapon — nothing catches you off guard.',
    ],
  },
  {
    id: 'hawkeye',
    name: 'Hawkeye',
    universe: 'Marvel',
    realm: 'Bullseye Archer',
    fxLabel: 'Bow reticle · Arrow strike',
    icon: 'gps_fixed',
    primary: '#8b5cf6',
    accent: '#c4b5fd',
    glow: 'rgba(139, 92, 246, 0.36)',
    quotes: [
      'Never miss twice. Lock onto your weakest topic and hit the bullseye.',
      'No superpowers needed — just relentless aim, timing, and repetition.',
      'One clean shot at a time builds an unbeatable streak.',
    ],
  },
  {
    id: 'antman',
    name: 'Ant-Man',
    universe: 'Marvel',
    realm: 'Quantum Pym',
    fxLabel: 'Quantum visor · Pym particle pulse',
    icon: 'blur_circular',
    primary: '#ef4444',
    accent: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.36)',
    quotes: [
      'Small daily wins scale into massive breakthroughs.',
      'Break the biggest problem down to quantum size — then conquer it.',
      'Show up for 25 minutes today; watch how big it compounds.',
    ],
  },
  {
    id: 'batman',
    name: 'Batman',
    universe: 'DC',
    realm: 'Gotham Signal',
    fxLabel: 'Bat-Signal · Batarang sonar',
    icon: 'visibility',
    primary: '#f59e0b',
    accent: '#94a3b8',
    glow: 'rgba(245, 158, 11, 0.34)',
    quotes: [
      'It’s not who you are underneath, it’s what you build and ship that defines you.',
      'Why do we fall? So we can debug the failure and come back stronger.',
      'Out-prepare everyone in the room. Discipline works even when motivation fades.',
    ],
  },
  {
    id: 'superman',
    name: 'Superman',
    universe: 'DC',
    realm: 'Solar Metropolis',
    fxLabel: 'Solar crest · Crimson-gold shockwave',
    icon: 'wb_sunny',
    primary: '#2563eb',
    accent: '#dc2626',
    glow: 'rgba(37, 99, 235, 0.38)',
    quotes: [
      'Rise higher every week — your potential has no ceiling.',
      'True strength is showing up with consistency when nobody is watching.',
      'Lead with clarity, lift your standards, and keep moving upward.',
    ],
  },
  {
    id: 'wonderwoman',
    name: 'Wonder Woman',
    universe: 'DC',
    realm: 'Amazonian Gold',
    fxLabel: 'Golden tiara · Lasso of Truth arc',
    icon: 'workspace_premium',
    primary: '#e11d48',
    accent: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.4)',
    quotes: [
      'Grace under fire, gold in the details — own every challenge in front of you.',
      'Courage isn’t waiting until you feel ready; it’s stepping into the arena today.',
      'Hold your standard high and let your craft shine effortlessly.',
    ],
  },
]

export const DEFAULT_HERO_THEME: HeroThemeId = 'spiderman'

export function isHeroThemeId(value: unknown): value is HeroThemeId {
  return typeof value === 'string' && HERO_THEMES.some((t) => t.id === value)
}
