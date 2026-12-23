const Notification = require('../models/Notification');
const { sendEmail } = require('./emailService');

async function sendAndLogNotification({
  user,
  appointmentId,
  type,
  subject,
  message,
  html,
}) {
  const notification = await Notification.create({
    user: user._id,
    appointment: appointmentId,
    type,
    channel: 'email',
    recipient: user.email,
    subject,
    message,
    status: 'pending',
  });

  try {
    await sendEmail({
      to: user.email,
      subject,
      text: message,
      html: html || `<p>${message.replace(/\n/g, '<br/>')}</p>`,
    });

    notification.status = 'sent';
    notification.sentAt = new Date();
    await notification.save();
  } catch (err) {
    notification.status = 'failed';
    notification.error = err.message;
    await notification.save();
  }

  return notification;
}

module.exports = { sendAndLogNotification };

