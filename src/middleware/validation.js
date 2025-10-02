const Joi = require('joi');

// Product validation schema
const productSchema = Joi.object({
  sku: Joi.string().required().min(3).max(50),
  name: Joi.string().required().min(1).max(256),
  description: Joi.string().allow('').max(512),
  price: Joi.number().min(0).required(),
  quantity: Joi.number().integer().min(0).required(),
  category: Joi.string().max(256),
  supplier: Joi.string().max(256)
});

// Transaction validation schema
const transactionSchema = Joi.object({
  sku: Joi.string().required().min(3).max(50),
  type: Joi.string().valid('IN', 'OUT', 'ADJUSTMENT').required(),
  quantity: Joi.number().integer().min(1).required(),
  reason: Joi.string().required().min(1).max(512)
});

// Validation middleware factory
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: errors
      });
    }

    req.validatedBody = value;
    next();
  };
};

module.exports = {
  validate,
  productSchema,
  transactionSchema
};
