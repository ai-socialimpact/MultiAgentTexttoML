# ImpactLens

Multi-agent data analysis platform with sandboxed browser execution, Firebase Auth & Firestore collaboration, and server-side AI and file decryption routes.

## Server Environment Variables

All secret credentials are read exclusively on the server (`server.ts`) via `process.env` and are never exposed to the client bundle:

- `GEMINI_DEFAULT_API_KEY` — API key used by `POST /api/llm/gemini`.
- `OPENAI_DEFAULT_API_KEY` — API key used by `POST /api/llm/openai`.
- `CLAUDE_DEFAULT_API_KEY` — API key used by `POST /api/llm/claude`.
- `KEYFORDECRYPTINGCSV` — Passphrase used by `POST /api/decrypt-csv` to decrypt `.csv.enc` files.
- `APP_URL` — Public application URL injected at runtime.

See `.env.example` for the template.

## Development & Build

```bash
npm install
npm run dev
```

To build and run in production:

```bash
npm run build
npm start
```
