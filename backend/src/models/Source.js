const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Source = sequelize.define('Source', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true
  },
  type: {
    type: DataTypes.ENUM('bgp', 'atlas', 'ioda', 'outage', 'threat', 'radar', 'taxii', 'anomali', 'netcraft', 'greynoise', 'simulator'),
    allowNull: false
  },
  config: {
    type: DataTypes.JSONB,
    allowNull: false
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  last_collection: {
    type: DataTypes.DATE
  },
  event_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'sources',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Source;
