// The one place FitForge talks to Claude. Everything AI goes through generateJson (one structured
// answer) or streamChat (a conversation, streamed word by word).
const Anthropic = require('@anthropic-ai/sdk');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const demo = require('./demo');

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
 * One structured answer: Claude must reply with JSON matching `schema`, which is parsed and
 * returned. `system` is the stable instructions (cached); `prompt` the per-request data.
 */
async function generateJson({ system, prompt, schema, effort = 'medium' }) {
  assertEnabled();
  if (env.ai.demo) return demo.demoJson({ prompt, schema });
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
 * the full reply text. `signal` stops the request when the person leaves.
 */
async function streamChat({ system, messages, onText, signal, effort = 'low' }) {
  assertEnabled();
  if (env.ai.demo) return demo.demoChat({ onText, signal });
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

module.exports = { generateJson, streamChat, assertEnabled };
