# Privacy Policy — Open GPT

**Last updated:** December 25, 2026

Open GPT is built to be private by design:

1. **No account required:** We never ask for email addresses, passwords, phone numbers, or payment information.
2. **No Open GPT server:** Open GPT runs statically on GitHub Pages. Your prompts and conversations are never uploaded to an Open GPT backend server.
3. **Local encrypted storage & 30-day auto-delete:** Your display name, preferences, conversation history, and feedback reports stay strictly inside your browser's IndexedDB, encrypted at rest with Web Crypto API (`AES-GCM`, 256-bit). Recent chats automatically delete after **30 days of inactivity**.
4. **Model downloads:** When you load an open-weight AI model, your browser downloads quantized ONNX files directly from Hugging Face and caches them locally in the browser Cache API.
5. **Live public web search (optional):** When Search is enabled and a question requires external or current facts, your browser directly queries CORS-enabled public services (Wikipedia EN/ML, Open-Meteo, or DuckDuckGo Instant Answer). You can toggle Search off anytime in the composer.
6. **Full user control:** You can rename or delete individual chats, edit or clear your display name, export your conversations to JSON, or permanently wipe all local data (and optionally cached AI models) from **Privacy & Settings**.
7. **Minimal browser hints:** Only a single `localStorage` theme preference hint (`light`/`dark`) may be stored; no tracking cookies or analytics scripts are used.
