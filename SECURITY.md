# Security Policy

## Architecture Security Guarantees
Open GPT is a **100% static client-side web application** hosted on GitHub Pages:
- No backend server, no user database, no authentication secrets, and no paid API keys in frontend code.
- Local chat history, preferences, display name, and saved knowledge entries are encrypted at rest inside IndexedDB using the Web Crypto API (`AES-GCM`, 256-bit) with a device-local, non-extractable `CryptoKey`.
- Markdown output is sanitized via `rehype-sanitize` and `DOMPurify` before rendering, preventing XSS injection from model outputs, web snippets, or user-submitted knowledge entries.
- External links are strictly validated to allow only `http:` and `https:` URLs and always open with `rel="noopener noreferrer"`.
- A Content Security Policy (`<meta http-equiv="Content-Security-Policy">`) limits allowed script, font, worker, and network origins.

## Static Hosting Limitations (Honest Disclosure)
Because GitHub Pages serves static assets only:
- Server-only HTTP response headers such as custom `Strict-Transport-Security` preload, `X-Frame-Options`, or `Cross-Origin-Opener-Policy` cannot be configured via `.htaccess` or server middleware.
- Browser-side AES-GCM encryption protects stored records against casual inspection of storage, **not** against malicious browser extensions or active same-origin code execution.

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories:
- **Advisory link:** https://github.com/nadeemmhdm/open-gpt/security/advisories/new
- **`security.txt`:** `/.well-known/security.txt`

We aim to acknowledge reports within 72 hours and ship fixes promptly.
