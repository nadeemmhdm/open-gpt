# Open GPT — Public In-Browser AI Assistant

[![Deploy to GitHub Pages](https://github.com/nadeemmhdm/open-gpt/actions/workflows/deploy.yml/badge.svg)](https://github.com/nadeemmhdm/open-gpt/actions/workflows/deploy.yml)

**Open GPT** is a free, public, privacy-first conversational AI assistant that runs **real open-weight language models directly in the visitor's browser** — hosted 100% statically on GitHub Pages with **no login, no signup, no backend server, and no paid AI APIs**.

## Live Demo
- **Website:** https://nadeemmhdm.github.io/open-gpt/
- **Repository:** https://github.com/nadeemmhdm/open-gpt

## Key Features
- **Real In-Browser AI Models (WebGPU + WASM fallback):** Powered by `@huggingface/transformers` inside a dedicated module Web Worker with quantized ONNX instruct models:
  - `Qwen 2.5 0.5B Instruct` (default — fast, multilingual English & Malayalam, coding & reasoning)
  - `SmolLM2 360M Instruct` (ultra-lightweight for mobile & low-memory devices)
  - `Qwen 2.5 1.5B Instruct` (highest quality for desktop WebGPU)
  - Automatic browser Cache API persistence & live download progress indicator.
- **Deterministic Math & Logic Engine (`math.js`):** Exact arithmetic (`3000 + 2000` → **5,000**), percentages, fractions, linear & quadratic equations, number patterns/sequences, word math, and step-by-step explanations — verified mathematically instead of relying on LLM guesses.
- **7 Response Styles:** Balanced, Direct, Detailed, Step-by-step, Beginner-friendly, Bullet points, and Professional.
- **Live Public Web Search (No API Key):** Queries CORS-enabled public sources directly from the browser (English & Malayalam Wikipedia, Open-Meteo weather forecasts, and DuckDuckGo Instant Answer fallback). Synthesizes grounded answers with clickable verified source links. Honest notice when offline or unavailable.
- **Self-Growing Knowledge Base:** Combines curated static `public/knowledge/public-knowledge.json` with encrypted local knowledge, duplicate detection, similar-question matching (English & Malayalam Unicode tokens + bigrams), freshness/expiry tracking, and a secure moderated contribution workflow via pre-filled GitHub Issues / JSON download.
- **Message Queue & Force Send:**
  - While generating, normal Send is disabled while letting you queue pending messages (with cancel controls & duplicate protection) that auto-send in order.
  - **Force Send** immediately stops the current stream, preserves partial output marked *Stopped early*, and answers the new message immediately.
- **Rich Sanitized Markdown:** Headings, bold, italic, underline, lists, tables, blockquotes, KaTeX math formulas, syntax-highlighted code blocks with Copy buttons, sanitized via `rehype-sanitize` + `DOMPurify`.
- **Encrypted Local History & Privacy:** Chats, display name, preferences, and local knowledge are encrypted at rest in IndexedDB via Web Crypto API (`AES-GCM` 256-bit, non-extractable device-local key). Zero hardcoded keys. Full JSON export & permanent data wipe.
- **First-Time Welcome & Dynamic Greetings:** Animated welcome screen asking only your preferred display name (optional, editable, clearable), personalized dynamic greetings, quick action cards, and light/dark/system themes.
- **Accessibility & SEO/AEO/GEO:** Semantic HTML5, Boxicons, `Noto Sans Malayalam` + `Space Grotesk` + `Plus Jakarta Sans` + `JetBrains Mono`, reduced-motion support, JSON-LD structured data, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, and `.well-known/security.txt`.

## Tech Stack (GitHub Pages Compatible)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4
- `@huggingface/transformers` (ONNX Runtime Web — WebGPU / WebAssembly)
- `mathjs` (exact deterministic math solver)
- `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `rehype-sanitize`, `highlight.js`, `dompurify`
- `boxicons` (bundled locally for offline speed & clean CSP)
- Web Crypto API (`AES-GCM`) + IndexedDB + Cache API

## Local Development
```bash
git clone https://github.com/nadeemmhdm/open-gpt.git
cd open-gpt
npm install
npm run dev
```

### Run Unit Tests
```bash
npm test
```

### Build Production Bundle
```bash
npm run build
npm run preview
```

## GitHub Pages Deployment
1. Push code to the `main` branch.
2. In your GitHub repository go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) automatically runs tests, builds `./dist`, adds `.nojekyll`, and deploys to GitHub Pages.

## Security & Privacy Docs
- [SECURITY.md](./SECURITY.md)
- [PRIVACY.md](./PRIVACY.md)
- [CONTRIBUTING_KNOWLEDGE.md](./CONTRIBUTING_KNOWLEDGE.md)
- `public/.well-known/security.txt`

## License
MIT
