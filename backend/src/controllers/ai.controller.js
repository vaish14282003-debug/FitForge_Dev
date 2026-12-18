const env = require('../config/env');
const logger = require('../config/logger');
const { ROLES } = require('../config/roles');
const WorkoutPlan = require('../models/WorkoutPlan');
const Exercise = require('../models/Exercise');
const AiInsight = require('../models/AiInsight');
const AiConversation = require('../models/AiConversation');
const ApiError = require('../utils/ApiError');
const { findClient } = require('../utils/scope');
const { scopeFor, POPULATE } = require('./plan.controller');
const { visibleTo } = require('./exercise.controller');
const ai = require('../ai/client');
const { profileText, planText, trainingText } = require('../ai/context');
const prompts = require('../ai/prompts');
const coach = require('../ai/coach');

// Messages of a conversation sent back to an AI model each turn (the newest ones).
const HISTORY_LIMIT = 30;

const isMember = (user) => user.role === ROLES.MEMBER;
const saved = (insight) => (insight ? { data: insight.data, generatedAt: insight.updatedAt } : null);
// Saved answers are only reused by the engine that wrote them (the built-in coach's answers are
// never shown as an AI model's, and the reverse). Older answers have no engine: Claude wrote them,
// unless they were demo-mode samples.
const sameEngine = () =>
  ai.cardEngine() === 'claude' ? { engine: { $in: ['claude', null] }, demo: { $ne: true } } : { engine: 'free' };

/**
 * Whether the AI features are on here, and which engine answers the plan and progress cards
 * (`engine`) and the AI Coach chat (`chatEngine`). The app hides the features when off.
 */
function status(_req, res) {
  res.json({ enabled: env.ai.enabled, engine: ai.cardEngine(), chatEngine: env.ai.engine, photoEngine: ai.photoEngine() });
}

/** The gym's exercise library, for swaps and suggestions. */
const libraryFor = (user) =>
  Exercise.find(visibleTo(user)).select('name muscleGroup equipment primaryMuscles').sort({ muscleGroup: 1, name: 1 }).lean();

// ---- Plan explainer ----

async function findPlan(req) {
  const plan = await WorkoutPlan.findOne({ _id: req.valid.params.id, ...scopeFor(req.user) }).populate(POPULATE[0]);
  if (!plan) throw ApiError.notFound('Plan not found');
  return plan;
}

const planKey = (req, plan) => ({ kind: 'plan', subject: plan._id, viewer: isMember(req.user) ? req.user._id : null });

/** The saved explanation, if there is one for the plan as it is now. */
async function getPlanExplanation(req, res) {
  const plan = await findPlan(req);
  const insight = await AiInsight.findOne({ ...planKey(req, plan), version: plan.updatedAt.toISOString(), ...sameEngine() });
  res.json({ explanation: saved(insight) });
}

async function explainPlan(req, res) {
  const plan = await findPlan(req);
  if (!plan.days.some((d) => d.exercises.length)) throw ApiError.badRequest('This plan has no exercises to explain yet');
  const reader = isMember(req.user)
    ? `The reader follows this plan.\n${profileText(req.user)}`
    : 'The reader is a trainer or gym owner reviewing this plan; no personal goal applies.';
  const data = await ai.generateJson({
    system: prompts.PLAN_SYSTEM,
    prompt: `${reader}\n\n${planText(plan)}`,
    schema: prompts.PLAN_SCHEMA,
    local: async () => coach.explainPlan({ plan, user: isMember(req.user) ? req.user : null, library: await libraryFor(req.user) }),
  });
  const insight = await AiInsight.findOneAndUpdate(
    planKey(req, plan),
    { gym: req.user.gym, version: plan.updatedAt.toISOString(), data, engine: ai.cardEngine(), demo: false },
    { upsert: true, returnDocument: 'after' }
  );
  res.json({ explanation: saved(insight) });
}

// ---- Training progress intelligence ----

// Members read their own; trainers their clients; owners anyone in the gym.
async function resolveMember(req) {
  const requested = req.valid.query?.member || req.valid.body?.member;
  if (isMember(req.user)) return req.user;
  if (!requested) throw ApiError.badRequest('Pick a member');
  return findClient(req.user, requested);
}

async function getProgressInsights(req, res) {
  const member = await resolveMember(req);
  const insight = await AiInsight.findOne({ kind: 'progress', subject: member._id, viewer: null, ...sameEngine() });
  res.json({ insights: saved(insight) });
}

async function analyseProgress(req, res) {
  const member = await resolveMember(req);
  const training = await trainingText(member);
  if (training.sessionCount === 0) {
    throw ApiError.badRequest('Log a few workouts first, then the AI coach can read your progress');
  }
  const data = await ai.generateJson({
    system: prompts.PROGRESS_SYSTEM,
    prompt: `${profileText(member)}\n\n${training.text}`,
    schema: prompts.PROGRESS_SCHEMA,
    local: async () => coach.progressInsights({ stats: training.stats, user: member, library: await libraryFor(member) }),
  });
  const insight = await AiInsight.findOneAndUpdate(
    { kind: 'progress', subject: member._id, viewer: null },
    { gym: member.gym, version: '', data, engine: ai.cardEngine(), demo: false },
    { upsert: true, returnDocument: 'after' }
  );
  res.json({ insights: saved(insight) });
}

// ---- Meal reader ----

const clip = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const between = (n, min, max) => Number.isFinite(n) && n > min && n <= max;

/** Keeps a model's reading within what a real meal could be, whatever it answered. */
function tidyReading({ foods = [] }) {
  return {
    foods: foods
      .map((f) => ({
        ...f,
        name: clip(f.name, 60),
        quantity: between(f.quantity, 0, 5000) ? f.quantity : null,
        ingredients: f.ingredients
          .map((i) => ({ name: clip(i.name, 60), grams: i.grams }))
          .filter((i) => i.name && between(i.grams, 0, 1000))
          .slice(0, 8),
      }))
      .filter((f) => f.name)
      .slice(0, 15),
  };
}

/**
 * What a typed meal contains, when Claude is the engine. `reading` is null with the free engines:
 * the app then uses its own built-in reader, which needs no server. It does the same when Claude
 * can't answer (`unavailable`), so a problem there never stops someone logging a meal.
 */
async function readMeal(req, res) {
  ai.assertEnabled();
  let reading;
  try {
    reading = await ai.generateJson({
      system: prompts.MEAL_SYSTEM,
      prompt: `The meal: ${JSON.stringify(req.valid.body.text)}`,
      schema: prompts.MEAL_SCHEMA,
      effort: 'low',
      local: () => null,
    });
  } catch (error) {
    logger.warn(`Meal reader unavailable: ${error.message}`);
    return res.json({ reading: null, unavailable: true });
  }
  res.json({ reading: reading && tidyReading(reading) });
}

/**
 * Reads a meal photo into foods (names and counts only, never nutrition). Only with an engine that
 * can see images (photoEngine); otherwise, and on any failure, `reading` is null and the app reads
 * the photo itself in the browser. The photo is not stored.
 */
async function readMealPhoto(req, res) {
  ai.assertEnabled();
  if (!ai.photoEngine()) return res.json({ reading: null, unavailable: true });
  let reading;
  try {
    reading = await ai.readImageJson({
      system: prompts.MEAL_PHOTO_SYSTEM,
      prompt: 'The meal photo is attached. List the foods you can see.',
      image: req.valid.body.image,
      schema: prompts.MEAL_SCHEMA,
    });
  } catch (error) {
    logger.warn(`Meal photo reader unavailable: ${error.message}`);
    return res.json({ reading: null, unavailable: true });
  }
  res.json({ reading: reading && tidyReading(reading) });
}

// ---- AI fitness assistant ----

async function listConversations(req, res) {
  const conversations = await AiConversation.find({ user: req.user._id })
    .sort({ updatedAt: -1 })
    .select('title updatedAt createdAt messages')
    .limit(100);
  res.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      messageCount: c.messages.length,
      preview: c.messages.at(-1)?.content.slice(0, 120) ?? '',
      updatedAt: c.updatedAt,
    })),
  });
}

async function findConversation(req, id) {
  const conversation = await AiConversation.findOne({ _id: id, user: req.user._id });
  if (!conversation) throw ApiError.notFound('Conversation not found');
  return conversation;
}

async function getConversation(req, res) {
  res.json({ conversation: await findConversation(req, req.valid.params.id) });
}

async function deleteConversation(req, res) {
  const { deletedCount } = await AiConversation.deleteOne({ _id: req.valid.params.id, user: req.user._id });
  if (!deletedCount) throw ApiError.notFound('Conversation not found');
  res.status(204).end();
}

/** What the assistant knows about this person and their gym: text for an AI model, plus the numbers. */
async function assistantContext(user) {
  const [training, exercises] = await Promise.all([trainingText(user, { weeks: 12 }), libraryFor(user)]);
  const library = {};
  for (const e of exercises) (library[e.muscleGroup] ??= []).push(`${e.name} (${e.equipment.toLowerCase()})`);
  const libraryText = Object.entries(library)
    .map(([group, names]) => `${group}: ${names.join(', ')}`)
    .join('\n');
  const about = `About ${user.name.split(' ')[0]}:\n${profileText(user)}\n\nTheir training:\n${training.text}`;
  return {
    text: `${about}\n\nExercises in their gym's library:\n${libraryText}`,
    shortText: about,
    stats: training.stats,
    library: exercises,
  };
}

/**
 * One chat turn, streamed as server-sent events: {type:"start", conversationId}, then
 * {type:"text", text} pieces, then {type:"done"} or {type:"error", message}.
 */
async function chat(req, res) {
  const { message, conversationId } = req.valid.body;
  ai.assertEnabled();
  const conversation = conversationId
    ? await findConversation(req, conversationId)
    : new AiConversation({ user: req.user._id, title: message.replace(/\s+/g, ' ').trim().slice(0, 80) });
  const context = await assistantContext(req.user);

  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Tell proxies (nginx-style) not to hold the stream back.
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  const abort = new AbortController();
  // A comment line every 10 s while the answer is being prepared: a local AI model can take a
  // minute before its first word, and proxies (Next.js in development, Render, Vercel) drop
  // connections that stay silent for 30 s. The app ignores these lines.
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 10_000);
  res.on('close', () => {
    clearInterval(heartbeat);
    abort.abort();
  });

  conversation.messages.push({ role: 'user', content: message });
  send({ type: 'start', conversationId: conversation.id });
  try {
    const history = conversation.messages.slice(-HISTORY_LIMIT).map(({ role, content }) => ({ role, content }));
    // A history cut can start on an assistant turn; Claude needs the first message to be the user's.
    while (history[0]?.role === 'assistant') history.shift();
    const reply = await ai.streamChat({
      // The instructions are identical for everyone and cached; the person's data follows. A small
      // local model gets the short version (no exercise library), so it starts answering sooner.
      system: [
        { type: 'text', text: prompts.CHAT_SYSTEM, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: env.ai.engine === 'ollama' ? context.shortText : context.text },
      ],
      messages: history,
      onText: (text) => send({ type: 'text', text }),
      signal: abort.signal,
      local: () => coach.reply({ message, user: req.user, stats: context.stats, library: context.library }),
    });
    conversation.messages.push({ role: 'assistant', content: reply || '…' });
    await conversation.save();
    send({ type: 'done', conversationId: conversation.id });
  } catch (error) {
    clearInterval(heartbeat);
    if (abort.signal.aborted) {
      // They left mid-answer: keep their question so the conversation isn't lost.
      await conversation.save().catch(() => {});
      return;
    }
    if (!(error instanceof ApiError)) logger.error(`AI chat failed: ${error.stack || error}`);
    await conversation.save().catch(() => {});
    send({ type: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' });
  }
  clearInterval(heartbeat);
  res.end();
}

module.exports = {
  status,
  getPlanExplanation,
  explainPlan,
  getProgressInsights,
  analyseProgress,
  readMeal,
  readMealPhoto,
  listConversations,
  getConversation,
  deleteConversation,
  chat,
};
