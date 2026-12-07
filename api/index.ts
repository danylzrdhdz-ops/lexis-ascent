import 'dotenv/config';
import express from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();

app.use(express.json({ limit: '15mb' }));

// ---------------------------------------------------------------------------
// Password protection: when APP_PASSWORD is set (e.g. on Vercel), every /api
// request must send it in the "x-app-password" header. Unset = open (local use).
// ---------------------------------------------------------------------------
function passwordMatches(given: string, expected: string): boolean {
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

app.use('/api', async (req, res, next) => {
  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    // Never leave the deployed app (and the Gemini key) open by accident.
    if (process.env.VERCEL) {
      return res.status(503).json({ error: 'Falta configurar APP_PASSWORD en Vercel (Settings > Environment Variables).' });
    }
    return next();
  }
  const given = req.header('x-app-password') ?? '';
  if (given && passwordMatches(given, expected)) return next();
  await new Promise((r) => setTimeout(r, 500)); // slow down guessing
  return res.status(401).json({ error: 'Contraseña incorrecta.' });
});

app.get('/api/auth/check', (_req, res) => {
  res.json({ ok: true, protected: Boolean(process.env.APP_PASSWORD) });
});

// When a model is overloaded (503) or out of quota (429), try the next one in its chain.
const MODEL_FALLBACKS: Record<string, string[]> = {
  'gemini-4-hydrogen': ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'],
  'gemini-3.5-transcribe': ['gemini-2.5-flash'],
};
const FALLBACK_PASSES = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(msg);
}

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const original = client.models.generateContent.bind(client.models);
  client.models.generateContent = async (params) => {
    const chain = [params.model, ...(MODEL_FALLBACKS[params.model] ?? [])];
    let lastErr: unknown;
    for (let pass = 0; pass < FALLBACK_PASSES; pass++) {
      if (pass > 0) await sleep(4000);
      for (const model of chain) {
        try {
          return await original({ ...params, model });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // A fallback model that this key can't use (404) is skipped, not fatal.
          const skippable = isRetryableModelError(err) || (model !== params.model && /NOT_FOUND|\b404\b/.test(msg));
          if (!skippable) throw err;
          // Prefer reporting overload over a fallback's 404.
          if (isRetryableModelError(err) || !lastErr) lastErr = err;
          console.warn(`[gemini] ${model} unavailable, trying next model…`);
        }
      }
    }
    throw lastErr;
  };
  return client;
}

function getTtsClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error calling Gemini API.';
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('not configured')) {
    return { status: 400, message: 'Gemini API key is missing or invalid. Please check Settings > Secrets.' };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return { status: 429, message: 'Llegaste al límite de uso de Gemini. Espera un momento y vuelve a intentar.' };
  }
  if (message.includes('UNAVAILABLE') || message.includes('503') || message.includes('high demand')) {
    return { status: 503, message: 'Los modelos de IA están saturados en este momento. Intenta de nuevo en unos minutos.' };
  }
  return { status: 500, message };
}

function levelNote(level: unknown): string {
  if (typeof level !== 'string' || !level) return '';
  return `
IMPORTANT — learner level: ${level} (CEFR). Calibrate vocabulary, sentence length and grammar difficulty to a ${level} learner working towards the next level, while keeping the same JSON structure.
`;
}

// ---------------------------------------------------------------------------
// 1. MODULE 1: GRAMMAR & USE OF ENGLISH
// ---------------------------------------------------------------------------

app.post('/api/grammar/grade-transformation', async (req, res) => {
  try {
    const { b1Sentence, keyword, targetPrefix, targetSuffix, userInput, modelAnswer } = req.body;
    if (!userInput || typeof userInput !== 'string') {
      return res.status(400).json({ error: 'Please provide an answer to grade.' });
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are a strict Cambridge C1 Advanced (CAE) Paper 1 Part 4 Key Word Transformation examiner.
Evaluate the candidate's answer.

Original B1 sentence: "${b1Sentence}"
Required KEYWORD (must NOT be altered in form): "${keyword}"
Target prefix: "${targetPrefix}"
Candidate input (the missing middle phrase OR full sentence if they typed it): "${userInput}"
Target suffix: "${targetSuffix}"
Reference C1 answer: "${modelAnswer}"

Rules:
- Score 2 if the meaning is fully preserved, the keyword is used unchanged, and grammar/collocation are C1-accurate (typically 3-6 words in the gap, though accept valid C1 equivalents).
- Score 1 if the core structure or half the transformation is right, with a minor preposition/article/tense slip.
- Score 0 if the keyword is changed/omitted, meaning is altered, or grammar breaks down.
- Produce token-by-token diffTokens comparing the candidate's complete reconstructed sentence against the ideal complete sentence so the UI can highlight differences.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCorrect: { type: Type.BOOLEAN },
            score: { type: Type.INTEGER, description: '0, 1, or 2' },
            userFullSentence: { type: Type.STRING },
            idealSentence: { type: Type.STRING },
            diffTokens: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'match | missing | extra | replaced' },
                },
                required: ['text', 'status'],
              },
            },
            explanation: { type: Type.STRING },
            grammarRule: { type: Type.STRING },
            xpEarned: { type: Type.INTEGER },
          },
          required: [
            'isCorrect',
            'score',
            'userFullSentence',
            'idealSentence',
            'diffTokens',
            'explanation',
            'grammarRule',
            'xpEarned',
          ],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/grammar/generate', async (req, res) => {
  try {
    const { topic = 'Modern Work & Society', previousTopics = [], level } = req.body ?? {};
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a brand-new set of Cambridge C1 Advanced (CAE) Use of English interactive exercises focusing on moving a learner from B1 to C1.
Topic theme: ${topic}. Avoid repeating these themes: ${JSON.stringify(previousTopics)}.${levelNote(level)}

Include:
1. "transformations": 3 Key Word Transformations (inversion, cleft sentences, mixed conditionals, participle clauses, or advanced modals/phrasal verbs). Each has b1Sentence, keyword (ALL CAPS, unchanged in answer), targetPrefix, targetSuffix, modelAnswer (ONLY the words that fill the gap between targetPrefix and targetSuffix), acceptableAnswers (array), hint, grammarRule.
2. "openCloze": 1 short C1 passage (~110 words) with 6 single-word blanks marked {{1}}, {{2}}, {{3}}, {{4}}, {{5}}, {{6}} testing prepositions, discourse linkers, auxiliaries, and phrasal particles. Provide blanks array with index 1..6, answer, acceptableAnswers, hint, explanation, category.
3. "upgrades": 2 Sentence Upgrade Builder items. Each has contextLabel, templateSentence containing {{u1}} and {{u2}} markers where basic B1 phrases sit, and targets array with id ('u1', 'u2'), b1Phrase, and 3 options (one isBestC1: true, two weaker/register-mismatched distractors) with register and nuance notes.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transformations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  b1Sentence: { type: Type.STRING },
                  keyword: { type: Type.STRING },
                  targetPrefix: { type: Type.STRING },
                  targetSuffix: { type: Type.STRING },
                  modelAnswer: { type: Type.STRING },
                  acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  hint: { type: Type.STRING },
                  grammarRule: { type: Type.STRING },
                },
                required: [
                  'id',
                  'b1Sentence',
                  'keyword',
                  'targetPrefix',
                  'targetSuffix',
                  'modelAnswer',
                  'acceptableAnswers',
                  'hint',
                  'grammarRule',
                ],
              },
            },
            openCloze: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                topic: { type: Type.STRING },
                textWithPlaceholders: { type: Type.STRING },
                blanks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      index: { type: Type.INTEGER },
                      answer: { type: Type.STRING },
                      acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                      hint: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                      category: { type: Type.STRING },
                    },
                    required: ['id', 'index', 'answer', 'acceptableAnswers', 'hint', 'explanation', 'category'],
                  },
                },
              },
              required: ['id', 'title', 'topic', 'textWithPlaceholders', 'blanks'],
            },
            upgrades: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  contextLabel: { type: Type.STRING },
                  templateSentence: { type: Type.STRING },
                  targets: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        b1Phrase: { type: Type.STRING },
                        options: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              phrase: { type: Type.STRING },
                              register: { type: Type.STRING },
                              nuance: { type: Type.STRING },
                              isBestC1: { type: Type.BOOLEAN },
                            },
                            required: ['phrase', 'register', 'nuance', 'isBestC1'],
                          },
                        },
                      },
                      required: ['id', 'b1Phrase', 'options'],
                    },
                  },
                },
                required: ['id', 'contextLabel', 'templateSentence', 'targets'],
              },
            },
          },
          required: ['transformations', 'openCloze', 'upgrades'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 2. MODULE 2: LISTENING & SHADOWING LAB
// ---------------------------------------------------------------------------

app.post('/api/listening/generate', async (req, res) => {
  try {
    const { topic = 'Technology & Ethics', format = 'dialogue', level } = req.body ?? {};
    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a realistic C1-level Cambridge CAE Listening & Shadowing lab on the topic: "${topic}".${levelNote(level)}
Format: ${format === 'monologue' ? 'a single expert radio commentary monologue (1 speaker)' : 'a natural two-speaker BBC/podcast dialogue (2 speakers: Clara and Julian)'}.
Length: 6 to 8 natural, idiomatic C1 turns (~160-200 words total) rich in C1 hedging, concession, and collocations.

Also provide:
- "dictationExcerptWithPlaceholders": A 50-75 word exact excerpt from the transcript where 4 C1 phrases/collocations (2-3 words each) are replaced with {{1}}, {{2}}, {{3}}, {{4}}.
- "dictationBlanks": The 4 missing C1 expressions matching {{1}}..{{4}}, with acceptableAnswers and a short hint.
- "questions": 3 Cambridge-style Comprehension & Inference multiple-choice questions testing speaker attitude, implied meaning, or tone (4 options each, 0-based correctIndex, explanation).
- "shadowingPhrases": 3 standout C1 phrases directly from the transcript with a stressGuide (CAPS for stressed syllables) and meaningNote.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            topic: { type: Type.STRING },
            format: { type: Type.STRING, description: 'dialogue | monologue' },
            speakers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  role: { type: Type.STRING },
                },
                required: ['name', 'role'],
              },
            },
            transcriptLines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ['speaker', 'text'],
              },
            },
            dictationExcerptWithPlaceholders: { type: Type.STRING },
            dictationBlanks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  index: { type: Type.INTEGER },
                  answer: { type: Type.STRING },
                  acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  hint: { type: Type.STRING },
                },
                required: ['id', 'index', 'answer', 'acceptableAnswers', 'hint'],
              },
            },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
              },
            },
            shadowingPhrases: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phrase: { type: Type.STRING },
                  stressGuide: { type: Type.STRING },
                  meaningNote: { type: Type.STRING },
                },
                required: ['id', 'phrase', 'stressGuide', 'meaningNote'],
              },
            },
          },
          required: [
            'id',
            'title',
            'topic',
            'format',
            'speakers',
            'transcriptLines',
            'dictationExcerptWithPlaceholders',
            'dictationBlanks',
            'questions',
            'shadowingPhrases',
          ],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/listening/tts', async (req, res) => {
  try {
    const { transcriptLines, format = 'dialogue', singleText } = req.body ?? {};
    const ttsAi = getTtsClient();

    if (singleText && typeof singleText === 'string') {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: singleText,
                speechMetadata: {
                  style: 'Clear, articulate British Cambridge examiner voice',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(500).json({ error: 'Audio synthesis returned empty data.' });
      }
      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    }

    if (!Array.isArray(transcriptLines) || transcriptLines.length === 0) {
      return res.status(400).json({ error: 'Transcript lines are required for TTS.' });
    }

    if (format === 'dialogue') {
      const uniqueSpeakers: string[] = [];
      for (const line of transcriptLines) {
        if (!uniqueSpeakers.includes(line.speaker)) {
          uniqueSpeakers.push(line.speaker);
        }
      }
      const speakerA = uniqueSpeakers[0] || 'Speaker A';
      const speakerB = uniqueSpeakers[1] || 'Speaker B';

      if (uniqueSpeakers.length >= 2) {
        const parts = transcriptLines.map((line: { speaker: string; text: string }) => ({
          text: `${line.speaker}: ${line.text}`,
          speechMetadata: {
            speaker: line.speaker,
            style:
              line.speaker === speakerA
                ? 'Articulate, measured British radio host'
                : 'Thoughtful, engaging cultural commentator',
          },
        }));

        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: speakerA,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                  },
                  {
                    speaker: speakerB,
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                  },
                ],
              },
            },
          },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          return res.status(500).json({ error: 'Audio synthesis returned empty data.' });
        }
        return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
      }
    }

    // Fallback or monologue
    const combinedText = transcriptLines.map((l: { text: string }) => l.text).join(' ');
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: combinedText,
              speechMetadata: {
                style: 'Clear, authoritative academic podcast commentator',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(500).json({ error: 'Audio synthesis returned empty data.' });
    }
    return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/listening/evaluate-shadowing', async (req, res) => {
  try {
    const { targetPhrase, audioBase64, mimeType = 'audio/webm', browserTranscript } = req.body ?? {};
    if (!targetPhrase) {
      return res.status(400).json({ error: 'Target phrase is required.' });
    }

    const ai = getAiClient();
    let spokenTranscript = typeof browserTranscript === 'string' ? browserTranscript.trim() : '';

    if (audioBase64 && typeof audioBase64 === 'string') {
      const cleanMime = mimeType.split(';')[0] || 'audio/webm';
      const transcribeResp = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the English speech verbatim. Return only the spoken words.',
            },
          ],
        },
      });
      const transcribed = (transcribeResp.text ?? '').trim();
      if (transcribed) {
        spokenTranscript = transcribed;
      }
    }

    if (!spokenTranscript) {
      return res.status(400).json({
        error: 'No speech was detected in the recording. Please speak clearly into your microphone and try again.',
      });
    }

    const evalResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are a Cambridge C1 pronunciation and fluency coach.
Target C1 phrase: "${targetPhrase}"
Learner's transcribed speech: "${spokenTranscript}"

Evaluate how closely and fluently the learner reproduced the target phrase. Give an accuracyScore (0-100), a concise fluencyFeedback sentence, 2-3 specific pronunciationTips (e.g. linked sounds, weak forms, word stress, intonation), and xpEarned (10-30).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: { type: Type.STRING },
            accuracyScore: { type: Type.INTEGER },
            fluencyFeedback: { type: Type.STRING },
            pronunciationTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            xpEarned: { type: Type.INTEGER },
          },
          required: ['transcript', 'accuracyScore', 'fluencyFeedback', 'pronunciationTips', 'xpEarned'],
        },
      },
    });

    const data = JSON.parse((evalResp.text ?? '{}').trim());
    data.transcript = data.transcript || spokenTranscript;
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 3. MODULE 3: READING & VOCABULARY IN CONTEXT
// ---------------------------------------------------------------------------

app.post('/api/reading/generate', async (req, res) => {
  try {
    const { domain = 'Urban Architecture & Sustainability', level } = req.body ?? {};
    const ai = getAiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a Cambridge C1 Advanced Reading & Vocabulary in Context module on the topic: "${domain}".${levelNote(level)}

Provide:
1. "articleParagraphs": 3 well-crafted C1 paragraphs (~250 words total) containing 6 distinct C1 vocabulary words/expressions verbatim as they appear in the prose.
2. "words": The 6 highlighted C1 words. Each object must have "word" (exact substring appearing in articleParagraphs), "lemma", "pos", "ipa", "definition", "collocations" (3 items), "exampleSentence", and a quick "miniQuizQuestion", "miniQuizOptions" (3 choices), "miniQuizCorrectIndex" (0-2).
3. "clozeIntroText": Short 1-line instruction.
4. "clozePassage": A cohesive 90-word C1 follow-up paragraph with 4 blanks marked {{1}}, {{2}}, {{3}}, {{4}}.
5. "clozeItems": 4 Cambridge Part 1 Multiple-Choice Cloze items (index 1..4, 4 lexical options each, correctIndex 0-3, explanation).
6. "orderingTitle": Title for the discourse cohesion exercise.
7. "orderingBlocks": 4 C1 paragraph/sentence blocks that form a logical argument (id, label 'Paragraph A'..'Paragraph D' or 'Segment 1'..'4' - keep label neutral like 'Block 1' so it doesn't give away order, text, correctPosition 0..3, discourseCue explaining the cohesion link).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            domain: { type: Type.STRING },
            articleParagraphs: { type: Type.ARRAY, items: { type: Type.STRING } },
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  lemma: { type: Type.STRING },
                  pos: { type: Type.STRING },
                  ipa: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
                  exampleSentence: { type: Type.STRING },
                  miniQuizQuestion: { type: Type.STRING },
                  miniQuizOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  miniQuizCorrectIndex: { type: Type.INTEGER },
                },
                required: [
                  'word',
                  'lemma',
                  'pos',
                  'ipa',
                  'definition',
                  'collocations',
                  'exampleSentence',
                  'miniQuizQuestion',
                  'miniQuizOptions',
                  'miniQuizCorrectIndex',
                ],
              },
            },
            clozeIntroText: { type: Type.STRING },
            clozePassage: { type: Type.STRING },
            clozeItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  index: { type: Type.INTEGER },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['id', 'index', 'options', 'correctIndex', 'explanation'],
              },
            },
            orderingTitle: { type: Type.STRING },
            orderingBlocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  text: { type: Type.STRING },
                  correctPosition: { type: Type.INTEGER },
                  discourseCue: { type: Type.STRING },
                },
                required: ['id', 'label', 'text', 'correctPosition', 'discourseCue'],
              },
            },
          },
          required: [
            'id',
            'title',
            'domain',
            'articleParagraphs',
            'words',
            'clozeIntroText',
            'clozePassage',
            'clozeItems',
            'orderingTitle',
            'orderingBlocks',
          ],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 4. MODULE 4: GUIDED WRITING & LIVE DIFF EDITOR
// ---------------------------------------------------------------------------

app.post('/api/writing/evaluate', async (req, res) => {
  try {
    const { text, promptTitle, taskType, targetExpressions = [] } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length < 20) {
      return res.status(400).json({ error: 'Please write at least a couple of sentences before submitting for analysis.' });
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are a Cambridge C1 Advanced Writing examiner. Evaluate this candidate submission and find exact B1/B2 phrases that can be upgraded to crisp C1 phrasing.

Task Type: ${taskType}
Prompt Title: ${promptTitle}
Target Expressions Checklist: ${JSON.stringify(targetExpressions)}

Candidate Text:
"""
${text}
"""

Instructions:
1. Estimate CEFR Band ("B1", "B1+", "B2", "B2+", or "C1") and Cambridge Scale Score (140 to 210, where 180-199 is C1).
2. Score the 4 Cambridge criteria (1 to 5 each): content, communicativeAchievement, organisation, language.
3. Identify 2 to 6 exact substrings in the candidate's text ("b1Segment") that are overly basic, repetitive, informal, or grammatically clunky (or if the writing is already strong C1, identify 2 subtle register refinements). CRITICAL: "b1Segment" MUST be an exact character-for-character substring present in the Candidate Text above so the UI can highlight and replace it!
4. For each upgrade, provide "c1Replacement", "category" (e.g. "Lexical Precision", "Formal Register", "Syntactic Complexity"), and "rationale".
5. Award xpEarned (20-60).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cefrBand: { type: Type.STRING, description: 'B1 | B1+ | B2 | B2+ | C1' },
            cambridgeScore: { type: Type.INTEGER },
            overallSummary: { type: Type.STRING },
            criteria: {
              type: Type.OBJECT,
              properties: {
                content: { type: Type.INTEGER },
                communicativeAchievement: { type: Type.INTEGER },
                organisation: { type: Type.INTEGER },
                language: { type: Type.INTEGER },
              },
              required: ['content', 'communicativeAchievement', 'organisation', 'language'],
            },
            upgrades: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  b1Segment: { type: Type.STRING },
                  c1Replacement: { type: Type.STRING },
                  category: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['id', 'b1Segment', 'c1Replacement', 'category', 'rationale'],
              },
            },
            xpEarned: { type: Type.INTEGER },
          },
          required: ['cefrBand', 'cambridgeScore', 'overallSummary', 'criteria', 'upgrades', 'xpEarned'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/writing/generate-prompt', async (req, res) => {
  try {
    const { taskType = 'Formal Proposal' } = req.body ?? {};
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a fresh Cambridge C1 Advanced Writing prompt for task type: "${taskType}".
Include 4 target C1 expressions/structures that fit this prompt naturally. Each target expression must have "id", "expression" (display label), "matchPatterns" (2-3 lowercase substrings that detect if the user typed it), and "usageNote".`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            taskType: { type: Type.STRING },
            title: { type: Type.STRING },
            scenario: { type: Type.STRING },
            wordTargetMin: { type: Type.INTEGER },
            wordTargetMax: { type: Type.INTEGER },
            targetExpressions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  expression: { type: Type.STRING },
                  matchPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
                  usageNote: { type: Type.STRING },
                },
                required: ['id', 'expression', 'matchPatterns', 'usageNote'],
              },
            },
          },
          required: ['id', 'taskType', 'title', 'scenario', 'wordTargetMin', 'wordTargetMax', 'targetExpressions'],
        },
      },
    });
    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 5. MODULE 5: SPEAKING ROLEPLAY ARENA
// ---------------------------------------------------------------------------

app.post('/api/speaking/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body ?? {};
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio data is required.' });
    }
    const ai = getAiClient();
    const cleanMime = mimeType.split(';')[0] || 'audio/webm';
    const resp = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType: cleanMime, data: audioBase64 } },
          { text: 'Transcribe the English speech accurately without adding commentary.' },
        ],
      },
    });
    return res.json({ transcript: (resp.text ?? '').trim() });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/speaking/turn', async (req, res) => {
  try {
    const { scenario, history = [], candidateMessage } = req.body ?? {};
    if (!candidateMessage || typeof candidateMessage !== 'string') {
      return res.status(400).json({ error: 'Candidate response text is required.' });
    }

    const ai = getAiClient();
    const conversationText = history
      .map((t: { speaker: string; text: string }) => `${t.speaker === 'examiner' ? 'Examiner' : 'Candidate'}: ${t.text}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are an official Cambridge C1 Advanced Speaking Examiner conducting "${scenario?.title ?? 'C1 Discussion'}".
Your role: ${scenario?.examinerRole ?? 'Cambridge CAE Examiner'}.
Conversation so far:
${conversationText}
Candidate's latest turn: "${candidateMessage}"

Instructions:
1. Respond in character as a supportive yet rigorous Cambridge examiner (2-3 concise sentences): briefly acknowledge a point the candidate made, challenge or probe deeper with a C1 follow-up question.
2. Check which of the scenario's phrase bank items the candidate used appropriately in their latest turn (return matching IDs in "matchedPhraseIds").
3. Generate 3 fresh, contextually relevant C1 suggested phrases ("nextPhraseBank") for the candidate's NEXT turn (connectors, hedging, or idioms), each with id, phrase, functionLabel, and matchPatterns (lowercase substrings to detect usage).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examinerReply: { type: Type.STRING },
            matchedPhraseIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextPhraseBank: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phrase: { type: Type.STRING },
                  functionLabel: { type: Type.STRING },
                  matchPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['id', 'phrase', 'functionLabel', 'matchPatterns'],
              },
            },
          },
          required: ['examinerReply', 'matchedPhraseIds', 'nextPhraseBank'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/speaking/summarize', async (req, res) => {
  try {
    const { scenarioTitle, turns = [] } = req.body ?? {};
    const candidateTurns = turns.filter((t: { speaker: string }) => t.speaker === 'candidate');
    if (candidateTurns.length === 0) {
      return res.status(400).json({ error: 'Speak or type at least one turn before ending the session.' });
    }

    const ai = getAiClient();
    const transcript = turns
      .map((t: { speaker: string; text: string }) => `${t.speaker === 'examiner' ? 'Examiner' : 'Candidate'}: ${t.text}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this Cambridge C1 Speaking Roleplay session ("${scenarioTitle}") and convert the candidate's actual linguistic slips or B1 phrasing into interactive Key Word Transformation exercises for Module 1.

Transcript:
${transcript}

Instructions:
1. Assign cefrBand ("B1" | "B1+" | "B2" | "B2+" | "C1") and cambridgeScore (140-210).
2. Provide concise feedback for fluencyNote, lexicalNote, and grammarNote.
3. Extract 2 to 3 "detectedMistakes" directly from the candidate's turns (if the candidate spoke near-perfect C1, select 2 B1/B2-level phrases they used that could be elevated to C1).
4. Convert each detected mistake into a valid Cambridge Key Word Transformation ("generatedTransformations") so the user can drill it inside Module 1! Each transformation must have: id, b1Sentence (the candidate's original phrasing cleaned into a prompt sentence), keyword (ALL CAPS), targetPrefix, targetSuffix, modelAnswer (the middle gap words), acceptableAnswers, hint, grammarRule.
5. Award xpEarned (30-75).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cefrBand: { type: Type.STRING },
            cambridgeScore: { type: Type.INTEGER },
            fluencyNote: { type: Type.STRING },
            lexicalNote: { type: Type.STRING },
            grammarNote: { type: Type.STRING },
            detectedMistakes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  originalSlip: { type: Type.STRING },
                  c1Correction: { type: Type.STRING },
                  rule: { type: Type.STRING },
                },
                required: ['originalSlip', 'c1Correction', 'rule'],
              },
            },
            generatedTransformations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  b1Sentence: { type: Type.STRING },
                  keyword: { type: Type.STRING },
                  targetPrefix: { type: Type.STRING },
                  targetSuffix: { type: Type.STRING },
                  modelAnswer: { type: Type.STRING },
                  acceptableAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  hint: { type: Type.STRING },
                  grammarRule: { type: Type.STRING },
                },
                required: [
                  'id',
                  'b1Sentence',
                  'keyword',
                  'targetPrefix',
                  'targetSuffix',
                  'modelAnswer',
                  'acceptableAnswers',
                  'hint',
                  'grammarRule',
                ],
              },
            },
            xpEarned: { type: Type.INTEGER },
          },
          required: [
            'cefrBand',
            'cambridgeScore',
            'fluencyNote',
            'lexicalNote',
            'grammarNote',
            'detectedMistakes',
            'generatedTransformations',
            'xpEarned',
          ],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 6. LIVE CLASSES WITH AN AI TEACHER (1:1 conversation classes, 24/7)
// ---------------------------------------------------------------------------

type ClassHistoryTurn = { speaker: string; text: string };

function formatClassHistory(history: ClassHistoryTurn[]): string {
  return history
    .slice(-16)
    .map((t) => `${t.speaker === 'teacher' ? 'Teacher' : 'Student'}: ${t.text}`)
    .join('\n');
}

const correctionSchema = {
  type: Type.OBJECT,
  properties: {
    original: { type: Type.STRING },
    corrected: { type: Type.STRING },
    explanationEs: { type: Type.STRING },
  },
  required: ['original', 'corrected', 'explanationEs'],
};

app.post('/api/class/turn', async (req, res) => {
  try {
    const { level = 'B1', topic = 'General conversation', teacherName = 'Emma', studentName = 'the student', history = [], message } =
      req.body ?? {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Escribe o graba un mensaje antes de enviarlo.' });
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are ${teacherName}, a warm, energetic native English teacher running a live 1:1 conversation class for a Spanish-speaking adult learner named ${studentName}.
Class topic: "${topic}". Student level (CEFR): ${level}.

Conversation so far:
${formatClassHistory(history)}
Student's latest message: "${message}"

Instructions:
1. "teacherReply": reply in English only, in 2-3 short sentences, adapted to ${level} (simpler vocabulary for B1, richer and more nuanced for B2+/C1). React naturally to what the student said, then ask ONE open follow-up question to keep them talking about the topic. Never lecture.
2. "correction": if the student's latest message contains a clear grammar, vocabulary or word-order mistake, return the single most useful correction: "original" (the exact wrong fragment), "corrected" (the natural version), "explanationEs" (one short sentence in Spanish explaining why). If the message is correct, return null.
3. "suggestedReplies": 2 short example answers in English (at ${level}) the student could use if they get stuck.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            teacherReply: { type: Type.STRING },
            correction: { ...correctionSchema, nullable: true },
            suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['teacherReply', 'suggestedReplies'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/class/feedback', async (req, res) => {
  try {
    const { level = 'B1', topic = 'General conversation', history = [] } = req.body ?? {};
    const studentTurns = (history as ClassHistoryTurn[]).filter((t) => t.speaker === 'student');
    if (studentTurns.length === 0) {
      return res.status(400).json({ error: 'Participa al menos una vez antes de terminar la clase.' });
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are an English teacher writing the end-of-class report for a Spanish-speaking learner (level ${level}) after a conversation class about "${topic}".

Transcript:
${formatClassHistory(history)}

Write the report for the student. All explanations must be in Spanish; English examples stay in English.
- "score": overall performance from 1 to 10 relative to the ${level} level.
- "summaryEs": 2 encouraging sentences summarising how the class went.
- "strengthsEs": 2-3 concrete strengths.
- "improvementsEs": 2-3 concrete, actionable things to improve.
- "newVocabulary": 3-5 useful English words or expressions related to the topic that the student did not use but should learn, each with "word", "meaningEs" and an English "example" sentence.
- "mistakes": up to 4 real mistakes from the student's turns, each with "original", "corrected", "explanationEs". Empty array if none.
- "xpEarned": 20-60 depending on participation and quality.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            summaryEs: { type: Type.STRING },
            strengthsEs: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementsEs: { type: Type.ARRAY, items: { type: Type.STRING } },
            newVocabulary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  meaningEs: { type: Type.STRING },
                  example: { type: Type.STRING },
                },
                required: ['word', 'meaningEs', 'example'],
              },
            },
            mistakes: { type: Type.ARRAY, items: correctionSchema },
            xpEarned: { type: Type.INTEGER },
          },
          required: ['score', 'summaryEs', 'strengthsEs', 'improvementsEs', 'newVocabulary', 'mistakes', 'xpEarned'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '{}').trim());
    return res.json(data);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

export default app;
