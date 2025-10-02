// Global error handler
const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // ImmuDB connection errors
  if (err.message && err.message.includes('ImmuDB')) {
    return res.status(503).json({
      success: false,
      error: 'Database connection error',
      message: process.env.NODE_ENV === 'development' ? err.message : 'Service temporarily unavailable'
    });
  }

  // Verification errors
  if (err.message && err.message.includes('verification')) {
    return res.status(500).json({
      success: false,
      error: 'Data verification failed',
      message: 'The data integrity check failed'
    });
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'Validation error',
      message: err.message
    });
  }

  // Default error
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

// Async handler wrapper to catch errors in async route handlers
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  errorHandler,
  asyncHandler
};
