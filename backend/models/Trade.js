const mongoose = require('mongoose');

const TradeSchema = new mongoose.Schema({
  tradeNumber: {
    type: String,
    required: true,
    unique: true
  },
  customer: {
    name: String,
    contact: String,
    address: String
  },
  date: {
    type: Date,
    default: Date.now
  },
  items: [{
    description: String,
    quantity: Number,
    unitPrice: Number,
    totalPrice: Number
  }],
  totalAmount: {
    type: Number,
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['check', 'wire', 'cash'],
    required: true
  },
  paymentDetails: {
    // Ödeme yöntemine göre değişebilen detaylar
    checkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Check' },
    transferReceipt: String, // Havale dekontu için URL
    cashNotes: String
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'canceled'],
    default: 'pending'
  },
  notes: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Trade', TradeSchema);