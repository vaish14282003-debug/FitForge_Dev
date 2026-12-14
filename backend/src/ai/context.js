// Compact, plain-text snapshots of a member's data for the AI features. Only what the feature
// needs goes in: no email, phone or other contact details, and never another member's data.
const WorkoutPlan = require('../models/WorkoutPlan');
const WorkoutSession = require('../models/WorkoutSession');
const BodyMetric = require('../models/BodyMetric');

const DAY_MS = 24 * 60 * 60 * 1000;
const GOAL_LABEL = {
  LOSE_WEIGHT: 'lose weight',
  BUILD_MUSCLE: 'build muscle',
  GET_STRONGER: 'get stronger',
  IMPROVE_FITNESS: 'improve fitness',
  STAY_HEALTHY: 'stay healthy',
};

const ageFrom = (dob) => (dob ? Math.floor((Date.now() - new Date(`${dob}T12:00:00`)) / (365.25 * DAY_MS)) : null);
const e1rm = (weight, reps) => (reps <= 1 ? weight : Math.round(weight * (1 + reps / 30) * 10) / 10);
const day = (date) => new Date(date).toISOString().slice(0, 10);

/** Who the person is, as far as training goes. */
function profileText(user) {
  const lines = [];
  if (user.fitnessGoal) lines.push(`Goal: ${GOAL_LABEL[user.fitnessGoal] ?? user.fitnessGoal}`);
  const age = ageFrom(user.dateOfBirth);
  if (age) lines.push(`Age: ${age}`);
  if (user.heightCm) lines.push(`Height: ${user.heightCm} cm`);
  if (user.goals?.targetWeight) lines.push(`Target body weight: ${user.goals.targetWeight} kg`);
  return lines.length ? lines.join('\n') : 'No profile details set.';
}

/** A plan, day by day, with every exercise's prescription. `plan` must have exercises populated. */
function planText(plan) {
  const days = plan.days.map((d, i) => {
    const rows = d.exercises.map((e) => {
      const ex = e.exercise || {};
      const muscles = [ex.muscleGroup, ...(ex.primaryMuscles || [])].filter(Boolean).join(', ');
      const load = e.weight ? ` @ ${e.weight} kg` : '';
      const note = e.notes ? ` (note: ${e.notes})` : '';
      return `  - ${ex.name ?? 'Exercise'} [${muscles}; ${ex.equipment ?? 'any equipment'}]: ${e.sets} x ${e.reps}${load}, rest ${e.restSeconds}s${note}`;
    });
    return `Day ${i + 1}: ${d.name}\n${rows.join('\n') || '  (no exercises)'}`;
  });
  return [`Plan: ${plan.name}`, plan.description ? `Description: ${plan.description}` : null, ...days]
    .filter(Boolean)
    .join('\n');
}

/**
 * The last `weeks` weeks of training: frequency, volume per muscle group, best lifts and how they
 * moved, personal records and body weight. Returns { text, sessionCount }.
 */
async function trainingText(member, { weeks = 12 } = {}) {
  const since = new Date(Date.now() - weeks * 7 * DAY_MS);
  const [sessions, metrics, plan] = await Promise.all([
    WorkoutSession.find({ member: member._id, completedAt: { $gte: since } })
      .sort({ completedAt: 1 })
      .select('planName dayName completedAt durationSeconds entries totalVolume completedSets prs')
      .lean(),
    BodyMetric.find({ member: member._id }).sort({ day: -1 }).limit(12).lean(),
    WorkoutPlan.findOne({ gym: member.gym, assignedTo: member._id })
      .sort({ updatedAt: -1 })
      .populate('days.exercises.exercise', 'name muscleGroup equipment primaryMuscles')
      .lean(),
  ]);

  const out = [`Period: last ${weeks} weeks (today is ${day(new Date())}).`, `Workouts logged: ${sessions.length}.`];

  // Workouts per week, oldest first, so gaps show.
  const perWeek = Array.from({ length: weeks }, () => 0);
  for (const s of sessions) {
    const index = weeks - 1 - Math.floor((Date.now() - new Date(s.completedAt)) / (7 * DAY_MS));
    if (index >= 0) perWeek[index] += 1;
  }
  out.push(`Workouts per week (oldest to newest): ${perWeek.join(', ')}.`);
  if (sessions.length) {
    const minutes = Math.round(sessions.reduce((n, s) => n + s.durationSeconds, 0) / sessions.length / 60);
    out.push(`Average workout length: ${minutes} min. Last workout: ${day(sessions.at(-1).completedAt)}.`);
  }

  // Completed sets and volume by muscle group: the balance of the training.
  const groups = {};
  const lifts = {};
  for (const s of sessions) {
    for (const entry of s.entries) {
      const done = entry.sets.filter((set) => set.done && set.reps > 0);
      const g = (groups[entry.muscleGroup] ??= { sets: 0, volume: 0 });
      g.sets += done.length;
      g.volume += done.reduce((n, set) => n + (set.weight || 0) * set.reps, 0);
      for (const set of done) {
        if (!set.weight) continue;
        const lift = (lifts[entry.exerciseName] ??= { first: null, best: null, sessions: new Set() });
        const estimate = e1rm(set.weight, set.reps);
        lift.sessions.add(String(s._id));
        // Sessions are oldest first, so the first set seen is the start of the period.
        lift.first ??= { date: day(s.completedAt), estimate };
        if (!lift.best || estimate > lift.best.estimate) lift.best = { estimate, weight: set.weight, reps: set.reps, date: day(s.completedAt) };
        lift.latest = { estimate, weight: set.weight, reps: set.reps, date: day(s.completedAt) };
      }
    }
  }
  const groupRows = Object.entries(groups)
    .sort((a, b) => b[1].sets - a[1].sets)
    .map(([g, v]) => `${g}: ${v.sets} sets, ${Math.round(v.volume)} kg volume`);
  if (groupRows.length) out.push(`Completed sets by muscle group:\n  ${groupRows.join('\n  ')}`);

  // The most-trained lifts, with estimated one-rep max at the start of the period and now.
  const liftRows = Object.entries(lifts)
    .sort((a, b) => b[1].sessions.size - a[1].sessions.size)
    .slice(0, 10)
    .map(
      ([name, l]) =>
        `${name}: trained in ${l.sessions.size} workouts; est. 1RM ${l.first.estimate} kg (${l.first.date}) -> latest ${l.latest.estimate} kg (${l.latest.weight} kg x ${l.latest.reps}, ${l.latest.date}); best ${l.best.weight} kg x ${l.best.reps} (${l.best.date})`
    );
  if (liftRows.length) out.push(`Main lifts:\n  ${liftRows.join('\n  ')}`);

  const prs = sessions.flatMap((s) => (s.prs || []).map((p) => `${p.exerciseName} ${p.weight} kg x ${p.reps} (${day(s.completedAt)})`));
  out.push(prs.length ? `Personal records set: ${prs.slice(-10).join('; ')}.` : 'No personal records in this period.');

  const weights = metrics.filter((m) => m.weight).reverse();
  if (weights.length) {
    out.push(`Body weight entries (oldest to newest): ${weights.map((m) => `${m.day} ${m.weight} kg`).join(', ')}.`);
  }

  if (plan) out.push(`Current plan:\n${planText(plan)}`);
  else out.push('No workout plan assigned.');

  return { text: out.join('\n'), sessionCount: sessions.length };
}

module.exports = { profileText, planText, trainingText };
