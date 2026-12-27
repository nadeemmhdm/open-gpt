import { matchSmallTalk } from './smallTalk.ts';
import type { ResponseStyleId } from '../types';
import { detectMalayalam } from './sanitizer.ts';

export type PlatformKnowledgeCategory =
  | 'identity'
  | 'user-name'
  | 'greeting'
  | 'gratitude'
  | 'features'
  | 'security'
  | 'models'
  | 'help';

export interface PlatformKnowledgeMatch {
  reply: string;
  category: PlatformKnowledgeCategory;
}

/**
 * Compact verified platform facts included in the LLM system prompt so even
 * follow-up questions about Open GPT stay grounded and consistent.
 */
export const PLATFORM_SYSTEM_FACTS =
  'Platform facts: Open GPT (https://ai.qezvo.in/) runs Open Lite (an Open GPT model) 100% locally in the visitor browser via WebGPU/WASM q4 with zero login and no backend server. Features: exact math engine, separate code view with line numbers & copy, web search with verified links, Text-to-Speech voice selector & auto-speak, 30-day AES-GCM encrypted local chat history, edit & resend, message queue & Force Send, 8 response styles (including Friendly and Professional), Ctrl+K command palette, English & Malayalam. Security: HTTPS, CSP, DOMPurify/rehype-sanitize XSS protection, strict URL validation, math allowlist, worker model allowlist.';

function pickVariant(options: string[], seedText: string): string {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  const idx = (hash + Math.floor(Date.now() / 60000)) % options.length;
  return options[idx];
}

function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[?.!,;:\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatNameSuffix(displayName: string): string {
  const clean = displayName.trim();
  return clean ? `, **${clean}**` : '';
}

function buildIdentityReply(
  style: ResponseStyleId,
  isMl: boolean,
  focus: 'developer' | 'name'
): string {
  if (focus === 'developer') {
    if (isMl) {
      if (style === 'direct') {
        return 'ഈ പ്ലാറ്റ്ഫോം **Open GPT** ആണ്. ഇത് വികസിപ്പിച്ചത് **Nadeem (`nadeemmhdm`)** ആണ്. ഇതിലെ AI മോഡൽ **Open Lite** (**Open GPT** മോഡൽ) ആണ്.';
      }
      if (style === 'friendly') {
        return 'ഹായ്! ഈ പ്ലാറ്റ്ഫോമിന്റെ പേര് **Open GPT** എന്നാണ്. ഇത് സ്നേഹത്തോടെ വികസിപ്പിച്ച് പരിപാലിക്കുന്നത് **Nadeem (`nadeemmhdm`)** ആണ്. ഇവിടെ പ്രവർത്തിക്കുന്നത് **Open Lite** എന്ന **Open GPT** മോഡലാണ് — പൂർണ്ണമായും ഫ്രീയും പ്രൈവറ്റും!';
      }
      return 'ഈ പ്ലാറ്റ്ഫോമിന്റെ പേര് **Open GPT** എന്നാണ് — **Open Lite** (**Open GPT** മോഡൽ) ഉപയോഗിച്ച് പ്രവർത്തിക്കുന്ന ഒരു പബ്ലിക് ഇൻ-ബ്രൗസർ AI അസിസ്റ്റന്റ്. ഇത് **Nadeem (`nadeemmhdm`)** വികസിപ്പിച്ച് പരിപാലിക്കുന്ന ഓപ്പൺ-സോഴ്സ് പ്രൊജക്റ്റാണ്.';
    }

    if (style === 'direct') {
      return 'This platform is **Open GPT**, developed by **Nadeem** (`nadeemmhdm`), running **Open Lite**, an **Open GPT** model.';
    }
    if (style === 'friendly') {
      return 'Hi there! This platform is **Open GPT**, built and maintained by **Nadeem** (`nadeemmhdm`). Inside, I run as **Open Lite** — an **Open GPT** model right in your browser, completely free and private. Happy to help with anything you need!';
    }
    if (style === 'professional') {
      return [
        '### Platform Overview',
        '**Open GPT** is a public, zero-login browser-based AI assistant hosted at [https://ai.qezvo.in/](https://ai.qezvo.in/).',
        '',
        '- **Platform Name:** Open GPT',
        '- **AI Model:** Open Lite (Open GPT model)',
        '- **Developer & Maintainer:** Nadeem (`nadeemmhdm`)',
        '- **Architecture:** Client-side WebGPU / WebAssembly inference with no dedicated backend server',
      ].join('\n');
    }
    if (style === 'bullets') {
      return [
        '- **Platform name:** Open GPT',
        '- **AI model:** Open Lite (Open GPT model)',
        '- **Developer:** Nadeem (`nadeemmhdm`)',
        '- **Website:** https://ai.qezvo.in/',
      ].join('\n');
    }
    if (style === 'beginner') {
      return 'Think of **Open GPT** as a smart helper that lives right inside your web browser instead of on a distant company computer. It was created by **Nadeem** (`nadeemmhdm`), and the AI brain powering it is called **Open Lite**, an **Open GPT** model — free, private, and ready with no sign-up.';
    }
    return 'This platform is **Open GPT**, developed and maintained by **Nadeem** (`nadeemmhdm`). It runs **Open Lite**, an **Open GPT** model, directly inside your browser — free, private, and with no login required.';
  }

  // focus === 'name' (AI's own name / model name)
  if (isMl) {
    if (style === 'direct') {
      return 'എന്റെ പേര് **Open Lite** (**Open GPT** മോഡൽ) എന്നാണ്.';
    }
    if (style === 'friendly') {
      return 'എന്റെ പേര് **Open Lite** എന്നാണ് — **Open GPT** പ്ലാറ്റ്ഫോമിലെ ഒരു **Open GPT** മോഡൽ! കണക്കുകൾ, കോഡിംഗ്, മലയാളം & ഇംഗ്ലീഷ് ചാറ്റ് എന്നിവയ്ക്കായി ഞാൻ എപ്പോഴും തയ്യാറാണ്.';
    }
    return 'ഞാൻ **Open Lite** ആണ് — **Open GPT** പ്ലാറ്റ്ഫോമിൽ പ്രവർത്തിക്കുന്ന ഒരു **Open GPT** മോഡൽ. ചോദ്യങ്ങൾക്ക് മറുപടി നൽകാനും, കണക്കുകൾ ചെയ്യാനും, കോഡിംഗ് സഹായിക്കാനും, എഴുത്തുകൾ തയ്യാറാക്കാനും ബ്രൗസറിൽ തന്നെ പ്രവർത്തിക്കുന്ന AI അസിസ്റ്റന്റാണ് ഞാൻ.';
  }

  if (style === 'direct') {
    return 'My name is **Open Lite**, an **Open GPT** model on **Open GPT**.';
  }
  if (style === 'friendly') {
    return 'I am **Open Lite**, an **Open GPT** model powering **Open GPT**! Always glad to chat, solve math, write code, or explore ideas with you right inside your browser.';
  }
  if (style === 'professional') {
    return [
      'My name is **Open Lite**, an **Open GPT** model operating on the **Open GPT** platform ([ai.qezvo.in](https://ai.qezvo.in/)).',
      '',
      '- **Model Name:** Open Lite',
      '- **Model Family:** Open GPT model',
      '- **Platform:** Open GPT (developed by Nadeem / `nadeemmhdm`)',
      '- **Execution:** Local in-browser inference (WebGPU with WASM fallback)',
    ].join('\n');
  }
  if (style === 'bullets') {
    return [
      'My name is **Open Lite** (an **Open GPT** model).',
      '- **Platform:** Open GPT',
      '- **Developer:** Nadeem (`nadeemmhdm`)',
      '- **Runs:** Directly in your browser with no login required',
    ].join('\n');
  }
  if (style === 'beginner') {
    return 'My name is **Open Lite**! I am an **Open GPT** model that runs right inside your web browser on the **Open GPT** platform. You can think of me as a helpful study, math, and coding buddy with no account needed.';
  }
  return 'My name is **Open Lite**, an **Open GPT** model powering **Open GPT** (developed by **Nadeem**, `nadeemmhdm`). I can help you with questions, exact math, coding, writing, translation, and English or Malayalam conversations — running right in your browser.';
}

function buildUserNameReply(displayName: string, style: ResponseStyleId, isMl: boolean): string {
  const clean = displayName.trim();
  if (!clean) {
    if (isMl) {
      return 'നിങ്ങളുടെ പേര് ഇപ്പോൾ സേവ് ചെയ്തിട്ടില്ല. മുകളിലെ **Settings** ബട്ടൺ തുറന്ന് നിങ്ങളുടെ പേര് നൽകാം. എന്റെ പേര് **Open Lite** (**Open GPT** മോഡൽ) എന്നാണ്.';
    }
    return "You haven't set a display name yet — you can add one anytime inside **Settings**. By the way, my name is **Open Lite**, an **Open GPT** model!";
  }

  if (isMl) {
    return `നിങ്ങളുടെ പേര് **${clean}** എന്നാണ്! എന്റെ പേര് **Open Lite** (**Open GPT** മോഡൽ) എന്നാണ്.`;
  }
  if (style === 'direct') {
    return `Your name is **${clean}**. My name is **Open Lite** (**Open GPT** model).`;
  }
  if (style === 'friendly') {
    return `Your name is **${clean}**! Great to chat with you again. And I'm **Open Lite**, your **Open GPT** model assistant.`;
  }
  if (style === 'professional') {
    return `Your saved display name is **${clean}** (stored locally on this device). My name is **Open Lite**, an **Open GPT** model on **Open GPT**.`;
  }
  return `Your name is **${clean}** (saved locally in your browser preferences). My name is **Open Lite**, an **Open GPT** model running on **Open GPT**.`;
}

function buildGreetingReply(
  s: string,
  raw: string,
  style: ResponseStyleId,
  displayName: string,
  isMl: boolean
): string {
  const nameTag = formatNameSuffix(displayName);
  const plainName = displayName.trim() ? `, ${displayName.trim()}` : '';

  if (/(സുഖമാണോ|how\s+are\s+you|how\s+r\s+u|hows\s+it\s+going|how\s+do\s+you\s+do)/.test(s) || /സുഖമാണോ/.test(raw)) {
    if (isMl) {
      return `എനിക്ക് സുഖമാണ്${nameTag}! ഞാൻ **Open Lite** (**Open GPT** മോഡൽ) ആണ്. ഇന്ന് എന്ത് സഹായമാണ് വേണ്ടത്?`;
    }
    if (style === 'professional') {
      return `Thank you for asking${nameTag}. All systems are ready and running locally in your browser. How may I assist you today?`;
    }
    if (style === 'direct') {
      return `Running great${nameTag}! What can I help with?`;
    }
    return pickVariant(
      [
        `Doing great${nameTag}! I'm **Open Lite** on **Open GPT** — ready to help with math, code, writing, or anything on your mind. How are you doing?`,
        `All systems running smoothly${nameTag}! What would you like to explore or solve today?`,
      ],
      s
    );
  }

  if (/(good\s+morning|gm\b)/.test(s) || /സുപ്രഭാതം/.test(raw)) {
    if (isMl) return `സുപ്രഭാതം${nameTag}! നല്ലൊരു ദിവസം ആശംസിക്കുന്നു. ഇന്ന് എന്താണ് ചോദിക്കേണ്ടത്?`;
    if (style === 'professional') {
      return `Good morning${nameTag}. I am ready to assist you with research, calculations, coding, or drafting today. Where shall we begin?`;
    }
    return `Good morning${nameTag}! Hope your day is off to a great start. What would you like to tackle first?`;
  }

  if (/(good\s+afternoon)/.test(s)) {
    if (style === 'professional') {
      return `Good afternoon${nameTag}. How can I support your work today?`;
    }
    return `Good afternoon${nameTag}! Ready for a quick answer, some clean code, or a tough math problem?`;
  }

  if (/(good\s+evening)/.test(s)) {
    if (style === 'professional') {
      return `Good evening${nameTag}. Let me know how I can help wrap up your tasks or explore a new topic.`;
    }
    return `Good evening${nameTag}! Unwinding with ideas or finishing up a project? I'm here to help.`;
  }

  if (/(good\s+night|gn\b)/.test(s) || /ശുഭരാത്രി/.test(raw)) {
    if (isMl) return `ശുഭരാത്രി${nameTag}! നല്ല ഉറക്കം ആശംസിക്കുന്നു. എപ്പോൾ വേണമെങ്കിലും **Open GPT** ഇവിടെയുണ്ടാകും.`;
    return `Good night${nameTag}! Rest well — **Open GPT** will be right here in your browser whenever you're back.`;
  }

  if (isMl) {
    return pickVariant(
      [
        `നമസ്കാരം${nameTag}! ഞാൻ **Open Lite** (**Open GPT** മോഡൽ) ആണ്. ഇന്ന് എന്ത് സഹായമാണ് വേണ്ടത്?`,
        `ഹായ്${nameTag}! കണക്കുകൾ, കോഡിംഗ്, എഴുത്തുകൾ അല്ലെങ്കിൽ സംശയങ്ങൾ — എന്തും ചോദിക്കാം.`,
      ],
      raw
    );
  }

  if (style === 'direct') {
    return `Hello${nameTag}! How can I help?`;
  }
  if (style === 'professional') {
    return pickVariant(
      [
        `Hello${nameTag}. Welcome to **Open GPT**. I am **Open Lite**, ready to assist with technical questions, analysis, calculations, or writing.`,
        `Good day${nameTag}. How may I assist you today?`,
      ],
      s
    );
  }
  if (style === 'friendly') {
    return pickVariant(
      [
        `Hey${nameTag}! So glad to see you! I'm **Open Lite** on **Open GPT** — ask me anything, from quick math to coding ideas or Malayalam chat.`,
        `Hi there${plainName}! What are we building, solving, or learning today?`,
        `Welcome${nameTag}! Pull up a chair — I'm here whenever you have a question or fresh idea.`,
      ],
      s
    );
  }
  if (style === 'bullets') {
    return [
      `Hi${nameTag}! I am **Open Lite**, an **Open GPT** model. I can help you with:`,
      '- Exact math, algebra & logic puzzles',
      '- Code generation, debugging & separate copyable code views',
      '- Explanations, writing, grammar & English/Malayalam chat',
      '- Web search with verified links & voice read-aloud',
    ].join('\n');
  }
  return pickVariant(
    [
      `Hey${nameTag}! Welcome to **Open GPT**. I'm **Open Lite** — what would you like to explore today?`,
      `Hello${nameTag}! Ask me about math, coding, writing, science, or Malayalam & English topics.`,
      `Hi${nameTag}! Ready to solve something interesting together?`,
    ],
    s
  );
}

function buildGratitudeOrByeReply(
  s: string,
  style: ResponseStyleId,
  displayName: string,
  isMl: boolean,
  isBye: boolean
): string {
  const nameTag = formatNameSuffix(displayName);
  if (isBye) {
    if (isMl) return `വിട${nameTag}! പിന്നീട് സംസാരിക്കാം. **Open GPT** എപ്പോഴും സഹായിക്കാൻ തയ്യാറാണ്.`;
    if (style === 'professional') {
      return `Goodbye${nameTag}. Feel free to return to **Open GPT** whenever you need further assistance.`;
    }
    return `Take care${nameTag}! Come back anytime you want to chat or solve something new.`;
  }
  if (isMl) return `സന്തോഷം${nameTag}! ഇനി എന്തെങ്കിലും സഹായം വേണമെങ്കിൽ ചോദിക്കൂ.`;
  if (style === 'direct') return `You're welcome${nameTag}!`;
  if (style === 'professional') {
    return `You are very welcome${nameTag}. Please let me know if there is anything else I can assist you with.`;
  }
  return pickVariant(
    [
      `You're very welcome${nameTag}! Let me know what you'd like to explore next.`,
      `Happy to help${nameTag}! Anytime you have another question, just ask.`,
    ],
    s
  );
}

function buildFeaturesReply(style: ResponseStyleId, isMl: boolean): string {
  if (isMl) {
    return [
      '### **Open GPT** പ്രധാന ഫീച്ചറുകൾ',
      '- **Open Lite** (Open GPT മോഡൽ) — ബ്രൗസറിൽ തന്നെ പ്രവർത്തിക്കുന്നു (ലോഗിൻ വേണ്ട)',
      '- **കൃത്യമായ കണക്കുകൾ:** അരിത്മെറ്റിക്, ശതമാനം, ഭിന്നസംഖ്യകൾ, ആൾജിബ്ര, പാറ്റേണുകൾ',
      '- **കോഡിംഗ് & കോഡ് വ്യൂ:** സിന്റാക്സ് ഹൈലൈറ്റിംഗ്, ലൈൻ നമ്പറുകൾ, Wrap, Collapse, Copy ബട്ടൺ',
      '- **വെബ് സെർച്ച് & ലിങ്കുകൾ:** വിശ്വസനീയമായ പൊതു സ്രോതസ്സുകളും ഔദ്യോഗിക വെബ്സൈറ്റ് ലിങ്കുകളും',
      '- **ശബ്ദ വായന (TTS):** വോയിസ് മാറ്റം, സ്പീഡ്/പിച്ച് കൺട്രോൾ, Live Test, Auto-Speak',
      '- **സുരക്ഷിത ചാറ്റ് ഹിസ്റ്ററി:** AES-GCM എൻക്രിപ്ഷൻ, 30 ദിവസത്തെ ഓട്ടോ-ഡിലീറ്റ്',
      '- **മലയാളം & ഇംഗ്ലീഷ്:** 8 മറുപടി ശൈലികൾ (Friendly, Professional ഉൾപ്പെടെ)',
    ].join('\n');
  }

  if (style === 'direct') {
    return '**Open GPT** (powered by **Open Lite**) provides in-browser AI chat, exact math, syntax-highlighted code blocks, live web search, verified website links, text-to-speech voices, 8 response styles, English & Malayalam chat, and AES-GCM encrypted 30-day local chat history.';
  }
  if (style === 'friendly') {
    return [
      'Here is everything I can do for you right here inside **Open GPT**:',
      '',
      '- **Chat privately:** Powered by **Open Lite** (an **Open GPT** model) right in your browser — no sign-up needed!',
      '- **Nail the math:** Dedicated math & logic solver for exact calculations, percentages, fractions, equations, and patterns.',
      '- **Clean code views:** Dedicated code cards with syntax highlighting, line numbers, Wrap, Collapse, and one-click **Copy code**.',
      '- **Stay grounded:** Public web search with sources plus a verified directory of official website links.',
      '- **Speak answers aloud:** Pick your voice, tweak speed/pitch, run a live **Test Voice**, or turn on **Auto-Speak**.',
      '- **8 answer styles:** Switch smoothly between Balanced, Friendly, Professional, Direct, Detailed, Step-by-step, Beginner, and Bullets.',
      '- **Smooth workflow:** Edit & resend messages, regenerate in place, queue messages, Force Send, and jump anywhere with `Ctrl+K`.',
    ].join('\n');
  }
  if (style === 'professional') {
    return [
      '### Open GPT Platform Capabilities',
      '**Open GPT** ([ai.qezvo.in](https://ai.qezvo.in/)) delivers client-side AI assistance using the **Open Lite** model family with no backend dependency.',
      '',
      '| Category | Included Capabilities |',
      '| --- | --- |',
      '| **Inference** | Local WebGPU (`q4`) with automatic WebAssembly (`q4`) fallback |',
      '| **Mathematics** | Deterministic arithmetic, percentages, fractions, algebra & sequence solver |',
      '| **Coding** | Dedicated code container with highlighting, line numbers, Wrap, Collapse & Copy |',
      '| **Information** | Public web search grounding & verified official website link directory |',
      '| **Voice (TTS)** | Voice selector, speed/pitch controls, live preview & Auto-Speak mode |',
      '| **Presentation** | 8 response styles (Balanced, Friendly, Professional, Direct, Detailed, Steps, Simple, Bullets) |',
      '| **Productivity** | Edit & resend, in-place regenerate, message queue, Force Send & `Ctrl+K` palette |',
      '| **History & Privacy** | Local IndexedDB storage with Web Crypto `AES-GCM` & 30-day auto-expiry |',
    ].join('\n');
  }
  return [
    '### What Open GPT Can Do',
    '- **Real in-browser AI:** Powered by **Open Lite** (an **Open GPT** model) with no login or backend server.',
    '- **Exact Math & Logic Engine:** Accurate arithmetic, percentages, fractions, equations, and number patterns.',
    '- **Dedicated Code View:** Separate dark code card with syntax highlighting, line numbers, Wrap, Collapse, and **Copy code**.',
    '- **Web Search & Verified Links:** Grounds answers from public sources and provides verified official website links.',
    '- **Voice Read-Aloud (TTS):** Change voice, adjust speed/pitch, run a live **Test Voice**, or enable **Auto-Speak**.',
    '- **8 Response Styles:** Balanced, Friendly, Professional, Direct, Detailed, Step-by-step, Beginner-friendly, and Bullet points.',
    '- **English & Malayalam:** Natural conversations, writing, grammar fixes, summarization, and translation.',
    '- **Smart Chat Controls:** Edit & resend, in-place regenerate, message queue, Force Send, `Ctrl+K` command palette, and 30-day auto-deleting chat history.',
  ].join('\n');
}

function buildSecurityReply(style: ResponseStyleId, isMl: boolean): string {
  if (isMl) {
    return [
      '### **Open GPT** സുരക്ഷ & സ്വകാര്യത',
      '- **ലോഗിൻ ഇല്ല, സെർവർ ഇല്ല:** AI മോഡൽ നേരിട്ട് നിങ്ങളുടെ ബ്രൗസറിലാണ് പ്രവർത്തിക്കുന്നത്.',
      '- **AES-GCM എൻക്രിപ്ഷൻ:** ചാറ്റുകളും സെറ്റിംഗ്സും ബ്രൗസറിലെ IndexedDB-യിൽ ലോക്കലായി എൻക്രിപ്റ്റ് ചെയ്താണ് സൂക്ഷിക്കുന്നത്.',
      '- **30-ദിവസത്തെ ഓട്ടോ-ഡിലീറ്റ്:** പഴയ ചാറ്റുകൾ 30 ദിവസത്തിനുശേഷം സ്വയമേവ നീക്കം ചെയ്യപ്പെടും.',
      '- **XSS & URL സുരക്ഷ:** `DOMPurify`, `rehype-sanitize`, കർശനമായ CSP, phishing URL ഫിൽറ്ററുകൾ, math injection allowlist, worker model allowlist.',
      '- **സത്യസന്ധമായ കുറിപ്പ്:** ബ്രൗസർ സ്റ്റോറേജ് നിങ്ങളുടെ ഉപകരണത്തിൽ തന്നെയുള്ളതാണ് — ഏത് സമയത്തും **Settings → Clear All Data** വഴി പൂർണ്ണമായി മായ്ക്കാം.',
    ].join('\n');
  }

  if (style === 'direct') {
    return '**Open GPT** runs locally with zero login or backend server, encrypts local chats in IndexedDB using Web Crypto `AES-GCM`, auto-deletes chats after 30 days, and enforces HTTPS, strict CSP, `DOMPurify`/`rehype-sanitize` XSS protection, safe URL validation, math allowlisting, and a worker model allowlist.';
  }
  if (style === 'professional') {
    return [
      '### Security & Privacy Architecture',
      '**Open GPT** follows a zero-account, client-side architecture designed to minimize data exposure:',
      '',
      '- **Local-Only Execution:** Prompts run directly inside your browser via WebGPU/WASM. There is no application backend or login database.',
      '- **Local Storage Encryption:** Conversations and preferences are stored in IndexedDB using Web Crypto API `AES-GCM` encryption, with automatic **30-day retention pruning** and one-click full deletion.',
      '- **Application Hardening:** Strict Content Security Policy (CSP) without inline script execution, `DOMPurify` + `rehype-sanitize` HTML/code sanitization, strict `https:`/`http:` URL checks blocking `javascript:`, `data:`, and credential-phishing (`user:pass@`) URLs.',
      '- **Compute Safety:** Math expressions pass through an allowlist/blocklist before evaluation, and the AI worker only loads explicitly allowlisted model IDs.',
      '- **Static Hosting Note:** Browser-based storage is device-local rather than a hardware vault, and server-level HTTP security headers depend on the CDN edge layer (e.g., Cloudflare Transform Rules). Report issues via `/.well-known/security.txt`.',
    ].join('\n');
  }
  return [
    '### Security & Privacy in Open GPT',
    '- **No login, no account, no backend server:** Your chats never go to a custom database.',
    '- **Encrypted local storage:** Conversations are stored locally in IndexedDB with Web Crypto `AES-GCM` encryption and **auto-delete after 30 days**.',
    '- **XSS & injection protection:** Strict CSP, `DOMPurify` locked to safe syntax spans, `rehype-sanitize` (external images stripped), and math engine allowlisting.',
    '- **Safe links:** Blocks `javascript:`, `data:`, `file:`, control characters, and `user:pass@` credential-phishing URLs.',
    '- **Model allowlist:** The AI Web Worker only loads verified, allowlisted Hugging Face model IDs.',
    '- **You stay in control:** Delete individual chats or wipe everything anytime in **Settings → Privacy & Data**. *(Honest note: because everything runs in your browser, local encryption protects stored records inside browser storage on this device rather than replacing a dedicated server vault.)*',
  ].join('\n');
}

function buildModelsReply(style: ResponseStyleId, isMl: boolean): string {
  if (isMl) {
    return [
      '### **Open Lite** മോഡലുകൾ (Open GPT)',
      '- **Open Lite** *(Default)* — ~880 MB (`q4`, 36T tokens). മികച്ച വേഗത, ഇംഗ്ലീഷ് & മലയാളം.',
      '- **Open Lite Pro** — ~2.0 GB (`q4`, 36T tokens). ഉയർന്ന കൃത്യതയും ആഴത്തിലുള്ള കോഡിംഗും.',
      '- **Open Lite Classic** — ~500 MB (`q4`). ഭാരം കുറഞ്ഞ മൾട്ടിലിംഗ്വൽ ഓൾ-റൗണ്ടർ.',
      '- **Open Lite Mini** — ~370 MB (`q4`). വേഗതയേറിയ ചെറിയ ഡൗൺലോഡ്.',
      '- **Open Lite Compact** — ~300 MB (`q4`). വേഗത്തിലുള്ള ചാറ്റിനും റീറൈറ്റിംഗിനും.',
      '- **Open Lite Nano** — ~200 MB (`q4`). ഏറ്റവും ചെറിയ മോഡൽ.',
      '',
      '> *ഓരോ Open Lite മോഡലും ബ്രൗസറിൽ WebGPU (`q4`) വഴി പ്രവർത്തിക്കുന്നു; പിന്തുണ ഇല്ലെങ്കിൽ സ്വയമേവ WebAssembly (`q4`)-ലേക്ക് മാറും.*',
    ].join('\n');
  }

  if (style === 'direct') {
    return '**Open GPT** offers six **Open Lite** models: **Open Lite** (default, ~880 MB, 36T tokens), **Open Lite Pro** (~2.0 GB, 36T tokens), **Open Lite Classic** (~500 MB, multilingual), **Open Lite Mini** (~370 MB), **Open Lite Compact** (~300 MB), and **Open Lite Nano** (~200 MB) — all running locally via WebGPU/WASM `q4`.';
  }
  return [
    '### Open Lite Models & How Open GPT Works',
    '| Model Name | Download | Strengths | Best For |',
    '| --- | --- | --- | --- |',
    '| **Open Lite** *(Default)* | ~880 MB | `q4`, **36T tokens**, EN + മലയാളം | Everyday chat, math & coding |',
    '| **Open Lite Pro** | ~2.0 GB | `q4`, **36T tokens**, EN + മലയാളം | Deepest coding, reasoning & multilingual quality |',
    '| **Open Lite Classic** | ~500 MB | `q4`, EN + മലയാളം | Lighter all-rounder for chat & basic code |',
    '| **Open Lite Mini** | ~370 MB | `q4`, fast English | Fastest everyday download & low RAM |',
    '| **Open Lite Compact** | ~300 MB | `q4`, compact | Quick chat & rewriting on modest PCs |',
    '| **Open Lite Nano** | ~200 MB | `q4`, smallest size | Weakest desktops & simple short replies |',
    '',
    '### How Open GPT Keeps Answers Accurate',
    'Because **Open GPT** runs statically in your browser (with zero backend server), it cannot retrain neural network weights on the fly. Instead, it combines:',
    '1. **Open Lite open-weight models** (including 36T-token models) running locally via WebGPU `q4` (with automatic WASM `q4` fallback).',
    '2. **Deterministic Math & Logic Engine** for exact calculations and step-by-step proofs.',
    '3. **Built-in Platform Knowledge** for accurate answers about Open GPT features, models, and security.',
    '4. **Live Public Web Search & Verified Links** when current facts or official URLs are needed.',
    '',
    'Switch models anytime inside **Settings → Model**.',
  ].join('\n');
}

function buildHelpReply(style: ResponseStyleId): string {
  if (style === 'direct') {
    return 'Open **Settings** (gear icon) to change the AI model, display name, TTS voice, Auto-Speak, theme, or clear data. Press `Ctrl+K` for quick actions, `Alt+N` for a new chat, and `Alt+S` to toggle the sidebar.';
  }
  return [
    '### Quick Guide & Shortcuts',
    '- **Change AI model or display name:** Click the **Settings** (gear) icon in the top bar.',
    '- **Change Voice / Auto-Speak:** **Settings → Voice & Read-Aloud** (pick a voice, adjust speed/pitch, click **Test Voice**, or toggle **Auto-Speak** — also available as a pill in the composer).',
    '- **Switch Answer Style:** Use the style pill inside the chat composer (Balanced, Friendly, Professional, Direct, Detailed, Steps, Simple, Bullets).',
    '- **Edit & Resend / Regenerate:** Hover your message to edit & resend in place, or click Regenerate on an AI reply.',
    '- **Message Queue & Force Send:** While generating, keep typing to queue a message, or click **Force Send** to interrupt and send immediately.',
    '- **Keyboard Shortcuts:** `Ctrl+K` Command Palette · `Alt+N` New Chat · `Alt+S` Toggle Sidebar · `Esc` Close modals.',
  ].join('\n');
}

/**
 * Matches verified Open GPT identity, user-name, greeting, gratitude, feature,
 * security, model, and help queries accurately without letting small local models
 * confuse the user's name (e.g., Nadeem) with the AI's own name (Open Lite).
 */
export function matchPlatformKnowledge(
  input: string,
  style: ResponseStyleId,
  displayName = ''
): PlatformKnowledgeMatch | null {
  const s = normalizeQuery(input);
  if (!s) return null;
  // Creative or coding requests always go to the model.
  if (/^(write|create|make|build|generate|suggest)\b|\b(code|script) (to|for)\b|https?:\/\//.test(s)) return null;
  const aboutUs = /(നിന്നെ|നിന്റെ|നിങ്ങളെ|നിങ്ങളുടെ|ഈ\s*(പ്ലാറ്റ്ഫോം|ആപ്പ്|സൈറ്റ്|വെബ്സൈറ്റ്))/.test(input);
  const isMl = detectMalayalam(input);

  // 1. Asking the USER'S own name (never confuse with AI's name)
  const asksUserName =
    /\b(what\s+is|whats|tell\s+me|do\s+you\s+know|say)\s+my\s+name\b/.test(s) ||
    /^(my\s+name|who\s+am\s+i)$/.test(s) ||
    /(എന്റെ\s*പേര്)/.test(input);
  if (asksUserName) {
    return {
      category: 'user-name',
      reply: buildUserNameReply(displayName, style, isMl),
    };
  }

  // 2. Asking about Developer / Platform / Website
  const asksDeveloperOrPlatform =
    /\b(your|you|youre|u|this\s+(platform|app|site|website|ai|bot|model))\s+(developer|creator|maker|founder|owner|author|builder)(\s+name)?\b/.test(s) ||
    /\b(developer|creator|maker|founder|owner|author)(\s+name)?\s+of\s+(you|this|open\s*gpt|open\s*lite)\b/.test(s) ||
    /^(developer|creator|maker|founder|owner)(\s+name)?$/.test(s) ||
    /\bwho\s+(developed|created|built|made|owns|founded)\s+(you|this|open\s*gpt|open\s*lite)\b/.test(s) ||
    /^((what is|whats) )?((this|your) )?(platform|website|site|app)s? name$/.test(s) ||
    /\bwhat\s+(is\s+)?this\s+(platform|website|site|app)$/.test(s) ||
    (aboutUs && /(പ്ലാറ്റ്ഫോം|ഡെവലപ്പർ|നിർമ്മിച്ച|ഉണ്ടാക്കിയ)/.test(input));

  if (asksDeveloperOrPlatform) {
    return {
      category: 'identity',
      reply: buildIdentityReply(style, isMl, 'developer'),
    };
  }

  // 3. Asking about the AI's own name / model name (strictly avoids "variable name", "model of iphone", etc.)
  const asksAiName =
    /^((hi|hello|hey)\s+)?(you|your|ur|u|ai|bot|assistant)\s+name$/.test(s) ||
    /\b(what\s+is|whats|tell\s+me|say|give\s+me|may\s+i\s+know|can\s+i\s+know|please\s+tell(\s+me)?)\s+(you|your|ur|the\s+ai|this\s+ai|the\s+bot|this\s+bot|the\s+assistant)\s+name\b/.test(s) ||
    /\b(what|which)\s+(is\s+)?(you|your|ur)\s+name\b/.test(s) ||
    /\b(you|your|ur)\s+name\s+(please|plz|bro|now|is\s+what)$/.test(s) ||
    /\bname\s+of\s+(this|the)\s+(ai|bot|assistant|model|chatbot)\b/.test(s) ||
    /\b(ai|bot|assistant|chatbot)\s+name\b/.test(s) ||
    /\b(what|which)\s+(ai\s+)?model(\s+name)?\s+(are\s+you|is\s+this|do\s+you\s+use|you\s+use|is\s+it)\b/.test(s) ||
    /\b(your|this)\s+(ai\s+)?model(\s+name)?\b/.test(s) ||
    /^model\s+name$/.test(s) ||
    /\b(which|what)\s+ai\s+are\s+you\b/.test(s) ||
    /\bwho\s+(are\s+you|made\s+you|built\s+you|created\s+you|developed\s+you)\b/.test(s) ||
    /\bwhat\s+are\s+you\b/.test(s) ||
    /\bare\s+you\s+(an?\s+)?(open\s*ai|chatgpt|qwen|llama|claude|gemini|nadeem)\b/.test(s) ||
    /(നീ\s*ആരാണ്|നിന്റെ\s*പേര്|നിങ്ങളുടെ\s*പേര്|പേര്\s*എന്താണ്|ഏത്\s*മോഡൽ|മോഡൽ\s*പേര്)/.test(input);

  if (asksAiName) {
    return {
      category: 'identity',
      reply: buildIdentityReply(style, isMl, 'name'),
    };
  }

  // 4. Security & Privacy questions about Open GPT
  const asksSecurity =
    /\b(is\s+(open\s*gpt|open\s*lite|this\s+(site|app|ai|platform))\s+(safe|secure|private|encrypted))\b/.test(s) ||
    /\b(open\s*gpt|open\s*lite|this\s+(site|app|platform))\s+(security|privacy)\b/.test(s) ||
    /^(security|privacy|security\s+features|privacy\s+features|is\s+it\s+safe|is\s+my\s+data\s+safe)$/.test(s) ||
    /\b(do\s+you\s+(store|save|share|sell|track)\s+my\s+(data|chats?|info|information))\b/.test(s) ||
    /\b(how\s+(secure|private)\s+(are\s+you|is\s+this|is\s+open\s*gpt))\b/.test(s) ||
    (aboutUs && /(സുരക്ഷിത|സ്വകാര്യത|സെക്യൂരിറ്റി)/.test(input));

  if (asksSecurity) {
    return {
      category: 'security',
      reply: buildSecurityReply(style, isMl),
    };
  }

  // 5. Features & Capabilities questions about Open GPT
  const asksFeatures =
    /\bwhat\s+can\s+you\s+do\b/.test(s) ||
    /\b(your|open\s*gpt|open\s*lite|this\s+(platform|app|site))\s+(features?|capabilities|functions|abilities)\b/.test(s) ||
    /^(features|list\s+features|capabilities|your\s+features|about\s+open\s*gpt|about\s+this\s+ai)$/.test(s) ||
    /\btell\s+me\s+about\s+(open\s*gpt|open\s*lite|yourself|this\s+platform)\b/.test(s) ||
    /(ഫീച്ചറുകൾ|എന്തൊക്കെ\s*ചെയ്യാം|നിന്റെ\s*കഴിവുകൾ)/.test(input);

  if (asksFeatures) {
    return {
      category: 'features',
      reply: buildFeaturesReply(style, isMl),
    };
  }

  // 6. Models / Training / Architecture questions about Open GPT
  const asksModels =
    /\b(which|what)\s+models?\s+(are\s+available|do\s+you\s+have|does\s+open\s*gpt\s+(use|have|offer))\b/.test(s) ||
    /\b(open\s*lite\s+vs\s+open\s*lite\s+(mini|pro)|available\s+models|model\s+list)\b/.test(s) ||
    /\bhow\s+(do\s+you|does\s+open\s*gpt|are\s+you)\s+(work|trained)\b/.test(s) ||
    /\b(your|open\s*gpt|open\s*lite)\s+(training\s+data|architecture|tech\s+stack)\b/.test(s);

  if (asksModels) {
    return {
      category: 'models',
      reply: buildModelsReply(style, isMl),
    };
  }

  // 7. How-to / Help / Shortcuts for Open GPT UI
  const asksHelp =
    /^(help|shortcuts|keyboard\s+shortcuts|how\s+to\s+use|guide|quick\s+guide)$/.test(s) ||
    /\bhow\s+(to|do\s+i)\s+(change\s+(the\s+)?voice|enable\s+auto\s*speak|switch\s+(the\s+)?model|edit\s+(a\s+)?message|delete\s+(a\s+)?chat|clear\s+(my\s+)?history|change\s+(the\s+)?style|use\s+open\s*gpt)\b/.test(s);

  if (asksHelp) {
    return {
      category: 'help',
      reply: buildHelpReply(style),
    };
  }

  // 8. Standalone greetings, small talk, gratitude, goodbye (never hijack compound prompts!)
  const isStandaloneGreeting =
    /^(hi+|hello+|hey+|hiya|yo+|greetings|namaste|vanakkam|salaam|assalamu\s+alaikum|good\s+(morning|afternoon|evening|night)|gm|gn|sup|whats\s+up|how\s+are\s+you|how\s+r\s+u|hows\s+it\s+going|how\s+do\s+you\s+do)(\s+(there|everyone|open\s*gpt|open\s*lite|ai|bot|bro|friend|mate|buddy))?$/.test(s) ||
    /^(ഹായ്|ഹലോ|നമസ്കാരം|സുഖമാണോ|സുപ്രഭാതം|ശുഭരാത്രി)(\s+(open\s*gpt|open\s*lite|സുഹൃത്തേ))?$/i.test(input.trim().replace(/[?.!,]+$/g, ''));

  if (isStandaloneGreeting) {
    return {
      category: 'greeting',
      reply: buildGreetingReply(s, input, style, displayName, isMl),
    };
  }

  const isGratitude =
    /^(thanks?|thank\s+you(\s+so\s+much|\s+very\s+much|\s+a\s+lot)?|thx|ty|tysm|appreciate\s+it|many\s+thanks|നന്ദി|വളരെ\s*നന്ദി)$/.test(s);
  if (isGratitude) {
    return {
      category: 'gratitude',
      reply: buildGratitudeOrByeReply(s, style, displayName, isMl, false),
    };
  }

  const isBye =
    /^(bye+|goodbye|good\s+bye|see\s+you(\s+later|\s+soon)?|take\s+care|cya|ttyl|വിട|പിന്നീട്\s*കാണാം)$/.test(s);
  if (isBye) {
    return {
      category: 'gratitude',
      reply: buildGratitudeOrByeReply(s, style, displayName, isMl, true),
    };
  }

  const casual = matchSmallTalk(input);
  if (casual) return { category: 'greeting', reply: casual };

  return null;
}
