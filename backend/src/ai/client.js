// The one place FitForge's AI features get their answers. Everything goes through generateJson
// (one structured answer) or streamChat (a conversation, streamed word by word), and each call
// brings `local`: the built-in coach's answer, worked out from the person's data.
//
// Engines (AI_ENGINE, see config/env.js):
// - free (default): the built-in coach only. No AI model, no key, no cost.
// - ollama: a free, open AI model running on your own machine (https://ollama.com) answers the
//   AI Coach chat; the plan and progress cards stay with the built-in coach, which is instant and
//   exact (a small local model is slow and gets numbers wrong). If Ollama can't be reached, the
//   built-in coach answers the chat too.
// - claude: Claude through the Anthropic API (needs a paid ANTHROPIC_API_KEY). Optional.
const Anthropic = require('@anthropic-ai/sdk');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const ollama = require('./ollama');

let client;
// Reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the environment.
const anthropic = () => (client ??= new Anthropic());

// If Claude declines a request on safety grounds, the API retries it on the model Anthropic
// recommends for that kind of request, inside the same call.
const FALLBACK = { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };

function assertEnabled() {
  if (!env.ai.enabled) throw new ApiError(503, 'AI features are not set up on this server');
}

const textOf = (message) =>
  message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');

/** Turns API failures into messages people can act on, without leaking provider details. */
function toApiError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    logger.error(`AI credentials rejected: ${error.message}`);
    return new ApiError(503, 'AI features are not set up correctly on this server');
  }
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.OverloadedError) {
    return new ApiError(429, 'The AI coach is busy right now. Please try again in a minute.');
  }
  if (error instanceof Anthropic.APIError) {
    logger.error(`AI request failed (${error.status}): ${error.message}`);
    return new ApiError(502, 'The AI coach could not answer just now. Please try again.');
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new ApiError(502, 'The AI coach could not be reached. Please try again.');
  }
  return error;
}

const declined = () =>
  new ApiError(422, "The AI coach can't help with that request. Try asking about your training instead.");

/**
 * Which engine reads meal photos on the server: Claude, or an Ollama vision model when one is set.
 * null means the app reads photos itself, in the browser (the free default).
 */
const photoEngine = () => (env.ai.engine === 'claude' ? 'claude' : env.ai.engine === 'ollama' && env.ai.ollamaVisionModel ? 'ollama' : null);

/** One structured answer about a photo (base64 JPEG). Only called when photoEngine() is set. */
async function readImageJson({ system, prompt, image, schema }) {
  assertEnabled();
  const engine = photoEngine();
  if (!engine) return null;
  if (engine === 'ollama') return ollama.readImage({ system, prompt, image, schema });
  try {
    const message = await anthropic().beta.messages.create({
      ...FALLBACK,
      model: env.ai.model,
      max_tokens: 4000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: prompt }] }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    });
    if (message.stop_reason === 'refusal') throw declined();
    return JSON.parse(textOf(message));
  } catch (error) {
    throw toApiError(error);
  }
}

/** Which engine writes the plan and progress cards: Claude when configured, else the built-in coach. */
const cardEngine = () => (env.ai.engine === 'claude' ? 'claude' : 'free');

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    const onAbort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/** Streams a ready-made answer a few words at a time, so it reads like it's being written. */
async function streamText(text, { onText, signal }) {
  await wait(250, signal);
  const pieces = text.match(/\S+\s*|\s+/g) || [];
  for (let i = 0; i < pieces.length; i += 2) {
    onText(pieces.slice(i, i + 2).join(''));
    await wait(18, signal);
  }
  return text;
}

/**
 * One structured answer matching `schema`. `system` is the stable instructions (cached by
 * Claude); `prompt` the per-request data; `local()` the built-in coach's answer.
 */
async function generateJson({ system, prompt, schema, local, effort = 'medium' }) {
  assertEnabled();
  if (cardEngine() === 'free') return local();
  try {
    const message = await anthropic().beta.messages.create({
      ...FALLBACK,
      model: env.ai.model,
      max_tokens: 16000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort, format: { type: 'json_schema', schema } },
    });
    if (message.stop_reason === 'refusal') throw declined();
    if (message.stop_reason === 'max_tokens') throw new ApiError(502, 'The AI answer was cut short. Please try again.');
    return JSON.parse(textOf(message));
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * A conversation turn, streamed: `onText` gets each piece of the reply as it arrives. Resolves to
 * the full reply text. `signal` stops the request when the person leaves. `local()` returns the
 * built-in coach's reply text.
 */
async function streamChat({ system, messages, onText, signal, local, effort = 'low' }) {
  assertEnabled();
  if (env.ai.engine === 'free') return streamText(await local(), { onText, signal });
  if (env.ai.engine === 'ollama') {
    let started = false;
    try {
      return await ollama.chat({
        system,
        messages,
        signal,
        onText: (text) => {
          started = true;
          onText(text);
        },
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (started) throw new ApiError(502, 'The local AI stopped mid-answer. Please try again.');
      logger.warn(`Local AI (Ollama) unavailable, using the built-in coach: ${error.message}`);
      return streamText(await local(), { onText, signal });
    }
  }
  try {
    const stream = anthropic().beta.messages.stream(
      {
        ...FALLBACK,
        model: env.ai.model,
        max_tokens: 16000,
        system,
        messages,
        output_config: { effort },
      },
      { signal }
    );
    stream.on('text', (text) => onText(text));
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw declined();
    return textOf(message);
  } catch (error) {
    throw toApiError(error);
  }
}

module.exports = { generateJson, readImageJson, streamChat, assertEnabled, cardEngine, photoEngine };
