const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');

// Mock Redis for testing
jest.mock('../config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(),
  getRedisClient: jest.fn().mockReturnValue(null)
}));

// Mock MongoDB for testing
jest.mock('../config/database', () => ({
  connectDB: jest.fn().mockResolvedValue()
}));

describe('Investment Portfolio API', () => {
  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-secret';
  });

  afterAll(async () => {
    // Cleanup
    await mongoose.connection.close();
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('environment');
    });
  });

  describe('Authentication Endpoints', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/nonexistent')
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('message', 'Route not found');
    });
  });

  describe('Protected Routes', () => {
    it('should require authentication for protected routes', async () => {
      const response = await request(app)
        .get('/api/portfolios')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('message');
    });
  });
});

// Basic model tests
describe('Models', () => {
  describe('User Model', () => {
    it('should have required fields', () => {
      const User = require('../models/User');
      expect(User).toBeDefined();
      
      // Check if schema exists
      expect(User.schema).toBeDefined();
      expect(User.schema.paths.firstName).toBeDefined();
      expect(User.schema.paths.lastName).toBeDefined();
      expect(User.schema.paths.email).toBeDefined();
      expect(User.schema.paths.password).toBeDefined();
    });
  });

  describe('Portfolio Model', () => {
    it('should have required fields', () => {
      const Portfolio = require('../models/Portfolio');
      expect(Portfolio).toBeDefined();
      
      // Check if schema exists
      expect(Portfolio.schema).toBeDefined();
      expect(Portfolio.schema.paths.userId).toBeDefined();
      expect(Portfolio.schema.paths.name).toBeDefined();
      expect(Portfolio.schema.paths.holdings).toBeDefined();
    });
  });

  describe('Transaction Model', () => {
    it('should have required fields', () => {
      const Transaction = require('../models/Transaction');
      expect(Transaction).toBeDefined();
      
      // Check if schema exists
      expect(Transaction.schema).toBeDefined();
      expect(Transaction.schema.paths.userId).toBeDefined();
      expect(Transaction.schema.paths.portfolioId).toBeDefined();
      expect(Transaction.schema.paths.type).toBeDefined();
      expect(Transaction.schema.paths.amount).toBeDefined();
    });
  });
});

// Middleware tests
describe('Middleware', () => {
  describe('Rate Limiter', () => {
    it('should be defined', () => {
      const { rateLimiter } = require('../middleware/rateLimiter');
      expect(rateLimiter).toBeDefined();
    });
  });

  describe('Error Handler', () => {
    it('should be defined', () => {
      const errorHandler = require('../middleware/errorHandler');
      expect(errorHandler).toBeDefined();
    });
  });

  describe('Auth Middleware', () => {
    it('should be defined', () => {
      const { protect, authorize } = require('../middleware/auth');
      expect(protect).toBeDefined();
      expect(authorize).toBeDefined();
    });
  });
});
