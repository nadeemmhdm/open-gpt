import type {
  ChatMessage,
  ProcessingPhase,
  ResponseStyleId,
  SourceLink,
} from '../types';
import { RESPONSE_STYLES } from '../config/models';
import {
  looksLikeCodingQuery,
  looksLikeMathQuery,
  solveMathQuery,
} from './mathEngine';
import {
  findBestKnowledgeMatch,
  saveToLocalKnowledge,
} from './knowledgeBase';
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
  knowledgeMatchScore?: number;
  knowledgeSource?: 'local' | 'shared';
}

function buildSystemPrompt(params: {
  style: ResponseStyleId;
  displayName: string;
  searchContext?: string;
  isMalayalam: boolean;
}): string {
  const styleCfg =
    RESPONSE_STYLES.find((s) => s.id === params.style) ?? RESPONSE_STYLES[0];

  const lines = [
    'You are Open GPT, a helpful, honest, public AI assistant running directly in the user’s browser.',
    `Response style instruction: ${styleCfg.instruction}`,
    'Format responses cleanly using Markdown (headings, bold, lists, tables, code blocks with language tags, and LaTeX math when useful).',
    'Never fabricate facts, citations, URLs, or search results. If you are unsure, say so clearly.',
  ];

  if (params.displayName.trim()) {
    lines.push(`The user prefers to be called "${params.displayName.trim()}". Use their name naturally only when warm and appropriate.`);
  }

  if (params.isMalayalam) {
    lines.push('The user is communicating in Malayalam. Respond clearly and naturally in Malayalam (keeping technical terms or code in English when helpful).');
  }

  if (params.searchContext) {
    lines.push(
      'Use the verified public information below to ground your response accurately. Do not invent additional URLs or facts beyond what is verified:\n\n' +
        params.searchContext
    );
  }

  return lines.join('\n\n');
}

export async function runAssistantPipeline(
  params: {
    prompt: string;
    history: ChatMessage[];
    modelId: string;
    style: ResponseStyleId;
    displayName: string;
    webSearchEnabled: boolean;
    knowledgeEnabled: boolean;
    autoSaveKnowledge: boolean;
    temperature: number;
    maxTokens: number;
    isCancelled: () => boolean;
    forceWebSearch?: boolean;
  },
  callbacks: OrchestratorCallbacks
): Promise<OrchestratorResult> {
  const { prompt, style } = params;
  const isMl = detectMalayalam(prompt);

  // Step 1: Dedicated deterministic math & logical engine (100% exact!)
  if (looksLikeMathQuery(prompt)) {
    callbacks.onPhase('calculating', 'Checking the calculation...');
    const mathSol = solveMathQuery(prompt, style);
    if (mathSol) {
      callbacks.onPhase('calculating', 'Working through the steps...');
      // Smooth quick reveal for natural polish
      callbacks.onPartialUpdate(mathSol.markdown, { sourceType: 'math' });
      return {
        content: mathSol.markdown,
        sourceType: 'math',
        stopped: false,
      };
    }
  } else {
    // Also try silent exact detection for plain expressions like "15*24"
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

  // Step 2: Check local encrypted knowledge & shared curated public knowledge
  if (params.knowledgeEnabled && !params.forceWebSearch) {
    callbacks.onPhase('checking-knowledge', 'Understanding your question...');
    const match = await findBestKnowledgeMatch(prompt);
    if (match && !match.expired && style === 'balanced') {
      const originLabel = match.entry.origin === 'shared' ? 'shared' : 'local';
      callbacks.onPartialUpdate(match.entry.answer, {
        sourceType: 'knowledge',
        sources: match.entry.sources,
        knowledgeMatchScore: match.score,
        knowledgeSource: originLabel,
      });
      return {
        content: match.entry.answer,
        sourceType: 'knowledge',
        sources: match.entry.sources,
        stopped: false,
        knowledgeMatchScore: match.score,
        knowledgeSource: originLabel,
      };
    }
  }

  if (params.isCancelled()) {
    return { content: '', sourceType: 'llm', stopped: true };
  }

  // Step 3: Live public web search when toggled & relevant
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

      // Exact live weather data can be answered immediately with verified figures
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

  // Step 4: Real browser-based open-weight LLM inference (WebGPU / WASM)
  if (looksLikeCodingQuery(prompt)) {
    callbacks.onPhase('coding', 'Understanding your code...');
  } else {
    callbacks.onPhase('thinking', 'Analyzing the information...');
  }

  const systemContent = buildSystemPrompt({
    style,
    displayName: params.displayName,
    searchContext: searchContext || undefined,
    isMalayalam: isMl,
  });

  // Trim conversation history safely to fit small-model context windows smoothly
  const recentHistory = params.history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0)
    .slice(-6)
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content.slice(0, 1200),
    }));

  const llmMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemContent },
    ...recentHistory,
    { role: 'user', content: prompt },
  ];

  let streamed = '';
  const sourceType: ChatMessage['sourceType'] =
    sources.length > 0 ? 'hybrid' : 'llm';

  try {
    const result = await aiEngine.generate({
      modelId: params.modelId,
      messages: llmMessages,
      maxNewTokens: params.maxTokens,
      temperature: params.temperature,
      onToken: (token) => {
        if (params.isCancelled()) return;
        streamed += token;
        callbacks.onPhase(
          looksLikeCodingQuery(prompt) ? 'coding' : 'generating',
          looksLikeCodingQuery(prompt) ? 'Preparing the solution...' : 'Preparing your response...'
        );
        callbacks.onPartialUpdate(streamed, { sourceType, sources });
      },
    });

    const finalContent = ((result.text || streamed) + (result.interrupted ? '' : searchNotice)).trim();

    // Auto-save helpful grounded factual answers locally for faster future reuse
    if (
      !result.interrupted &&
      params.autoSaveKnowledge &&
      sources.length > 0 &&
      finalContent.length >= 60
    ) {
      saveToLocalKnowledge({
        question: prompt,
        answer: finalContent,
        sources,
        tags: ['web-learned'],
        origin: 'local',
        expiresInDays: 30,
      }).catch(() => {
        // non-fatal background save
      });
    }

    return {
      content: finalContent || streamed,
      sourceType,
      sources: sources.length > 0 ? sources : undefined,
      stopped: result.interrupted || params.isCancelled(),
    };
  } catch (err) {
    // If real LLM download/init fails while we DO have verified search snippets,
    // surface the real verified snippets honestly rather than failing completely.
    if (sources.length > 0) {
      const fallbackText = [
        'Here is verified information retrieved from public sources:',
        '',
        ...sources.map((s) => `### ${s.title}\n${s.snippet ?? ''}`),
        '',
        `> *The local AI model could not finish initializing (${
          err instanceof Error ? err.message : 'unavailable'
        }). Showing retrieved facts directly without fabricating extra text.*`,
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
