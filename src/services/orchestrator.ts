import type {
  ChatMessage,
  ProcessingPhase,
  ResponseStyleId,
  SourceLink,
} from '../types';
import { RESPONSE_STYLES } from '../config/models';
import { performWebSearch, shouldTriggerWebSearch } from './webSearch';
import { findRequestedWebsiteLink } from './linkDirectory';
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
 * Checks whether the user is asking directly about the AI's identity, developer,
 * platform, or model name. Always responds consistently as Open Lite (an Open GPT model).
 */
function getIdentityReply(input: string, style: ResponseStyleId): string | null {
  const s = input.toLowerCase().trim().replace(/[?.!,]+$/g, '');
  const isMl = detectMalayalam(input);

  const asksDeveloper =
    /\b(your|you|youre|u|this\s+(platform|app|site|website|ai|bot|model))\s+(developer|creator|maker|founder|owner|author|builder)(\s+name)?\b/.test(s) ||
    /\b(developer|creator|maker|founder|owner|author)(\s+name)?\s+of\s+(you|this|open\s*gpt|open\s*lite)\b/.test(s) ||
    /^(developer|creator|maker|founder|owner)\s*(name)?$/.test(s) ||
    /\bwho\s+(developed|created|built|made|owns|founded)\s+(you|this|open\s*gpt|open\s*lite)\b/.test(s);

  const asksPlatform =
    /\b(platform|website|site|app)\s+name\b/.test(s) ||
    /\bwhat\s+(is\s+)?this\s+(platform|website|site|app)\b/.test(s) ||
    /(പ്ലാറ്റ്ഫോം|ഡെവലപ്പർ|നിർമ്മിച്ച|ഉണ്ടാക്കിയ)/.test(input);

  const asksModelName =
    /\b(what|which)\s+(ai\s+)?model(\s+name)?\s+(are\s+you|is\s+this|do\s+you\s+use|you\s+use|is\s+it)\b/.test(s) ||
    /\b(your|this)\s+(ai\s+)?model(\s+name)?\b/.test(s) ||
    /\bmodel\s+name\b/.test(s) ||
    /\b(which|what)\s+ai\s+are\s+you\b/.test(s) ||
    /\bwho\s+(are\s+you|made\s+you|built\s+you|created\s+you|developed\s+you)\b/.test(s) ||
    /\bwhat\s+is\s+your\s+name\b/.test(s) ||
    /\bare\s+you\s+(an?\s+)?(open\s*ai|chatgpt|qwen|llama|claude|gemini)\b/.test(s) ||
    /(നീ\s*ആരാണ്|ഏത്\s*മോഡൽ|മോഡൽ\s*പേര്|നിന്റെ\s*പേര്)/.test(input);

  if (!asksDeveloper && !asksPlatform && !asksModelName) return null;

  if (asksDeveloper || asksPlatform) {
    if (isMl) {
      if (style === 'direct') {
        return 'ഈ പ്ലാറ്റ്ഫോമിന്റെ പേര് **Open GPT** എന്നാണ്. ഇത് വികസിപ്പിച്ചത് **Nadeem (`nadeemmhdm`)** ആണ്, ഇതിൽ പ്രവർത്തിക്കുന്നത് **Open Lite** (**Open GPT** മോഡൽ) ആണ്.';
      }
      return 'ഈ പ്ലാറ്റ്ഫോമിന്റെ പേര് **Open GPT** എന്നാണ് — **Open Lite** (**Open GPT** മോഡൽ) ഉപയോഗിച്ച് പ്രവർത്തിക്കുന്ന ഒരു പബ്ലിക് ഇൻ-ബ്രൗസർ AI അസിസ്റ്റന്റ്. ഇത് **Nadeem (`nadeemmhdm`)** വികസിപ്പിച്ച് പരിപാലിക്കുന്ന ഓപ്പൺ-സോഴ്സ് പ്രൊജക്റ്റാണ്.';
    }
    if (style === 'direct') {
      return 'This platform is **Open GPT**, developed by **Nadeem** (`nadeemmhdm`), powered by **Open Lite**, an **Open GPT** model.';
    }
    if (style === 'bullets') {
      return [
        '- **Platform name:** Open GPT',
        '- **Developer:** Nadeem (`nadeemmhdm`)',
        '- **AI Model:** Open Lite (Open GPT model)',
        '- **Website:** https://ai.qezvo.in/',
      ].join('\n');
    }
    return 'This platform is **Open GPT**, developed and maintained by **Nadeem** (`nadeemmhdm`). It runs **Open Lite**, an **Open GPT** model, directly inside your browser — free, private, and with no login required.';
  }

  if (isMl) {
    if (style === 'direct') {
      return 'ഞാൻ **Open GPT** പ്ലാറ്റ്ഫോമിലെ **Open Lite** (**Open GPT** മോഡൽ) ആണ്.';
    }
    return 'ഞാൻ **Open GPT** പ്ലാറ്റ്ഫോമിൽ പ്രവർത്തിക്കുന്ന **Open Lite** എന്ന **Open GPT** മോഡലാണ് — ചോദ്യങ്ങൾക്ക് മറുപടി നൽകാനും, കണക്കുകൾ ചെയ്യാനും, കോഡിംഗ് സഹായിക്കാനും, എഴുത്തുകൾ തയ്യാറാക്കാനും ബ്രൗസറിൽ തന്നെ പ്രവർത്തിക്കുന്ന AI അസിസ്റ്റന്റ്.';
  }

  if (style === 'direct') {
    return 'I am **Open Lite**, an **Open GPT** model.';
  }
  if (style === 'bullets') {
    return [
      'I am an **Open GPT** model.',
      '- **Model name:** Open Lite',
      '- **Platform:** Open GPT',
      '- **Developer:** Nadeem (`nadeemmhdm`)',
      '- **Runs:** Directly in your browser with no login required',
    ].join('\n');
  }
  return 'I am **Open Lite**, an **Open GPT** model powering **Open GPT**. I can help you with questions, math, coding, writing, translation, and Malayalam or English conversations — running right in your browser.';
}

/**
 * Compact system prompt keeping responses fast while setting Open Lite / Open GPT behavior.
 */
function buildSystemPrompt(params: {
  style: ResponseStyleId;
  displayName: string;
  searchContext?: string;
  isMalayalam: boolean;
}): string {
  const styleCfg =
    RESPONSE_STYLES.find((s) => s.id === params.style) ?? RESPONSE_STYLES[0];

  const parts = [
    `You are Open Lite, an accurate and helpful Open GPT model on the Open GPT platform (developed by Nadeem / nadeemmhdm). Never claim to be ChatGPT, OpenAI, Qwen, or created by Alibaba. Never invent fake URLs. Format any code cleanly inside fenced markdown code blocks with the language name. ${styleCfg.instruction}`,
  ];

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

  // Step 1: Open GPT / Open Lite identity behavior (with natural loading indicator!)
  const identityReply = getIdentityReply(prompt, style);
  if (identityReply) {
    callbacks.onPhase('thinking', 'Understanding your question...');
    await briefDelay(580);
    if (params.isCancelled()) {
      return { content: '', sourceType: 'llm', stopped: true };
    }
    callbacks.onPartialUpdate(identityReply, { sourceType: 'llm' });
    return {
      content: identityReply,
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
  if (quickLooksLikeMath(prompt)) {
    callbacks.onPhase('calculating', 'Checking the calculation...');
    const { solveMathQuery } = await import('./mathEngine');
    const mathSol = solveMathQuery(prompt, style);
    if (mathSol) {
      await briefDelay(480);
      if (params.isCancelled()) {
        return { content: '', sourceType: 'math', stopped: true };
      }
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
