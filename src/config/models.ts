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
  {
    id: 'HuggingFaceTB/SmolLM2-135M-Instruct',
    name: 'Open Lite Nano (Tiny)',
    shortName: 'Open Lite Nano',
    sizeLabel: '~200 MB',
    approxBytes: 200 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description: 'Smallest Open Lite model for modest PCs. Short, simple English answers.',
    strengths: ['Small download', 'Runs on modest PCs'],
    multilingual: false,
  },
  {
    id: 'onnx-community/gemma-3-270m-it-ONNX',
    name: 'Open Lite Compact (Light Chat)',
    shortName: 'Open Lite Compact',
    sizeLabel: '~300 MB',
    approxBytes: 300 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description: 'Compact Open Lite model for quick chat and rewriting on modest PCs.',
    strengths: ['Small download', 'Runs on modest PCs'],
    multilingual: false,
  },
  {
    id: 'onnx-community/Qwen2.5-0.5B-Instruct',
    name: 'Open Lite Classic (Light All-Rounder)',
    shortName: 'Open Lite Classic',
    sizeLabel: '~500 MB',
    approxBytes: 500 * 1024 * 1024,
    defaultDtypeWebGPU: 'q4',
    defaultDtypeWasm: 'q4',
    description: 'Lighter all-rounder Open Lite model for chat, basic code, and multilingual replies.',
    strengths: ['Small download', 'Multilingual'],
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
    instruction: 'Answer clearly, accurately, and concisely.',
  },
  {
    id: 'friendly',
    label: 'Friendly',
    shortLabel: 'Friendly',
    icon: 'bx-smile',
    description: 'Warm, approachable, encouraging conversational tone.',
    instruction: 'Respond in a warm, friendly, encouraging, and approachable tone while staying accurate and helpful.',
  },
  {
    id: 'professional',
    label: 'Professional',
    shortLabel: 'Pro',
    icon: 'bx-briefcase-alt-2',
    description: 'Executive, polished, precise, structured tone.',
    instruction: 'Use a polished, objective, well-structured professional tone suitable for work or documentation.',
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
    instruction: 'Explain thoroughly with clear headings, context, and practical examples.',
  },
  {
    id: 'step-by-step',
    label: 'Step-by-step',
    shortLabel: 'Steps',
    icon: 'bx-list-ol',
    description: 'Numbered logical walkthrough from start to finish.',
    instruction: 'Explain in clear numbered steps from start to finish.',
  },
  {
    id: 'beginner',
    label: 'Beginner-friendly',
    shortLabel: 'Simple',
    icon: 'bx-bulb',
    description: 'Plain language with everyday analogies.',
    instruction: 'Explain simply for a beginner using everyday analogies and minimal jargon.',
  },
  {
    id: 'bullets',
    label: 'Bullet points',
    shortLabel: 'Bullets',
    icon: 'bx-list-ul',
    description: 'Scannable summary of key takeaways.',
    instruction: 'Answer using concise, scannable bullet points.',
  },
];

export const GREETING_TEMPLATES: string[] = [
  'Hey{name}! What are we exploring today?',
  'What’s puzzling you today{name}?',
  'Got a question{name}? Typos welcome.',
  'Enthokke und vishesham{name}? Ask me anything.',
  'Doubt undo{name}? Let’s clear it.',
  'Bug, sum or big idea{name}? Bring it on.',
  'Welcome{name}! What can I help you with?',
  'Ready to solve something interesting{name}?',
  "Let's turn your ideas into reality{name}.",
  'What would you like to learn today{name}?',
  "Have a question{name}? I'm listening.",
  'Good to see you{name}. Where should we start?',
  'Bring a tough problem or a fresh idea{name}.',
  'Hello{name}! Ask anything — math, code, writing, or ideas.',
  'Great to have you here{name}. What is on your mind?',
  "Need a quick answer or a deep dive{name}? I'm ready.",
  'Let us build, write, or figure something out{name}.',
  'Welcome back{name}! Ready to dive in?',
  'Hi{name}! Tell me what you are working on today.',
  'Curious about something{name}? Let us explore it together.',
  'Your private desktop AI is ready{name}. Ask away!',
  'നമസ്കാരം{name}! ഇന്ന് നമുക്ക് എന്ത് ചോദിക്കാം?',
  'Sharp answers, clean code, exact math — ready when you are{name}.',
  'Thinking through a project{name}? Let us break it down.',
  'Ask boldly{name} — friendly help or pro-level detail on demand.',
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
    icon: 'bx-math',
    prompt: 'Solve x^2 - 5x + 6 = 0 step by step',
    style: 'step-by-step',
    accent: '#0E7C7B',
  },
  {
    id: 'code',
    title: 'Write Code',
    subtitle: 'Generate, explain & debug cleanly',
    icon: 'bx-terminal',
    prompt: 'Write a clean TypeScript debounce function with a short example.',
    style: 'balanced',
    accent: '#2563EB',
  },
  {
    id: 'malayalam',
    title: 'മലയാളം',
    subtitle: 'Natural Malayalam & English chat',
    icon: 'bx-message-rounded-dots',
    prompt: 'കൃത്രിമ ബുദ്ധി (AI) എങ്ങനെയാണ് പ്രവർത്തിക്കുന്നത്? ലളിതമായി മലയാളത്തിൽ വിശദീകരിക്കൂ.',
    style: 'beginner',
    accent: '#7C3AED',
  },
  {
    id: 'search',
    title: 'Search & Learn',
    subtitle: 'Grounded answers from public sources',
    icon: 'bx-search-alt',
    prompt: 'What is the James Webb Space Telescope and what has it discovered?',
    style: 'bullets',
    accent: '#D97706',
  },
];

export const SUGGESTED_PROMPTS: string[] = [
  '3000 + 2000',
  'LCM of 12 and 18',
  'Is 97 a prime number?',
  '20% off 1500',
  'Compound interest on 5000 at 10% for 2 years',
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
  if (hour < 12) return 'Good morning — Open Lite (an Open GPT model) runs privately right in your browser.';
  if (hour < 17) return 'Good afternoon — fast, private Open GPT inference with no login or backend server.';
  if (hour < 21) return 'Good evening — ready for coding, exact math, writing, or English & Malayalam chat.';
  return 'Quiet night mode — your private Open GPT assistant is ready whenever inspiration strikes.';
}
