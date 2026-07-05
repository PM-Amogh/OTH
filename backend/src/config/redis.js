class InMemoryCache {
  constructor() {
    this.cache = new Map();
  }

  async get(key) {
    const item = this.cache.get(key);
    if (!item) return null;
    if (item.expiry && Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key, value, ttl = 300) {
    this.cache.set(key, {
      value,
      expiry: ttl ? Date.now() + ttl * 1000 : null
    });
    return true;
  }

  async del(key) {
    this.cache.delete(key);
    return true;
  }

  async keys(pattern) {
    const regex = new RegExp(pattern.replace('*', '.*'));
    return Array.from(this.cache.keys()).filter(k => regex.test(k));
  }

  async incr(key) {
    const current = this.cache.get(key)?.value || 0;
    this.cache.set(key, { value: current + 1, expiry: null });
    return current + 1;
  }

  async expire(key, ttl) {
    const item = this.cache.get(key);
    if (item) {
      item.expiry = Date.now() + ttl * 1000;
    }
    return true;
  }

  async zadd(key, score, member) {
    return true;
  }

  async zrange(key, start, stop) {
    return [];
  }
}

const inMemoryCache = new InMemoryCache();

let redisClient = null;
let useInMemory = true;

try {
  const Redis = require('ioredis');
  redisClient = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    retryStrategy: (times) => {
      if (times > 1) {
        useInMemory = true;
        return null;
      }
      return 100;
    },
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    lazyConnect: true
  });

  redisClient.on('error', () => {});
  redisClient.on('ready', () => { useInMemory = false; });
  
  redisClient.connect().catch(() => { useInMemory = true; });
} catch (e) {
  useInMemory = true;
}

const redis = {
  get: async (...args) => useInMemory ? inMemoryCache.get(...args) : redisClient.get(...args),
  setex: async (...args) => useInMemory ? inMemoryCache.set(...args) : redisClient.setex(...args),
  del: async (...args) => useInMemory ? inMemoryCache.del(...args) : redisClient.del(...args),
  keys: async (...args) => useInMemory ? inMemoryCache.keys(...args) : redisClient.keys(...args),
  incr: async (...args) => useInMemory ? inMemoryCache.incr(...args) : redisClient.incr(...args),
  expire: async (...args) => useInMemory ? inMemoryCache.expire(...args) : redisClient.expire(...args),
  zadd: async (...args) => useInMemory ? inMemoryCache.zadd(...args) : redisClient.zadd(...args),
  zrange: async (...args) => useInMemory ? inMemoryCache.zrange(...args) : redisClient.zrange(...args)
};

module.exports = { redis, useInMemory };
