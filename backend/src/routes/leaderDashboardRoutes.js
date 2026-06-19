const express = require('express');
const auth = require('../middleware/auth');
const { getLeaderDashboard } = require('../controllers/leaderDashboardController');

const router = express.Router();

router.get('/dashboard', auth.authenticate, auth.authorize('LEADER'), getLeaderDashboard);

module.exports = router;
