import { config } from '../config.js';

/**
 * @param {{ role: string, content: string }[]} messages
 * @param {{ maxTokens?: number, temperature?: number, json?: boolean }} opts
 */
export async function chatCompletion(messages, opts = {}) {
  const key = config.openaiApiKey.trim();
  if (!key) throw new Error('OPENAI_API_KEY is not configured');

  const url = `${config.openaiApiBase}/chat/completions`;
  const { maxTokens = 500, temperature = 0.4, json = false } = opts;

  const body = {
    model: config.openaiModel,
    messages,
    max_tokens: maxTokens,
    temperature,
  };

  if (json) body.response_format = { type: 'json_object' };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    signal: AbortSignal.timeout(14_000),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`OpenAI HTTP ${res.status}: ${t.slice(0, 400)}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('OpenAI returned empty content');
  return text;
}
