export const MAX_PROMPT_LENGTH = 8000;
export const MAX_QUEUE_SIZE = 10;
export const MAX_CONVERSATIONS = 100;

/**
 * Validates that an external URL uses safe http/https schemes only,
 * contains no control characters, and carries no embedded user:pass@ credentials
 * (preventing credential-phishing & header-injection URL tricks).
 */
export function sanitizeUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (/[\u0000-\u001F\u007F]/.test(rawUrl)) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Strips HTML tags and control characters from plain-text inputs without pulling
 * DOMPurify into the initial homepage bundle (MarkdownRenderer still uses DOMPurify
 * + rehype-sanitize for full HTML/SVG/code-block XSS defense).
 */
export function sanitizePlainText(input: string, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeDisplayName(raw: string): string {
  return sanitizePlainText(raw, 40).replace(/[<>]/g, '').trim();
}

export function detectMalayalam(text: string): boolean {
  return /[\u0D00-\u0D7F]/.test(text);
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function truncateForUrl(text: string, maxLength = 1500): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}…`;
}

export function buildGitHubReportUrl(params: {
  question: string;
  answer: string;
  reason: string;
  correction: string;
}): string {
  const repoUrl = 'https://github.com/nadeemmhdm/open-gpt';
  const title = `[Answer Report] ${truncateForUrl(sanitizePlainText(params.question, 80), 80)}`;
  const body = truncateForUrl(
    [
      '### Incorrect Answer Report',
      `**Question:** ${sanitizePlainText(params.question, 300)}`,
      `**Reason:** ${sanitizePlainText(params.reason, 120)}`,
      params.correction ? `**Suggested correction:**\n${sanitizePlainText(params.correction, 1000)}` : '',
      '',
      '**Original response:**',
      sanitizePlainText(params.answer, 1200),
    ]
      .filter(Boolean)
      .join('\n\n'),
    3000
  );

  return `${repoUrl}/issues/new?labels=answer-report&title=${encodeURIComponent(
    title
  )}&body=${encodeURIComponent(body)}`;
}
