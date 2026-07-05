const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Metric = sequelize.define('Metric', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    index: true
  },
  value: {
    type: DataTypes.FLOAT,
    allowNull: false
  },
  unit: {
    type: DataTypes.STRING(20)
  },
  source: {
    type: DataTypes.STRING(50)
  },
  tags: {
    type: DataTypes.JSONB,
    defaultValue: {}
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false,
    index: true,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'metrics',
  timestamps: false,
  indexes: [
    { fields: ['name', 'timestamp'] },
    { fields: ['source', 'timestamp'] }
  ]
});

module.exports = Metric;
