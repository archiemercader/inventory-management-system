const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { validate, transactionSchema } = require('../middleware/validation');
const { apiKeyAuth } = require('../middleware/auth');

// All inventory routes require API key authentication
router.use(apiKeyAuth);

// Inventory transaction routes
router.post('/transaction', validate(transactionSchema), inventoryController.createTransaction);
router.get('/history/:sku', inventoryController.getHistory);
router.get('/snapshot', inventoryController.getSnapshot);
router.get('/low-stock', inventoryController.getLowStock);

module.exports = router;
