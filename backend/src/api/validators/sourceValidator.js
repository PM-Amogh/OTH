const Joi = require('joi');

const sourceValidator = {
  create: Joi.object({
    name: Joi.string().required().min(3).max(100),
    type: Joi.string().required().valid(
      'bgp', 'atlas', 'ioda', 'outage', 'threat', 'radar', 'taxii', 'anomali', 'netcraft', 'greynoise', 'simulator'
    ),
    config: Joi.object({
      url: Joi.string().uri(),
      api_key: Joi.string().allow(''),
      collection_interval: Joi.number().integer().min(60),
      enabled: Joi.boolean()
    }).required(),
    enabled: Joi.boolean().default(true)
  }),
  
  update: Joi.object({
    name: Joi.string().min(3).max(100),
    type: Joi.string().valid(
      'bgp', 'atlas', 'ioda', 'outage', 'threat', 'radar', 'taxii', 'anomali', 'netcraft', 'greynoise', 'simulator'
    ),
    config: Joi.object({
      url: Joi.string().uri(),
      api_key: Joi.string().allow(''),
      collection_interval: Joi.number().integer().min(60),
      enabled: Joi.boolean()
    }),
    enabled: Joi.boolean()
  })
};

module.exports = sourceValidator;
