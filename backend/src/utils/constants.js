module.exports = {
  JWT_SECRET: process.env.JWT_SECRET || 'oth-secret-key-change-in-production',
  JWT_EXPIRY: '24h',
  
  SEVERITY_LEVELS: ['critical', 'high', 'medium', 'low'],
  
  EVENT_TYPES: [
    'bgp_hijack',
    'bgp_leak',
    'latency_spike',
    'outage',
    'connectivity_loss',
    'port_scan',
    'web_scan',
    'ddos',
    'malware',
    'phishing',
    'intrusion',
    'anomaly'
  ],
  
  SOURCE_TYPES: [
    'bgp',
    'atlas',
    'ioda',
    'outage',
    'threat',
    'radar',
    'taxii',
    'anomali',
    'netcraft',
    'greynoise',
    'simulator'
  ],
  
  ALERT_STATUS: ['pending', 'acknowledged', 'resolved'],
  
  KAFKA_TOPICS: {
    EVENTS: 'cyber-events',
    ALERTS: 'cyber-alerts',
    METRICS: 'system-metrics'
  },
  
  CACHE_TTL: {
    SHORT: 60,
    MEDIUM: 300,
    LONG: 600,
    DAY: 86400
  },
  
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 50,
    MAX_LIMIT: 100
  }
};
