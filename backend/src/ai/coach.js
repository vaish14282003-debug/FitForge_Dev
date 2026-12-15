// FitForge's built-in coach: free, instant answers worked out from the person's own data, with no
// AI model and no API key. It powers the AI features by default (AI_ENGINE=free), and stands in
// whenever a configured AI model can't be reached.
//
// Every number it states comes from the data; every suggestion follows simple, well-established
// training rules (rep ranges, progressive overload, weekly sets per muscle). It never gives medical
// advice and always defers to the trainer's plan.
const { GOAL_LABEL } = require('./context');

// ---- Small helpers ----

const GROUP_LABEL = {
  CHEST: 'chest',
  BACK: 'back',
  SHOULDERS: 'shoulders',
  BICEPS: 'biceps',
  TRICEPS: 'triceps',
  LEGS: 'legs',
  GLUTES: 'glutes',
  CORE: 'core',
  FULL_BODY: 'full body',
  CARDIO: 'cardio',
};
const GROUP_PURPOSE = {
  CHEST: 'pushing strength',
  BACK: 'pulling strength and posture',
  SHOULDERS: 'strong, stable shoulders',
  BICEPS: 'arm strength',
  TRICEPS: 'pressing lockout and arm size',
  LEGS: 'lower-body strength',
  GLUTES: 'hip power',
  CORE: 'a stable trunk that carries over to every lift',
  FULL_BODY: 'whole-body strength',
  CARDIO: 'heart and lung fitness',
};
const MAJOR_GROUPS = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS'];
const LOWER = ['LEGS', 'GLUTES'];
const COMPOUND = /squat|deadlift|bench|press|row|pull-?up|chin-?up|lunge|dip|clean|snatch|thrust|push-?up|lat pulldown/i;
const EQUIPMENT_LABEL = (e = '') => e.toLowerCase().replace('_', ' ');
const WITH_EQUIPMENT = {
  BARBELL: 'with a barbell',
  DUMBBELL: 'with dumbbells',
  MACHINE: 'on a machine',
  CABLE: 'on the cables',
  KETTLEBELL: 'with a kettlebell',
  BODYWEIGHT: 'with no equipment at all',
  BAND: 'with a resistance band',
};
// "the same leg muscles", "the same shoulder muscles".
const MUSCLE_ADJ = { LEGS: 'leg', SHOULDERS: 'shoulder', GLUTES: 'glute', FULL_BODY: 'full-body' };
const isCompound = (name) => COMPOUND.test(name || '');
/** Best swaps first: shared target muscles, then the same kind of movement, then other equipment. */
const swapOrder = (ex) => (a, b) => {
  const shared = (c) => (c.primaryMuscles || []).filter((m) => (ex?.primaryMuscles || []).includes(m)).length;
  const sameKind = (c) => Number(isCompound(c.name) === isCompound(ex?.name));
  const otherKit = (c) => Number(c.equipment !== ex?.equipment);
  return shared(b) - shared(a) || sameKind(b) - sameKind(a) || otherKit(b) - otherKit(a);
};

const label = (group) => GROUP_LABEL[group] ?? String(group || 'other').toLowerCase();
const muscles = (group) => `${MUSCLE_ADJ[group] ?? label(group)} muscles`;
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const round = (n, step = 1) => Math.round(n / step) * step;
const kg = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)} kg`;
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const daysSince = (date, today) => Math.round((new Date(today) - new Date(date)) / 86_400_000);
const firstName = (user) => (user?.name || '').split(' ')[0];

/** "8-12" → [8, 12]; "10" → [10, 10]; "AMRAP" or "30s" → null. */
function repRange(reps) {
  const text = String(reps).trim();
  if (/s(ec)?$|min|amrap|max/i.test(text)) return null;
  const nums = text.match(/\d+/g)?.map(Number);
  if (!nums?.length) return null;
  return [Math.min(...nums), Math.max(...nums)];
}

const zoneOf = (reps) => (reps <= 6 ? 'strength' : reps <= 12 ? 'muscle' : 'endurance');
const ZONE_LABEL = { strength: 'strength', muscle: 'muscle size and strength together', endurance: 'muscular endurance' };

// ---- Plan explainer ----

/** The numbers behind a plan: sets per muscle group, rep ranges, rest, exercise order. */
function analysePlan(plan) {
  const days = plan.days.map((d) => {
    const groupSets = {};
    let sets = 0;
    for (const e of d.exercises) {
      const g = e.exercise?.muscleGroup ?? 'OTHER';
      groupSets[g] = (groupSets[g] ?? 0) + e.sets;
      sets += e.sets;
    }
    const focus = Object.entries(groupSets)
      .sort((a, b) => b[1] - a[1])
      .filter(([, n], i) => i === 0 || n >= sets * 0.2)
      .slice(0, 3)
      .map(([g]) => g);
    return { name: d.name, exercises: d.exercises, sets, groupSets, focus };
  });

  const weekly = {};
  const frequency = {};
  for (const d of days) {
    for (const [g, n] of Object.entries(d.groupSets)) {
      weekly[g] = (weekly[g] ?? 0) + n;
      frequency[g] = (frequency[g] ?? 0) + 1;
    }
  }

  // Rep ranges of the strength work (core and cardio often use long or timed sets), weighted by
  // sets; the typical range ignores the odd outlier at either end.
  const ranges = [];
  let restTotal = 0;
  let restSets = 0;
  for (const e of days.flatMap((d) => d.exercises)) {
    const range = repRange(e.reps);
    if (range && !['CORE', 'CARDIO'].includes(e.exercise?.muscleGroup)) for (let i = 0; i < e.sets; i += 1) ranges.push(range);
    restTotal += (e.restSeconds ?? 90) * e.sets;
    restSets += e.sets;
  }
  const pick = (values, q) => values.sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * q))];
  const avgReps = ranges.length ? Math.round(ranges.reduce((n, r) => n + (r[0] + r[1]) / 2, 0) / ranges.length) : 10;
  const low = ranges.length ? pick(ranges.map((r) => r[0]), 0.1) : null;
  const high = ranges.length ? pick(ranges.map((r) => r[1]), 0.9) : null;
  const ranged = ranges.some((r) => r[1] > r[0]);

  const names = days.map((d) => d.name.toLowerCase());
  let split = 'split';
  if (names.length >= 2 && names.every((n) => /push|pull|leg/.test(n))) split = 'Push/Pull/Legs';
  else if (names.length >= 2 && names.every((n) => /upper|lower/.test(n))) split = 'Upper/Lower';
  else if (days.every((d) => Object.keys(d.groupSets).length >= 4)) split = 'full-body';
  else if (days.length === 1) split = 'single-day';

  return {
    days: days.filter((d) => d.exercises.length),
    allDays: days,
    weekly,
    frequency,
    exerciseCount: days.reduce((n, d) => n + d.exercises.length, 0),
    weekSets: days.reduce((n, d) => n + d.sets, 0),
    avgReps,
    low,
    high,
    ranged,
    avgRest: restSets ? round(restTotal / restSets, 5) : 90,
    split,
    zone: zoneOf(avgReps),
  };
}

function goalFit(stats, user) {
  const zone = ZONE_LABEL[stats.zone];
  const base = `With most sets around ${stats.avgReps} reps, this plan mainly builds ${zone}.`;
  if (!user) return `No personal goal applies here. ${base}`;
  const goal = user.fitnessGoal;
  if (!goal) return `${base} Set a goal on your Profile and this section will say how the plan serves it.`;
  const days = plural(stats.allDays.length, 'day');
  switch (goal) {
    case 'GET_STRONGER':
      return stats.zone === 'strength'
        ? `A strong fit for getting stronger: heavy sets of about ${stats.avgReps} reps are the most direct way to build strength.`
        : `Your goal is to get stronger. Sets of about ${stats.avgReps} reps build the muscle that strength grows from; if pure strength is the priority, ask your trainer about adding a few heavier sets of 3–6 reps on the big lifts.`;
    case 'BUILD_MUSCLE':
      return stats.zone === 'muscle'
        ? `A strong fit for building muscle: sets of about ${stats.avgReps} reps, ${stats.weekSets} working sets a week, are right in the range that drives growth.`
        : stats.zone === 'strength'
          ? `Your goal is to build muscle. This plan leans heavy (about ${stats.avgReps} reps), which builds strength; some 8–12 rep work, discussed with your trainer, would add more growth.`
          : `Your goal is to build muscle. Higher reps (about ${stats.avgReps}) still build muscle as long as each set ends close to failure.`;
    case 'LOSE_WEIGHT':
      return `Your goal is to lose weight. Lifting ${days} a week protects your muscle while you lose fat, so the weight that comes off is mostly fat. Pair it with a modest calorie deficit (track it on the Nutrition page) and plenty of daily steps.`;
    case 'IMPROVE_FITNESS':
      return stats.avgRest <= 75
        ? `Your goal is to improve fitness. Short rests (about ${stats.avgRest}s) keep your heart rate up, so these sessions build conditioning as well as strength.`
        : `Your goal is to improve fitness. This plan builds strength across ${days}; add one or two cardio sessions a week to build your conditioning too.`;
    case 'STAY_HEALTHY':
      return `Your goal is to stay healthy. Strength training ${days} a week across the major muscle groups meets the common guideline of at least two strength days, and is one of the best long-term health habits.`;
    default:
      return `Your goal: ${GOAL_LABEL[goal] ?? goal}. ${base}`;
  }
}

/** Gym-library swaps for the plan's exercises: same muscle group, different equipment. */
function alternativesFor(stats, library) {
  const used = new Set(stats.days.flatMap((d) => d.exercises.map((e) => e.exercise?.name)));
  const picks = [];
  const seen = new Set();
  // The first exercise of each day first (usually the main lift), then the rest.
  const order = [...stats.days.map((d) => d.exercises[0]), ...stats.days.flatMap((d) => d.exercises.slice(1))];
  for (const e of order) {
    const ex = e?.exercise;
    if (!ex?.name || seen.has(ex.name)) continue;
    seen.add(ex.name);
    // A big compound lift is only swapped for another compound lift (a squat for a leg press, not a leg curl).
    const candidates = library
      .filter((c) => c.muscleGroup === ex.muscleGroup && c.name !== ex.name && !used.has(c.name))
      .filter((c) => !isCompound(ex.name) || isCompound(c.name))
      .sort(swapOrder(ex));
    const swap = candidates[0];
    if (!swap) continue;
    const busy = ex.equipment && ex.equipment !== 'BODYWEIGHT' ? ` Handy when the ${EQUIPMENT_LABEL(ex.equipment)} station is busy.` : '';
    const how = WITH_EQUIPMENT[swap.equipment] ?? '';
    picks.push({ exercise: ex.name, swapFor: swap.name, reason: `Trains the same ${muscles(ex.muscleGroup)}${how ? ` ${how}` : ''}.${busy}` });
    if (picks.length === 4) break;
  }
  return picks;
}

function explainPlan({ plan, user = null, library = [] }) {
  const stats = analysePlan(plan);
  const often = Object.entries(stats.frequency).filter(([g, n]) => n >= 2 && g !== 'CARDIO').map(([g]) => label(g));
  const freq = often.length
    ? `You train ${list(often)} more than once a week, which helps them grow faster.`
    : 'Each muscle group gets one focused day a week, with plenty of time to recover before it is trained again.';

  const weeklyStructure = stats.days.map((d) => {
    const first = d.exercises[0]?.exercise?.name ?? 'the first exercise';
    const opener = COMPOUND.test(first) ? `, opening with ${first} while you're freshest` : `, starting with ${first}`;
    return {
      day: d.name,
      focus: cap(list(d.focus.map(label))),
      why: `Builds ${list([...new Set(d.focus.map((g) => GROUP_PURPOSE[g] ?? 'strength'))])}. ${plural(d.exercises.length, 'exercise')} and ${d.sets} sets${opener}.`,
    };
  });

  const principles = [];
  if (stats.low) {
    const range = stats.low === stats.high ? `${stats.low} reps` : `${stats.low}–${stats.high} reps`;
    const why = {
      strength: 'Low reps with heavy weight train your nervous system to recruit more muscle: the fastest route to raw strength.',
      muscle: 'Moderate reps give enough load and enough work per set to build muscle and strength together.',
      endurance: 'Higher reps build muscular endurance and suit learning technique with lighter weights.',
    }[stats.zone];
    principles.push({ title: cap(range), detail: `Most sets sit around ${stats.avgReps} reps. ${why}` });
  }
  principles.push(
    stats.avgRest >= 150
      ? { title: 'Long rests', detail: `About ${stats.avgRest}s between sets, so you can lift heavy again on every set.` }
      : stats.avgRest >= 60
        ? { title: 'Moderate rests', detail: `About ${stats.avgRest}s between sets balances recovery with keeping sessions short.` }
        : { title: 'Short rests', detail: `About ${stats.avgRest}s between sets keeps the pace and your heart rate up.` }
  );
  const openers = stats.days.map((d) => d.exercises[0]?.exercise?.name).filter((n) => n && COMPOUND.test(n));
  if (openers.length >= Math.ceil(stats.days.length / 2)) {
    principles.push({
      title: 'Big lifts first',
      detail: `Days open with compound lifts like ${list([...new Set(openers)].slice(0, 3))}, done while you're freshest, before smaller isolation work.`,
    });
  }
  const topGroups = Object.entries(stats.weekly)
    .filter(([g]) => g !== 'CARDIO')
    .sort((a, b) => b[1] - a[1]);
  if (topGroups.length) {
    const [g, n] = topGroups[0];
    principles.push({
      title: 'Weekly volume',
      detail: `${stats.weekSets} working sets a week, the most for ${label(g)} (${n}). Around 10–20 hard sets per muscle per week is a common target for growth.`,
    });
  }

  const progression = stats.ranged
    ? `Use double progression: keep the same weight until you reach ${stats.high} reps on every set, then add a little weight (about 2.5 kg on upper-body lifts, 5 kg on squats and deadlifts) and build back up from ${stats.low}. Log every set so FitForge can track it and spot your records.`
    : `When you complete every set with good form, add a little weight next session (about 2.5 kg on upper-body lifts, 5 kg on lower-body lifts). If you miss reps two sessions in a row, keep the weight and rest a little longer. Log every set so FitForge can spot your records.`;

  const firstLift = stats.days[0]?.exercises[0]?.exercise?.name;
  const tips = [
    firstLift ? `Warm up with one or two lighter sets of ${firstLift} before your working sets.` : 'Warm up with one or two lighter sets before your working sets.',
    `Use the rest timer in the workout logger: about ${stats.avgRest}s between sets.`,
  ];
  if (user && ['BUILD_MUSCLE', 'LOSE_WEIGHT', 'GET_STRONGER'].includes(user.fitnessGoal)) {
    tips.push('Include protein at every meal; the Nutrition page tracks it against your goal.');
  }
  tips.push('Sleep 7–9 hours: that is when the work you do here turns into muscle and strength.');

  return {
    summary: `${plan.name} is a ${stats.allDays.length}-day ${stats.split} plan with ${plural(stats.exerciseCount, 'exercise')} and about ${stats.weekSets} working sets a week. ${freq}`,
    goalFit: goalFit(stats, user),
    weeklyStructure,
    principles: principles.slice(0, 4),
    progression,
    alternatives: alternativesFor(stats, library),
    tips: tips.slice(0, 4),
  };
}

// ---- Training progress intelligence ----

/** Lifts with at least two workouts, with their change in estimated one-rep max. */
function liftTrends(stats) {
  return Object.entries(stats.lifts)
    .filter(([, l]) => l.sessions >= 2)
    .map(([name, l]) => ({
      name,
      ...l,
      change: Math.round((l.latest.estimate - l.first.estimate) * 10) / 10,
      pct: l.first.estimate ? (l.latest.estimate - l.first.estimate) / l.first.estimate : 0,
    }));
}

function balance(stats) {
  const entries = Object.entries(stats.groups).filter(([g, v]) => g !== 'CARDIO' && v.sets > 0);
  const mean = entries.reduce((n, [, v]) => n + v.sets, 0) / (entries.length || 1);
  return entries
    .sort((a, b) => b[1].sets - a[1].sets)
    .map(([g, v]) => {
      const ratio = v.sets / mean;
      const status = ratio < 0.6 ? 'low' : ratio > 1.6 ? 'high' : 'balanced';
      return { group: cap(label(g)), key: g, sets: v.sets, status, note: `${v.sets} sets${v.volume ? ` · ${Math.round(v.volume).toLocaleString('en')} kg` : ''}` };
    });
}

/** Weeks in a row, ending this week or last, with at least one workout. */
function streakOf(perWeek) {
  let i = perWeek.length - 1;
  if (perWeek[i] === 0) i -= 1; // this week may simply not have started yet
  let streak = 0;
  for (; i >= 0 && perWeek[i] > 0; i -= 1) streak += 1;
  return streak;
}

function weightTrend(stats, user) {
  if (stats.weights.length < 2) return null;
  const first = stats.weights[0];
  const last = stats.weights.at(-1);
  const change = Math.round((last.weight - first.weight) * 10) / 10;
  const target = user?.goals?.targetWeight;
  const toward = target ? Math.abs(last.weight - target) < Math.abs(first.weight - target) : null;
  return { first, last, change, target, toward };
}

function progressInsights({ stats, user = null, library = [] }) {
  // The last 4 weeks, or fewer for someone who started more recently.
  const firstWeek = stats.perWeek.findIndex((n) => n > 0);
  const recent = stats.perWeek.slice(-Math.max(1, Math.min(4, firstWeek < 0 ? 4 : stats.perWeek.length - firstWeek)));
  const perWeekRecent = recent.reduce((a, b) => a + b, 0) / recent.length;
  const activeWeeks = stats.perWeek.filter(Boolean).length;
  const streak = streakOf(stats.perWeek);
  const idle = stats.lastWorkout ? daysSince(stats.lastWorkout.date, stats.today) : null;
  const planDays = stats.plan?.days?.length || 3;

  let rating;
  if (stats.sessionCount < 4 || activeWeeks < 2) rating = 'getting_started';
  else if (perWeekRecent >= 3) rating = 'great';
  else if (perWeekRecent >= 2) rating = 'steady';
  else rating = 'patchy';

  const perWeekText = perWeekRecent.toFixed(1).replace(/\.0$/, '');
  let consistencyNote = `${perWeekText} workouts a week over the last ${plural(recent.length, 'week')} (${plural(stats.sessionCount, 'workout')} in ${stats.weeks} weeks).`;
  if (idle !== null && idle > 7) consistencyNote += ` Your last workout was ${idle} days ago.`;
  else if (streak >= 3) consistencyNote += ` You've trained ${streak} weeks in a row.`;

  const trends = liftTrends(stats);
  const improving = trends.filter((t) => t.change > 0).sort((a, b) => b.pct - a.pct);
  const stalled = trends.filter((t) => t.sessions >= 3 && t.change <= 0).sort((a, b) => b.sessions - a.sessions);
  const groups = balance(stats);
  const weight = weightTrend(stats, user);

  // Wins: real improvements, backed by numbers.
  const wins = improving.slice(0, 2).map((t) => ({
    title: `${t.name} up ${kg(t.change)}`,
    detail: `Estimated one-rep max went from ${kg(t.first.estimate)} to ${kg(t.latest.estimate)} over ${plural(t.sessions, 'workout')}; best set ${kg(t.best.weight)} × ${t.best.reps}.`,
  }));
  if (stats.prs.length) {
    const recentPrs = stats.prs.slice(-3).map((p) => `${p.exerciseName} ${kg(p.weight)} × ${p.reps}`);
    wins.push({ title: `${plural(stats.prs.length, 'personal record')}`, detail: `Most recent: ${list(recentPrs)}.` });
  }
  if (streak >= 3) wins.push({ title: `${streak}-week streak`, detail: `At least one workout every week for ${streak} weeks: consistency is what makes progress stick.` });
  if (weight?.toward) {
    wins.push({ title: 'Moving toward your target weight', detail: `${kg(weight.first.weight)} → ${kg(weight.last.weight)}, with ${kg(weight.target)} as your target.` });
  }

  // Watch-outs: what deserves attention.
  const watchouts = [];
  if (idle !== null && idle > 7) {
    watchouts.push({ title: `${idle} days since your last workout`, detail: 'Strength holds for a couple of weeks, but the sooner you are back, the easier it feels.' });
  }
  for (const t of stalled.slice(0, 1)) {
    watchouts.push({
      title: `${t.name} has stalled`,
      detail: `No gain in estimated one-rep max across ${t.sessions} workouts (${kg(t.first.estimate)} → ${kg(t.latest.estimate)}).`,
    });
  }
  const top = groups[0];
  const lowGroup = groups.find((g) => g.status === 'low' && MAJOR_GROUPS.includes(g.key));
  const missing = MAJOR_GROUPS.filter((g) => !stats.groups[g]?.sets);
  if (lowGroup && top) {
    watchouts.push({ title: `Little ${label(lowGroup.key)} work`, detail: `${lowGroup.sets} sets in ${stats.weeks} weeks, against ${top.sets} for ${label(top.key)}.` });
  } else if (missing.length && stats.sessionCount >= 3) {
    watchouts.push({ title: `No ${list(missing.map(label))} work logged`, detail: 'Training every major muscle group keeps you balanced and lowers injury risk.' });
  }
  if (weight && weight.toward === false) {
    watchouts.push({ title: 'Body weight moving away from your target', detail: `${kg(weight.first.weight)} → ${kg(weight.last.weight)}, target ${kg(weight.target)}. Check your daily calories on the Nutrition page.` });
  }

  // Next steps: concrete, numbered actions.
  const nextSteps = [];
  if (rating === 'patchy' || rating === 'getting_started') {
    nextSteps.push({
      title: `Aim for ${planDays} workouts a week`,
      detail: `${stats.plan ? `Your plan has ${plural(planDays, 'day')}; ` : ''}put them in your calendar like appointments so they happen.`,
    });
  }
  const best = improving[0];
  if (best) {
    const step = LOWER.includes(best.muscleGroup) ? 5 : 2.5;
    nextSteps.push({
      title: `Keep ${best.name} climbing`,
      detail: `You last did ${kg(best.latest.weight)} × ${best.latest.reps}. Next time, try ${best.latest.reps + 1} reps, or ${kg(best.latest.weight + step)} for ${best.latest.reps}.`,
    });
  }
  const plateau = stalled[0];
  if (plateau) {
    nextSteps.push({
      title: `Break the plateau on ${plateau.name}`,
      detail: `Drop to about ${kg(round(plateau.latest.weight * 0.9, 2.5))} for a week and build back up, or ask your trainer about a different rep range.`,
    });
  }
  const needs = lowGroup?.key ?? missing[0];
  if (needs) {
    const ideas = library.filter((e) => e.muscleGroup === needs).slice(0, 2).map((e) => e.name);
    nextSteps.push({
      title: `Add a few sets for ${label(needs)}`,
      detail: `Two to four extra sets a week${ideas.length ? `, for example ${list(ideas)},` : ''} would even things out. Check with your trainer first.`,
    });
  }
  if (!stats.weights.length && user && ['LOSE_WEIGHT', 'BUILD_MUSCLE'].includes(user.fitnessGoal)) {
    nextSteps.push({ title: 'Log your body weight weekly', detail: 'Same day, same time, on the Progress page, so you can see the trend against your goal.' });
  }
  if (nextSteps.length < 2) nextSteps.push({ title: 'Keep logging every set', detail: 'The more you log, the sharper these insights get.' });

  let headline;
  if (best && best.pct >= 0.03) headline = `${best.name} is up ${kg(best.change)}. Your training is working.`;
  else if (rating === 'great') headline = `Great consistency: ${plural(recent.reduce((a, b) => a + b, 0), 'workout')} in the last ${plural(recent.length, 'week')}.`;
  else if (rating === 'getting_started') headline = `A solid start: ${plural(stats.sessionCount, 'workout')} logged so far.`;
  else if (rating === 'patchy') headline = 'The work is there. Consistency is your next big win.';
  else headline = `Steady training: ${perWeekText} workouts a week.`;

  const trendText = trends.length
    ? ` ${improving.length} of ${plural(trends.length, 'tracked lift')} ${improving.length === 1 ? 'is' : 'are'} trending up.`
    : ' Log weights on your sets and the coach will track your strength too.';
  const focusText = top ? ` Most of your work went to ${label(top.key)} (${top.sets} sets).` : '';

  return {
    headline,
    summary: `You've logged ${plural(stats.sessionCount, 'workout')} in the last ${stats.weeks} weeks, averaging ${stats.avgMinutes} minutes each.${focusText}${trendText}`,
    consistency: { rating, note: consistencyNote },
    wins: wins.slice(0, 4),
    watchouts: watchouts.slice(0, 3),
    muscleBalance: groups.map(({ group, status, note }) => ({ group, status, note })),
    nextSteps: nextSteps.slice(0, 4),
  };
}

// ---- Fitness assistant (chat) ----

const GROUP_WORDS = [
  [/\b(chest|pecs?)\b/, 'CHEST'],
  [/\b(back|lats?)\b/, 'BACK'],
  [/\b(shoulders?|delts?)\b/, 'SHOULDERS'],
  [/\bbiceps?\b/, 'BICEPS'],
  [/\btriceps?\b/, 'TRICEPS'],
  [/\b(legs?|quads?|hamstrings?|calf|calves)\b/, 'LEGS'],
  [/\b(glutes?|bum|butt|hips?)\b/, 'GLUTES'],
  [/\b(core|abs|abdominals?|six.?pack)\b/, 'CORE'],
  [/\b(cardio|running|run|cycling|conditioning)\b/, 'CARDIO'],
];

// Words too common to identify an exercise ("back" would otherwise find "Back Squat").
const STOP = new Set(
  'back chest leg shoulder arm core glute bicep tricep exercis workout train training today week going good best some what give instead about much need tip should help have with your from this that more doe make like want could would can how my the for and next time going doing progress'.split(' ')
);

/** The exercise the message names: the longest library or logged name it contains. */
function findExercise(text, names) {
  const t = text.toLowerCase();
  const exact = names.filter((n) => t.includes(n.toLowerCase())).sort((a, b) => b.length - a.length)[0];
  if (exact) return exact;
  // Loose match: "bench" finds "Barbell Bench Press", "squats" finds "Back Squat".
  const words = t.match(/[a-z-]{4,}/g) || [];
  const stems = words.map((w) => w.replace(/(es|s)$/, '')).filter((w) => !STOP.has(w));
  const scored = names
    .map((n) => {
      const nw = n.toLowerCase().split(/\s+/);
      return { n, hits: stems.filter((s) => nw.some((w) => w.startsWith(s) && !['barbell', 'dumbbell', 'cable', 'machine'].includes(w))).length };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.n.length - b.n.length);
  return scored[0]?.n ?? null;
}

function prescription(e) {
  const load = e.weight ? ` @ ${kg(e.weight)}` : '';
  return `**${e.exercise?.name ?? 'Exercise'}**: ${e.sets} × ${e.reps}${load}, rest ${e.restSeconds ?? 90}s`;
}

function nextDay(stats) {
  const days = stats.plan?.days?.filter((d) => d.exercises.length) ?? [];
  if (!days.length) return null;
  const lastIndex = stats.lastWorkout ? days.findIndex((d) => d.name === stats.lastWorkout.dayName) : -1;
  return days[(lastIndex + 1) % days.length];
}

const SUGGESTIONS = `You can ask me things like:

- **What should I train today?**
- **How was my week?**
- **How is my bench press going?**
- **What can I do instead of squats?**
- **Give me some exercises for my back**
- **Tips for recovery** or **how much protein do I need?**`;

function reply({ message, user, stats, library }) {
  const text = message.toLowerCase();
  const name = firstName(user);
  const libraryNames = library.map((e) => e.name);
  const liftNames = Object.keys(stats.lifts);
  const has = (re) => re.test(text);

  // Safety first: pain and health questions go to people qualified to answer them.
  if (has(/\b(pain|painful|injur|hurt|dizz|faint|numb|sprain|strain|swollen|swelling|doctor|medication|pregnan|heart condition|blood pressure)/)) {
    return `I'm sorry you're dealing with that. **Please stop the exercise that causes it**, and speak to your trainer or a medical professional before training that area again. I'm a training coach, not a doctor, so I can't judge pain or health conditions.

In the meantime, you can still train the parts of your body that feel fine, as long as your trainer agrees.`;
  }

  if (has(/^\s*(hi+|hello|hey|yo|hiya|good (morning|afternoon|evening))\b/) && text.length < 30) {
    return `Hi${name ? ` ${name}` : ''}! I'm FitForge's built-in coach. I answer from **your own workouts** and your gym's exercise library.

${SUGGESTIONS}`;
  }
  if (has(/^\s*(thanks|thank you|thx|cheers|great|ok|okay|cool)\b/) && text.length < 30) {
    return `Any time${name ? `, ${name}` : ''}! Keep logging your sets and I'll keep an eye on your progress. 💪`;
  }

  // Swaps for an exercise.
  if (has(/\b(swap|alternative|replace|instead|substitute|busy|taken|don'?t have|no access)\b/)) {
    const target = findExercise(text, [...new Set([...libraryNames, ...liftNames])]);
    if (!target) {
      const planNames = [...new Set((stats.plan?.days ?? []).flatMap((d) => d.exercises.map((e) => e.exercise?.name)).filter(Boolean))];
      return `Which exercise would you like to swap? ${planNames.length ? `Your plan has ${list(planNames.slice(0, 6).map((n) => `**${n}**`))}.` : 'Tell me its name, for example "instead of squats".'}`;
    }
    const ex = library.find((e) => e.name === target);
    const group = ex?.muscleGroup ?? stats.lifts[target]?.muscleGroup;
    const options = library.filter((e) => e.muscleGroup === group && e.name !== target).sort(swapOrder(ex)).slice(0, 4);
    if (!options.length) return `I couldn't find another ${label(group)} exercise in your gym's library to swap **${target}** for. Your trainer can suggest one.`;
    return `Swaps for **${target}** that train the same ${muscles(group)}:

${options.map((o) => `- **${o.name}** (${EQUIPMENT_LABEL(o.equipment)})`).join('\n')}

Keep the same sets and reps, and pick a weight that leaves 1–2 reps in reserve. If it's a lasting change, let your trainer know so they can update your plan.`;
  }

  // Today's workout, from the plan rotation.
  if (has(/\b(today|tonight|tomorrow|next (workout|session|day)|what('?s| is) next|what should i (do|train|work)|which day)\b/)) {
    const day = nextDay(stats);
    if (!day) return "You don't have a workout plan yet. Ask your trainer to assign one, and I'll tell you which day is next each time.";
    const after = stats.lastWorkout ? ` Your last workout was **${stats.lastWorkout.dayName}** on ${stats.lastWorkout.date}, so next up is:` : ' Start with:';
    return `From **${stats.plan.name}**.${after}

**${day.name}**
${day.exercises.map((e) => `- ${prescription(e)}`).join('\n')}

Warm up with a couple of lighter sets of the first exercise. Open **Workouts** and press **Start workout** to log it.`;
  }

  // A specific lift.
  const lift = findExercise(text, liftNames);
  if (lift && !has(/\b(week|month)\b/)) {
    const l = stats.lifts[lift];
    const change = Math.round((l.latest.estimate - l.first.estimate) * 10) / 10;
    const step = LOWER.includes(l.muscleGroup) ? 5 : 2.5;
    const trend =
      l.sessions < 2
        ? `You've logged it once so far (${kg(l.latest.weight)} × ${l.latest.reps}). Log it again and I can show you the trend.`
        : change > 0
          ? `It's going well: your estimated one-rep max is up **${kg(change)}** (${kg(l.first.estimate)} → ${kg(l.latest.estimate)}) over ${plural(l.sessions, 'workout')}.`
          : `It has held steady at about **${kg(l.latest.estimate)}** estimated one-rep max over ${plural(l.sessions, 'workout')}. Plateaus are normal; small changes break them.`;
    return `**${lift}**

${trend}

- Last time: **${kg(l.latest.weight)} × ${l.latest.reps}** (${l.latest.date})
- Best set: **${kg(l.best.weight)} × ${l.best.reps}** (${l.best.date})
- Next time: try **${l.latest.reps + 1} reps**, or **${kg(l.latest.weight + step)} × ${l.latest.reps}**${change <= 0 && l.sessions >= 3 ? `\n- To break the plateau: drop to about **${kg(round(l.latest.weight * 0.9, 2.5))}** for a week, then build back up` : ''}`;
  }
  const known = findExercise(text, libraryNames);
  if (known && !has(/\b(week|month|progress)\b/)) {
    const ex = library.find((e) => e.name === known);
    return `You haven't logged **${known}** in the last ${stats.weeks} weeks. It's a ${label(ex.muscleGroup)} exercise (${EQUIPMENT_LABEL(ex.equipment)}), good for ${GROUP_PURPOSE[ex.muscleGroup] ?? 'strength'}.

You'll find it in the exercise library; ask your trainer if you'd like it added to your plan.`;
  }

  // Personal records.
  if (has(/\b(prs?|records?|personal best|pbs?)\b/)) {
    if (!stats.prs.length) return `No personal records in the last ${stats.weeks} weeks yet. When you beat your best weight for a number of reps, FitForge marks it automatically. Try adding one rep to your top set next time!`;
    return `Your recent personal records 🏆

${stats.prs.slice(-6).reverse().map((p) => `- **${p.exerciseName}**: ${kg(p.weight)} × ${p.reps} (${p.date})`).join('\n')}

That's ${plural(stats.prs.length, 'record')} in the last ${stats.weeks} weeks.`;
  }

  // Body weight.
  if (has(/\b(body ?weight|weigh|lose weight|losing weight|fat loss|gain weight|bmi|scale)\b/)) {
    const w = weightTrend(stats, user);
    if (!w) return `I need at least two body-weight entries to show a trend. Log your weight weekly on the **Progress** page (same day, same time of day).`;
    const dir = w.change === 0 ? 'unchanged' : `${w.change > 0 ? 'up' : 'down'} ${kg(Math.abs(w.change))}`;
    return `Your body weight is **${dir}**: ${kg(w.first.weight)} on ${w.first.day} → ${kg(w.last.weight)} on ${w.last.day}.${w.target ? ` Your target is ${kg(w.target)}${w.toward ? ', and you are moving toward it. 👏' : '.'}` : ''}

- Weight changes mostly come from food: track calories and protein on the **Nutrition** page
- Aim for slow, steady change (about 0.25–0.5 kg a week)
- Keep lifting so the weight you lose is fat, not muscle`;
  }

  // A muscle group.
  const groupHit = GROUP_WORDS.find(([re]) => re.test(text));
  if (groupHit && !has(/\b(week|progress)\b/)) {
    const g = groupHit[1];
    const done = stats.groups[g]?.sets ?? 0;
    const ideas = library.filter((e) => e.muscleGroup === g).slice(0, 6);
    return `**${cap(label(g))}**: you've done ${plural(done, 'set')} in the last ${stats.weeks} weeks.${done === 0 ? ' Time to give it some attention!' : ''}

${ideas.length ? `Exercises in your gym's library:\n\n${ideas.map((e) => `- **${e.name}** (${EQUIPMENT_LABEL(e.equipment)})`).join('\n')}` : ''}

${g === 'CARDIO' ? 'Two or three 20–30 minute sessions a week is a good target for heart health.' : `Around 10–20 hard sets per muscle group a week is a common target for growth. Ask your trainer before changing your plan.`}`;
  }

  // Weekly progress.
  if (has(/\b(week|progress|how am i|how'?m i|doing|consisten|stats|summary|month|overview|improv)\b/)) {
    if (!stats.sessionCount) return `You haven't logged any workouts in the last ${stats.weeks} weeks yet. Start one from **Workouts** and I'll track everything from there.`;
    const thisWeek = stats.perWeek.at(-1);
    const lastWeek = stats.perWeek.at(-2) ?? 0;
    const trends = liftTrends(stats);
    const up = trends.filter((t) => t.change > 0).sort((a, b) => b.change - a.change);
    const groups = balance(stats);
    return `Here's how you're doing${name ? `, ${name}` : ''}:

- **This week:** ${plural(thisWeek, 'workout')} (last week: ${lastWeek})
- **Last ${stats.weeks} weeks:** ${plural(stats.sessionCount, 'workout')}, about ${stats.avgMinutes} min each
${up.length ? `- **Getting stronger:** ${list(up.slice(0, 3).map((t) => `${t.name} (+${kg(t.change)})`))}\n` : ''}${stats.prs.length ? `- **Records:** ${plural(stats.prs.length, 'personal record')}\n` : ''}${groups.length ? `- **Most trained:** ${label(groups[0].key)} (${groups[0].sets} sets)${groups.at(-1).status === 'low' ? `; least: ${label(groups.at(-1).key)} (${groups.at(-1).sets})` : ''}\n` : ''}
For the full picture, press **Analyse my progress** on the **Progress** page.`;
  }

  // The plan.
  if (has(/\b(plan|program|programme|routine|split|schedule)\b/)) {
    if (!stats.plan) return "You don't have a workout plan yet. Ask your trainer to assign one.";
    const p = analysePlan(stats.plan);
    return `**${stats.plan.name}**: a ${p.allDays.length}-day ${p.split} plan, about ${p.weekSets} sets a week.

${p.days.map((d) => `- **${d.name}**: ${list(d.focus.map(label))} (${plural(d.exercises.length, 'exercise')})`).join('\n')}

Press **Explain this plan** on the **Workouts** page for the reasons behind it.`;
  }

  if (has(/\b(rest day|recover|recovery|sore|soreness|doms|sleep|tired|fatigue|overtrain)/)) {
    return `Recovery is where the progress actually happens:

- **Sleep 7–9 hours**: the single biggest recovery tool
- **Rest days**: give a muscle group about 48 hours before training it hard again
- **Soreness** after a new exercise is normal and fades in 2–3 days; light movement helps
- **Eat enough protein** and drink plenty of water
- Feeling run down for more than a week? Take a lighter week and tell your trainer`;
  }

  if (has(/\b(protein|eat|eating|diet|food|calorie|calories|meal|nutrition|carbs?|supplement|creatine|macro)/)) {
    return `Some general guidelines (not medical advice):

- **Protein:** about 1.6–2.2 g per kg of body weight a day suits most people who lift, spread over your meals
- **Calories:** a small surplus builds muscle; a small deficit loses fat
- **Carbs** fuel hard training; eat some a few hours before your workout
- **Water:** drink regularly through the day, more on training days

Track it all on the **Nutrition** page. For special diets or health conditions, talk to a doctor or registered dietitian.`;
  }

  if (has(/\b(warm ?up|warming up|stretch|mobility)/)) {
    return `A good warm-up takes 5–10 minutes:

- **3–5 minutes** of easy cardio to raise your body temperature
- **Dynamic moves** for the joints you'll use (arm circles, leg swings, hip openers)
- **1–2 lighter sets** of your first exercise before your working sets

Save long static stretches for after your workout.`;
  }

  if (has(/\b(motivat|lazy|skip|don'?t feel like|bored)/)) {
    return `Everyone has those days. A few things that help:

- **Shrink it:** commit to just the first exercise; you'll usually keep going
- **Schedule it** like an appointment
- **Look back:** you've logged ${plural(stats.sessionCount, 'workout')} in the last ${stats.weeks} weeks. That counts!
- **Chase a small win:** one more rep than last time`;
  }

  return `I'm FitForge's built-in coach. I answer from your workouts, your plan and your gym's exercise library, but I didn't quite catch that one.

${SUGGESTIONS}`;
}

module.exports = { explainPlan, progressInsights, reply, analysePlan };
