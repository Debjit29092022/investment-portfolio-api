const { validationResult } = require('express-validator');

// Middleware to check validation results
const validate = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.path,
        message: error.msg,
        value: error.value
      }))
    });
  }
  
  next();
};

// Common validation rules
const commonValidations = {
  // User validations
  userValidation: {
    email: {
      in: ['body'],
      isEmail: {
        errorMessage: 'Please provide a valid email address'
      },
      normalizeEmail: true
    },
    password: {
      in: ['body'],
      isLength: {
        options: { min: 6 },
        errorMessage: 'Password must be at least 6 characters long'
      }
    },
    firstName: {
      in: ['body'],
      isLength: {
        options: { min: 2, max: 50 },
        errorMessage: 'First name must be between 2 and 50 characters'
      },
      trim: true
    },
    lastName: {
      in: ['body'],
      isLength: {
        options: { min: 2, max: 50 },
        errorMessage: 'Last name must be between 2 and 50 characters'
      },
      trim: true
    }
  },

  // Portfolio validations
  portfolioValidation: {
    name: {
      in: ['body'],
      isLength: {
        options: { min: 1, max: 100 },
        errorMessage: 'Portfolio name must be between 1 and 100 characters'
      },
      trim: true
    },
    description: {
      in: ['body'],
      optional: true,
      isLength: {
        options: { max: 500 },
        errorMessage: 'Description must be less than 500 characters'
      },
      trim: true
    }
  },

  // Transaction validations
  transactionValidation: {
    type: {
      in: ['body'],
      isIn: {
        options: [['buy', 'sell', 'dividend', 'deposit', 'withdrawal']],
        errorMessage: 'Transaction type must be buy, sell, dividend, deposit, or withdrawal'
      }
    },
    amount: {
      in: ['body'],
      isFloat: {
        options: { min: 0.01 },
        errorMessage: 'Amount must be a positive number greater than 0'
      }
    },
    symbol: {
      in: ['body'],
      isLength: {
        options: { min: 1, max: 10 },
        errorMessage: 'Symbol must be between 1 and 10 characters'
      },
      trim: true,
      toUpperCase: true
    },
    shares: {
      in: ['body'],
      optional: true,
      isFloat: {
        options: { min: 0.01 },
        errorMessage: 'Shares must be a positive number greater than 0'
      }
    },
    price: {
      in: ['body'],
      optional: true,
      isFloat: {
        options: { min: 0.01 },
        errorMessage: 'Price must be a positive number greater than 0'
      }
    }
  },

  // ID validation
  idValidation: {
    id: {
      in: ['params'],
      isMongoId: {
        errorMessage: 'Invalid ID format'
      }
    }
  },

  // Pagination validation
  paginationValidation: {
    page: {
      in: ['query'],
      optional: true,
      isInt: {
        options: { min: 1 },
        errorMessage: 'Page must be a positive integer'
      },
      toInt: true
    },
    limit: {
      in: ['query'],
      optional: true,
      isInt: {
        options: { min: 1, max: 100 },
        errorMessage: 'Limit must be between 1 and 100'
      },
      toInt: true
    }
  }
};

module.exports = {
  validate,
  commonValidations
};
