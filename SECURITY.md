# Security Policy

## Architecture Security Guarantees
Open GPT (`https://ai.qezvo.in/`) is a **100% static client-side web application** hosted on GitHub Pages:
- No backend server, no user database, no authentication secrets, and no paid API keys in frontend code.
- Local chat history, preferences, display name, and feedback reports are encrypted at rest inside IndexedDB using the Web Crypto API (`AES-GCM`, 256-bit) with a device-local, non-extractable `CryptoKey`. Conversations automatically delete after 30 days of inactivity.
- Markdown output is sanitized via `rehype-sanitize` (blocking `img` tracking pixels and enforcing `http`/`https` link protocols only) and `DOMPurify` (code highlighting strictly locked to `span.class` only).
- External links render only for validated `http:` / `https:` URLs with `rel="noopener noreferrer"`.
- Math evaluation enforces a strict character allowlist and blocked identifier list before passing expressions to `math.js`.
- Hardened Content Security Policy (`<meta http-equiv="Content-Security-Policy">`): zero `'unsafe-inline'` in `script-src`, `object-src 'none'`, `base-uri 'self'`, `img-src` restricted to own origin, and `upgrade-insecure-requests`.
- **Zero untrusted model loading:** The AI Web Worker enforces a strict `ALLOWED_MODEL_IDS` allowlist so tampered browser storage can never load an arbitrary model repository.
- **Link & phishing protection:** URL validation blocks non-`http`/`https` schemes, control characters, and embedded `user:pass@` credentials. Link preview cards never fetch external tracking images or favicons, and all external links open with `rel="noopener noreferrer nofollow"`.
- **Resource & input limits:** Prompt length (`8,000` chars), queue length (`10`), and stored conversation count (`100`) are bounded to prevent client memory/storage exhaustion.
- **Automated CI security tests:** Both `tests/mathEngine.test.ts` (including injection payloads) and `tests/security.test.ts` run on every GitHub Actions deploy.
- Zero known dependency vulnerabilities (`npm audit` clean).

## Static Hosting Limitations & Recommended Cloudflare Headers
GitHub Pages does not allow custom server-side HTTP response headers. Because `ai.qezvo.in` runs behind Cloudflare, you can add these HTTP response headers in **Cloudflare → Rules → Transform Rules → Modify Response Header**:
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

Browser-side AES-GCM encryption protects stored records against casual inspection of browser storage, **not** against malicious browser extensions or compromised same-origin execution.

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories:
- **Advisory link:** https://github.com/nadeemmhdm/open-gpt/security/advisories/new
- **`security.txt`:** `https://ai.qezvo.in/.well-known/security.txt`

We aim to acknowledge reports within 72 hours and ship fixes promptly.
