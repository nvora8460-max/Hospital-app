const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    specialization: {
      type: String,
      required: true,
      trim: true,
    },
    qualification: {
      type: String,
      default: 'MBBS, MD',
      trim: true,
    },
    experience: {
      type: Number,
      required: true,
      min: 0,
      default: 1,
    },
    fee: {
      type: Number,
      required: true,
      min: 0,
      default: 500,
    },
    slotDuration: {
      type: Number,
      required: true,
      min: 10,
      max: 120,
      default: 30,
    },
    roomNumber: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

doctorSchema.index({ department: 1, isActive: 1 });
doctorSchema.index({ specialization: 1 });

module.exports = mongoose.model('Doctor', doctorSchema);

