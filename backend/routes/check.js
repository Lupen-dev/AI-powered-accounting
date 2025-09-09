const express = require('express');
const router = express.Router();
const Check = require('../models/Check');
const multer = require('multer');
const path = require('path');

// Multer configuration for check images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/checks');
  },
  filename: (req, file, cb) => {
    cb(null, `check-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Get all checks with pagination
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, status, dueDate } = req.query;
    
    // Build filter
    const filter = {};
    if (status) filter.status = status;
    if (dueDate) {
      const date = new Date(dueDate);
      filter.dueDate = {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999))
      };
    }

    const checks = await Check.find(filter)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ dueDate: 1 })
      .exec();
      
    const count = await Check.countDocuments(filter);
    
    res.json({
      checks,
      totalPages: Math.ceil(count / limit),
      currentPage: page
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search checks by number or other criteria
router.get('/search', async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.length < 3) {
      return res.status(400).json({ message: 'Search query must be at least 3 characters' });
    }
    
    // Search in multiple fields
    const checks = await Check.find({
      $or: [
        { checkNumber: { $regex: query, $options: 'i' } },
        { bankName: { $regex: query, $options: 'i' } },
        { drawingParty: { $regex: query, $options: 'i' } },
        { payee: { $regex: query, $options: 'i' } }
      ]
    }).limit(20);
    
    res.json(checks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get upcoming due dates
router.get('/upcoming-due', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const nextMonth = new Date(today);
    nextMonth.setMonth(today.getMonth() + 1);
    
    const checks = await Check.find({
      dueDate: { $gte: today, $lte: nextMonth },
      status: 'pending'
    }).sort({ dueDate: 1 });
    
    res.json(checks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get check by ID
router.get('/:id', async (req, res) => {
  try {
    const check = await Check.findById(req.params.id);
    if (!check) {
      return res.status(404).json({ message: 'Check not found' });
    }
    res.json(check);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create a new check with optional image upload
router.post('/', upload.single('image'), async (req, res) => {
  try {
    const checkData = req.body;
    
    // Add image URL if an image was uploaded
    if (req.file) {
      checkData.imageUrl = `/uploads/checks/${req.file.filename}`;
    }
    
    const check = new Check(checkData);
    const savedCheck = await check.save();
    res.status(201).json(savedCheck);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update a check
router.patch('/:id', upload.single('image'), async (req, res) => {
  try {
    const updates = req.body;
    updates.updatedAt = new Date();
    
    // Add image URL if an image was uploaded
    if (req.file) {
      updates.imageUrl = `/uploads/checks/${req.file.filename}`;
    }
    
    const check = await Check.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true }
    );
    
    if (!check) {
      return res.status(404).json({ message: 'Check not found' });
    }
    
    res.json(check);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a check
router.delete('/:id', async (req, res) => {
  try {
    const check = await Check.findById(req.params.id);
    
    if (!check) {
      return res.status(404).json({ message: 'Check not found' });
    }
    
    await check.remove();
    res.json({ message: 'Check deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;