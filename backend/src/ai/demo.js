// Sample answers for AI demo mode (AI_DEMO=true, local only): the AI screens work without an API
// key or credits. Every answer says it is a demo, so nobody mistakes it for real coaching.

const NOTE = 'Demo mode: this is a sample answer, not real AI.';
const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    });
  });

/** The plan's own day names ("Day 1: Push"), so the sample at least matches the plan's shape. */
const planDays = (prompt) => [...prompt.matchAll(/^Day \d+: (.+)$/gm)].map((m) => m[1]);

function planExplanation(prompt) {
  const days = planDays(prompt);
  return {
    summary: `${NOTE} With a real API key, the AI coach explains this plan from its actual exercises, sets and reps.`,
    goalFit: 'In demo mode the coach does not read your goal. With AI switched on, this says how the plan serves it.',
    weeklyStructure: (days.length ? days : ['Day 1', 'Day 2']).map((day) => ({
      day,
      focus: 'Sample focus',
      why: 'The real answer explains what this day trains and why it sits here in the week.',
    })),
    principles: [
      { title: 'Big lifts first', detail: 'Sample: the heaviest compound movements come first, while you are freshest.' },
      { title: 'Moderate rep ranges', detail: 'Sample: 6–12 reps build strength and muscle together.' },
    ],
    progression: 'Sample: when every set reaches the top of the rep range, add a small amount of weight next time.',
    alternatives: [{ exercise: 'Barbell Bench Press', swapFor: 'Dumbbell Bench Press', reason: 'Sample swap for when the rack is busy.' }],
    tips: ['Sample tip: log every set so the app can spot personal records.', 'Sample tip: warm up with two lighter sets.'],
  };
}

function progressInsights() {
  return {
    headline: 'Demo mode: sample progress insights',
    summary: `${NOTE} With a real API key, the coach reads your last 12 weeks of workouts and writes these from your numbers.`,
    consistency: { rating: 'steady', note: 'Sample: about three workouts a week.' },
    wins: [{ title: 'Sample win', detail: 'A real answer names a lift that improved, with the numbers.' }],
    watchouts: [{ title: 'Sample watch-out', detail: 'A real answer points out a stalled lift or a neglected muscle group.' }],
    muscleBalance: [
      { group: 'Chest', status: 'high', note: 'sample' },
      { group: 'Back', status: 'balanced', note: 'sample' },
      { group: 'Legs', status: 'low', note: 'sample' },
    ],
    nextSteps: [{ title: 'Sample next step', detail: 'A real answer suggests what to focus on in the coming weeks.' }],
  };
}

const CHAT = `**${NOTE}**

With a real API key, the AI coach answers this from **your own workouts**, your plan and your gym's exercise library. For example:

- How your **bench press** has moved over the last weeks
- What to **focus on** this week
- **Swaps** for an exercise when the equipment is busy

Add \`ANTHROPIC_API_KEY\` to \`backend/.env\` (and remove \`AI_DEMO\`) to switch on the real coach.`;

/** Stands in for generateJson: picks the sample that matches the requested answer shape. */
async function demoJson({ prompt, schema }) {
  await wait(1200);
  return schema.required.includes('weeklyStructure') ? planExplanation(prompt) : progressInsights();
}

/** Stands in for streamChat: streams the sample answer word by word, like the real one. */
async function demoChat({ onText, signal }) {
  await wait(500, signal);
  for (const word of CHAT.split(/(?<=\s)/)) {
    onText(word);
    await wait(35, signal);
  }
  return CHAT;
}

module.exports = { demoJson, demoChat, NOTE };
