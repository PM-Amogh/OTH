const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { validateEvent } = require('../middleware/validation');

router.get('/', eventController.getAll);
router.get('/:id', eventController.getById);
router.post('/', validateEvent, eventController.create);
router.put('/:id', validateEvent, eventController.update);
router.delete('/:id', eventController.delete);
router.get('/type/:type', eventController.getByType);
router.get('/severity/:severity', eventController.getBySeverity);
router.get('/country/:countryCode', eventController.getByCountry);
router.get('/source/:sourceId', eventController.getBySource);
router.get('/time-range/:start/:end', eventController.getByTimeRange);

module.exports = router;
