const axios = require('axios');
const db = require('../config/database');
const logger = require('../utils/logger');

class NotificationService {
  constructor() {
    this.channels = {
      email: [],
      webhook: [],
      slack: [],
      syslog: []
    };
  }

  async initialize() {
    await this.loadConfig();
    logger.info('Notification service initialized');
  }

  async loadConfig() {
    try {
      const result = await db.query("SELECT * FROM notification_config WHERE enabled = true");
      result.rows.forEach(config => {
        if (!this.channels[config.channel]) {
          this.channels[config.channel] = [];
        }
        this.channels[config.channel].push(config);
      });
    } catch (error) {
      logger.warn('Could not load notification config, using defaults');
    }
  }

  async sendNotification(alert, channels = ['webhook']) {
    const results = [];

    for (const channel of channels) {
      try {
        const result = await this.sendToChannel(channel, alert);
        results.push({ channel, success: true, result });
      } catch (error) {
        logger.error(`Failed to send notification to ${channel}:`, error);
        results.push({ channel, success: false, error: error.message });
      }
    }

    return results;
  }

  async sendToChannel(channel, alert) {
    switch (channel) {
      case 'webhook':
        return this.sendWebhook(alert);
      case 'email':
        return this.sendEmail(alert);
      case 'slack':
        return this.sendSlack(alert);
      case 'syslog':
        return this.sendSyslog(alert);
      default:
        logger.warn(`Unknown notification channel: ${channel}`);
        return null;
    }
  }

  async sendWebhook(alert) {
    const webhooks = this.channels.webhook;
    const results = [];

    for (const webhook of webhooks) {
      try {
        const response = await axios.post(webhook.config.url, {
          alert: alert,
          timestamp: new Date().toISOString()
        }, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${webhook.config.api_key}`
          },
          timeout: 5000
        });
        results.push({ webhook: webhook.id, status: response.status });
      } catch (error) {
        logger.error(`Webhook failed for ${webhook.id}:`, error.message);
      }
    }

    return results;
  }

  async sendEmail(alert) {
    const emails = this.channels.email;
    const results = [];

    for (const email of emails) {
      logger.info(`Sending email alert to ${email.config.to}: ${alert.message}`);
      results.push({ email: email.id, sent: true });
    }

    return results;
  }

  async sendSlack(alert) {
    const slacks = this.channels.slack;
    const results = [];

    const severityEmoji = {
      critical: ':rotating_light:',
      high: ':warning:',
      medium: ':large_yellow_circle:',
      low: ':white_circle:'
    };

    const payload = {
      text: `${severityEmoji[alert.severity] || ''} *${alert.severity.toUpperCase()}* Alert`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${alert.alert_type}*\n${alert.message}`
          }
        },
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `Event ID: ${alert.event_id}`
            }
          ]
        }
      ]
    };

    for (const slack of slacks) {
      try {
        const response = await axios.post(slack.config.webhook_url, payload, { timeout: 5000 });
        results.push({ slack: slack.id, status: response.status });
      } catch (error) {
        logger.error(`Slack notification failed:`, error.message);
      }
    }

    return results;
  }

  async sendSyslog(alert) {
    logger.info(`[SYSLOG] ${alert.severity}: ${alert.alert_type} - ${alert.message}`);
    return { sent: true };
  }

  async notifyNewEvent(event) {
    const query = `
      SELECT * FROM alert_rules 
      WHERE enabled = true 
      AND event_type = $1
    `;
    const rules = await db.query(query, [event.event_type]);

    for (const rule of rules.rows) {
      if (this.evaluateRule(rule, event)) {
        const alert = await this.createAlertFromRule(rule, event);
        await this.sendNotification(alert, rule.notification_channels || ['webhook']);
      }
    }
  }

  evaluateRule(rule, event) {
    if (!rule.conditions) return true;
    const conditions = typeof rule.conditions === 'string' 
      ? JSON.parse(rule.conditions) 
      : rule.conditions;
    return conditions.every(c => event[c.field] === c.value);
  }

  async createAlertFromRule(rule, event) {
    const result = await db.query(
      'INSERT INTO alerts (event_id, alert_type, severity, message, rule_id, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [event.event_id, rule.alert_type, rule.severity || event.severity, `${rule.name}: ${event.title}`, rule.id, 'pending']
    );
    return result.rows[0];
  }
}

module.exports = new NotificationService();
