# SmartPrep 🎓

> **Your structured learning path to a tech career**

A production-ready student learning and career preparation platform built for B.Tech CSE students. Features personalized roadmaps, practice tracking, progress analytics, AI-powered study guidance, and more.

## ✨ Features

- **🎯 Career Goal Selection** — Choose from 6 curated paths (Backend, Full Stack, AI/ML, Data Engineering, Android, Placement Prep)
- **🗺️ Prerequisite Roadmaps** — Structured 5-7 stage roadmaps with topics, resources, and learning outcomes
- **📊 Progress Tracking** — Weekly hours, streaks, stage completion, overall competency percentage
- **💪 Practice System** — LeetCode-style questions with explanations, code runner (Judge0), and spaced repetition
- **🤖 AI Study Assistant** — Context-aware kernel that gives personalized study plans, recovery schedules, and weak area analysis
- **🏆 Gamification** — XP, badges, streaks, and leaderboards
- **🔐 Secure Authentication** — JWT with httpOnly cookies, refresh tokens, bcrypt password hashing
- **🌙 Dark/Light Theme** — Beautiful terminal-inspired UI with full theme support

## 🏗️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18 + TypeScript + Vite 5 |
| **Styling** | Tailwind CSS 4 + CSS Variables |
| **Routing** | React Router v6 |
| **State** | React Context + localStorage sync |
| **Backend** | Express 4 + TypeScript (Vercel Serverless) |
| **Database** | PostgreSQL + Prisma ORM |
| **Auth** | JWT (jose) + bcryptjs + httpOnly cookies |
| **Validation** | Zod |
| **Code Runner** | Judge0 API |
| **Deployment** | Vercel (Frontend + API) |
| **CI/CD** | GitHub Actions |

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL database (Neon, Supabase, PlanetScale, or local)
- npm or pnpm

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/smartprep.git
cd smartprep
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env.local
```

Edit `.env.local` with your values:

```env
DATABASE_URL="postgresql://user:pass@host:5432/smartprep"
JWT_SECRET="your-32-char-secret-here"
REFRESH_SECRET="your-32-char-refresh-secret-here"
JUDGE0_API_KEY="your-judge0-key"  # Optional, for code runner
```

Generate secrets:
```bash
openssl rand -base64 32
```

### 3. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed with demo data
npm run db:seed
```

### 4. Start Development

```bash
# Start both frontend and backend
npm run dev:full

# Or separately:
npm run dev      # Frontend on http://localhost:5173
npm run server   # Backend on http://localhost:5000
```

### 5. Demo Accounts

After seeding, login with password `smartprep123`:
- **ayush@smartprep.com** — Backend Developer track
- **priya@smartprep.com** — AI/ML Engineer track
- **alex@smartprep.com** — Placement Prep track

## 📁 Project Structure

```
smartprep/
├── api/                    # Vercel serverless API entry point
│   └── index.ts
├── prisma/                 # Database schema & seed
│   ├── schema.prisma
│   └── seed.ts
├── public/                 # Static assets
├── server/                 # Express backend (local dev)
│   ├── index.ts            # Server entry point
│   ├── lib/                # Shared utilities
│   │   ├── prisma.ts       # Prisma singleton
│   │   ├── auth.ts         # JWT & password utilities
│   │   ├── validators.ts   # Zod schemas
│   │   └── api-response.ts # Response helpers
│   ├── middleware/         # Express middleware
│   │   ├── auth.ts         # Authentication middleware
│   │   ├── validation.ts   # Request validation
│   │   └── error-handler.ts # Global error handling
│   ├── routes/             # API route handlers
│   │   ├── auth.ts
│   │   ├── profile.ts
│   │   ├── goals.ts
│   │   ├── roadmap.ts
│   │   ├── progress.ts
│   │   ├── practice.ts
│   │   ├── ai.ts
│   │   ├── diagnostic.ts
│   │   ├── code.ts
│   │   └── system.ts
│   └── services/           # External integrations
│       └── code-runner.ts  # Judge0 integration
├── src/                    # React frontend
│   ├── components/         # Reusable UI components
│   ├── hooks/              # Custom hooks (AppContext)
│   ├── pages/              # Page components
│   ├── services/           # API client & auth
│   ├── utils/              # Utilities
│   ├── data/               # Static data (fallback)
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── .github/workflows/      # CI/CD pipelines
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json
└── README.md
```

## 🛠️ Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start frontend dev server |
| `npm run server` | Start backend dev server |
| `npm run dev:full` | Start both frontend & backend |
| `npm run build` | Build for production |
| `npm run lint` | Run oxlint |
| `npm run typecheck` | Run TypeScript compiler check |
| `npm run test` | Run Vitest tests |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:migrate` | Run migrations (dev) |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Open Prisma Studio |

## 🔐 Authentication Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│   /api/auth │────▶│  PostgreSQL │
│  (React)    │     │  /login     │     │  (Prisma)   │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                    ┌──────▼──────┐
                    │  JWT Access │
                    │  Token (15m)│
                    │  httpOnly   │
                    │  Cookie     │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │  Refresh    │
                    │  Token (7d) │
                    │  httpOnly   │
                    │  Cookie + DB│
                    └─────────────┘
```

## 🗄️ Database Schema Overview

Key models:
- **User** — Authentication, profile, relations
- **Goal** — Career tracks (Backend, Full Stack, AI/ML, etc.)
- **Stage** — Roadmap stages with topics, resources, outcomes
- **Progress** — User progress per goal
- **StageProgress** — Per-stage completion status
- **StudySession** — Logged study time
- **PracticeItem** — User's practice questions
- **PracticeAttempt** — Explanation attempts with quality scoring
- **Gamification** — XP, streaks, badges
- **WeakArea** — Diagnostic-flagged knowledge gaps
- **DiagnosticQuestion/Attempt** — Quiz system

## 🚀 Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables:
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `REFRESH_SECRET`
   - `JUDGE0_API_KEY` (optional)
4. Deploy!

Vercel will:
- Build frontend (`vite build`)
- Deploy API as serverless functions (`api/index.ts`)
- Run Prisma migrations on deploy (via GitHub Actions)

### Manual Production Build

```bash
npm run build
npm run db:migrate:prod
```

## 🔒 Security Checklist

- [x] bcryptjs password hashing (12 rounds)
- [x] JWT with short expiry (15min) + rotation
- [x] httpOnly, secure, sameSite cookies
- [x] Rate limiting on auth endpoints
- [x] Helmet.js security headers
- [x] CORS configured for specific origins
- [x] Zod validation on all inputs
- [x] Prisma parameterized queries (SQL injection prevention)
- [x] Audit logging for sensitive actions

## 🧪 Testing

```bash
# Run tests in watch mode
npm run test

# Run tests once (CI)
npm run test:run

# Open test UI
npm run test:ui
```

## 📝 License

MIT License — feel free to use for learning or production.

## 🤝 Contributing

1. Fork the repo
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 🙏 Acknowledgments

- **Striver** — A2Z DSA Sheet
- **Telusko, CodeWithHarry, Amigoscode** — Educational content
- **Judge0** — Code execution API
- **Vercel** — Hosting platform
- **Prisma** — Database toolkit

---

**Built with ❤️ for B.Tech CSE students targeting industry careers**

*SmartPrep helps you turn a career target into a practical plan — what to learn, what to practise, and what to do next.*