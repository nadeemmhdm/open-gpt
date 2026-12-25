import type {
  DownloadFileProgress,
  EngineStatus,
  InferenceDevice,
} from '../types';
import { MODEL_CATALOG } from '../config/models';
import { generateId } from './sanitizer';

export interface EngineSnapshot {
  status: EngineStatus;
  device: InferenceDevice;
  modelId: string | null;
  statusMessage: string;
  overallProgress: number;
  files: Record<string, DownloadFileProgress>;
  error: string | null;
}

type EngineListener = (snapshot: EngineSnapshot) => void;

interface PendingGeneration {
  requestId: string;
  onToken: (token: string) => void;
  resolve: (result: { text: string; interrupted: boolean }) => void;
  reject: (err: Error) => void;
  accumulated: string;
}

class AIEngineManager {
  private worker: Worker | null = null;
  private listeners = new Set<EngineListener>();
  private loadPromise: Promise<void> | null = null;
  private loadResolve: (() => void) | null = null;
  private loadReject: ((err: Error) => void) | null = null;
  private activeGen: PendingGeneration | null = null;
  private detectedDevice: InferenceDevice | null = null;

  private snapshot: EngineSnapshot = {
    status: 'idle',
    device: 'detecting',
    modelId: null,
    statusMessage: 'Ready to load local AI model',
    overallProgress: 0,
    files: {},
    error: null,
  };

  subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): EngineSnapshot {
    return this.snapshot;
  }

  private emit(patch: Partial<EngineSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  async detectDevice(): Promise<'webgpu' | 'wasm'> {
    if (this.detectedDevice === 'webgpu' || this.detectedDevice === 'wasm') {
      return this.detectedDevice;
    }
    this.emit({ device: 'detecting' });
    try {
      const nav = navigator as Navigator & {
        gpu?: { requestAdapter: () => Promise<unknown | null> };
      };
      if (nav.gpu && typeof nav.gpu.requestAdapter === 'function') {
        const adapter = await nav.gpu.requestAdapter();
        if (adapter) {
          this.detectedDevice = 'webgpu';
          this.emit({ device: 'webgpu' });
          return 'webgpu';
        }
      }
    } catch {
      // fall back to WASM
    }
    this.detectedDevice = 'wasm';
    this.emit({ device: 'wasm' });
    return 'wasm';
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../workers/ai.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as {
        status: string;
        modelId?: string;
        device?: 'webgpu' | 'wasm';
        message?: string;
        file?: string;
        progress?: number;
        loaded?: number;
        total?: number;
        fileStatus?: DownloadFileProgress['status'];
        requestId?: string;
        token?: string;
        text?: string;
      };

      switch (msg.status) {
        case 'loading':
          this.emit({
            status: 'loading',
            modelId: msg.modelId ?? this.snapshot.modelId,
            device: msg.device ?? this.snapshot.device,
            statusMessage: msg.message ?? 'Loading AI model...',
            error: null,
          });
          break;

        case 'progress': {
          const fileName = msg.file ?? 'model';
          const nextFiles = {
            ...this.snapshot.files,
            [fileName]: {
              file: fileName,
              progress: Math.max(0, Math.min(100, msg.progress ?? 0)),
              loaded: msg.loaded,
              total: msg.total,
              status: msg.fileStatus ?? 'progress',
            },
          };
          const values = Object.values(nextFiles);
          const avg =
            values.length > 0
              ? values.reduce((acc, f) => acc + (f.status === 'done' ? 100 : f.progress), 0) /
                values.length
              : 0;
          this.emit({
            status: 'loading',
            files: nextFiles,
            overallProgress: Math.round(avg),
            statusMessage: `Downloading model weights (${Math.round(avg)}%)`,
          });
          break;
        }

        case 'ready':
          this.emit({
            status: 'ready',
            modelId: msg.modelId ?? this.snapshot.modelId,
            device: msg.device ?? this.snapshot.device,
            overallProgress: 100,
            statusMessage: `Ready on ${(msg.device ?? 'browser').toUpperCase()}`,
            error: null,
          });
          this.loadPromise = null;
          this.loadResolve?.();
          this.loadResolve = null;
          this.loadReject = null;
          break;

        case 'token':
          if (this.activeGen && msg.requestId === this.activeGen.requestId && msg.token) {
            this.activeGen.accumulated += msg.token;
            this.activeGen.onToken(msg.token);
          }
          break;

        case 'complete':
          if (this.activeGen && msg.requestId === this.activeGen.requestId) {
            const gen = this.activeGen;
            this.activeGen = null;
            this.emit({ status: 'ready', statusMessage: `Ready on ${this.snapshot.device.toUpperCase()}` });
            gen.resolve({ text: msg.text || gen.accumulated, interrupted: false });
          }
          break;

        case 'interrupted':
          if (this.activeGen && msg.requestId === this.activeGen.requestId) {
            const gen = this.activeGen;
            this.activeGen = null;
            this.emit({ status: 'ready', statusMessage: `Ready on ${this.snapshot.device.toUpperCase()}` });
            gen.resolve({ text: msg.text || gen.accumulated, interrupted: true });
          }
          break;

        case 'error': {
          const errMessage = msg.message ?? 'Browser AI engine error.';
          if (msg.requestId && this.activeGen && msg.requestId === this.activeGen.requestId) {
            const gen = this.activeGen;
            this.activeGen = null;
            this.emit({ status: 'ready', error: errMessage });
            gen.reject(new Error(errMessage));
          } else {
            this.emit({ status: 'error', error: errMessage, statusMessage: 'Model failed to load' });
            this.loadPromise = null;
            this.loadReject?.(new Error(errMessage));
            this.loadResolve = null;
            this.loadReject = null;
          }
          break;
        }
      }
    };

    worker.onerror = (err) => {
      const msg = err.message || 'AI worker crashed unexpectedly.';
      this.emit({ status: 'error', error: msg, statusMessage: 'Engine error' });
      if (this.activeGen) {
        this.activeGen.reject(new Error(msg));
        this.activeGen = null;
      }
      this.loadReject?.(new Error(msg));
      this.loadPromise = null;
      this.loadResolve = null;
      this.loadReject = null;
    };

    this.worker = worker;
    return worker;
  }

  async ensureLoaded(modelId: string): Promise<void> {
    if (this.snapshot.status === 'ready' && this.snapshot.modelId === modelId) {
      return;
    }
    if (this.loadPromise && this.snapshot.modelId === modelId) {
      return this.loadPromise;
    }

    const device = await this.detectDevice();
    const model = MODEL_CATALOG.find((m) => m.id === modelId) ?? MODEL_CATALOG[0];
    const dtype = device === 'webgpu' ? model.defaultDtypeWebGPU : model.defaultDtypeWasm;

    const worker = this.ensureWorker();
    this.emit({
      status: 'loading',
      modelId: model.id,
      device,
      overallProgress: 0,
      files: {},
      error: null,
      statusMessage: `Preparing ${model.shortName} (${device.toUpperCase()})...`,
    });

    this.loadPromise = new Promise<void>((resolve, reject) => {
      this.loadResolve = resolve;
      this.loadReject = reject;
      worker.postMessage({
        type: 'load',
        modelId: model.id,
        device,
        dtype,
      });
    });

    return this.loadPromise;
  }

  async generate(params: {
    modelId: string;
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    maxNewTokens: number;
    temperature: number;
    onToken: (token: string) => void;
    onRequestId?: (id: string) => void;
  }): Promise<{ text: string; interrupted: boolean }> {
    await this.ensureLoaded(params.modelId);

    // Ensure no stale generation remains open
    if (this.activeGen) {
      this.interrupt();
    }

    const requestId = generateId('gen');
    params.onRequestId?.(requestId);

    const worker = this.ensureWorker();
    this.emit({ status: 'generating', statusMessage: 'Generating response...' });

    return new Promise<{ text: string; interrupted: boolean }>((resolve, reject) => {
      this.activeGen = {
        requestId,
        onToken: params.onToken,
        resolve,
        reject,
        accumulated: '',
      };

      worker.postMessage({
        type: 'generate',
        requestId,
        messages: params.messages,
        maxNewTokens: params.maxNewTokens,
        temperature: params.temperature,
      });
    });
  }

  interrupt(): void {
    if (!this.activeGen) return;
    const gen = this.activeGen;
    this.worker?.postMessage({ type: 'interrupt', requestId: gen.requestId });
    // Resolve UI immediately so Force Send / Stop feel crisp and zero-latency
    this.activeGen = null;
    this.emit({
      status: this.snapshot.modelId ? 'ready' : 'idle',
      statusMessage: `Ready on ${this.snapshot.device.toUpperCase()}`,
    });
    gen.resolve({ text: gen.accumulated, interrupted: true });
  }

  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.activeGen = null;
    this.loadPromise = null;
    this.emit({
      status: 'idle',
      modelId: null,
      overallProgress: 0,
      files: {},
      error: null,
      statusMessage: 'Model unloaded',
    });
  }
}

export const aiEngine = new AIEngineManager();
