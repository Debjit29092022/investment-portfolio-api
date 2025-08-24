const mongoose = require('mongoose');
require('dotenv').config();

const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');

// Sample data
const sampleUsers = [
  {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    password: 'password123',
    role: 'admin',
    profile: {
      phone: '+1-555-0123',
      address: {
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'USA'
      },
      riskTolerance: 'moderate'
    }
  },
  {
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane.smith@example.com',
    password: 'password123',
    role: 'user',
    profile: {
      phone: '+1-555-0456',
      address: {
        street: '456 Oak Ave',
        city: 'Los Angeles',
        state: 'CA',
        zipCode: '90210',
        country: 'USA'
      },
      riskTolerance: 'aggressive'
    }
  },
  {
    firstName: 'Bob',
    lastName: 'Johnson',
    email: 'bob.johnson@example.com',
    password: 'password123',
    role: 'user',
    profile: {
      phone: '+1-555-0789',
      address: {
        street: '789 Pine Rd',
        city: 'Chicago',
        state: 'IL',
        zipCode: '60601',
        country: 'USA'
      },
      riskTolerance: 'conservative'
    }
  }
];

const samplePortfolios = [
  {
    name: 'Growth Portfolio',
    description: 'Aggressive growth-focused portfolio with tech stocks',
    type: 'individual',
    currency: 'USD',
    settings: {
      rebalanceFrequency: 'quarterly',
      riskLevel: 'aggressive',
      targetAllocation: {
        stocks: 80,
        bonds: 15,
        cash: 5
      }
    }
  },
  {
    name: 'Retirement Fund',
    description: 'Conservative retirement portfolio with steady growth',
    type: 'retirement',
    currency: 'USD',
    settings: {
      rebalanceFrequency: 'annually',
      riskLevel: 'conservative',
      targetAllocation: {
        stocks: 40,
        bonds: 50,
        cash: 10
      }
    }
  },
  {
    name: 'Dividend Portfolio',
    description: 'Income-focused portfolio with dividend-paying stocks',
    type: 'individual',
    currency: 'USD',
    settings: {
      rebalanceFrequency: 'monthly',
      riskLevel: 'moderate',
      targetAllocation: {
        stocks: 70,
        bonds: 25,
        cash: 5
      }
    }
  }
];

const sampleStocks = [
  { symbol: 'AAPL', name: 'Apple Inc.', basePrice: 150.00 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', basePrice: 2800.00 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', basePrice: 300.00 },
  { symbol: 'TSLA', name: 'Tesla Inc.', basePrice: 800.00 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', basePrice: 3200.00 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', basePrice: 500.00 },
  { symbol: 'META', name: 'Meta Platforms Inc.', basePrice: 350.00 },
  { symbol: 'NFLX', name: 'Netflix Inc.', basePrice: 450.00 }
];

async function seedData() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/investment-portfolio');
    console.log('📦 Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Portfolio.deleteMany({});
    await Transaction.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Create users
    const createdUsers = [];
    for (const userData of sampleUsers) {
      const user = await User.create(userData);
      createdUsers.push(user);
      console.log(`👤 Created user: ${user.email}`);
    }

    // Create portfolios for each user
    const createdPortfolios = [];
    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];
      const portfolioData = samplePortfolios[i % samplePortfolios.length];
      
      const portfolio = await Portfolio.create({
        ...portfolioData,
        userId: user._id
      });
      
      createdPortfolios.push(portfolio);
      console.log(`📊 Created portfolio: ${portfolio.name} for ${user.email}`);
    }

    // Create sample transactions
    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];
      const portfolio = createdPortfolios[i];
      
      // Add some initial holdings
      for (let j = 0; j < 3; j++) {
        const stock = sampleStocks[j];
        const shares = Math.floor(Math.random() * 100) + 10;
        const price = stock.basePrice * (0.8 + Math.random() * 0.4); // ±20% variation
        
        // Create buy transaction
        await Transaction.create({
          userId: user._id,
          portfolioId: portfolio._id,
          type: 'buy',
          symbol: stock.symbol,
          shares,
          price,
          amount: shares * price,
          fees: Math.random() * 10,
          date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Random date in last 30 days
          notes: `Initial purchase of ${stock.name}`,
          metadata: {
            broker: 'Sample Broker',
            market: 'NASDAQ'
          }
        });

        // Update portfolio holding
        portfolio.updateHolding(stock.symbol, shares, price, 'buy');
      }
      
      // Add some additional transactions
      for (let j = 0; j < 5; j++) {
        const stock = sampleStocks[Math.floor(Math.random() * sampleStocks.length)];
        const transactionType = Math.random() > 0.7 ? 'sell' : 'buy';
        const shares = Math.floor(Math.random() * 50) + 5;
        const price = stock.basePrice * (0.7 + Math.random() * 0.6); // ±30% variation
        
        await Transaction.create({
          userId: user._id,
          portfolioId: portfolio._id,
          type: transactionType,
          symbol: stock.symbol,
          shares,
          price,
          amount: shares * price,
          fees: Math.random() * 8,
          date: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000), // Random date in last 90 days
          notes: `${transactionType} transaction of ${stock.name}`,
          metadata: {
            broker: 'Sample Broker',
            market: 'NASDAQ'
          }
        });

        // Update portfolio holding
        portfolio.updateHolding(stock.symbol, shares, price, transactionType);
      }

      // Add some dividend transactions
      for (let j = 0; j < 3; j++) {
        const stock = sampleStocks[Math.floor(Math.random() * sampleStocks.length)];
        const dividendAmount = Math.random() * 100 + 10;
        
        await Transaction.create({
          userId: user._id,
          portfolioId: portfolio._id,
          type: 'dividend',
          symbol: stock.symbol,
          amount: dividendAmount,
          date: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000), // Random date in last 180 days
          notes: `Dividend payment from ${stock.name}`,
          metadata: {
            broker: 'Sample Broker',
            market: 'NASDAQ'
          }
        });
      }

      // Save updated portfolio
      await portfolio.save();
      console.log(`💼 Added transactions for portfolio: ${portfolio.name}`);
    }

    console.log('\n✅ Data seeding completed successfully!');
    console.log('\n📋 Sample Data Summary:');
    console.log(`👥 Users created: ${createdUsers.length}`);
    console.log(`📊 Portfolios created: ${createdPortfolios.length}`);
    
    const totalTransactions = await Transaction.countDocuments();
    console.log(`💱 Total transactions created: ${totalTransactions}`);
    
    console.log('\n🔑 Sample Login Credentials:');
    sampleUsers.forEach(user => {
      console.log(`   Email: ${user.email} | Password: password123`);
    });

  } catch (error) {
    console.error('❌ Error seeding data:', error);
  } finally {
    // Close database connection
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed');
    process.exit(0);
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedData();
}

module.exports = seedData;
