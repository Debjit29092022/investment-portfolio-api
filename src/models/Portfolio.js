const mongoose = require('mongoose');

const portfolioSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  name: {
    type: String,
    required: [true, 'Portfolio name is required'],
    trim: true,
    maxlength: [100, 'Portfolio name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  type: {
    type: String,
    enum: ['individual', 'retirement', 'education', 'business', 'other'],
    default: 'individual'
  },
  currency: {
    type: String,
    default: 'USD',
    uppercase: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  settings: {
    rebalanceFrequency: {
      type: String,
      enum: ['monthly', 'quarterly', 'annually', 'never'],
      default: 'quarterly'
    },
    targetAllocation: {
      stocks: { type: Number, min: 0, max: 100, default: 60 },
      bonds: { type: Number, min: 0, max: 100, default: 30 },
      cash: { type: Number, min: 0, max: 100, default: 10 }
    },
    riskLevel: {
      type: String,
      enum: ['conservative', 'moderate', 'aggressive'],
      default: 'moderate'
    }
  },
  performance: {
    totalValue: {
      type: Number,
      default: 0,
      min: 0
    },
    totalCost: {
      type: Number,
      default: 0,
      min: 0
    },
    totalReturn: {
      type: Number,
      default: 0
    },
    totalReturnPercentage: {
      type: Number,
      default: 0
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  holdings: [{
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    name: {
      type: String,
      trim: true
    },
    shares: {
      type: Number,
      required: true,
      min: 0
    },
    averagePrice: {
      type: Number,
      required: true,
      min: 0
    },
    currentPrice: {
      type: Number,
      default: 0,
      min: 0
    },
    totalCost: {
      type: Number,
      required: true,
      min: 0
    },
    currentValue: {
      type: Number,
      default: 0,
      min: 0
    },
    gainLoss: {
      type: Number,
      default: 0
    },
    gainLossPercentage: {
      type: Number,
      default: 0
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  }],
  tags: [{
    type: String,
    trim: true
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for total number of holdings
portfolioSchema.virtual('totalHoldings').get(function() {
  return this.holdings.length;
});

// Virtual for portfolio diversity score (simple calculation)
portfolioSchema.virtual('diversityScore').get(function() {
  if (this.holdings.length === 0) return 0;
  
  const totalValue = this.performance.totalValue;
  if (totalValue === 0) return 0;
  
  // Calculate Herfindahl-Hirschman Index (HHI) for diversity
  let hhi = 0;
  this.holdings.forEach(holding => {
    const weight = holding.currentValue / totalValue;
    hhi += weight * weight;
  });
  
  // Convert to diversity score (0-100, higher is more diverse)
  return Math.max(0, Math.round((1 - hhi) * 100));
});

// Indexes for better query performance
portfolioSchema.index({ userId: 1, isActive: 1 });
portfolioSchema.index({ 'holdings.symbol': 1 });
portfolioSchema.index({ type: 1 });
portfolioSchema.index({ tags: 1 });

// Pre-save middleware to update performance metrics
portfolioSchema.pre('save', function(next) {
  this.updatePerformanceMetrics();
  next();
});

// Method to update performance metrics
portfolioSchema.methods.updatePerformanceMetrics = function() {
  let totalValue = 0;
  let totalCost = 0;
  
  this.holdings.forEach(holding => {
    totalValue += holding.currentValue;
    totalCost += holding.totalCost;
    
    // Update individual holding metrics
    holding.gainLoss = holding.currentValue - holding.totalCost;
    holding.gainLossPercentage = holding.totalCost > 0 
      ? ((holding.gainLoss / holding.totalCost) * 100) 
      : 0;
  });
  
  this.performance.totalValue = totalValue;
  this.performance.totalCost = totalCost;
  this.performance.totalReturn = totalValue - totalCost;
  this.performance.totalReturnPercentage = totalCost > 0 
    ? ((this.performance.totalReturn / totalCost) * 100) 
    : 0;
  this.performance.lastUpdated = new Date();
};

// Method to add or update holding
portfolioSchema.methods.updateHolding = function(symbol, shares, price, transactionType) {
  const existingHolding = this.holdings.find(h => h.symbol === symbol);
  
  if (existingHolding) {
    if (transactionType === 'buy') {
      // Buy transaction - add to existing position
      const newTotalShares = existingHolding.shares + shares;
      const newTotalCost = existingHolding.totalCost + (shares * price);
      existingHolding.shares = newTotalShares;
      existingHolding.averagePrice = newTotalCost / newTotalShares;
      existingHolding.totalCost = newTotalCost;
    } else if (transactionType === 'sell') {
      // Sell transaction - reduce position
      existingHolding.shares = Math.max(0, existingHolding.shares - shares);
      if (existingHolding.shares === 0) {
        // Remove holding if shares become 0
        this.holdings = this.holdings.filter(h => h.symbol !== symbol);
      } else {
        // Recalculate average price (simplified - in reality, you'd track lots)
        existingHolding.totalCost = existingHolding.shares * existingHolding.averagePrice;
      }
    }
  } else if (transactionType === 'buy') {
    // New holding
    this.holdings.push({
      symbol,
      shares,
      averagePrice: price,
      totalCost: shares * price,
      currentPrice: price,
      currentValue: shares * price
    });
  }
  
  this.updatePerformanceMetrics();
  return this;
};

// Method to get portfolio summary
portfolioSchema.methods.getSummary = function() {
  return {
    id: this._id,
    name: this.name,
    type: this.type,
    totalHoldings: this.totalHoldings,
    totalValue: this.performance.totalValue,
    totalCost: this.performance.totalCost,
    totalReturn: this.performance.totalReturn,
    totalReturnPercentage: this.performance.totalReturnPercentage,
    diversityScore: this.diversityScore,
    lastUpdated: this.performance.lastUpdated
  };
};

module.exports = mongoose.model('Portfolio', portfolioSchema);
