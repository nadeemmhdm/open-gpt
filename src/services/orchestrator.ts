import type {
  ChatMessage,
  ProcessingPhase,
  ResponseStyleId,
  SourceLink,
} from '../types';
import { RESPONSE_STYLES } from '../config/models';
import { performWebSearch, shouldTriggerWebSearch } from './webSearch';
import { aiEngine } from './aiEngine';
import { detectMalayalam } from './sanitizer';

export interface OrchestratorCallbacks {
  onPhase: (phase: ProcessingPhase, statusText: string) => void;
  onPartialUpdate: (content: string, meta?: Partial<ChatMessage>) => void;
}

export interface OrchestratorResult {
  content: string;
  sourceType: ChatMessage['sourceType'];
  sources?: SourceLink[];
  stopped: boolean;
}

function quickLooksLikeMath(input: string): boolean {
  const s = input.toLowerCase();
  return (
    /^\s*-?\d[\d,\s.]*[+\-*/^%×÷]\s*-?\d/.test(s) ||
    /\b(calculate|solve|equation|percentage|fraction|algebra|quadratic|average|mean|sequence|pattern|sqrt|simplify|sum\s+of)\b/.test(
      s
    ) ||
    /\d+\s*%\s*of\s*[\d,]+/.test(s) ||
    /^[a-z0-9\s+\-*/^().=]+$/.test(s.trim()) && /[=+\-*/^]/.test(s) && /\d/.test(s)
  );
}

function quickLooksLikeCoding(input: string): boolean {
  const s = input.toLowerCase();
  return (
    /```/.test(s) ||
    /\b(code|function|javascript|typescript|python|java|rust|react|html|css|sql|bug|debug|error|algorithm|api|regex|loop|array|async|promise)\b/.test(
      s
    )
  );
}

/**
 * Compact system prompt (~25-40 tokens) so small browser models prefill 3-4x faster
 * and follow chat stop tokens reliably.
 */
function buildSystemPrompt(params: {
  style: ResponseStyleId;
  displayName: string;
  searchContext?: string;
  isMalayalam: boolean;
}): string {
  const styleCfg =
    RESPONSE_STYLES.find((s) => s.id === params.style) ?? RESPONSE_STYLES[0];

  const parts = [`You are Open GPT, a helpful AI assistant. ${styleCfg.instruction}`];

  if (params.displayName.trim()) {
    parts.push(`User name: ${params.displayName.trim()}.`);
  }

  if (params.isMalayalam) {
    parts.push('Reply naturally in Malayalam.');
  }

  if (params.searchContext) {
    parts.push(`Verified context:\n${params.searchContext}`);
  }

  return parts.join(' ');
}

export async function runAssistantPipeline(
  params: {
    prompt: string;
    history: ChatMessage[];
    modelId: string;
    style: ResponseStyleId;
    displayName: string;
    webSearchEnabled: boolean;
    temperature: number;
    maxTokens: number;
    isCancelled: () => boolean;
    forceWebSearch?: boolean;
  },
  callbacks: OrchestratorCallbacks
): Promise<OrchestratorResult> {
  const { prompt, style } = params;
  const isMl = detectMalayalam(prompt);

  // Step 1: Exact deterministic math & logic engine (lazy-loaded so mathjs never slows homepage!)
  if (quickLooksLikeMath(prompt)) {
    callbacks.onPhase('calculating', 'Checking the calculation...');
    const { solveMathQuery } = await import('./mathEngine');
    const mathSol = solveMathQuery(prompt, style);
    if (mathSol) {
      callbacks.onPhase('calculating', 'Working through the steps...');
      callbacks.onPartialUpdate(mathSol.markdown, { sourceType: 'math' });
      return {
        content: mathSol.markdown,
        sourceType: 'math',
        stopped: false,
      };
    }
  }

  if (params.isCancelled()) {
    return { content: '', sourceType: 'llm', stopped: true };
  }

  // Step 2: Live public web search when enabled and relevant
  let searchContext = '';
  let sources: SourceLink[] = [];
  let searchNotice = '';

  if (params.webSearchEnabled && (params.forceWebSearch || shouldTriggerWebSearch(prompt))) {
    callbacks.onPhase('searching', 'Looking for relevant information...');
    const searchRes = await performWebSearch(prompt);
    if (params.isCancelled()) {
      return { content: '', sourceType: 'search', stopped: true };
    }

    if (searchRes.success) {
      callbacks.onPhase('reviewing-sources', 'Reviewing available information...');
      searchContext = searchRes.contextText;
      sources = searchRes.sources;

      if (searchRes.directAnswerMarkdown) {
        callbacks.onPartialUpdate(searchRes.directAnswerMarkdown, {
          sourceType: 'search',
          sources,
        });
        return {
          content: searchRes.directAnswerMarkdown,
          sourceType: 'search',
          sources,
          stopped: false,
        };
      }
    } else if (params.forceWebSearch || /weather|latest|news|today|current/i.test(prompt)) {
      searchNotice = searchRes.unavailableReason
        ? `\n\n> *Note: ${searchRes.unavailableReason}*`
        : '';
    }
  }

  if (params.isCancelled()) {
    return { content: '', sourceType: 'llm', stopped: true };
  }

  // Step 3: Real browser-based open-weight LLM inference (WebGPU q4 / WASM q4)
  if (quickLooksLikeCoding(prompt)) {
    callbacks.onPhase('coding', 'Understanding your code...');
  } else {
    callbacks.onPhase('thinking', 'Preparing your response...');
  }

  const systemContent = buildSystemPrompt({
    style,
    displayName: params.displayName,
    searchContext: searchContext || undefined,
    isMalayalam: isMl,
  });

  // Compact history window (last 4 messages, trimmed) for faster browser prefill
  const recentHistory = params.history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0)
    .slice(-4)
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content.slice(0, 500),
    }));

  const llmMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemContent },
    ...recentHistory,
    { role: 'user', content: prompt },
  ];

  let streamed = '';
  const sourceType: ChatMessage['sourceType'] = sources.length > 0 ? 'hybrid' : 'llm';

  try {
    const result = await aiEngine.generate({
      modelId: params.modelId,
      messages: llmMessages,
      maxNewTokens: params.maxTokens,
      temperature: params.temperature,
      onResetOutput: () => {
        streamed = '';
        callbacks.onPhase('thinking', 'Switching to clean CPU engine...');
        callbacks.onPartialUpdate('', { sourceType, sources });
      },
      onToken: (token) => {
        if (params.isCancelled()) return;
        streamed += token;
        callbacks.onPhase(
          quickLooksLikeCoding(prompt) ? 'coding' : 'generating',
          quickLooksLikeCoding(prompt) ? 'Preparing the solution...' : 'Preparing your response...'
        );
        callbacks.onPartialUpdate(streamed, { sourceType, sources });
      },
    });

    const finalContent = ((result.text || streamed) + (result.interrupted ? '' : searchNotice)).trim();

    return {
      content: finalContent || streamed,
      sourceType,
      sources: sources.length > 0 ? sources : undefined,
      stopped: result.interrupted || params.isCancelled(),
    };
  } catch (err) {
    if (sources.length > 0) {
      const fallbackText = [
        'Here is verified information retrieved from public sources:',
        '',
        ...sources.map((s) => `### ${s.title}\n${s.snippet ?? ''}`),
        '',
        `> *The local AI model could not finish initializing (${
          err instanceof Error ? err.message : 'unavailable'
        }). Showing retrieved facts directly.*`,
      ].join('\n\n');
      return {
        content: fallbackText,
        sourceType: 'search',
        sources,
        stopped: false,
      };
    }
    throw err;
  }
}
