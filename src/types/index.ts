export type Role = 'user' | 'assistant' | 'system';

export type ResponseStyleId =
  | 'balanced'
  | 'friendly'
  | 'professional'
  | 'direct'
  | 'detailed'
  | 'step-by-step'
  | 'beginner'
  | 'bullets';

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
  sourceType?: 'llm' | 'math' | 'search' | 'hybrid';
  sources?: SourceLink[];
  style?: ResponseStyleId;
  feedback?: 'like' | 'dislike' | null;
  errorMessage?: string;
  promptForRetry?: string;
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
  createdAt: number;
}

export interface ModelOption {
  id: string;
  name: string;
  shortName: string;
  sizeLabel: string;
  approxBytes: number;
  defaultDtypeWebGPU: 'q4' | 'fp32' | 'q4f16';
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

export interface UserPreferences {
  displayName: string;
  hasSeenWelcome: boolean;
  theme: ThemeMode;
  modelId: string;
  defaultStyle: ResponseStyleId;
  webSearchEnabled: boolean;
  temperature: number;
  maxTokens: number;
  autoSpeak: boolean;
  speechVoiceURI: string;
  speechRate: number;
  speechPitch: number;
}

export interface AnswerReport {
  id: string;
  messageId: string;
  question: string;
  answer: string;
  reason: string;
  correction: string;
  createdAt: string;
}
