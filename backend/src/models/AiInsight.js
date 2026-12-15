const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

// A saved AI answer, so opening the page again doesn't regenerate (or pay for) the same answer.
// kind "plan": a plan explanation, valid while the plan is unchanged (version = plan.updatedAt).
// kind "progress": progress insights for one member, kept until they ask for a fresh one.
const aiInsightSchema = new mongoose.Schema(
  {
    gym: { type: ObjectId, ref: 'Gym', required: true },
    kind: { type: String, enum: ['plan', 'progress'], required: true },
    // The plan or the member this is about.
    subject: { type: ObjectId, required: true },
    // Plan explanations mention the reader's own goal, so members each get their own; staff share one (null).
    viewer: { type: ObjectId, default: null },
    version: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    // Which engine wrote it: the built-in coach (free), a local model (ollama) or Claude.
    engine: { type: String, enum: ['free', 'ollama', 'claude'], default: 'claude' },
    // Older sample answers from the retired demo mode; never shown again.
    demo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

aiInsightSchema.index({ kind: 1, subject: 1, viewer: 1 }, { unique: true });

module.exports = mongoose.model('AiInsight', aiInsightSchema);
