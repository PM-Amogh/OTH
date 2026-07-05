const { Pool } = require('pg');

let pool = null;
let useMock = true;
let mockData = {
  events: [],
  sources: [],
  alerts: []
};

const initDb = async () => {
  try {
    pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'oth_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      max: 5,
      connectionTimeoutMillis: 3000
    });

    await pool.query('SELECT 1');
    useMock = false;
    console.log('PostgreSQL connected');
    return true;
  } catch (e) {
    console.log('PostgreSQL not available, using in-memory data');
    useMock = true;
    initMockData();
    return false;
  }
};

const initMockData = () => {
  const eventTypes = ['bgp_hijack', 'outage', 'latency_spike', 'ddos', 'port_scan'];
  const severities = ['critical', 'high', 'medium', 'low'];
  const countries = ['US', 'CN', 'DE', 'FR', 'JP', 'IN', 'BR'];
  const sources = ['RIPE RIS', 'CAIDA IODA', 'RIPE Atlas', 'Cloudflare Radar'];

  for (let i = 0; i < 50; i++) {
    mockData.events.push({
      event_id: `evt-${i + 1}`,
      event_type: eventTypes[Math.floor(Math.random() * eventTypes.length)],
      severity: severities[Math.floor(Math.random() * severities.length)],
      title: `Sample Event ${i + 1}`,
      description: 'This is a sample event for testing',
      source_name: sources[Math.floor(Math.random() * sources.length)],
      country_code: countries[Math.floor(Math.random() * countries.length)],
      timestamp: new Date(Date.now() - Math.random() * 86400000 * 7).toISOString(),
      created_at: new Date().toISOString()
    });
  }

  mockData.sources = sources.map((name, i) => ({
    id: `src-${i + 1}`,
    name,
    type: ['bgp', 'atlas', 'ioda', 'radar'][i % 4],
    enabled: true
  }));
};

const query = async (text, params) => {
  if (useMock) {
    return mockQuery(text, params);
  }
  try {
    return await pool.query(text, params);
  } catch (e) {
    console.log('DB query failed, using mock:', e.message);
    return mockQuery(text, params);
  }
};

const mockQuery = (text, params) => {
  const lower = text.toLowerCase();
  
  if (lower.includes('from cyber_events')) {
    let rows = [...mockData.events];
    if (lower.includes('where')) {
      if (lower.includes("severity = 'critical'")) {
        rows = rows.filter(r => r.severity === 'critical');
      } else if (lower.includes('event_type =')) {
        const typeMatch = text.match(/event_type = \$(\d+)/);
        if (typeMatch) {
          rows = rows.filter(r => r.event_type === params[parseInt(typeMatch[1]) - 1]);
        }
      }
    }
    if (lower.includes('order by')) {
      rows.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }
    if (lower.includes('limit')) {
      const limMatch = text.match(/limit \$(\d+)/);
      if (limMatch) {
        rows = rows.slice(0, params[parseInt(limMatch[1]) - 1]);
      }
    }
    return { rows, rowCount: rows.length };
  }
  
  if (lower.includes('from sources')) {
    return { rows: mockData.sources, rowCount: mockData.sources.length };
  }
  
  if (lower.includes('count(*)')) {
    return { rows: [{ count: mockData.events.length }], rowCount: 1 };
  }
  
  return { rows: [], rowCount: 0 };
};

const getClient = async () => {
  if (useMock) return null;
  return await pool.connect();
};

module.exports = {
  pool,
  query,
  getClient,
  initDb,
  isMock: () => useMock
};
