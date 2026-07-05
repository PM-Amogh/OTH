const Joi = require('joi');

const eventValidator = {
  create: Joi.object({
    event_type: Joi.string().required(),
    severity: Joi.string().valid('critical', 'high', 'medium', 'low').required(),
    title: Joi.string().required(),
    description: Joi.string().allow(''),
    source_id: Joi.string().uuid().allow(null),
    source_name: Joi.string(),
    timestamp: Joi.date().iso(),
    country_code: Joi.string().length(2).allow(null),
    asn: Joi.number().integer().positive().allow(null),
    ip_address: Joi.string().ip().allow(null),
    latitude: Joi.number().min(-90).max(90).allow(null),
    longitude: Joi.number().min(-180).max(180).allow(null),
    metadata: Joi.object().allow(null)
  }),
  
  update: Joi.object({
    event_type: Joi.string(),
    severity: Joi.string().valid('critical', 'high', 'medium', 'low'),
    title: Joi.string(),
    description: Joi.string().allow(''),
    source_id: Joi.string().uuid().allow(null),
    source_name: Joi.string(),
    country_code: Joi.string().length(2).allow(null),
    asn: Joi.number().integer().positive().allow(null),
    ip_address: Joi.string().ip().allow(null),
    latitude: Joi.number().min(-90).max(90).allow(null),
    longitude: Joi.number().min(-180).max(180).allow(null),
    metadata: Joi.object().allow(null)
  }),
  
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50),
    type: Joi.string(),
    severity: Joi.string().valid('critical', 'high', 'medium', 'low'),
    source: Joi.string(),
    country: Joi.string().length(2),
    start: Joi.date().iso(),
    end: Joi.date().iso()
  })
};

module.exports = eventValidator;
