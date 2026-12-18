const Exercise = require('../src/models/Exercise');
const { loadExerciseLibrary } = require('../src/data/loadExercises');
const { addDays } = require('../src/utils/dates');
const { recoveryEstimate } = require('../src/intelligence/recovery');
const { nutritionTrends } = require('../src/intelligence/nutrition');
const { progressScorecard } = require('../src/intelligence/progress');
const { decideToday } = require('../src/intelligence/decision');
const { startDb, clearDb, stopDb, registerOwner, registerMember, createAndLogin } = require('./helpers');

const HOUR = 3_600_000;
const NOW = new Date('2026-12-18T12:00:00Z').getTime();
const TODAY = '2026-12-18';
const sets = (n, reps = 8, weight = 60) => Array.from({ length: n }, () => ({ reps, weight, done: true }));
const session = (hoursAgo, groups) => ({
  completedAt: new Date(NOW - hoursAgo * HOUR),
  entries: Object.entries(groups).map(([muscleGroup, n]) => ({ muscleGroup, sets: sets(n) })),
});
const recovery = (sessions, checkIns = []) => recoveryEstimate({ sessions, checkIns, today: TODAY, now: NOW, addDays });
const group = (r, g) => r.groups.find((x) => x.group === g);

describe('recovery estimate', () => {
  it('marks muscles trained yesterday as recovering or resting, the rest as ready, with reasons', () => {
    const r = recovery([session(20, { LEGS: 12 }), session(50, { CHEST: 4 })]);
    expect(group(r, 'LEGS').status).toBe('rest'); // 20 h of ~90 h after a big leg day
    expect(group(r, 'CHEST').status).toBe('ready'); // 50 h > 36 h after 4 sets
    expect(group(r, 'BACK')).toMatchObject({ status: 'ready', hoursSince: null });
    expect(group(r, 'LEGS').reasons[0]).toMatch(/Last trained 20 hours ago, 12 sets/);
    expect(r.confidence).toBe('low');
  });

  it('uses the check-in: soreness, energy and sleep move readiness, and each factor says why', () => {
    const rested = recovery([session(100, { BACK: 6 })]);
    const tired = recovery([session(100, { BACK: 6 })], [{ day: TODAY, energy: 1, sleepHours: 5, soreness: [{ group: 'BACK', level: 3 }] }]);
    expect(rested.level).toBe('good');
    expect(tired.score).toBeLessThan(45);
    expect(tired.label).toBe('Rest or move lightly');
    expect(group(tired, 'BACK').status).toBe('rest');
    expect(tired.factors.map((f) => f.label)).toEqual(expect.arrayContaining(['Energy', 'Sleep', 'Soreness']));
    expect(tired.basedOn.checkIn).toBe(true);
  });

  it("yesterday's soreness fades a level; older check-ins are ignored", () => {
    const yesterday = recovery([], [{ day: addDays(TODAY, -1), energy: 3, soreness: [{ group: 'LEGS', level: 2 }] }]);
    expect(group(yesterday, 'LEGS').soreness).toBe(1);
    expect(yesterday.checkIn).toBeNull();
    const old = recovery([], [{ day: addDays(TODAY, -3), soreness: [{ group: 'LEGS', level: 3 }] }]);
    expect(group(old, 'LEGS').soreness).toBe(0);
  });

  it('flags a sudden jump in training load and many days in a row', () => {
    const usual = [8, 9, 10, 15, 16, 17, 22, 23, 24].map((d) => session(d * 24, { CHEST: 4 }));
    const hard = [0.5, 1.5, 2.5, 3.5, 4.5].map((d) => session(d * 24, { CHEST: 10, BACK: 10 }));
    const r = recovery([...usual, ...hard]);
    expect(r.load.ratio).toBeGreaterThan(1.5);
    expect(r.load.daysInARow).toBeGreaterThanOrEqual(4);
    expect(r.factors.map((f) => f.label)).toEqual(expect.arrayContaining(['Training load', 'Days in a row']));
  });
});

const log = (day, kcal, protein) => ({ day, entries: [{ calories: kcal, protein, carbs: 0, fat: 0 }], waterMl: 0 });

describe('nutrition trends', () => {
  it('measures logging consistency, averages against goals and what is left today', () => {
    const logs = [1, 2, 3, 4, 5].map((d) => log(addDays(TODAY, -d), 2000, 70)).concat(log(TODAY, 500, 20));
    const t = nutritionTrends({ logs, goals: { calories: 2000, protein: 110 }, today: TODAY, addDays });
    expect(t.loggedDays).toBe(6);
    expect(t.averages).toMatchObject({ calories: 2000, protein: 70 }); // today (unfinished) is left out
    expect(t.adherence).toEqual({ calories: 100, protein: 0 });
    expect(t.remaining).toEqual({ calories: 1500, protein: 90 });
    expect(t.insights.find((i) => /Protein averaging 70 g/.test(i.title)).kind).toBe('watch');
  });

  it('copes with nothing logged', () => {
    const t = nutritionTrends({ logs: [], goals: {}, today: TODAY, addDays });
    expect(t).toMatchObject({ loggedDays: 0, averages: null, adherence: {} });
    expect(t.insights[0].title).toMatch(/No meals logged/);
  });
});

describe('progress scorecard and decisions', () => {
  const stats = {
    weeks: 12,
    sessionCount: 10,
    perWeek: [0, 0, 0, 0, 1, 1, 2, 1, 2, 3, 3, 3],
    lastWorkout: { date: '2026-12-17', dayName: 'Push' },
    lifts: { 'Back Squat': { sessions: 4, first: { estimate: 80 }, latest: { estimate: 90 } } },
    plan: {
      days: [
        { name: 'Push', exercises: [{ exercise: { muscleGroup: 'CHEST' } }] },
        { name: 'Legs', exercises: [{ exercise: { muscleGroup: 'LEGS' } }] },
        { name: 'Pull', exercises: [{ exercise: { muscleGroup: 'BACK' } }] },
      ],
    },
  };
  const metrics = [
    { day: '2026-11-01', weight: 80, measurements: { waist: 90 } },
    { day: '2026-12-01', weight: 77, measurements: { waist: 87 } },
  ];
  const nutrition = nutritionTrends({ logs: [1, 2, 3].map((d) => log(addDays(TODAY, -d), 1900, 60)), goals: { calories: 2000, protein: 120 }, today: TODAY, addDays });

  it('scores strength, consistency, body, goal and nutrition separately', () => {
    const p = progressScorecard({ stats, metrics, user: { goals: { targetWeight: 74 } }, nutrition });
    expect(p.strength).toMatchObject({ status: 'up', headline: '1 of 1 main lift trending up' });
    expect(p.consistency).toMatchObject({ perWeek: 2.8, target: 3, status: 'steady' });
    expect(p.body.changes[0]).toMatchObject({ key: 'waist', change: -3 });
    expect(p.goal).toMatchObject({ percent: 50 });
    expect(p.nutrition.status).not.toBe('no_data');
  });

  it("swaps to a plan day whose muscles are ready when the next one isn't", () => {
    const r = recovery([session(18, { LEGS: 12 })]);
    const p = progressScorecard({ stats, metrics, user: null, nutrition });
    const today = decideToday({ recovery: r, progress: p, nutrition, stats });
    expect(today[0]).toMatchObject({ id: 'swap-day', title: 'Try Pull instead of Legs' });
    expect(today.find((d) => d.id === 'protein')).toBeTruthy();
    expect(today.length).toBeLessThanOrEqual(3);
  });

  it('suggests rest when readiness is low, whatever the plan says', () => {
    const r = recovery([session(100, { BACK: 6 })], [{ day: TODAY, energy: 1, sleepHours: 4, soreness: [{ group: 'BACK', level: 3 }] }]);
    const p = progressScorecard({ stats, metrics, user: null, nutrition });
    expect(decideToday({ recovery: r, progress: p, nutrition, stats })[0].id).toBe('rest');
  });
});

describe('intelligence API', () => {
  beforeAll(startDb);
  afterEach(clearDb);
  afterAll(stopDb);

  it('members check in and read their day; trainers read clients only; numbers are labelled estimates', async () => {
    await loadExerciseLibrary();
    const squat = await Exercise.findOne({ name: 'Back Squat' });
    const owner = await registerOwner();
    const trainer = await createAndLogin(owner.agent, 'TRAINER', 'trainer@example.com');
    const client = await registerMember(owner.gym.joinCode, { email: 'client@example.com' });
    const other = await registerMember(owner.gym.joinCode, { email: 'other@example.com' });
    await owner.agent.patch(`/api/users/${client.user.id}/trainer`).send({ trainerId: trainer.user.id });

    const plan = (await trainer.agent.post('/api/plans').send({ name: 'Legs', days: [{ name: 'Legs', exercises: [{ exercise: squat.id, sets: 3, reps: '5' }] }] })).body.plan;
    await trainer.agent.put(`/api/plans/${plan.id}/assignees`).send({ memberIds: [client.user.id] });
    await client.agent.post('/api/sessions').send({
      planId: plan.id,
      dayIndex: 0,
      startedAt: new Date(Date.now() - 3600e3).toISOString(),
      entries: [{ exercise: squat.id, sets: sets(12, 5, 100) }],
    });

    const day = new Date().toISOString().slice(0, 10);
    const saved = await client.agent.put('/api/intelligence/check-in').send({ day, energy: 4, sleepHours: 7.5, soreness: [{ group: 'LEGS', level: 2 }] });
    expect(saved.status).toBe(200);
    await client.agent.put('/api/intelligence/check-in').send({ day, energy: 2, soreness: [] }); // same day: replaces it
    expect((await client.agent.put('/api/intelligence/check-in').send({ day, energy: 9 })).status).toBe(400);
    expect((await client.agent.put('/api/intelligence/check-in').send({ day, soreness: [{ group: 'NECK', level: 1 }] })).status).toBe(400);

    const mine = (await client.agent.get('/api/intelligence')).body;
    expect(mine.recovery.checkIn).toMatchObject({ energy: 2, sleepHours: null, soreness: [] });
    expect(mine.recovery.groups.find((g) => g.group === 'LEGS').status).toBe('rest');
    expect(mine.progress).toHaveProperty('strength');
    expect(mine.nutrition).toHaveProperty('loggedDays', 0);
    expect(mine.today.length).toBeGreaterThan(0);
    expect(mine.disclaimer).toMatch(/not a medical assessment/i);

    expect((await trainer.agent.get(`/api/intelligence?member=${client.user.id}`)).status).toBe(200);
    expect((await trainer.agent.get(`/api/intelligence?member=${other.user.id}`)).status).toBe(404);
    expect((await trainer.agent.get('/api/intelligence')).status).toBe(400);
    expect((await trainer.agent.put('/api/intelligence/check-in').send({ day, energy: 3 })).status).toBe(403);
  });

  it('nutrition report: completion, confirmed portions, photo guesses and consistency', async () => {
    const owner = await registerOwner();
    const member = await registerMember(owner.gym.joinCode, { email: 'm@example.com' });
    const day = new Date().toISOString().slice(0, 10);
    for (let i = 0; i < 4; i += 1) expect((await member.agent.post('/api/nutrition/attempts').send({ day })).status).toBe(204);
    const add = (body) => member.agent.post('/api/nutrition/entries').send({ day, meal: 'LUNCH', name: 'Dal rice', calories: 500, ...body });
    expect((await add({ source: 'photo', portionsAsked: 2, portionsConfirmed: 2, photoGuessKept: true })).status).toBe(201);
    expect((await add({ source: 'photo', portionsAsked: 2, portionsConfirmed: 0, photoGuessKept: false })).status).toBe(201);
    expect((await add({ source: 'describe', portionsAsked: 2, portionsConfirmed: 1 })).status).toBe(201);
    expect((await add({ source: 'manual' })).status).toBe(201);
    expect((await add({ source: 'photo', portionsAsked: 1, portionsConfirmed: 3 })).status).toBe(400);

    const report = (await owner.agent.get('/api/reports/nutrition')).body;
    expect(report).toMatchObject({ loggers: 1, entries: 4, completion: 75, portionsConfirmed: 50, photoGuessKept: 50 });
    expect(report.bySource).toMatchObject({ photo: 2, describe: 1, manual: 1 });
    expect((await member.agent.get('/api/reports/nutrition')).status).toBe(403);
  });
});
