// SmartPrep AI Study Mentor Agent
// Multi-provider LLM engine (Gemini / OpenAI / Groq) with strict timeout,
// live student telemetry grounding, DSA/Debug/Coach modes, and structured fallback.

export type MentorMode = 'dsa' | 'debug' | 'coach'

export interface HistoryTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface StudentContext {
  goalTitle: string
  goalId: string
  currentStageTitle: string | null
  currentStageNumber: number
  totalStages: number
  currentTopics: string[]
  overallPercent: number
  weeklyHours: number
  weeklyTarget: number
  streak: number
  dailyMinutes: number
  weakTopics: string[]
  openPracticeTitles: string[]
}

export interface MentorRequest {
  message: string
  mode: MentorMode
  hintFirst?: boolean
  language?: string
  history?: HistoryTurn[]
  student: StudentContext
}

export interface MentorResult {
  reply: string
  provider: 'gemini' | 'openai' | 'groq' | 'local-fallback'
  model: string
  mode: MentorMode
  suggestedPractice?: { title: string; topic: string } | null
}

const LLM_TIMEOUT_MS = 25_000

type ConfiguredProvider =
  | { provider: 'groq'; model: string }
  | { provider: 'gemini'; model: string }
  | { provider: 'openai'; model: string }

function getConfiguredProviders(): ConfiguredProvider[] {
  const list: ConfiguredProvider[] = []
  if (process.env.GROQ_API_KEY) {
    list.push({ provider: 'groq', model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile' })
  }
  if (process.env.GEMINI_API_KEY) {
    list.push({ provider: 'gemini', model: process.env.GEMINI_MODEL || 'gemini-flash-latest' })
  }
  if (process.env.OPENAI_API_KEY) {
    list.push({ provider: 'openai', model: process.env.OPENAI_MODEL || 'gpt-4o-mini' })
  }
  return list
}

export function getMentorProviderStatus() {
  const providers = getConfiguredProviders()
  if (providers.length > 0) {
    return {
      configured: true,
      provider: providers[0].provider,
      model: providers[0].model,
      availableProviders: providers.map((p) => p.provider),
    }
  }
  return {
    configured: false,
    provider: 'local-fallback' as const,
    model: 'rule-mentor-v2',
    availableProviders: [] as string[],
  }
}

function buildSystemPrompt(req: MentorRequest): string {
  const { student, mode, hintFirst, language = 'JavaScript' } = req
  const telemetry = [
    `Active Career Goal: ${student.goalTitle} (${student.goalId})`,
    `Current Stage: ${student.currentStageTitle ? `Stage ${student.currentStageNumber}/${student.totalStages} — ${student.currentStageTitle}` : 'All stages completed'}`,
    `Stage Topics: ${student.currentTopics.slice(0, 6).join(', ') || 'General CS'}`,
    `Progress: ${student.overallPercent}% overall | ${student.weeklyHours}h/${student.weeklyTarget}h this week | ${student.streak}-day streak`,
    `Weak / Review Topics: ${student.weakTopics.slice(0, 5).join(', ') || 'None flagged yet'}`,
    `Open Practice Queue: ${student.openPracticeTitles.slice(0, 5).join(', ') || 'Empty'}`,
  ].join('\n')

  const modeRules =
    mode === 'dsa'
      ? hintFirst
        ? `MODE: DSA SOCRATIC MENTOR (HINT-FIRST).
- Do NOT dump the full final code unless the student explicitly asks for the full solution.
- Structure cleanly using ### Markdown headings:
  ### 1. Core Pattern & Intuition
  ### 2. Progressive Hints (2 numbered steps)
  ### 3. Target Complexity
  ### 4. Quick Check-In Question`
        : `MODE: DSA & ALGORITHM MENTOR (FULL WALKTHROUGH).
- Solve the problem clearly like a senior FAANG interviewer mentoring a student.
- Structure every solution cleanly using ### Markdown headings, numbered steps, a fenced code block, and a Markdown table:
  ### 1. Core Intuition & Pattern
  (2-3 crisp sentences explaining WHY this pattern fits)
  ### 2. Step-by-Step Approach
  (Numbered steps: 1., 2., 3.)
  ### 3. Clean ${language} Implementation
  (Inside a fenced \`\`\`${language.toLowerCase()} code block, well-commented, handles edge cases)
  ### 4. Complexity Analysis
  | Metric | Optimal | Brute Force | Why |
  | --- | --- | --- | --- |
  | Time | O(...) | O(...) | ... |
  | Space | O(...) | O(...) | ... |
  ### 5. Key Edge Cases & Interview Traps
  (2-3 crisp bullets)`
      : mode === 'debug'
        ? `MODE: CODE DEBUGGER & REVIEWER.
- Structure cleanly using ### Markdown headings:
  ### 1. Exact Root Cause
  ### 2. Concrete Failing Input Trace
  ### 3. Corrected ${language} Code (inside a fenced \`\`\`${language.toLowerCase()} block)
  ### 4. Verification Edge-Case Tests`
        : `MODE: STUDY & CAREER MENTOR.
- Use the student's live progress and weak topics below to give a concrete, realistic study plan, mock interview drill, or concept breakdown.
- Structure with ### Markdown headings, numbered action blocks, and bold time estimates.`

  return `You are **SmartPrep Mentor**, an expert CS & Software Engineering study buddy and technical mentor for engineering students.
You are NOT a generic chatbot — you teach with precision, clarity, and real engineering depth.

STUDENT LIVE TELEMETRY:
${telemetry}

${modeRules}

FORMATTING & CLARITY RULES:
- Keep answers crisp, scannable, and well-structured in Markdown (### headings, **bold** key terms, \`inline code\`, numbered lists, and compact Markdown tables).
- NEVER output raw LaTeX dollar delimiters like $O(\\log n)$ or \\log_2 n — always write clean readable notation like \`O(log n)\`, \`O(n²)\`, \`log₂(n)\`.
- Never fabricate student metrics that aren't in the telemetry above.
- If you recommend a specific practice problem, end with a single line in this exact format:
  [PRACTICE_SUGGESTION: Problem Title | Topic Name]`
}

function extractSuggestion(text: string): { cleanText: string; suggestion: { title: string; topic: string } | null } {
  const match = text.match(/\[PRACTICE_SUGGESTION:\s*([^|\]]+)\|\s*([^\]]+)\]/i)
  if (!match) return { cleanText: text.trim(), suggestion: null }
  const cleanText = text.replace(match[0], '').trim()
  return {
    cleanText,
    suggestion: { title: match[1].trim(), topic: match[2].trim() },
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = LLM_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

let cachedDiscoveredGeminiModel: { model: string; expiresAt: number } | null = null

async function discoverActiveGeminiModel(apiKey: string): Promise<string | null> {
  if (cachedDiscoveredGeminiModel && cachedDiscoveredGeminiModel.expiresAt > Date.now()) {
    return cachedDiscoveredGeminiModel.model
  }
  const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models', {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey },
  })
  if (!res.ok) return null
  const data = (await res.json()) as {
    models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
  }
  const candidates = (data.models || [])
    .filter(
      (m) =>
        typeof m.name === 'string' &&
        m.name.includes('gemini') &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => m.name!.replace(/^models\//, ''))

  const preferred =
    candidates.find((n) => n.includes('flash') && !n.includes('tts') && !n.includes('image') && !n.includes('audio')) ||
    candidates.find((n) => !n.includes('embedding') && !n.includes('imagen')) ||
    null

  if (preferred) {
    cachedDiscoveredGeminiModel = { model: preferred, expiresAt: Date.now() + 60 * 60 * 1000 }
  }
  return preferred
}

async function callGeminiOnce(
  apiKey: string,
  model: string,
  systemPrompt: string,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  timeoutMs = 14_000
): Promise<{ ok: true; text: string } | { ok: false; status: number }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
      }),
    },
    timeoutMs
  )
  if (!res.ok) return { ok: false, status: res.status }
  const data = (await res.json()) as any
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || ''
  if (!text.trim()) throw new Error('Empty Gemini response')
  return { ok: true, text }
}

async function callGemini(
  systemPrompt: string,
  req: MentorRequest,
  model: string
): Promise<{ text: string; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY!
  const contents = [
    ...(req.history || []).slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text.slice(0, 3000) }],
    })),
    { role: 'user', parts: [{ text: req.message }] },
  ]

  const fallbackModels = Array.from(
    new Set([model, 'gemini-flash-latest', 'gemini-flash-lite-latest'])
  )

  let lastError = 'Gemini API unavailable'
  for (const candidate of fallbackModels) {
    try {
      const attempt = await callGeminiOnce(apiKey, candidate, systemPrompt, contents, 14_000)
      if (attempt.ok) return { text: attempt.text, modelUsed: candidate }
      lastError = `Gemini API ${attempt.status} (${candidate})`
      // Retry next model on 404 (not found), 429 (rate limit), or 5xx (transient overload)
      if (attempt.status !== 404 && attempt.status !== 429 && attempt.status < 500) {
        throw new Error(lastError)
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = `Gemini API timeout (${candidate})`
        continue
      }
      throw err
    }
  }

  const discovered = await discoverActiveGeminiModel(apiKey)
  if (discovered && !fallbackModels.includes(discovered)) {
    const attempt = await callGeminiOnce(apiKey, discovered, systemPrompt, contents, 12_000)
    if (attempt.ok) return { text: attempt.text, modelUsed: discovered }
    lastError = `Gemini API ${attempt.status} (${discovered})`
  }

  throw new Error(lastError)
}

let cachedDiscoveredGroqModel: { model: string; expiresAt: number } | null = null

async function discoverActiveGroqModel(apiKey: string): Promise<string | null> {
  if (cachedDiscoveredGroqModel && cachedDiscoveredGroqModel.expiresAt > Date.now()) {
    return cachedDiscoveredGroqModel.model
  }
  const res = await fetchWithTimeout(
    'https://api.groq.com/openai/v1/models',
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
    },
    8_000
  )
  if (!res.ok) return null
  const data = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> }
  const excluded = /(whisper|tts|guard|safeguard|prompt-guard|playai|orpheus|embed|vision-preview)/i
  const candidates = (data.data || [])
    .filter((m) => typeof m.id === 'string' && m.active !== false && !excluded.test(m.id))
    .map((m) => m.id!)

  const preferred =
    candidates.find((id) => /llama-4|llama-3\.3-70b/i.test(id)) ||
    candidates.find((id) => /llama-3|qwen|gpt-oss|mixtral|deepseek/i.test(id)) ||
    candidates[0] ||
    null

  if (preferred) {
    cachedDiscoveredGroqModel = { model: preferred, expiresAt: Date.now() + 60 * 60 * 1000 }
  }
  return preferred
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  req: MentorRequest,
  allowGroqDiscovery = false
): Promise<{ text: string; modelUsed: string }> {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...(req.history || []).slice(-8).map((h) => ({ role: h.role, content: h.text.slice(0, 3000) })),
    { role: 'user', content: req.message },
  ]

  const runOnce = async (targetModel: string) => {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: targetModel, messages, temperature: 0.4, max_tokens: 1400 }),
      },
      15_000
    )
    if (!res.ok) return { ok: false as const, status: res.status }
    const data = (await res.json()) as any
    const text = data?.choices?.[0]?.message?.content || ''
    if (!text.trim()) throw new Error('Empty LLM response')
    return { ok: true as const, text }
  }

  const firstModel =
    allowGroqDiscovery && cachedDiscoveredGroqModel && cachedDiscoveredGroqModel.expiresAt > Date.now()
      ? cachedDiscoveredGroqModel.model
      : model

  const first = await runOnce(firstModel)
  if (first.ok) return { text: first.text, modelUsed: firstModel }

  if (allowGroqDiscovery && first.status === 404) {
    const discovered = await discoverActiveGroqModel(apiKey)
    if (discovered && discovered !== firstModel) {
      const retry = await runOnce(discovered)
      if (retry.ok) return { text: retry.text, modelUsed: discovered }
      throw new Error(`LLM API ${retry.status} (${discovered})`)
    }
  }

  throw new Error(`LLM API ${first.status} (${firstModel})`)
}

function buildStructuredFallback(req: MentorRequest): { reply: string; suggestion: { title: string; topic: string } | null } {
  const q = req.message.toLowerCase()
  const { student, mode, language = 'JavaScript' } = req

  // Built-in DSA mentor breakdowns even before an external LLM key is added
  if (q.includes('two sum')) {
    return {
      reply: `**Two Sum — Optimal Hash Map Approach**\n\n**1. Intuition**\nInstead of checking all pairs in O(n²), store each number's index in a hash map as you scan once. For each \`num\`, check if \`target - num\` is already seen.\n\n\`\`\`${language.toLowerCase()}\nfunction twoSum(nums, target) {\n  const seen = new Map()\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i]\n    if (seen.has(need)) return [seen.get(need), i]\n    seen.set(nums[i], i)\n  }\n  return []\n}\n\`\`\`\n\n**Complexity:** Time **O(n)** · Space **O(n)**\n**Edge cases:** Duplicate values (e.g. \`[3,3]\`, target \`6\`), negative numbers.`,
      suggestion: { title: 'Two Sum', topic: 'Arrays & Hashing' },
    }
  }

  if (q.includes('lru') || q.includes('cache')) {
    return {
      reply: `**LRU Cache — O(1) Get & Put**\n\n**1. Intuition**\nCombine a **Hash Map** (O(1) key lookup) with a **Doubly Linked List** (O(1) move-to-front & evict-tail). In JavaScript, \`Map\` preserves insertion order so delete + re-insert keeps the most-recently-used key at the end.\n\n\`\`\`javascript\nclass LRUCache {\n  constructor(capacity) {\n    this.cap = capacity\n    this.map = new Map()\n  }\n  get(key) {\n    if (!this.map.has(key)) return -1\n    const val = this.map.get(key)\n    this.map.delete(key)\n    this.map.set(key, val)\n    return val\n  }\n  put(key, val) {\n    if (this.map.has(key)) this.map.delete(key)\n    this.map.set(key, val)\n    if (this.map.size > this.cap) {\n      const oldest = this.map.keys().next().value\n      this.map.delete(oldest)\n    }\n  }\n}\n\`\`\`\n\n**Complexity:** Time **O(1)** per op · Space **O(capacity)**`,
      suggestion: { title: 'LRU Cache', topic: 'Core Backend DSA' },
    }
  }

  if (/(polynomial|linked\s*list|linkedlist)/i.test(q)) {
    const cLanguage = language === 'C++' ? 'cpp' : language.toLowerCase()
    const code =
      language === 'C'
        ? `typedef struct Node {\n  int coefficient;\n  int exponent;\n  struct Node *next;\n} Node;\n\nNode *insertTerm(Node *head, int coefficient, int exponent) {\n  Node *node = malloc(sizeof(Node));\n  node->coefficient = coefficient;\n  node->exponent = exponent;\n  node->next = head;\n  return node;\n}`
        : language === 'Python'
          ? `class Node:\n    def __init__(self, coefficient, exponent):\n        self.coefficient = coefficient\n        self.exponent = exponent\n        self.next = None\n\ndef add_term(head, coefficient, exponent):\n    node = Node(coefficient, exponent)\n    node.next = head\n    return node`
          : `typedef struct Node {\n  int coefficient;\n  int exponent;\n  struct Node *next;\n} Node;\n\nNode *insertTerm(Node *head, int coefficient, int exponent) {\n  Node *node = malloc(sizeof(Node));\n  node->coefficient = coefficient;\n  node->exponent = exponent;\n  node->next = head;\n  return node;\n}`
    return {
      reply: `**Polynomial Using a Linked List (${language})**\n\nRepresent every term as a node containing a coefficient, exponent, and pointer to the next term. Store terms in descending exponent order; when exponents match, combine their coefficients.\n\n**Core algorithm**\n1. Create one linked list for each polynomial.\n2. Compare the current exponents from both lists.\n3. Copy the larger exponent term to the result.\n4. If exponents match, add coefficients and store the sum.\n5. Append remaining terms.\n\n\`\`\`${cLanguage}\n${code}\n\`\`\`\n\n**Complexity:** Addition is **O(m + n)** time and **O(m + n)** space.\n\nFor a complete C program, ask: **“Give me a complete C program to add two polynomials using linked lists.”**`,
      suggestion: { title: 'Polynomial Addition Using Linked Lists', topic: 'Linked Lists' },
    }
  }

  if (mode === 'debug') {
    return {
      reply: `**Code Debug Checklist**\n\nTo give you full line-by-line LLM debugging for arbitrary code, add a \`GEMINI_API_KEY\`, \`OPENAI_API_KEY\`, or \`GROQ_API_KEY\` in your Vercel Environment Variables.\n\nMeanwhile, check these 3 high-frequency bug traps:\n- **Off-by-one boundaries**: \`i < n\` vs \`i <= n\`, or \`right = nums.length - 1\`\n- **Mutating shared state / references** inside loops or recursion\n- **Missing base case** for empty arrays, \`null\`, or single-element inputs`,
      suggestion: null,
    }
  }

  const focusTopic = student.weakTopics[0] || student.currentTopics[0] || 'Arrays & Hashing'
  return {
    reply: `**SmartPrep Mentor (${student.goalTitle})**\n\nYou're currently on **${student.currentStageTitle || student.goalTitle}** (${student.overallPercent}% complete · ${student.streak}-day streak).\n\n**Recommended next 45-minute block:**\n- **20 min:** Deep review of **${focusTopic}** — write out the core pattern from memory.\n- **25 min:** Solve 1 medium problem and write a 3-line complexity explanation.\n\n*Tip: Add \`GEMINI_API_KEY\`, \`OPENAI_API_KEY\`, or \`GROQ_API_KEY\` on Vercel to unlock full live LLM problem-solving for any DSA or system-design question.*`,
    suggestion: { title: student.openPracticeTitles[0] || 'Valid Parentheses', topic: focusTopic },
  }
}

export async function runMentorAgent(req: MentorRequest): Promise<MentorResult> {
  const providers = getConfiguredProviders()
  const systemPrompt = buildSystemPrompt(req)

  for (const target of providers) {
    try {
      let raw = ''
      let modelUsed = target.model
      if (target.provider === 'groq') {
        const groqRes = await callOpenAICompatible(
          'https://api.groq.com/openai/v1/chat/completions',
          process.env.GROQ_API_KEY!,
          target.model,
          systemPrompt,
          req,
          true
        )
        raw = groqRes.text
        modelUsed = groqRes.modelUsed
      } else if (target.provider === 'gemini') {
        const geminiRes = await callGemini(systemPrompt, req, target.model)
        raw = geminiRes.text
        modelUsed = geminiRes.modelUsed
      } else if (target.provider === 'openai') {
        const openaiRes = await callOpenAICompatible(
          'https://api.openai.com/v1/chat/completions',
          process.env.OPENAI_API_KEY!,
          target.model,
          systemPrompt,
          req,
          false
        )
        raw = openaiRes.text
        modelUsed = openaiRes.modelUsed
      }

      const { cleanText, suggestion } = extractSuggestion(raw)
      return {
        reply: cleanText,
        provider: target.provider,
        model: modelUsed,
        mode: req.mode,
        suggestedPractice: suggestion,
      }
    } catch (err) {
      console.warn(`Mentor LLM (${target.provider}) failed, trying next provider:`, err)
    }
  }

  const fb = buildStructuredFallback(req)
  return {
    reply: fb.reply,
    provider: 'local-fallback',
    model: 'rule-mentor-v2',
    mode: req.mode,
    suggestedPractice: fb.suggestion,
  }
}

// ============================================
// REAL-TIME SSE TOKEN STREAMING
// ============================================

async function streamOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  req: MentorRequest,
  allowGroqDiscovery: boolean,
  onDelta: (chunk: string) => void
): Promise<{ fullText: string; modelUsed: string }> {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...(req.history || []).slice(-8).map((h) => ({ role: h.role, content: h.text.slice(0, 3000) })),
    { role: 'user', content: req.message },
  ]

  const tryModel = async (targetModel: string) => {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: targetModel, messages, temperature: 0.4, max_tokens: 1500, stream: true }),
      },
      18_000
    )
    return res
  }

  let targetModel =
    allowGroqDiscovery && cachedDiscoveredGroqModel && cachedDiscoveredGroqModel.expiresAt > Date.now()
      ? cachedDiscoveredGroqModel.model
      : model

  let res = await tryModel(targetModel)
  if (!res.ok && allowGroqDiscovery && res.status === 404) {
    const discovered = await discoverActiveGroqModel(apiKey)
    if (discovered && discovered !== targetModel) {
      targetModel = discovered
      res = await tryModel(targetModel)
    }
  }

  if (!res.ok || !res.body) {
    throw new Error(`Stream API ${res.status} (${targetModel})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let fullText = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (payload === '[DONE]') continue
      try {
        const parsed = JSON.parse(payload)
        const delta = parsed?.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta.length > 0) {
          fullText += delta
          onDelta(delta)
        }
      } catch {
        // Ignore partial SSE lines
      }
    }
  }

  if (!fullText.trim()) throw new Error('Empty stream response')
  return { fullText, modelUsed: targetModel }
}

export async function streamMentorAgent(
  req: MentorRequest,
  onDelta: (chunk: string) => void
): Promise<MentorResult> {
  const providers = getConfiguredProviders()
  const systemPrompt = buildSystemPrompt(req)

  for (const target of providers) {
    if (target.provider === 'groq' || target.provider === 'openai') {
      let emitted = false
      try {
        const endpoint =
          target.provider === 'groq'
            ? 'https://api.groq.com/openai/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions'
        const key = target.provider === 'groq' ? process.env.GROQ_API_KEY! : process.env.OPENAI_API_KEY!
        const streamed = await streamOpenAICompatible(
          endpoint,
          key,
          target.model,
          systemPrompt,
          req,
          target.provider === 'groq',
          (chunk) => {
            emitted = true
            onDelta(chunk)
          }
        )
        const { cleanText, suggestion } = extractSuggestion(streamed.fullText)
        return {
          reply: cleanText,
          provider: target.provider,
          model: streamed.modelUsed,
          mode: req.mode,
          suggestedPractice: suggestion,
        }
      } catch (err) {
        console.warn(`Mentor stream (${target.provider}) failed, falling back:`, err)
        if (emitted) break
      }
    }
  }

  // Fallback to non-streaming call (e.g. Gemini or local-fallback) and emit cleanly
  const result = await runMentorAgent(req)
  const words = result.reply.split(/(\s+)/)
  const step = Math.max(4, Math.ceil(words.length / 28))
  for (let i = 0; i < words.length; i += step) {
    onDelta(words.slice(i, i + step).join(''))
  }
  return result
}

// ============================================
// AI MOCK INTERVIEW SIMULATOR
// ============================================

export interface MockInterviewRequest {
  action: 'start' | 'respond' | 'evaluate'
  roundType: 'dsa' | 'system-design' | 'cs-core'
  difficulty: 'Easy' | 'Medium' | 'Hard'
  language?: string
  answer?: string
  history?: HistoryTurn[]
  student: StudentContext
}

export interface InterviewScorecard {
  overallScore: number
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'Needs Practice'
  breakdown: {
    problemSolving: number
    complexity: number
    edgeCases: number
    communication: number
  }
  strengths: string[]
  improvements: string[]
  recommendedTopic: string
}

export async function runMockInterviewAgent(req: MockInterviewRequest): Promise<{
  reply: string
  provider: string
  model: string
  scorecard?: InterviewScorecard | null
}> {
  const roundLabel =
    req.roundType === 'dsa'
      ? 'DSA & Coding Interview'
      : req.roundType === 'system-design'
        ? 'Backend & System Design Interview'
        : 'CS Core Viva (OS, DBMS, CN, OOP)'

  if (req.action === 'evaluate') {
    const evalPrompt = `Evaluate my complete mock interview transcript above for this ${req.difficulty} ${roundLabel}.
Return ONLY a valid JSON object (no markdown fences) with this exact shape:
{"overallScore": 82, "verdict": "Hire", "breakdown": {"problemSolving": 85, "complexity": 80, "edgeCases": 78, "communication": 85}, "strengths": ["...", "..."], "improvements": ["...", "..."], "recommendedTopic": "...", "summaryMarkdown": "### Interviewer Debrief\\n..."}`

    const mentorRes = await runMentorAgent({
      message: evalPrompt,
      mode: 'coach',
      language: req.language || 'JavaScript',
      history: [...(req.history || []), ...(req.answer ? [{ role: 'user' as const, text: req.answer }] : [])],
      student: req.student,
    })

    try {
      const jsonMatch = mentorRes.reply.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        const clamp = (n: unknown, def = 72) => Math.max(0, Math.min(100, Math.round(Number(n) || def)))
        const overall = clamp(parsed.overallScore, 75)
        const verdict: InterviewScorecard['verdict'] =
          overall >= 85 ? 'Strong Hire' : overall >= 72 ? 'Hire' : overall >= 58 ? 'Lean Hire' : 'Needs Practice'
        const scorecard: InterviewScorecard = {
          overallScore: overall,
          verdict,
          breakdown: {
            problemSolving: clamp(parsed?.breakdown?.problemSolving, overall),
            complexity: clamp(parsed?.breakdown?.complexity, overall - 4),
            edgeCases: clamp(parsed?.breakdown?.edgeCases, overall - 6),
            communication: clamp(parsed?.breakdown?.communication, overall + 2),
          },
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3).map(String) : ['Clear structured thinking'],
          improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 3).map(String) : ['State time & space complexity explicitly'],
          recommendedTopic: String(parsed.recommendedTopic || req.student.weakTopics[0] || 'Arrays & Hashing'),
        }
        return {
          reply: String(parsed.summaryMarkdown || `### Hiring Committee Verdict: **${verdict}** (${overall}/100)`),
          provider: mentorRes.provider,
          model: mentorRes.model,
          scorecard,
        }
      }
    } catch {
      // Fall through to deterministic heuristic scorecard
    }

    const combinedLen = [...(req.history || []).filter((h) => h.role === 'user').map((h) => h.text), req.answer || ''].join(' ').length
    const baseScore = Math.min(88, Math.max(52, 55 + Math.round(combinedLen / 28)))
    return {
      reply: `### Interviewer Debrief\nSolid effort across the **${req.difficulty} ${roundLabel}** round. Review the scorecard breakdown below and drill the recommended topic next.`,
      provider: mentorRes.provider,
      model: mentorRes.model,
      scorecard: {
        overallScore: baseScore,
        verdict: baseScore >= 75 ? 'Hire' : 'Lean Hire',
        breakdown: {
          problemSolving: baseScore,
          complexity: Math.max(45, baseScore - 5),
          edgeCases: Math.max(45, baseScore - 8),
          communication: Math.min(95, baseScore + 4),
        },
        strengths: ['Engaged directly with interviewer prompts', 'Structured problem decomposition'],
        improvements: ['State big-O time & space complexity upfront', 'Call out boundary/empty-input edge cases early'],
        recommendedTopic: req.student.weakTopics[0] || req.student.currentTopics[0] || 'Data Structures',
      },
    }
  }

  const promptMessage =
    req.action === 'start'
      ? `Act as a friendly but rigorous senior technical interviewer conducting a ${req.difficulty} ${roundLabel} tailored to a ${req.student.goalTitle} candidate (preferred language: ${req.language || 'JavaScript'}, weak/focus areas: ${req.student.weakTopics.slice(0, 3).join(', ') || 'core fundamentals'}). Present ONE realistic interview problem clearly with ### Problem Statement, constraints/context, and ask me to walk through my initial approach before coding. Do NOT reveal the solution.`
      : `Continue acting as my technical interviewer in this ${req.difficulty} ${roundLabel}. Evaluate my latest response ("${req.answer || ''}") briefly in 2 sentences, then ask ONE sharp follow-up question (probing complexity, trade-offs, scalability, or an edge case) without giving away the full answer.`

  const res = await runMentorAgent({
    message: promptMessage,
    mode: 'coach',
    language: req.language || 'JavaScript',
    history: req.history || [],
    student: req.student,
  })

  return {
    reply: res.reply,
    provider: res.provider,
    model: res.model,
    scorecard: null,
  }
}
