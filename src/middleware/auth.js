const basicAuth = require('express-basic-auth');

// API key validation middleware
const apiKeyAuth = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  const validApiKey = process.env.API_KEY || 'default-api-key-change-in-production';

  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or missing API key'
    });
  }

  // Store user info for tracking who performed actions
  req.user = {
    email: req.headers['x-user-email'] || 'system@example.com',
    apiKey: apiKey
  };

  next();
};

// Basic auth for admin operations
const basicAuthMiddleware = basicAuth({
  users: {
    'admin': process.env.ADMIN_PASSWORD || 'admin123'
  },
  challenge: true,
  realm: 'Inventory Management System'
});

module.exports = {
  apiKeyAuth,
  basicAuthMiddleware
};
