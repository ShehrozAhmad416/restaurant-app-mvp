const express = require('express');
const { getTables, validatePromo } = require('../controllers/tableController');

const tableRouter = express.Router();
tableRouter.get('/', getTables);

const promoRouter = express.Router();
promoRouter.post('/validate', validatePromo);

module.exports = { tableRouter, promoRouter };
