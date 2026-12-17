const Joi = require('joi');

const objectId = Joi.string().hex().length(24);

module.exports = {
  idParam: Joi.object({ id: objectId.required() }),
  // Trainers and owners name the member; members always get their own.
  memberQuery: Joi.object({ member: objectId }),
  memberBody: Joi.object({ member: objectId }),
  meal: Joi.object({ text: Joi.string().trim().min(1).max(200).required() }),
  chat: Joi.object({
    message: Joi.string().trim().min(1).max(2000).required(),
    conversationId: objectId,
  }),
};
