const { v4: uuidv4 } = require('uuid');

const generateId = () => uuidv4();

const paginate = (page = 1, limit = 50) => {
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;
  return { page: pageNum, limit: limitNum, offset };
};

const formatResponse = (data, total, page, limit) => ({
  data,
  pagination: {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit)
  }
});

const parseFilters = (query) => {
  const filters = {};
  const allowedFilters = ['type', 'severity', 'source', 'country', 'start', 'end'];
  
  Object.keys(query).forEach(key => {
    if (allowedFilters.includes(key) && query[key]) {
      filters[key] = query[key];
    }
  });
  
  return filters;
};

const sanitizeInput = (input) => {
  if (typeof input === 'string') {
    return input.replace(/[<>]/g, '').trim();
  }
  return input;
};

const calculateHash = (data) => {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
};

const debounce = (fn, delay) => {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
};

const throttle = (fn, limit) => {
  let inThrottle;
  return (...args) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

const formatDate = (date) => {
  return new Date(date).toISOString();
};

const parseDateRange = (start, end) => {
  const startDate = start ? new Date(start) : new Date(Date.now() - 24 * 60 * 60 * 1000);
  const endDate = end ? new Date(end) : new Date();
  return { startDate, endDate };
};

module.exports = {
  generateId,
  paginate,
  formatResponse,
  parseFilters,
  sanitizeInput,
  calculateHash,
  debounce,
  throttle,
  formatDate,
  parseDateRange
};
