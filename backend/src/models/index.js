const { sequelize } = require('../config/database');

const Event = require('./Event');
const Source = require('./Source');
const Alert = require('./Alert');
const User = require('./User');
const Metric = require('./Metric');

Event.belongsTo(Source, { foreignKey: 'source_id', as: 'source' });
Source.hasMany(Event, { foreignKey: 'source_id', as: 'events' });

Event.hasMany(Alert, { foreignKey: 'event_id', as: 'alerts' });
Alert.belongsTo(Event, { foreignKey: 'event_id', as: 'event' });

module.exports = {
  sequelize,
  Event,
  Source,
  Alert,
  User,
  Metric
};
