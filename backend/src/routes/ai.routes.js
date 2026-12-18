const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const { authorize, authorizeAny } = require('../middleware/authorize');
const { PERMISSIONS: P } = require('../config/roles');
const schemas = require('../validators/ai.validator');
const controller = require('../controllers/ai.controller');

const router = Router();
router.use(authenticate);

// Paid AI answers cost money, so each person gets a budget of new answers per hour. The free
// built-in coach is not limited, nor is reading saved answers and conversations.
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => env.ai.rateLimit,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest || env.ai.engine === 'free',
  message: { message: "You've reached the hourly limit for the AI coach. Please try again later." },
});

const byId = validate({ params: schemas.idParam });

router.get('/status', controller.status);

// Plan explainer: anyone who can see the plan.
router.get('/plans/:id/explanation', byId, controller.getPlanExplanation);
router.post('/plans/:id/explanation', aiLimiter, byId, controller.explainPlan);

// Progress insights: members for themselves, trainers for their clients, owners for anyone.
const canReadProgress = authorizeAny(P.WORKOUT_LOG, P.CLIENTS_READ_ASSIGNED);
router.get('/progress', canReadProgress, validate({ query: schemas.memberQuery }), controller.getProgressInsights);
router.post('/progress', aiLimiter, canReadProgress, validate({ body: schemas.memberBody }), controller.analyseProgress);

// Fitness assistant: for people who train (members). Conversations are private to their owner.
const chatter = authorize(P.WORKOUT_LOG);
router.get('/conversations', chatter, controller.listConversations);
router.get('/conversations/:id', chatter, byId, controller.getConversation);
router.delete('/conversations/:id', chatter, byId, controller.deleteConversation);
// Reads a typed meal into foods and amounts (no nutrition numbers).
router.post('/meal', chatter, aiLimiter, validate({ body: schemas.meal }), controller.readMeal);
// Reads a meal photo into foods (no nutrition numbers), when the server has an engine that can see.
router.post('/meal-photo', chatter, aiLimiter, validate({ body: schemas.mealPhoto }), controller.readMealPhoto);
router.post('/chat', chatter, aiLimiter, validate({ body: schemas.chat }), controller.chat);

module.exports = router;
