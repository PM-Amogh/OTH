const Joi = require('joi');
const logger = require('../../utils/logger');

const validateEvent = (req, res, next) => {
  const schema = Joi.object({
    event_type: Joi.string().required(),
    severity: Joi.string().valid('critical', 'high', 'medium', 'low').required(),
    title: Joi.string().required(),
    description: Joi.string().allow(''),
    source_id: Joi.string().uuid(),
    source_name: Joi.string(),
    timestamp: Joi.date(),
    country_code: Joi.string().length(2),
    asn: Joi.number().integer(),
    ip_address: Joi.string().ip(),
    location: Joi.object({
      lat: Joi.number(),
      lon: Joi.number()
    }),
    metadata: Joi.object()
  });
  
  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  next();
};

const validateSource = (req, res, next) => {
  const schema = Joi.object({
    name: Joi.string().required(),
    type: Joi.string().valid('bgp', 'atlas', 'ioda', 'outage', 'threat', 'radar').required(),
    config: Joi.object().required(),
    enabled: Joi.boolean()
  });
  
  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  next();
};

const validateAlert = (req, res, next) => {
  const schema = Joi.object({
    event_id: Joi.string().uuid(),
    alert_type: Joi.string().required(),
    severity: Joi.string().valid('critical', 'high', 'medium', 'low').required(),
    message: Joi.string().required(),
    rule_id: Joi.string()
  });
  
  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  next();
};

module.exports = { validateEvent, validateSource, validateAlert };
