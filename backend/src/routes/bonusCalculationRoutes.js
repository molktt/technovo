const express = require('express');
const auth = require('../middleware/auth');
const {
  getBonusCalculation,
  getBonusRules,
  createBonusRule,
  updateBonusRule,
  deleteBonusRule,
} = require('../controllers/bonusCalculationController');

const router = express.Router();

// Bonus calculation report — LEADER only
router.get('/calculation', auth.authenticate, auth.authorize('LEADER'), getBonusCalculation);

// Bonus rules CRUD — LEADER only
router.get('/rules', auth.authenticate, auth.authorize('LEADER'), getBonusRules);
router.post('/rules', auth.authenticate, auth.authorize('LEADER'), createBonusRule);
router.put('/rules/:id', auth.authenticate, auth.authorize('LEADER'), updateBonusRule);
router.delete('/rules/:id', auth.authenticate, auth.authorize('LEADER'), deleteBonusRule);

module.exports = router;
