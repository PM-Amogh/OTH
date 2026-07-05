const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Alert = sequelize.define('Alert', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  event_id: {
    type: DataTypes.UUID,
    index: true
  },
  alert_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
    index: true
  },
  severity: {
    type: DataTypes.ENUM('critical', 'high', 'medium', 'low'),
    allowNull: false
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  rule_id: {
    type: DataTypes.UUID
  },
  status: {
    type: DataTypes.ENUM('pending', 'acknowledged', 'resolved'),
    defaultValue: 'pending',
    index: true
  },
  acknowledged_by: {
    type: DataTypes.STRING(100)
  },
  acknowledged_at: {
    type: DataTypes.DATE
  },
  resolved_at: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'alerts',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Alert;
