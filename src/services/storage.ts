import type { AnswerReport, Conversation, UserPreferences } from '../types';
import { DEFAULT_MODEL_ID } from '../config/models';
import { MAX_CONVERSATIONS } from './sanitizer';

const DB_NAME = 'open-gpt-secure-db';
const DB_VERSION = 1;
const STORE_KEYS = 'crypto-keys';
const STORE_DATA = 'encrypted-records';
const MASTER_KEY_ID = 'aes-gcm-master-v1';

export const CHAT_RETENTION_DAYS = 30;
export const CHAT_RETENTION_MS = CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

interface EncryptedPayload {
  id: string;
  iv: number[];
  ciphertext: number[];
  updatedAt: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: '',
  hasSeenWelcome: false,
  theme: 'system',
  modelId: DEFAULT_MODEL_ID,
  defaultStyle: 'balanced',
  webSearchEnabled: true,
  temperature: 0.4,
  maxTokens: 384,
  autoSpeak: false,
  speechVoiceURI: '',
  speechRate: 1.0,
  speechPitch: 1.0,
};

/**
 * Removes conversations whose last activity (updatedAt / createdAt) is older than 30 days.
 * Also normalizes any stale `streaming` message left over from a closed tab into `stopped`.
 */
export function pruneExpiredConversations(conversations: Conversation[]): {
  kept: Conversation[];
  removedCount: number;
} {
  const cutoff = Date.now() - CHAT_RETENTION_MS;
  const kept: Conversation[] = [];
  let removedCount = 0;

  for (const conv of conversations) {
    if (!conv || typeof conv !== 'object' || !conv.id) {
      removedCount++;
      continue;
    }
    const lastActive = Number(conv.updatedAt || conv.createdAt || 0);
    if (!lastActive || lastActive < cutoff) {
      removedCount++;
      continue;
    }
    const safeMessages = Array.isArray(conv.messages)
      ? conv.messages
          .filter((m) => m && typeof m === 'object' && typeof m.id === 'string')
          .map((m) =>
            m.status === 'streaming'
              ? {
                  ...m,
                  status: 'stopped' as const,
                  content:
                    m.content && m.content.trim().length > 0
                      ? m.content
                      : '_Generation ended before completion._',
                }
              : m
          )
      : [];

    kept.push({
      ...conv,
      title: typeof conv.title === 'string' && conv.title.trim() ? conv.title : 'Conversation',
      createdAt: Number(conv.createdAt || lastActive),
      updatedAt: lastActive,
      messages: safeMessages,
    });
  }

  kept.sort((a, b) => b.updatedAt - a.updatedAt);
  return { kept, removedCount };
}

export function getDaysRemaining(updatedAt: number): number {
  const elapsed = Date.now() - updatedAt;
  const remainingMs = CHAT_RETENTION_MS - elapsed;
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

function isCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined' &&
    typeof window.indexedDB !== 'undefined'
  );
}

let dbPromise: Promise<IDBDatabase> | null = null;
let keyPromise: Promise<CryptoKey> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KEYS)) {
        db.createObjectStore(STORE_KEYS);
      }
      if (!db.objectStoreNames.contains(STORE_DATA)) {
        db.createObjectStore(STORE_DATA, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

async function getOrCreateKey(): Promise<CryptoKey> {
  if (keyPromise) return keyPromise;
  keyPromise = (async () => {
    const db = await openDb();
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_KEYS, 'readonly');
      const req = tx.objectStore(STORE_KEYS).get(MASTER_KEY_ID);
      req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
      req.onerror = () => reject(req.error);
    });

    if (existing) return existing;

    const newKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KEYS, 'readwrite');
      const req = tx.objectStore(STORE_KEYS).put(newKey, MASTER_KEY_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    return newKey;
  })();
  return keyPromise;
}

async function writeEncrypted<T>(id: string, value: T): Promise<void> {
  if (!isCryptoAvailable()) return;
  const db = await openDb();
  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const payload: EncryptedPayload = {
    id,
    iv: Array.from(iv),
    ciphertext: Array.from(new Uint8Array(cipherBuffer)),
    updatedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_DATA, 'readwrite');
    const req = tx.objectStore(STORE_DATA).put(payload);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function readEncrypted<T>(id: string): Promise<T | null> {
  if (!isCryptoAvailable()) return null;
  const db = await openDb();
  const record = await new Promise<EncryptedPayload | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_DATA, 'readonly');
    const req = tx.objectStore(STORE_DATA).get(id);
    req.onsuccess = () => resolve(req.result as EncryptedPayload | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!record) return null;

  try {
    const key = await getOrCreateKey();
    const iv = new Uint8Array(record.iv);
    const data = new Uint8Array(record.ciphertext);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    const decoded = new TextDecoder().decode(decrypted);
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

export async function getStorageSecurityStatus(): Promise<{
  encrypted: boolean;
  algorithm: string;
  keyExtractable: boolean;
  description: string;
}> {
  if (!isCryptoAvailable()) {
    return {
      encrypted: false,
      algorithm: 'Unavailable',
      keyExtractable: false,
      description:
        'Web Crypto API or IndexedDB is unavailable in this browser context. Data will stay in memory for this session only.',
    };
  }
  return {
    encrypted: true,
    algorithm: 'AES-GCM (256-bit)',
    keyExtractable: false,
    description:
      'Local chats, preferences, display name, and feedback reports are encrypted at rest inside IndexedDB using a unique, non-extractable Web Crypto key stored in this browser. Conversations automatically expire and delete after 30 days of inactivity.',
  };
}

const LEGACY_MODEL_ID_MAP: Record<string, string> = {
  'onnx-community/SmolLM2-360M-Instruct': 'HuggingFaceTB/SmolLM2-360M-Instruct',
  'onnx-community/SmolLM2-135M-Instruct': 'HuggingFaceTB/SmolLM2-135M-Instruct',
  'onnx-community/Qwen2.5-0.5B-Instruct': 'onnx-community/Qwen3-0.6B-ONNX',
  'onnx-community/Qwen2.5-1.5B-Instruct': 'onnx-community/Qwen3-1.7B-ONNX',
};

export async function loadPreferences(): Promise<UserPreferences> {
  const saved = await readEncrypted<Partial<UserPreferences>>('preferences');
  if (!saved) return { ...DEFAULT_PREFERENCES };
  const merged = { ...DEFAULT_PREFERENCES, ...saved };
  if (merged.modelId && LEGACY_MODEL_ID_MAP[merged.modelId]) {
    merged.modelId = LEGACY_MODEL_ID_MAP[merged.modelId];
    await writeEncrypted('preferences', merged);
  }
  return merged;
}

export async function savePreferences(prefs: UserPreferences): Promise<void> {
  await writeEncrypted('preferences', prefs);
}

export async function loadConversations(): Promise<{
  conversations: Conversation[];
  removedCount: number;
}> {
  const saved = await readEncrypted<Conversation[]>('conversations');
  if (!Array.isArray(saved)) return { conversations: [], removedCount: 0 };
  const { kept, removedCount } = pruneExpiredConversations(saved);
  if (removedCount > 0) {
    await writeEncrypted('conversations', kept);
  }
  return { conversations: kept, removedCount };
}

export async function saveConversations(conversations: Conversation[]): Promise<void> {
  const { kept } = pruneExpiredConversations(conversations);
  await writeEncrypted('conversations', kept.slice(0, MAX_CONVERSATIONS));
}

export async function loadReports(): Promise<AnswerReport[]> {
  const saved = await readEncrypted<AnswerReport[]>('reports');
  return Array.isArray(saved) ? saved : [];
}

export async function saveReports(reports: AnswerReport[]): Promise<void> {
  await writeEncrypted('reports', reports);
}

export async function clearAllLocalData(alsoClearModelCache = false): Promise<void> {
  keyPromise = null;
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      // ignore close errors
    }
    dbPromise = null;
  }

  if (typeof indexedDB !== 'undefined') {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  }

  try {
    localStorage.removeItem('open-gpt-theme-hint');
    sessionStorage.clear();
  } catch {
    // ignore storage restriction errors
  }

  if (alsoClearModelCache && typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.toLowerCase().includes('transformers') || k.toLowerCase().includes('onnx'))
          .map((k) => caches.delete(k))
      );
    } catch {
      // ignore cache errors
    }
  }
}

export async function getModelCacheSummary(): Promise<{ supported: boolean; count: number }> {
  if (typeof caches === 'undefined') return { supported: false, count: 0 };
  try {
    const cacheNames = await caches.keys();
    let count = 0;
    for (const name of cacheNames) {
      if (name.toLowerCase().includes('transformers') || name.toLowerCase().includes('onnx')) {
        const cache = await caches.open(name);
        const requests = await cache.keys();
        count += requests.length;
      }
    }
    return { supported: true, count };
  } catch {
    return { supported: false, count: 0 };
  }
}
