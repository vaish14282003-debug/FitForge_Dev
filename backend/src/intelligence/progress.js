// Progress intelligence: a scorecard of strength, consistency, body measurements, goal progress and
// nutrition adherence. Trends from what the member logged, not measurements of body composition.

const MEASURES = ['waist', 'chest', 'hips', 'arm', 'thigh'];
const MEASURE_LABEL = { waist: 'Waist', chest: 'Chest', hips: 'Hips', arm: 'Arm', thigh: 'Thigh' };
const one = (n) => Math.round(n * 10) / 10;
const signed = (n, unit) => `${n > 0 ? '+' : ''}${one(n)} ${unit}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Main lifts (two or more workouts), with change in estimated one-rep max. */
function strength(stats) {
  const lifts = Object.entries(stats.lifts)
    .filter(([, l]) => l.sessions >= 2)
    .sort((a, b) => b[1].sessions - a[1].sessions)
    .slice(0, 5)
    .map(([name, l]) => ({
      name,
      from: l.first.estimate,
      to: l.latest.estimate,
      pct: l.first.estimate ? Math.round(((l.latest.estimate - l.first.estimate) / l.first.estimate) * 1000) / 10 : 0,
    }));
  if (!lifts.length) {
    return { status: 'no_data', headline: 'Not enough lifts yet', detail: 'Log weights on the same exercise in two workouts to see strength trends.', lifts };
  }
  const up = lifts.filter((l) => l.pct > 0.5).length;
  const down = lifts.filter((l) => l.pct < -0.5).length;
  const status = up > down ? 'up' : down > up ? 'down' : 'steady';
  return {
    status,
    headline: `${up} of ${plural(lifts.length, 'main lift')} trending up`,
    detail: `Estimated one-rep max over the last ${stats.weeks} weeks${lifts[0] ? `: ${lifts[0].name} ${lifts[0].from} → ${lifts[0].to} kg` : ''}.`,
    lifts,
  };
}

/** Workouts a week over the last 4 weeks, against the plan's days. */
function consistency(stats) {
  const recent = stats.perWeek.slice(-4);
  const perWeek = one(recent.reduce((a, b) => a + b, 0) / recent.length);
  const target = stats.plan?.days?.length || 3;
  let streak = 0;
  for (let i = stats.perWeek.length - 1 - (stats.perWeek.at(-1) === 0 ? 1 : 0); i >= 0 && stats.perWeek[i] > 0; i -= 1) streak += 1;
  const earlier = stats.perWeek.slice(-8, -4);
  const before = earlier.length ? one(earlier.reduce((a, b) => a + b, 0) / earlier.length) : null;
  if (!stats.sessionCount) return { status: 'no_data', headline: 'No workouts logged yet', detail: 'Finish a workout to start your consistency trend.', perWeek: 0, target, streak: 0 };
  const status = perWeek >= target ? 'up' : before !== null && perWeek < before - 0.4 ? 'down' : 'steady';
  return {
    status,
    headline: `${perWeek} workouts a week`,
    detail: `Last 4 weeks, against ${target} planned.${streak >= 2 ? ` ${streak} weeks in a row with a workout.` : ''}${before !== null ? ` The 4 weeks before: ${before}.` : ''}`,
    perWeek,
    target,
    streak,
  };
}

/** Body measurements the member chose to track: first entry against the latest, per measure. */
function body(metrics) {
  const oldestFirst = [...metrics].sort((a, b) => a.day.localeCompare(b.day));
  const changes = [];
  for (const key of MEASURES) {
    const rows = oldestFirst.filter((m) => m.measurements?.[key]);
    if (rows.length < 2) continue;
    const first = rows[0];
    const last = rows.at(-1);
    changes.push({ key, label: MEASURE_LABEL[key], from: first.measurements[key], to: last.measurements[key], change: one(last.measurements[key] - first.measurements[key]), since: first.day });
  }
  const weights = oldestFirst.filter((m) => m.weight);
  const weight = weights.length >= 2 ? { from: weights[0].weight, to: weights.at(-1).weight, change: one(weights.at(-1).weight - weights[0].weight), since: weights[0].day } : null;
  if (!changes.length && !weight) {
    return { status: 'no_data', headline: 'Nothing tracked yet', detail: 'Optional: log weight or measurements on the Progress page to see them change.', changes, weight };
  }
  const parts = [weight && `weight ${signed(weight.change, 'kg')}`, ...changes.slice(0, 3).map((c) => `${c.label.toLowerCase()} ${signed(c.change, 'cm')}`)].filter(Boolean);
  return { status: 'steady', headline: 'Since you started tracking', detail: `${parts.join(', ')}.`, changes, weight };
}

/** Progress toward the target body weight, from the first logged weight. */
function goal(metrics, user) {
  const target = user?.goals?.targetWeight;
  const weights = [...metrics].filter((m) => m.weight).sort((a, b) => a.day.localeCompare(b.day));
  if (!target) return { status: 'no_data', headline: 'No target set', detail: 'Set a target weight on the Progress page to track it here.', percent: null };
  if (weights.length < 2) return { status: 'no_data', headline: `Target ${target} kg`, detail: 'Log your weight a couple of times to see progress.', percent: null };
  const start = weights[0].weight;
  const now = weights.at(-1).weight;
  const total = start - target;
  const percent = total === 0 ? 100 : Math.max(0, Math.min(100, Math.round(((start - now) / total) * 100)));
  const away = one(Math.abs(now - target));
  return {
    status: percent > 0 ? 'up' : Math.abs(now - target) > Math.abs(start - target) ? 'down' : 'steady',
    headline: `${percent}% of the way`,
    detail: `${start} kg → ${now} kg, target ${target} kg (${away} kg to go).`,
    percent,
  };
}

/** Nutrition adherence, from the nutrition trend module. */
function nutritionAdherence(nutrition) {
  const { adherence, loggedDays, goals } = nutrition;
  if (!loggedDays) return { status: 'no_data', headline: 'No meals logged this week', detail: 'Log meals to see how they match your goals.' };
  if (!goals.calories && !goals.protein) return { status: 'no_data', headline: `Logged ${loggedDays} of 7 days`, detail: 'Set daily goals on the Nutrition page to see adherence.' };
  const parts = [];
  if (adherence.protein != null) parts.push(`protein goal met on ${adherence.protein}% of logged days`);
  if (adherence.calories != null) parts.push(`calories within 10% on ${adherence.calories}%`);
  const scores = Object.values(adherence);
  const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  return {
    status: mean >= 70 ? 'up' : mean >= 40 ? 'steady' : 'down',
    headline: scores.length ? `${Math.round(mean)}% on target` : `Logged ${loggedDays} of 7 days`,
    detail: parts.length ? `This week: ${parts.join(', ')}.` : 'Log a couple more days to measure adherence.',
  };
}

function progressScorecard({ stats, metrics, user, nutrition }) {
  return {
    strength: strength(stats),
    consistency: consistency(stats),
    body: body(metrics),
    goal: goal(metrics, user),
    nutrition: nutritionAdherence(nutrition),
  };
}

module.exports = { progressScorecard };
