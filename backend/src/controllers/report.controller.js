const Attendance = require('../models/Attendance');
const Booking = require('../models/Booking');
const GymClass = require('../models/GymClass');
const Membership = require('../models/Membership');
const User = require('../models/User');
const WorkoutSession = require('../models/WorkoutSession');
const WorkoutPlan = require('../models/WorkoutPlan');
const NutritionLog = require('../models/NutritionLog');
const { ROLES } = require('../config/roles');
const { dayKey, addDays } = require('../utils/dates');

/**
 * One CSV cell. Quotes everything, doubles quotes, and defuses values a spreadsheet would run as a
 * formula (=, +, -, @), since names and notes are typed by users.
 */
function cell(value) {
  let text = value == null ? '' : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function sendCsv(res, name, header, rows) {
  const body = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` });
  // The BOM makes Excel read ₹ and other non-ASCII characters correctly.
  res.send(`﻿${body}\r\n`);
}

const range = (q) => {
  const to = q.to ?? dayKey(new Date(), q.tz);
  return { from: q.from ?? addDays(to, -29), to };
};

async function membersCsv(req, res) {
  const today = dayKey(new Date(), req.valid.query.tz);
  const [members, memberships] = await Promise.all([
    User.find({ gym: req.user.gym, role: ROLES.MEMBER }).populate('trainer', 'name').sort({ name: 1 }).lean(),
    Membership.find({ gym: req.user.gym, cancelledAt: null }).sort({ endDate: -1 }).lean(),
  ]);
  const latest = new Map();
  for (const m of memberships) if (!latest.has(m.member.toString())) latest.set(m.member.toString(), m);
  sendCsv(
    res,
    `members-${today}.csv`,
    ['Name', 'Email', 'Phone', 'Active account', 'Trainer', 'Membership', 'Membership ends', 'Membership status', 'Joined'],
    members.map((u) => {
      const m = latest.get(u._id.toString());
      const status = !m ? 'None' : m.startDate > today ? 'Upcoming' : m.endDate < today ? 'Expired' : 'Active';
      return [u.name, u.email, u.phone ?? '', u.isActive ? 'Yes' : 'No', u.trainer?.name ?? '', m?.planName ?? '', m?.endDate ?? '', status, dayKey(u.createdAt)];
    })
  );
}

async function paymentsCsv(req, res) {
  const { from, to } = range(req.valid.query);
  const tz = req.valid.query.tz;
  const memberships = await Membership.find({ gym: req.user.gym, cancelledAt: null, startDate: { $lte: to }, endDate: { $gte: from } })
    .populate('member', 'name email')
    .sort({ startDate: 1 })
    .lean();
  sendCsv(
    res,
    `payments-${from}-to-${to}.csv`,
    ['Member', 'Email', 'Plan', 'Price (INR)', 'Starts', 'Ends', 'Payment status', 'Method', 'Reference', 'Paid on'],
    memberships.map((m) => [
      m.member?.name ?? '',
      m.member?.email ?? '',
      m.planName,
      m.price,
      m.startDate,
      m.endDate,
      m.payment.status,
      m.payment.method ?? '',
      m.payment.reference ?? '',
      m.payment.paidAt ? dayKey(m.payment.paidAt, tz) : '',
    ])
  );
}

async function attendanceCsv(req, res) {
  const { from, to } = range(req.valid.query);
  const visits = await Attendance.find({ gym: req.user.gym, day: { $gte: from, $lte: to } }).populate('member', 'name email').sort({ day: 1, checkedInAt: 1 }).lean();
  sendCsv(
    res,
    `attendance-${from}-to-${to}.csv`,
    ['Date', 'Checked in at', 'Member', 'Email', 'Method'],
    visits.map((v) => [v.day, v.checkedInAt, v.member?.name ?? '', v.member?.email ?? '', v.method === 'QR' ? 'QR scan' : 'Front desk'])
  );
}

/** How each trainer is doing over the period: clients, sessions, classes, reviews and client attendance. */
async function trainerPerformance(req, res) {
  const { from, to } = range(req.valid.query);
  const tz = req.valid.query.tz;
  const start = new Date(`${from}T00:00:00Z`).getTime() + tz * 60 * 1000;
  const end = new Date(`${addDays(to, 1)}T00:00:00Z`).getTime() + tz * 60 * 1000;
  const window = { $gte: new Date(start), $lt: new Date(end) };
  const days = Math.round((end - start) / 86400000);

  const trainers = await User.find({ gym: req.user.gym, role: ROLES.TRAINER }).select('name email avatarKey isActive').sort({ name: 1 });
  const rows = await Promise.all(
    trainers.map(async (trainer) => {
      const clients = await User.find({ gym: req.user.gym, role: ROLES.MEMBER, trainer: trainer._id, isActive: true }).distinct('_id');
      const [bookings, classes, reviews, logged, visits, activePlans] = await Promise.all([
        Booking.find({ trainer: trainer._id, startsAt: window }).select('status').lean(),
        GymClass.find({ trainer: trainer._id, cancelledAt: null, startsAt: window }).select('attendees capacity').lean(),
        WorkoutSession.countDocuments({ 'review.reviewedBy': trainer._id, 'review.reviewedAt': window }),
        WorkoutSession.countDocuments({ member: { $in: clients }, completedAt: window }),
        Attendance.countDocuments({ member: { $in: clients }, day: { $gte: from, $lte: to } }),
        WorkoutPlan.countDocuments({ createdBy: trainer._id, 'assignedTo.0': { $exists: true } }),
      ]);
      const count = (s) => bookings.filter((b) => b.status === s).length;
      const seats = classes.reduce((n, c) => n + c.capacity, 0);
      return {
        trainer,
        clients: clients.length,
        activePlans,
        sessions: { completed: count('COMPLETED'), noShow: count('NO_SHOW'), cancelled: count('CANCELLED'), upcoming: count('BOOKED') },
        classes: { taught: classes.length, fillRate: seats ? Math.round((classes.reduce((n, c) => n + c.attendees.length, 0) / seats) * 100) : null },
        reviewsGiven: reviews,
        clientWorkouts: logged,
        // Average gym visits per client per week over the period.
        clientVisitsPerWeek: clients.length ? Math.round((visits / clients.length / (days / 7)) * 10) / 10 : null,
      };
    })
  );
  res.json({ from, to, trainers: rows });
}

/**
 * How well food logging works across the gym: the success measures for meal logging.
 * - completion: meals started (photo or description) that ended up saved.
 * - portionsConfirmed: of the portions FitForge asked about, how many members answered rather than
 *   leaving the typical portion. Confirmed entries are the accurate ones.
 * - photoGuessKept: photo entries where the first guess was right.
 * - consistency: of the members who logged, how many logged on 4+ days a week on average.
 */
async function nutritionLogging(req, res) {
  const { from, to } = range(req.valid.query);
  const logs = await NutritionLog.find({ gym: req.user.gym, day: { $gte: from, $lte: to } }).select('member day attempts entries').lean();
  const weeks = Math.max(1, (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / (7 * 86400000) + 1 / 7);

  let attempts = 0;
  let started = 0;
  let asked = 0;
  let confirmed = 0;
  let photos = 0;
  let kept = 0;
  let entries = 0;
  const bySource = { photo: 0, describe: 0, manual: 0, list: 0, other: 0 };
  const daysByMember = new Map();
  for (const log of logs) {
    attempts += log.attempts || 0;
    for (const e of log.entries) {
      entries += 1;
      bySource[e.source ?? 'other'] += 1;
      if (e.source === 'photo' || e.source === 'describe') started += 1;
      if (e.portionsAsked) {
        asked += e.portionsAsked;
        confirmed += e.portionsConfirmed || 0;
      }
      if (e.source === 'photo' && e.photoGuessKept !== null && e.photoGuessKept !== undefined) {
        photos += 1;
        if (e.photoGuessKept) kept += 1;
      }
    }
    if (log.entries.length) {
      const key = String(log.member);
      daysByMember.set(key, (daysByMember.get(key) || 0) + 1);
    }
  }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  const loggers = daysByMember.size;
  const consistent = [...daysByMember.values()].filter((d) => d / weeks >= 4).length;

  res.json({
    from,
    to,
    members: await User.countDocuments({ gym: req.user.gym, role: ROLES.MEMBER, isActive: true }),
    loggers,
    entries,
    bySource,
    completion: pct(Math.min(started, attempts), attempts),
    portionsConfirmed: pct(confirmed, asked),
    photoGuessKept: pct(kept, photos),
    consistency: pct(consistent, loggers),
    avgDaysPerWeek: loggers ? Math.round(([...daysByMember.values()].reduce((a, b) => a + b, 0) / loggers / weeks) * 10) / 10 : null,
  });
}

module.exports = { membersCsv, paymentsCsv, attendanceCsv, trainerPerformance, nutritionLogging, cell };
