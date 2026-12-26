import { sanitizeUrl } from './sanitizer.ts';

export interface VerifiedSite {
  name: string;
  url: string;
  description: string;
  icon: string;
  category: string;
  aliases: string[];
}

/**
 * Curated directory of verified official HTTPS websites so Open GPT returns
 * accurate, safe official links when users ask for a website link — never
 * fabricating or guessing phishing/unverified URLs.
 */
export const VERIFIED_SITES: VerifiedSite[] = [
  { name: 'Open GPT', url: 'https://ai.qezvo.in/', description: 'Free, private in-browser AI assistant powered by Open Lite.', icon: 'bx-chip', category: 'AI', aliases: ['open gpt', 'opengpt', 'open lite', 'qezvo'] },
  { name: 'ChatGPT', url: 'https://chatgpt.com/', description: 'OpenAI conversational AI web application.', icon: 'bx-message-square-dots', category: 'AI', aliases: ['chatgpt', 'chat gpt'] },
  { name: 'OpenAI', url: 'https://openai.com/', description: 'Official website of OpenAI.', icon: 'bx-globe', category: 'AI', aliases: ['openai', 'open ai website'] },
  { name: 'Claude', url: 'https://claude.ai/', description: 'Anthropic AI assistant web interface.', icon: 'bx-conversation', category: 'AI', aliases: ['claude', 'anthropic'] },
  { name: 'Google Gemini', url: 'https://gemini.google.com/', description: 'Google AI conversational assistant.', icon: 'bx-star', category: 'AI', aliases: ['gemini', 'google gemini', 'bard'] },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', description: 'AI-powered answer and search engine.', icon: 'bx-search-alt', category: 'AI', aliases: ['perplexity'] },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/', description: 'DeepSeek AI chat assistant.', icon: 'bx-brain', category: 'AI', aliases: ['deepseek', 'deep seek'] },
  { name: 'Grok', url: 'https://grok.com/', description: 'xAI conversational assistant.', icon: 'bx-bot', category: 'AI', aliases: ['grok'] },
  { name: 'Hugging Face', url: 'https://huggingface.co/', description: 'Open-source AI models, datasets, and demos.', icon: 'bx-code-curly', category: 'AI', aliases: ['huggingface', 'hugging face', 'hf'] },
  { name: 'GitHub', url: 'https://github.com/', description: 'Code hosting, version control, and collaboration platform.', icon: 'bxl-github', category: 'Dev', aliases: ['github', 'git hub'] },
  { name: 'GitLab', url: 'https://gitlab.com/', description: 'DevSecOps platform for Git repositories and CI/CD.', icon: 'bxl-gitlab', category: 'Dev', aliases: ['gitlab'] },
  { name: 'Stack Overflow', url: 'https://stackoverflow.com/', description: 'Developer Q&A community for programming.', icon: 'bxl-stack-overflow', category: 'Dev', aliases: ['stackoverflow', 'stack overflow'] },
  { name: 'MDN Web Docs', url: 'https://developer.mozilla.org/', description: 'Authoritative documentation for HTML, CSS, JS, and Web APIs.', icon: 'bx-book-open', category: 'Dev', aliases: ['mdn', 'mozilla docs', 'mdn docs'] },
  { name: 'npm', url: 'https://www.npmjs.com/', description: 'JavaScript package registry and manager.', icon: 'bxl-nodejs', category: 'Dev', aliases: ['npm', 'npmjs'] },
  { name: 'React', url: 'https://react.dev/', description: 'Official documentation for React UI library.', icon: 'bxl-react', category: 'Dev', aliases: ['react', 'reactjs'] },
  { name: 'TypeScript', url: 'https://www.typescriptlang.org/', description: 'Official website and docs for TypeScript.', icon: 'bxl-typescript', category: 'Dev', aliases: ['typescript', 'ts'] },
  { name: 'Vite', url: 'https://vite.dev/', description: 'Fast modern frontend build tool.', icon: 'bx-bolt-circle', category: 'Dev', aliases: ['vite', 'vitejs'] },
  { name: 'Tailwind CSS', url: 'https://tailwindcss.com/', description: 'Utility-first CSS framework documentation.', icon: 'bxl-tailwind-css', category: 'Dev', aliases: ['tailwind', 'tailwindcss'] },
  { name: 'Python', url: 'https://www.python.org/', description: 'Official Python programming language website.', icon: 'bxl-python', category: 'Dev', aliases: ['python'] },
  { name: 'VS Code', url: 'https://code.visualstudio.com/', description: 'Visual Studio Code editor download & docs.', icon: 'bxl-visual-studio', category: 'Dev', aliases: ['vscode', 'vs code', 'visual studio code'] },
  { name: 'Cloudflare', url: 'https://www.cloudflare.com/', description: 'DNS, CDN, security, and edge web platform.', icon: 'bx-cloud', category: 'Cloud', aliases: ['cloudflare'] },
  { name: 'Vercel', url: 'https://vercel.com/', description: 'Frontend deployment and hosting platform.', icon: 'bx-server', category: 'Cloud', aliases: ['vercel'] },
  { name: 'Netlify', url: 'https://www.netlify.com/', description: 'Web hosting and serverless platform.', icon: 'bx-globe', category: 'Cloud', aliases: ['netlify'] },
  { name: 'Firebase', url: 'https://firebase.google.com/', description: 'Google app development platform.', icon: 'bxl-firebase', category: 'Cloud', aliases: ['firebase'] },
  { name: 'Supabase', url: 'https://supabase.com/', description: 'Open-source Postgres backend platform.', icon: 'bx-data', category: 'Cloud', aliases: ['supabase'] },
  { name: 'Google', url: 'https://www.google.com/', description: 'Google Search homepage.', icon: 'bxl-google', category: 'Web', aliases: ['google'] },
  { name: 'YouTube', url: 'https://www.youtube.com/', description: 'Video streaming and creator platform.', icon: 'bxl-youtube', category: 'Media', aliases: ['youtube', 'yt'] },
  { name: 'Gmail', url: 'https://mail.google.com/', description: 'Google email service.', icon: 'bx-envelope', category: 'Productivity', aliases: ['gmail', 'google mail'] },
  { name: 'Google Drive', url: 'https://drive.google.com/', description: 'Cloud file storage and sharing.', icon: 'bx-folder', category: 'Productivity', aliases: ['google drive', 'gdrive'] },
  { name: 'Google Maps', url: 'https://maps.google.com/', description: 'Maps, navigation, and directions.', icon: 'bx-map', category: 'Web', aliases: ['google maps', 'gmaps', 'maps'] },
  { name: 'Google Translate', url: 'https://translate.google.com/', description: 'Instant text translation across languages.', icon: 'bx-globe', category: 'Productivity', aliases: ['google translate', 'translate'] },
  { name: 'Google Search Console', url: 'https://search.google.com/search-console', description: 'Monitor indexing, sitemaps, and search performance.', icon: 'bx-line-chart', category: 'Web', aliases: ['google search console', 'search console', 'gsc'] },
  { name: 'Bing Webmaster Tools', url: 'https://www.bing.com/webmasters', description: 'Submit sitemaps and verify sites for Bing search.', icon: 'bx-search', category: 'Web', aliases: ['bing webmaster', 'bing webmaster tools'] },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org/', description: 'Free multilingual online encyclopedia.', icon: 'bxl-wikipedia', category: 'Knowledge', aliases: ['wikipedia', 'wiki'] },
  { name: 'WhatsApp', url: 'https://web.whatsapp.com/', description: 'WhatsApp Web messaging client.', icon: 'bxl-whatsapp', category: 'Social', aliases: ['whatsapp', 'whatsapp web'] },
  { name: 'Telegram', url: 'https://web.telegram.org/', description: 'Telegram Web messaging app.', icon: 'bxl-telegram', category: 'Social', aliases: ['telegram'] },
  { name: 'Instagram', url: 'https://www.instagram.com/', description: 'Photo and video social platform.', icon: 'bxl-instagram', category: 'Social', aliases: ['instagram', 'insta', 'ig'] },
  { name: 'Facebook', url: 'https://www.facebook.com/', description: 'Social networking platform.', icon: 'bxl-facebook-circle', category: 'Social', aliases: ['facebook', 'fb'] },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/', description: 'Professional networking and jobs platform.', icon: 'bxl-linkedin-square', category: 'Social', aliases: ['linkedin'] },
  { name: 'X (Twitter)', url: 'https://x.com/', description: 'Real-time news and social posts.', icon: 'bxl-twitter', category: 'Social', aliases: ['twitter', 'x.com', 'x app'] },
  { name: 'Reddit', url: 'https://www.reddit.com/', description: 'Community discussions and forums.', icon: 'bxl-reddit', category: 'Social', aliases: ['reddit'] },
  { name: 'Discord', url: 'https://discord.com/', description: 'Voice, video, and community chat platform.', icon: 'bxl-discord-alt', category: 'Social', aliases: ['discord'] },
  { name: 'Figma', url: 'https://www.figma.com/', description: 'Collaborative UI/UX design tool.', icon: 'bxl-figma', category: 'Design', aliases: ['figma'] },
  { name: 'Canva', url: 'https://www.canva.com/', description: 'Online graphic design and presentation tool.', icon: 'bx-palette', category: 'Design', aliases: ['canva'] },
  { name: 'Notion', url: 'https://www.notion.so/', description: 'All-in-one notes, docs, and workspace app.', icon: 'bx-note', category: 'Productivity', aliases: ['notion'] },
  { name: 'Spotify', url: 'https://open.spotify.com/', description: 'Music and podcast streaming web player.', icon: 'bxl-spotify', category: 'Media', aliases: ['spotify'] },
  { name: 'Netflix', url: 'https://www.netflix.com/', description: 'Movie and TV series streaming service.', icon: 'bx-film', category: 'Media', aliases: ['netflix'] },
  { name: 'Amazon', url: 'https://www.amazon.in/', description: 'Online shopping marketplace.', icon: 'bxl-amazon', category: 'Shopping', aliases: ['amazon'] },
  { name: 'Flipkart', url: 'https://www.flipkart.com/', description: 'Indian e-commerce shopping platform.', icon: 'bx-shopping-bag', category: 'Shopping', aliases: ['flipkart'] },
  { name: 'Apple', url: 'https://www.apple.com/', description: 'Official Apple website.', icon: 'bxl-apple', category: 'Tech', aliases: ['apple'] },
  { name: 'Microsoft', url: 'https://www.microsoft.com/', description: 'Official Microsoft website.', icon: 'bxl-microsoft', category: 'Tech', aliases: ['microsoft'] },
  { name: 'Stripe', url: 'https://stripe.com/', description: 'Online payment infrastructure for the internet.', icon: 'bx-credit-card', category: 'Finance', aliases: ['stripe'] },
  { name: 'PayPal', url: 'https://www.paypal.com/', description: 'Online payments and transfers.', icon: 'bxl-paypal', category: 'Finance', aliases: ['paypal'] },
  { name: 'Speedtest', url: 'https://www.speedtest.net/', description: 'Check internet download and upload speed.', icon: 'bx-tachometer', category: 'Web', aliases: ['speedtest', 'internet speed test'] },
  { name: 'PageSpeed Insights', url: 'https://pagespeed.web.dev/', description: 'Analyze mobile and desktop website speed.', icon: 'bx-rocket', category: 'Web', aliases: ['pagespeed', 'pagespeed insights'] },
];

export interface LinkPreviewMeta {
  url: string;
  hostname: string;
  title: string;
  description: string;
  icon: string;
  isHttps: boolean;
  verified: boolean;
}

export function findVerifiedSiteByUrl(rawUrl: string): VerifiedSite | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    return (
      VERIFIED_SITES.find((site) => {
        const sh = new URL(site.url).hostname.replace(/^www\./, '').toLowerCase();
        return sh === host;
      }) ?? null
    );
  } catch {
    return null;
  }
}

/**
 * Extracts up to `max` unique, safe HTTP/HTTPS URLs from message text for link preview cards.
 * Strictly strips trailing punctuation and rejects dangerous schemes or embedded credentials.
 */
export function extractSafeUrls(text: string, max = 3): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'`)\]]+/gi) ?? [];
  const seen = new Set<string>();
  const results: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?)]+$/g, '');
    const safe = sanitizeUrl(cleaned);
    if (!safe || seen.has(safe)) continue;
    seen.add(safe);
    results.push(safe);
    if (results.length >= max) break;
  }

  return results;
}

export function buildLinkPreview(rawUrl: string): LinkPreviewMeta | null {
  const safe = sanitizeUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const hostname = parsed.hostname.replace(/^www\./, '');
    const site = findVerifiedSiteByUrl(safe);
    const pathLabel =
      parsed.pathname && parsed.pathname !== '/'
        ? parsed.pathname.slice(0, 42) + (parsed.pathname.length > 42 ? '…' : '')
        : '';

    return {
      url: safe,
      hostname,
      title: site ? site.name : hostname,
      description: site
        ? site.description
        : pathLabel
          ? `${hostname}${pathLabel}`
          : `External website (${hostname})`,
      icon: site ? site.icon : 'bx-link-alt',
      isHttps: parsed.protocol === 'https:',
      verified: Boolean(site),
    };
  } catch {
    return null;
  }
}

/**
 * Detects explicit requests for a website link (e.g. "send chatgpt link",
 * "give me youtube website", "open github link", "chatgpt link").
 */
export function findRequestedWebsiteLink(input: string): {
  site: VerifiedSite;
  markdown: string;
} | null {
  const lower = input.toLowerCase().trim();
  const asksLink =
    /\b(link|url|website|site|webpage|official\s+page|homepage|address|send\s+me|give\s+me)\b/.test(lower) ||
    /(ലിങ്ക്|വെബ്സൈറ്റ്)/.test(input);

  if (!asksLink) return null;

  // Prefer longest alias match so "google search console" wins over "google"
  let matched: VerifiedSite | null = null;
  let bestLen = 0;

  for (const site of VERIFIED_SITES) {
    for (const alias of site.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (re.test(lower) && alias.length > bestLen) {
        matched = site;
        bestLen = alias.length;
      }
    }
  }

  if (!matched) return null;

  return {
    site: matched,
    markdown: `Here is the official link for **${matched.name}**:\n\n[${matched.url}](${matched.url})\n\n${matched.description}`,
  };
}
