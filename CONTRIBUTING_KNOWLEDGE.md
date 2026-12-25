# Contributing to the Shared Knowledge Base

Because Open GPT is hosted statically on GitHub Pages with **zero exposed repository write tokens**, public visitors cannot directly write to `public/knowledge/public-knowledge.json`.

Instead, we follow a secure, moderated workflow:

1. **Submit a proposal:**
   - Inside Open GPT, open **Knowledge Base → + Contribute Knowledge**, fill out your question, alternative phrasings, accurate answer, and credible source link, then click **Submit for Public Review** (this opens a pre-filled GitHub Issue).
   - Or open a Pull Request directly modifying `public/knowledge/public-knowledge.json`.
2. **Automated & human review:**
   - Maintainers verify factual accuracy and check source URLs (`https://` only).
   - Entries are checked for duplicates against existing questions and alternatives.
   - Unsafe HTML, scripts, prompt injections, or unverified claims are rejected.
   - Time-sensitive entries include an `expiresAt` ISO date so outdated information automatically triggers a fresh lookup.
3. **Publication:**
   - Once merged to `main`, GitHub Actions rebuilds and deploys the updated static knowledge base to GitHub Pages for everyone.
