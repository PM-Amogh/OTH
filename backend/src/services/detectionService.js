const db = require('../config/database');
const logger = require('../utils/logger');

class DetectionService {
  constructor() {
    this.rules = [];
    this.engines = new Map();
  }

  async initialize() {
    logger.info('Initializing detection service');
    await this.loadRules();
    await this.initializeEngines();
  }

  async loadRules() {
    try {
      const result = await db.query("SELECT * FROM detection_rules WHERE enabled = true");
      this.rules = result.rows;
      logger.info(`Loaded ${this.rules.length} detection rules`);
    } catch (error) {
      logger.error('Error loading rules:', error);
      this.rules = [];
    }
  }

  async initializeEngines() {
    this.engines.set('routing', { name: 'routing', enabled: true });
    this.engines.set('latency', { name: 'latency', enabled: true });
    this.engines.set('scanning', { name: 'scanning', enabled: true });
    this.engines.set('outage', { name: 'outage', enabled: true });
    this.engines.set('attack', { name: 'attack', enabled: true });
    logger.info('Detection engines initialized');
  }

  async analyzeEvent(event) {
    const detections = [];

    for (const rule of this.rules) {
      try {
        const detection = await this.evaluateRule(rule, event);
        if (detection) {
          detections.push(detection);
        }
      } catch (error) {
        logger.error(`Error evaluating rule ${rule.rule_id}:`, error);
      }
    }

    for (const [name, engine] of this.engines) {
      if (engine.enabled) {
        try {
          const result = await this.runEngine(name, event);
          if (result) {
            detections.push(result);
          }
        } catch (error) {
          logger.error(`Error in engine ${name}:`, error);
        }
      }
    }

    return detections;
  }

  async evaluateRule(rule, event) {
    if (!rule.conditions) return null;

    const conditions = typeof rule.conditions === 'string' 
      ? JSON.parse(rule.conditions) 
      : rule.conditions;

    let matched = true;
    for (const condition of conditions) {
      const value = event[condition.field];
      switch (condition.operator) {
        case 'equals':
          matched = value === condition.value;
          break;
        case 'contains':
          matched = String(value).includes(condition.value);
          break;
        case 'gt':
          matched = Number(value) > condition.value;
          break;
        case 'lt':
          matched = Number(value) < condition.value;
          break;
        case 'in':
          matched = condition.value.includes(value);
          break;
      }
      if (!matched) break;
    }

    if (matched) {
      return {
        rule_id: rule.rule_id,
        rule_name: rule.name,
        severity: rule.severity || event.severity,
        confidence: rule.confidence || 0.8,
        description: rule.description,
        recommendations: rule.recommendations
      };
    }

    return null;
  }

  async runEngine(engineName, event) {
    switch (engineName) {
      case 'routing':
        return this.detectRoutingAnomaly(event);
      case 'latency':
        return this.detectLatencyAnomaly(event);
      case 'scanning':
        return this.detectScanningActivity(event);
      case 'outage':
        return this.detectOutage(event);
      case 'attack':
        return this.detectAttack(event);
      default:
        return null;
    }
  }

  detectRoutingAnomaly(event) {
    if (event.event_type === 'bgp_hijack' || event.event_type === 'bgp_leak') {
      return {
        engine: 'routing',
        type: 'routing_anomaly',
        severity: 'high',
        description: `Routing anomaly detected: ${event.title}`
      };
    }
    return null;
  }

  detectLatencyAnomaly(event) {
    if (event.event_type === 'latency_spike' && event.metadata?.latency_increase > 100) {
      return {
        engine: 'latency',
        type: 'latency_anomaly',
        severity: 'medium',
        description: `Significant latency increase detected`
      };
    }
    return null;
  }

  detectScanningActivity(event) {
    if (event.event_type === 'port_scan' || event.event_type === 'web_scan') {
      return {
        engine: 'scanning',
        type: 'scanning_activity',
        severity: 'medium',
        description: `Scanning activity detected from ${event.source_name || 'unknown source'}`
      };
    }
    return null;
  }

  detectOutage(event) {
    if (event.event_type === 'outage' || event.event_type === 'connectivity_loss') {
      return {
        engine: 'outage',
        type: 'network_outage',
        severity: 'high',
        description: `Network outage detected in ${event.country_code || 'unknown region'}`
      };
    }
    return null;
  }

  detectAttack(event) {
    const attackTypes = ['ddos', 'malware', 'phishing', 'intrusion'];
    if (attackTypes.includes(event.event_type)) {
      return {
        engine: 'attack',
        type: 'security_attack',
        severity: event.severity,
        description: `Security attack detected: ${event.title}`
      };
    }
    return null;
  }

  async createAlert(detection, event) {
    const query = `
      INSERT INTO alerts (event_id, alert_type, severity, message, rule_id, status)
      VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING *
    `;
    const result = await db.query(query, [
      event.event_id,
      detection.type,
      detection.severity,
      detection.description,
      detection.rule_id
    ]);
    return result.rows[0];
  }
}

module.exports = new DetectionService();
