import type { ModelOption, ResponseStyleId } from '../types';

export const REPO_URL = 'https://github.com/nadeemmhdm/open-gpt';
export const REPO_OWNER = 'nadeemmhdm';
export const REPO_NAME = 'open-gpt';

/**
 * Verified open-weight ONNX models published by onnx-community on Hugging Face.
 * All weights download directly into the visitor's browser and are cached locally.
 */
export const MODEL_CATALOG: ModelOption[] = [
  {
    id: 'onnx-community/Qwen2.5-0.5B-Instruct',
    name: 'Qwen 2.5 · 0.5B Instruct',
    shortName: 'Qwen 2.5 0.5B',
    sizeLabel: '~380 MB',
    approxBytes: 380 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4f16',
    defaultDtypeWasm: 'q4',
    description:
      'Best everyday balance of speed, reasoning, coding, and multilingual support (including English & Malayalam).',
    strengths: ['Fast startup', 'Multilingual', 'Coding & Q&A'],
    multilingual: true,
    recommended: true,
  },
  {
    id: 'onnx-community/SmolLM2-360M-Instruct',
    name: 'SmolLM2 · 360M Instruct',
    shortName: 'SmolLM2 360M',
    sizeLabel: '~240 MB',
    approxBytes: 240 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4f16',
    defaultDtypeWasm: 'q4',
    description:
      'Ultra-lightweight model ideal for mobile devices, slower connections, and instant English responses.',
    strengths: ['Smallest download', 'Low memory', 'Quick chat'],
    multilingual: false,
  },
  {
    id: 'onnx-community/Qwen2.5-1.5B-Instruct',
    name: 'Qwen 2.5 · 1.5B Instruct',
    shortName: 'Qwen 2.5 1.5B',
    sizeLabel: '~1.05 GB',
    approxBytes: 1050 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4f16',
    defaultDtypeWasm: 'q4',
    description:
      'Strongest reasoning, deeper coding help, creative writing, and richer Malayalam fluency. Recommended on desktop WebGPU.',
    strengths: ['Best quality', 'Deep reasoning', 'Strong multilingual'],
    multilingual: true,
  },
];

export const DEFAULT_MODEL_ID = MODEL_CATALOG[0].id;

export interface ResponseStyleConfig {
  id: ResponseStyleId;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  instruction: string;
}

export const RESPONSE_STYLES: ResponseStyleConfig[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    shortLabel: 'Balanced',
    icon: 'bx-slider-alt',
    description: 'Clear, natural, well-structured answer.',
    instruction:
      'Provide a clear, accurate, well-structured answer with clean formatting when helpful.',
  },
  {
    id: 'direct',
    label: 'Direct',
    shortLabel: 'Direct',
    icon: 'bx-bolt-circle',
    description: 'Short, exact answer with minimal filler.',
    instruction:
      'Give a direct, concise answer right away. Keep it brief and avoid unnecessary elaboration.',
  },
  {
    id: 'detailed',
    label: 'Detailed',
    shortLabel: 'Detailed',
    icon: 'bx-book-open',
    description: 'Thorough explanation with context and examples.',
    instruction:
      'Provide a comprehensive, well-organized explanation covering key nuances, background context, and concrete examples.',
  },
  {
    id: 'step-by-step',
    label: 'Step-by-step',
    shortLabel: 'Steps',
    icon: 'bx-list-ol',
    description: 'Numbered logical walkthrough from start to finish.',
    instruction:
      'Break the answer down into clear, numbered steps in logical order so the reader can follow every stage effortlessly.',
  },
  {
    id: 'beginner',
    label: 'Beginner-friendly',
    shortLabel: 'Simple',
    icon: 'bx-bulb',
    description: 'Plain language with everyday analogies.',
    instruction:
      'Explain in very simple, friendly everyday language suitable for a complete beginner. Avoid jargon or define it immediately, and use a helpful analogy.',
  },
  {
    id: 'bullets',
    label: 'Bullet points',
    shortLabel: 'Bullets',
    icon: 'bx-list-ul',
    description: 'Scannable summary of key takeaways.',
    instruction:
      'Respond primarily using crisp, scannable bullet points with bold key phrases.',
  },
  {
    id: 'professional',
    label: 'Professional',
    shortLabel: 'Pro',
    icon: 'bx-briefcase-alt-2',
    description: 'Executive, polished, precise tone.',
    instruction:
      'Use a polished, objective, professional tone suitable for workplace communication or formal documentation.',
  },
];

export const GREETING_TEMPLATES: string[] = [
  'Hey{name}! What are we exploring today?',
  'Welcome{name}! What can I help you with?',
  'Ready to solve something interesting{name}?',
  "Let's turn your ideas into reality{name}.",
  'What would you like to learn today{name}?',
  "Have a question{name}? I'm listening.",
  'Good to see you{name}. Where should we start?',
  'Bring a tough problem or a fresh idea{name}.',
];

export interface QuickActionCard {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  prompt: string;
  style: ResponseStyleId;
  accent: string;
}

export const QUICK_ACTION_CARDS: QuickActionCard[] = [
  {
    id: 'math',
    title: 'Solve Math',
    subtitle: 'Exact arithmetic, algebra & patterns',
    icon: 'bx-calculator',
    prompt: 'Solve x^2 - 5x + 6 = 0 step by step',
    style: 'step-by-step',
    accent: '#0E7C7B',
  },
  {
    id: 'code',
    title: 'Write Code',
    subtitle: 'Generate, explain & debug cleanly',
    icon: 'bx-code-alt',
    prompt: 'Write a clean TypeScript debounce function with explanation and usage example.',
    style: 'balanced',
    accent: '#2563EB',
  },
  {
    id: 'malayalam',
    title: 'മലയാളം',
    subtitle: 'Natural Malayalam & English chat',
    icon: 'bx-conversation',
    prompt: 'കൃത്രിമ ബുദ്ധി (AI) എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്? ലളിതമായി മലയാളത്തിൽ വിശദീകരിക്കൂ.',
    style: 'beginner',
    accent: '#7C3AED',
  },
  {
    id: 'search',
    title: 'Search & Learn',
    subtitle: 'Grounded answers from public sources',
    icon: 'bx-globe',
    prompt: 'What is the James Webb Space Telescope and what has it discovered?',
    style: 'bullets',
    accent: '#D97706',
  },
];

export const SUGGESTED_PROMPTS: string[] = [
  '3000 + 2000',
  'What is 18% of 2,450?',
  'Find the next number: 2, 6, 12, 20, 30, ?',
  'Explain recursion like I am 12 years old',
  'Correct my grammar: She dont likes going to school yesterday',
  'Write a short poem about rain in Kerala',
  'Translate "Knowledge is free and open to everyone" to Malayalam',
  'Weather in Kochi today',
];

export function formatGreeting(displayName: string, templateIndex?: number): string {
  const idx =
    templateIndex !== undefined
      ? Math.abs(templateIndex) % GREETING_TEMPLATES.length
      : Math.floor(Math.random() * GREETING_TEMPLATES.length);
  const cleanName = displayName.trim();
  return GREETING_TEMPLATES[idx].replace('{name}', cleanName ? `, ${cleanName}` : '');
}

export function getTimeSubtitle(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Private, open-weight AI running right in your browser — fresh start for your morning.';
  if (hour < 17) return 'Private, open-weight AI running right in your browser — no login, no server required.';
  if (hour < 21) return 'Private, open-weight AI running right in your browser — ready for evening deep dives.';
  return 'Private, open-weight AI running right in your browser — quiet, fast, and always local.';
}
