const immudbClient = require('../config/immudb');
const { asyncHandler } = require('../middleware/errorHandler');
const { v4: uuidv4 } = require('uuid');

class InventoryController {
  // POST /api/inventory/transaction - Record inventory transaction with verification
  createTransaction = asyncHandler(async (req, res) => {
    const { sku, type, quantity, reason } = req.validatedBody;

    // Verify product exists
    const product = await immudbClient.verifiedGet(`product:${sku}`);
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    // Calculate quantity change based on transaction type
    let quantityChange = 0;
    switch (type) {
      case 'IN':
        quantityChange = quantity;
        break;
      case 'OUT':
        quantityChange = -quantity;
        break;
      case 'ADJUSTMENT':
        // For adjustment, quantity can be positive or negative
        quantityChange = quantity;
        break;
    }

    // Check for negative stock
    const currentTransactions = await immudbClient.scan(`transaction:${sku}:`);
    let currentStock = product.value.quantity;

    if (currentTransactions && currentTransactions.length > 0) {
      currentStock = currentTransactions.reduce((stock, txn) => {
        return stock + txn.value.quantity_change;
      }, product.value.quantity);
    }

    const newStock = currentStock + quantityChange;

    if (newStock < 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid inventory operation: resulting stock would be negative',
        details: {
          current_stock: currentStock,
          requested_change: quantityChange,
          resulting_stock: newStock
        }
      });
    }

    // Create transaction record
    const transactionId = uuidv4();
    const transactionData = {
      transaction_id: transactionId,
      sku,
      type,
      quantity_change: quantityChange,
      reason,
      performed_by: req.user.email,
      timestamp: new Date().toISOString(),
      previous_stock: currentStock,
      new_stock: newStock
    };

    // Store transaction with cryptographic proof
    const result = await immudbClient.verifiedSet(
      `transaction:${sku}:${transactionId}`,
      transactionData
    );

    // Also store transaction by ID for audit lookups
    await immudbClient.verifiedSet(
      `transaction_by_id:${transactionId}`,
      transactionData
    );

    res.status(201).json({
      success: true,
      data: {
        ...transactionData,
        verification: {
          tx: result.tx,
          verified: true,
          hash: result.id
        }
      }
    });
  });

  // GET /api/inventory/history/:sku - Get complete transaction history with verification
  getHistory = asyncHandler(async (req, res) => {
    const { sku } = req.params;

    // Verify product exists
    const product = await immudbClient.get(`product:${sku}`);
    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    // Get all transactions for this SKU
    const transactions = await immudbClient.scan(`transaction:${sku}:`);

    // Calculate running balance and verify each transaction
    let runningBalance = product.quantity;
    const history = await Promise.all(
      transactions.map(async (txn) => {
        runningBalance += txn.value.quantity_change;

        // Verify each transaction
        const verifiedTxn = await immudbClient.verifiedGet(txn.key);

        return {
          ...txn.value,
          running_balance: runningBalance,
          verification: {
            verified: verifiedTxn ? verifiedTxn.verified : false,
            tx: txn.tx
          }
        };
      })
    );

    // Sort by timestamp
    history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    res.json({
      success: true,
      data: {
        sku,
        product_name: product.name,
        initial_quantity: product.quantity,
        current_stock: runningBalance,
        transaction_count: history.length,
        transactions: history
      }
    });
  });

  // GET /api/inventory/snapshot - Get current inventory levels for all products
  getSnapshot = asyncHandler(async (req, res) => {
    const products = await immudbClient.scan('product:');

    const snapshot = await Promise.all(
      products.map(async (item) => {
        if (item.value.deleted) {
          return null; // Skip deleted products
        }

        const sku = item.value.sku;
        const transactions = await immudbClient.scan(`transaction:${sku}:`);

        let currentStock = item.value.quantity;
        let lastTransaction = null;

        if (transactions && transactions.length > 0) {
          // Calculate current stock
          currentStock = transactions.reduce((stock, txn) => {
            return stock + txn.value.quantity_change;
          }, item.value.quantity);

          // Get last transaction
          transactions.sort((a, b) =>
            new Date(b.value.timestamp) - new Date(a.value.timestamp)
          );
          lastTransaction = transactions[0].value.timestamp;
        }

        return {
          sku: item.value.sku,
          name: item.value.name,
          category: item.value.category,
          initial_quantity: item.value.quantity,
          current_stock: currentStock,
          price: item.value.price,
          last_transaction: lastTransaction,
          last_updated: item.value.updated_at
        };
      })
    );

    // Filter out null values (deleted products)
    const filteredSnapshot = snapshot.filter(item => item !== null);

    res.json({
      success: true,
      snapshot_time: new Date().toISOString(),
      total_products: filteredSnapshot.length,
      data: filteredSnapshot
    });
  });

  // GET /api/inventory/low-stock - Get low stock items
  getLowStock = asyncHandler(async (req, res) => {
    const threshold = parseInt(req.query.threshold) || 10;
    const products = await immudbClient.scan('product:');

    const lowStockItems = [];

    for (const item of products) {
      if (item.value.deleted) continue;

      const sku = item.value.sku;
      const transactions = await immudbClient.scan(`transaction:${sku}:`);

      let currentStock = item.value.quantity;
      if (transactions && transactions.length > 0) {
        currentStock = transactions.reduce((stock, txn) => {
          return stock + txn.value.quantity_change;
        }, item.value.quantity);
      }

      if (currentStock <= threshold) {
        lowStockItems.push({
          sku: item.value.sku,
          name: item.value.name,
          current_stock: currentStock,
          threshold,
          supplier: item.value.supplier
        });
      }
    }

    res.json({
      success: true,
      threshold,
      count: lowStockItems.length,
      data: lowStockItems
    });
  });
}

module.exports = new InventoryController();
