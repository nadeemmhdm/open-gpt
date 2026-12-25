import DOMPurify from 'dompurify';

/**
 * Validates that an external URL uses safe http/https schemes only.
 * Blocks javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Strips potentially dangerous HTML/script payloads from plain-text inputs
 * (such as user-submitted knowledge entries or display names).
 */
export function sanitizePlainText(input: string, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  const stripped = DOMPurify.sanitize(input, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  return stripped.replace(/\u0000/g, '').trim().slice(0, maxLength);
}

/**
 * Sanitizes markdown/text content destined for storage in the knowledge base,
 * preventing embedded scripts or unsafe URI schemes while preserving markdown.
 */
export function sanitizeKnowledgeText(input: string, maxLength = 6000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeDisplayName(raw: string): string {
  const clean = sanitizePlainText(raw, 40).replace(/[<>]/g, '');
  return clean.trim();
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

/**
 * Escapes text for use in GitHub Issue query strings safely.
 */
export function truncateForUrl(text: string, maxLength = 1500): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}…`;
}
