import type { KnowledgeEntry, PublicKnowledgeFile, SourceLink } from '../types';
import { REPO_URL } from '../config/models';
import { loadLocalKnowledge, saveLocalKnowledge } from './storage';
import {
  detectMalayalam,
  generateId,
  sanitizeKnowledgeText,
  sanitizePlainText,
  sanitizeUrl,
  truncateForUrl,
} from './sanitizer';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about',
  'what', 'which', 'who', 'whom', 'whose', 'when', 'where', 'why', 'how',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'will', 'shall',
  'me', 'my', 'you', 'your', 'it', 'its', 'this', 'that', 'these', 'those',
  'and', 'or', 'but', 'if', 'then', 'please', 'tell', 'explain', 'give',
]);

let sharedEntriesCache: KnowledgeEntry[] | null = null;

function tokenize(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok));
}

function buildBigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return set;
}

/**
 * Computes similarity score [0, 1] between a query and a candidate question
 * using combined normalized overlap, Jaccard similarity, and bigram bonus.
 * Handles both English and Malayalam Unicode tokens cleanly.
 */
export function computeSimilarity(query: string, candidate: string): number {
  const qNorm = query.toLowerCase().trim().replace(/[?.!,]+$/g, '');
  const cNorm = candidate.toLowerCase().trim().replace(/[?.!,]+$/g, '');
  if (!qNorm || !cNorm) return 0;
  if (qNorm === cNorm) return 1;

  const qTokens = tokenize(qNorm);
  const cTokens = tokenize(cNorm);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;

  const qSet = new Set(qTokens);
  const cSet = new Set(cTokens);
  let overlap = 0;
  for (const t of qSet) {
    if (cSet.has(t)) overlap++;
  }
  if (overlap === 0) return 0;

  const union = new Set([...qSet, ...cSet]).size;
  const jaccard = overlap / union;
  const containment = overlap / Math.min(qSet.size, cSet.size);
  const dice = (2 * overlap) / (qSet.size + cSet.size);

  const qBi = buildBigrams(qTokens);
  const cBi = buildBigrams(cTokens);
  let biOverlap = 0;
  for (const b of qBi) {
    if (cBi.has(b)) biOverlap++;
  }
  const biBonus = qBi.size > 0 && cBi.size > 0 ? (biOverlap / Math.max(qBi.size, cBi.size)) * 0.15 : 0;

  const score = jaccard * 0.45 + dice * 0.35 + containment * 0.2 + biBonus;
  return Math.min(1, Number(score.toFixed(4)));
}

export function isEntryExpired(entry: KnowledgeEntry): boolean {
  if (!entry.expiresAt) return false;
  const ts = Date.parse(entry.expiresAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() > ts;
}

function sanitizeEntry(raw: Partial<KnowledgeEntry>, origin: KnowledgeEntry['origin']): KnowledgeEntry | null {
  const question = sanitizePlainText(raw.question ?? '', 300);
  const answer = sanitizeKnowledgeText(raw.answer ?? '', 6000);
  if (!question || !answer) return null;

  const safeSources: SourceLink[] = [];
  if (Array.isArray(raw.sources)) {
    for (const s of raw.sources) {
      const safeUrl = sanitizeUrl(s?.url);
      if (!safeUrl) continue;
      const item: SourceLink = {
        title: sanitizePlainText(s?.title ?? safeUrl, 120),
        url: safeUrl,
      };
      if (s?.snippet) {
        item.snippet = sanitizePlainText(s.snippet, 300);
      }
      safeSources.push(item);
    }
  }

  const alternatives = Array.isArray(raw.alternatives)
    ? raw.alternatives.map((a) => sanitizePlainText(a, 240)).filter(Boolean).slice(0, 10)
    : [];

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => sanitizePlainText(t, 32).toLowerCase()).filter(Boolean).slice(0, 8)
    : [];

  const lang: KnowledgeEntry['language'] =
    raw.language === 'ml' || raw.language === 'mixed'
      ? raw.language
      : detectMalayalam(question + ' ' + answer)
        ? 'ml'
        : 'en';

  return {
    id: sanitizePlainText(raw.id ?? generateId('kb'), 80),
    question,
    alternatives,
    answer,
    sources: safeSources,
    tags,
    language: lang,
    verified: origin === 'shared' ? Boolean(raw.verified) : false,
    origin,
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
    expiresAt: raw.expiresAt,
  };
}

export async function loadSharedKnowledge(forceRefresh = false): Promise<KnowledgeEntry[]> {
  if (sharedEntriesCache && !forceRefresh) return sharedEntriesCache;
  try {
    const res = await fetch('./knowledge/public-knowledge.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    const data = (await res.json()) as PublicKnowledgeFile;
    if (!Array.isArray(data.entries)) return [];
    const cleaned = data.entries
      .map((e) => sanitizeEntry(e, 'shared'))
      .filter((e): e is KnowledgeEntry => e !== null);
    sharedEntriesCache = cleaned;
    return cleaned;
  } catch {
    return [];
  }
}

export async function getAllKnowledgeEntries(): Promise<KnowledgeEntry[]> {
  const [shared, local] = await Promise.all([loadSharedKnowledge(), loadLocalKnowledge()]);
  return [...local, ...shared];
}

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  score: number;
  expired: boolean;
}

/**
 * Checks local encrypted knowledge first, then the curated public shared database.
 * Uses threshold 0.72 so unrelated questions never falsely reuse stale answers.
 */
export async function findBestKnowledgeMatch(
  query: string,
  threshold = 0.72
): Promise<KnowledgeMatch | null> {
  const [local, shared] = await Promise.all([loadLocalKnowledge(), loadSharedKnowledge()]);
  const all = [...local, ...shared];

  let best: KnowledgeMatch | null = null;
  for (const entry of all) {
    const candidates = [entry.question, ...entry.alternatives];
    let entryMax = 0;
    for (const c of candidates) {
      const s = computeSimilarity(query, c);
      if (s > entryMax) entryMax = s;
    }
    if (entryMax >= threshold) {
      const expired = isEntryExpired(entry);
      // Prefer verified shared entry on ties; skip expired when a fresh match exists
      if (
        !best ||
        (best.expired && !expired) ||
        (best.expired === expired && entryMax > best.score) ||
        (best.expired === expired && entryMax === best.score && entry.verified && !best.entry.verified)
      ) {
        best = { entry, score: entryMax, expired };
      }
    }
  }

  return best;
}

export async function detectDuplicateKnowledge(question: string): Promise<KnowledgeMatch | null> {
  return findBestKnowledgeMatch(question, 0.78);
}

/**
 * Saves an entry into the user's encrypted local knowledge store.
 * Automatically updates duplicates instead of creating clutter.
 */
export async function saveToLocalKnowledge(input: {
  question: string;
  answer: string;
  alternatives?: string[];
  sources?: SourceLink[];
  tags?: string[];
  origin?: 'local' | 'local-pending';
  expiresInDays?: number;
}): Promise<{ entry: KnowledgeEntry; updatedDuplicate: boolean }> {
  const existing = await loadLocalKnowledge();
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
    : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

  const sanitized = sanitizeEntry(
    {
      id: generateId('local-kb'),
      question: input.question,
      answer: input.answer,
      alternatives: input.alternatives ?? [],
      sources: input.sources ?? [],
      tags: input.tags ?? [],
      updatedAt: new Date().toISOString(),
      expiresAt,
      verified: false,
    },
    input.origin ?? 'local'
  );

  if (!sanitized) {
    throw new Error('Knowledge entry must contain a valid question and answer.');
  }

  const dupIdx = existing.findIndex(
    (e) => computeSimilarity(e.question, sanitized.question) >= 0.85
  );

  if (dupIdx >= 0) {
    const mergedAlts = Array.from(
      new Set([...existing[dupIdx].alternatives, ...sanitized.alternatives])
    ).slice(0, 10);
    const updated: KnowledgeEntry = {
      ...existing[dupIdx],
      answer: sanitized.answer,
      alternatives: mergedAlts,
      sources: sanitized.sources.length > 0 ? sanitized.sources : existing[dupIdx].sources,
      tags: sanitized.tags.length > 0 ? sanitized.tags : existing[dupIdx].tags,
      origin: sanitized.origin,
      updatedAt: sanitized.updatedAt,
      expiresAt: sanitized.expiresAt,
    };
    const next = [...existing];
    next[dupIdx] = updated;
    await saveLocalKnowledge(next);
    return { entry: updated, updatedDuplicate: true };
  }

  const next = [sanitized, ...existing].slice(0, 200);
  await saveLocalKnowledge(next);
  return { entry: sanitized, updatedDuplicate: false };
}

export async function deleteLocalKnowledgeEntry(id: string): Promise<KnowledgeEntry[]> {
  const existing = await loadLocalKnowledge();
  const next = existing.filter((e) => e.id !== id);
  await saveLocalKnowledge(next);
  return next;
}

/**
 * Generates a secure, pre-filled GitHub Issue URL so contributors can propose
 * knowledge entries for maintainer review — zero write credentials exposed.
 */
export function buildGitHubContributionUrl(entry: {
  question: string;
  alternatives: string[];
  answer: string;
  sourceUrl?: string;
  tags?: string[];
}): string {
  const payload = {
    question: sanitizePlainText(entry.question, 300),
    alternatives: entry.alternatives.map((a) => sanitizePlainText(a, 240)).filter(Boolean),
    answer: sanitizeKnowledgeText(entry.answer, 4000),
    sources: entry.sourceUrl && sanitizeUrl(entry.sourceUrl)
      ? [{ title: 'Submitted source', url: sanitizeUrl(entry.sourceUrl) }]
      : [],
    tags: entry.tags ?? [],
    language: detectMalayalam(entry.question + ' ' + entry.answer) ? 'ml' : 'en',
    updatedAt: new Date().toISOString(),
  };

  const title = `[Knowledge] ${truncateForUrl(payload.question, 80)}`;
  const body = truncateForUrl(
    [
      '### Proposed Shared Knowledge Entry',
      '',
      `**Question:** ${payload.question}`,
      payload.alternatives.length
        ? `**Alternative phrasings:** ${payload.alternatives.join(' | ')}`
        : '',
      entry.sourceUrl ? `**Source:** ${sanitizeUrl(entry.sourceUrl) ?? 'None provided'}` : '',
      '',
      '```json',
      JSON.stringify(payload, null, 2),
      '```',
      '',
      '_Submitted via Open GPT. Requires maintainer review & verification before merging into `public/knowledge/public-knowledge.json`._',
    ]
      .filter(Boolean)
      .join('\n'),
    3200
  );

  return `${REPO_URL}/issues/new?labels=knowledge-contribution&title=${encodeURIComponent(
    title
  )}&body=${encodeURIComponent(body)}`;
}

export function buildGitHubReportUrl(params: {
  question: string;
  answer: string;
  reason: string;
  correction: string;
}): string {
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

  return `${REPO_URL}/issues/new?labels=answer-report&title=${encodeURIComponent(
    title
  )}&body=${encodeURIComponent(body)}`;
}
