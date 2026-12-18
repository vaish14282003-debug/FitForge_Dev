// Free, local AI through Ollama (https://ollama.com): an open model running on your own machine,
// with no key and no cost, for the AI Coach chat. Set AI_ENGINE=ollama (and OLLAMA_MODEL, default
// llama3.2) to use it.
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

/** One structured answer about an image, from OLLAMA_VISION_MODEL. `image` is base64 JPEG. */
async function readImage({ system, prompt, image, schema, signal }) {
  const res = await post(
    {
      model: env.ai.ollamaVisionModel,
      stream: false,
      format: schema,
      options: { temperature: 0 },
      messages: [
        { role: 'system', content: systemText(system) },
        { role: 'user', content: prompt, images: [image] },
      ],
    },
    signal ?? AbortSignal.timeout(90_000)
  );
  const body = await res.json();
  return JSON.parse(body.message?.content || '{}');
}

module.exports = { chat, readImage };
