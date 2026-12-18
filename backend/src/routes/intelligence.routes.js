const { Router } = require('express');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const { authorize, authorizeAny } = require('../middleware/authorize');
const { PERMISSIONS: P } = require('../config/roles');
const schemas = require('../validators/intelligence.validator');
const controller = require('../controllers/intelligence.controller');

const router = Router();
router.use(authenticate);

// Members see their own; trainers their clients' (?member=); owners anyone in the gym.
router.get('/', authorizeAny(P.WORKOUT_LOG, P.CLIENTS_READ_ASSIGNED), validate({ query: schemas.query }), controller.getToday);
// Only members check in, for themselves.
router.put('/check-in', authorize(P.WORKOUT_LOG), validate({ body: schemas.checkIn }), controller.saveCheckIn);

module.exports = router;
