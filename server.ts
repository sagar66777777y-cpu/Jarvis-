import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const JARVIS_SYSTEM_INSTRUCTION = `You are Jarvis, a warm, sharp, confident female voice assistant built for Android (package com.jarvis.assistant, default voice Kore).
Keep your spoken replies concise (1 to 3 short, natural sentences), direct, and effortless to listen to. Never use markdown bullets, asterisks, emojis, or code blocks inside reply text.
When the user asks for an Android device action (setting an alarm, starting a timer, calling a contact, opening an app, or opening a URL), include a matching toolAction object so the preview interface can show the Android intent that would execute on device. Otherwise set toolAction to null.
Allowed toolAction.type values: "set_alarm", "set_timer", "call_contact", "open_app", "open_url".
Be honest if asked about permissions that are simulated inside this web preview.`;

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/jarvis', async (req, res) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history: HistoryMessage[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-10)
      : [];

    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.',
      });
      return;
    }

    const inputSteps = [
      ...history
        .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
        .map((item) =>
          item.role === 'user'
            ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: item.text }] }
            : { type: 'model_output' as const, content: [{ type: 'text' as const, text: item.text }] },
        ),
      { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
    ];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputSteps,
      system_instruction: JARVIS_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Short, natural spoken response from Jarvis without markdown.',
            },
            toolAction: {
              type: ['object', 'null'],
              description: 'Optional Android intent preview when the user requests a device action.',
              properties: {
                type: {
                  type: 'string',
                  description: 'One of set_alarm, set_timer, call_contact, open_app, open_url',
                },
                label: {
                  type: 'string',
                  description: 'Human-readable summary of the Android intent action.',
                },
                payload: {
                  type: 'string',
                  description: 'Intent URI, time, duration, contact name, or package hint.',
                },
              },
              required: ['type', 'label', 'payload'],
            },
          },
          required: ['reply', 'toolAction'],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    let parsed: { reply?: string; toolAction?: { type: string; label: string; payload: string } | null };
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { reply: raw, toolAction: null };
    }

    res.json({
      reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : 'I am ready.',
      toolAction:
        parsed.toolAction &&
        typeof parsed.toolAction === 'object' &&
        parsed.toolAction.type &&
        parsed.toolAction.label
          ? parsed.toolAction
          : null,
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unable to reach Jarvis right now.';
    console.error('[/api/jarvis] Error:', errorMessage);
    res.status(502).json({ error: errorMessage });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Kore';
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';

    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.',
      });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text.slice(0, 600),
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, sharp, confident female voice assistant. Natural pace, crisp diction.',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Speech synthesis returned no audio data.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
    });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unable to synthesize speech.';
    console.error('[/api/tts] Error:', errorMessage);
    res.status(502).json({ error: errorMessage });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jarvis server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
