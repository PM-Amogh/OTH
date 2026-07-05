const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Event = sequelize.define('Event', {
  event_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  event_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
    index: true
  },
  severity: {
    type: DataTypes.ENUM('critical', 'high', 'medium', 'low'),
    allowNull: false,
    index: true
  },
  title: {
    type: DataTypes.STRING(500),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT
  },
  source_id: {
    type: DataTypes.UUID,
    index: true
  },
  source_name: {
    type: DataTypes.STRING(100),
    index: true
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false,
    index: true
  },
  country_code: {
    type: DataTypes.STRING(2),
    index: true
  },
  asn: {
    type: DataTypes.INTEGER
  },
  ip_address: {
    type: DataTypes.STRING(45)
  },
  latitude: {
    type: DataTypes.FLOAT
  },
  longitude: {
    type: DataTypes.FLOAT
  },
  metadata: {
    type: DataTypes.JSONB,
    defaultValue: {}
  }
}, {
  tableName: 'cyber_events',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['event_type', 'timestamp'] },
    { fields: ['severity', 'timestamp'] },
    { fields: ['source_name', 'timestamp'] }
  ]
});

module.exports = Event;
