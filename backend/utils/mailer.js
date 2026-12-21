// Email delivery for password reset codes.
//
// When SMTP credentials are configured we send a real email. When they are not
// (typical in local development) we do NOT silently pretend to send: in
// production the request fails loudly, and in development the message is logged
// to the server console so the flow can still be tested end to end.

const nodemailer = require('nodemailer');

const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_SECURE =
  String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || SMTP_PORT === 465;
const SMTP_FROM =
  process.env.SMTP_FROM ||
  (SMTP_USER ? `Student Hub Rwanda <${SMTP_USER}>` : 'Student Hub Rwanda <no-reply@studenthub.rw>');

const isMailConfigured = !!(SMTP_HOST && SMTP_USER && SMTP_PASS);

let transporter = null;
if (isMailConfigured) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

// Returns { delivered: boolean }. Throws in production when email cannot be sent,
// so a broken mail setup is never mistaken for a successful reset.
async function sendMail({ to, subject, text, html }) {
  if (!isMailConfigured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email service is not configured.');
    }
    console.warn(
      `[mailer] SMTP is not configured — no email was sent to ${to}.\n` +
        `[mailer] Subject: ${subject}\n[mailer] ${text}`
    );
    return { delivered: false };
  }

  await transporter.sendMail({ from: SMTP_FROM, to, subject, text, html });
  return { delivered: true };
}

module.exports = { sendMail, isMailConfigured, sendResetCodeEmail };

// Ready-made password-reset email so the wording lives in one place.
async function sendResetCodeEmail(to, code, { expiresInMinutes = 10 } = {}) {
  return sendMail({
    to,
    subject: 'Your Student Hub Rwanda password reset code',
    text: `Your Student Hub Rwanda password reset code is ${code}. It expires in ${expiresInMinutes} minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto">
        <h2 style="color:#1d4ed8">Student Hub Rwanda</h2>
        <p>Use the code below to reset your password:</p>
        <p style="font-size:28px;font-weight:bold;letter-spacing:6px;background:#f1f5f9;padding:12px 20px;border-radius:10px;display:inline-block">${code}</p>
        <p style="color:#475569;font-size:13px">This code expires in ${expiresInMinutes} minutes. If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}
