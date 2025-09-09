const express = require('express');
const router = express.Router();
const Trade = require('../models/Trade');
const Check = require('../models/Check');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const receiptDir = './uploads/receipts';
if (!fs.existsSync(receiptDir)) {
  fs.mkdirSync(receiptDir, { recursive: true });
}

// Multer configuration for wire transfer receipts
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/receipts');
  },
  filename: (req, file, cb) => {
    cb(null, `receipt-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Get all trades with pagination and filters
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, status, paymentMethod, startDate, endDate } = req.query;
    
    // Build filter
    const filter = {};
    if (status) filter.status = status;
    if (paymentMethod) filter.paymentMethod = paymentMethod;
    
    // Date range filter
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        filter.date.$gte = new Date(startDate);
      }
      if (endDate) {
        const endDateObj = new Date(endDate);
        endDateObj.setHours(23, 59, 59, 999);
        filter.date.$lte = endDateObj;
      }
    }

    const trades = await Trade.find(filter)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ date: -1 })
      .exec();
      
    const count = await Trade.countDocuments(filter);
    
    res.json({
      trades,
      totalPages: Math.ceil(count / limit),
      currentPage: page
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search trades
router.get('/search', async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.length < 3) {
      return res.status(400).json({ message: 'Search query must be at least 3 characters' });
    }
    
    // Search in multiple fields
    const trades = await Trade.find({
      $or: [
        { tradeNumber: { $regex: query, $options: 'i' } },
        { 'customer.name': { $regex: query, $options: 'i' } },
        { 'items.description': { $regex: query, $options: 'i' } }
      ]
    }).limit(20);
    
    res.json(trades);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get trade by ID
router.get('/:id', async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id)
      .populate('paymentDetails.checkId');
    
    if (!trade) {
      return res.status(404).json({ message: 'Trade not found' });
    }
    
    res.json(trade);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create a new trade
router.post('/', upload.single('transferReceipt'), async (req, res) => {
  try {
    const tradeData = JSON.parse(req.body.tradeData);
    
    // Handle payment details based on payment method
    if (tradeData.paymentMethod === 'wire' && req.file) {
      // For wire transfers, require receipt upload
      tradeData.paymentDetails = {
        transferReceipt: `/uploads/receipts/${req.file.filename}`
      };
    } else if (tradeData.paymentMethod === 'check' && tradeData.paymentDetails?.checkId) {
      // For checks, validate check existence
      const check = await Check.findById(tradeData.paymentDetails.checkId);
      if (!check) {
        return res.status(400).json({ message: 'Check not found' });
      }
    }
    
    // Generate trade number if not provided
    if (!tradeData.tradeNumber) {
      const count = await Trade.countDocuments();
      tradeData.tradeNumber = `TR-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, '0')}`;
    }
    
    const trade = new Trade(tradeData);
    const savedTrade = await trade.save();
    
    res.status(201).json(savedTrade);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update a trade
router.patch('/:id', upload.single('transferReceipt'), async (req, res) => {
  try {
    const updates = JSON.parse(req.body.tradeData);
    updates.updatedAt = new Date();
    
    // Handle receipt upload if provided
    if (req.file && (updates.paymentMethod === 'wire' || !updates.paymentMethod)) {
      updates.paymentDetails = updates.paymentDetails || {};
      updates.paymentDetails.transferReceipt = `/uploads/receipts/${req.file.filename}`;
    }
    
    const trade = await Trade.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true }
    );
    
    if (!trade) {
      return res.status(404).json({ message: 'Trade not found' });
    }
    
    res.json(trade);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a trade
router.delete('/:id', async (req, res) => {
  try {
    const trade = await Trade.findById(req.params.id);
    
    if (!trade) {
      return res.status(404).json({ message: 'Trade not found' });
    }
    
    // Handle file deletion if needed
    if (trade.paymentMethod === 'wire' && trade.paymentDetails?.transferReceipt) {
      const filePath = path.join(__dirname, '..', trade.paymentDetails.transferReceipt);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    
    await Trade.findByIdAndDelete(req.params.id);
    res.json({ message: 'Trade deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;