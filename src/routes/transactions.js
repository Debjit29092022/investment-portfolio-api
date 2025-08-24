const express = require('express');
const { body, param, query } = require('express-validator');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { cache, clearPortfolioCache } = require('../middleware/cache');
const Transaction = require('../models/Transaction');
const Portfolio = require('../models/Portfolio');
const mongoose = require('mongoose');

const router = express.Router();

// Apply authentication to all routes
router.use(protect);

// @route   GET /api/transactions
// @desc    Get user's transactions
// @access  Private
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('portfolioId').optional().isMongoId().withMessage('Invalid portfolio ID'),
  query('symbol').optional().isLength({ min: 1, max: 10 }).withMessage('Symbol must be between 1 and 10 characters'),
  query('type').optional().isIn(['buy', 'sell', 'dividend', 'deposit', 'withdrawal', 'transfer']).withMessage('Invalid transaction type'),
  query('startDate').optional().isISO8601().withMessage('Start date must be a valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be a valid ISO date'),
  query('sortBy').optional().isIn(['date', 'amount', 'symbol', 'type']).withMessage('Invalid sort field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc'),
  validate
], cache(300), async (req, res) => {
  try {
    const options = {
      portfolioId: req.query.portfolioId,
      symbol: req.query.symbol,
      type: req.query.type,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 20,
      sortBy: req.query.sortBy || 'date',
      sortOrder: req.query.sortOrder || 'desc'
    };

    const transactions = await Transaction.getUserTransactions(req.user._id, options);
    
    // Build query for count
    const countQuery = { userId: req.user._id };
    if (options.portfolioId) countQuery.portfolioId = options.portfolioId;
    if (options.symbol) countQuery.symbol = options.symbol;
    if (options.type) countQuery.type = options.type;
    if (options.startDate || options.endDate) {
      countQuery.date = {};
      if (options.startDate) countQuery.date.$gte = new Date(options.startDate);
      if (options.endDate) countQuery.date.$lte = new Date(options.endDate);
    }
    
    const total = await Transaction.countDocuments(countQuery);
    const totalPages = Math.ceil(total / options.limit);

    res.json({
      success: true,
      data: {
        transactions: transactions.map(transaction => transaction.getSummary()),
        pagination: {
          page: options.page,
          limit: options.limit,
          total,
          totalPages,
          hasNext: options.page < totalPages,
          hasPrev: options.page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching transactions'
    });
  }
});

// @route   POST /api/transactions
// @desc    Create a new transaction
// @access  Private
router.post('/', [
  body('portfolioId').isMongoId().withMessage('Valid portfolio ID is required'),
  body('type').isIn(['buy', 'sell', 'dividend', 'deposit', 'withdrawal', 'transfer']).withMessage('Invalid transaction type'),
  body('amount').optional().isFloat({ min: 0.01 }).withMessage('Amount must be a positive number greater than 0'),
  body('symbol').optional().isLength({ min: 1, max: 10 }).withMessage('Symbol must be between 1 and 10 characters'),
  body('shares').optional().isFloat({ min: 0.01 }).withMessage('Shares must be a positive number greater than 0'),
  body('price').optional().isFloat({ min: 0.01 }).withMessage('Price must be a positive number greater than 0'),
  body('fees').optional().isFloat({ min: 0 }).withMessage('Fees must be a non-negative number'),
  body('date').optional().isISO8601().withMessage('Date must be a valid ISO date'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters'),
  validate
], async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const {
      portfolioId,
      type,
      amount,
      symbol,
      shares,
      price,
      fees = 0,
      date = new Date(),
      notes,
      metadata
    } = req.body;

    // Validate portfolio exists and belongs to user
    const portfolio = await Portfolio.findOne({ _id: portfolioId, userId: req.user._id }).session(session);
    if (!portfolio) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Portfolio not found' });
    }

    const portfolioValueBefore = portfolio.performance.totalValue;

    // Validate required fields based on transaction type
    if (['buy', 'sell'].includes(type)) {
      if (!symbol || !shares || !price) {
        await session.abortTransaction();
        return res.status(400).json({ 
          success: false, 
          message: 'Symbol, shares, and price are required for buy/sell transactions' 
        });
      }
      // For buy/sell, amount is calculated from shares * price
      if (amount && Math.abs(amount - (shares * price)) > 0.01) {
        await session.abortTransaction();
        return res.status(400).json({ 
          success: false, 
          message: 'Amount must equal shares * price for buy/sell transactions' 
        });
      }
    } else {
      // For non-buy/sell transactions, amount is required
      if (!amount) {
        await session.abortTransaction();
        return res.status(400).json({ 
          success: false, 
          message: 'Amount is required for non-buy/sell transactions' 
        });
      }
    }

    // Calculate total amount
    const calculatedAmount = (shares && price) ? (shares * price) : amount;
    const totalAmount = calculatedAmount + (fees || 0);

    // Update portfolio holdings if it's a buy/sell transaction
    if (['buy', 'sell'].includes(type)) {
      portfolio.updateHolding(symbol, shares, price, type);
      await portfolio.save({ session });
    }

    // Create transaction
    const transactionData = {
      userId: req.user._id,
      portfolioId,
      type,
      symbol,
      shares,
      price,
      amount: calculatedAmount,
      fees,
      totalAmount,
      date,
      notes,
      metadata,
      portfolioValueBefore,
      portfolioValueAfter: portfolio.performance.totalValue
    };

    const transaction = new Transaction(transactionData);
    await transaction.save({ session });

    // Clear cache and commit transaction
    await clearPortfolioCache(portfolioId);
    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully',
      data: {
        transaction: transaction.getSummary(),
        portfolio: portfolio.getSummary()
      }
    });
  } catch (error) {
    await session.abortTransaction();
    console.error('Create transaction error:', error);
    
    // Handle specific validation errors
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: Object.values(error.errors).map(err => err.message)
      });
    }
    
    // Handle duplicate key errors
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Transaction already exists'
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Server error while creating transaction' 
    });
  } finally {
    session.endSession();
  }
});

// @route   GET /api/transactions/:id
// @desc    Get transaction by ID
// @access  Private
router.get('/:id', [
  param('id').isMongoId().withMessage('Invalid transaction ID'),
  validate
], async (req, res) => {
  try {
    const { id } = req.params;

    const transaction = await Transaction.findOne({
      _id: id,
      userId: req.user._id
    }).populate('portfolioId', 'name type');

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: {
        transaction: transaction.getSummary()
      }
    });
  } catch (error) {
    console.error('Get transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching transaction'
    });
  }
});

// @route   PUT /api/transactions/:id
// @desc    Update transaction by ID
// @access  Private
router.put('/:id', [
  param('id').isMongoId().withMessage('Invalid transaction ID'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object'),
  validate
], async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const allowedUpdates = ['notes', 'metadata'];
    const filteredUpdates = {};

    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    const transaction = await Transaction.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: filteredUpdates },
      { new: true, runValidators: true }
    );

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      message: 'Transaction updated successfully',
      data: {
        transaction: transaction.getSummary()
      }
    });
  } catch (error) {
    console.error('Update transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating transaction'
    });
  }
});

// @route   DELETE /api/transactions/:id
// @desc    Delete transaction by ID
// @access  Private
router.delete('/:id', [
  param('id').isMongoId().withMessage('Invalid transaction ID'),
  validate
], async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.params;

    const transaction = await Transaction.findOne({ _id: id, userId: req.user._id }).session(session);
    if (!transaction) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    // Check if transaction can be deleted
    const isCompleted = transaction.status === 'completed' || !('status' in transaction);
    if (!isCompleted) {
      await session.abortTransaction();
      return res.status(400).json({ 
        success: false, 
        message: 'Only completed transactions can be deleted' 
      });
    }

    // For buy/sell transactions, reverse the portfolio impact
    if (['buy', 'sell'].includes(transaction.type) && transaction.symbol && transaction.shares && transaction.price) {
      const portfolio = await Portfolio.findById(transaction.portfolioId).session(session);
      if (portfolio) {
        // Reverse the transaction impact
        const reverseType = transaction.type === 'buy' ? 'sell' : 'buy';
        portfolio.updateHolding(transaction.symbol, transaction.shares, transaction.price, reverseType);
        await portfolio.save({ session });
      }
    }

    // Delete the transaction
    await Transaction.findByIdAndDelete(id, { session });
    
    // Clear cache and commit transaction
    await clearPortfolioCache(transaction.portfolioId);
    await session.commitTransaction();

    res.json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    await session.abortTransaction();
    console.error('Delete transaction error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while deleting transaction' 
    });
  } finally {
    session.endSession();
  }
});

// @route   GET /api/transactions/summary/portfolio/:portfolioId
// @desc    Get transaction summary for a portfolio
// @access  Private
router.get('/summary/portfolio/:portfolioId', [
  param('portfolioId').isMongoId().withMessage('Invalid portfolio ID'),
  query('startDate').optional().isISO8601().withMessage('Start date must be a valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be a valid ISO date'),
  validate
], cache(600), async (req, res) => {
  try {
    const { portfolioId } = req.params;
    const { startDate, endDate } = req.query;

    // Verify portfolio belongs to user
    const portfolio = await Portfolio.findOne({
      _id: portfolioId,
      userId: req.user._id
    });

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    const summary = await Transaction.getPortfolioSummary(portfolioId, startDate, endDate);

    res.json({
      success: true,
      data: {
        portfolioId,
        portfolioName: portfolio.name,
        period: {
          startDate: startDate || 'all',
          endDate: endDate || 'all'
        },
        summary
      }
    });
  } catch (error) {
    console.error('Get transaction summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching transaction summary'
    });
  }
});

// @route   GET /api/transactions/analytics
// @desc    Get transaction analytics for user
// @access  Private
router.get('/analytics', [
  query('startDate').optional().isISO8601().withMessage('Start date must be a valid ISO date'),
  query('endDate').optional().isISO8601().withMessage('End date must be a valid ISO date'),
  validate
], cache(600), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const query = { userId: req.user._id, status: 'completed' };
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const transactions = await Transaction.find(query);

    const analytics = {
      totalTransactions: transactions.length,
      totalVolume: 0,
      byType: {},
      bySymbol: {},
      monthlyTrends: {},
      portfolioPerformance: {}
    };

    transactions.forEach(transaction => {
      analytics.totalVolume += transaction.amount || 0;

      if (!analytics.byType[transaction.type]) {
        analytics.byType[transaction.type] = { count: 0, volume: 0, averageAmount: 0 };
      }
      analytics.byType[transaction.type].count++;
      analytics.byType[transaction.type].volume += transaction.amount || 0;

      if (transaction.symbol) {
        if (!analytics.bySymbol[transaction.symbol]) {
          analytics.bySymbol[transaction.symbol] = { count: 0, volume: 0, totalShares: 0 };
        }
        analytics.bySymbol[transaction.symbol].count++;
        analytics.bySymbol[transaction.symbol].volume += transaction.amount || 0;
        if (transaction.shares) analytics.bySymbol[transaction.symbol].totalShares += transaction.shares;
      }

      const month = transaction.date.toISOString().substring(0, 7);
      if (!analytics.monthlyTrends[month]) {
        analytics.monthlyTrends[month] = { count: 0, volume: 0 };
      }
      analytics.monthlyTrends[month].count++;
      analytics.monthlyTrends[month].volume += transaction.amount || 0;
    });

    // Calculate average amounts
    Object.values(analytics.byType).forEach(typeData => {
      typeData.averageAmount = typeData.count > 0 ? Number((typeData.volume / typeData.count).toFixed(2)) : 0;
    });

    res.json({
      success: true,
      data: { 
        period: { startDate: startDate || 'all', endDate: endDate || 'all' }, 
        analytics 
      }
    });
  } catch (error) {
    console.error('Get transaction analytics error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while fetching transaction analytics' 
    });
  }
});

module.exports = router;
