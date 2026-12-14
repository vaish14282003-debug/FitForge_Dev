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

// Messages of a conversation sent back to Claude each turn (the newest ones).
const HISTORY_LIMIT = 30;

const isMember = (user) => user.role === ROLES.MEMBER;
const saved = (insight) => (insight ? { data: insight.data, generatedAt: insight.updatedAt } : null);
// Demo-mode samples and real answers never stand in for each other.
const sameMode = () => (env.ai.demo ? { demo: true } : { demo: { $ne: true } });

/** Whether the AI features are switched on here; the app hides them when they aren't. */
function status(_req, res) {
  res.json({ enabled: env.ai.enabled, demo: Boolean(env.ai.demo) });
}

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
  const insight = await AiInsight.findOne({ ...planKey(req, plan), version: plan.updatedAt.toISOString(), ...sameMode() });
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
  });
  const insight = await AiInsight.findOneAndUpdate(
    planKey(req, plan),
    { gym: req.user.gym, version: plan.updatedAt.toISOString(), data, demo: Boolean(env.ai.demo) },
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
  const insight = await AiInsight.findOne({ kind: 'progress', subject: member._id, viewer: null, ...sameMode() });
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
  });
  const insight = await AiInsight.findOneAndUpdate(
    { kind: 'progress', subject: member._id, viewer: null },
    { gym: member.gym, version: '', data, demo: Boolean(env.ai.demo) },
    { upsert: true, returnDocument: 'after' }
  );
  res.json({ insights: saved(insight) });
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

/** What the assistant knows about this person and their gym, for its system prompt. */
async function assistantContext(user) {
  const [training, exercises] = await Promise.all([
    trainingText(user, { weeks: 8 }),
    Exercise.find(visibleTo(user)).select('name muscleGroup equipment').sort({ muscleGroup: 1, name: 1 }).lean(),
  ]);
  const library = {};
  for (const e of exercises) (library[e.muscleGroup] ??= []).push(`${e.name} (${e.equipment.toLowerCase()})`);
  const libraryText = Object.entries(library)
    .map(([group, names]) => `${group}: ${names.join(', ')}`)
    .join('\n');
  return `About ${user.name.split(' ')[0]}:\n${profileText(user)}\n\nTheir training:\n${training.text}\n\nExercises in their gym's library:\n${libraryText}`;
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
  res.on('close', () => abort.abort());

  conversation.messages.push({ role: 'user', content: message });
  send({ type: 'start', conversationId: conversation.id });
  try {
    const history = conversation.messages.slice(-HISTORY_LIMIT).map(({ role, content }) => ({ role, content }));
    // A history cut can start on an assistant turn; Claude needs the first message to be the user's.
    while (history[0]?.role === 'assistant') history.shift();
    const reply = await ai.streamChat({
      // The instructions are identical for everyone and cached; the person's data follows.
      system: [
        { type: 'text', text: prompts.CHAT_SYSTEM, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: context },
      ],
      messages: history,
      onText: (text) => send({ type: 'text', text }),
      signal: abort.signal,
    });
    conversation.messages.push({ role: 'assistant', content: reply || '…' });
    await conversation.save();
    send({ type: 'done', conversationId: conversation.id });
  } catch (error) {
    if (abort.signal.aborted) {
      // They left mid-answer: keep their question so the conversation isn't lost.
      await conversation.save().catch(() => {});
      return;
    }
    if (!(error instanceof ApiError)) logger.error(`AI chat failed: ${error.stack || error}`);
    await conversation.save().catch(() => {});
    send({ type: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' });
  }
  res.end();
}

module.exports = {
  status,
  getPlanExplanation,
  explainPlan,
  getProgressInsights,
  analyseProgress,
  listConversations,
  getConversation,
  deleteConversation,
  chat,
};
