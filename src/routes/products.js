const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { validate, productSchema } = require('../middleware/validation');
const { apiKeyAuth } = require('../middleware/auth');

// All product routes require API key authentication
router.use(apiKeyAuth);

// Product routes
router.post('/', validate(productSchema), productController.createProduct);
router.get('/', productController.getAllProducts);
router.get('/:sku', productController.getProductBySku);
router.put('/:sku', validate(productSchema), productController.updateProduct);
router.delete('/:sku', productController.deleteProduct);

module.exports = router;
