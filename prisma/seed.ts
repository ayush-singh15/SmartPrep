// SmartPrep Database Seed Script
// Run with: npx prisma db seed

import { PrismaClient, Difficulty, Severity } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const DEMO_PASSWORD = 'smartprep123'

async function main() {
  console.log('🌱 Starting SmartPrep database seed...')

  // Hash password once
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)

  // ============================================
  // CLEAN UP (for development) / IDEMPOTENCY (for production)
  // ============================================
  if (process.env.NODE_ENV === 'production') {
    const existingGoals = await prisma.goal.count()
    if (existingGoals > 0) {
      console.log('ℹ️ Database already seeded, skipping.')
      return
    }
  } else {
    const dbUrl = process.env.DATABASE_URL || ''
    const isRemoteCloudDb = /\.neon\.tech|\.supabase\.co|\.railway\.app/i.test(dbUrl)
    if (isRemoteCloudDb && process.env.ALLOW_SEED_WIPE !== 'true') {
      const existingGoals = await prisma.goal.count()
      if (existingGoals > 0) {
        console.log('🛡️ Remote cloud database detected without ALLOW_SEED_WIPE=true — skipping destructive wipe.')
        return
      }
    }
    console.log('🧹 Cleaning existing data...')
    await prisma.mentorInteraction.deleteMany()
    await prisma.auditLog.deleteMany()
    await prisma.codeExecution.deleteMany()
    await prisma.diagnosticAttempt.deleteMany()
    await prisma.diagnosticQuestion.deleteMany()
    await prisma.weakArea.deleteMany()
    await prisma.gamification.deleteMany()
    await prisma.practiceAttempt.deleteMany()
    await prisma.practiceItem.deleteMany()
    await prisma.activity.deleteMany()
    await prisma.studySession.deleteMany()
    await prisma.stageProgress.deleteMany()
    await prisma.progress.deleteMany()
    await prisma.profile.deleteMany()
    await prisma.refreshToken.deleteMany()
    await prisma.user.deleteMany()
    await prisma.stage.deleteMany()
    await prisma.goal.deleteMany()
  }

  // ============================================
  // GOALS & ROADMAPS
  // ============================================
  console.log('🎯 Creating goals and roadmaps...')

  const goals = await Promise.all([
    // Backend Developer
    prisma.goal.upsert({
      where: { id: 'backend-developer' },
      update: {},
      create: {
        id: 'backend-developer',
        title: 'Backend Developer',
        subtitle: 'Java + Spring Boot',
        icon: 'dns',
        description: 'Master Java, DSA, SQL, and Spring Boot to build robust server-side applications.',
        duration: '6-8 months',
        stagesCount: 7,
        difficulty: Difficulty.INTERMEDIATE,
        implemented: true,
        order: 1,
      },
    }),
    // Full Stack Developer
    prisma.goal.upsert({
      where: { id: 'full-stack' },
      update: {},
      create: {
        id: 'full-stack',
        title: 'Full Stack Developer',
        subtitle: 'React + Node.js',
        icon: 'layers',
        description: 'Combine frontend and backend skills to build complete web applications.',
        duration: '8-10 months',
        stagesCount: 6,
        difficulty: Difficulty.ADVANCED,
        implemented: true,
        order: 2,
      },
    }),
    // AI/ML Engineer
    prisma.goal.upsert({
      where: { id: 'ai-ml' },
      update: {},
      create: {
        id: 'ai-ml',
        title: 'AI/ML Engineer',
        subtitle: 'Python + TensorFlow',
        icon: 'psychology',
        description: 'Learn machine learning, deep learning, and AI model development.',
        duration: '8-12 months',
        stagesCount: 5,
        difficulty: Difficulty.ADVANCED,
        implemented: true,
        order: 3,
      },
    }),
    // Data Engineer
    prisma.goal.upsert({
      where: { id: 'data-engineer' },
      update: {},
      create: {
        id: 'data-engineer',
        title: 'Data Engineer',
        subtitle: 'Python + Spark',
        icon: 'bar_chart',
        description: 'Build data pipelines, work with big data tools and cloud platforms.',
        duration: '6-9 months',
        stagesCount: 5,
        difficulty: Difficulty.INTERMEDIATE,
        implemented: true,
        order: 4,
      },
    }),
    // Android Developer
    prisma.goal.upsert({
      where: { id: 'android-developer' },
      update: {},
      create: {
        id: 'android-developer',
        title: 'Android Developer',
        subtitle: 'Kotlin + Jetpack',
        icon: 'phone_android',
        description: 'Build native Android apps using Kotlin and Jetpack Compose.',
        duration: '5-7 months',
        stagesCount: 5,
        difficulty: Difficulty.INTERMEDIATE,
        implemented: true,
        order: 5,
      },
    }),
    // Placement Preparation
    prisma.goal.upsert({
      where: { id: 'placement-prep' },
      update: {},
      create: {
        id: 'placement-prep',
        title: 'Placement Preparation',
        subtitle: 'DSA + CS Fundamentals',
        icon: 'work',
        description: 'Focused preparation for campus placements with DSA, aptitude, and interview skills.',
        duration: '3-5 months',
        stagesCount: 5,
        difficulty: Difficulty.BEGINNER,
        implemented: true,
        order: 6,
      },
    }),
  ])

  // Backend Developer Roadmap Stages
  const backendStages = [
    {
      id: 'stage-01',
      goalId: 'backend-developer',
      stageNumber: 1,
      code: 'MOD_01',
      title: 'Programming Fundamentals (Java)',
      subtitle: 'JAVA_CORE',
      topics: ['Java syntax', 'Variables and data types', 'Control flow', 'Loops', 'Methods', 'Basic OOP'],
      resources: [
        { type: 'video', title: 'Java for Beginners — Telusko', url: 'https://youtube.com/playlist?list=PLsyeobzWxl7poL9JTVyndKe62ieoN-MZ3' },
        { type: 'book', title: 'Head First Java', url: 'https://www.oreilly.com/library/view/head-first-java/9781491910771/' },
        { type: 'practice', title: 'HackerRank Java Track', url: 'https://www.hackerrank.com/domains/java' },
      ],
      outcome: 'Write basic Java programs and understand syntax and OOP primitives.',
      todayFocus: 'Loops & Methods',
      todayDescription: 'Write 5 small programs using for/while loops and reusable methods.',
      estimatedMinutes: 40,
      estimatedHours: 20,
      order: 1,
    },
    {
      id: 'stage-02',
      goalId: 'backend-developer',
      stageNumber: 2,
      code: 'MOD_02',
      title: 'Object-Oriented Programming',
      subtitle: 'OOP_ARCH',
      topics: ['Classes and objects', 'Inheritance', 'Polymorphism', 'Encapsulation', 'Interfaces', 'Abstraction'],
      resources: [
        { type: 'video', title: 'OOP in Java — CodeWithHarry', url: 'https://youtube.com/playlist?list=PLfqMhTWNBTe0b2nM6JHVCnAkhQRGiZMSJ' },
        { type: 'article', title: 'Java OOP Concepts — GeeksforGeeks', url: 'https://www.geeksforgeeks.org/object-oriented-programming-oops-concept-in-java/' },
        { type: 'practice', title: 'OOP Practice Problems', url: 'https://www.geeksforgeeks.org/java-oops-practice-questions/' },
      ],
      outcome: 'Design class hierarchies using all four OOP pillars.',
      todayFocus: 'Interfaces vs Abstract Classes',
      todayDescription: 'Model a payment system using an interface and an abstract base class.',
      estimatedMinutes: 45,
      estimatedHours: 18,
      order: 2,
    },
    {
      id: 'stage-03',
      goalId: 'backend-developer',
      stageNumber: 3,
      code: 'MOD_03',
      title: 'Data Structures & Algorithms',
      subtitle: 'DSA_ALGORITHMS',
      topics: ['Arrays', 'Strings', 'Linked Lists', 'Stacks', 'Queues', 'Searching', 'Sorting', 'Recursion', 'Trees', 'Basic problem solving'],
      resources: [
        { type: 'video', title: 'Striver A2Z DSA Sheet', url: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2' },
        { type: 'practice', title: 'LeetCode Easy / Medium', url: 'https://leetcode.com/problemset/all/' },
        { type: 'book', title: 'Introduction to Algorithms (CLRS)', url: 'https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/' },
      ],
      outcome: 'Solve standard DSA problems and analyse time/space complexity.',
      todayFocus: 'Arrays & Searching',
      todayDescription: 'Revise array traversal, linear search and binary search. Solve 3 problems.',
      estimatedMinutes: 45,
      estimatedHours: 40,
      order: 3,
    },
    {
      id: 'stage-04',
      goalId: 'backend-developer',
      stageNumber: 4,
      code: 'MOD_04',
      title: 'SQL & Database Basics',
      subtitle: 'SQL_SCHEMAS',
      topics: ['SQL', 'CRUD', 'Joins', 'Normalization', 'PostgreSQL/MySQL'],
      resources: [
        { type: 'article', title: 'SQL Tutorial — W3Schools', url: 'https://www.w3schools.com/sql/' },
        { type: 'practice', title: 'SQLZoo / LeetCode SQL 50', url: 'https://leetcode.com/studyplan/top-sql-50/' },
      ],
      outcome: 'Write SQL queries with joins and design normalized schemas.',
      todayFocus: 'CRUD & Joins',
      todayDescription: 'Create a students/courses schema and practise INNER and LEFT joins.',
      estimatedMinutes: 45,
      estimatedHours: 15,
      order: 4,
    },
    {
      id: 'stage-05',
      goalId: 'backend-developer',
      stageNumber: 5,
      code: 'MOD_05',
      title: 'Git & GitHub',
      subtitle: 'VERSION_CTRL',
      topics: ['Git basics', 'Branching', 'Commits', 'Pull requests', 'Collaboration'],
      resources: [
        { type: 'video', title: 'Git & GitHub Crash Course', url: 'https://youtu.be/RGOj5yH7evk' },
        { type: 'book', title: 'Pro Git (free online book)', url: 'https://git-scm.com/book/en/v2' },
      ],
      outcome: 'Manage code with Git and collaborate through pull requests.',
      todayFocus: 'Branching & Pull Requests',
      todayDescription: 'Create a feature branch, commit, push and open a PR on your own repo.',
      estimatedMinutes: 30,
      estimatedHours: 8,
      order: 5,
    },
    {
      id: 'stage-06',
      goalId: 'backend-developer',
      stageNumber: 6,
      code: 'MOD_06',
      title: 'Spring Boot & REST APIs',
      subtitle: 'SPRING_REST',
      topics: ['Spring Boot', 'REST APIs', 'Controllers', 'Services', 'Repositories', 'Database integration'],
      resources: [
        { type: 'video', title: 'Spring Boot Tutorial — Amigoscode', url: 'https://youtube.com/playlist?list=PLsyeobzWxl7r2uk3hTgLzU7rG1f5T4bZz' },
        { type: 'article', title: 'spring.io Guides', url: 'https://spring.io/guides' },
      ],
      outcome: 'Build a REST API with Spring Boot connected to a database.',
      todayFocus: 'Controllers & Services',
      todayDescription: 'Build a /students CRUD API with a controller, service and repository.',
      estimatedMinutes: 60,
      estimatedHours: 30,
      order: 6,
    },
    {
      id: 'stage-07',
      goalId: 'backend-developer',
      stageNumber: 7,
      code: 'MOD_07',
      title: 'Authentication & Deployment Basics',
      subtitle: 'AUTH_DEPLOY',
      topics: ['Authentication', 'JWT', 'API security', 'Docker basics', 'Cloud deployment basics'],
      resources: [
        { type: 'video', title: 'JWT Auth with Spring Security', url: 'https://youtu.be/KxqlJblhzfI' },
        { type: 'article', title: 'Docker — Getting Started', url: 'https://docs.docker.com/get-started/' },
      ],
      outcome: 'Secure an API with JWT and deploy it using Docker.',
      todayFocus: 'JWT Authentication',
      todayDescription: 'Add login + JWT token validation to your Spring Boot API.',
      estimatedMinutes: 60,
      estimatedHours: 18,
      order: 7,
    },
  ]

  for (const stage of backendStages) {
    await prisma.stage.upsert({
      where: { id: stage.id },
      update: {},
      create: stage,
    })
  }

  // Other goals - shortened roadmaps
  const otherRoadmaps = {
    'full-stack': [
      ['HTML, CSS & Modern JavaScript', ['Semantic HTML5', 'CSS Grid & Flexbox', 'ES6+ Syntax', 'Async/Await & Promises', 'DOM Manipulation']],
      ['React Fundamentals & State Management', ['JSX & Components', 'Props & State', 'useEffect & Hooks', 'React Router v6', 'Context API / Zustand']],
      ['Node.js & Express API Development', ['Node.js Runtime', 'Express Routing', 'Middleware Architecture', 'REST API Design', 'Error Handling']],
      ['Database Integration (SQL & MongoDB)', ['MongoDB & Mongoose', 'PostgreSQL & Prisma ORM', 'Schema Design', 'Aggregation Pipelines', 'Indexing']],
      ['Authentication, Security & CORS', ['JWT Tokens', 'HttpOnly Cookies', 'Bcrypt Hashing', 'CORS Policies', 'Rate Limiting']],
      ['Fullstack Deployment & CI/CD', ['Docker Containers', 'GitHub Actions CI/CD', 'Vercel / Render Deployment', 'Environment Variables', 'Monitoring']],
    ],
    'ai-ml': [
      ['Python & Scientific Computing', ['Python OOP', 'NumPy Arrays & Vectorization', 'Pandas DataFrames', 'Matplotlib & Seaborn', 'Data Cleaning']],
      ['Mathematics for Machine Learning', ['Linear Algebra (Eigenvalues, SVD)', 'Multivariate Calculus (Gradients)', 'Probability & Bayes Theorem', 'Descriptive & Inferential Statistics']],
      ['Classical Machine Learning', ['Linear & Logistic Regression', 'Decision Trees & Random Forests', 'Support Vector Machines', 'k-Means Clustering', 'Evaluation Metrics (ROC-AUC, F1)']],
      ['Deep Learning & Neural Networks', ['Perceptrons & Backpropagation', 'PyTorch / TensorFlow Frameworks', 'Convolutional Networks (CNN)', 'Recurrent Networks (LSTM, GRU)', 'Transfer Learning']],
      ['Transformers & LLM Engineering', ['Self-Attention Mechanism', 'Transformer Architecture', 'Hugging Face Transformers', 'Fine-tuning with LoRA', 'Retrieval Augmented Generation (RAG)']],
    ],
    'data-engineer': [
      ['Advanced SQL & Data Modeling', ['Complex Joins & Window Functions', 'CTEs & Subqueries', 'Star & Snowflake Schemas', 'Database Normalization', 'Indexing Strategies']],
      ['Big Data Processing with PySpark', ['RDDs vs DataFrames', 'PySpark Transformations', 'Spark SQL', 'Partitioning & Shuffling', 'Broadcast Joins']],
      ['ETL Pipelines & Orchestration (Airflow)', ['DAG Construction', 'Airflow Operators & Sensors', 'Task Dependencies', 'Idempotency', 'Backfilling & Retries']],
      ['Streaming Data with Apache Kafka', ['Producers & Consumers', 'Topics & Partitions', 'Consumer Groups', 'Kafka Connect', 'Stream Processing with Faust']],
      ['Cloud Data Warehouses (Snowflake / BigQuery)', ['Snowflake Architecture', 'Google BigQuery Partitioning', 'dbt (data build tool)', 'Data Quality Testing', 'IAM & Security']],
    ],
    'android-developer': [
      ['Kotlin Programming Fundamentals', ['Kotlin Syntax & Null Safety', 'Data Classes & Sealed Classes', 'Lambdas & Higher Order Functions', 'Extension Functions', 'Kotlin Coroutines Basics']],
      ['Modern UI with Jetpack Compose', ['Composables & Modifiers', 'State & Recomposition', 'LazyColumns & Lists', 'Material 3 Theming', 'Compose Navigation']],
      ['Architecture Components & MVVM', ['ViewModel & SavedStateHandle', 'StateFlow & SharedFlow', 'Repository Pattern', 'Dependency Injection (Hilt)', 'Lifecycle Awareness']],
      ['Networking & Local Database (Room & Retrofit)', ['Retrofit & OkHttp', 'JSON Parsing', 'Room Database & SQLite', 'Offline Caching Strategy', 'WorkManager for Background Tasks']],
      ['Testing, Security & Play Store Release', ['Unit Tests (JUnit, Mockk)', 'Compose UI Testing', 'ProGuard & R8 Obfuscation', 'App Signing & Keystores', 'Google Play Console']],
    ],
    'placement-prep': [
      ['Data Structures & Algorithmic Core', ['Arrays & Two Pointers', 'Sliding Window', 'Linked Lists & Fast/Slow Pointers', 'Binary Search & Monotonic Predicates', 'Trees & Graph BFS/DFS', 'Dynamic Programming (1D & 2D)']],
      ['Computer Science Fundamentals', ['Operating Systems', 'DBMS', 'Computer Networks', 'Object-Oriented Design & SOLID']],
      ['Quantitative Aptitude & Logical Reasoning', ['Percentages & Profit/Loss', 'Time, Speed & Distance', 'Permutations & Probability', 'Syllogisms & Blood Relations', 'Data Interpretation']],
      ['Projects, GitHub Portfolio & Resume Tuning', ['ATS-Friendly Resume Construction', 'STAR Method for Project Bullet Points', 'GitHub Profile Readme', 'System Architecture Diagrams', 'Tech Stack Justification']],
      ['Mock Interviews & Behavioral Drills', ['Behavioral Questions', 'System Design Basics', 'Puzzles & Estimation', 'Salary & Offer Negotiation']],
    ],
  }

  for (const [goalId, stages] of Object.entries(otherRoadmaps)) {
    for (let i = 0; i < stages.length; i++) {
      const [title, topics] = stages[i] as [string, string[]]
      const prefix = goalId === 'full-stack' ? 'fs' : goalId === 'ai-ml' ? 'ai' : goalId === 'data-engineer' ? 'de' : goalId === 'android-developer' ? 'an' : 'pp'
      await prisma.stage.upsert({
        where: { id: `${prefix}-0${i + 1}` },
        update: {},
        create: {
          id: `${prefix}-0${i + 1}`,
          goalId,
          stageNumber: i + 1,
          code: `MOD_0${i + 1}`,
          title,
          subtitle: title.toUpperCase().replace(/[^A-Z]+/g, '_').replace(/^_|_$/g, '').slice(0, 16),
          topics,
          resources: [
            { type: 'video', title: `${title} Tutorial`, url: '#' },
            { type: 'practice', title: `${title} Practice`, url: '#' },
          ],
          outcome: `Comfortable with ${topics.slice(0, 2).join(' and ')}.`,
          todayFocus: topics[0],
          todayDescription: `Learn ${topics[0].toLowerCase()} fundamentals.`,
          estimatedMinutes: 45,
          estimatedHours: 20,
          order: i + 1,
        },
      })
    }
  }

  // ============================================
  // DIAGNOSTIC QUESTIONS
  // ============================================
  console.log('📝 Creating diagnostic questions...')

  const diagnosticQuestions = [
    {
      topic: 'Interface vs Abstract Class',
      question: 'When should you choose an Interface over an Abstract Class in modern Java architecture?',
      options: [
        { text: 'When you need to support multiple inheritance of type & contracts across unrelated classes', correct: true },
        { text: 'When you need to store non-static mutable state variables across subclasses', correct: false },
        { text: 'Only when every single method must have a private implementation', correct: false },
        { text: 'When you want to prevent any class from implementing polymorphism', correct: false },
      ],
      explanation: 'Interfaces define contracts that any class can implement regardless of hierarchy. Abstract classes are suited for shared code and state across closely related classes.',
      order: 1,
    },
    {
      topic: 'Recursion & Call Stack',
      question: 'What is the primary risk of an unoptimized recursive Tree DFS on deeply unbalanced trees?',
      options: [
        { text: 'StackOverflowError due to O(N) active call stack frames exceeding JVM stack memory', correct: true },
        { text: 'Heap OutOfMemoryError because local primitive variables are allocated on the garbage collector heap', correct: false },
        { text: 'Deadlock between concurrent reader threads on the root node', correct: false },
        { text: 'Compile-time type erasure failure in generic nodes', correct: false },
      ],
      explanation: 'Each recursive call adds a frame to the thread stack. If a tree degenerates into a linked list with N nodes, recursion depth is O(N), which risks exhausting the thread stack limit.',
      order: 2,
    },
    {
      topic: 'Binary Search Mechanics',
      question: 'To avoid potential 32-bit integer overflow when calculating mid, which calculation is recommended?',
      options: [
        { text: 'int mid = low + (high - low) / 2;', correct: true },
        { text: 'int mid = (low + high) / 2;', correct: false },
        { text: 'int mid = (low * high) / 2;', correct: false },
        { text: 'int mid = Math.sqrt(low + high);', correct: false },
      ],
      explanation: '(low + high) can exceed Integer.MAX_VALUE (2,147,483,647) and wrap into negative numbers. Using low + (high - low) / 2 prevents numerical overflow.',
      order: 3,
    },
  ]

  for (const q of diagnosticQuestions) {
    await prisma.diagnosticQuestion.upsert({
      where: { id: `dq-${q.order}` },
      update: {},
      create: {
        id: `dq-${q.order}`,
        ...q,
      },
    })
  }

  // ============================================
  // DEMO USERS
  // ============================================
  console.log('👥 Creating demo users...')

  const demoUsers = [
    {
      id: 'demo-ayush',
      email: 'ayush@smartprep.com',
      username: 'ayush',
      name: 'Ayush Kumar Singh',
      passwordHash,
      role: 'STUDENT',
      emailVerified: true,
      profile: {
        degree: 'B.Tech',
        branch: 'CSE',
        year: '2nd Year',
        semester: '3rd Semester',
        section: '2-A',
        rollNo: '2501530100037',
        dailyStudyHours: 2,
        currentGoalId: 'backend-developer',
      },
      progress: {
        goalId: 'backend-developer',
        currentStageId: 'stage-03',
        completedStages: ['stage-01', 'stage-02'],
        overallPercent: 29,
        weeklyHours: 5.5,
        weeklyTarget: 8,
        streak: 6,
        bestStreak: 6,
        masteredTopics: [
          'Java syntax', 'Variables and data types', 'Control flow', 'Loops', 'Methods', 'Basic OOP',
          'Classes and objects', 'Inheritance', 'Polymorphism', 'Encapsulation', 'Interfaces', 'Abstraction'
        ],
      },
      gamification: {
        xp: 1240,
        solvedCount: 31,
        streak: 6,
        bestStreak: 6,
        badges: ['first-solve', 'ten-solves'],
      },
    },
    {
      id: 'demo-priya',
      email: 'priya@smartprep.com',
      username: 'priya',
      name: 'Priya Sharma',
      passwordHash,
      role: 'STUDENT',
      emailVerified: true,
      profile: {
        degree: 'B.Tech',
        branch: 'CSE',
        year: '3rd Year',
        semester: '5th Semester',
        dailyStudyHours: 3,
        currentGoalId: 'ai-ml',
      },
      progress: {
        goalId: 'ai-ml',
        currentStageId: 'ai-03',
        completedStages: ['ai-01', 'ai-02'],
        overallPercent: 40,
        weeklyHours: 7,
        weeklyTarget: 10,
        streak: 11,
        bestStreak: 11,
        masteredTopics: ['Python', 'NumPy', 'Pandas', 'Matplotlib', 'Linear Algebra', 'Statistics', 'Probability'],
      },
      gamification: {
        xp: 1860,
        solvedCount: 48,
        streak: 11,
        bestStreak: 14,
        badges: ['first-solve', 'ten-solves', 'seven-day-streak'],
      },
    },
    {
      id: 'demo-fresh',
      email: 'alex@smartprep.com',
      username: 'alex',
      name: 'Alex Carter',
      passwordHash,
      role: 'STUDENT',
      emailVerified: true,
      profile: {
        degree: 'Self-Taught / Student',
        branch: 'Computer Science',
        year: 'Learner',
        semester: 'Stage 1',
        dailyStudyHours: 2,
        currentGoalId: 'placement-prep',
      },
      progress: {
        goalId: 'placement-prep',
        currentStageId: 'pp-01',
        completedStages: [],
        overallPercent: 0,
        weeklyHours: 0,
        weeklyTarget: 8,
        streak: 0,
        bestStreak: 0,
        masteredTopics: [],
      },
      gamification: {
        xp: 0,
        solvedCount: 0,
        streak: 0,
        bestStreak: 0,
        badges: [],
      },
    },
  ]

  for (const demo of demoUsers) {
    const { profile, progress, gamification, ...userData } = demo

    const user = await prisma.user.upsert({
      where: { id: demo.id },
      update: {},
      create: { ...userData, role: userData.role as any },
    })

    await prisma.profile.upsert({
      where: { userId: user.id },
      update: profile,
      create: { userId: user.id, ...profile },
    })

    await prisma.progress.upsert({
      where: { userId_goalId: { userId: user.id, goalId: progress.goalId } },
      update: progress,
      create: { userId: user.id, ...progress },
    })

    await prisma.gamification.upsert({
      where: { userId: user.id },
      update: gamification,
      create: { userId: user.id, ...gamification },
    })

    // Stage progress for completed stages
    if (progress.completedStages.length > 0) {
      for (const stageId of progress.completedStages) {
        await prisma.stageProgress.upsert({
          where: { userId_stageId: { userId: user.id, stageId } },
          update: { completed: true, score: 85, completedAt: new Date() },
          create: { userId: user.id, stageId, completed: true, score: 85, completedAt: new Date() },
        })
      }
    }

    // Current stage progress (in progress)
    if (progress.currentStageId) {
      await prisma.stageProgress.upsert({
        where: { userId_stageId: { userId: user.id, stageId: progress.currentStageId } },
        update: { completed: false },
        create: { userId: user.id, stageId: progress.currentStageId, completed: false },
      })
    }
  }

  // ============================================
  // WEAK AREAS (for demo users)
  // ============================================
  console.log('⚠️ Creating weak areas...')

  const weakAreas = [
    {
      userId: 'demo-ayush',
      stageId: 'stage-02',
      topic: 'Interface vs Abstract Class Polymorphism',
      severity: Severity.ERROR,
      action: 'Review Recommended',
      timeEstimate: '15 min patch',
    },
    {
      userId: 'demo-ayush',
      stageId: 'stage-03',
      topic: 'Recursion & Call Stack Complexity',
      severity: Severity.WARNING,
      action: 'Flagged for Tree DFS',
      timeEstimate: 'DSA Stage 03',
    },
    {
      userId: 'demo-ayush',
      stageId: 'stage-03',
      topic: 'Binary Search Edge Cases',
      severity: Severity.WARNING,
      action: 'Off-by-one errors',
      timeEstimate: '10 min patch',
    },
  ]

  for (const wa of weakAreas) {
    await prisma.weakArea.upsert({
      where: { id: `wa-${wa.userId}-${wa.topic.replace(/\s+/g, '-').toLowerCase()}` },
      update: {},
      create: {
        id: `wa-${wa.userId}-${wa.topic.replace(/\s+/g, '-').toLowerCase()}`,
        ...wa,
      },
    })
  }

  // ============================================
  // ACTIVITIES & SESSIONS
  // ============================================
  console.log('📊 Creating activities and sessions...')

  const activities = [
    { userId: 'demo-ayush', text: 'Solved: Binary Search on Sorted Array', time: '2h ago', color: 'tertiary', createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    { userId: 'demo-ayush', text: 'Read: Arrays & Complexity (45m)', time: 'Yesterday', color: 'tertiary', createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { userId: 'demo-ayush', text: 'Completed OOP Mock Exam (Score: 92%)', time: '2d ago', color: 'primary', createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    { userId: 'demo-ayush', text: 'Verified Stage 02: Object-Oriented Programming', time: '3d ago', color: 'tertiary', createdAt: new Date(Date.now() - 72 * 60 * 60 * 1000) },
    { userId: 'demo-ayush', text: 'Verified Stage 01: Programming Fundamentals', time: '1w ago', color: 'tertiary', createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    { userId: 'demo-priya', text: 'Completed: Math for ML', time: '1d ago', color: 'tertiary', createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { userId: 'demo-priya', text: 'Study session: 60 min completed', time: '2d ago', color: 'primary', createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    { userId: 'demo-fresh', text: 'Account created — welcome to SmartPrep!', time: 'Just now', color: 'primary', createdAt: new Date() },
  ]

  for (const act of activities) {
    await prisma.activity.create({
      data: act,
    })
  }

  const sessions = [
    { userId: 'demo-ayush', durationMinutes: 25, stageId: 'stage-02', completedAt: new Date('2026-10-25T14:30:00.000Z') },
    { userId: 'demo-ayush', durationMinutes: 45, stageId: 'stage-03', completedAt: new Date('2026-10-26T16:00:00.000Z') },
  ]

  for (const sess of sessions) {
    await prisma.studySession.create({
      data: sess,
    })
  }

  console.log('✅ Seed completed successfully!')
  console.log('')
  console.log('Demo accounts (password: smartprep123):')
  console.log('  - ayush@smartprep.com (Backend Developer)')
  console.log('  - priya@smartprep.com (AI/ML Engineer)')
  console.log('  - alex@smartprep.com (Placement Prep)')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
