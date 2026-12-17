import { Resend } from 'resend';

import { getSiteUrl } from './site-url';

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

const FROM = process.env.EMAIL_FROM || 'Cutline <noreply@cutline.app>';
const SITE_URL = getSiteUrl();

export type EmailKind =
  | 'welcome'
  | 'payment_success'
  | 'payment_failed'
  | 'renewal_reminder'
  | 'cancellation'
  | 'refund';

export async function sendTransactionalEmail(params: {
  to: string;
  kind: EmailKind;
  name?: string;
  planName?: string;
  amountLabel?: string;
  invoiceNumber?: string;
}) {
  const resend = getResend();
  if (!resend || !params.to) return { skipped: true };

  const greeting = params.name ? `Hi ${params.name},` : 'Hi there,';
  const templates: Record<EmailKind, { subject: string; body: string }> = {
    welcome: {
      subject: 'Welcome to Cutline — Long video. Clean cuts.',
      body: `<p>${greeting}</p><p>Welcome to <strong>Cutline</strong>! Your videos never leave your device—everything runs locally in your browser.</p><p><a href="${SITE_URL}/dashboard">Open your dashboard →</a></p>`,
    },
    payment_success: {
      subject: `Payment confirmed — Cutline ${params.planName || 'Pro'}`,
      body: `<p>${greeting}</p><p>Thank you! Your payment of <strong>${params.amountLabel || ''}</strong> for <strong>Cutline ${params.planName || 'Pro'}</strong> is confirmed.</p>${params.invoiceNumber ? `<p>Invoice: ${params.invoiceNumber}</p>` : ''}<p><a href="${SITE_URL}/billing">View billing & download GST invoice →</a></p>`,
    },
    payment_failed: {
      subject: 'Action needed: Cutline payment failed',
      body: `<p>${greeting}</p><p>We could not process your recent subscription renewal (${params.amountLabel || ''}). Your Pro access remains active during a 3-day grace period.</p><p><a href="${SITE_URL}/billing">Update payment method →</a></p>`,
    },
    renewal_reminder: {
      subject: `Upcoming Cutline ${params.planName || 'Pro'} renewal`,
      body: `<p>${greeting}</p><p>This is a friendly reminder that your Cutline ${params.planName || 'Pro'} subscription (${params.amountLabel || ''}) will renew soon.</p><p><a href="${SITE_URL}/billing">Manage subscription →</a></p>`,
    },
    cancellation: {
      subject: 'Your Cutline subscription has been cancelled',
      body: `<p>${greeting}</p><p>Your Cutline ${params.planName || 'Pro'} subscription has been cancelled. You can continue using Cutline Free anytime.</p>`,
    },
    refund: {
      subject: 'Refund processed — Cutline',
      body: `<p>${greeting}</p><p>Your refund of <strong>${params.amountLabel || ''}</strong> has been initiated via Razorpay and typically reflects within 5–7 business days.</p>`,
    },
  };

  const tpl = templates[params.kind];
  try {
    await resend.emails.send({
      from: FROM,
      to: params.to,
      subject: tpl.subject,
      html: `
        <div style="font-family:Inter,system-ui,sans-serif;background:#10172b;color:#edf3f8;padding:32px;border-radius:12px;max-width:560px;margin:auto;">
          <h2 style="color:#34e3c6;margin-top:0;">cutline</h2>
          <div style="line-height:1.6;font-size:15px;">${tpl.body}</div>
          <hr style="border:none;border-top:1px solid #26304a;margin:24px 0;" />
          <p style="font-size:12px;color:#94a3b8;">100% local video splitting · <a href="${SITE_URL}" style="color:#34e3c6;">${SITE_URL}</a></p>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    console.error('Resend email error:', err);
    return { error: true };
  }
}
