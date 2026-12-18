// Nutrition trend analysis: how regularly a member logs food, how their week compares with their
// goals and with the week before, and what is still open today. Only uses what the member logged
// (values that came from the food database and were confirmed by them), never invents numbers.

const round = (n) => Math.round(n);
const sum = (entries, key) => entries.reduce((n, e) => n + (e[key] || 0), 0);
const avg = (rows, key) => (rows.length ? rows.reduce((n, r) => n + r[key], 0) / rows.length : null);

/** Totals for one day's log. */
function dayTotals(log) {
  const entries = log?.entries ?? [];
  return {
    calories: round(sum(entries, 'calories')),
    protein: round(sum(entries, 'protein')),
    carbs: round(sum(entries, 'carbs')),
    fat: round(sum(entries, 'fat')),
    waterMl: log?.waterMl ?? 0,
    entries: entries.length,
  };
}

/**
 * - logs: the member's NutritionLog documents for the last 28 days.
 * - goals: { calories, protein, carbs, fat, waterMl } (each may be null).
 * - today: the member's local date; addDays: date helper.
 */
function nutritionTrends({ logs, goals, today, addDays }) {
  const byDay = new Map(logs.map((l) => [l.day, l]));
  const days = Array.from({ length: 28 }, (_, i) => {
    const day = addDays(today, i - 27);
    const totals = dayTotals(byDay.get(day));
    return { day, ...totals, logged: totals.entries > 0 };
  });
  const thisWeek = days.slice(-7);
  const lastWeek = days.slice(-14, -7);
  const logged = thisWeek.filter((d) => d.logged);
  // Today may not be finished, so averages use the days before it when there are enough.
  const complete = logged.filter((d) => d.day !== today);
  const sample = complete.length >= 2 ? complete : logged;
  const loggedLast = lastWeek.filter((d) => d.logged);

  // Weekly consistency: of the last 4 weeks, how many had food logged on 4 or more days.
  const weeks = [0, 1, 2, 3].map((w) => days.slice(w * 7, w * 7 + 7).filter((d) => d.logged).length);
  const consistentWeeks = weeks.filter((n) => n >= 4).length;

  const averages = sample.length
    ? { calories: round(avg(sample, 'calories')), protein: round(avg(sample, 'protein')), carbs: round(avg(sample, 'carbs')), fat: round(avg(sample, 'fat')) }
    : null;
  const lastAverages = loggedLast.length ? { calories: round(avg(loggedLast, 'calories')), protein: round(avg(loggedLast, 'protein')) } : null;

  // Adherence: share of logged days that landed near each goal.
  const adherence = {};
  if (goals.calories && sample.length) {
    adherence.calories = round((sample.filter((d) => Math.abs(d.calories - goals.calories) <= goals.calories * 0.1).length / sample.length) * 100);
  }
  if (goals.protein && sample.length) {
    adherence.protein = round((sample.filter((d) => d.protein >= goals.protein * 0.9).length / sample.length) * 100);
  }

  const todayTotals = days.at(-1);
  const remaining = {
    calories: goals.calories ? Math.max(0, goals.calories - todayTotals.calories) : null,
    protein: goals.protein ? Math.max(0, goals.protein - todayTotals.protein) : null,
  };

  // Plain-language findings, most useful first.
  const insights = [];
  if (!logged.length) {
    insights.push({ kind: 'habit', title: 'No meals logged this week', detail: 'Log what you eat on a few days to see your trends here.' });
  } else {
    insights.push({
      kind: logged.length >= 5 ? 'good' : 'habit',
      title: `Food logged on ${logged.length} of the last 7 days`,
      detail: loggedLast.length ? `The week before: ${loggedLast.length} of 7.` : 'Logging most days makes these trends reliable.',
    });
  }
  if (averages && goals.protein && sample.length >= 2) {
    const pct = round((averages.protein / goals.protein) * 100);
    insights.push({
      kind: pct >= 90 ? 'good' : 'watch',
      title: `Protein averaging ${averages.protein} g a day`,
      detail: `${pct}% of your ${goals.protein} g goal on the days you logged.`,
    });
  }
  if (averages && goals.calories && sample.length >= 2) {
    const diff = averages.calories - goals.calories;
    const near = Math.abs(diff) <= goals.calories * 0.1;
    insights.push({
      kind: near ? 'good' : 'watch',
      title: `Calories averaging ${averages.calories} kcal`,
      detail: near ? `Close to your ${goals.calories} kcal goal.` : `${Math.abs(diff)} kcal ${diff > 0 ? 'over' : 'under'} your ${goals.calories} kcal goal on average.`,
    });
  }
  if (averages && lastAverages && Math.abs(averages.protein - lastAverages.protein) >= 10) {
    const up = averages.protein > lastAverages.protein;
    insights.push({ kind: up ? 'good' : 'watch', title: `Protein ${up ? 'up' : 'down'} on last week`, detail: `${lastAverages.protein} g → ${averages.protein} g a day.` });
  }

  return {
    days: thisWeek,
    loggedDays: logged.length,
    loggedDaysLastWeek: loggedLast.length,
    consistentWeeks,
    averages,
    lastWeekAverages: lastAverages,
    adherence,
    goals,
    today: todayTotals,
    remaining,
    insights,
  };
}

module.exports = { nutritionTrends, dayTotals };
