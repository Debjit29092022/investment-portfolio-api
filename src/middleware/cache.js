const { getRedisClient } = require('../config/redis');

const cache = (duration = 300) => { // Default 5 minutes
  return async (req, res, next) => {
    const redisClient = getRedisClient();
    
    if (!redisClient) {
      return next(); // Skip caching if Redis is not available
    }

    try {
      // Create cache key from request
      const key = `cache:${req.originalUrl || req.url}`;
      
      // Try to get cached response
      const cachedResponse = await redisClient.get(key);
      
      if (cachedResponse) {
        const data = JSON.parse(cachedResponse);
        return res.json(data);
      }

      // Store original send method
      const originalSend = res.json;
      
      // Override send method to cache response
      res.json = function(data) {
        // Cache the response
        if (redisClient && data) {
          redisClient.setEx(key, duration, JSON.stringify(data))
            .catch(err => console.error('Cache set error:', err));
        }
        
        // Call original send method
        return originalSend.call(this, data);
      };

      next();
    } catch (error) {
      console.error('Cache middleware error:', error);
      next(); // Continue without caching
    }
  };
};

// Clear cache for specific patterns
const clearCache = async (pattern) => {
  const redisClient = getRedisClient();
  
  if (!redisClient) {
    return;
  }

  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      console.log(`Cleared ${keys.length} cache keys for pattern: ${pattern}`);
    }
  } catch (error) {
    console.error('Cache clear error:', error);
  }
};

// Clear user-specific cache
const clearUserCache = async (userId) => {
  await clearCache(`cache:*/users/${userId}*`);
  await clearCache(`cache:*/portfolios/*user=${userId}*`);
  await clearCache(`cache:*/transactions/*user=${userId}*`);
};

// Clear portfolio cache
const clearPortfolioCache = async (portfolioId) => {
  await clearCache(`cache:*/portfolios/${portfolioId}*`);
  await clearCache(`cache:*/portfolios/*portfolio=${portfolioId}*`);
};

module.exports = {
  cache,
  clearCache,
  clearUserCache,
  clearPortfolioCache
};
