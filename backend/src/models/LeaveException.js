const mongoose = require('mongoose');

const leaveExceptionSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    date: {
      type: String, 
      required: true,
    },
    type: {
      type: String,
      enum: ['full-day', 'partial'],
      default: 'full-day',
    },
    startTime: {
      type: String,
      default: '',
    },
    endTime: {
      type: String, 
      default: '',
    },
    reason: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

leaveExceptionSchema.index({ doctor: 1, date: 1 });

module.exports = mongoose.model('LeaveException', leaveExceptionSchema);

