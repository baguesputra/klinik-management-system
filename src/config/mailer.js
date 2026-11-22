// src/config/mailer.js
import nodemailer from 'nodemailer';
import { env } from './env.js';
import { logger } from './logger.js';

const smtpHost = env.SMTP_HOST || process.env.MAILTRAP_HOST;
const smtpPort = env.SMTP_PORT || Number(process.env.MAILTRAP_PORT || 2525);
const smtpUser = env.SMTP_USER || process.env.MAILTRAP_USER;
const smtpPass = env.SMTP_PASS || process.env.MAILTRAP_PASSWORD;
const smtpFrom = env.SMTP_FROM || process.env.EMAIL_FROM || 'noreply@klinik.com';

export const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  ...(smtpUser && smtpPass
    ? {
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      }
    : {}),
});

export const sendEmail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: smtpFrom,
      to,
      subject,
      html,
    });
    logger.info(`📧 Email sent to ${to}: ${subject}`);
  } catch (err) {
    logger.error('❌ Failed to send email:', err);
    throw err;
  }
};