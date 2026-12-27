/// <reference lib="webworker" />
import {
  AutoModelForCausalLM,
  AutoTokenizer,
  InterruptableStoppingCriteria,
  TextStreamer,
  env,
  type PreTrainedModel,
  type PreTrainedTokenizer,
} from '@huggingface/transformers';

// Strict allowlist inside the worker prevents loading arbitrary untrusted model repos
const ALLOWED_MODEL_IDS = new Set<string>([
  'HuggingFaceTB/SmolLM2-135M-Instruct',
  'onnx-community/gemma-3-270m-it-ONNX',
  'onnx-community/Qwen2.5-0.5B-Instruct',
  'onnx-community/Qwen3-0.6B-ONNX',
  'HuggingFaceTB/SmolLM2-360M-Instruct',
  'onnx-community/Qwen3-1.7B-ONNX',
]);

// Configure Transformers.js strictly for static browser hosting (GitHub Pages)
env.allowLocalModels = false;
env.useBrowserCache = true;

interface LoadMessage {
  type: 'load';
  modelId: string;
  device: 'webgpu' | 'wasm';
  dtype: 'q4' | 'fp32' | 'q4f16' | 'q8';
}

interface GenerateMessage {
  type: 'generate';
  requestId: string;
  modelId: string;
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

let tokenizer: PreTrainedTokenizer | null = null;
let model: PreTrainedModel | null = null;
let loadedModelId: string | null = null;
let loadedDevice: 'webgpu' | 'wasm' | null = null;
let loadedDtype: string | null = null;
let cachedEosIds: number[] = [];

const stoppingCriteria = new InterruptableStoppingCriteria();
let activeRequestId: string | null = null;
const interruptedRequestIds = new Set<string>();

interface ProgressEventData {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

const END_TOKEN_STRINGS = ['<|im_end|>', '<|endoftext|>', '<|eot_id|>', '</s>', '<|end|>', '<end_of_turn>'];

function collectEosTokenIds(tok: PreTrainedTokenizer, mdl: PreTrainedModel): number[] {
  const ids = new Set<number>();

  const tokEos = (tok as unknown as { eos_token_id?: number | number[] }).eos_token_id;
  if (typeof tokEos === 'number' && tokEos >= 0) ids.add(tokEos);
  if (Array.isArray(tokEos)) tokEos.forEach((n) => typeof n === 'number' && n >= 0 && ids.add(n));

  const genCfgEos = (mdl as unknown as { generation_config?: { eos_token_id?: number | number[] } })
    .generation_config?.eos_token_id;
  if (typeof genCfgEos === 'number' && genCfgEos >= 0) ids.add(genCfgEos);
  if (Array.isArray(genCfgEos)) {
    genCfgEos.forEach((n) => typeof n === 'number' && n >= 0 && ids.add(n));
  }

  // Also explicitly resolve Qwen/Llama/SmolLM chat stop tokens
  for (const s of END_TOKEN_STRINGS) {
    try {
      const encoded = tok.encode(s, { add_special_tokens: false }) as number[];
      if (encoded.length === 1 && typeof encoded[0] === 'number' && encoded[0] >= 0) {
        ids.add(encoded[0]);
      }
    } catch {
      // ignore missing token strings
    }
  }

  return Array.from(ids);
}

/**
 * Detects degenerate repetition loops (e.g. "hello hello hello hello").
 */
function hasRepetitionLoop(text: string): boolean {
  if (text.length < 48) return false;
  const tail = text.slice(-120);
  // Check repeating chunk of length 10..36 at end of output
  for (let len = 10; len <= 36; len++) {
    if (tail.length < len * 3) continue;
    const chunk = tail.slice(-len);
    if (!chunk.trim()) continue;
    const prev1 = tail.slice(-len * 2, -len);
    const prev2 = tail.slice(-len * 3, -len * 2);
    if (chunk === prev1 && prev1 === prev2) {
      return true;
    }
  }
  return false;
}

/**
 * Detects corrupted WebGPU half-precision/shader output early
 * (e.g. multiple U+FFFD replacement chars in the opening tokens).
 */
function looksCorrupted(text: string): boolean {
  if (text.length < 8) return false;
  const head = text.slice(0, 120);
  const replacementCount = (head.match(/\uFFFD/g) ?? []).length;
  return replacementCount >= 2;
}

async function disposeModel(): Promise<void> {
  if (model) {
    try {
      await model.dispose();
    } catch {
      // ignore dispose errors
    }
  }
  model = null;
  tokenizer = null;
  loadedModelId = null;
  loadedDevice = null;
  loadedDtype = null;
  cachedEosIds = [];
}

async function loadModel(
  modelId: string,
  device: 'webgpu' | 'wasm',
  dtype: 'q4' | 'fp32' | 'q4f16' | 'q8'
): Promise<void> {
  if (!ALLOWED_MODEL_IDS.has(modelId)) {
    self.postMessage({
      status: 'error',
      message: 'Blocked untrusted model identifier.',
    });
    return;
  }

  if (model && tokenizer && loadedModelId === modelId && loadedDevice === device && loadedDtype === dtype) {
    self.postMessage({
      status: 'ready',
      modelId: loadedModelId,
      device: loadedDevice,
    });
    return;
  }

  await disposeModel();

  self.postMessage({
    status: 'loading',
    modelId,
    device,
    message: `Loading ${device.toUpperCase()} engine (${dtype})...`,
  });

  const progressCb = (data: ProgressEventData) => {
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
  };

  const attempt = async (dev: 'webgpu' | 'wasm', dt: 'q4' | 'fp32' | 'q4f16' | 'q8') => {
    const tok = await AutoTokenizer.from_pretrained(modelId, { progress_callback: progressCb });
    const mdl = await AutoModelForCausalLM.from_pretrained(modelId, {
      device: dev,
      dtype: dt,
      progress_callback: progressCb,
    });
    return { tok, mdl };
  };

  try {
    const loaded = await attempt(device, dtype);
    tokenizer = loaded.tok;
    model = loaded.mdl;
    loadedModelId = modelId;
    loadedDevice = device;
    loadedDtype = dtype;
    cachedEosIds = collectEosTokenIds(tokenizer, model);

    self.postMessage({
      status: 'ready',
      modelId: loadedModelId,
      device: loadedDevice,
    });
  } catch (primaryErr) {
    if (device === 'webgpu') {
      self.postMessage({
        status: 'loading',
        modelId,
        device: 'wasm',
        message: 'WebGPU unavailable — switching to WebAssembly (q4)...',
      });
      try {
        const loaded = await attempt('wasm', 'q4');
        tokenizer = loaded.tok;
        model = loaded.mdl;
        loadedModelId = modelId;
        loadedDevice = 'wasm';
        loadedDtype = 'q4';
        cachedEosIds = collectEosTokenIds(tokenizer, model);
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
              : 'Failed to load model on WebGPU and WebAssembly.',
        });
        return;
      }
    }

    self.postMessage({
      status: 'error',
      message: primaryErr instanceof Error ? primaryErr.message : 'Failed to initialize AI model.',
    });
  }
}

async function runGeneration(msg: GenerateMessage, allowCorruptedFallback = true): Promise<void> {
  if (!model || !tokenizer) {
    self.postMessage({
      status: 'error',
      requestId: msg.requestId,
      message: 'Model is not loaded yet.',
    });
    return;
  }

  activeRequestId = msg.requestId;
  interruptedRequestIds.delete(msg.requestId);
  stoppingCriteria.reset();

  let generatedText = '';
  let detectedCorruption = false;
  let detectedEndToken = false;
  let insideThinkBlock = false;
  let thinkBuffer = '';

  const streamer = new TextStreamer(tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (rawToken: string) => {
      if (
        interruptedRequestIds.has(msg.requestId) ||
        activeRequestId !== msg.requestId ||
        detectedCorruption ||
        detectedEndToken
      ) {
        return;
      }

      // Guard against leaked end tokens in raw decoded output
      let token = rawToken;
      for (const endStr of END_TOKEN_STRINGS) {
        const idx = token.indexOf(endStr);
        if (idx !== -1) {
          token = token.slice(0, idx);
          detectedEndToken = true;
          stoppingCriteria.interrupt();
          break;
        }
      }
      if (!token) return;

      // Strip Qwen3 <think>...</think> blocks cleanly so responses stay crisp & fast
      if (insideThinkBlock) {
        thinkBuffer += token;
        const closeIdx = thinkBuffer.indexOf('</think>');
        if (closeIdx !== -1) {
          token = thinkBuffer.slice(closeIdx + 8);
          thinkBuffer = '';
          insideThinkBlock = false;
          if (!token) return;
        } else {
          return;
        }
      } else if (token.includes('<think>')) {
        const openIdx = token.indexOf('<think>');
        const before = token.slice(0, openIdx);
        const after = token.slice(openIdx + 7);
        const closeIdx = after.indexOf('</think>');
        if (closeIdx !== -1) {
          token = before + after.slice(closeIdx + 8);
        } else {
          insideThinkBlock = true;
          thinkBuffer = after;
          token = before;
        }
        if (!token) return;
      }

      const candidate = generatedText + token;

      // Auto-detect corrupted WebGPU logits immediately (stops garbled output!)
      if (allowCorruptedFallback && loadedDevice === 'webgpu' && looksCorrupted(candidate)) {
        detectedCorruption = true;
        stoppingCriteria.interrupt();
        return;
      }

      generatedText = candidate;

      self.postMessage({
        status: 'token',
        requestId: msg.requestId,
        token,
      });

      if (hasRepetitionLoop(generatedText)) {
        stoppingCriteria.interrupt();
      }
    },
  });

  try {
    // Disable verbose Qwen3 thinking monologue so browser replies stay fast & concise
    const templateOpts: Record<string, unknown> = {
      tokenize: true,
      return_dict: true,
      add_generation_prompt: true,
      enable_thinking: false,
    };
    const inputs = tokenizer.apply_chat_template(
      msg.messages,
      templateOpts as Parameters<typeof tokenizer.apply_chat_template>[1]
    ) as Record<string, unknown>;

    const genOptions: Record<string, unknown> = {
      ...inputs,
      max_new_tokens: Math.max(48, Math.min(1024, msg.maxNewTokens)),
      do_sample: msg.temperature > 0.25,
      streamer,
      stopping_criteria: [stoppingCriteria],
    };

    if (cachedEosIds.length > 0) {
      genOptions.eos_token_id = cachedEosIds.length === 1 ? cachedEosIds[0] : cachedEosIds;
    }

    if (msg.temperature > 0.25) {
      genOptions.temperature = Math.min(1.0, Math.max(0.25, msg.temperature));
      genOptions.top_p = 0.9;
      genOptions.top_k = 40;
    }

    await (model.generate as unknown as (opts: Record<string, unknown>) => Promise<unknown>)(
      genOptions
    );

    // If WebGPU emitted corrupted tokens (driver/shader bug), seamlessly switch
    // to clean WASM q4 and regenerate the exact same request automatically!
    if (detectedCorruption && !interruptedRequestIds.has(msg.requestId)) {
      self.postMessage({
        status: 'corrupted_retry',
        requestId: msg.requestId,
        message: 'Detected GPU precision mismatch — switching to clean CPU (WASM) mode...',
      });
      await loadModel(msg.modelId, 'wasm', 'q4');
      if (loadedModelId === msg.modelId && loadedDevice === 'wasm' && !interruptedRequestIds.has(msg.requestId)) {
        await runGeneration(msg, false);
        return;
      }
    }

    const wasInterrupted = interruptedRequestIds.has(msg.requestId) && !detectedEndToken;
    if (activeRequestId === msg.requestId) {
      activeRequestId = null;
    }

    self.postMessage({
      status: wasInterrupted ? 'interrupted' : 'complete',
      requestId: msg.requestId,
      text: generatedText.trim(),
    });
  } catch (err) {
    if (activeRequestId === msg.requestId) {
      activeRequestId = null;
    }
    if (interruptedRequestIds.has(msg.requestId)) {
      self.postMessage({
        status: 'interrupted',
        requestId: msg.requestId,
        text: generatedText.trim(),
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
    await loadModel(data.modelId, data.device, data.dtype);
  } else if (data.type === 'generate') {
    await runGeneration(data, true);
  } else if (data.type === 'interrupt') {
    const targetId = data.requestId ?? activeRequestId;
    if (targetId) interruptedRequestIds.add(targetId);
    stoppingCriteria.interrupt();
    self.postMessage({ status: 'ack_interrupt', requestId: targetId });
  } else if (data.type === 'reset') {
    if (activeRequestId) interruptedRequestIds.add(activeRequestId);
    stoppingCriteria.interrupt();
    await disposeModel();
    self.postMessage({ status: 'idle' });
  }
};
