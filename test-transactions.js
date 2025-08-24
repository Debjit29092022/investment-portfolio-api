const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const User = require('./src/models/User');
const Portfolio = require('./src/models/Portfolio');
const Transaction = require('./src/models/Transaction');

async function testTransactions() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/investment-portfolio');
    console.log('✅ Connected to MongoDB');

    // Create a test user
    const testUser = await User.create({
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'password123'
    });
    console.log('✅ Created test user:', testUser.email);

    // Create a test portfolio
    const testPortfolio = await Portfolio.create({
      userId: testUser._id,
      name: 'Test Portfolio',
      description: 'Test portfolio for API testing',
      type: 'individual',
      currency: 'USD'
    });
    console.log('✅ Created test portfolio:', testPortfolio.name);

    // Test 1: Create a buy transaction
    console.log('\n🧪 Testing buy transaction creation...');
    const buyTransaction = await Transaction.create({
      userId: testUser._id,
      portfolioId: testPortfolio._id,
      type: 'buy',
      symbol: 'AAPL',
      shares: 10,
      price: 150.00,
      fees: 5.00,
      date: new Date(),
      notes: 'Test buy transaction'
    });
    console.log('✅ Buy transaction created:', buyTransaction._id);

    // Test 2: Create a dividend transaction
    console.log('\n🧪 Testing dividend transaction creation...');
    const dividendTransaction = await Transaction.create({
      userId: testUser._id,
      portfolioId: testPortfolio._id,
      type: 'dividend',
      symbol: 'AAPL',
      amount: 25.00,
      fees: 0,
      date: new Date(),
      notes: 'Test dividend transaction'
    });
    console.log('✅ Dividend transaction created:', dividendTransaction._id);

    // Test 3: Test getUserTransactions static method
    console.log('\n🧪 Testing getUserTransactions static method...');
    const userTransactions = await Transaction.getUserTransactions(testUser._id, {
      page: 1,
      limit: 10
    });
    console.log('✅ User transactions retrieved:', userTransactions.length);

    // Test 4: Test getPortfolioSummary static method
    console.log('\n🧪 Testing getPortfolioSummary static method...');
    const portfolioSummary = await Transaction.getPortfolioSummary(testPortfolio._id);
    console.log('✅ Portfolio summary:', portfolioSummary);

    // Test 5: Test transaction summary method
    console.log('\n🧪 Testing transaction getSummary method...');
    const transactionSummary = buyTransaction.getSummary();
    console.log('✅ Transaction summary:', transactionSummary);

    // Test 6: Test portfolio updateHolding method
    console.log('\n🧪 Testing portfolio updateHolding method...');
    testPortfolio.updateHolding('AAPL', 10, 150.00, 'buy');
    await testPortfolio.save();
    console.log('✅ Portfolio holdings updated');

    // Test 7: Test portfolio getSummary method
    console.log('\n🧪 Testing portfolio getSummary method...');
    const portfolioSummary2 = testPortfolio.getSummary();
    console.log('✅ Portfolio summary:', portfolioSummary2);

    console.log('\n🎉 All transaction API tests passed!');

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    // Clean up test data
    try {
      await User.deleteMany({ email: 'test@example.com' });
      await Portfolio.deleteMany({ name: 'Test Portfolio' });
      await Transaction.deleteMany({ notes: { $regex: /Test/ } });
      console.log('🧹 Test data cleaned up');
    } catch (cleanupError) {
      console.error('⚠️ Cleanup error:', cleanupError);
    }

    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testTransactions();
}

module.exports = testTransactions;
