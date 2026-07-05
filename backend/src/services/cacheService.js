const { redis } = require('../config/redis');
const logger = require('../utils/logger');

class CacheService {
  constructor() {
    this.defaultTTL = 300;
  }

  async get(key) {
    try {
      const data = await redis.get(key);
      if (data) {
        return JSON.parse(data);
      }
      return null;
    } catch (error) {
      logger.error(`Cache get error for key ${key}:`, error.message);
      return null;
    }
  }

  async set(key, value, ttl = this.defaultTTL) {
    try {
      await redis.setex(key, ttl, JSON.stringify(value));
      return true;
    } catch (error) {
      logger.error(`Cache set error for key ${key}:`, error.message);
      return false;
    }
  }

  async del(key) {
    try {
      await redis.del(key);
      return true;
    } catch (error) {
      logger.error(`Cache delete error for key ${key}:`, error.message);
      return false;
    }
  }

  async invalidatePattern(pattern) {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
      return true;
    } catch (error) {
      logger.error(`Cache invalidate error for pattern ${pattern}:`, error.message);
      return false;
    }
  }

  async getOrSet(key, fn, ttl = this.defaultTTL) {
    const cached = await this.get(key);
    if (cached) return cached;

    const value = await fn();
    await this.set(key, value, ttl);
    return value;
  }

  async increment(key, ttl = 60) {
    try {
      const result = await redis.incr(key);
      if (result === 1) {
        await redis.expire(key, ttl);
      }
      return result;
    } catch (error) {
      logger.error(`Cache increment error for key ${key}:`, error.message);
      return 0;
    }
  }

  async zadd(key, score, member) {
    try {
      await redis.zadd(key, score, member);
      return true;
    } catch (error) {
      logger.error(`Cache zadd error:`, error.message);
      return false;
    }
  }

  async zrange(key, start, stop, withScores = false) {
    try {
      return await redis.zrange(key, start, stop, withScores ? 'WITHSCORES' : null);
    } catch (error) {
      logger.error(`Cache zrange error:`, error.message);
      return [];
    }
  }
}

module.exports = new CacheService();
