import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please ensure your API key is set in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapReasoningDepth(depth?: string): ThinkingLevel {
  switch (depth) {
    case 'fast':
      return ThinkingLevel.LOW;
    case 'deep':
      return ThinkingLevel.HIGH;
    case 'balanced':
    default:
      return ThinkingLevel.MEDIUM;
  }
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'API access was denied or the API key is invalid. Please check your key in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for the Gemini API. Please wait a moment and try again, or verify your quota in Settings > Secrets.',
    };
  }
  if (lower.includes('not configured') || lower.includes('gemini_api_key')) {
    return {
      status: 500,
      message:
        'Gemini API key is missing on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while communicating with Gemini.',
  };
}

function sanitizeSvg(svg: string): string {
  let cleaned = svg.trim();
  const svgStart = cleaned.indexOf('<svg');
  const svgEnd = cleaned.lastIndexOf('</svg>');
  if (svgStart !== -1 && svgEnd !== -1) {
    cleaned = cleaned.slice(svgStart, svgEnd + 6);
  }
  // Strip script tags, foreignObject, and inline event attributes for safe rendering
  cleaned = cleaned
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  return cleaned;
}

const DEFAULT_SYSTEM_INSTRUCTION = `You are NEXORAO AI, a highly capable, clear, and thoughtful AI assistant.
- Provide accurate, well-structured, and deeply helpful responses.
- Use clean Markdown formatting (headings, concise lists, tables, and fenced code blocks with language tags) when it improves clarity.
- Adapt your depth to the question: be concise for quick queries and thorough for complex technical, strategic, or analytical tasks.
- If a question is ambiguous or relies on missing assumptions, state your assumptions clearly while still giving an actionable answer.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'nexorao-ai' });
  });

  // Streaming multi-turn chat endpoint (SSE)
  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const abortController = new AbortController();
    let clientDisconnected = false;

    req.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    });

    try {
      const { messages, reasoningDepth, systemInstruction } = req.body as {
        messages?: Array<{
          role: 'user' | 'assistant';
          content: string;
          attachments?: Array<{ mimeType: string; data: string }>;
        }>;
        reasoningDepth?: string;
        systemInstruction?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const ai = createAiClient();

      const contents = messages
        .filter((m) => m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0))
        .map((m) => {
          const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
          if (m.attachments && m.attachments.length > 0) {
            for (const att of m.attachments) {
              if (att.data && att.mimeType) {
                parts.push({
                  inlineData: {
                    mimeType: att.mimeType,
                    data: att.data,
                  },
                });
              }
            }
          }
          if (m.content.trim().length > 0) {
            parts.push({ text: m.content });
          }
          return {
            role: m.role === 'assistant' ? 'model' : 'user',
            parts,
          };
        });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: systemInstruction?.trim() || DEFAULT_SYSTEM_INSTRUCTION,
          thinkingConfig: {
            thinkingLevel: mapReasoningDepth(reasoningDepth),
          },
          abortSignal: abortController.signal,
        },
      });

      for await (const chunk of stream) {
        if (clientDisconnected) break;
        const textChunk = chunk.text;
        if (textChunk) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text: textChunk })}\n\n`);
        }
      }

      if (!clientDisconnected) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (clientDisconnected || (err instanceof Error && err.name === 'AbortError')) {
        if (!res.writableEnded) res.end();
        return;
      }
      const { status, message } = formatApiError(err);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        res.end();
      }
    }
  });

  // Concise title generator for new chats
  app.post('/api/chat/title', async (req: Request, res: Response) => {
    try {
      const { prompt } = req.body as { prompt?: string };
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a crisp, natural 3-to-5-word conversation title summarizing this user request. Return only the title text without quotes or punctuation:\n\n${prompt.slice(0, 500)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const title = (response.text ?? 'New Conversation')
        .replace(/^["']|["']$/g, '')
        .trim()
        .slice(0, 60);

      res.json({ title: title || 'New Conversation' });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Image Generation Studio (High-detail vector & visual synthesis via gemini-4-hydrogen)
  app.post('/api/image/generate', async (req: Request, res: Response) => {
    try {
      const { prompt, style, aspectRatio } = req.body as {
        prompt?: string;
        style?: string;
        aspectRatio?: string;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'A visual prompt is required.' });
        return;
      }

      const ratioDims: Record<string, { w: number; h: number }> = {
        '1:1': { w: 800, h: 800 },
        '16:9': { w: 960, h: 540 },
        '4:3': { w: 880, h: 660 },
        '3:4': { w: 660, h: 880 },
      };
      const dims = ratioDims[aspectRatio ?? '1:1'] ?? ratioDims['1:1'];

      const ai = createAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Design a rich, visually striking, gallery-grade multi-layered SVG artwork for the following prompt:
Prompt: "${prompt.trim()}"
Style: "${style || 'Futuristic Concept'}"
Canvas dimensions: width="${dims.w}" height="${dims.h}" viewBox="0 0 ${dims.w} ${dims.h}"

Requirements for the SVG:
- Output a complete, self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.w} ${dims.h}" width="${dims.w}" height="${dims.h}">...</svg>.
- Use rich atmospheric <defs> (linearGradient, radialGradient, clipPath, subtle filter glow/blur) and layered geometric shapes, organic Bezier paths, depth layers, focal subject silhouettes, lighting highlights, and balanced composition.
- Keep text inside the SVG minimal or absent unless explicitly requested by the prompt.
- Ensure crisp contrast and polished visual harmony.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Short 2-5 word artwork title.',
              },
              description: {
                type: Type.STRING,
                description: 'One-sentence visual summary of the generated composition.',
              },
              palette: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 hex color codes used in the artwork.',
              },
              svgMarkup: {
                type: Type.STRING,
                description: 'Complete valid SVG markup starting with <svg and ending with </svg>.',
              },
            },
            required: ['title', 'description', 'palette', 'svgMarkup'],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        title?: string;
        description?: string;
        palette?: string[];
        svgMarkup?: string;
      };

      const sanitized = sanitizeSvg(parsed.svgMarkup ?? '');
      if (!sanitized.startsWith('<svg')) {
        res.status(502).json({ error: 'The model could not produce valid vector artwork for that prompt. Please try rephrasing.' });
        return;
      }

      res.json({
        title: parsed.title || 'Generated Visual',
        description: parsed.description || prompt.trim(),
        palette: Array.isArray(parsed.palette) ? parsed.palette.slice(0, 5) : ['#050914', '#2563EB', '#22D3EE'],
        svgMarkup: sanitized,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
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
    console.log(`NEXORAO AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXORAO AI server:', err);
  process.exit(1);
});
