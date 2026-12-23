import axios from 'axios';
import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { NotificationDelivery } from '../models';

function createTransporter() {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export function isValidPhoneNumber(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^(\+?[1-9]\d{9,14})$/.test(cleaned);
}

export function renderBrandedEmailHtml(title: string, bodyHtml: string, collegeName = 'CampusSync AI'): string {
  return `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden;">
      <div style="background: #0F172A; color: #FFFFFF; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">${collegeName}</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #94A3B8;">Smarter Attendance. Connected Campus.</p>
      </div>
      <div style="padding: 24px; background: #FFFFFF; color: #0F172A; line-height: 1.6;">
        <h3 style="margin-top: 0; color: #2563EB;">${title}</h3>
        ${bodyHtml}
      </div>
      <div style="padding: 14px 24px; background: #F8FAFC; color: #64748B; font-size: 12px; border-top: 1px solid #E2E8F0;">
        This is an automated message from ${collegeName} powered by CampusSync AI.
      </div>
    </div>
  `;
}

export async function dispatchEmailNotification(params: {
  institutionId?: string;
  notificationId?: string;
  recipientUserId: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  collegeName?: string;
  deduplicationKey?: string;
}): Promise<void> {
  const {
    institutionId,
    notificationId,
    recipientUserId,
    toEmail,
    subject,
    bodyText,
    collegeName,
    deduplicationKey,
  } = params;

  if (deduplicationKey) {
    const exists = await NotificationDelivery.findOne({ deduplicationKey });
    if (exists) return;
  }

  const externalEnabled = process.env.EXTERNAL_NOTIFICATIONS_ENABLED === 'true';
  const transporter = externalEnabled ? createTransporter() : null;

  if (!externalEnabled || !transporter) {
    // External email is optional and disabled by default; do not generate FAILED records.
    return;
  }

  try {
    const info = await transporter.sendMail({
      from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM_ADDRESS}>`,
      to: toEmail,
      subject,
      text: bodyText,
      html: renderBrandedEmailHtml(subject, `<p>${bodyText.replace(/\n/g, '<br/>')}</p>`, collegeName),
    });

    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toEmail,
      channel: 'email',
      subject,
      body: bodyText,
      status: 'SENT',
      providerResponse: info.messageId,
      sentAt: new Date(),
      deduplicationKey,
    });
  } catch (err) {
    logger.error('Failed to send email notification', { error: (err as Error).message });
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toEmail,
      channel: 'email',
      subject,
      body: bodyText,
      status: 'FAILED',
      errorMessage: (err as Error).message,
      deduplicationKey,
    });
  }
}

export async function dispatchSmsNotification(params: {
  institutionId?: string;
  notificationId?: string;
  recipientUserId: string;
  toPhone: string;
  bodyText: string;
  deduplicationKey?: string;
}): Promise<void> {
  const { institutionId, notificationId, recipientUserId, toPhone, bodyText, deduplicationKey } =
    params;

  if (deduplicationKey) {
    const exists = await NotificationDelivery.findOne({ deduplicationKey });
    if (exists) return;
  }

  if (!isValidPhoneNumber(toPhone)) {
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'sms',
      body: bodyText,
      status: 'FAILED',
      errorMessage: `Invalid phone number format: ${toPhone}`,
      deduplicationKey,
    });
    return;
  }

  const externalEnabled = process.env.EXTERNAL_NOTIFICATIONS_ENABLED === 'true';
  const smsProvider = process.env.SMS_PROVIDER || env.SMS_PROVIDER;
  const smsApiKey = process.env.SMS_API_KEY || env.SMS_API_KEY;
  const endpoint = process.env.SMS_ENDPOINT_URL;
  if (!externalEnabled && !endpoint) {
    return;
  }
  if (!smsProvider || !smsApiKey || !endpoint) {
    return;
  }

  try {
    const resp = await axios.post(
      endpoint,
      { to: toPhone, message: bodyText, provider: smsProvider },
      { headers: { Authorization: `Bearer ${smsApiKey}` }, timeout: 5000 }
    );
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'sms',
      body: bodyText,
      status: 'SENT',
      providerResponse: JSON.stringify(resp.data?.id || resp.data || 'OK'),
      sentAt: new Date(),
      deduplicationKey,
    });
  } catch (err) {
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'sms',
      body: bodyText,
      status: 'FAILED',
      errorMessage: (err as Error).message,
      deduplicationKey,
    });
  }
}

export async function dispatchWhatsAppNotification(params: {
  institutionId?: string;
  notificationId?: string;
  recipientUserId: string;
  toPhone: string;
  templateName: string;
  templateParams?: string[];
  bodyText: string;
  deduplicationKey?: string;
}): Promise<void> {
  const {
    institutionId,
    notificationId,
    recipientUserId,
    toPhone,
    templateName,
    templateParams = [],
    bodyText,
    deduplicationKey,
  } = params;

  if (deduplicationKey) {
    const exists = await NotificationDelivery.findOne({ deduplicationKey });
    if (exists) return;
  }

  if (!isValidPhoneNumber(toPhone)) {
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'whatsapp',
      body: bodyText,
      status: 'FAILED',
      errorMessage: `Invalid WhatsApp phone number: ${toPhone}`,
      deduplicationKey,
    });
    return;
  }

  const externalEnabled = process.env.EXTERNAL_NOTIFICATIONS_ENABLED === 'true';
  const waProvider = process.env.WHATSAPP_PROVIDER || env.WHATSAPP_PROVIDER;
  const waToken = process.env.WHATSAPP_ACCESS_TOKEN || env.WHATSAPP_ACCESS_TOKEN;
  const endpoint = process.env.WHATSAPP_ENDPOINT_URL;
  if (!externalEnabled && !endpoint) {
    return;
  }
  if (!waProvider || !waToken || !endpoint) {
    return;
  }

  try {
    const resp = await axios.post(
      endpoint,
      {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: templateParams.length
            ? [{ type: 'body', parameters: templateParams.map((text) => ({ type: 'text', text })) }]
            : [],
        },
      },
      { headers: { Authorization: `Bearer ${waToken}` }, timeout: 5000 }
    );
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'whatsapp',
      body: bodyText,
      status: 'SENT',
      providerResponse: JSON.stringify(resp.data?.messages?.[0]?.id || resp.data || 'OK'),
      sentAt: new Date(),
      deduplicationKey,
    });
  } catch (err) {
    await NotificationDelivery.create({
      institutionId,
      notificationId,
      recipientUserId,
      recipientAddress: toPhone,
      channel: 'whatsapp',
      body: bodyText,
      status: 'FAILED',
      errorMessage: (err as Error).message,
      deduplicationKey,
    });
  }
}
