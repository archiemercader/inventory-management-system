const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');
const { apiKeyAuth } = require('../middleware/auth');

// All audit routes require API key authentication
router.use(apiKeyAuth);

// Audit and verification routes
router.get('/verify/:transaction_id', auditController.verifyTransaction);
router.get('/product/:sku', auditController.getProductAuditTrail);
router.get('/integrity-check', auditController.integrityCheck);
router.get('/timeline', auditController.getAuditTimeline);

module.exports = router;
