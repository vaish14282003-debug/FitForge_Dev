const Joi = require('joi');
const { SORE_GROUPS } = require('../models/CheckIn');

const objectId = Joi.string().hex().length(24);
const day = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);
const tz = Joi.number().integer().min(-840).max(840).default(0);

const query = Joi.object({ member: objectId, tz });
const checkIn = Joi.object({
  day: day.required(),
  energy: Joi.number().integer().min(1).max(5).allow(null).default(null),
  sleepHours: Joi.number().min(0).max(16).precision(1).allow(null).default(null),
  soreness: Joi.array()
    .items(Joi.object({ group: Joi.string().valid(...SORE_GROUPS).required(), level: Joi.number().integer().min(1).max(3).required() }))
    .max(SORE_GROUPS.length)
    .unique('group')
    .default([]),
});

module.exports = { query, checkIn };
