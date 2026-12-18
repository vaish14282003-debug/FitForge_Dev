// The decision engine: reads the recovery, progress and nutrition modules (each worked out
// separately) and turns them into at most three things to focus on today, each with its reasons
// and the modules it came from. Suggestions, not prescriptions: members and trainers decide.

const lower = (g) => g.toLowerCase();
const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** Muscle groups a plan day trains (cardio left out). */
const groupsOf = (day) => [...new Set(day.exercises.map((e) => e.exercise?.muscleGroup).filter((g) => g && g !== 'CARDIO'))];

/** The plan day after the last one done, as the built-in coach picks it. */
function nextPlanDay(stats) {
  const days = stats.plan?.days?.filter((d) => d.exercises.length) ?? [];
  if (!days.length) return null;
  const lastIndex = stats.lastWorkout ? days.findIndex((d) => d.name === stats.lastWorkout.dayName) : -1;
  const nextIndex = (lastIndex + 1) % days.length;
  // Other days to swap to, in plan order after the next one, leaving out the one just done.
  const later = days.filter((_, i) => i !== nextIndex && i !== lastIndex);
  later.sort((a, b) => ((days.indexOf(a) - nextIndex + days.length) % days.length) - ((days.indexOf(b) - nextIndex + days.length) % days.length));
  return { days, next: days[nextIndex], later };
}

function trainingDecision({ recovery, stats }) {
  const status = new Map(recovery.groups.map((g) => [g.group, g]));
  const lighter = recovery.level === 'moderate' ? ' Keep it lighter today: about 10% less weight or one set fewer per exercise.' : '';
  const why = recovery.factors.filter((f) => f.effect === 'down').map((f) => f.detail);

  if (recovery.level === 'low') {
    return {
      id: 'rest',
      kind: 'recover',
      title: 'Rest or move lightly today',
      detail: `Readiness is ${recovery.score}/100. A walk, stretching or mobility work will help more than a hard session.`,
      reasons: why.slice(0, 3),
      sources: ['recovery'],
      priority: 1,
    };
  }

  const plan = nextPlanDay(stats);
  if (plan) {
    const groups = groupsOf(plan.next);
    const resting = groups.filter((g) => status.get(g)?.status === 'rest');
    if (!resting.length) {
      return {
        id: 'train-plan',
        kind: 'train',
        title: `Today: ${plan.next.name}`,
        detail: `${groups.length ? `${list(groups.map(lower))} look${groups.length === 1 ? 's' : ''} ready.` : 'Next in your plan.'}${lighter}`,
        reasons: groups.map((g) => status.get(g)?.reasons[0]).filter(Boolean).slice(0, 2),
        sources: ['recovery', 'progress'],
        priority: 2,
      };
    }
    // The next day hits muscles that still need rest: is another day in the plan a better fit?
    const swap = plan.later.find((d) => groupsOf(d).every((g) => status.get(g)?.status !== 'rest'));
    return {
      id: swap ? 'swap-day' : 'train-light',
      kind: 'train',
      title: swap ? `Try ${swap.name} instead of ${plan.next.name}` : `Go easy on ${plan.next.name}`,
      detail: swap
        ? `Your ${list(resting.map(lower))} probably need${resting.length === 1 ? 's' : ''} more rest; ${swap.name} trains muscles that look ready.`
        : `Your ${list(resting.map(lower))} probably need${resting.length === 1 ? 's' : ''} more rest. Drop the weight, or skip those exercises today.`,
      reasons: resting.map((g) => status.get(g).reasons.at(-1)),
      sources: ['recovery', 'progress'],
      priority: 1,
    };
  }

  const ready = recovery.groups.filter((g) => g.status === 'ready').map((g) => lower(g.group));
  if (!ready.length) return null;
  return {
    id: 'train-ready',
    kind: 'train',
    title: 'Muscles that look ready',
    detail: `${list(ready.slice(0, 4))}${ready.length > 4 ? ' and more' : ''}.${lighter} Ask your trainer for a plan to make this specific.`,
    reasons: [],
    sources: ['recovery'],
    priority: 3,
  };
}

function nutritionDecision({ nutrition }) {
  const { averages, goals, loggedDays, remaining } = nutrition;
  if (loggedDays < 3) {
    return {
      id: 'log-food',
      kind: 'habit',
      title: 'Log your meals today',
      detail: `Food logged on ${loggedDays} of the last 7 days. A photo or a quick description is enough.`,
      reasons: [],
      sources: ['nutrition'],
      priority: 3,
    };
  }
  if (goals.protein && averages && averages.protein < goals.protein * 0.85) {
    return {
      id: 'protein',
      kind: 'nutrition',
      title: 'Add some protein today',
      detail: `You're averaging ${averages.protein} g against a ${goals.protein} g goal.${remaining.protein ? ` ${remaining.protein} g still open today.` : ''}`,
      reasons: [],
      sources: ['nutrition', 'progress'],
      priority: 2,
    };
  }
  if (goals.calories && averages && Math.abs(averages.calories - goals.calories) > goals.calories * 0.15) {
    const over = averages.calories > goals.calories;
    return {
      id: 'calories',
      kind: 'nutrition',
      title: over ? 'Calories running over your goal' : 'Calories running under your goal',
      detail: `About ${averages.calories} kcal a day against ${goals.calories} kcal.`,
      reasons: [],
      sources: ['nutrition'],
      priority: 3,
    };
  }
  return null;
}

/**
 * Up to three recommendations for today, most important first.
 * Inputs are the outputs of the separate modules plus the training stats (for the plan).
 */
function decideToday({ recovery, progress, nutrition, stats }) {
  const picks = [trainingDecision({ recovery, stats }), nutritionDecision({ nutrition })];

  if (stats.lastWorkout && progress.consistency.status === 'down') {
    picks.push({
      id: 'consistency',
      kind: 'habit',
      title: 'Get back to your usual rhythm',
      detail: progress.consistency.detail,
      reasons: [],
      sources: ['progress'],
      priority: 3,
    });
  }
  if (!recovery.checkIn) {
    picks.push({
      id: 'check-in',
      kind: 'habit',
      title: "Do today's check-in",
      detail: 'How you slept, your energy and anything sore. It takes 20 seconds and sharpens these suggestions.',
      reasons: [],
      sources: ['recovery'],
      priority: 4,
    });
  }

  return picks
    .filter(Boolean)
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 3);
}

module.exports = { decideToday };
