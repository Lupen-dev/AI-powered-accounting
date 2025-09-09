const mongoose = require('mongoose');

const CheckSchema = new mongoose.Schema({
  checkNumber: {
    type: String,
    required: true,
    index: true
  },
  amount: {
    type: Number,
    required: true
  },
  dueDate: {
    type: Date,
    required: true,
    index: true
  },
  bankName: String,
  drawingParty: String,
  payee: String,
  status: {
    type: String,
    enum: ['pending', 'collected', 'paid', 'bounced'],
    default: 'pending'
  },
  notes: String,
  imageUrl: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Vadesi yaklaşan çekleri bulmak için index
CheckSchema.index({ dueDate: 1, status: 1 });
// Çek numarasına göre arama yapmak için text index
CheckSchema.index({ checkNumber: 'text' });

module.exports = mongoose.model('Check', CheckSchema);