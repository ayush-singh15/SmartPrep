// SmartPrep University Exam Presets (AKTU, KU, DU) & Popular Custom Goal Templates
// Provides Unit 1–5 syllabus blueprints and playlist search baselines for reliable curation.

export interface SubjectPreset {
  id: string
  code: string
  name: string
  semester: string
  units: Array<{
    unitNumber: number
    title: string
    topics: string[]
  }>
  playlistSearchQueries: Array<{
    query: string
    channelHint: string
    style: 'Full Unit 1–5' | 'One-Shot Revision' | 'Hands-On Course'
    bestFor: string
  }>
}

export interface UniversityPreset {
  id: string
  shortName: string
  fullName: string
  location: string
  courses: Array<{
    id: string
    name: string
    subjects: SubjectPreset[]
  }>
}

export const UNIVERSITY_PRESETS: UniversityPreset[] = [
  {
    id: 'aktu',
    shortName: 'AKTU',
    fullName: 'Dr. A.P.J. Abdul Kalam Technical University',
    location: 'Uttar Pradesh',
    courses: [
      {
        id: 'aktu-btech-cse',
        name: 'B.Tech CSE / IT',
        subjects: [
          {
            id: 'aktu-os',
            code: 'BCS-401',
            name: 'Operating Systems',
            semester: 'Sem 4',
            units: [
              { unitNumber: 1, title: 'Introduction & OS Structures', topics: ['OS Types & Services', 'System Calls', 'Kernel Architectures', 'Virtual Machines'] },
              { unitNumber: 2, title: 'Concurrent Processes & Threads', topics: ['Process States & PCB', 'Critical Section & Mutex', 'Semaphores & Classical Problems', 'Inter-Process Communication'] },
              { unitNumber: 3, title: 'CPU Scheduling & Deadlocks', topics: ['FCFS, SJF, RR & Priority', 'Multilevel Queues', 'Banker Algorithm', 'Deadlock Prevention & Recovery'] },
              { unitNumber: 4, title: 'Memory Management', topics: ['Paging & Segmentation', 'Virtual Memory & Demand Paging', 'Page Replacement (LRU/FIFO/Optimal)', 'Thrashing'] },
              { unitNumber: 5, title: 'I/O Management & Disk Scheduling', topics: ['File System Architecture', 'Disk Scheduling (SCAN/C-SCAN)', 'RAID Levels', 'Free Space Management'] },
            ],
            playlistSearchQueries: [
              { query: 'Operating System AKTU Gate Smashers full playlist', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Deep conceptual clarity + numericals for 80%+ marks' },
              { query: 'Operating System AKTU one shot Multi Atoms Education', channelHint: 'Multi Atoms / Gateway Classes', style: 'One-Shot Revision', bestFor: 'Fast exam-week revision covering Unit 1–5 PYQs' },
              { query: 'Operating System complete playlist Jenny Lectures', channelHint: "Jenny's Lectures CS IT", style: 'Full Unit 1–5', bestFor: 'Step-by-step whiteboard derivations and scheduling sums' },
            ],
          },
          {
            id: 'aktu-dbms',
            code: 'BCS-501',
            name: 'Database Management System (DBMS)',
            semester: 'Sem 5',
            units: [
              { unitNumber: 1, title: 'Introduction & ER Modeling', topics: ['3-Schema Architecture', 'ER/EER Diagrams', 'Keys & Constraints', 'Relational Algebra'] },
              { unitNumber: 2, title: 'Relational Query Language & SQL', topics: ['DDL/DML/DCL Commands', 'Joins & Subqueries', 'Views, Triggers & Cursors', 'PL/SQL Basics'] },
              { unitNumber: 3, title: 'Normalization & Functional Dependencies', topics: ['Functional Dependencies & Closure', '1NF, 2NF, 3NF, BCNF', 'Lossless Join & Dependency Preservation', '4NF & 5NF'] },
              { unitNumber: 4, title: 'Transaction Processing & Recovery', topics: ['ACID Properties', 'Conflict & View Serializability', 'Recoverable Schedules', 'Log-Based Recovery'] },
              { unitNumber: 5, title: 'Concurrency Control Techniques', topics: ['Lock-Based Protocols & 2PL', 'Timestamp Ordering', 'Deadlock Handling in DBMS', 'Multi-Version Concurrency'] },
            ],
            playlistSearchQueries: [
              { query: 'DBMS full playlist Gate Smashers', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Best for Normalization, Serializability & university numericals' },
              { query: 'DBMS AKTU one shot unit 1 to 5 Gateway Classes', channelHint: 'Gateway Classes', style: 'One-Shot Revision', bestFor: 'AKTU-specific semester exam questions and quick notes' },
              { query: 'DBMS complete playlist Knowledge Gate', channelHint: 'Knowledge Gate', style: 'Full Unit 1–5', bestFor: 'Structured Hindi+English walkthroughs with PYQ focus' },
            ],
          },
          {
            id: 'aktu-cn',
            code: 'BCS-603',
            name: 'Computer Networks',
            semester: 'Sem 6',
            units: [
              { unitNumber: 1, title: 'Physical Layer & Reference Models', topics: ['OSI & TCP/IP Models', 'Transmission Media', 'Switching Techniques', 'Multiplexing'] },
              { unitNumber: 2, title: 'Data Link Layer & Framing', topics: ['CRC & Checksum', 'Stop-and-Wait / Go-Back-N / SR', 'CSMA/CD & ALOHA', 'IEEE 802.3 Ethernet'] },
              { unitNumber: 3, title: 'Network Layer & IP Addressing', topics: ['IPv4 Subnetting & CIDR', 'Distance Vector & Link State Routing', 'OSPF, RIP & BGP', 'ICMP & NAT'] },
              { unitNumber: 4, title: 'Transport Layer', topics: ['TCP 3-Way Handshake', 'Congestion Control (AIMD/Slow Start)', 'UDP Header & Flow Control', 'Quality of Service'] },
              { unitNumber: 5, title: 'Application Layer & Security', topics: ['DNS, HTTP/HTTPS, FTP, SMTP', 'Symmetric vs Asymmetric Crypto', 'RSA & Digital Signatures', 'Firewalls'] },
            ],
            playlistSearchQueries: [
              { query: 'Computer Networks full playlist Gate Smashers', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Subnetting, sliding window & routing algorithms made simple' },
              { query: 'Computer Networks Neso Academy playlist', channelHint: 'Neso Academy', style: 'Full Unit 1–5', bestFor: 'Clean animated English lectures for core fundamentals' },
              { query: 'Computer Networks AKTU one shot revision', channelHint: 'Gateway Classes', style: 'One-Shot Revision', bestFor: 'Night-before exam cramming with important diagrams' },
            ],
          },
          {
            id: 'aktu-dsa',
            code: 'BCS-301',
            name: 'Data Structures & Algorithms',
            semester: 'Sem 3',
            units: [
              { unitNumber: 1, title: 'Arrays, Complexity & Linked Lists', topics: ['Asymptotic Notations', 'Sparse Matrices', 'Singly/Doubly/Circular Lists', 'Polynomial Arithmetic'] },
              { unitNumber: 2, title: 'Stacks & Queues', topics: ['Infix/Postfix/Prefix Conversion', 'Tower of Hanoi & Recursion', 'Circular Queue & Deque', 'Priority Queue'] },
              { unitNumber: 3, title: 'Searching & Sorting', topics: ['Binary Search & Hashing', 'Merge Sort & Quick Sort', 'Heap Sort & Counting Sort', 'Collision Resolution'] },
              { unitNumber: 4, title: 'Graphs & Shortest Paths', topics: ['BFS & DFS Traversals', 'MST (Kruskal & Prim)', 'Dijkstra & Bellman-Ford', 'Floyd-Warshall'] },
              { unitNumber: 5, title: 'Trees & Balanced Structures', topics: ['Binary Trees & Traversals', 'BST & AVL Rotations', 'B-Trees & B+ Trees', 'Huffman Coding'] },
            ],
            playlistSearchQueries: [
              { query: 'Data Structures and Algorithms Jenny Lectures playlist', channelHint: "Jenny's Lectures CS IT", style: 'Full Unit 1–5', bestFor: 'Clear exam-oriented dry runs for Trees, Graphs & Sorting' },
              { query: 'DSA AKTU one shot unit 1 to 5 Multi Atoms', channelHint: 'Multi Atoms / Gateway Classes', style: 'One-Shot Revision', bestFor: 'Exact AKTU university paper pattern & AVL/B-Tree sums' },
              { query: 'Striver A2Z DSA playlist', channelHint: 'take U forward', style: 'Hands-On Course', bestFor: 'Covers both semester exams and coding placement prep' },
            ],
          },
          {
            id: 'aktu-tafl',
            code: 'BCS-402',
            name: 'Theory of Automata & Formal Languages',
            semester: 'Sem 4',
            units: [
              { unitNumber: 1, title: 'Finite Automata', topics: ['DFA & NFA Construction', 'NFA to DFA Conversion', 'Epsilon-NFA & Minimization', 'Moore & Mealy Machines'] },
              { unitNumber: 2, title: 'Regular Expressions & Pumping Lemma', topics: ['Arden Theorem', 'RE to FA & FA to RE', 'Pumping Lemma for Regular Sets', 'Closure Properties'] },
              { unitNumber: 3, title: 'Context Free Grammars (CFG)', topics: ['Derivation Trees & Ambiguity', 'Simplification of CFG', 'CNF & GNF Normal Forms', 'CYK Algorithm'] },
              { unitNumber: 4, title: 'Pushdown Automata (PDA)', topics: ['PDA Design & Acceptance', 'DPDA vs NPDA', 'CFG to PDA Conversion', 'Pumping Lemma for CFL'] },
              { unitNumber: 5, title: 'Turing Machines & Undecidability', topics: ['Turing Machine Design', 'Variants of TM', 'Halting Problem', 'Chomsky Hierarchy'] },
            ],
            playlistSearchQueries: [
              { query: 'TOC Automata Theory Gate Smashers playlist', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'DFA minimization, CNF/GNF & PDA examples made intuitive' },
              { query: 'TAFL AKTU one shot unit 1 to 5', channelHint: 'Gateway Classes', style: 'One-Shot Revision', bestFor: 'Fastest path through guaranteed AKTU numerical questions' },
              { query: 'Theory of Computation Neso Academy playlist', channelHint: 'Neso Academy', style: 'Full Unit 1–5', bestFor: 'Crystal-clear English step-by-step formal proofs' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ku',
    shortName: 'KU',
    fullName: 'Kurukshetra University',
    location: 'Haryana',
    courses: [
      {
        id: 'ku-btech-cse',
        name: 'B.Tech CSE / BCA / MCA',
        subjects: [
          {
            id: 'ku-os',
            code: 'PC-CS-206A',
            name: 'Operating Systems',
            semester: 'Sem 4',
            units: [
              { unitNumber: 1, title: 'OS Fundamentals & Process Concept', topics: ['Batch/Time-Sharing/Real-Time OS', 'Process States & Threads', 'CPU Scheduling Criteria', 'Scheduling Algorithms'] },
              { unitNumber: 2, title: 'Process Synchronization & Deadlocks', topics: ['Critical Section & Semaphores', 'Monitors & Dining Philosophers', 'Deadlock Conditions', 'Banker Algorithm'] },
              { unitNumber: 3, title: 'Memory Management & Virtual Memory', topics: ['Contiguous Allocation', 'Paging & Segmentation', 'Page Replacement Algorithms', 'Working Set & Thrashing'] },
              { unitNumber: 4, title: 'File Systems & Disk I/O', topics: ['Directory & Allocation Methods', 'Free-Space Management', 'Disk Scheduling Algorithms', 'OS Protection & Security'] },
            ],
            playlistSearchQueries: [
              { query: 'Operating System full playlist Gate Smashers', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Complete KU syllabus coverage with exam numericals' },
              { query: 'Operating System complete playlist Jenny Lectures', channelHint: "Jenny's Lectures CS IT", style: 'Full Unit 1–5', bestFor: 'Thorough derivations and scheduling practice' },
              { query: 'Operating System one shot revision', channelHint: 'Knowledge Gate', style: 'One-Shot Revision', bestFor: 'Quick revision before KU mid-sem & end-sem exams' },
            ],
          },
          {
            id: 'ku-dbms',
            code: 'PC-CS-301A',
            name: 'Database Management System',
            semester: 'Sem 5',
            units: [
              { unitNumber: 1, title: 'Database Architecture & ER Model', topics: ['Data Independence', 'ER Diagrams & Mapping', 'Relational Model', 'Relational Algebra'] },
              { unitNumber: 2, title: 'SQL & Relational Design', topics: ['SQL Queries & Joins', 'Integrity Constraints', 'Functional Dependencies', 'Normalization (1NF–BCNF)'] },
              { unitNumber: 3, title: 'Transaction Management', topics: ['ACID & Schedules', 'Serializability Testing', 'Recoverability', 'Locking & 2PL'] },
              { unitNumber: 4, title: 'Indexing & Recovery', topics: ['B-Tree & B+ Tree Indexing', 'Hashing', 'Log-Based Recovery', 'Query Optimization Basics'] },
            ],
            playlistSearchQueries: [
              { query: 'DBMS full playlist Gate Smashers', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Direct match for KU B.Tech/BCA DBMS units' },
              { query: 'DBMS complete playlist Knowledge Gate', channelHint: 'Knowledge Gate', style: 'Full Unit 1–5', bestFor: 'Strong SQL + Normalization numerical practice' },
              { query: 'DBMS one shot exam revision', channelHint: 'Apna College / Gate Smashers', style: 'One-Shot Revision', bestFor: 'Rapid revision with high-yield definitions' },
            ],
          },
          {
            id: 'ku-se',
            code: 'PC-CS-304A',
            name: 'Software Engineering',
            semester: 'Sem 6',
            units: [
              { unitNumber: 1, title: 'SDLC & Agile Process Models', topics: ['Waterfall, Spiral & Prototyping', 'Agile & Scrum', 'Requirement Engineering', 'SRS Document'] },
              { unitNumber: 2, title: 'Software Design & Architecture', topics: ['DFD & UML Diagrams', 'Cohesion & Coupling', 'Function-Oriented vs OOP Design', 'User Interface Design'] },
              { unitNumber: 3, title: 'Coding, Testing & Quality', topics: ['Black-Box & White-Box Testing', 'Cyclomatic Complexity', 'Unit/Integration/System Testing', 'ISO & CMMI'] },
              { unitNumber: 4, title: 'Project Management & Maintenance', topics: ['COCOMO Model', 'Function Point Estimation', 'Risk Management', 'Software Maintenance Types'] },
            ],
            playlistSearchQueries: [
              { query: 'Software Engineering full playlist Gate Smashers', channelHint: 'Gate Smashers', style: 'Full Unit 1–5', bestFor: 'Covers COCOMO, Cyclomatic Complexity & SDLC cleanly' },
              { query: 'Software Engineering playlist Education 4u', channelHint: 'Education 4u', style: 'Full Unit 1–5', bestFor: 'Short exam-friendly theory explanations' },
              { query: 'Software Engineering one shot revision', channelHint: 'Knowledge Gate', style: 'One-Shot Revision', bestFor: 'Quick revision for KU long-answer questions' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'du',
    shortName: 'DU',
    fullName: 'University of Delhi',
    location: 'New Delhi',
    courses: [
      {
        id: 'du-bsc-cs',
        name: 'B.Sc (Hons) Computer Science / B.Tech',
        subjects: [
          {
            id: 'du-dsa',
            code: 'DSC-04',
            name: 'Data Structures',
            semester: 'Sem 2',
            units: [
              { unitNumber: 1, title: 'Arrays, Linked Lists & Complexity', topics: ['Time & Space Analysis', 'Singly/Doubly Linked Lists', 'Circular Lists', 'Sparse Matrices'] },
              { unitNumber: 2, title: 'Stacks, Queues & Recursion', topics: ['Stack Applications', 'Postfix Evaluation', 'Queue & Circular Queue', 'Recursion & Call Stack'] },
              { unitNumber: 3, title: 'Trees & Heaps', topics: ['Binary Trees & Traversals', 'BST Operations', 'AVL Trees', 'Binary Heaps'] },
              { unitNumber: 4, title: 'Searching, Sorting & Graphs', topics: ['Quick/Merge/Insertion Sort', 'Hashing', 'Graph Representations', 'BFS & DFS'] },
            ],
            playlistSearchQueries: [
              { query: 'Data Structures Jenny Lectures full playlist', channelHint: "Jenny's Lectures CS IT", style: 'Full Unit 1–5', bestFor: 'Matches DU B.Sc CS practicals & theory exams closely' },
              { query: 'DSA complete playlist CodeHelp Love Babbar', channelHint: 'CodeHelp', style: 'Hands-On Course', bestFor: 'Strong C++ coding intuition alongside theory' },
              { query: 'Data Structures one shot revision', channelHint: 'Apna College', style: 'One-Shot Revision', bestFor: 'Quick conceptual brush-up before DU exams' },
            ],
          },
          {
            id: 'du-dm',
            code: 'DSC-06',
            name: 'Discrete Structures / Mathematics',
            semester: 'Sem 3',
            units: [
              { unitNumber: 1, title: 'Logic, Sets & Relations', topics: ['Propositional & Predicate Logic', 'Equivalence Relations', 'POSET & Hasse Diagrams', 'Lattices'] },
              { unitNumber: 2, title: 'Functions & Combinatorics', topics: ['Pigeonhole Principle', 'Permutations & Combinations', 'Recurrence Relations', 'Generating Functions'] },
              { unitNumber: 3, title: 'Graph Theory', topics: ['Euler & Hamilton Paths', 'Planar Graphs & Coloring', 'Isomorphism', 'Trees & Spanning Trees'] },
              { unitNumber: 4, title: 'Algebraic Structures', topics: ['Groups & Subgroups', 'Rings & Fields', 'Boolean Algebra', 'K-Map Minimization'] },
            ],
            playlistSearchQueries: [
              { query: 'Discrete Mathematics full playlist Dr Gajendra Purohit', channelHint: 'Dr. Gajendra Purohit', style: 'Full Unit 1–5', bestFor: 'Top-rated DU-friendly proofs and solved examples' },
              { query: 'Discrete Mathematics Neso Academy playlist', channelHint: 'Neso Academy', style: 'Full Unit 1–5', bestFor: 'Visual, crisp English lectures for Logic & Graph Theory' },
              { query: 'Discrete Mathematics one shot revision', channelHint: 'Knowledge Gate', style: 'One-Shot Revision', bestFor: 'Fast exam revision for recurrence & graph questions' },
            ],
          },
          {
            id: 'du-dmkt',
            code: 'GE-MKT',
            name: 'Digital Marketing',
            semester: 'GE / Elective',
            units: [
              { unitNumber: 1, title: 'Digital Marketing Foundations', topics: ['Traditional vs Digital', 'Customer Funnel (TOFU/MOFU/BOFU)', 'Buyer Personas', 'Content Strategy'] },
              { unitNumber: 2, title: 'SEO & Search Marketing', topics: ['On-Page & Off-Page SEO', 'Keyword Research', 'Technical SEO Basics', 'Google Ads & PPC Bidding'] },
              { unitNumber: 3, title: 'Social Media & Performance Ads', topics: ['Instagram/LinkedIn/YouTube Strategy', 'Meta Ads Manager', 'Copywriting & Hooks', 'Creator Collaborations'] },
              { unitNumber: 4, title: 'Analytics, Email & Conversion', topics: ['Google Analytics 4 (GA4)', 'CAC, LTV & ROAS Metrics', 'Email Funnels & A/B Testing', 'Attribution'] },
            ],
            playlistSearchQueries: [
              { query: 'Digital Marketing full course playlist WsCube Tech', channelHint: 'WsCube Tech', style: 'Hands-On Course', bestFor: 'Most practical Hindi/English walkthrough of SEO, Meta & Google Ads' },
              { query: 'Digital Marketing full course Simplilearn playlist', channelHint: 'Simplilearn', style: 'Full Unit 1–5', bestFor: 'Structured module-by-module course ideal for DU GE exams' },
              { query: 'Digital Marketing complete crash course one shot', channelHint: 'HubSpot / freeCodeCamp', style: 'One-Shot Revision', bestFor: 'Fast overview of funnels, metrics & campaign strategy' },
            ],
          },
        ],
      },
    ],
  },
]

export const POPULAR_CUSTOM_TEMPLATES = [
  { title: 'Digital Marketing', subtitle: 'SEO, Paid Ads, Content & GA4 Analytics', icon: 'campaign', difficulty: 'BEGINNER' as const },
  { title: 'UI/UX Design', subtitle: 'Figma, Design Systems, Research & Prototyping', icon: 'design_services', difficulty: 'BEGINNER' as const },
  { title: 'DevOps & Cloud Engineering', subtitle: 'Linux, Docker, Kubernetes, CI/CD & AWS', icon: 'cloud', difficulty: 'INTERMEDIATE' as const },
  { title: 'Cybersecurity & Ethical Hacking', subtitle: 'Networking, OWASP Top 10, Pentesting & SOC', icon: 'security', difficulty: 'INTERMEDIATE' as const },
  { title: 'Data Analytics & Power BI', subtitle: 'Excel, SQL, Python Pandas & Dashboards', icon: 'analytics', difficulty: 'BEGINNER' as const },
  { title: 'Product Management', subtitle: 'PRDs, Metrics, Roadmaps & Case Interviews', icon: 'lightbulb', difficulty: 'INTERMEDIATE' as const },
]

export function findUniversitySubjectPreset(universityId?: string | null, subjectName?: string | null): SubjectPreset | null {
  if (!universityId && !subjectName) return null
  const uni = UNIVERSITY_PRESETS.find((u) => u.id === universityId?.toLowerCase() || u.shortName.toLowerCase() === universityId?.toLowerCase())
  if (!uni) return null
  const cleanName = String(subjectName || '').trim().toLowerCase()
  for (const c of uni.courses) {
    const found = c.subjects.find(
      (s) => s.id === cleanName || s.name.toLowerCase() === cleanName || s.name.toLowerCase().includes(cleanName)
    )
    if (found) return found
  }
  return null
}
