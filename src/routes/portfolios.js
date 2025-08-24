const express = require('express');
const { body, param, query } = require('express-validator');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validation');
const { cache, clearPortfolioCache } = require('../middleware/cache');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');

const router = express.Router();

// Apply authentication to all routes
router.use(protect);

// @route   GET /api/portfolios
// @desc    Get user's portfolios
// @access  Private
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('type').optional().isIn(['individual', 'retirement', 'education', 'business', 'other']).withMessage('Invalid portfolio type'),
  query('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  validate
], cache(300), async (req, res) => {
  try {
    const { page = 1, limit = 20, type, isActive = true } = req.query;
    
    const query = { userId: req.user._id };
    
    if (type) query.type = type;
    if (isActive !== undefined) query.isActive = isActive;

    const skip = (page - 1) * limit;
    
    const [portfolios, total] = await Promise.all([
      Portfolio.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Portfolio.countDocuments(query)
    ]);

    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        portfolios: portfolios.map(portfolio => portfolio.getSummary()),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get portfolios error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching portfolios'
    });
  }
});

// @route   POST /api/portfolios
// @desc    Create a new portfolio
// @access  Private
router.post('/', [
  body('name').isLength({ min: 1, max: 100 }).withMessage('Portfolio name must be between 1 and 100 characters'),
  body('description').optional().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('type').optional().isIn(['individual', 'retirement', 'education', 'business', 'other']).withMessage('Invalid portfolio type'),
  body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters'),
  body('settings.rebalanceFrequency').optional().isIn(['monthly', 'quarterly', 'annually', 'never']).withMessage('Invalid rebalance frequency'),
  body('settings.riskLevel').optional().isIn(['conservative', 'moderate', 'aggressive']).withMessage('Invalid risk level'),
  validate
], async (req, res) => {
  try {
    const portfolioData = {
      ...req.body,
      userId: req.user._id
    };

    const portfolio = await Portfolio.create(portfolioData);

    // Clear user cache
    await clearPortfolioCache(portfolio._id);

    res.status(201).json({
      success: true,
      message: 'Portfolio created successfully',
      data: {
        portfolio: portfolio.getSummary()
      }
    });
  } catch (error) {
    console.error('Create portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating portfolio'
    });
  }
});

// @route   GET /api/portfolios/:id
// @desc    Get portfolio by ID
// @access  Private
router.get('/:id', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  validate
], cache(300), async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolio = await Portfolio.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    res.json({
      success: true,
      data: {
        portfolio: portfolio.toObject()
      }
    });
  } catch (error) {
    console.error('Get portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching portfolio'
    });
  }
});

// @route   PUT /api/portfolios/:id
// @desc    Update portfolio by ID
// @access  Private
router.put('/:id', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  body('name').optional().isLength({ min: 1, max: 100 }).withMessage('Portfolio name must be between 1 and 100 characters'),
  body('description').optional().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('type').optional().isIn(['individual', 'retirement', 'education', 'business', 'other']).withMessage('Invalid portfolio type'),
  body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters'),
  body('settings.rebalanceFrequency').optional().isIn(['monthly', 'quarterly', 'annually', 'never']).withMessage('Invalid rebalance frequency'),
  body('settings.riskLevel').optional().isIn(['conservative', 'moderate', 'aggressive']).withMessage('Invalid risk level'),
  validate
], async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolio = await Portfolio.findOneAndUpdate(
      {
        _id: id,
        userId: req.user._id
      },
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    // Clear portfolio cache
    await clearPortfolioCache(id);

    res.json({
      success: true,
      message: 'Portfolio updated successfully',
      data: {
        portfolio: portfolio.getSummary()
      }
    });
  } catch (error) {
    console.error('Update portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating portfolio'
    });
  }
});

// @route   DELETE /api/portfolios/:id
// @desc    Delete portfolio by ID
// @access  Private
router.delete('/:id', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  validate
], async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolio = await Portfolio.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    // Check if portfolio has transactions
    const transactionCount = await Transaction.countDocuments({ portfolioId: id });
    if (transactionCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete portfolio with existing transactions. Consider deactivating instead.'
      });
    }

    await Portfolio.findByIdAndDelete(id);

    // Clear portfolio cache
    await clearPortfolioCache(id);

    res.json({
      success: true,
      message: 'Portfolio deleted successfully'
    });
  } catch (error) {
    console.error('Delete portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting portfolio'
    });
  }
});

// @route   PUT /api/portfolios/:id/deactivate
// @desc    Deactivate portfolio by ID
// @access  Private
router.put('/:id/deactivate', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  validate
], async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolio = await Portfolio.findOneAndUpdate(
      {
        _id: id,
        userId: req.user._id
      },
      { isActive: false },
      { new: true }
    );

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    // Clear portfolio cache
    await clearPortfolioCache(id);

    res.json({
      success: true,
      message: 'Portfolio deactivated successfully',
      data: {
        portfolio: portfolio.getSummary()
      }
    });
  } catch (error) {
    console.error('Deactivate portfolio error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deactivating portfolio'
    });
  }
});

// @route   GET /api/portfolios/:id/returns
// @desc    Get portfolio returns and performance metrics
// @access  Private
router.get('/:id/returns', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  query('period').optional().isIn(['1d', '1w', '1m', '3m', '6m', '1y', 'all']).withMessage('Invalid period'),
  validate
], cache(600), async (req, res) => {
  try {
    const { id } = req.params;
    const { period = 'all' } = req.query;
    
    const portfolio = await Portfolio.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    // Calculate period-based returns
    const returns = await calculatePortfolioReturns(portfolio, period);

    res.json({
      success: true,
      data: {
        portfolioId: id,
        period,
        returns,
        currentValue: portfolio.performance.totalValue,
        totalCost: portfolio.performance.totalCost,
        totalReturn: portfolio.performance.totalReturn,
        totalReturnPercentage: portfolio.performance.totalReturnPercentage,
        diversityScore: portfolio.diversityScore,
        lastUpdated: portfolio.performance.lastUpdated
      }
    });
  } catch (error) {
    console.error('Get portfolio returns error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while calculating portfolio returns'
    });
  }
});

// @route   GET /api/portfolios/:id/holdings
// @desc    Get portfolio holdings with current prices
// @access  Private
router.get('/:id/holdings', [
  param('id').isMongoId().withMessage('Invalid portfolio ID'),
  validate
], cache(300), async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolio = await Portfolio.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!portfolio) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio not found'
      });
    }

    // Update current prices with mock data (in real app, fetch from external API)
    const holdingsWithPrices = await updateHoldingsPrices(portfolio.holdings);

    res.json({
      success: true,
      data: {
        portfolioId: id,
        holdings: holdingsWithPrices,
        summary: {
          totalHoldings: portfolio.totalHoldings,
          totalValue: portfolio.performance.totalValue,
          totalCost: portfolio.performance.totalCost,
          totalReturn: portfolio.performance.totalReturn,
          totalReturnPercentage: portfolio.performance.totalReturnPercentage
        }
      }
    });
  } catch (error) {
    console.error('Get portfolio holdings error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching portfolio holdings'
    });
  }
});

// Helper function to calculate portfolio returns
async function calculatePortfolioReturns(portfolio, period) {
  // Mock data for demonstration - in real app, fetch historical prices
  const mockReturns = {
    '1d': { return: 0.5, returnPercentage: 0.05 },
    '1w': { return: 15.25, returnPercentage: 1.52 },
    '1m': { return: 125.50, returnPercentage: 12.55 },
    '3m': { return: 450.75, returnPercentage: 45.08 },
    '6m': { return: 875.25, returnPercentage: 87.53 },
    '1y': { return: 1850.50, returnPercentage: 185.05 },
    'all': { return: portfolio.performance.totalReturn, returnPercentage: portfolio.performance.totalReturnPercentage }
  };

  return mockReturns[period] || mockReturns.all;
}

// Helper function to update holdings prices with mock data
async function updateHoldingsPrices(holdings) {
  // Mock price updates - in real app, fetch from external API
  const mockPriceChanges = {
    'AAPL': 1.02, // 2% increase
    'GOOGL': 0.98, // 2% decrease
    'MSFT': 1.01, // 1% increase
    'TSLA': 1.05, // 5% increase
    'AMZN': 0.97, // 3% decrease
    'NVDA': 1.08, // 8% increase
    'META': 1.03, // 3% increase
    'NFLX': 0.99, // 1% decrease
  };

  return holdings.map(holding => {
    const priceChange = mockPriceChanges[holding.symbol] || 1.0;
    const currentPrice = holding.averagePrice * priceChange;
    const currentValue = holding.shares * currentPrice;
    const gainLoss = currentValue - holding.totalCost;
    const gainLossPercentage = holding.totalCost > 0 ? (gainLoss / holding.totalCost) * 100 : 0;

    return {
      ...holding.toObject(),
      currentPrice,
      currentValue,
      gainLoss,
      gainLossPercentage,
      lastUpdated: new Date()
    };
  });
}

module.exports = router;
