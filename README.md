# Open GPT — Public In-Browser AI Assistant

[![Deploy to GitHub Pages](https://github.com/nadeemmhdm/open-gpt/actions/workflows/deploy.yml/badge.svg)](https://github.com/nadeemmhdm/open-gpt/actions/workflows/deploy.yml)

**Open GPT** is a fast, free, public, privacy-first conversational AI assistant that runs **real open-weight language models directly in the visitor's browser** — hosted 100% statically on GitHub Pages with **no login, no signup, no backend server, and no paid AI APIs**.

## Live Demo
- **Website:** https://ai.qezvo.in/
- **Repository:** https://github.com/nadeemmhdm/open-gpt

## Key Features
- **Real In-Browser AI Models (WebGPU + WASM fallback):** Powered by `@huggingface/transformers` v4 inside a dedicated module Web Worker using `AutoTokenizer` + `AutoModelForCausalLM` with stable 4-bit quantization (`q4`), explicit chat EOS stop tokens, automatic repetition-loop stop, and automatic WebGPU→WASM fallback if a GPU driver emits corrupted tokens.
  - `Qwen3 0.6B` (default — fast, coding, English & Malayalam)
  - `SmolLM2 360M Instruct` (ultra-light & fastest English responses)
  - `Qwen3 1.7B` (highest reasoning & multilingual quality)
- **Fast Initial Load:** Lazy-loaded math engine (`mathjs`), Markdown/KaTeX/highlight.js renderer, and settings/report modals keep the homepage snappy.
- **Deterministic Math & Logic Engine (`math.js`):** Exact arithmetic (`3000 + 2000` → **5,000**), percentages, fractions, linear & quadratic equations, number patterns, word math, and step-by-step explanations.
- **8 Response Styles:** Balanced, Friendly, Professional, Direct, Detailed, Step-by-step, Beginner-friendly, and Bullet points.
- **Live Public Web Search (No API Key):** Queries CORS-enabled public sources (English & Malayalam Wikipedia, Open-Meteo weather forecasts, and DuckDuckGo Instant Answer fallback) with clickable verified source links.
- **Message Queue, Force Send & In-Place Regenerate:** Queue pending messages while generating, use **Force Send** to stop & immediately switch prompts, and **Regenerate** / **Retry** replaces the clicked response in the exact same conversation position.
- **Rich Sanitized Markdown:** Headings, bold, italic, underline, lists, tables, blockquotes, KaTeX math, syntax-highlighted code blocks with Copy buttons (`rehype-sanitize` + `DOMPurify`).
- **Encrypted Local History:** Chats, display name, preferences, and reports are encrypted at rest in IndexedDB via Web Crypto API (`AES-GCM` 256-bit, non-extractable device-local key).

Open Lite and Open Lite Pro are built on Qwen3, and Open Lite Mini on SmolLM2 (both Apache 2.0).

## Local Development
```bash
git clone https://github.com/nadeemmhdm/open-gpt.git
cd open-gpt
npm install
npm run dev
```

### Test & Build
```bash
npm test
npm run build
```

## Security & Privacy Docs
- [SECURITY.md](./SECURITY.md)
- [PRIVACY.md](./PRIVACY.md)
- `public/.well-known/security.txt`

## License
MIT
