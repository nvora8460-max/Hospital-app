const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
    },
    type: {
      type: String,
      enum: [
        'booking_confirmation',
        'reminder_24h',
        'reminder_1h',
        'cancellation',
        'reschedule',
        'prescription_ready',
      ],
      required: true,
    },
    channel: {
      type: String,
      enum: ['email', 'sms', 'in_app'],
      default: 'email',
    },
    recipient: {
      type: String,
      default: '',
    },
    subject: {
      type: String,
      default: '',
    },
    message: {
      type: String,
      required: true,
    },
    sentAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
    },
    error: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

