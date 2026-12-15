// Free, local AI through Ollama (https://ollama.com): an open model running on your own machine,
// with no key and no cost. Set AI_ENGINE=ollama and OLLAMA_MODEL (e.g. llama3.2) to use it.
const env = require('../config/env');

const systemText = (system) => (Array.isArray(system) ? system.map((block) => block.text).join('\n\n') : system);

async function post(body, signal) {
  const res = await fetch(`${env.ai.ollamaUrl.replace(/\/$/, '')}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: env.ai.ollamaModel, options: { temperature: 0.4 }, ...body }),
    signal: signal ?? AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`Ollama answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

/** One answer as JSON matching `schema` (Ollama's structured outputs). */
async function json({ system, prompt, schema }) {
  const res = await post({
    stream: false,
    format: schema,
    messages: [
      { role: 'system', content: systemText(system) },
      { role: 'user', content: prompt },
    ],
  });
  const body = await res.json();
  const data = JSON.parse(body.message?.content ?? '');
  for (const key of schema.required) if (!(key in data)) throw new Error(`Ollama's answer is missing "${key}"`);
  return data;
}

/** A chat turn, streamed: Ollama sends one JSON object per line. */
async function chat({ system, messages, onText, signal }) {
  const res = await post({ stream: true, messages: [{ role: 'system', content: systemText(system) }, ...messages] }, signal);
  const decoder = new TextDecoder();
  let buffer = '';
  let reply = '';
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      const text = event.message?.content ?? '';
      if (text) {
        reply += text;
        onText(text);
      }
    }
  }
  if (!reply) throw new Error('Ollama sent an empty answer');
  return reply;
}

module.exports = { json, chat };
