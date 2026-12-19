// SmartPrep Prisma Client Singleton (Serverless & Fluid Compute Tuned)
// Reuses a single Prisma engine across warm invocations and caps per-instance
// pool size so 1,000+ concurrent requests multiplex cleanly over Neon PgBouncer.

import { PrismaClient } from '@prisma/client'

function buildPooledDatasourceUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  try {
    const parsed = new URL(rawUrl)
    const isPooler = parsed.hostname.includes('-pooler.') || parsed.searchParams.get('pgbouncer') === 'true'
    if (isPooler && !parsed.searchParams.has('pgbouncer')) {
      parsed.searchParams.set('pgbouncer', 'true')
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', isPooler ? '5' : '3')
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20')
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15')
    }
    return parsed.toString()
  } catch {
    return rawUrl
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const tunedUrl = buildPooledDatasourceUrl(process.env.DATABASE_URL)

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(tunedUrl ? { datasources: { db: { url: tunedUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

globalForPrisma.prisma = prisma

export default prisma
