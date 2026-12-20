// SmartPrep 80/20 University Exam Rescue Engine (Multi-Subject Crunch Mode)
// Allocates limited days across multiple subjects using Pareto priority weights:
// focuses on the REAL, specific, high-yield ~20% of syllabus covering ~45-55 / 70 marks.

import { runMentorAgent, StudentContext } from './mentor-agent.js'
import { findUniversitySubjectPreset } from '../data/universities.js'
import { curatePlaylistsWithReasons } from './playlist-engine.js'

export interface RescueSubjectInput {
  name: string
  priority: 'weak' | 'medium' | 'strong'
}

export interface RescueTopic {
  topic: string
  unit: string
  estMinutes: number
  expectedMarks: number
  questionType: '10-Mark PYQ' | '7-Mark Numerical' | '2-Mark Short'
  subTopics?: string[]
  examTip?: string
}

export interface RescueSubjectPlan {
  name: string
  priority: 'weak' | 'medium' | 'strong'
  allocatedHours: number
  allocatedMinutes: number
  estimatedMarksCoverage: string
  mustDoTopics: RescueTopic[]
  skipForNow: string[]
  recommendedPlaylist: {
    title: string
    channelName: string
    url: string
    estimatedHours: number
  } | null
}

export interface RescueDaySlot {
  day: number
  label: string
  isRevisionDay: boolean
  subjects: Array<{
    name: string
    minutes: number
    focusTopics: string[]
    action: string
  }>
}

export interface ExamRescuePlan {
  university: string
  course: string
  totalDays: number
  dailyStudyHours: number
  totalAvailableHours: number
  targetMarks: number
  maxMarks: number
  reservedRevisionDays: number
  subjects: RescueSubjectPlan[]
  days: RescueDaySlot[]
  generatedAt: string
}

const PRIORITY_WEIGHT: Record<'weak' | 'medium' | 'strong', number> = {
  weak: 1.35,
  medium: 1.0,
  strong: 0.72,
}

// Verified, specific, high-frequency university PYQ topics (AKTU / KU / DU standard syllabus)
const REAL_SUBJECT_PYQ_BANK: Array<{
  match: RegExp
  mustDo: Array<{
    topic: string
    unit: string
    expectedMarks: number
    questionType: '10-Mark PYQ' | '7-Mark Numerical' | '2-Mark Short'
    subTopics: string[]
    examTip: string
  }>
  skip: string[]
}> = [
  {
    match: /\b(dstl|discrete\s*struct|discrete\s*math)\b/i,
    mustDo: [
      {
        topic: 'POSET, Hasse Diagram & Lattices',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Drawing Hasse Diagrams', 'Maximal/Minimal & GLB/LUB elements', 'Distributive & Complemented Lattices'],
        examTip: 'Draw clean Hasse diagrams step-by-step after removing self-loops & transitive edges.',
      },
      {
        topic: 'Equivalence Relations & Warshall Transitive Closure',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Reflexive, Symmetric & Transitive checks', 'Equivalence Classes & Partitions', 'Warshall Matrix Closure'],
        examTip: 'Always state the definition of each property before proving with ordered pairs.',
      },
      {
        topic: 'Propositional Logic, Truth Tables & Inference Rules',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Tautology, Contradiction & Contingency', 'PDNF / PCNF Conversion', 'Modus Ponens, Modus Tollens & Predicates'],
        examTip: 'Show every column of the truth table cleanly to guarantee full step marks.',
      },
      {
        topic: 'Groups, Subgroups & Lagrange’s Theorem',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Abelian Group axioms (Closure, Assoc, Identity, Inverse)', 'Cyclic Groups & Generators', 'Lagrange’s Theorem proof'],
        examTip: 'Lagrange’s Theorem and mod-n group tables repeat almost every alternate semester.',
      },
      {
        topic: 'Graph Coloring, Euler/Hamilton Paths & Pigeonhole Principle',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Chromatic Number', 'Euler Circuit vs Hamiltonian Cycle', 'Recurrence Relations (Characteristic Eq)'],
        examTip: 'State the exact degree condition for Eulerian graphs before tracing the cycle.',
      },
    ],
    skip: ['Fuzzy Set membership algebra proofs', 'Historical Russell paradox long theory'],
  },
  {
    match: /\b(m4|math(?:ematics)?[\s-]*(?:iv|4)|bas[\s-]*303)\b/i,
    mustDo: [
      {
        topic: 'Cauchy-Euler & Lagrange’s Linear PDE',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Pp + Qq = R Auxiliary Equations', 'CF + PI for Homogeneous PDEs', 'Grouping & Multiplier Method'],
        examTip: 'Write the auxiliary equation and clearly label C.F. and P.I. separately.',
      },
      {
        topic: 'Separation of Variables (1D Wave & Heat Equation)',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['1D Wave Equation boundary conditions', '1D Heat Equation solution', 'Fourier Sine Series constants'],
        examTip: 'One 10-mark PDE boundary-value problem is virtually guaranteed in Section C.',
      },
      {
        topic: 'Binomial, Poisson & Normal Distribution Numericals',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Mean & Variance formulas', 'Poisson rare-event probability', 'Standard Normal Z-score table lookups'],
        examTip: 'Draw a quick bell curve shading the Z-area to avoid sign mistakes.',
      },
      {
        topic: 'Curve Fitting (Least Squares) & Karl Pearson Correlation',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Straight line y = a + bx', 'Parabola y = a + bx + cx²', 'Correlation Coefficient r & Regression Lines'],
        examTip: 'Tabulate x, y, x², xy neatly—even minor arithmetic slips still get partial credit.',
      },
      {
        topic: 'Chi-Square Test, t-Test & One-Way ANOVA',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Null vs Alternate Hypothesis (H₀/H₁)', 'Degrees of Freedom', 'Goodness of Fit & F-Ratio Table'],
        examTip: 'Always end with the explicit decision sentence: Reject or Accept H₀.',
      },
    ],
    skip: ['Lengthy Bessel / Legendre generating function derivations', 'Rare skewness moment expansion proofs'],
  },
  {
    match: /\b(m1|math(?:ematics)?[\s-]*(?:i|1)|bas[\s-]*103)\b/i,
    mustDo: [
      {
        topic: 'Cayley-Hamilton Theorem, Eigenvalues & Rank of Matrix',
        unit: 'Unit 1',
        expectedMarks: 12,
        questionType: '10-Mark PYQ',
        subTopics: ['Characteristic equation |A − λI| = 0', 'Finding A⁻¹ using Cayley-Hamilton', 'Echelon & Normal form Rank'],
        examTip: 'Highest-scoring backlog chapter—practice 3 Cayley-Hamilton sums cleanly.',
      },
      {
        topic: 'Leibniz Theorem (nth Derivative) & Maclaurin/Taylor Series',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Successive Differentiation', 'Evaluating yₙ(0) recurrence', 'Sin/Cos/Log series expansions'],
        examTip: 'Verify the first 3 terms of yₙ(0) by substituting n = 0, 1, 2.',
      },
      {
        topic: 'Euler’s Theorem on Homogeneous Functions & Jacobians',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['x∂u/∂x + y∂u/∂y = nu', 'Partial derivative chain rule', 'Jacobian & Maxima/Minima (rt − s²)'],
        examTip: 'Always check degree n by replacing (x, y) with (tx, ty) first.',
      },
      {
        topic: 'Beta & Gamma Functions + Double/Triple Integrals',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Γ(n+1) = nΓ(n) & Γ(1/2) = √π', 'B(m,n) = Γ(m)Γ(n)/Γ(m+n)', 'Change of Order of Integration'],
        examTip: 'Sketch the region of integration before flipping dx dy to dy dx.',
      },
      {
        topic: 'Stokes’, Gauss Divergence & Green’s Theorem',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Gradient, Divergence & Curl', 'Line to Surface Integral (Stokes)', 'Surface to Volume Integral (Gauss)'],
        examTip: 'At least one vector-theorem numerical appears in every M1 paper.',
      },
    ],
    skip: ['Epsilon-delta formal continuity proofs', 'Rare curve tracing asymptotic edge cases'],
  },
  {
    match: /\b(m2|math(?:ematics)?[\s-]*(?:ii|2)|bas[\s-]*203)\b/i,
    mustDo: [
      {
        topic: 'Higher-Order Linear ODE (CF + PI Rules)',
        unit: 'Unit 1',
        expectedMarks: 12,
        questionType: '7-Mark Numerical',
        subTopics: ['Auxiliary Equation roots', 'PI for eᵃˣ, sin/cos, xⁿ', 'Variation of Parameters'],
        examTip: 'Write the general solution y = C.F. + P.I. clearly boxed at the end.',
      },
      {
        topic: 'Laplace Transform & Inverse Laplace (Solving ODEs)',
        unit: 'Unit 2',
        expectedMarks: 12,
        questionType: '10-Mark PYQ',
        subTopics: ['First Shifting & Convolution Theorem', 'Partial Fractions for Inverse Laplace', 'Unit Step Function'],
        examTip: 'Memorize the 8 standard Laplace pairs—guarantees 12+ marks cleanly.',
      },
      {
        topic: 'Sequences, Infinite Series & Convergence Tests',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['D’Alembert Ratio Test', 'Cauchy Root Test', 'Raabe’s & Alternating Series Test'],
        examTip: 'Start with Ratio Test; switch to Raabe’s only when the limit equals 1.',
      },
      {
        topic: 'Cauchy-Riemann Equations & Analytic Functions',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['uₓ = vᵧ, uᵧ = −vₓ', 'Milne-Thomson method for f(z)', 'Harmonic Conjugate functions'],
        examTip: 'Check C-R conditions at the origin separately when given piecewise functions.',
      },
      {
        topic: 'Cauchy Integral Formula & Residue Theorem',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Poles & Singularities', 'Laurent Series expansion', 'Contour integration via 2πi ΣRes'],
        examTip: 'Clearly identify which poles lie INSIDE the given circle |z| = R.',
      },
    ],
    skip: ['Long contour indentation lemmas', 'Rare conformal mapping special cases'],
  },
  {
    match: /\b(coa|computer\s*org|bcs[\s-]*302)\b/i,
    mustDo: [
      {
        topic: 'Booth’s Multiplication Algorithm & IEEE 754 Floating-Point',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Signed 2’s complement Arithmetic Shift Right', 'Booth’s step table (A, Q, Q₋₁)', 'IEEE 754 Single Precision (32-bit)'],
        examTip: 'One Booth’s or IEEE 754 numerical is almost guaranteed every COA exam.',
      },
      {
        topic: 'Cache Mapping (Direct, Associative & Set-Associative)',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Tag, Index/Line & Block Offset bit split', 'Hit Ratio & Effective Access Time', 'LRU/FIFO Replacement'],
        examTip: 'Always draw the bit-partition diagram (Tag | Set | Offset) with bit counts.',
      },
      {
        topic: 'Instruction Cycle, Addressing Modes & Hardwired vs Microprogrammed CU',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Fetch-Decode-Execute RTL steps', 'Immediate/Direct/Indirect/Indexed modes', 'Control Unit comparison table'],
        examTip: 'Comparison tables between Hardwired & Microprogrammed CU score full 10 marks fast.',
      },
      {
        topic: 'System Bus, Bus Arbitration & Register Transfer (RTL)',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Daisy Chaining, Polling & Independent Request', 'Common Bus using Multiplexers', 'Arithmetic Micro-operations'],
        examTip: 'Draw neat block diagrams for Daisy Chaining & Bus Arbitration.',
      },
      {
        topic: 'DMA Controller, Interrupts & I/O Interface Modes',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Programmed I/O vs Interrupt-Driven vs DMA', 'Cycle Stealing & Burst Mode', 'Handshaking Signals'],
        examTip: 'Memorize the DMA transfer flowchart (BR, BG, Address, Word Count).',
      },
    ],
    skip: ['Obsolete magnetic tape timing specs', 'Rare RISC legacy pipeline hazards proofs'],
  },
  {
    match: /\b(python|bcc[\s-]*302|bcs[\s-]*302p)\b/i,
    mustDo: [
      {
        topic: 'Strings, Lists, Tuples, Sets & Dictionary Methods',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Mutable vs Immutable types', 'Slicing & List/Dict Comprehension', 'Common built-in methods'],
        examTip: 'Write a 2-line code example + output for every comparison question.',
      },
      {
        topic: 'Functions, Recursion, Lambda, Map, Filter & Reduce',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['*args & **kwargs', 'Factorial/Fibonacci recursion', 'Anonymous lambda with map/filter'],
        examTip: 'Trace one dry-run call stack when explaining recursion.',
      },
      {
        topic: 'File Handling (read/write/seek/tell) & Exception Handling',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['File modes (r, w, a, r+)', 'with open() context manager', 'try / except / else / finally blocks'],
        examTip: 'Always show a clean `try-except-finally` snippet for full marks.',
      },
      {
        topic: 'OOP in Python (Classes, Inheritance & Polymorphism)',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['__init__ & self keyword', 'Single/Multiple/Multilevel Inheritance', 'Method Overriding & Encapsulation'],
        examTip: 'Draw a quick class-arrow diagram alongside your Python snippet.',
      },
      {
        topic: 'NumPy Arrays, Pandas DataFrames & Matplotlib Plotting',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['NumPy reshaping & broadcasting', 'Pandas read_csv & filtering', 'Line/Bar/Scatter charts'],
        examTip: 'Contrast Python List vs NumPy Array speed/memory in a 4-row table.',
      },
    ],
    skip: ['Python 2 vs 3 historical migration trivia', 'Complex Tkinter pixel-grid layout code'],
  },
  {
    match: /\b(tc|technical\s*comm|bas[\s-]*301)\b/i,
    mustDo: [
      {
        topic: '7 Cs of Communication & Barriers to Effective Communication',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Clarity, Conciseness, Coherence, Courtesy', 'Semantic, Psychological & Organizational Barriers', 'Flow of Communication'],
        examTip: 'Use bulleted headings + 1 workplace example per barrier for easy 9/10.',
      },
      {
        topic: 'Technical Report Format, Proposal & Memo Writing',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Structure of a Technical Report', 'Business Proposal sections', 'Inter-office Memo format'],
        examTip: 'Draw the boxed Memo / Letter header layout neatly on the exam sheet.',
      },
      {
        topic: 'Formal Business Letter, Resume & Cover Letter',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Complaint / Inquiry / Order Letter', 'Chronological vs Functional Resume', 'Cover Letter template'],
        examTip: 'Keep margins aligned and include Date, Subject, Salutation & Sign-off.',
      },
      {
        topic: 'Presentation Skills, Kinesics, Proxemics & Group Discussion',
        unit: 'Unit 4',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Body language (Kinesics, Eye Contact, Posture)', 'Proxemics zones', 'GD Do’s & Don’ts'],
        examTip: 'Define Kinesics, Proxemics & Paralanguage clearly—huge 2-mark & 10-mark favorite.',
      },
      {
        topic: 'Active Listening, Note-Taking & Research Paper Structure',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '2-Mark Short',
        subTopics: ['Hearing vs Listening', 'IMRaD Paper Format', 'Citation vs Plagiarism'],
        examTip: 'Include a crisp Hearing vs Listening comparison table.',
      },
    ],
    skip: ['Rare IPA phonetic transcription symbols'],
  },
  {
    match: /\b(ds|dsa|data\s*struct|bcs[\s-]*301)\b/i,
    mustDo: [
      {
        topic: 'Infix to Postfix Conversion, Evaluation & Circular Queue',
        unit: 'Unit 2',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Stack precedence & associativity table', 'Step-by-step trace table', 'Circular Queue front/rear modulo formulas'],
        examTip: 'Trace every pushed/popped symbol in a 3-column table for guaranteed 10/10.',
      },
      {
        topic: 'Singly / Doubly Linked List Operations & Asymptotic Complexity',
        unit: 'Unit 1',
        expectedMarks: 10,
        questionType: '10-Mark PYQ',
        subTopics: ['Insert/Delete at head, middle & tail', 'Polynomial addition via LL', 'Big-O / Omega / Theta notation'],
        examTip: 'Draw pointer boxes & arrows before writing pseudocode.',
      },
      {
        topic: 'Quick Sort, Merge Sort, Heap Sort & Hashing Collision Resolution',
        unit: 'Unit 3',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Dry run pass-by-pass', 'Time/Space complexity table', 'Linear/Quadratic Probing & Chaining'],
        examTip: 'Draw the hash table after each key insertion showing probe counts.',
      },
      {
        topic: 'BST Operations, AVL Tree Rotations (LL/RR/LR/RL) & B-Tree',
        unit: 'Unit 4',
        expectedMarks: 12,
        questionType: '10-Mark PYQ',
        subTopics: ['Inorder / Preorder / Postorder traversal', 'Balance Factor & AVL Rotations', 'B-Tree Insertion & Split'],
        examTip: 'AVL rotation insertion sequence appears almost EVERY single semester.',
      },
      {
        topic: 'BFS/DFS, Kruskal/Prim MST & Dijkstra’s Shortest Path',
        unit: 'Unit 5',
        expectedMarks: 10,
        questionType: '7-Mark Numerical',
        subTopics: ['Adjacency Matrix vs List', 'Minimum Spanning Tree weight total', 'Dijkstra distance table'],
        examTip: 'Show each vertex relaxation step in a clean table with final shortest distance.',
      },
    ],
    skip: ['Threaded binary tree complex deletion proofs', 'Rare sparse matrix 3-tuple trivia'],
  },
]

function buildFallbackSubjectTopics(
  university: string,
  subjectName: string,
  allocatedMinutes: number
): { mustDoTopics: RescueTopic[]; skipForNow: string[] } {
  const cleanName = subjectName.replace(/\[BACKLOG\]/gi, '').trim()

  // 1. Check our verified real PYQ topic bank FIRST (zero generic strings!)
  const realHit = REAL_SUBJECT_PYQ_BANK.find((entry) => entry.match.test(cleanName))
  if (realHit) {
    const perTopicMin = Math.max(30, Math.round(allocatedMinutes / realHit.mustDo.length))
    return {
      mustDoTopics: realHit.mustDo.map((t) => ({
        ...t,
        estMinutes: Math.min(95, perTopicMin),
      })),
      skipForNow: realHit.skip,
    }
  }

  // 2. Check university Unit 1-5 presets
  const preset = findUniversitySubjectPreset(university, cleanName)
  if (preset && preset.units.length > 0) {
    const picked: RescueTopic[] = []
    const skipped: string[] = []
    const perTopicMin = Math.max(30, Math.round(allocatedMinutes / Math.min(5, preset.units.length)))
    preset.units.forEach((u, idx) => {
      if (u.topics[0]) {
        picked.push({
          topic: u.topics[0],
          unit: `Unit ${u.unitNumber}`,
          estMinutes: Math.min(90, perTopicMin),
          expectedMarks: idx < 3 ? 10 : 7,
          questionType: idx < 2 ? '10-Mark PYQ' : idx < 4 ? '7-Mark Numerical' : '2-Mark Short',
          subTopics: u.topics.slice(0, 3),
          examTip: `Prepare neat diagram & solved PYQ example from ${u.title}.`,
        })
      }
      if (u.topics[u.topics.length - 1] && u.topics.length > 2) {
        skipped.push(`Unit ${u.unitNumber}: ${u.topics[u.topics.length - 1]}`)
      }
    })
    return {
      mustDoTopics: picked.slice(0, 5),
      skipForNow: skipped.slice(0, 3),
    }
  }

  // 3. Final clean fallback (still topic-focused, never ugly "Core algorithms/derivations")
  const perTopic = Math.max(35, Math.round(allocatedMinutes / 4))
  return {
    mustDoTopics: [
      { topic: `${cleanName} — Core Architecture & Fundamental Theorems`, unit: 'Unit 1', estMinutes: perTopic, expectedMarks: 10, questionType: '10-Mark PYQ', subTopics: ['Key definitions', 'Labeled block diagram', 'Real-world example'], examTip: 'Use a clean diagram to secure fast step marks.' },
      { topic: `${cleanName} — Primary Method / Algorithm & Solved Example`, unit: 'Unit 2', estMinutes: perTopic, expectedMarks: 12, questionType: '7-Mark Numerical', subTopics: ['Step-by-step procedure', 'Worked example', 'Edge cases'], examTip: 'Practice writing the exact steps from memory.' },
      { topic: `${cleanName} — Key Comparison Tables & Design Trade-offs`, unit: 'Unit 3', estMinutes: perTopic, expectedMarks: 10, questionType: '10-Mark PYQ', subTopics: ['Pros vs cons table', 'Complexity / efficiency metrics'], examTip: 'Examiners award high marks for neat comparison tables.' },
      { topic: `${cleanName} — Top Repeated 2-Mark Definitions & Formulas`, unit: 'Unit 4–5', estMinutes: Math.max(30, Math.round(perTopic * 0.7)), expectedMarks: 14, questionType: '2-Mark Short', subTopics: ['Short definitions', 'Formula sheet recall'], examTip: 'Answer concisely in 2–3 sharp lines.' },
    ],
    skipForNow: [`Rare optional sub-sections not repeated in recent ${university} papers`],
  }
}

export async function generateExamRescuePlan(params: {
  university: string
  course: string
  totalDays: number
  dailyStudyHours: number
  targetMarks: number
  subjects: RescueSubjectInput[]
  student: StudentContext
}): Promise<ExamRescuePlan> {
  const { university, course, totalDays, dailyStudyHours, targetMarks, subjects, student } = params
  const reservedRevisionDays = totalDays >= 5 ? (totalDays >= 12 ? 2 : 1) : 0
  const studyDays = Math.max(1, totalDays - reservedRevisionDays)
  const totalAvailableHours = Math.round(totalDays * dailyStudyHours * 10) / 10
  const studyHoursPool = studyDays * dailyStudyHours

  const totalWeight = subjects.reduce((sum, s) => sum + (PRIORITY_WEIGHT[s.priority] || 1), 0)

  const allocations = subjects.map((s) => {
    const share = (PRIORITY_WEIGHT[s.priority] || 1) / totalWeight
    const hours = Math.max(1.5, Math.round(studyHoursPool * share * 10) / 10)
    return { ...s, allocatedHours: hours, allocatedMinutes: Math.round(hours * 60) }
  })

  // Ask LLM in ONE single fast call to produce specific 80/20 high-yield topics + skip list
  const aiSubjectMap = new Map<string, { mustDoTopics: RescueTopic[]; skipForNow: string[]; coverage: string }>()
  const hasLlm = Boolean(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)

  if (hasLlm) {
    try {
      const subjLines = allocations
        .map((a, i) => `${i + 1}. "${a.name}" (priority: ${a.priority}, time budget: ${a.allocatedHours}h)`)
        .join('\n')
      const prompt = [
        `You are an expert ${university} (${course}) semester exam strategist applying the **80/20 Pareto rule**.`,
        `The student has ONLY **${totalDays} days** (${dailyStudyHours}h/day) to score **${targetMarks}/70 marks** across these subjects:`,
        subjLines,
        `For EACH subject, select the **top 4-5 ultra-specific, REAL named exam topics** (NEVER write vague phrases like "Unit 1-2 definitions" or "Core algorithms/derivations" — write exact named topics like "Cayley-Hamilton Theorem", "POSET & Hasse Diagrams", "Booth's Multiplication Algorithm", "AVL Tree Rotations", "BCNF Normalization", "7 Cs of Communication").`,
        `Include 2-3 exact **subTopics** to learn inside each topic and 1 short **examTip**.`,
        `Also list **2 specific low-ROI topics to SKIP for now**.`,
        `Return ONLY a valid JSON array (no markdown fences, no commentary):`,
        `[{"name":"<exact subject name>","coverage":"45-52 / 70","mustDoTopics":[{"topic":"<exact named topic>","unit":"Unit X","estMinutes":60,"expectedMarks":10,"questionType":"10-Mark PYQ","subTopics":["sub 1","sub 2","sub 3"],"examTip":"short scoring tip"}],"skipForNow":["specific topic 1","specific topic 2"]}]`,
        `Allowed questionType values: "10-Mark PYQ", "7-Mark Numerical", "2-Mark Short".`,
      ].join('\n')

      const aiRes = await runMentorAgent({
        message: prompt,
        mode: 'coach',
        hintFirst: false,
        history: [],
        student,
      })

      const cleanedReply = aiRes.reply.replace(/```json/gi, '').replace(/```/g, '').trim()
      const jsonMatch = cleanedReply.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        if (Array.isArray(parsed)) {
          for (const row of parsed) {
            const key = String(row?.name || '').trim().toLowerCase()
            if (!key || !Array.isArray(row?.mustDoTopics)) continue
            aiSubjectMap.set(key, {
              coverage: String(row?.coverage || `${Math.max(40, targetMarks - 3)}–${Math.min(62, targetMarks + 5)} / 70`),
              mustDoTopics: row.mustDoTopics
                .filter((t: any) => typeof t?.topic === 'string' && !/core algorithms\s*\/\s*derivations/i.test(t.topic))
                .slice(0, 5)
                .map((t: any) => ({
                  topic: String(t.topic).slice(0, 90),
                  unit: String(t?.unit || 'Core Unit').slice(0, 18),
                  estMinutes: Math.max(20, Math.min(180, Number(t?.estMinutes) || 45)),
                  expectedMarks: Math.max(2, Math.min(20, Number(t?.expectedMarks) || 10)),
                  questionType:
                    t?.questionType === '7-Mark Numerical' || t?.questionType === '2-Mark Short'
                      ? t.questionType
                      : '10-Mark PYQ',
                  subTopics: Array.isArray(t?.subTopics)
                    ? t.subTopics.slice(0, 4).map((st: any) => String(st).slice(0, 80))
                    : [],
                  examTip: typeof t?.examTip === 'string' ? t.examTip.slice(0, 140) : undefined,
                })),
              skipForNow: Array.isArray(row?.skipForNow)
                ? row.skipForNow.slice(0, 3).map((x: any) => String(x).slice(0, 90))
                : [],
            })
          }
        }
      }
    } catch {
      // Uses our verified real PYQ bank cleanly
    }
  }

  // Fetch 1 best fast revision / one-shot playlist per subject in parallel (cached 24h!)
  const subjectPlans: RescueSubjectPlan[] = await Promise.all(
    allocations.map(async (alloc) => {
      const cleanAlloc = alloc.name.replace(/\[BACKLOG\]/gi, '').trim().toLowerCase()
      const aiHit =
        aiSubjectMap.get(alloc.name.toLowerCase()) ||
        aiSubjectMap.get(cleanAlloc) ||
        Array.from(aiSubjectMap.entries()).find(([k]) => k.includes(cleanAlloc) || cleanAlloc.includes(k))?.[1]

      const fallback = buildFallbackSubjectTopics(university, alloc.name, alloc.allocatedMinutes)
      let playlistInfo: RescueSubjectPlan['recommendedPlaylist'] = null

      try {
        const list = await curatePlaylistsWithReasons({
          queryTitle: `${alloc.name.replace(/\[BACKLOG\]/gi, '').trim()} one shot`,
          kind: 'UNIVERSITY_EXAM',
          university,
          course,
          dailyStudyHours,
          student,
        })
        if (list[0]) {
          playlistInfo = {
            title: list[0].title,
            channelName: list[0].channelName,
            url: list[0].url,
            estimatedHours: list[0].estimatedHours,
          }
        }
      } catch {
        playlistInfo = {
          title: `${alloc.name} One-Shot Exam Revision`,
          channelName: 'YouTube Search',
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${alloc.name} ${university} one shot revision`)}&sp=EgIQAw%253D%253D`,
          estimatedHours: Math.max(2, Math.round(alloc.allocatedHours * 0.7)),
        }
      }

      return {
        name: alloc.name,
        priority: alloc.priority,
        allocatedHours: alloc.allocatedHours,
        allocatedMinutes: alloc.allocatedMinutes,
        estimatedMarksCoverage: aiHit?.coverage || `${Math.max(40, targetMarks - 3)}–${Math.min(58, targetMarks + 4)} / 70`,
        mustDoTopics: aiHit?.mustDoTopics?.length ? aiHit.mustDoTopics : fallback.mustDoTopics,
        skipForNow: aiHit?.skipForNow?.length ? aiHit.skipForNow : fallback.skipForNow,
        recommendedPlaylist: playlistInfo,
      }
    })
  )

  // Pack subjects deterministically into Day 1 .. Day studyDays (up to 2 subjects/day for anti-burnout)
  const dailyMinsCap = Math.round(dailyStudyHours * 60)
  const remainingTopics = subjectPlans.map((sp) => ({
    plan: sp,
    minsLeft: sp.allocatedMinutes,
    topicIdx: 0,
  }))

  const days: RescueDaySlot[] = []
  let cursor = 0

  for (let d = 1; d <= studyDays; d++) {
    let dayMinsRemaining = dailyMinsCap
    const slots: RescueDaySlot['subjects'] = []
    let safety = 0

    while (dayMinsRemaining >= 30 && safety < remainingTopics.length * 2) {
      safety++
      const pick = remainingTopics[cursor % remainingTopics.length]
      cursor++
      if (pick.minsLeft <= 0) continue

      const chunkMins = Math.min(pick.minsLeft, dayMinsRemaining, slots.length === 0 ? Math.max(90, Math.round(dailyMinsCap * 0.6)) : dayMinsRemaining)
      const topicsToCover: string[] = []
      let tSum = 0
      while (pick.topicIdx < pick.plan.mustDoTopics.length && (tSum < chunkMins || topicsToCover.length === 0)) {
        const t = pick.plan.mustDoTopics[pick.topicIdx]
        topicsToCover.push(`${t.unit}: ${t.topic}`)
        tSum += t.estMinutes
        pick.topicIdx++
      }
      if (topicsToCover.length === 0 && pick.plan.mustDoTopics[0]) {
        topicsToCover.push(`PYQ Drill: ${pick.plan.mustDoTopics[0].topic}`)
      }

      slots.push({
        name: pick.plan.name,
        minutes: chunkMins,
        focusTopics: topicsToCover,
        action: `Watch lecture + write answers for ${Math.max(1, topicsToCover.length)} PYQ topic(s)`,
      })
      pick.minsLeft -= chunkMins
      dayMinsRemaining -= chunkMins

      if (slots.length >= 2) break
    }

    if (slots.length === 0) {
      slots.push({
        name: 'All Subjects Buffer',
        minutes: dailyMinsCap,
        focusTopics: ['Revise weakest topics & formula sheets'],
        action: 'Practice 2-mark definitions & 10-mark diagrams',
      })
    }

    days.push({
      day: d,
      label: `Day ${d}`,
      isRevisionDay: false,
      subjects: slots,
    })
  }

  // Final revision buffer day(s)
  for (let r = 0; r < reservedRevisionDays; r++) {
    const revDay = days.length + 1
    days.push({
      day: revDay,
      label: `Day ${revDay} (Rapid Revision & PYQs)`,
      isRevisionDay: true,
      subjects: subjectPlans.map((sp) => ({
        name: sp.name,
        minutes: Math.max(30, Math.round(dailyMinsCap / Math.max(1, subjectPlans.length))),
        focusTopics: sp.mustDoTopics.slice(0, 2).map((t) => `${t.unit}: ${t.topic}`),
        action: 'Recall diagrams, formulas & repeated 10-mark questions',
      })),
    })
  }

  return {
    university,
    course,
    totalDays,
    dailyStudyHours,
    totalAvailableHours,
    targetMarks,
    maxMarks: 70,
    reservedRevisionDays,
    subjects: subjectPlans,
    days,
    generatedAt: new Date().toISOString(),
  }
}
