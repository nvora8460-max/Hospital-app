const cron = require('node-cron');
const Appointment = require('../models/Appointment');
const env = require('../config/env');
const { sendAndLogNotification } = require('./notificationService');

let cronTask = null;
let reminderQueue = null;
let reminderWorker = null;

async function sendAppointmentReminder(appointmentId, reminderKind) {
  const flagField = reminderKind === '24h' ? 'remindersSent.h24' : 'remindersSent.h1';

  const appointment = await Appointment.findOneAndUpdate(
    {
      _id: appointmentId,
      status: { $in: ['booked', 'confirmed'] },
      [flagField]: { $ne: true },
    },
    { $set: { [flagField]: true } },
    { new: true }
  )
    .populate('patient', 'name email phone')
    .populate({
      path: 'doctor',
      populate: { path: 'user', select: 'name email' },
    });

  if (!appointment || !appointment.patient) return null;

  const doctorName = appointment.doctor?.user?.name || 'your doctor';
  const label = reminderKind === '24h' ? 'in 24 hours' : 'in 1 hour';
  const type = reminderKind === '24h' ? 'reminder_24h' : 'reminder_1h';

  return sendAndLogNotification({
    user: appointment.patient,
    appointmentId: appointment._id,
    type,
    subject: `Appointment Reminder: ${appointment.date} at ${appointment.startTime}`,
    message: `Hello ${appointment.patient.name},\n\nThis is a reminder that your appointment with Dr. ${doctorName} is coming up ${label} on ${appointment.date} at ${appointment.startTime}.\n\nPlease arrive 10 minutes early.`,
  });
}

async function processDueReminders(now = new Date()) {
  const in1Hour = new Date(now.getTime() + 60 * 60 * 1000);
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const due24h = await Appointment.find({
    status: { $in: ['booked', 'confirmed'] },
    scheduledAt: { $gt: in1Hour, $lte: in24Hours },
    'remindersSent.h24': { $ne: true },
  }).select('_id');

  const due1h = await Appointment.find({
    status: { $in: ['booked', 'confirmed'] },
    scheduledAt: { $gt: now, $lte: in1Hour },
    'remindersSent.h1': { $ne: true },
  }).select('_id');

  for (const appt of due24h) {
    await sendAppointmentReminder(appt._id, '24h');
  }
  for (const appt of due1h) {
    await sendAppointmentReminder(appt._id, '1h');
  }

  return { h24Processed: due24h.length, h1Processed: due1h.length };
}

async function scheduleAppointmentReminders(appointment) {
  if (!reminderQueue || !appointment?.scheduledAt) return;

  const nowMs = Date.now();
  const apptMs = new Date(appointment.scheduledAt).getTime();

  const delay24h = apptMs - 24 * 60 * 60 * 1000 - nowMs;
  const delay1h = apptMs - 1 * 60 * 60 * 1000 - nowMs;

  if (delay24h > 0) {
    await reminderQueue.add(
      'reminder-24h',
      { appointmentId: String(appointment._id), reminderKind: '24h' },
      { delay: delay24h, jobId: `rem-24h-${appointment._id}`, removeOnComplete: true }
    );
  }

  if (delay1h > 0) {
    await reminderQueue.add(
      'reminder-1h',
      { appointmentId: String(appointment._id), reminderKind: '1h' },
      { delay: delay1h, jobId: `rem-1h-${appointment._id}`, removeOnComplete: true }
    );
  }
}

function startReminderScheduler() {
  if (env.nodeEnv === 'test') return;

  if (env.redisUrl) {
    try {
      const { Queue, Worker } = require('bullmq');
      const IORedis = require('ioredis');
      const connection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });

      reminderQueue = new Queue('appointment-reminders', { connection });
      reminderWorker = new Worker(
        'appointment-reminders',
        async (job) => {
          const { appointmentId, reminderKind } = job.data;
          await sendAppointmentReminder(appointmentId, reminderKind);
        },
        { connection }
      );
      console.log('[Reminders] BullMQ + Redis reminder worker started');
      return;
    } catch (err) {
      console.warn('[Reminders] Redis/BullMQ failed, falling back to node-cron:', err.message);
    }
  }

  // MVP / zero-config fallback using node-cron every minute
  cronTask = cron.schedule('* * * * *', () => {
    processDueReminders().catch((err) => {
      console.error('[Reminders] Cron job failed:', err.message);
    });
  });
  console.log('[Reminders] node-cron reminder scheduler started');
}

async function stopReminderScheduler() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
  if (reminderWorker) {
    await reminderWorker.close();
    reminderWorker = null;
  }
  if (reminderQueue) {
    await reminderQueue.close();
    reminderQueue = null;
  }
}

module.exports = {
  startReminderScheduler,
  stopReminderScheduler,
  scheduleAppointmentReminders,
  processDueReminders,
  sendAppointmentReminder,
};

