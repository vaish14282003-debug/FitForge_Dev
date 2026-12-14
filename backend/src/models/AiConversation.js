const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const aiMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 20000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// A chat with the AI fitness assistant. Private to the person who started it.
const aiConversationSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, maxlength: 80 },
    messages: { type: [aiMessageSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.user;
        return ret;
      },
    },
  }
);

aiConversationSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model('AiConversation', aiConversationSchema);
