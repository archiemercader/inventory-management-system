const immudbClient = require('../config/immudb');
const { asyncHandler } = require('../middleware/errorHandler');

class ProductController {
  // POST /api/products - Add new product with verification
  createProduct = asyncHandler(async (req, res) => {
    const { sku, name, description, price, quantity, category, supplier } = req.validatedBody;

    // Check if product already exists
    const existingProduct = await immudbClient.get(`product:${sku}`);
    if (existingProduct) {
      return res.status(409).json({
        success: false,
        error: 'Product with this SKU already exists'
      });
    }

    const productData = {
      sku,
      name,
      description: description || '',
      price,
      quantity,
      category: category || '',
      supplier: supplier || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by: req.user.email
    };

    // Store product with verification
    const result = await immudbClient.verifiedSet(`product:${sku}`, productData);

    res.status(201).json({
      success: true,
      data: {
        ...productData,
        verification: {
          tx: result.tx,
          verified: true
        }
      }
    });
  });

  // GET /api/products/:sku - Get product with verification
  getProductBySku = asyncHandler(async (req, res) => {
    const { sku } = req.params;

    // Get product with verification
    const result = await immudbClient.verifiedGet(`product:${sku}`);

    if (!result) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    // Calculate current stock from transactions
    const transactions = await immudbClient.scan(`transaction:${sku}:`);
    let calculatedStock = result.value.quantity;

    if (transactions && transactions.length > 0) {
      calculatedStock = transactions.reduce((stock, txn) => {
        const change = txn.value.quantity_change;
        return stock + change;
      }, result.value.quantity);
    }

    res.json({
      success: true,
      data: {
        ...result.value,
        current_stock: calculatedStock,
        verification: {
          verified: result.verified,
          tx: result.tx
        }
      }
    });
  });

  // GET /api/products - List all products
  getAllProducts = asyncHandler(async (req, res) => {
    const products = await immudbClient.scan('product:');

    const productsWithStock = await Promise.all(
      products.map(async (item) => {
        const sku = item.value.sku;
        const transactions = await immudbClient.scan(`transaction:${sku}:`);

        let calculatedStock = item.value.quantity;
        if (transactions && transactions.length > 0) {
          calculatedStock = transactions.reduce((stock, txn) => {
            return stock + txn.value.quantity_change;
          }, item.value.quantity);
        }

        return {
          ...item.value,
          current_stock: calculatedStock
        };
      })
    );

    res.json({
      success: true,
      count: productsWithStock.length,
      data: productsWithStock
    });
  });

  // PUT /api/products/:sku - Update product
  updateProduct = asyncHandler(async (req, res) => {
    const { sku } = req.params;
    const updates = req.validatedBody;

    // Get existing product
    const existing = await immudbClient.get(`product:${sku}`);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    const updatedProduct = {
      ...existing,
      ...updates,
      sku, // Prevent SKU from being changed
      updated_at: new Date().toISOString(),
      updated_by: req.user.email
    };

    const result = await immudbClient.verifiedSet(`product:${sku}`, updatedProduct);

    res.json({
      success: true,
      data: {
        ...updatedProduct,
        verification: {
          tx: result.tx,
          verified: true
        }
      }
    });
  });

  // DELETE /api/products/:sku - Soft delete product
  deleteProduct = asyncHandler(async (req, res) => {
    const { sku } = req.params;

    const existing = await immudbClient.get(`product:${sku}`);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    // Soft delete by marking as deleted
    const deletedProduct = {
      ...existing,
      deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: req.user.email
    };

    await immudbClient.verifiedSet(`product:${sku}`, deletedProduct);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  });
}

module.exports = new ProductController();
