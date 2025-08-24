const redis = require('redis');

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = redis.createClient({
      url: process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`
    });

    redisClient.on('error', (err) => {
      console.error('❌ Redis Client Error:', err);
    });

    redisClient.on('connect', () => {
      console.log('🔴 Redis Connected');
    });

    redisClient.on('ready', () => {
      console.log('✅ Redis Ready');
    });

    redisClient.on('end', () => {
      console.log('🔴 Redis Connection Ended');
    });

    await redisClient.connect();

  } catch (error) {
    console.error('❌ Redis connection failed:', error.message);
    // Don't exit process for Redis connection failure
    // API can still work without caching
  }
};

const getRedisClient = () => {
  return redisClient;
};

const closeRedis = async () => {
  if (redisClient) {
    await redisClient.quit();
  }
};

module.exports = {
  connectRedis,
  getRedisClient,
  closeRedis
};
