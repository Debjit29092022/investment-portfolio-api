const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  portfolioId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Portfolio',
    required: [true, 'Portfolio ID is required'],
    index: true
  },
  type: {
    type: String,
    enum: ['buy', 'sell', 'dividend', 'deposit', 'withdrawal', 'transfer'],
    required: [true, 'Transaction type is required']
  },
  symbol: {
    type: String,
    uppercase: true,
    trim: true,
    required: function() {
      return ['buy', 'sell', 'dividend'].includes(this.type);
    }
  },
  shares: {
    type: Number,
    min: 0.01,
    required: function() {
      return ['buy', 'sell'].includes(this.type);
    }
  },
  price: {
    type: Number,
    min: 0.01,
    required: function() {
      return ['buy', 'sell'].includes(this.type);
    }
  },
  amount: {
    type: Number,
    required: [true, 'Transaction amount is required'],
    min: 0.01
  },
  fees: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: 0.01
  },
  date: {
    type: Date,
    required: [true, 'Transaction date is required'],
    default: Date.now
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'cancelled', 'failed'],
    default: 'completed'
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  metadata: {
    orderId: String,
    broker: String,
    market: String,
    exchange: String,
    lotNumber: String
  },
  tags: [{
    type: String,
    trim: true
  }],
  // For tracking transaction impact on portfolio
  portfolioValueBefore: {
    type: Number,
    default: 0
  },
  portfolioValueAfter: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for transaction value
transactionSchema.virtual('transactionValue').get(function() {
  if (this.shares && this.price) {
    return this.shares * this.price;
  }
  return this.amount;
});

// Virtual for net amount (after fees)
transactionSchema.virtual('netAmount').get(function() {
  return this.totalAmount - this.fees;
});

// Indexes for better query performance
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ portfolioId: 1, date: -1 });
transactionSchema.index({ symbol: 1, date: -1 });
transactionSchema.index({ type: 1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ 'metadata.broker': 1 });

// Pre-save middleware to calculate total amount
transactionSchema.pre('save', function(next) {
  // Only calculate amount from shares * price if amount is not explicitly set
  if (this.shares && this.price && !this.amount) {
    this.amount = this.shares * this.price;
  }
  
  // Calculate total amount
  this.totalAmount = (this.amount || 0) + (this.fees || 0);
  next();
});

// Method to get transaction summary
transactionSchema.methods.getSummary = function() {
  return {
    id: this._id,
    type: this.type,
    symbol: this.symbol,
    shares: this.shares,
    price: this.price,
    amount: this.amount,
    fees: this.fees,
    totalAmount: this.totalAmount,
    date: this.date,
    status: this.status,
    notes: this.notes
  };
};

// Static method to get user's transaction history
transactionSchema.statics.getUserTransactions = function(userId, options = {}) {
  const {
    portfolioId,
    symbol,
    type,
    startDate,
    endDate,
    page = 1,
    limit = 20,
    sortBy = 'date',
    sortOrder = 'desc'
  } = options;

  const query = { userId };
  
  if (portfolioId) query.portfolioId = portfolioId;
  if (symbol) query.symbol = symbol;
  if (type) query.type = type;
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = new Date(startDate);
    if (endDate) query.date.$lte = new Date(endDate);
  }

  const sort = {};
  sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

  return this.find(query)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('portfolioId', 'name type');
};

// Static method to get portfolio transaction summary
transactionSchema.statics.getPortfolioSummary = async function(portfolioId, startDate, endDate) {
  const query = { portfolioId, status: 'completed' };
  
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = new Date(startDate);
    if (endDate) query.date.$lte = new Date(endDate);
  }

  const transactions = await this.find(query);
  
  const summary = {
    totalTransactions: transactions.length,
    totalBuyAmount: 0,
    totalSellAmount: 0,
    totalDividends: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
    totalFees: 0,
    byType: {}
  };

  transactions.forEach(transaction => {
    summary.totalFees += transaction.fees;
    
    switch (transaction.type) {
    case 'buy':
      summary.totalBuyAmount += transaction.amount;
      break;
    case 'sell':
      summary.totalSellAmount += transaction.amount;
      break;
    case 'dividend':
      summary.totalDividends += transaction.amount;
      break;
    case 'deposit':
      summary.totalDeposits += transaction.amount;
      break;
    case 'withdrawal':
      summary.totalWithdrawals += transaction.amount;
      break;
    }
    
    if (!summary.byType[transaction.type]) {
      summary.byType[transaction.type] = {
        count: 0,
        totalAmount: 0
      };
    }
    summary.byType[transaction.type].count++;
    summary.byType[transaction.type].totalAmount += transaction.amount;
  });

  return summary;
};

module.exports = mongoose.model('Transaction', transactionSchema);
