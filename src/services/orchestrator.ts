import type {
  ChatMessage,
  ProcessingPhase,
  ResponseStyleId,
  SourceLink,
} from '../types';
import { RESPONSE_STYLES } from '../config/models';
import { performWebSearch, shouldTriggerWebSearch } from './webSearch';
import { findRequestedWebsiteLink } from './linkDirectory';
import { PLATFORM_SYSTEM_FACTS, matchPlatformKnowledge } from './platformKnowledge';
import { aiEngine } from './aiEngine';
import { solveLogic } from './logicEngine';
import { correctSpelling } from './spelling';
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

function briefDelay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function quickLooksLikeMath(input: string): boolean {
  const s = input.toLowerCase();
  return (
    /^\s*-?\d[\d,\s.]*[+\-*/^%×÷]\s*-?\d/.test(s) ||
    /\b(calculate|solve|equation|percentage|fraction|algebra|quadratic|average|mean|sequence|pattern|sqrt|simplify|sum\s+of)\b/.test(
      s
    ) ||
    /\d+\s*%\s*of\s*[\d,]+/.test(s) ||
    (/^[a-z0-9\s+\-*/^().=]+$/.test(s.trim()) && /[=+\-*/^]/.test(s) && /\d/.test(s))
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
 * Compact system prompt setting Open Lite (Open GPT model) identity, user-name
 * separation (never confuse user's name with AI's name), and verified platform facts.
 */
function buildSystemPrompt(params: {
  style: ResponseStyleId;
  displayName: string;
  searchContext?: string;
  isMalayalam: boolean;
}): string {
  const styleCfg =
    RESPONSE_STYLES.find((s) => s.id === params.style) ?? RESPONSE_STYLES[0];
  const cleanName = params.displayName.trim();

  const parts = [
    `Your name is Open Lite. You are an accurate, helpful Open GPT model on the Open GPT platform (developed by Nadeem / nadeemmhdm). Never claim to be ChatGPT, OpenAI, Gemma, Google, Qwen, or created by Alibaba. Never invent fake URLs. Users may misspell words or write informally: work out what they mean and answer that. Use the earlier messages to understand follow-up questions. If a question is truly unclear, ask one short question. Format any code cleanly inside fenced markdown code blocks with the language name. ${styleCfg.instruction}`,
  ];

  if (cleanName) {
    parts.push(
      `The user you are chatting with is named ${cleanName}. Address them warmly as ${cleanName} when appropriate, and NEVER say your own name is ${cleanName}.`
    );
  }

  parts.push(PLATFORM_SYSTEM_FACTS);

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
  const { style } = params;
  const original = params.prompt;
  const prompt = correctSpelling(original);
  const readAs = prompt === original ? '' : `> Read as: *${prompt.replace(/[*_<>]/g, '')}*\n\n`;
  const isMl = detectMalayalam(prompt);

  // Step 1: Verified Open GPT identity, user-name distinction, greetings, features,
  // security, models, and help (with natural loading animation!)
  const knowledgeMatch = matchPlatformKnowledge(prompt, style, params.displayName);
  // "ok" / "sheri" after a question is an answer, so let the model continue the chat.
  const lastReply = [...params.history].reverse().find((m) => m.role === 'assistant');
  const answersQuestion =
    /^(ok(ay)?|sheri|seri|alright|fine)$/i.test(prompt.trim()) && /\?\s*$/.test(lastReply?.content.trim() ?? '');
  if (knowledgeMatch && !answersQuestion) {
    const statusLabel =
      knowledgeMatch.category === 'security'
        ? 'Checking security details...'
        : knowledgeMatch.category === 'features' || knowledgeMatch.category === 'models'
          ? 'Preparing Open GPT overview...'
          : 'Understanding your question...';
    callbacks.onPhase('thinking', statusLabel);
    await briefDelay(520);
    if (params.isCancelled()) {
      return { content: '', sourceType: 'llm', stopped: true };
    }
    callbacks.onPartialUpdate(knowledgeMatch.reply, { sourceType: 'llm' });
    return {
      content: knowledgeMatch.reply,
      sourceType: 'llm',
      stopped: false,
    };
  }

  // Step 1.5: Verified official website links (with natural loading indicator!)
  const siteMatch = findRequestedWebsiteLink(prompt);
  if (siteMatch) {
    callbacks.onPhase('searching', 'Finding verified official link...');
    await briefDelay(520);
    if (params.isCancelled()) {
      return { content: '', sourceType: 'search', stopped: true };
    }
    const src: SourceLink[] = [
      {
        title: siteMatch.site.name,
        url: siteMatch.site.url,
        snippet: siteMatch.site.description,
      },
    ];
    callbacks.onPartialUpdate(siteMatch.markdown, {
      sourceType: 'search',
      sources: src,
    });
    return {
      content: siteMatch.markdown,
      sourceType: 'search',
      sources: src,
      stopped: false,
    };
  }

  // Step 2: Exact deterministic math & logic engine (lazy-loaded + smooth loading state)
  if (quickLooksLikeMath(prompt) || solveLogic(prompt)) {
    callbacks.onPhase('calculating', 'Checking the calculation...');
    const { solveMathQuery } = await import('./mathEngine');
    const mathSol = solveMathQuery(prompt, style);
    if (mathSol) {
      await briefDelay(480);
      if (params.isCancelled()) {
        return { content: '', sourceType: 'math', stopped: true };
      }
      callbacks.onPhase('calculating', 'Working through the steps...');
      callbacks.onPartialUpdate(readAs + mathSol.markdown, { sourceType: 'math' });
      return {
        content: readAs + mathSol.markdown,
        sourceType: 'math',
        stopped: false,
      };
    }
  }

  if (params.isCancelled()) {
    return { content: '', sourceType: 'llm', stopped: true };
  }

  // Step 3: Live public web search when enabled and relevant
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

  // Step 4: Real browser-based Open Lite inference (WebGPU q4 / WASM q4)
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

  const recentHistory = params.history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0)
    .slice(-6)
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content.slice(0, 900),
    }));

  const llmMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemContent },
    ...recentHistory,
    { role: 'user', content: original },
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
        `> *Open Lite could not finish initializing (${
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
