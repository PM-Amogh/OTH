const winston = require('winston');

const { combine, timestamp, printf } = winston.format;

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level}]: ${message}`;
    })
  ),
  defaultMeta: { service: 'overthehorizon-backend' },
  transports: [
    new winston.transports.Console({ colorize: true })
  ]
});

module.exports = logger;
