import nodemailer from 'nodemailer';
import { env } from '../config/env';

export const isSmtpConfigured = Boolean(
  env.smtp.user &&
  env.smtp.pass &&
  env.smtp.user !== 'your_email@gmail.com' &&
  env.smtp.pass !== 'your_app_password'
);

let transporter: nodemailer.Transporter | null = null;
if (isSmtpConfigured) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: false,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

export const sendOtpEmail = async (to: string, otp: string): Promise<void> => {
  if (!isSmtpConfigured || !transporter) {
    console.info(`[Email Service Simulation] Dispatched OTP to ${to} -> [${otp}]`);
    return;
  }

  try {
    await transporter.sendMail({
      from: `"Quicky LMS" <${env.smtp.user}>`,
      to,
      subject: 'Your Verification Code - Quicky',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
          <h2 style="color: #1a1a1a;">Your verification code</h2>
          <p style="color: #666; font-size: 16px;">Use the following OTP to complete verification:</p>
          <div style="background: #f4f4f5; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0;">
            <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #1a1a1a;">${otp}</span>
          </div>
          <p style="color: #999; font-size: 14px;">This code expires in 10 minutes. Do not share it with anyone.</p>
        </div>
      `,
    });
  } catch (err: any) {
    console.warn(`[Email Service Warning] Failed sending email to ${to}: ${err.message}. OTP code is: [${otp}]`);
  }
};

// ─── Certificate notification ─────────────────────────────────────────────────

export interface CertificateEmailParams {
  to: string;
  studentName: string;
  internshipTitle: string;
  certificateNo: string;
}

export const sendCertificateEmail = async (params: CertificateEmailParams): Promise<void> => {
  const { to, studentName, internshipTitle, certificateNo } = params;

  if (!isSmtpConfigured || !transporter) {
    console.info(
      `[Email Simulation] Certificate notification → ${to} | ${internshipTitle} | ${certificateNo}`
    );
    return;
  }

  try {
    await transporter.sendMail({
      from: `"Quicky LMS" <${env.smtp.user}>`,
      to,
      subject: `Your Internship Certificate is Ready — ${internshipTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #f9fafb; border-radius: 12px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <span style="font-size: 48px;">🎓</span>
          </div>
          <h2 style="color: #111827; text-align: center; margin-bottom: 8px;">Congratulations, ${studentName}!</h2>
          <p style="color: #6b7280; text-align: center; font-size: 15px; margin-bottom: 32px;">
            Your certificate for <strong>${internshipTitle}</strong> has been issued and is now available in your student portal.
          </p>
          <div style="background: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin-bottom: 32px;">
            <table style="width: 100%; font-size: 14px; color: #374151;">
              <tr>
                <td style="padding: 6px 0; color: #9ca3af;">Internship</td>
                <td style="padding: 6px 0; font-weight: 600;">${internshipTitle}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #9ca3af;">Certificate No.</td>
                <td style="padding: 6px 0; font-weight: 600; font-family: monospace;">${certificateNo}</td>
              </tr>
            </table>
          </div>
          <div style="text-align: center;">
            <a href="${process.env.CLIENT_URL ?? 'http://localhost:5173'}/student/certificates"
               style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">
              View &amp; Download Certificate
            </a>
          </div>
          <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 32px;">
            Quicky LMS · This certificate is issued manually by your programme administrator.<br>
            It is not an automatically generated credential.
          </p>
        </div>
      `,
    });
  } catch (err: any) {
    console.warn(`[Email Warning] Certificate notification failed for ${to}: ${err.message}`);
  }
};

// ─── Generic Notification Email ───────────────────────────────────────────────

export interface NotificationEmailParams {
  to: string;
  recipientName?: string;
  title: string;
  message: string;
  link?: string;
  categoryLabel?: string;
}

export const sendNotificationEmail = async (params: NotificationEmailParams): Promise<boolean> => {
  const { to, recipientName, title, message, link, categoryLabel } = params;

  if (!isSmtpConfigured || !transporter) {
    console.info(`[Email Simulation] Notification → ${to} | [${categoryLabel || 'ALERT'}] ${title}: ${message}`);
    return false;
  }

  const fullLink = link
    ? link.startsWith('http')
      ? link
      : `${env.clientUrl}${link.startsWith('/') ? link : `/${link}`}`
    : `${env.clientUrl}/student/notifications`;

  try {
    await transporter.sendMail({
      from: `"Quicky LMS" <${env.smtp.user}>`,
      to,
      subject: `${title} — Quicky LMS`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #2563eb; margin-bottom: 8px;">
            ${categoryLabel || 'Quicky Notification'}
          </div>
          <h2 style="color: #0f172a; margin: 0 0 12px 0; font-size: 18px;">${title}</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
            ${recipientName ? `Hi ${recipientName},<br/><br/>` : ''}${message}
          </p>
          <a href="${fullLink}" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">
            Open in Quicky Portal
          </a>
          <p style="color: #94a3b8; font-size: 11px; margin-top: 24px;">
            Quicky Internship LMS · Automated platform notification
          </p>
        </div>
      `,
    });
    return true;
  } catch (err: any) {
    console.warn(`[Email Warning] Notification email failed for ${to}: ${err.message}`);
    return false;
  }
};
