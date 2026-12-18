// Recovery intelligence: how ready each muscle group probably is, from the training a member has
// logged and their own daily check-in (soreness, energy, sleep).
//
// These are estimates and trends from logged data, not a medical assessment and not a measurement
// of muscle recovery. Every number comes with the reasons behind it.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Muscle groups the estimate covers (cardio is left out: it isn't a muscle to rest). */
const GROUPS = ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'LEGS', 'GLUTES', 'CORE'];

// Typical time before training the same muscles hard again. Bigger groups take longer.
const BASE_HOURS = { LEGS: 72, BACK: 60, GLUTES: 60, CHEST: 48, SHOULDERS: 48, BICEPS: 36, TRICEPS: 36, CORE: 24 };

const SORENESS_WORD = { 1: 'a little sore', 2: 'sore', 3: 'very sore' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const lower = (group) => group.toLowerCase();

const doneSets = (entry) => entry.sets.filter((s) => s.done && s.reps > 0).length;

/** Hours of rest a group probably needs after a session with `sets` hard sets for it. */
const hoursNeeded = (group, sets) => BASE_HOURS[group] * (sets >= 10 ? 1.25 : sets <= 3 ? 0.75 : 1);

/** Soreness from the most recent check-in, if it was today or yesterday (older soreness is stale). */
function currentSoreness(checkIn, today, addDays) {
  if (!checkIn || (checkIn.day !== today && checkIn.day !== addDays(today, -1))) return new Map();
  // Yesterday's soreness counts one level lower today.
  const fade = checkIn.day === today ? 0 : 1;
  return new Map(checkIn.soreness.map((s) => [s.group, Math.max(0, s.level - fade)]).filter(([, level]) => level > 0));
}

function groupStatus(group, sessions, soreness, now) {
  let last = null;
  let lastSets = 0;
  let sets7 = 0;
  for (const s of sessions) {
    const sets = s.entries.filter((e) => e.muscleGroup === group).reduce((n, e) => n + doneSets(e), 0);
    if (!sets) continue;
    const at = new Date(s.completedAt).getTime();
    if (now - at <= 7 * DAY) sets7 += sets;
    if (!last || at > last) {
      last = at;
      lastSets = sets;
    }
  }

  const sore = soreness.get(group) ?? 0;
  const reasons = [];
  let status = 'ready';
  let recovered = 100;
  let hoursSince = null;

  if (last) {
    hoursSince = Math.round((now - last) / HOUR);
    const needed = hoursNeeded(group, lastSets);
    recovered = Math.min(100, Math.round((hoursSince / needed) * 100));
    status = recovered >= 100 ? 'ready' : recovered >= 50 ? 'recovering' : 'rest';
    const ago = hoursSince < 48 ? `${hoursSince} hours ago` : `${Math.round(hoursSince / 24)} days ago`;
    reasons.push(`Last trained ${ago}, ${plural(lastSets, 'set')}. Usually needs about ${Math.round(needed)} hours.`);
  } else {
    reasons.push('Not trained in the last 4 weeks.');
  }

  if (sore >= 3) {
    status = 'rest';
    recovered = Math.min(recovered, 40);
  } else if (sore === 2 && status === 'ready') {
    status = 'recovering';
    recovered = Math.min(recovered, 70);
  }
  if (sore) reasons.push(`You said it feels ${SORENESS_WORD[sore]}.`);

  return { group, status, recovered, hoursSince, lastSets, sets7, soreness: sore, reasons };
}

/**
 * Recovery estimate for today.
 *
 * - sessions: the last 28 days of completed workouts ({ completedAt, entries: [{ muscleGroup, sets }] }).
 * - checkIns: the member's recent check-ins, newest first ({ day, energy, sleepHours, soreness }).
 * - today: the member's local date (YYYY-MM-DD); now: the current time; dayOf: a time's local date.
 */
function recoveryEstimate({ sessions, checkIns, today, now = Date.now(), addDays, dayOf = (d) => new Date(d).toISOString().slice(0, 10) }) {
  const latest = checkIns[0] ?? null;
  const checkIn = latest?.day === today ? latest : null;
  const soreness = currentSoreness(latest, today, addDays);
  const groups = GROUPS.map((g) => groupStatus(g, sessions, soreness, now));

  // Training load: hard sets this week against the weekly average of the three weeks before.
  const setsOf = (s) => s.entries.reduce((n, e) => n + (e.muscleGroup === 'CARDIO' ? 0 : doneSets(e)), 0);
  const acute = sessions.filter((s) => now - new Date(s.completedAt) <= 7 * DAY).reduce((n, s) => n + setsOf(s), 0);
  const older = sessions.filter((s) => now - new Date(s.completedAt) > 7 * DAY);
  const chronic = Math.round(older.reduce((n, s) => n + setsOf(s), 0) / 3);
  const ratio = chronic >= 10 ? Math.round((acute / chronic) * 10) / 10 : null;

  // Training frequency: days with a workout in the last 7, and days in a row up to today.
  const trainedDays = new Set(sessions.filter((s) => now - new Date(s.completedAt) <= 7 * DAY).map((s) => dayOf(s.completedAt)));
  let inARow = 0;
  for (let d = 0; d < 7; d += 1) {
    if (trainedDays.has(addDays(today, -d))) inARow += 1;
    else if (d > 0) break;
  }
  const lastWorkout = sessions.reduce((t, s) => Math.max(t, new Date(s.completedAt).getTime()), 0);
  const hoursSinceWorkout = lastWorkout ? (now - lastWorkout) / HOUR : null;

  // Readiness: starts at 80 and moves with each factor, so every point can be explained.
  let score = 80;
  const factors = [];
  const factor = (effect, label, detail, points) => {
    score += points;
    factors.push({ effect, label, detail });
  };

  if (checkIn?.energy) {
    const e = checkIn.energy;
    if (e >= 4) factor('up', 'Energy', `You rated your energy ${e} out of 5.`, (e - 3) * 7);
    else if (e <= 2) factor('down', 'Energy', `You rated your energy ${e} out of 5.`, (e - 3) * 8);
    else factor('neutral', 'Energy', 'You rated your energy 3 out of 5.', 0);
  }
  if (checkIn?.sleepHours != null) {
    const h = checkIn.sleepHours;
    if (h < 6) factor('down', 'Sleep', `${h} hours of sleep. Under 6 hours makes hard training feel harder.`, -15);
    else if (h < 7) factor('down', 'Sleep', `${h} hours of sleep, a little short of the 7 to 9 most adults need.`, -6);
    else factor('up', 'Sleep', `${h} hours of sleep.`, h >= 8 ? 5 : 2);
  }
  const sorest = Math.max(0, ...soreness.values());
  if (sorest >= 2) {
    const names = [...soreness].filter(([, l]) => l >= 2).map(([g]) => lower(g));
    factor('down', 'Soreness', `Sore: ${names.join(', ')}.`, sorest >= 3 ? -15 : -8);
  }
  if (ratio && ratio > 1.5) {
    factor('down', 'Training load', `${acute} hard sets this week, ${ratio}× your usual ${chronic}. A sudden jump is when fatigue builds up.`, -10);
  } else if (ratio) {
    factor('neutral', 'Training load', `${acute} hard sets this week, close to your usual ${chronic}.`, 0);
  }
  if (inARow >= 4) factor('down', 'Days in a row', `You've trained ${inARow} days in a row.`, -8);
  else if (trainedDays.size >= 6) factor('down', 'Frequency', `${trainedDays.size} training days in the last week.`, -6);
  if (hoursSinceWorkout !== null && hoursSinceWorkout < 12) factor('down', 'Last workout', 'You trained less than 12 hours ago.', -5);

  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 70 ? 'good' : score >= 45 ? 'moderate' : 'low';
  const label = { good: 'Good to train', moderate: 'Train, but lighter', low: 'Rest or move lightly' }[level];

  // How much the estimate has to go on.
  const sessionCount = sessions.length;
  const confidence = checkIn && sessionCount >= 3 ? 'high' : checkIn || sessionCount >= 3 ? 'medium' : 'low';

  return {
    score,
    level,
    label,
    confidence,
    factors,
    groups,
    load: { acuteSets: acute, usualSets: chronic, ratio, trainingDays7: trainedDays.size, daysInARow: inARow },
    checkIn,
    basedOn: { workouts: sessionCount, checkIn: !!checkIn },
  };
}

module.exports = { recoveryEstimate, GROUPS, BASE_HOURS };
