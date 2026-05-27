import nodemailer from 'nodemailer';

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  return transporter;
}

export async function sendLeaveRequestEmail({ employeeName, date, reason }) {
  const to = process.env.ADMIN_EMAIL;
  if (!to) {
    console.warn('[email] ADMIN_EMAIL not set; skip send');
    return { sent: false, message: 'ADMIN_EMAIL not configured' };
  }

  const tx = getTransporter();
  if (!tx) {
    console.warn('[email] SMTP_HOST not set; skip send');
    return { sent: false, message: 'SMTP not configured' };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@localhost';

  await tx.sendMail({
    from,
    to,
    subject: 'Leave Request',
    text: [
      `Employee: ${employeeName}`,
      `Date: ${date}`,
      `Reason: ${reason}`,
    ].join('\n'),
  });

  return { sent: true };
}
