export type Role = 'user' | 'assistant' | 'system';

export type ResponseStyleId =
  | 'balanced'
  | 'direct'
  | 'detailed'
  | 'step-by-step'
  | 'beginner'
  | 'bullets'
  | 'professional';

export type ThemeMode = 'light' | 'dark' | 'system';

export type InferenceDevice = 'webgpu' | 'wasm' | 'detecting';

export type EngineStatus =
  | 'idle'
  | 'detecting'
  | 'loading'
  | 'ready'
  | 'generating'
  | 'error';

export type ProcessingPhase =
  | 'idle'
  | 'checking-knowledge'
  | 'calculating'
  | 'searching'
  | 'reviewing-sources'
  | 'coding'
  | 'thinking'
  | 'generating';

export interface SourceLink {
  title: string;
  url: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
  status?: 'complete' | 'streaming' | 'stopped' | 'error';
  sourceType?: 'llm' | 'math' | 'knowledge' | 'search' | 'hybrid';
  sources?: SourceLink[];
  style?: ResponseStyleId;
  feedback?: 'like' | 'dislike' | null;
  errorMessage?: string;
  promptForRetry?: string;
  knowledgeMatchScore?: number;
  knowledgeSource?: 'local' | 'shared';
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface QueueItem {
  id: string;
  prompt: string;
  style: ResponseStyleId;
  webSearch: boolean;
  useKnowledge: boolean;
  createdAt: number;
}

export interface ModelOption {
  id: string;
  name: string;
  shortName: string;
  sizeLabel: string;
  approxBytes: number;
  defaultDtypeWebGPU: 'q4f16' | 'q4' | 'fp16';
  defaultDtypeWasm: 'q4' | 'q8';
  description: string;
  strengths: string[];
  multilingual: boolean;
  recommended?: boolean;
}

export interface DownloadFileProgress {
  file: string;
  progress: number;
  loaded?: number;
  total?: number;
  status: 'initiate' | 'download' | 'progress' | 'done';
}

export interface KnowledgeEntry {
  id: string;
  question: string;
  alternatives: string[];
  answer: string;
  sources: SourceLink[];
  tags: string[];
  language: 'en' | 'ml' | 'mixed';
  verified: boolean;
  origin: 'shared' | 'local' | 'local-pending';
  updatedAt: string;
  expiresAt?: string;
}

export interface PublicKnowledgeFile {
  version: string;
  updatedAt: string;
  description: string;
  entries: Array<Omit<KnowledgeEntry, 'origin'>>;
}

export interface UserPreferences {
  displayName: string;
  hasSeenWelcome: boolean;
  theme: ThemeMode;
  modelId: string;
  defaultStyle: ResponseStyleId;
  webSearchEnabled: boolean;
  knowledgeEnabled: boolean;
  autoSaveKnowledge: boolean;
  temperature: number;
  maxTokens: number;
}

export interface KnowledgeReport {
  id: string;
  messageId: string;
  question: string;
  answer: string;
  reason: string;
  correction: string;
  createdAt: string;
}
