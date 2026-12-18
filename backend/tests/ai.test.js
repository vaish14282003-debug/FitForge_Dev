const env = require('../src/config/env');
const ai = require('../src/ai/client');
const Exercise = require('../src/models/Exercise');
const AiConversation = require('../src/models/AiConversation');
const { loadExerciseLibrary } = require('../src/data/loadExercises');
const { startDb, clearDb, stopDb, registerOwner, registerMember, createAndLogin } = require('./helpers');

// No AI model is ever called in tests. For the Claude engine, generateJson and streamChat are
// replaced, and each test checks what FitForge would have sent and what it does with the answer.
// The free built-in coach runs for real.
beforeAll(startDb);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearDb();
});
afterAll(stopDb);

let owner, trainer, client, stranger, plan, bench, row;

beforeEach(async () => {
  jest.replaceProperty(env, 'ai', { enabled: true, engine: 'claude', model: 'claude-opus-5-5', rateLimit: 30 });
  await loadExerciseLibrary();
  [bench, row] = await Promise.all([
    Exercise.findOne({ name: 'Barbell Bench Press' }),
    Exercise.findOne({ name: 'Barbell Row' }),
  ]);
  owner = await registerOwner();
  trainer = await createAndLogin(owner.agent, 'TRAINER', 'trainer@example.com');
  client = await registerMember(owner.gym.joinCode, { email: 'client@example.com', name: 'Mia Member' });
  stranger = await registerMember(owner.gym.joinCode, { email: 'stranger@example.com' });
  await owner.agent.patch(`/api/users/${client.user.id}/trainer`).send({ trainerId: trainer.user.id });
  plan = (
    await trainer.agent.post('/api/plans').send({
      name: 'Two Day',
      days: [
        { name: 'Push', exercises: [{ exercise: bench.id, sets: 3, reps: '8', weight: 40 }] },
        { name: 'Pull', exercises: [{ exercise: row.id, sets: 3, reps: '10' }] },
      ],
    })
  ).body.plan;
  await trainer.agent.put(`/api/plans/${plan.id}/assignees`).send({ memberIds: [client.user.id] });
});

const logBench = (weight) =>
  client.agent.post('/api/sessions').send({
    planId: plan.id,
    dayIndex: 0,
    startedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    entries: [{ exercise: bench.id, sets: [{ reps: 8, weight, done: true }, { reps: 8, weight, done: true }] }],
  });

const EXPLANATION = { summary: 'A two-day split.', goalFit: 'No goal set.', weeklyStructure: [], principles: [], progression: 'Add weight.', alternatives: [], tips: [] };
const INSIGHTS = { headline: 'Bench is climbing.', summary: '…', consistency: { rating: 'steady', note: '…' }, wins: [], watchouts: [], muscleBalance: [], nextSteps: [] };

/** Reads a server-sent-events body into its events. */
const eventsOf = (res) =>
  res.text
    .split('\n\n')
    .filter((chunk) => chunk.startsWith('data: '))
    .map((chunk) => JSON.parse(chunk.slice(6)));

describe('status', () => {
  it('says whether AI features are on', async () => {
    expect((await client.agent.get('/api/ai/status')).body).toEqual({ enabled: true, engine: 'claude', chatEngine: 'claude', photoEngine: 'claude' });
    jest.replaceProperty(env, 'ai', { ...env.ai, enabled: false });
    expect((await client.agent.get('/api/ai/status')).body).toEqual({ enabled: false, engine: 'claude', chatEngine: 'claude', photoEngine: 'claude' });
  });

  it('refuses AI work when switched off, without calling Claude', async () => {
    jest.replaceProperty(env, 'ai', { ...env.ai, enabled: false });
    const res = await client.agent.post(`/api/ai/plans/${plan.id}/explanation`);
    expect(res.status).toBe(503);
  });
});

describe('plan explainer', () => {
  it('explains a plan from its exercises and the reader goal, then serves the saved answer', async () => {
    await client.agent.patch('/api/users/me').send({ fitnessGoal: 'GET_STRONGER' });
    const generate = jest.spyOn(ai, 'generateJson').mockResolvedValue(EXPLANATION);

    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation).toBeNull();
    const res = await client.agent.post(`/api/ai/plans/${plan.id}/explanation`);
    expect(res.status).toBe(200);
    expect(res.body.explanation.data).toEqual(EXPLANATION);

    const { prompt } = generate.mock.calls[0][0];
    expect(prompt).toContain('Barbell Bench Press');
    expect(prompt).toContain('3 x 8 @ 40 kg');
    expect(prompt).toContain('Goal: get stronger');
    expect(prompt).not.toContain('client@example.com');

    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation.data).toEqual(EXPLANATION);
  });

  it('forgets the explanation when the plan changes', async () => {
    jest.spyOn(ai, 'generateJson').mockResolvedValue(EXPLANATION);
    await client.agent.post(`/api/ai/plans/${plan.id}/explanation`);
    await trainer.agent.put(`/api/plans/${plan.id}`).send({
      name: 'Two Day v2',
      days: [{ name: 'Push', exercises: [{ exercise: bench.id, sets: 5, reps: '5' }] }],
    });
    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation).toBeNull();
  });

  it("keeps other members' plans private", async () => {
    const generate = jest.spyOn(ai, 'generateJson');
    expect((await stranger.agent.post(`/api/ai/plans/${plan.id}/explanation`)).status).toBe(404);
    expect(generate).not.toHaveBeenCalled();
  });
});

describe('progress intelligence', () => {
  it('needs some workouts first', async () => {
    const generate = jest.spyOn(ai, 'generateJson');
    expect((await client.agent.post('/api/ai/progress')).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it('reads the training history and saves the insights', async () => {
    await logBench(40);
    await logBench(50);
    const generate = jest.spyOn(ai, 'generateJson').mockResolvedValue(INSIGHTS);

    const res = await client.agent.post('/api/ai/progress');
    expect(res.status).toBe(200);
    expect(res.body.insights.data).toEqual(INSIGHTS);
    const { prompt } = generate.mock.calls[0][0];
    expect(prompt).toContain('Workouts logged: 2.');
    expect(prompt).toContain('CHEST: 4 sets');
    expect(prompt).toMatch(/Barbell Bench Press: trained in 2 workouts/);

    expect((await client.agent.get('/api/ai/progress')).body.insights.data).toEqual(INSIGHTS);
  });

  it("lets a trainer read their client's insights, but not other members'", async () => {
    await logBench(40);
    jest.spyOn(ai, 'generateJson').mockResolvedValue(INSIGHTS);
    expect((await trainer.agent.post('/api/ai/progress').send({ member: client.user.id })).status).toBe(200);
    expect((await trainer.agent.get(`/api/ai/progress?member=${client.user.id}`)).body.insights.data).toEqual(INSIGHTS);
    expect((await trainer.agent.post('/api/ai/progress').send({ member: stranger.user.id })).status).toBe(404);
    expect((await trainer.agent.post('/api/ai/progress')).status).toBe(400);
  });
});

describe('meal reader', () => {
  const food = { name: 'Roti', quantity: 2, unit: null, size: null, without: [], ingredients: [] };

  it('passes the meal to Claude as data and keeps its answer within sensible limits', async () => {
    const generate = jest.spyOn(ai, 'generateJson').mockResolvedValue({
      foods: [
        food,
        { ...food, name: 'Quinoa salad', quantity: -4, ingredients: [{ name: 'Quinoa', grams: 80 }, { name: 'Oil', grams: 99999 }] },
        { ...food, name: '  ' },
      ],
    });
    const res = await client.agent.post('/api/ai/meal').send({ text: 'two rotis and "quinoa" salad' });
    expect(res.status).toBe(200);
    expect(res.body.reading.foods).toEqual([
      food,
      { ...food, name: 'Quinoa salad', quantity: null, ingredients: [{ name: 'Quinoa', grams: 80 }] },
    ]);
    expect(generate.mock.calls[0][0].prompt).toBe('The meal: "two rotis and \\"quinoa\\" salad"');
  });

  it('lets the app carry on by itself when Claude cannot answer', async () => {
    jest.spyOn(ai, 'generateJson').mockRejectedValue(new Error('busy'));
    const res = await client.agent.post('/api/ai/meal').send({ text: 'dal' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reading: null, unavailable: true });
  });

  it('is for members, needs a meal, and leaves the reading to the app with the free engine', async () => {
    expect((await trainer.agent.post('/api/ai/meal').send({ text: 'dal' })).status).toBe(403);
    expect((await client.agent.post('/api/ai/meal').send({ text: ' ' })).status).toBe(400);
    expect((await client.agent.post('/api/ai/meal').send({ text: 'x'.repeat(201) })).status).toBe(400);
    for (const engine of ['free', 'ollama']) {
      jest.replaceProperty(env, 'ai', { ...env.ai, engine });
      expect((await client.agent.post('/api/ai/meal').send({ text: 'dal' })).body).toEqual({ reading: null });
    }
  });
});

describe('meal photo reader', () => {
  // A real-sized photo: ~300 KB of base64, more than the usual 100 KB body limit.
  const image = Buffer.alloc(220_000, 7).toString('base64');

  it('sends the photo to an engine that can see, as data, and keeps only food names and counts', async () => {
    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'claude' });
    const read = jest.spyOn(ai, 'readImageJson').mockResolvedValue({ foods: [{ name: 'Idli', quantity: 3, unit: 'piece', size: null, without: [], ingredients: [] }] });
    const res = await client.agent.post('/api/ai/meal-photo').send({ image });
    expect(res.status).toBe(200);
    expect(res.body.reading.foods[0]).toMatchObject({ name: 'Idli', quantity: 3 });
    expect(read.mock.calls[0][0].image).toBe(image);
    expect(JSON.stringify(read.mock.calls[0][0].schema)).not.toMatch(/calories|protein/);
    expect((await client.agent.get('/api/ai/status')).body.photoEngine).toBe('claude');
  });

  it('uses an Ollama vision model only when one is set, and otherwise leaves the photo to the app', async () => {
    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'ollama', ollamaVisionModel: '' });
    expect((await client.agent.post('/api/ai/meal-photo').send({ image })).body).toEqual({ reading: null, unavailable: true });
    expect((await client.agent.get('/api/ai/status')).body.photoEngine).toBeNull();

    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'ollama', ollamaUrl: 'http://localhost:11434', ollamaVisionModel: 'qwen2.5vl:3b' });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: { content: '{"foods":[{"name":"Dal","quantity":null,"unit":null,"size":null,"without":[],"ingredients":[]}]}' } })));
    const warn = jest.spyOn(require('../src/config/logger'), 'warn');
    const res = await client.agent.post('/api/ai/meal-photo').send({ image });
    expect(warn).not.toHaveBeenCalled();
    expect(res.body.reading.foods[0].name).toBe('Dal');
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent).toMatchObject({ model: 'qwen2.5vl:3b', stream: false });
    expect(sent.messages[1].images).toEqual([image]);
  });

  it('carries on without the server when the engine fails; members only; needs a real image', async () => {
    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'claude' });
    jest.spyOn(ai, 'readImageJson').mockRejectedValue(new Error('busy'));
    expect((await client.agent.post('/api/ai/meal-photo').send({ image })).body).toEqual({ reading: null, unavailable: true });
    expect((await trainer.agent.post('/api/ai/meal-photo').send({ image })).status).toBe(403);
    expect((await client.agent.post('/api/ai/meal-photo').send({ image: 'not base64!' })).status).toBe(400);
    expect((await client.agent.post('/api/ai/meal-photo').send({ image: 'A'.repeat(900_000) })).status).toBe(400);
  });
});

describe('fitness assistant', () => {
  it('streams an answer grounded in the member data and saves the conversation', async () => {
    await logBench(50);
    const chat = jest.spyOn(ai, 'streamChat').mockImplementation(async ({ onText }) => {
      onText('Keep ');
      onText('benching.');
      return 'Keep benching.';
    });

    const res = await client.agent.post('/api/ai/chat').send({ message: 'How is my bench going?' });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    const events = eventsOf(res);
    expect(events.map((e) => e.type)).toEqual(['start', 'text', 'text', 'done']);
    const { conversationId } = events[0];

    const { system, messages } = chat.mock.calls[0][0];
    expect(messages).toEqual([{ role: 'user', content: 'How is my bench going?' }]);
    expect(system[1].text).toContain('Barbell Bench Press');
    expect(system[1].text).toContain('CHEST:');
    expect(system[1].text).not.toContain('client@example.com');

    // The next turn carries the history.
    await client.agent.post('/api/ai/chat').send({ message: 'And next week?', conversationId });
    expect(chat.mock.calls[1][0].messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);

    const list = (await client.agent.get('/api/ai/conversations')).body.conversations;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: 'How is my bench going?', messageCount: 4 });
  });

  it('reports a failed answer in the stream and keeps the question', async () => {
    const ApiError = require('../src/utils/ApiError');
    jest.spyOn(ai, 'streamChat').mockRejectedValue(new ApiError(429, 'The AI coach is busy right now.'));
    const res = await client.agent.post('/api/ai/chat').send({ message: 'Hi' });
    expect(eventsOf(res).at(-1)).toEqual({ type: 'error', message: 'The AI coach is busy right now.' });
    const saved = await AiConversation.findOne();
    expect(saved.messages.map((m) => m.role)).toEqual(['user']);
  });

  it('keeps conversations private, lets owners delete them, and is for members only', async () => {
    jest.spyOn(ai, 'streamChat').mockResolvedValue('Hello!');
    const { conversationId } = eventsOf(await client.agent.post('/api/ai/chat').send({ message: 'Hi' }))[0];

    expect((await stranger.agent.get(`/api/ai/conversations/${conversationId}`)).status).toBe(404);
    expect((await stranger.agent.post('/api/ai/chat').send({ message: 'Hi', conversationId })).status).toBe(404);
    expect((await trainer.agent.post('/api/ai/chat').send({ message: 'Hi' })).status).toBe(403);
    expect((await client.agent.post('/api/ai/chat').send({ message: '' })).status).toBe(400);

    expect((await client.agent.delete(`/api/ai/conversations/${conversationId}`)).status).toBe(204);
    expect((await client.agent.get('/api/ai/conversations')).body.conversations).toEqual([]);
  });
});

describe('free built-in coach', () => {
  beforeEach(() => jest.replaceProperty(env, 'ai', { enabled: true, engine: 'free', model: 'claude-opus-5-5', rateLimit: 30 }));

  const logSession = (dayIndex, entries, daysAgo) =>
    client.agent.post('/api/sessions').send({
      planId: plan.id,
      dayIndex,
      startedAt: new Date(Date.now() - daysAgo * 86_400_000 - 45 * 60 * 1000).toISOString(),
      completedAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
      entries,
    });

  it('explains a plan from its real exercises, without calling any AI model', async () => {
    const chat = jest.spyOn(require('../src/ai/ollama'), 'chat');
    await client.agent.patch('/api/users/me').send({ fitnessGoal: 'GET_STRONGER' });
    expect((await client.agent.get('/api/ai/status')).body).toEqual({ enabled: true, engine: 'free', chatEngine: 'free', photoEngine: null });

    const data = (await client.agent.post(`/api/ai/plans/${plan.id}/explanation`)).body.explanation.data;
    expect(data.summary).toMatch(/^Two Day is a 2-day Push\/Pull\/Legs plan with 2 exercises and about 6 working sets a week/);
    expect(data.weeklyStructure).toEqual([
      expect.objectContaining({ day: 'Push', focus: 'Chest' }),
      expect.objectContaining({ day: 'Pull', focus: 'Back' }),
    ]);
    expect(data.goalFit).toMatch(/get stronger|getting stronger/);
    expect(data.alternatives.length).toBeGreaterThan(0);
    expect(data.alternatives[0]).toMatchObject({ exercise: 'Barbell Bench Press' });
    expect(chat).not.toHaveBeenCalled();

    // Saved, and served again; a Claude answer never stands in for it (or the reverse).
    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation.data).toEqual(data);
    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'claude' });
    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation).toBeNull();
  });

  it('reads real progress: lift trends, records, balance and next steps', async () => {
    const set = (weight, reps = 8) => ({ reps, weight, done: true });
    await logSession(0, [{ exercise: bench.id, sets: [set(40), set(40)] }], 12);
    await logSession(0, [{ exercise: bench.id, sets: [set(45), set(45)] }], 9);
    await logSession(1, [{ exercise: row.id, sets: [set(30, 10)] }], 5);
    await logSession(0, [{ exercise: bench.id, sets: [set(50), set(50)] }], 2);

    const data = (await client.agent.post('/api/ai/progress')).body.insights.data;
    expect(data.headline).toMatch(/Barbell Bench Press is up 12\.6 kg/);
    expect(data.summary).toMatch(/4 workouts in the last 12 weeks/);
    expect(data.consistency.rating).toBe('steady');
    expect(data.wins[0]).toMatchObject({ title: 'Barbell Bench Press up 12.6 kg' });
    expect(data.muscleBalance.map((g) => g.group)).toEqual(['Chest', 'Back']);
    expect(data.nextSteps[0].detail).toMatch(/50 kg × 8/);
    for (const key of ['wins', 'watchouts', 'muscleBalance', 'nextSteps']) expect(Array.isArray(data[key])).toBe(true);
  });

  it('chats from the member data: today, a lift, swaps, safety', async () => {
    await logBench(50);
    const ask = async (message) => {
      const events = eventsOf(await client.agent.post('/api/ai/chat').send({ message }));
      expect(events[0].type).toBe('start');
      expect(events.at(-1).type).toBe('done');
      return events.filter((e) => e.type === 'text').map((e) => e.text).join('');
    };
    // The last workout was the Push day, so Pull is next.
    expect(await ask('What should I train today?')).toMatch(/\*\*Pull\*\*[\s\S]*Barbell Row\*\*: 3 × 10/);
    expect(await ask('How is my bench going?')).toMatch(/Last time: \*\*50 kg × 8\*\*/);
    const swaps = await ask('What can I do instead of bench press?');
    expect(swaps).toMatch(/Swaps for \*\*Barbell Bench Press\*\*/);
    expect(swaps).not.toMatch(/- \*\*Barbell Bench Press\*\*/);
    expect(await ask('My shoulder hurts when I press')).toMatch(/stop the exercise/i);
    expect(await ask('blorp')).toMatch(/You can ask me things like/);

    const list = (await client.agent.get('/api/ai/conversations')).body.conversations;
    expect(list).toHaveLength(5);
  });
});

describe('local AI (Ollama)', () => {
  beforeEach(() =>
    jest.replaceProperty(env, 'ai', { enabled: true, engine: 'ollama', ollamaUrl: 'http://localhost:11434', ollamaModel: 'llama3.2', model: 'x', rateLimit: 30 })
  );

  it('answers the chat with the local model, and keeps the cards with the built-in coach', async () => {
    expect((await client.agent.get('/api/ai/status')).body).toEqual({ enabled: true, engine: 'free', chatEngine: 'ollama', photoEngine: null });
    const chat = jest.spyOn(require('../src/ai/ollama'), 'chat').mockImplementation(async ({ onText }) => {
      onText('Brace ');
      onText('your core.');
      return 'Brace your core.';
    });
    const events = eventsOf(await client.agent.post('/api/ai/chat').send({ message: 'Deadlift tip?' }));
    expect(events.filter((e) => e.type === 'text').map((e) => e.text).join('')).toBe('Brace your core.');
    expect(chat.mock.calls[0][0].system[1].text).toContain('Barbell Bench Press');

    const data = (await client.agent.post(`/api/ai/plans/${plan.id}/explanation`)).body.explanation.data;
    expect(data.summary).toMatch(/^Two Day is a 2-day/);
    // The same saved card serves both engines that use the built-in coach.
    jest.replaceProperty(env, 'ai', { ...env.ai, engine: 'free' });
    expect((await client.agent.get(`/api/ai/plans/${plan.id}/explanation`)).body.explanation.data).toEqual(data);
  });

  it('falls back to the built-in coach when the local model is not running', async () => {
    jest.spyOn(require('../src/ai/ollama'), 'chat').mockRejectedValue(new Error('fetch failed'));
    const events = eventsOf(await client.agent.post('/api/ai/chat').send({ message: 'hi' }));
    expect(events.at(-1).type).toBe('done');
    expect(events.filter((e) => e.type === 'text').map((e) => e.text).join('')).toMatch(/built-in coach/);
  });
});

describe('settings', () => {
  const read = (extra) => {
    const { execFileSync } = require('child_process');
    return JSON.parse(
      execFileSync(process.execPath, ['-e', "const c = require('./src/config/env'); console.log(JSON.stringify(c.ai))"], {
        cwd: require('path').join(__dirname, '..'),
        env: {
          PATH: process.env.PATH,
          MONGO_URI: 'mongodb://127.0.0.1:27017/x',
          JWT_ACCESS_SECRET: 'Zq8xP2mVt7Lw4Rk9Bn3Hc6Fy1Gd5Js0Ue',
          ANTHROPIC_API_KEY: '',
          STRAVA_CLIENT_ID: '',
          // Blank anything a local backend/.env could set.
          AI_DEMO: '',
          AI_ENGINE: '',
          AI_ENABLED: '',
          ...extra,
        },
      }).toString()
    );
  };

  it('uses the free coach by default, everywhere, and Claude only with a key', () => {
    expect(read({ NODE_ENV: 'development' })).toMatchObject({ engine: 'free', enabled: true });
    expect(read({ NODE_ENV: 'production', CLIENT_ORIGIN: 'https://fitforge.example', APP_URL: 'https://fitforge.example' })).toMatchObject({
      engine: 'free',
      enabled: true,
    });
    // Empty settings mean "not set" (and must not stop the server from starting).
    expect(read({ AI_DEMO: '', AI_ENABLED: '', AI_ENGINE: '' })).toMatchObject({ engine: 'free', enabled: true });
    expect(read({ AI_DEMO: 'true' })).toMatchObject({ engine: 'free' });
    expect(read({ AI_ENABLED: 'false' })).toMatchObject({ enabled: false });
    expect(read({ AI_ENGINE: 'ollama', OLLAMA_MODEL: 'qwen2.5' })).toMatchObject({ engine: 'ollama', ollamaModel: 'qwen2.5' });
    expect(read({ ANTHROPIC_API_KEY: 'sk-ant-test' })).toMatchObject({ engine: 'claude' });
  });
});
