const express = require('express');
const router = express.Router();
const alertController = require('../controllers/alertController');

router.get('/', alertController.getAll);
router.get('/:id', alertController.getById);
router.post('/', alertController.create);
router.put('/:id', alertController.update);
router.delete('/:id', alertController.delete);
router.put('/:id/acknowledge', alertController.acknowledge);
router.put('/:id/resolve', alertController.resolve);
router.get('/pending', alertController.getPending);
router.get('/acknowledged', alertController.getAcknowledged);

module.exports = router;
