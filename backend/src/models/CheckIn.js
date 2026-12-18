const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const SORE_GROUPS = ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'LEGS', 'GLUTES', 'CORE'];

// A member's daily recovery check-in: how they feel, as they report it. One per member per day;
// checking in again that day updates it. Self-reported, so it's used as a signal, not a fact.
const checkInSchema = new mongoose.Schema(
  {
    gym: { type: ObjectId, ref: 'Gym', required: true },
    member: { type: ObjectId, ref: 'User', required: true },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    // 1 (drained) to 5 (full of energy).
    energy: { type: Number, min: 1, max: 5, default: null },
    // Optional: not everyone tracks sleep.
    sleepHours: { type: Number, min: 0, max: 16, default: null },
    // Only the groups that feel sore: 1 a little, 2 sore, 3 very sore.
    soreness: {
      type: [{ _id: false, group: { type: String, enum: SORE_GROUPS, required: true }, level: { type: Number, min: 1, max: 3, required: true } }],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.gym;
        return ret;
      },
    },
  }
);

checkInSchema.index({ member: 1, day: -1 }, { unique: true });

module.exports = mongoose.model('CheckIn', checkInSchema);
module.exports.SORE_GROUPS = SORE_GROUPS;
