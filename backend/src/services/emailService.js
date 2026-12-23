const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (env.smtp.host && env.smtp.user) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  } else {
    // Offline-safe JSON transport for local development and tests
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const mailer = getTransporter();
  const info = await mailer.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });

  if (!env.smtp.host && env.nodeEnv === 'development') {
    console.log(`[Email Preview] To: ${to} | Subject: ${subject}`);
  }

  return info;
}

module.exports = { sendEmail };

