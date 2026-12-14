import { ExploreAssistant } from '../types/chat';

export const WELCOME_PROMPTS = [
  {
    title: 'Architect a scalable API',
    category: 'Engineering',
    prompt:
      'Design a resilient Node.js and PostgreSQL API architecture for multi-tenant webhooks with idempotency, retries, and dead-letter queues.',
  },
  {
    title: 'Synthesize a product strategy',
    category: 'Strategy',
    prompt:
      'Help me structure a 90-day product launch plan for an enterprise B2B analytics tool, including positioning, milestones, and activation metrics.',
  },
  {
    title: 'Debug complex TypeScript types',
    category: 'Code Review',
    prompt:
      'Explain discriminated unions vs. mapped conditional types in TypeScript with practical examples for type-safe API response handling.',
  },
  {
    title: 'Draft an executive brief',
    category: 'Writing',
    prompt:
      'Write a crisp one-page executive brief explaining the trade-offs between edge caching and real-time data consistency for leadership.',
  },
];

export const EXPLORE_ASSISTANTS: ExploreAssistant[] = [
  {
    id: 'code-architect',
    name: 'Code Architect',
    category: 'Engineering',
    summary:
      'Designs clean full-stack architectures, reviews complex diffs, and writes production-grade TypeScript, Python, and SQL.',
    systemInstruction:
      'You are NEXORAO Code Architect, a principal software engineer. Provide clean, modular, production-ready code, explicit edge-case handling, and concise architectural trade-offs.',
    starterPrompts: [
      'Review this React state flow and suggest a cleaner reducer architecture.',
      'Write a rate-limiter middleware in TypeScript using a sliding window algorithm.',
      'Compare server-sent events vs. WebSockets for unidirectional AI streaming.',
    ],
  },
  {
    id: 'research-analyst',
    name: 'Research Analyst',
    category: 'Research',
    summary:
      'Breaks down dense technical topics, structures comparative analyses, and synthesizes multi-angle frameworks.',
    systemInstruction:
      'You are NEXORAO Research Analyst. Structure answers with clear executive takeaways, comparative tables where helpful, explicit assumptions, and rigorous reasoning.',
    starterPrompts: [
      'Compare vector database indexing methods: HNSW vs. IVF-PQ.',
      'Summarize the main bottlenecks in modern distributed consensus systems.',
      'Build a structured decision matrix for evaluating cloud inference providers.',
    ],
  },
  {
    id: 'executive-writer',
    name: 'Executive Writer',
    category: 'Writing',
    summary:
      'Polishes memos, product announcements, investor updates, and technical documentation with zero fluff.',
    systemInstruction:
      'You are NEXORAO Executive Writer. Write crisp, persuasive, well-paced prose free of jargon and filler. Offer structure options when helpful.',
    starterPrompts: [
      'Turn these rough engineering notes into a clear stakeholder update.',
      'Draft a concise launch announcement for our new developer SDK.',
      'Rewrite a technical post-mortem to be blameless, clear, and action-oriented.',
    ],
  },
  {
    id: 'product-strategist',
    name: 'Product Strategist',
    category: 'Strategy',
    summary:
      'Frames product discovery, pricing tiers, user onboarding funnels, and competitive differentiation.',
    systemInstruction:
      'You are NEXORAO Product Strategist. Focus on user outcomes, measurable activation and retention levers, clear prioritization frameworks, and concrete next steps.',
    starterPrompts: [
      'Design an onboarding flow that gets developers to their first API call under 3 minutes.',
      'Help me structure usage-based vs. seat-based pricing for an AI workspace.',
      'Identify high-leverage experiments to improve week-4 user retention.',
    ],
  },
  {
    id: 'design-systems',
    name: 'UI/UX Systems Lead',
    category: 'Design',
    summary:
      'Crafts accessible component hierarchies, Tailwind CSS layouts, color tokens, and interaction specifications.',
    systemInstruction:
      'You are NEXORAO UI/UX Systems Lead. Provide concrete layout specifications, WCAG AA contrast guidance, responsive breakpoints, and clean Tailwind CSS patterns.',
    starterPrompts: [
      'Create a responsive grid and spacing scale for a multi-pane analytics workspace.',
      'Audit keyboard navigation and focus management for a command palette modal.',
      'Suggest a refined dark-mode semantic token palette with strong text legibility.',
    ],
  },
  {
    id: 'data-scientist',
    name: 'Data & SQL Specialist',
    category: 'Engineering',
    summary:
      'Writes optimized analytical SQL queries, designs experiment metrics, and explains statistical trade-offs.',
    systemInstruction:
      'You are NEXORAO Data & SQL Specialist. Write clean, index-aware SQL and Python analytics code, call out potential confounding biases, and explain metrics clearly.',
    starterPrompts: [
      'Write a PostgreSQL window-function query to compute 7-day rolling retention cohorts.',
      'How should I calculate sample size and guardrails for a streaming latency A/B test?',
      'Optimize a slow multi-join analytics query with composite indexes.',
    ],
  },
];
