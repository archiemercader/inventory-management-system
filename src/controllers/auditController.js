const immudbClient = require('../config/immudb');
const { asyncHandler } = require('../middleware/errorHandler');

class AuditController {
  // GET /api/audit/verify/:transaction_id - Verify specific transaction
  verifyTransaction = asyncHandler(async (req, res) => {
    const { transaction_id } = req.params;

    // Get transaction by ID with verification
    const transaction = await immudbClient.verifiedGet(`transaction_by_id:${transaction_id}`);

    if (!transaction) {
      return res.status(404).json({
        success: false,
        error: 'Transaction not found'
      });
    }

    // Get transaction history to provide cryptographic proof
    const history = await immudbClient.history(`transaction_by_id:${transaction_id}`);

    res.json({
      success: true,
      data: {
        transaction: transaction.value,
        verification: {
          verified: transaction.verified,
          tx_id: transaction.tx,
          key: transaction.key,
          tampered: !transaction.verified
        },
        cryptographic_proof: {
          total_revisions: history.length,
          history: history.map(h => ({
            tx: h.tx,
            timestamp: h.value.timestamp,
            revision: h.revision
          }))
        }
      }
    });
  });

  // GET /api/audit/product/:sku - Get complete audit trail for a product
  getProductAuditTrail = asyncHandler(async (req, res) => {
    const { sku } = req.params;

    // Get product history
    const productHistory = await immudbClient.history(`product:${sku}`);

    if (!productHistory || productHistory.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }

    // Get all transactions for this product
    const transactions = await immudbClient.scan(`transaction:${sku}:`);

    res.json({
      success: true,
      data: {
        sku,
        product_revisions: productHistory.map(h => ({
          revision: h.revision,
          tx: h.tx,
          data: h.value,
          modified_by: h.value.updated_by || h.value.created_by
        })),
        transaction_count: transactions.length,
        transactions: transactions.map(t => ({
          transaction_id: t.value.transaction_id,
          type: t.value.type,
          quantity_change: t.value.quantity_change,
          performed_by: t.value.performed_by,
          timestamp: t.value.timestamp,
          tx: t.tx
        }))
      }
    });
  });

  // GET /api/audit/integrity-check - Verify database integrity
  integrityCheck = asyncHandler(async (req, res) => {
    const products = await immudbClient.scan('product:');
    const verificationResults = [];
    let totalVerified = 0;
    let totalFailed = 0;

    for (const product of products) {
      try {
        const verified = await immudbClient.verifiedGet(product.key);
        if (verified && verified.verified) {
          totalVerified++;
          verificationResults.push({
            key: product.key,
            sku: product.value.sku,
            status: 'verified',
            verified: true
          });
        } else {
          totalFailed++;
          verificationResults.push({
            key: product.key,
            sku: product.value.sku,
            status: 'verification_failed',
            verified: false
          });
        }
      } catch (error) {
        totalFailed++;
        verificationResults.push({
          key: product.key,
          sku: product.value.sku,
          status: 'error',
          verified: false,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      data: {
        check_timestamp: new Date().toISOString(),
        total_products: products.length,
        verified: totalVerified,
        failed: totalFailed,
        integrity_status: totalFailed === 0 ? 'INTACT' : 'COMPROMISED',
        details: verificationResults
      }
    });
  });

  // GET /api/audit/timeline - Get system-wide audit timeline
  getAuditTimeline = asyncHandler(async (req, res) => {
    const { limit = 50, offset = 0 } = req.query;

    // Get all transactions across all products
    const allTransactions = await immudbClient.scan('transaction:', 1000);

    // Sort by timestamp descending
    const sortedTransactions = allTransactions
      .map(t => t.value)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(offset, offset + parseInt(limit));

    res.json({
      success: true,
      data: {
        total: allTransactions.length,
        limit: parseInt(limit),
        offset: parseInt(offset),
        timeline: sortedTransactions.map(t => ({
          transaction_id: t.transaction_id,
          sku: t.sku,
          type: t.type,
          quantity_change: t.quantity_change,
          reason: t.reason,
          performed_by: t.performed_by,
          timestamp: t.timestamp
        }))
      }
    });
  });
}

module.exports = new AuditController();
