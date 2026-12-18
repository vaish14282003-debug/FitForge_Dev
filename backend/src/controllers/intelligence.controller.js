// Today's intelligence for a member: recovery, progress and nutrition, each worked out by its own
// module (src/intelligence), and the decision engine's picks for today on top.
const CheckIn = require('../models/CheckIn');
const NutritionLog = require('../models/NutritionLog');
const BodyMetric = require('../models/BodyMetric');
const WorkoutSession = require('../models/WorkoutSession');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/roles');
const { dayKey, addDays } = require('../utils/dates');
const { findClient } = require('../utils/scope');
const { trainingStats } = require('../ai/context');
const { recoveryEstimate } = require('../intelligence/recovery');
const { nutritionTrends } = require('../intelligence/nutrition');
const { progressScorecard } = require('../intelligence/progress');
const { decideToday } = require('../intelligence/decision');

const DAY_MS = 24 * 60 * 60 * 1000;

const DISCLAIMER =
  'Estimates and trends from what you have logged. Not a medical assessment, and not a direct measurement of muscle recovery or body composition.';

const goalsOf = (user) => ({
  calories: user.nutritionGoals?.calories ?? null,
  protein: user.nutritionGoals?.protein ?? null,
  carbs: user.nutritionGoals?.carbs ?? null,
  fat: user.nutritionGoals?.fat ?? null,
  waterMl: user.nutritionGoals?.waterMl ?? null,
});

async function memberFor(req) {
  const { member: memberId } = req.valid.query;
  if (req.user.role === ROLES.MEMBER) return req.user;
  if (!memberId) throw ApiError.badRequest('Pick a member');
  return findClient(req.user, memberId);
}

async function getToday(req, res) {
  const member = await memberFor(req);
  const { tz } = req.valid.query;
  const now = Date.now();
  const today = dayKey(new Date(now), tz);

  const [sessions, checkIns, logs, metrics, stats] = await Promise.all([
    WorkoutSession.find({ member: member._id, completedAt: { $gte: new Date(now - 28 * DAY_MS) } }).select('completedAt entries').lean(),
    CheckIn.find({ member: member._id }).sort({ day: -1 }).limit(14),
    NutritionLog.find({ member: member._id, day: { $gte: addDays(today, -27), $lte: today } }).lean(),
    BodyMetric.find({ member: member._id }).sort({ day: -1 }).limit(52).lean(),
    trainingStats(member, { weeks: 12 }),
  ]);

  const recovery = recoveryEstimate({
    sessions,
    checkIns: checkIns.map((c) => c.toJSON()),
    today,
    now,
    addDays,
    dayOf: (date) => dayKey(new Date(date), tz),
  });
  const nutrition = nutritionTrends({ logs, goals: goalsOf(member), today, addDays });
  const progress = progressScorecard({ stats, metrics, user: member, nutrition });

  res.json({
    member: { id: member.id, name: member.name },
    day: today,
    today: decideToday({ recovery, progress, nutrition, stats }),
    recovery,
    progress,
    nutrition,
    disclaimer: DISCLAIMER,
  });
}

async function saveCheckIn(req, res) {
  const { day, ...values } = req.valid.body;
  const checkIn = await CheckIn.findOneAndUpdate(
    { member: req.user._id, day },
    { $set: values, $setOnInsert: { gym: req.user.gym, member: req.user._id, day } },
    { upsert: true, new: true, runValidators: true }
  );
  res.json({ checkIn });
}

module.exports = { getToday, saveCheckIn, DISCLAIMER };
