import type { ModelOption, ResponseStyleId } from '../types';

export const REPO_URL = 'https://github.com/nadeemmhdm/open-gpt';
export const WEBSITE_URL = 'https://ai.qezvo.in/';

/**
 * Verified open-weight ONNX models published by onnx-community on Hugging Face.
 * Uses `q4` (4-bit weights, fp32 compute) on WebGPU by default to prevent
 * half-precision (q4f16) activation NaN / garbled-token bugs on Windows/Intel/AMD GPUs.
 */
export const MODEL_CATALOG: ModelOption[] = [
  {
    id: 'onnx-community/Qwen3-0.6B-ONNX',
    name: 'Open Lite (Qwen3 · 36T Data)',
    shortName: 'Open Lite',
    sizeLabel: '~880 MB',
    approxBytes: 919 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description:
      'Next-generation Open Lite model trained on 36 trillion tokens — 2× more training data for stronger reasoning, coding, math, English, and Malayalam.',
    strengths: ['2× training data', 'Multilingual', 'Strong reasoning'],
    multilingual: true,
    recommended: true,
  },
  {
    id: 'HuggingFaceTB/SmolLM2-360M-Instruct',
    name: 'Open Lite Mini (Fastest)',
    shortName: 'Open Lite Mini',
    sizeLabel: '~370 MB',
    approxBytes: 388 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description:
      'Ultra-lightweight option for slower connections, lower-RAM desktops, and the fastest English replies.',
    strengths: ['Smallest download', 'Fastest speed', 'Low memory'],
    multilingual: false,
  },
  {
    id: 'onnx-community/Qwen3-1.7B-ONNX',
    name: 'Open Lite Pro (Best Quality)',
    shortName: 'Open Lite Pro',
    sizeLabel: '~2.0 GB',
    approxBytes: 2147 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description:
      'Flagship desktop Open Lite model trained on 36T tokens — deepest coding, reasoning, creative writing, and Malayalam fluency.',
    strengths: ['Highest accuracy', 'Deep coding', 'Strong multilingual'],
    multilingual: true,
  },
];

export const ALLOWED_MODEL_IDS = new Set<string>(MODEL_CATALOG.map((m) => m.id));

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
    instruction: 'Answer clearly and concisely.',
  },
  {
    id: 'direct',
    label: 'Direct',
    shortLabel: 'Direct',
    icon: 'bx-bolt-circle',
    description: 'Short, exact answer with minimal filler.',
    instruction: 'Give a very brief, direct answer.',
  },
  {
    id: 'detailed',
    label: 'Detailed',
    shortLabel: 'Detailed',
    icon: 'bx-book-open',
    description: 'Thorough explanation with context and examples.',
    instruction: 'Explain thoroughly with examples.',
  },
  {
    id: 'step-by-step',
    label: 'Step-by-step',
    shortLabel: 'Steps',
    icon: 'bx-list-ol',
    description: 'Numbered logical walkthrough from start to finish.',
    instruction: 'Explain in numbered steps.',
  },
  {
    id: 'beginner',
    label: 'Beginner-friendly',
    shortLabel: 'Simple',
    icon: 'bx-bulb',
    description: 'Plain language with everyday analogies.',
    instruction: 'Explain simply for a beginner.',
  },
  {
    id: 'bullets',
    label: 'Bullet points',
    shortLabel: 'Bullets',
    icon: 'bx-list-ul',
    description: 'Scannable summary of key takeaways.',
    instruction: 'Answer using concise bullet points.',
  },
  {
    id: 'professional',
    label: 'Professional',
    shortLabel: 'Pro',
    icon: 'bx-briefcase-alt-2',
    description: 'Executive, polished, precise tone.',
    instruction: 'Use a concise, professional tone.',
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
    prompt: 'Write a clean TypeScript debounce function with a short example.',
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
  if (hour < 12) return 'Fast, private open-weight AI running right in your browser — fresh start for your morning.';
  if (hour < 17) return 'Fast, private open-weight AI running right in your browser — no login, no server required.';
  if (hour < 21) return 'Fast, private open-weight AI running right in your browser — ready for evening deep dives.';
  return 'Fast, private open-weight AI running right in your browser — quiet, fast, and always local.';
}
