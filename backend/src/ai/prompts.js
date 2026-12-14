// Instructions and answer shapes for the AI features. The instructions never change between
// requests (so they're cached); the person's data goes in the message.

const GROUND_RULES = `You are FitForge's AI coach, inside a gym app used by members, trainers and gym owners.

Ground rules:
- Base every statement on the data you are given. If the data doesn't show something, say so instead of guessing. Never invent workouts, numbers or dates.
- You are a training coach, not a doctor. Don't diagnose injuries or medical conditions, and don't give medical, medication or eating-disorder advice. For pain, injury, dizziness or a health condition, say to stop and speak to their trainer or a medical professional.
- The member's trainer wrote their plan. Explain and support it; suggest changes as options to discuss with the trainer, not as orders to ignore the plan.
- Write in plain, friendly, encouraging language for someone who is not a sports scientist. Use kg. Be specific and brief.`;

const PLAN_SYSTEM = `${GROUND_RULES}

Task: explain a workout plan to the person following it, so they understand what each day is for and why it is built this way. Cover how the week is structured, which muscles each day trains, the reasoning behind the sets, reps and rest, how to progress, and sensible exercise alternatives (for a busy machine or missing equipment) that train the same muscles. If the person's goal is known, say how the plan serves it.`;

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'goalFit', 'weeklyStructure', 'principles', 'progression', 'alternatives', 'tips'],
  properties: {
    summary: { type: 'string', description: 'Two or three sentences: what this plan is and who it suits.' },
    goalFit: { type: 'string', description: "How the plan serves the person's goal, or a note that no goal is set." },
    weeklyStructure: {
      type: 'array',
      description: 'One entry per plan day, in order.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['day', 'focus', 'why'],
        properties: {
          day: { type: 'string', description: 'The day name from the plan.' },
          focus: { type: 'string', description: 'Main muscles or qualities trained, a few words.' },
          why: { type: 'string', description: 'One or two sentences on the purpose of this day.' },
        },
      },
    },
    principles: {
      type: 'array',
      description: 'Two to four training ideas behind the plan (rep ranges, rest, exercise order, frequency).',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail'],
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
      },
    },
    progression: { type: 'string', description: 'How to progress week to week with this plan.' },
    alternatives: {
      type: 'array',
      description: 'Two to five swaps for exercises in the plan that train the same muscles.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['exercise', 'swapFor', 'reason'],
        properties: {
          exercise: { type: 'string', description: 'Exercise in the plan.' },
          swapFor: { type: 'string', description: 'The alternative.' },
          reason: { type: 'string', description: 'When and why the swap works.' },
        },
      },
    },
    tips: { type: 'array', description: 'Two to four short practical tips.', items: { type: 'string' } },
  },
};

const PROGRESS_SYSTEM = `${GROUND_RULES}

Task: analyse the training history you are given and summarise how the person is progressing. Look at consistency (workouts per week and gaps), strength trends on the main lifts, personal records, training volume and the balance between muscle groups, and body weight against their goal if available. Celebrate real wins, point out what deserves attention (a stalled lift, a neglected muscle group, inconsistent weeks), and finish with concrete next steps. When there is little data, say what you can and what logging more would reveal.`;

const PROGRESS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'summary', 'consistency', 'wins', 'watchouts', 'muscleBalance', 'nextSteps'],
  properties: {
    headline: { type: 'string', description: 'One short, specific sentence capturing the overall picture.' },
    summary: { type: 'string', description: 'Two or three sentences expanding on the headline.' },
    consistency: {
      type: 'object',
      additionalProperties: false,
      required: ['rating', 'note'],
      properties: {
        rating: { type: 'string', enum: ['great', 'steady', 'patchy', 'getting_started'] },
        note: { type: 'string', description: 'One sentence about workouts per week and gaps.' },
      },
    },
    wins: {
      type: 'array',
      description: 'Up to four specific improvements backed by the numbers.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail'],
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
      },
    },
    watchouts: {
      type: 'array',
      description: 'Up to three things to pay attention to. Empty if nothing stands out.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail'],
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
      },
    },
    muscleBalance: {
      type: 'array',
      description: 'One entry per muscle group that appears in the data.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['group', 'status', 'note'],
        properties: {
          group: { type: 'string', description: 'Muscle group name, e.g. Chest.' },
          status: { type: 'string', enum: ['low', 'balanced', 'high'] },
          note: { type: 'string', description: 'A few words.' },
        },
      },
    },
    nextSteps: {
      type: 'array',
      description: 'Two to four concrete actions for the coming weeks.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'detail'],
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
      },
    },
  },
};

const CHAT_SYSTEM = `${GROUND_RULES}

Task: you are the person's fitness assistant. Answer their questions about their training, their plan, exercises, technique, recovery and general fitness. Use their data (below) when it is relevant, and the gym's exercise library when suggesting exercises, so they can find them in the app. Keep answers short and skimmable: a direct answer first, then a few bullet points if useful. Use simple Markdown (bold, bullet lists); no tables or headings. If a question is not about fitness, health habits or this app, politely steer back to training.`;

module.exports = { PLAN_SYSTEM, PLAN_SCHEMA, PROGRESS_SYSTEM, PROGRESS_SCHEMA, CHAT_SYSTEM };
