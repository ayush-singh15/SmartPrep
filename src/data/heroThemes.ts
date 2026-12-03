export type HeroThemeId =
  | 'loki'
  | 'spiderman'
  | 'ironman'
  | 'thor'
  | 'doom'
  | 'captain'
  | 'panther'

export interface HeroThemeMeta {
  id: HeroThemeId
  name: string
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
    realm: 'Sentinel Shield',
    fxLabel: 'Orbiting shield · Ricochet shockwave',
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
]

export const DEFAULT_HERO_THEME: HeroThemeId = 'loki'

export function isHeroThemeId(value: unknown): value is HeroThemeId {
  return typeof value === 'string' && HERO_THEMES.some((t) => t.id === value)
}
