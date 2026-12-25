/// <reference lib="webworker" />
import {
  env,
  pipeline,
  TextStreamer,
  InterruptableStoppingCriteria,
  type TextGenerationPipeline,
} from '@huggingface/transformers';

// Configure Transformers.js strictly for static browser hosting (GitHub Pages)
env.allowLocalModels = false;
env.useBrowserCache = true;

interface LoadMessage {
  type: 'load';
  modelId: string;
  device: 'webgpu' | 'wasm';
  dtype: 'q4f16' | 'q4' | 'fp16' | 'q8';
}

interface GenerateMessage {
  type: 'generate';
  requestId: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  maxNewTokens: number;
  temperature: number;
}

interface InterruptMessage {
  type: 'interrupt';
  requestId?: string;
}

interface ResetMessage {
  type: 'reset';
}

type WorkerCommand = LoadMessage | GenerateMessage | InterruptMessage | ResetMessage;

let generator: TextGenerationPipeline | null = null;
let loadedModelId: string | null = null;
let loadedDevice: 'webgpu' | 'wasm' | null = null;
const stoppingCriteria = new InterruptableStoppingCriteria();
let activeRequestId: string | null = null;
let interruptedRequestIds = new Set<string>();

interface ProgressEventData {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

async function loadPipeline(msg: LoadMessage): Promise<void> {
  if (generator && loadedModelId === msg.modelId && loadedDevice === msg.device) {
    self.postMessage({
      status: 'ready',
      modelId: loadedModelId,
      device: loadedDevice,
    });
    return;
  }

  // Release previous pipeline memory before switching models
  if (generator) {
    try {
      await generator.dispose();
    } catch {
      // ignore dispose errors
    }
    generator = null;
    loadedModelId = null;
    loadedDevice = null;
  }

  self.postMessage({
    status: 'loading',
    modelId: msg.modelId,
    device: msg.device,
    message: `Initializing ${msg.device.toUpperCase()} engine...`,
  });

  const attemptLoad = async (device: 'webgpu' | 'wasm', dtype: 'q4f16' | 'q4' | 'fp16' | 'q8') => {
    return await (pipeline as unknown as (
      task: 'text-generation',
      model: string,
      options: Record<string, unknown>
    ) => Promise<TextGenerationPipeline>)('text-generation', msg.modelId, {
      device,
      dtype,
      progress_callback: (data: ProgressEventData) => {
        if (
          data.status === 'initiate' ||
          data.status === 'download' ||
          data.status === 'progress' ||
          data.status === 'done'
        ) {
          self.postMessage({
            status: 'progress',
            file: data.file ?? 'model',
            progress: typeof data.progress === 'number' ? data.progress : 0,
            loaded: data.loaded,
            total: data.total,
            fileStatus: data.status,
          });
        }
      },
    });
  };

  try {
    generator = await attemptLoad(msg.device, msg.dtype);
    loadedModelId = msg.modelId;
    loadedDevice = msg.device;
    self.postMessage({
      status: 'ready',
      modelId: loadedModelId,
      device: loadedDevice,
    });
  } catch (primaryErr) {
    // Graceful fallback: WebGPU -> WASM if shader/adapter fails at runtime
    if (msg.device === 'webgpu') {
      self.postMessage({
        status: 'loading',
        modelId: msg.modelId,
        device: 'wasm',
        message: 'WebGPU unavailable for this model — switching to WebAssembly...',
      });
      try {
        generator = await attemptLoad('wasm', 'q4');
        loadedModelId = msg.modelId;
        loadedDevice = 'wasm';
        self.postMessage({
          status: 'ready',
          modelId: loadedModelId,
          device: loadedDevice,
        });
        return;
      } catch (fallbackErr) {
        self.postMessage({
          status: 'error',
          message:
            fallbackErr instanceof Error
              ? fallbackErr.message
              : 'Failed to load model on both WebGPU and WebAssembly.',
        });
        return;
      }
    }

    self.postMessage({
      status: 'error',
      message:
        primaryErr instanceof Error
          ? primaryErr.message
          : 'Failed to initialize AI model in browser.',
    });
  }
}

async function runGeneration(msg: GenerateMessage): Promise<void> {
  if (!generator) {
    self.postMessage({
      status: 'error',
      requestId: msg.requestId,
      message: 'Model is not loaded yet. Please wait for initialization to finish.',
    });
    return;
  }

  activeRequestId = msg.requestId;
  interruptedRequestIds.delete(msg.requestId);
  stoppingCriteria.reset();

  let generatedText = '';

  const streamer = new TextStreamer(generator.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (token: string) => {
      if (interruptedRequestIds.has(msg.requestId) || activeRequestId !== msg.requestId) {
        return;
      }
      generatedText += token;
      self.postMessage({
        status: 'token',
        requestId: msg.requestId,
        token,
      });
    },
  });

  try {
    const prompt = generator.tokenizer.apply_chat_template(msg.messages, {
      tokenize: false,
      add_generation_prompt: true,
    }) as string;

    await (generator as unknown as (
      prompt: string,
      options: Record<string, unknown>
    ) => Promise<unknown>)(prompt, {
      max_new_tokens: Math.max(64, Math.min(1536, msg.maxNewTokens)),
      temperature: Math.max(0.1, Math.min(1.3, msg.temperature)),
      top_p: 0.9,
      do_sample: msg.temperature > 0.15,
      repetition_penalty: 1.08,
      streamer,
      stopping_criteria: [stoppingCriteria],
    });

    const wasInterrupted = interruptedRequestIds.has(msg.requestId);
    if (activeRequestId === msg.requestId) {
      activeRequestId = null;
    }

    self.postMessage({
      status: wasInterrupted ? 'interrupted' : 'complete',
      requestId: msg.requestId,
      text: generatedText,
    });
  } catch (err) {
    if (activeRequestId === msg.requestId) {
      activeRequestId = null;
    }
    if (interruptedRequestIds.has(msg.requestId)) {
      self.postMessage({
        status: 'interrupted',
        requestId: msg.requestId,
        text: generatedText,
      });
      return;
    }
    self.postMessage({
      status: 'error',
      requestId: msg.requestId,
      message: err instanceof Error ? err.message : 'An unexpected inference error occurred.',
    });
  }
}

self.onmessage = async (event: MessageEvent<WorkerCommand>) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'load') {
    await loadPipeline(data);
  } else if (data.type === 'generate') {
    await runGeneration(data);
  } else if (data.type === 'interrupt') {
    if (data.requestId) {
      interruptedRequestIds.add(data.requestId);
    } else if (activeRequestId) {
      interruptedRequestIds.add(activeRequestId);
    }
    stoppingCriteria.interrupt();
  } else if (data.type === 'reset') {
    if (activeRequestId) {
      interruptedRequestIds.add(activeRequestId);
    }
    stoppingCriteria.interrupt();
    if (generator) {
      try {
        await generator.dispose();
      } catch {
        // ignore
      }
      generator = null;
      loadedModelId = null;
      loadedDevice = null;
    }
    self.postMessage({ status: 'idle' });
  }
};
