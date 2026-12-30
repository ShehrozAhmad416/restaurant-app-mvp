const express = require('express');
const {
  getMenu,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { protect, managerOnly } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

// Only maps URLs to controller functions. All database code is in the controller.
const router = express.Router();

router.get('/', getMenu); // anyone can view the menu
router.get('/:id', validateObjectId, getMenuItem);
router.post('/', protect, managerOnly, createMenuItem);
router.put('/:id', validateObjectId, protect, managerOnly, updateMenuItem);
router.delete('/:id', validateObjectId, protect, managerOnly, deleteMenuItem);

module.exports = router;
