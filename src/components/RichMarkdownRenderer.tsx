import { useState, type ReactNode } from 'react'

/**
 * Clean up raw LaTeX delimiters ($O(\log n)$, \log_2 n, ^2) that LLMs sometimes emit
 * so mathematical & big-O expressions render cleanly without raw dollar signs or backslashes.
 */
function normalizeMathNotation(input: string): string {
  return input
    .replace(/\[PRACTICE_SUGGESTION:[^\]]*\]/gi, '')
    .replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) => cleanLatexFragment(inner))
    .replace(/\$([^$\n]{1,80})\$/g, (_, inner) => cleanLatexFragment(inner))
    .replace(/\\log_2\b/g, 'log₂')
    .replace(/\\log_\{?10\}?\b/g, 'log₁₀')
    .replace(/\\log\b/g, 'log')
}

function cleanLatexFragment(frag: string): string {
  return frag
    .replace(/\\mathcal\{O\}|\\Theta|\\Omega/g, 'O')
    .replace(/\\log_2/g, 'log₂')
    .replace(/\\log_\{2\}/g, 'log₂')
    .replace(/\\log/g, 'log')
    .replace(/\\times|\\cdot/g, '×')
    .replace(/\\le(?:q)?/g, '≤')
    .replace(/\\ge(?:q)?/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\to|\\rightarrow/g, '→')
    .replace(/\\infty/g, '∞')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/_0\b/g, '₀')
    .replace(/_1\b/g, '₁')
    .replace(/_2\b/g, '₂')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/[{}]/g, '')
    .trim()
}

export function renderRichInline(line: string, keyPrefix: string): ReactNode[] {
  const cleaned = normalizeMathNotation(line)
  const parts = cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g)

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[var(--on-surface)]">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1)
      const isComplexity = /^O\([^)]+\)$/i.test(inner.trim())
      return (
        <code
          key={key}
          className={`mono text-[12px] px-1.5 py-0.5 rounded border ${
            isComplexity
              ? 'bg-[var(--primary-bg)] border-[var(--border-bright)] text-[var(--primary)] font-semibold'
              : 'bg-[var(--surface)]/85 border-[var(--border)] text-[var(--primary)]'
          }`}
        >
          {inner}
        </code>
      )
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic text-[var(--on-surface)]/90">
          {part.slice(1, -1)}
        </em>
      )
    }
    return <span key={key}>{part}</span>
  })
}

function CodeBlockCard({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const lineCount = code.split('\n').length

  function handleCopy() {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--border-bright)]/50 bg-[#0b0f17] shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-2 bg-white/[0.04] border-b border-white/[0.08] text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <span className="inline-flex gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500/70" />
            <span className="w-2 h-2 rounded-full bg-amber-400/70" />
            <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
          </span>
          <span className="mono font-bold uppercase tracking-wider text-[var(--primary)]">
            {lang || 'code'}
          </span>
          <span className="text-[10px] text-slate-400 font-mono">{lineCount} lines</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-slate-200 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[13px]">{copied ? 'check' : 'content_copy'}</span>
          <span>{copied ? 'Copied' : 'Copy code'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] leading-[1.65] mono text-slate-100 m-0">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function parseTableRows(lines: string[]): { headers: string[]; rows: string[][] } | null {
  if (lines.length < 2) return null
  const splitRow = (r: string) =>
    r
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim())

  const headers = splitRow(lines[0])
  const sep = lines[1].trim()
  if (!/^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(sep)) return null

  const rows = lines.slice(2).map(splitRow).filter((r) => r.some((cell) => cell.length > 0))
  return { headers, rows }
}

function renderProseSegment(segment: string, segIdx: number): ReactNode[] {
  const lines = segment.split('\n')
  const nodes: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const raw = lines[i]
    const trimmed = raw.trim()

    if (!trimmed) {
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      nodes.push(<hr key={`hr-${segIdx}-${i}`} className="my-3 border-0 border-t border-[var(--border)]" />)
      i++
      continue
    }

    // Markdown table block
    if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(lines[i + 1].trim())) {
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().includes('|')) {
        tableLines.push(lines[i])
        i++
      }
      const parsed = parseTableRows(tableLines)
      if (parsed) {
        nodes.push(
          <div
            key={`tbl-${segIdx}-${i}`}
            className="my-2.5 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]/65"
          >
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-mid)]/80">
                  {parsed.headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--primary)]"
                    >
                      {renderRichInline(h, `th-${segIdx}-${i}-${hIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsed.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="border-b last:border-b-0 border-[var(--border)]/60 odd:bg-white/[0.01]"
                  >
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-[var(--on-surface)] align-top">
                        {renderRichInline(cell, `td-${segIdx}-${i}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
        continue
      }
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const content = headingMatch[2].replace(/\*\*$/g, '').replace(/^\*\*/g, '')
      nodes.push(
        <div
          key={`h-${segIdx}-${i}`}
          className={`flex items-center gap-2 ${nodes.length > 0 ? 'mt-3.5 pt-2 border-t border-[var(--border)]/45' : 'mt-0.5'} mb-1.5`}
        >
          <span className="w-1 h-4 rounded-full bg-[var(--primary)] shrink-0" />
          <h4
            className={`m-0 font-display font-bold tracking-tight text-[var(--on-surface)] ${
              level <= 2 ? 'text-[14.5px]' : 'text-[13.5px]'
            }`}
          >
            {renderRichInline(content, `hc-${segIdx}-${i}`)}
          </h4>
        </div>
      )
      i++
      continue
    }

    // Blockquote / Callout (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      nodes.push(
        <div
          key={`bq-${segIdx}-${i}`}
          className="my-2 px-3 py-2 rounded-xl border-l-2 border-[var(--primary)] bg-[var(--primary-bg)]/55 text-[12.5px] text-[var(--on-surface)]"
        >
          {renderRichInline(quoteLines.join(' '), `bqc-${segIdx}-${i}`)}
        </div>
      )
      continue
    }

    // Numbered step list (1. ... / 1) ...)
    const numMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/)
    if (numMatch) {
      nodes.push(
        <div key={`ol-${segIdx}-${i}`} className="flex items-start gap-2.5 py-0.5 pl-0.5">
          <span className="mono text-[10.5px] font-bold min-w-[20px] h-5 px-1 rounded-md bg-[var(--primary-bg)] border border-[var(--border-bright)] text-[var(--primary)] inline-flex items-center justify-center shrink-0 mt-0.5">
            {numMatch[1]}
          </span>
          <div className="flex-1 min-w-0 text-[13px] leading-[1.6]">
            {renderRichInline(numMatch[2], `olc-${segIdx}-${i}`)}
          </div>
        </div>
      )
      i++
      continue
    }

    // Bullet list (- ..., * ..., • ...)
    const bulletMatch = raw.match(/^(\s*)([-*•])\s+(.+)$/)
    if (bulletMatch) {
      const indent = bulletMatch[1].length >= 2
      nodes.push(
        <div
          key={`ul-${segIdx}-${i}`}
          className={`flex items-start gap-2 py-0.5 ${indent ? 'pl-5' : 'pl-1'}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] mt-2 shrink-0" />
          <div className="flex-1 min-w-0 text-[13px] leading-[1.6]">
            {renderRichInline(bulletMatch[3], `ulc-${segIdx}-${i}`)}
          </div>
        </div>
      )
      i++
      continue
    }

    // Regular paragraph
    nodes.push(
      <p key={`p-${segIdx}-${i}`} className="m-0 text-[13px] leading-[1.65] text-[var(--on-surface)]/95">
        {renderRichInline(trimmed, `pc-${segIdx}-${i}`)}
      </p>
    )
    i++
  }

  return nodes
}

export default function RichMarkdownRenderer({
  text,
  streaming = false,
}: {
  text: string
  streaming?: boolean
}) {
  const blocks: Array<{ type: 'text'; content: string } | { type: 'code'; lang: string; content: string }> = []
  const regex = /```([a-zA-Z0-9+#_-]*)\n([\s\S]*?)```/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', content: text.slice(lastIndex, match.index) })
    }
    blocks.push({ type: 'code', lang: match[1] || 'code', content: match[2].trimEnd() })
    lastIndex = regex.lastIndex
  }

  // Handle an unclosed fenced code block while live-streaming!
  const remaining = text.slice(lastIndex)
  const unclosedFence = remaining.match(/```([a-zA-Z0-9+#_-]*)\n([\s\S]*)$/)
  if (streaming && unclosedFence && unclosedFence.index !== undefined) {
    if (unclosedFence.index > 0) {
      blocks.push({ type: 'text', content: remaining.slice(0, unclosedFence.index) })
    }
    blocks.push({ type: 'code', lang: unclosedFence[1] || 'code', content: unclosedFence[2] })
  } else if (remaining) {
    blocks.push({ type: 'text', content: remaining })
  }

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {blocks.map((block, bIdx) =>
        block.type === 'code' ? (
          <CodeBlockCard key={`code-${bIdx}`} lang={block.lang} code={block.content} />
        ) : (
          <div key={`txt-${bIdx}`} className="space-y-1.5">
            {renderProseSegment(block.content, bIdx)}
          </div>
        )
      )}
      {streaming && (
        <span
          className="inline-block w-2 h-4 ml-0.5 align-middle rounded-xs bg-[var(--primary)] animate-pulse"
          aria-hidden="true"
        />
      )}
    </div>
  )
}
