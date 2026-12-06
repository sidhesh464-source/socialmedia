import { classifySentiment } from '../engine/sentimentClassifier.js';

// Tamil Unicode sentiment terms (checked before English/Tanglish fallback)
const TAMIL_POSITIVE_TERMS = [
  'நல்ல', 'சூப்பர்', 'அருமை', 'மகிழ்ச்சி', 'சந்தோஷம்', 'அழகு', 'சிறப்பு', 'நன்று', 'பிடித்திருக்கிறது',
];
const TAMIL_NEGATIVE_TERMS = [
  'மோசம்', 'கேவலம்', 'வேஸ்ட்', 'பிடிக்கல', 'நல்லா இல்ல', 'தப்பு', 'கஷ்டம்', 'குப்பை',
];

/**
 * Optional server-side OpenRouter LLM call (credentials kept strictly on Node.js server).
 * Used when OPENROUTER_API_KEY is configured in backend/.env.
 */
export async function callOpenRouterSentimentBatch(items) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || !items.length) return null;

  const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001';
  const prompt = `Classify each social media comment into exactly one of: Positive, Negative, Neutral, Uncertain.
Handle English, Tamil, Tanglish (Romanized Tamil), negation, emojis, and sarcasm.
Return ONLY valid JSON array: [{"rowId":"...","sentiment":"Positive|Negative|Neutral|Uncertain","confidence":0.0-1.0,"reason":"short reason"}].
Comments:
${JSON.stringify(items.map((it) => ({ rowId: it.rowId, language: it.language, text: it.originalComment })))}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.CORS_ORIGIN || 'https://social-media-comments-analyse.web.app',
        'X-Title': 'Social Media Sentiment Multi-Agent Platform',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function classifySingleWithMultilingualNlp(record) {
  const raw = String(record.originalComment || record.content || '');
  const base = classifySentiment(raw);

  // Enhance with Tamil Unicode terms if present
  let tamilPos = 0;
  let tamilNeg = 0;
  for (const term of TAMIL_POSITIVE_TERMS) {
    if (raw.includes(term)) tamilPos += 1.6;
  }
  for (const term of TAMIL_NEGATIVE_TERMS) {
    if (raw.includes(term)) tamilNeg += 1.6;
  }

  let sentiment = base.sentiment;
  let confidence = base.confidence;
  let score = base.score;

  if (tamilPos > 0 || tamilNeg > 0) {
    score = Number((base.score + tamilPos - tamilNeg).toFixed(2));
    if (tamilPos > tamilNeg && base.sentiment !== 'Negative') {
      sentiment = 'Positive';
      confidence = Math.max(base.confidence, 0.85);
    } else if (tamilNeg > tamilPos) {
      sentiment = 'Negative';
      confidence = Math.max(base.confidence, 0.86);
    } else if (tamilPos > 0 && tamilNeg > 0) {
      sentiment = 'Uncertain';
      confidence = 0.5;
    }
  }

  return {
    ...record,
    sentiment,
    confidence,
    score,
    isMixed: base.isMixed,
    sarcasmDetected: base.sarcasmDetected,
    matchedPositive: base.matchedPositive,
    matchedNegative: base.matchedNegative,
    negatedMatches: base.negatedMatches,
    modelUsed: 'Multilingual NLP Model (EN + Tamil + Tanglish + Negation + Sarcasm)',
  };
}

/**
 * AGENT 4: Sentiment Analysis Agent
 */
export async function runSentimentAgent(languageRecords, { useOpenRouter = false } = {}) {
  const startTime = performance.now();
  let predictions = languageRecords.map((rec) => classifySingleWithMultilingualNlp(rec));

  // If OpenRouter API key is configured on the server and requested, enrich via LLM
  let openRouterUsed = false;
  if (useOpenRouter && process.env.OPENROUTER_API_KEY) {
    const chunkSize = 25;
    for (let i = 0; i < predictions.length; i += chunkSize) {
      const chunk = predictions.slice(i, i + chunkSize);
      const llmResults = await callOpenRouterSentimentBatch(chunk);
      if (llmResults) {
        openRouterUsed = true;
        const byId = new Map(llmResults.map((r) => [String(r.rowId), r]));
        predictions = predictions.map((p) => {
          const llm = byId.get(String(p.rowId));
          if (llm && ['Positive', 'Negative', 'Neutral', 'Uncertain'].includes(llm.sentiment)) {
            return {
              ...p,
              sentiment: llm.sentiment,
              confidence: typeof llm.confidence === 'number' ? Number(llm.confidence.toFixed(2)) : p.confidence,
              llmReason: llm.reason || '',
              modelUsed: `OpenRouter (${process.env.OPENROUTER_MODEL || 'gemini-2.0-flash'})`,
            };
          }
          return p;
        });
      }
    }
  }

  return {
    agent: 'Agent 4: Sentiment Analysis Agent',
    status: 'Completed',
    openRouterUsed,
    predictionCount: predictions.length,
    predictions,
    durationMs: Math.max(1, Math.round(performance.now() - startTime)),
  };
}
