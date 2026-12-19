import type { HeroThemeId } from './heroThemes'

export interface DevMeme {
  tag: string
  line: string
  punchline: string
}

export const HERO_DEV_MEMES: Record<HeroThemeId, string[]> = {
  loki: [
    'git push --force origin sacred-timeline',
    'I have been debugging… for THIRTY MINUTES!',
    'Glorious purpose: turning O(n²) into O(n) in one PR.',
  ],
  spiderman: [
    'With great async comes great await.',
    'My spider-sense is tingling… someone forgot the null check.',
    'Friendly neighborhood full-stack engineer debugging CSS at 2 AM.',
  ],
  ironman: [
    '// Works on my Stark cluster. Ship it.',
    'JARVIS, explain why this recursive call blew the stack.',
    'Genius, billionaire, playboy, senior backend architect.',
  ],
  thor: [
    'Whoever holds this keyboard, if they write clean tests, shall deploy to prod.',
    'Bring me… ONE WORKING REGEX!',
    'Lightning strikes faster than my CI/CD pipeline.',
  ],
  doom: [
    'O(n²) is beneath Doom. Refactor it.',
    'All bugs bow before strict TypeScript.',
    'Doom does not ask ChatGPT twice.',
  ],
  captain: [
    'I can refactor this all day.',
    'Language! Watch that `any` type in production.',
    'On your left… another edge case you forgot to handle.',
  ],
  panther: [
    'Wakanda forever. Also, zero-downtime migrations forever.',
    'Absorb the stack trace. Return clean JSON.',
    'In times of outage, the wise add Redis caching.',
  ],
  moonknight: [
    'Me at 11 AM: senior engineer. Me at 2 AM: who wrote this?!',
    'Checking `git blame`… oh, it was me.',
    'Embrace the dark mode — bugs fear the moonlight.',
  ],
  wanda: [
    'No more `undefined is not a function`.',
    'I bent reality so the div centered on the first try.',
    'Chaos magic is just multithreading without a mutex.',
  ],
  blackwidow: [
    'Two failed builds? Cute. Now watch a clean hotfix.',
    'No edge case escapes my test suite.',
    'Red in my ledger… and red in my failed unit tests.',
  ],
  hawkeye: [
    'Never miss a semicolon. Well, JS doesn’t care—still.',
    '100% test coverage. Bullseye.',
    'One clean commit, zero rollbacks.',
  ],
  antman: [
    'Microservices? I prefer nano-functions.',
    'Small daily commits scale to massive offers.',
    'Shrinking bundle size from 2 MB to 26 kB gzip!',
  ],
  batman: [
    'It’s not who I am underneath, it’s my LeetCode streak that defines me.',
    'Why do we fall? So we can read the stderr log and try again.',
    'Gotham needs a hero. Prod needs a rollback.',
  ],
  superman: [
    'Up, up, and await!',
    'Kryptonite? Missing environment variables on deploy.',
    'Faster than a speeding query with a B-Tree index.',
  ],
  wonderwoman: [
    'Lasso of Truth: `console.log("HERE 4")` never lies.',
    'Grace under fire. Zero 500s under 1,000 RPS.',
    'Defending the codebase from spaghetti one PR at a time.',
  ],
}

export const DEV_MEMES: DevMeme[] = [
  { tag: 'git blame', line: 'When you find the worst code ever written…', punchline: 'and it was committed by you 3 months ago.' },
  { tag: '404', line: 'Bug fix status:', punchline: 'Fixed 1 bug, unlocked 3 new side quests.' },
  { tag: 'O(1) vibes', line: '“It works on my machine.”', punchline: 'Great, we’re shipping your laptop to production.' },
  { tag: 'CSS', line: 'Spent 45 minutes fighting layout:', punchline: 'Added `min-width: 0` and ascended to another plane.' },
  { tag: 'SQL', line: 'Junior: deletes WHERE clause by accident.', punchline: 'Senior: quietly practices breathing exercises.' },
  { tag: 'regex', line: 'Now you have two problems:', punchline: 'The original bug and a regex nobody can read.' },
  { tag: 'Friday deploy', line: '“Just a quick one-line CSS tweak before weekend.”', punchline: 'Narrator: It was not a quick tweak.' },
  { tag: 'interviews', line: 'Interview: invert a binary tree on a whiteboard.', punchline: 'Actual job: rename button from Submit to Save.' },
]

export const CODE_AMBIENCE_TOKENS = [
  { text: 'O(log n)', top: '12%', left: '7%', delay: '0s' },
  { text: 'async / await', top: '22%', left: '84%', delay: '1.2s' },
  { text: 'git push origin main', top: '68%', left: '6%', delay: '2.1s' },
  { text: '200 OK', top: '76%', left: '86%', delay: '0.7s' },
  { text: 'SELECT * FROM goals', top: '42%', left: '88%', delay: '1.8s' },
  { text: 'const streak = ++days', top: '86%', left: '24%', delay: '2.6s' },
  { text: '=> { return mastery }', top: '14%', left: '46%', delay: '3.0s' },
  { text: '</> // ship it', top: '52%', left: '4%', delay: '1.4s' },
]
