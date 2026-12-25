import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface WordClue {
  definitionEn: string;
  definitionTh: string;
  partOfSpeech: string;
  phonetic: string;
  exampleEn: string;
  exampleTh: string;
}

const clueCache = new Map<string, WordClue>();

const CLUE_SCHEMA = {
  type: 'object',
  properties: {
    definitionEn: {
      type: 'string',
      description:
        'A clear, natural English definition explaining the meaning of the word WITHOUT using the target word itself or its direct inflections.',
    },
    definitionTh: {
      type: 'string',
      description:
        'A clear Thai explanation of the meaning (คำอธิบายความหมาย ไม่ใช่คำแปลตรงตัวสั้นๆ). Must NOT simply copy the short Thai translation and must NOT include the English target word.',
    },
    partOfSpeech: {
      type: 'string',
      description: 'Short grammatical category such as noun, verb, adjective, adverb, preposition, or pronoun.',
    },
    phonetic: {
      type: 'string',
      description: 'IPA pronunciation guide wrapped in slashes, e.g. /ˈæn.sər/.',
    },
    exampleEn: {
      type: 'string',
      description: 'A natural, everyday English example sentence using the target word.',
    },
    exampleTh: {
      type: 'string',
      description: 'Natural Thai translation of the English example sentence.',
    },
  },
  required: ['definitionEn', 'definitionTh', 'partOfSpeech', 'phonetic', 'exampleEn', 'exampleTh'],
};

function maskExactWord(text: string, targetWord: string): string {
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`\\b${escaped}\\b`, 'gi');
  return text.replace(pattern, '____');
}

app.post('/api/word-clue', async (req, res) => {
  const rawWord = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
  const rawThai = typeof req.body?.thai === 'string' ? req.body.thai.trim() : '';

  if (!rawWord || rawWord.length > 40) {
    res.status(400).json({ error: 'Invalid word parameter.' });
    return;
  }

  const cacheKey = rawWord.toLowerCase();
  const cached = clueCache.get(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        'You are a bilingual English-Thai lexicographer creating clues for a fill-in-the-blank vocabulary game.',
        'STRICT RULES:',
        '1. definitionEn: Write one concise, unambiguous English sentence explaining the meaning. NEVER include the target word (or exact root form) inside definitionEn.',
        '2. definitionTh: Write one clear Thai sentence describing the concept/meaning (คำอธิบายความหมายในเชิงบริบท ไม่ใช่การยกคำแปลตรงตัวสั้นๆ มาแปะ และห้ามใส่คำศัพท์ภาษาอังกฤษเป้าหมายลงไป).',
        '3. If the word has a Thai reference hint provided, align your definition to that exact intended meaning.',
        '4. exampleEn & exampleTh: Provide one short, helpful everyday sentence using the word naturally, plus its Thai translation.',
      ].join('\n'),
      input: `Target word: "${rawWord}"\nOfficial Thai meaning reference (do not copy verbatim into definitionTh; explain it descriptively instead): "${rawThai}"`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CLUE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Model returned an empty response.');
    }

    const parsed = JSON.parse(rawText) as Partial<WordClue>;
    if (!parsed.definitionEn || !parsed.definitionTh) {
      throw new Error('Incomplete definition received from model.');
    }

    const clue: WordClue = {
      definitionEn: maskExactWord(String(parsed.definitionEn).trim(), rawWord),
      definitionTh: String(parsed.definitionTh).trim(),
      partOfSpeech: String(parsed.partOfSpeech || 'word').trim(),
      phonetic: String(parsed.phonetic || '').trim(),
      exampleEn: String(parsed.exampleEn || '').trim(),
      exampleTh: String(parsed.exampleTh || '').trim(),
    };

    clueCache.set(cacheKey, clue);
    res.json(clue);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate word clue.';
    console.error('[/api/word-clue] Error:', message);
    res.status(502).json({
      error: message.includes('API_KEY')
        ? 'API key issue. Please check your key in Settings > Secrets.'
        : 'Could not load the bilingual definition right now. Please try again.',
    });
  }
});

async function startServer() {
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Gemini Word Challenge server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
