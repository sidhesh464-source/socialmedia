const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function requestStructuredCompletion({
  system,
  user,
  schemaName,
  schema,
  model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
  fetchImpl = fetch,
}) {
  const apiKey = (process.env.OPENROUTER_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!apiKey || apiKey.includes('your-openrouter-api-key')) {
    const error = new Error('OpenRouter is not configured. Add a valid OPENROUTER_API_KEY to Render Environment Variables.');
    error.status = 503;
    throw error;
  }

  const response = await fetchImpl(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.APP_URL || 'https://social-media-comments-analyse.web.app',
      'X-Title': 'Social Media AI Multi-Agent Analyzer',
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: 5000,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      provider: { require_parameters: true },
      response_format: {
        type: 'json_schema',
        json_schema: { name: schemaName, strict: true, schema },
      },
    }),
    signal: AbortSignal.timeout(Number(process.env.OPENROUTER_TIMEOUT_MS || 90000)),
  });

  const payload = await response.json().catch(() => ({}));
  const providerError = payload.error || payload.choices?.[0]?.error;
  if (!response.ok || providerError) {
    const rawMsg = providerError?.message || payload.error?.message || `OpenRouter request failed (${response.status}).`;
    const message =
      response.status === 401 || rawMsg.toLowerCase().includes('user not found')
        ? 'OpenRouter API key is invalid or expired ("User not found."). Create a new key at https://openrouter.ai/keys and update OPENROUTER_API_KEY in Render.'
        : rawMsg;
    const error = new Error(message);
    error.status = response.status || 502;
    throw error;
  }

  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    const error = new Error('OpenRouter returned an empty classification response.');
    error.status = 502;
    throw error;
  }

  try {
    return JSON.parse(content);
  } catch {
    const error = new Error('OpenRouter returned invalid JSON. Please retry the analysis.');
    error.status = 502;
    throw error;
  }
}
