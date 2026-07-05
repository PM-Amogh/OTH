const express = require('express');
const router = express.Router();
const sourceController = require('../controllers/sourceController');

router.get('/', sourceController.getAll);
router.get('/:id', sourceController.getById);
router.post('/', sourceController.create);
router.put('/:id', sourceController.update);
router.delete('/:id', sourceController.delete);
router.get('/:id/events', sourceController.getEvents);
router.get('/:id/status', sourceController.getStatus);

module.exports = router;
