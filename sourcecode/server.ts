import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const LLM_JSON_BODY_LIMIT = '2mb';

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-3.1-flash-lite-preview',
  'gemini-3.1-pro-preview',
  'gemini-3-flash-preview',
]);

const ALLOWED_OPENAI_MODELS = new Set([
  'gpt-6.1-sol',
  'gpt4o',
  'gpt-5.4',
  'gpt-5.4-2026-03-05',
  'gpt-5.4-mini',
]);

const ALLOWED_CLAUDE_MODELS = new Set([
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'claude-opus-5-5',
]);

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : fallback;
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[redacted]')
    .replace(/sk-(?:proj-|ant-)?[0-9A-Za-z_-]{10,}/g, '[redacted]')
    .slice(0, 500);
}

function getHttpStatusFromError(err: unknown): number {
  const status = (err as { status?: unknown; statusCode?: unknown })?.status
    ?? (err as { statusCode?: unknown })?.statusCode;
  if (typeof status === 'number' && status >= 400 && status < 600) {
    return status;
  }
  return 502;
}

function loadFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

async function verifyFirebaseIdToken(idToken: string, apiKey: string): Promise<boolean> {
  if (!idToken || !apiKey) return false;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { users?: Array<{ localId?: string }> };
    return Array.isArray(data.users) && data.users.length > 0 && Boolean(data.users[0]?.localId);
  } catch {
    return false;
  }
}

function decryptAes256Gcm(buf: Buffer, passphrase: string): Buffer {
  if (buf.length < 28) {
    throw new Error('Encrypted payload is too small or corrupted.');
  }
  const key = crypto.createHash('sha256').update(passphrase).digest();
  const iv = buf.subarray(0, 12);
  const authTag = buf.subarray(buf.length - 16);
  const ciphertext = buf.subarray(12, buf.length - 16);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

async function startServer() {
  const app = express();
  const firebaseApiKey = loadFirebaseApiKey();

  const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const isAuthenticated = await verifyFirebaseIdToken(idToken, firebaseApiKey);
    if (!isAuthenticated) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    next();
  };

  const llmJsonParser = express.json({ limit: LLM_JSON_BODY_LIMIT });

  app.post('/api/llm/gemini', requireAuth, llmJsonParser, async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_DEFAULT_API_KEY || '';
    if (!apiKey) {
      res.status(500).json({ error: 'Server secret GEMINI_DEFAULT_API_KEY is not configured.' });
      return;
    }

    const { model, contents, config } = (req.body || {}) as {
      model?: unknown;
      contents?: unknown;
      config?: unknown;
    };

    if (typeof model !== 'string' || !ALLOWED_GEMINI_MODELS.has(model)) {
      res.status(400).json({ error: 'Unsupported or invalid Gemini model.' });
      return;
    }

    if (contents === undefined || contents === null || (typeof contents === 'string' && !contents.trim())) {
      res.status(400).json({ error: 'Missing contents payload.' });
      return;
    }

    const safeConfig =
      config && typeof config === 'object' && !Array.isArray(config)
        ? (config as Record<string, unknown>)
        : undefined;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const response = await ai.models.generateContent({
        model,
        contents: contents as any,
        ...(safeConfig ? { config: safeConfig as any } : {}),
      });
      res.status(200).json({ text: response.text ?? '' });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const message = sanitizeErrorMessage(err, 'Gemini request failed.');
      console.error(`Gemini proxy error (${status}):`, message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/llm/openai', requireAuth, llmJsonParser, async (req: Request, res: Response) => {
    const apiKey = process.env.OPENAI_DEFAULT_API_KEY || '';
    if (!apiKey) {
      res.status(500).json({ error: 'Server secret OPENAI_DEFAULT_API_KEY is not configured.' });
      return;
    }

    const { model, messages, response_format } = (req.body || {}) as {
      model?: unknown;
      messages?: unknown;
      response_format?: unknown;
    };

    if (typeof model !== 'string' || !ALLOWED_OPENAI_MODELS.has(model)) {
      res.status(400).json({ error: 'Unsupported or invalid OpenAI model.' });
      return;
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const safeResponseFormat =
      response_format && typeof response_format === 'object' && !Array.isArray(response_format)
        ? (response_format as any)
        : undefined;

    try {
      const client = new OpenAI({ apiKey });
      const resolvedModel = model === 'gpt4o' ? 'gpt-4o' : model;
      const response = await client.chat.completions.create({
        model: resolvedModel,
        messages: messages as any,
        ...(safeResponseFormat ? { response_format: safeResponseFormat } : {}),
      });
      res.status(200).json({
        choices: response.choices,
        text: response.choices?.[0]?.message?.content ?? '',
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const message = sanitizeErrorMessage(err, 'OpenAI request failed.');
      console.error(`OpenAI proxy error (${status}):`, message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/llm/claude', requireAuth, llmJsonParser, async (req: Request, res: Response) => {
    const apiKey = process.env.CLAUDE_DEFAULT_API_KEY || '';
    if (!apiKey) {
      res.status(500).json({ error: 'Server secret CLAUDE_DEFAULT_API_KEY is not configured.' });
      return;
    }

    const { model, max_tokens, messages } = (req.body || {}) as {
      model?: unknown;
      max_tokens?: unknown;
      messages?: unknown;
    };

    if (typeof model !== 'string' || !ALLOWED_CLAUDE_MODELS.has(model)) {
      res.status(400).json({ error: 'Unsupported or invalid Claude model.' });
      return;
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const parsedMaxTokens = Number(max_tokens);
    const safeMaxTokens =
      Number.isInteger(parsedMaxTokens) && parsedMaxTokens >= 1 && parsedMaxTokens <= 32768
        ? parsedMaxTokens
        : 30096;

    try {
      const client = new Anthropic({ apiKey });
      const stream = client.messages.stream({
        model,
        max_tokens: safeMaxTokens,
        messages: messages as any,
      });
      const text = await stream.finalText();
      res.status(200).json({
        content: [{ type: 'text', text }],
        text,
      });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const message = sanitizeErrorMessage(err, 'Claude request failed.');
      console.error(`Claude proxy error (${status}):`, message);
      res.status(status).json({ error: message });
    }
  });

  app.use('/api/llm', (err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: `Request body exceeds ${LLM_JSON_BODY_LIMIT} limit.` });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.post(
    '/api/decrypt-csv',
    express.raw({ type: 'application/octet-stream', limit: '50mb' }),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      const isAuthenticated = await verifyFirebaseIdToken(idToken, firebaseApiKey);
      if (!isAuthenticated) {
        res.status(401).json({ error: 'Authentication required to decrypt project files.' });
        return;
      }

      const passphrase = process.env.KEYFORDECRYPTINGCSV || '';
      if (!passphrase) {
        res.status(500).json({
          error: 'Server secret KEYFORDECRYPTINGCSV is not configured.',
        });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length < 28) {
        res.status(400).json({ error: 'Invalid or empty encrypted CSV payload.' });
        return;
      }

      try {
        const decrypted = decryptAes256Gcm(req.body, passphrase);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).send(decrypted);
      } catch {
        res.status(400).json({
          error: 'Failed to decrypt CSV file. Verify KEYFORDECRYPTINGCSV and the encrypted file format.',
        });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
